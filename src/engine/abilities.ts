import type { Move } from '../data';
import { effectiveness } from './types';
import type { Field, Combatant } from './damage';

/**
 * 静态可无损建模的特性子集（阶段 B #5 收敛成果）
 *
 * 判定边界：computeDamage(攻, 守, 招, 场) 是无状态纯函数，只有「仅依赖
 * 攻/守特性 + 招式固有属性(属性/分类/威力/flags) + 场地」的特性才能无损接入。
 * 需要战斗状态（猛火/自信过度/狙击手以外的能力等级）、命中/目标判定（坚毅/魔法镜）、
 * 环境自动铺设（扬沙/降雪）、对战流程（威吓/蜕皮/心情不定）的特性不逐条硬编码，
 * 否则引入近似误差与维护成本（收益递减）。
 *
 * 招式 flags 来自 Showdown 官方 moves.ts（本数据内核 494/494 精确匹配），
 * 因此接触/拳/咬/斩/波动类倍率均为精确判定，非中文名正则近似。
 */

/** 攻击方：招式 flag → 伤害倍率（精确） */
export const ATK_FLAG_MULT: Record<string, { flag: string; mult: number; label: string }> = {
  '硬爪': { flag: 'contact', mult: 1.3, label: '接触招式 ×1.3' },
  '铁拳': { flag: 'punch', mult: 1.2, label: '拳击类 ×1.2' },
  '强壮之颚': { flag: 'bite', mult: 1.5, label: '啃咬类 ×1.5' },
  '锋锐': { flag: 'slicing', mult: 1.5, label: '斩击类 ×1.5' },
  '超级发射器': { flag: 'pulse', mult: 1.5, label: '波动类 ×1.5' },
};

/** 攻击方：招式属性 × 场地 → 倍率（静态） */
export const ATK_TYPE_FIELD_MULT: Record<string, { weather: Field['weather']; types: string[]; mult: number; label: string }> = {
  '沙之力': { weather: 'sand', types: ['地面', '岩石', '钢'], mult: 1.3, label: '沙暴下 地/岩/钢 ×1.3' },
};

/** 皮肤类：一般招式转为指定属性并 ×1.2（转换后按新属性重算 STAB 与相克） */
export const SKIN_CONVERT: Record<string, { type: string; label: string }> = {
  '妖精皮肤': { type: '妖精', label: '一般招→妖精 ×1.2' },
  '飞行皮肤': { type: '飞行', label: '一般招→飞行 ×1.2' },
  '冰冻皮肤': { type: '冰', label: '一般招→冰 ×1.2' },
};

/** 防守方：属性免疫（招式属性 → 0 伤害） */
export const DEF_IMMUNITY: Record<string, { type: string; label: string }> = {
  '飘浮': { type: '地面', label: '免疫地面' },
  '引火': { type: '火', label: '免疫火' },
  '引水': { type: '水', label: '免疫水' },
  '储水': { type: '水', label: '免疫水' },
  '蓄电': { type: '电', label: '免疫电' },
  '避雷针': { type: '电', label: '免疫电' },
  '电气引擎': { type: '电', label: '免疫电' },
  '食草': { type: '草', label: '免疫草' },
  '干燥皮肤': { type: '水', label: '免疫水' },
};

/** 防守方：属性受伤倍率（含厚脂肪/耐热等减伤与干燥皮肤火系增伤） */
export const DEF_TYPE_MULT: Record<string, { byType: Record<string, number>; label: string }> = {
  '厚脂肪': { byType: { '火': 0.5, '冰': 0.5 }, label: '火/冰受伤 ×0.5' },
  '耐热': { byType: { '火': 0.5 }, label: '火受伤 ×0.5' },
  '洁净之盐': { byType: { '幽灵': 0.5 }, label: '幽灵受伤 ×0.5' },
  '水泡': { byType: { '火': 0.5 }, label: '火受伤 ×0.5' },
  '干燥皮肤': { byType: { '火': 1.25 }, label: '火受伤 ×1.25' },
};

