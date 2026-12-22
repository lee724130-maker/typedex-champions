import { CHAMPIONS_ROSTER, Pokemon, getMove } from '../data';
import { effectiveness, weaknessProfile } from './types';
import { Combatant, Field, computeMoves } from './damage';
import { calcStat } from './sp';

/** 速度线：计算某只宝可梦在给定 SP 下的实际速度，并给出关键阈值 */
export function speedOf(c: Combatant): number {
  return calcStat(c.pokemon.base, c.sp, c.nature).spe;
}
export function speedTiers(field: Field) {
  return CHAMPIONS_ROSTER.map(p => {
    const sp = { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 32 };
    const nature = '胆小';
    const val = calcStat(p.base, sp, nature).spe;
    return { pokemon: p, spe: val };
  }).sort((a, b) => b.spe - a.spe);
}

/** 打击面 Coverage：一个攻击手对我方关心的目标池的覆盖情况 */
export function coverage(attacker: Combatant, targets: Pokemon[], field: Field) {
  const moves = attacker.pokemon.topMoves.slice(0, 4).map(getMove).filter(Boolean);
  const rows = targets.map(t => {
    const def: Combatant = { pokemon: t, nature: '认真', sp: { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 }, item: '无道具', ability: t.abilities[0] || '' };
    const res = computeMoves(attacker, def, field, moves.map(m => m!.name));
    return { target: t, best: res[0], weak: weaknessProfile(t.types) };
  });
  const superEffective = rows.filter(r => (r.best?.eff || 0) >= 2).length;
  const blocked = rows.filter(r => (r.best?.eff || 0) === 0).length;
  return { rows, superEffective, blocked, total: rows.length };
}

/** 队伍弱点汇总：找出全队最怕的属性 */
export function teamThreats(team: Pokemon[]) {
  const all = ['一般', '火', '水', '电', '草', '冰', '格斗', '毒', '地面', '飞行', '超能', '虫', '岩石', '幽灵', '龙', '恶', '钢', '妖精'];
  return all.map(type => {
    let x4 = 0, x2 = 0;
    for (const p of team) {
      const e = effectiveness(type, p.types);
      if (e >= 4) x4++; else if (e >= 2) x2++;
    }
    return { type, x4, x2, score: x4 * 4 + x2 * 2 };
  }).filter(x => x.score > 0).sort((a, b) => b.score - a.score);
}
