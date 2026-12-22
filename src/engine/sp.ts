import { BaseStats } from '../data';

/**
 * Pokémon Champions · 66 SP 制能力值公式（Bulbapedia「Stat point」官方精确式）
 * 等级按 50 计算、IV 固定 31、总 SP ≤ 66、单项 ≤ 32；1 SP = +1 能力值。
 *   HP        = Base + SP + 75
 *   OtherStat = ⌊(Base + SP + 20) × Alignment⌋
 * 其中 Alignment 为性格修正 0.9 / 1.0 / 1.1（HP 不受性格影响）。
 */
export type StatKey = keyof BaseStats;
export const STAT_KEYS: StatKey[] = ['hp', 'atk', 'def', 'spa', 'spd', 'spe'];
export const STAT_LABEL: Record<StatKey, string> = {
  hp: 'HP', atk: '攻击', def: '防御', spa: '特攻', spd: '特防', spe: '速度',
};

export interface NatureMod { plus?: StatKey; minus?: StatKey }
export const NATURES: Record<string, NatureMod> = {
  固执: { plus: 'atk', minus: 'spa' }, 开朗: { plus: 'spe', minus: 'spa' },
  胆小: { plus: 'spe', minus: 'atk' }, 内敛: { plus: 'spa', minus: 'atk' },
  保守: { plus: 'spa', minus: 'atk' }, 温和: { plus: 'spd', minus: 'def' },
  大胆: { plus: 'def', minus: 'atk' }, 沉着: { plus: 'spd', minus: 'spe' },
  慎重: { plus: 'spd', minus: 'spa' }, 淘气: { plus: 'def', minus: 'spd' },
  怕寂寞: { plus: 'atk', minus: 'def' }, 天真: { plus: 'spe', minus: 'spd' },
  认真: {},  Hardy: {},
};

export type Spread = Record<StatKey, number>;

export const SP_TOTAL = 66;
export const SP_MAX = 32;
export const SP_PRESETS: Record<string, Spread> = {
  '极速特攻': { hp: 2, atk: 0, def: 0, spa: 32, spd: 0, spe: 32 },
  '极速物攻': { hp: 2, atk: 32, def: 0, spa: 0, spd: 0, spe: 32 },
  '耐久特攻': { hp: 32, atk: 0, def: 10, spa: 20, spd: 2, spe: 2 },
  '耐久物攻': { hp: 32, atk: 20, def: 10, spa: 0, spd: 2, spe: 2 },
  '双盾坦克': { hp: 22, atk: 0, def: 22, spa: 0, spd: 22, spe: 0 },
  '平衡输出': { hp: 16, atk: 0, def: 8, spa: 24, spd: 6, spe: 12 },
};

export function natureMult(nature: string, stat: StatKey): number {
  const n = NATURES[nature] || {};
  return n.plus === stat ? 1.1 : n.minus === stat ? 0.9 : 1;
}

/** 计算 Champions Lv50 实际能力值（官方精确式） */
export function calcStat(base: BaseStats, sp: Spread, nature: string, _level = 50): Record<StatKey, number> {
  const hp = base.hp + sp.hp + 75;
  const out: Record<StatKey, number> = { hp, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 };
  for (const k of ['atk', 'def', 'spa', 'spd', 'spe'] as StatKey[]) {
    out[k] = Math.floor((base[k] + sp[k] + 20) * natureMult(nature, k));
  }
  return out;
}

/** HOME 转入时 EV → SP 的精确换算：前 4 EV = 1 SP，之后每 8 EV = 1 SP */
export function evToSp(ev: number): number {
  return ev <= 0 ? 0 : 1 + Math.floor((ev - 4) / 8);
}

export function spTotal(sp: Spread): number {
  return STAT_KEYS.reduce((s, k) => s + (sp[k] || 0), 0);
}
export function spreadValid(sp: Spread): boolean {
  return spTotal(sp) <= SP_TOTAL && STAT_KEYS.every(k => (sp[k] || 0) >= 0 && (sp[k] || 0) <= SP_MAX);
}
