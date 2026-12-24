import { Pokemon, Move, getMove, DATA } from '../data';
import { effectiveness } from './types';
import { calcStat, Spread } from './sp';
import { resolveAbilityEffects } from './abilities';

/**
 * 单一伤害引擎 DamageEngine（Gen 9 / Champions 双打模型）
 * 参考 @smogon/calc / NCP-VGC；所有伤害、打击面、6v6 矩阵均复用本引擎。
 * 静态特性效果由 abilities.ts 统一解析（含 Showdown 精确招式 flags）。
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
export const ITEM_TYPE: Record<string, string> = {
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
  traits?: string[];     // 生效的静态特性标签（口径透明）
  negated?: string[];    // 被破格无视的防守特性
}

export function computeDamage(attacker: Combatant, defender: Combatant, move: Move, field: Field): DamageResult {
  const aStats = calcStat(attacker.pokemon.base, attacker.sp, attacker.nature);
  const dStats = calcStat(defender.pokemon.base, defender.sp, defender.nature);
  const isPhysical = move.category === '物理';
  const aKey = isPhysical ? 'atk' : 'spa';
  const dKey = isPhysical ? 'def' : 'spd';
  const ab = resolveAbilityEffects(attacker, defender, move, field);
  const offensiveMult = isPhysical ? ab.atkMult : ab.spaMult;
  const atk = Math.floor(Math.floor(aStats[aKey] * offensiveMult) * stageMult(attacker.boosts?.[aKey] || 0));
  const def = Math.floor(dStats[dKey] * stageMult(defender.boosts?.[dKey] || 0));
  const hp = dStats.hp;
  const teraEnabled = Boolean(DATA.meta.gimmicks?.tera);
  const defTypes = teraEnabled && defender.tera ? [defender.tera] : defender.pokemon.types;
  const eff = teraEnabled && defender.tera ? effectiveness(ab.effectiveType, defTypes) : ab.eff;
  const stab = ab.stab;
  const moveType = ab.effectiveType;

  if (move.power <= 0 || eff === 0) {
    return { move, rolls: new Array(16).fill(0), minPct: 0, maxPct: 0, ohkoChance: 0,
      eff, stab, defenderHp: hp, remainingMin: 100, minDamage: 0, maxDamage: 0,
      accuracy: move.accuracy, flinch: move.flinch ?? null, traits: ab.traits, negated: ab.negated };
  }

  const base = Math.floor(Math.floor(Math.floor((2 * 50 / 5 + 2) * move.power * atk / def) / 50) + 2);
  let modifier = (stab ? 1.5 : 1) * eff * ab.modifier;

  // 道具
  if (ITEM_MULT[attacker.item]) modifier *= ITEM_MULT[attacker.item](move);
  else if (ITEM_TYPE[attacker.item] === moveType) modifier *= ITEM_BOOST;
  // 天气
  if (field.weather === 'sun' && moveType === '火') modifier *= 1.5;
  if (field.weather === 'sun' && moveType === '水') modifier *= 0.5;
  if (field.weather === 'rain' && moveType === '水') modifier *= 1.5;
  if (field.weather === 'rain' && moveType === '火') modifier *= 0.5;
  if (field.weather === 'snow' && moveType === '冰') modifier *= 1.5;
  // 场地
  if (field.terrain === 'electric' && moveType === '电') modifier *= 1.3;
  if (field.terrain === 'grassy' && moveType === '草') modifier *= 1.3;
  if (field.terrain === 'psychic' && moveType === '超能') modifier *= 1.3;
  if (field.terrain === 'misty' && moveType === '龙') modifier *= 0.5;
  // 屏障（Gen 9 双打 ×2/3，单打 ×1/2；要害无视）
  if (!field.critical) {
    if (!isPhysical && field.lightScreen) modifier *= field.doubles ? 2 / 3 : 0.5;
    if (isPhysical && field.reflect) modifier *= field.doubles ? 2 / 3 : 0.5;
  }
  // 要害（狙击手 ×2.25）
  if (field.critical) modifier *= ab.critMult;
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
    accuracy: move.accuracy, flinch: move.flinch ?? null, traits: ab.traits, negated: ab.negated };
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