/** 防守方：物理分类减伤 */
export const DEF_CATEGORY_MULT: Record<string, { mult: number; label: string }> = {
  '毛皮大衣': { mult: 0.5, label: '物理受伤 ×0.5' },
};

/** 防守方：效果绝佳减伤（eff > 1 时生效） */
export const DEF_SUPEREFF_MULT: Record<string, { mult: number; label: string }> = {
  '坚硬岩石': { mult: 0.75, label: '效果绝佳受伤 ×0.75' },
  '过滤': { mult: 0.75, label: '效果绝佳受伤 ×0.75' },
};

/** 攻击方：能力值倍率（作用于伤害计算前的攻/特攻） */
export const ATK_STAT_MULT: Record<string, { key: 'atk' | 'spa'; mult: number; weather?: Field['weather']; label: string }> = {
  '大力士': { key: 'atk', mult: 2, label: '攻击 ×2' },
  '瑜伽之力': { key: 'atk', mult: 2, label: '攻击 ×2' },
  '太阳之力': { key: 'spa', mult: 1.5, weather: 'sun', label: '晴天特攻 ×1.5' },
};

/** 破格 / 穿透 / 狙击手：静态可判定的特殊规则 */
export const MOLD_BREAKER = '破格';      // 无视防守方全部上表免疫/减伤特性
export const SCRAPPY = '穿透';          // 一般/格斗招式可命中幽灵
export const SNIPER = '狙击手';          // 要害倍率 ×2.25（标准 ×1.5）

export interface AbilityResolution {
  effectiveType: string;      // 皮肤类转换后的招式属性
  eff: number;                // 属性相克（含免疫/穿透修正）
  stab: boolean;              // 按转换后属性判定
  modifier: number;           // 攻守双方静态倍率之积（不含本系/相克/天气/场地/屏障/roll）
  atkMult: number;            // 攻击方能力值倍率（大力士/太阳之力）
  spaMult: number;
  critMult: number;           // 要害倍率（狙击手 2.25，否则 1.5）
  traits: string[];           // 生效特性标签（供界面口径透明展示）
  negated: string[];          // 被破格无视的防守特性
}

/** 穿透：一般/格斗对幽灵属性按中性计算（考虑双属性组合） */
function scrappyEffectiveness(moveType: string, defTypes: string[]): number {
  return defTypes.reduce((acc, d) => {
    if (d === '幽灵' && (moveType === '一般' || moveType === '格斗')) return acc * 1;
    return acc * (effectiveness(moveType, [d]));
  }, 1);
}

