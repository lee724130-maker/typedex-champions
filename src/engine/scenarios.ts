import { Combatant, Field, DEFAULT_FIELD } from './damage';

export type Boosts = NonNullable<Combatant['boosts']>;

/**
 * 常见对局情景预设（一键填充，纯函数，不引入新伤害近似）
 * 每个预设是在 DEFAULT_FIELD 基础上叠加的最小条件集，复用现有 DamageEngine。
 * 口径：能力等级按实战常见强化（剑舞 +2 物攻 / 诡计 +2 特攻），屏障按 Gen 9 双打 ×2/3。
 */
export interface ScenarioPreset {
  key: string;
  label: string;
  desc: string;
  field: Partial<Field>;
  attackerBoosts?: Boosts;
  defenderBoosts?: Boosts;
}

export const SCENARIOS: ScenarioPreset[] = [
  { key: 'neutral', label: '标准双打', desc: '无天气 / 无场地 / 无屏障 / 无能力等级', field: {} },
  { key: 'sun', label: '晴天', desc: '日照：火招 ×1.5、水招 ×0.5', field: { weather: 'sun' } },
  { key: 'rain', label: '雨天', desc: '降雨：水招 ×1.5、火招 ×0.5', field: { weather: 'rain' } },
  { key: 'electric', label: '电气场地', desc: '电系招式 ×1.3', field: { terrain: 'electric' } },
  { key: 'grassy', label: '青草场地', desc: '草系招式 ×1.3', field: { terrain: 'grassy' } },
  { key: 'walls', label: '双墙', desc: '光墙 + 反射壁：双打受击 ×2/3', field: { lightScreen: true, reflect: true } },
  { key: 'swords', label: '攻方剑舞 +2', desc: '攻击方物攻 +2 能力等级', field: {}, attackerBoosts: { atk: 2 } },
  { key: 'nasty', label: '攻方诡计 +2', desc: '攻击方特攻 +2 能力等级', field: {}, attackerBoosts: { spa: 2 } },
  { key: 'crit', label: '击中要害', desc: '×1.5 且无视屏障（狙击手 ×2.25）', field: { critical: true } },
];

/** 一键应用情景：返回新场地与攻守能力等级（替换式，行为可预测） */
export function applyScenario(preset: ScenarioPreset): {
  field: Field;
  attackerBoosts: Boosts | undefined;
  defenderBoosts: Boosts | undefined;
} {
  return {
    field: { ...DEFAULT_FIELD, ...preset.field },
    attackerBoosts: preset.attackerBoosts ? { ...preset.attackerBoosts } : undefined,
    defenderBoosts: preset.defenderBoosts ? { ...preset.defenderBoosts } : undefined,
  };
}

/** 判断当前配置是否正好等于某预设（用于高亮，手动调参后自动取消高亮） */
export function activeScenarioKey(
  field: Field,
  attackerBoosts?: Boosts,
  defenderBoosts?: Boosts,
): string {
  const eq = (a?: Boosts, b?: Boosts) => {
    const ka = Object.entries(a || {}).filter(([, v]) => v).sort();
    const kb = Object.entries(b || {}).filter(([, v]) => v).sort();
    return JSON.stringify(ka) === JSON.stringify(kb);
  };
  for (const s of SCENARIOS) {
    const target = { ...DEFAULT_FIELD, ...s.field };
    const sameField = (Object.keys(target) as (keyof Field)[]).every(k => target[k] === field[k]);
    if (sameField && eq(s.attackerBoosts, attackerBoosts) && eq(s.defenderBoosts, defenderBoosts)) return s.key;
  }
  return '';
}
