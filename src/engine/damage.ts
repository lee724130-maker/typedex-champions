import { Pokemon, Move, getMove, DATA } from '../data';
import { effectiveness } from './types';
import { calcStat, Spread } from './sp';

/**
 * 单一伤害引擎 DamageEngine（Gen 9 / Champions 双打模型）
 * 参考 @smogon/calc / NCP-VGC；所有伤害、打击面、6v6 矩阵均复用本引擎。
 */
export interface Combatant {
  pokemon: Pokemon;
  nature: string;
  sp: Spread;
  item: string;
  ability: string;
  boosts?: Partial<Record<'atk' | 'def' | 'spa' | 'spd' | 'spe', number>>;
  tera?: string | null;      // 当前 Champions 未实装太晶，仅在启用时生效
  fireBoost?: boolean;       // Ver.1.3.0 引火触发后获得的 Fire Boost（超级进化后仍保留）
}
export interface Field {
  doubles: boolean;
  lightScreen: boolean;
  reflect: boolean;
  critical: boolean;
  weather: 'none' | 'sun' | 'rain' | 'snow' | 'sand';
  terrain: 'none' | 'electric' | 'grassy' | 'psychic' | 'misty';
  spreadPenalty: boolean;
}

export const DEFAULT_FIELD: Field = {
  doubles: true, lightScreen: false, reflect: false, critical: false,
  weather: 'none', terrain: 'none', spreadPenalty: false,
};

export const ITEM_MULT: Record<string, (move: Move) => number> = {
  '生命宝珠': () => 1.3,
  '专爱眼镜': m => m.category === '特殊' ? 1.2 : 1,
  '专爱头巾': m => m.category === '物理' ? 1.2 : 1,
};
const ITEM_TYPE: Record<string, string> = {
  '木炭': '火', '神秘水滴': '水', '磁铁': '电', '奇迹种子': '草', '不融冰': '冰',
  '黑带': '格斗', '毒针': '毒', '柔软沙子': '地面', '锐利之羽': '飞行',
  '弯曲的勺子': '超能', '银粉': '虫', '坚硬岩石': '岩石', '诅咒符': '幽灵',
  '龙之牙': '龙', '黑眼罩': '恶', '金属膜': '钢', '妖精板': '妖精',
};
const ITEM_BOOST = 1.2;

function stageMult(n: number): number {
  if (n >= 0) return (2 + n) / 2;
  return 2 / (2 - n);
}

export interface DamageResult {
  move: Move;
  rolls: number[];       // 16 档伤害值
  minPct: number;
  maxPct: number;
  ohkoChance: number;    // 0~100%
  eff: number;
  stab: boolean;
  defenderHp: number;
  remainingMin: number;
  minDamage: number;
  maxDamage: number;
  accuracy: number | null;
  flinch: number | null;
}