export function resolveAbilityEffects(
  attacker: Combatant, defender: Combatant, move: Move, field: Field
): AbilityResolution {
  const traits: string[] = [];
  const negated: string[] = [];
  const mold = attacker.ability === MOLD_BREAKER;
  const defAbility = defender.ability;

  // 1) 皮肤类：一般招式转属性 + ×1.2
  let effectiveType = move.type;
  let modifier = 1;
  const skin = SKIN_CONVERT[attacker.ability];
  if (skin && move.type === '一般') {
    effectiveType = skin.type;
    modifier *= 1.2;
    traits.push(skin.label);
  }

  // 2) 攻击方 STAB / 适应力
  const stabBase = attacker.pokemon.types.includes(effectiveType);
  const stab = stabBase;
  if (stabBase && attacker.ability === '适应力') {
    modifier *= 4 / 3;   // 与外层 1.5 本系相乘 = 2.0
    traits.push('适应力 本系 2.0');
  }

  // 3) 攻击方招式 flag / 威力 / 属性×场地 倍率
  const flagRule = ATK_FLAG_MULT[attacker.ability];
  if (flagRule && move.flags?.includes(flagRule.flag)) {
    modifier *= flagRule.mult;
    traits.push(`${attacker.ability} ${flagRule.label}`);
  }
  if (attacker.ability === '技术高手' && move.power <= 60) {
    modifier *= 1.5;
    traits.push('技术高手 ≤60 ×1.5');
  }
  const typeField = ATK_TYPE_FIELD_MULT[attacker.ability];
  if (typeField && field.weather === typeField.weather && typeField.types.includes(effectiveType)) {
    modifier *= typeField.mult;
    traits.push(typeField.label);
  }
  // Ver.1.3.0 引火触发后 Fire Boost（超级进化后仍保留）
  if (attacker.fireBoost && effectiveType === '火') {
    modifier *= 1.5;
    traits.push('引火·Fire Boost ×1.5');
  }

  // 4) 攻击方能力值倍率
  let atkMult = 1, spaMult = 1;
  const statRule = ATK_STAT_MULT[attacker.ability];
  if (statRule && (!statRule.weather || field.weather === statRule.weather)) {
    if (statRule.key === 'atk') atkMult *= statRule.mult;
    else spaMult *= statRule.mult;
    traits.push(statRule.label);
  }

  // 5) 属性相克 + 防守方免疫（破格可无视）
  const defTypes = defender.pokemon.types;
  let eff = effectiveness(effectiveType, defTypes);
  const immune = DEF_IMMUNITY[defAbility];
  if (immune && immune.type === effectiveType) {
    if (mold) negated.push(defAbility);
    else { eff = 0; traits.push(`${defAbility} ${immune.label}`); }
  }
  // 穿透：一般/格斗打幽灵
  if (attacker.ability === SCRAPPY && (effectiveType === '一般' || effectiveType === '格斗')) {
    eff = scrappyEffectiveness(effectiveType, defTypes);
    traits.push('穿透 一般/格斗可命中幽灵');
  }
  if (eff === 0) {
    return { effectiveType, eff, stab, modifier, atkMult, spaMult, critMult: 1.5, traits, negated };
  }

  // 6) 防守方减伤 / 增伤（破格可无视）
  if (!mold) {
    const typeDef = DEF_TYPE_MULT[defAbility];
    if (typeDef && typeDef.byType[effectiveType]) {
      modifier *= typeDef.byType[effectiveType];
      traits.push(`${defAbility} ${typeDef.label}`);
    }
    const catDef = DEF_CATEGORY_MULT[defAbility];
    if (catDef && move.category === '物理') {
      modifier *= catDef.mult;
      traits.push(`${defAbility} ${catDef.label}`);
    }
    const seDef = DEF_SUPEREFF_MULT[defAbility];
    if (seDef && eff > 1) {
      modifier *= seDef.mult;
      traits.push(`${defAbility} ${seDef.label}`);
    }
  } else if (DEF_TYPE_MULT[defAbility] || DEF_CATEGORY_MULT[defAbility] ||
             DEF_SUPEREFF_MULT[defAbility] || (immune && immune.type === effectiveType)) {
    negated.push(defAbility);
  }

  // 7) 要害倍率（狙击手作用于攻击方）
  const critMult = attacker.ability === SNIPER ? 2.25 : 1.5;
  if (attacker.ability === SNIPER) traits.push('狙击手 要害 ×2.25');

  return { effectiveType, eff, stab, modifier, atkMult, spaMult, critMult, traits, negated };
}

/** 供界面展示：某特性是否属于已静态建模集合 */
export const MODELED_ABILITIES = new Set([
  ...Object.keys(ATK_FLAG_MULT), ...Object.keys(ATK_TYPE_FIELD_MULT), ...Object.keys(SKIN_CONVERT),
  ...Object.keys(DEF_IMMUNITY), ...Object.keys(DEF_TYPE_MULT), ...Object.keys(DEF_CATEGORY_MULT),
  ...Object.keys(DEF_SUPEREFF_MULT), ...Object.keys(ATK_STAT_MULT),
  '适应力', '技术高手', '引火', MOLD_BREAKER, SCRAPPY, SNIPER,
]);