export function computeDamage(attacker: Combatant, defender: Combatant, move: Move, field: Field): DamageResult {
  const aStats = calcStat(attacker.pokemon.base, attacker.sp, attacker.nature);
  const dStats = calcStat(defender.pokemon.base, defender.sp, defender.nature);
  const isPhysical = move.category === '物理';
  const aKey = isPhysical ? 'atk' : 'spa';
  const dKey = isPhysical ? 'def' : 'spd';
  const atk = Math.floor(aStats[aKey] * stageMult(attacker.boosts?.[aKey] || 0));
  const def = Math.floor(dStats[dKey] * stageMult(defender.boosts?.[dKey] || 0));
  const hp = dStats.hp;
  const teraEnabled = Boolean(DATA.meta.gimmicks?.tera);
  const defTypes = teraEnabled && defender.tera ? [defender.tera] : defender.pokemon.types;
  const eff = effectiveness(move.type, defTypes);
  const stab = teraEnabled && attacker.tera ? attacker.tera === move.type : attacker.pokemon.types.includes(move.type);

  if (move.power <= 0 || eff === 0) {
    return { move, rolls: new Array(16).fill(0), minPct: 0, maxPct: 0, ohkoChance: 0,
      eff, stab, defenderHp: hp, remainingMin: 100, minDamage: 0, maxDamage: 0,
      accuracy: move.accuracy, flinch: move.flinch ?? null };
  }

  const base = Math.floor(Math.floor(Math.floor((2 * 50 / 5 + 2) * move.power * atk / def) / 50) + 2);
  let modifier = (stab ? 1.5 : 1) * eff;

  // 道具
  if (ITEM_MULT[attacker.item]) modifier *= ITEM_MULT[attacker.item](move);
  else if (ITEM_TYPE[attacker.item] === move.type) modifier *= ITEM_BOOST;
  // 特性
  if (attacker.ability === '适应力' && stab) modifier *= 4 / 3;
  if (attacker.ability === '技术高手' && move.power <= 60) modifier *= 1.5;
  if (attacker.ability === '硬爪' && /接触|近身|冲撞|劈|爪|拳|咬|尾/.test(move.name)) modifier *= 1.3;
  // Ver.1.3.0：引火触发后获得 Fire Boost（火系 ×1.5，超级进化后仍保留）
  if (attacker.fireBoost && move.type === '火') modifier *= 1.5;
  // 注：Ver.1.3.0「坚毅」新增无视目标替身，影响目标选择而非伤害倍率
  // 天气
  if (field.weather === 'sun' && move.type === '火') modifier *= 1.5;
  if (field.weather === 'sun' && move.type === '水') modifier *= 0.5;
  if (field.weather === 'rain' && move.type === '水') modifier *= 1.5;
  if (field.weather === 'rain' && move.type === '火') modifier *= 0.5;
  if (field.weather === 'snow' && move.type === '冰') modifier *= 1.5;
  // 场地
  if (field.terrain === 'electric' && move.type === '电') modifier *= 1.3;
  if (field.terrain === 'grassy' && move.type === '草') modifier *= 1.3;
  if (field.terrain === 'psychic' && move.type === '超能') modifier *= 1.3;
  if (field.terrain === 'misty' && move.type === '龙') modifier *= 0.5;
  // 屏障（Gen 9 双打 ×2/3，单打 ×1/2；要害无视）
  if (!field.critical) {
    if (!isPhysical && field.lightScreen) modifier *= field.doubles ? 2 / 3 : 0.5;
    if (isPhysical && field.reflect) modifier *= field.doubles ? 2 / 3 : 0.5;
  }
  // 要害
  if (field.critical) modifier *= 1.5;
  // 分散惩罚
  if (field.doubles && field.spreadPenalty && move.isSpread) modifier *= 0.75;

  // 16 档随机 roll（0.85 ~ 1.00，步长 0.01）
  const rolls = Array.from({ length: 16 }, (_, i) => Math.max(1, Math.floor(base * modifier * (0.85 + i * 0.01))));
  const minDamage = rolls[0], maxDamage = rolls[15];
  const minPct = +(minDamage / hp * 100).toFixed(1);
  const maxPct = +(maxDamage / hp * 100).toFixed(1);
  const ohkoChance = +(rolls.filter(d => d >= hp).length / 16 * 100).toFixed(1);

  return { move, rolls, minPct, maxPct, ohkoChance, eff, stab, defenderHp: hp,
    remainingMin: +Math.max(0, 100 - maxPct).toFixed(1), minDamage, maxDamage,
    accuracy: move.accuracy, flinch: move.flinch ?? null };
}

/** 计算攻击方的全部伤害招式，按 OHKO 概率 / 最低伤害排序 */
export function computeMoves(attacker: Combatant, defender: Combatant, field: Field, moveNames?: string[]): DamageResult[] {
  const names = moveNames || attacker.pokemon.topMoves;
  return names.map(getMove).filter((m): m is Move => Boolean(m) && m!.power > 0)
    .map(m => computeDamage(attacker, defender, m, field))
    .sort((a, b) => b.ohkoChance - a.ohkoChance || b.minPct - a.minPct);
}

/** 6v6 全对位矩阵：每格返回最优一击 */
export function matchupMatrix(attackers: Combatant[], defenders: Combatant[], field: Field) {
  return attackers.map(a => defenders.map(d => {
    const results = computeMoves(a, d, field);
    return results[0] || null;
  }));
}
