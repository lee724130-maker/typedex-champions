/**
 * Pokémon Champions · Regulation Set M-D 官方规则与 Ver. 1.3.0 平衡更新
 * 权威来源：
 *   - The Pokémon Company / Pokémon HOME 官方「关于赛制M-D / Regulation Set M-D (Updated December 2)」
 *   - Pokémon US「Balance Patch Update: December 2026」& Nintendo Switch Ver. 1.3.0 (2026-12-02)
 *   - Bulbapedia: Pokémon Champions / Stat point（精确能力值公式、PP、机制状态）
 * 采集日期：2026-12-22
 * 约定：所有宝可梦 / 招式 / 道具以英文 identifier 为主键，中文名仅作界面展示。
 */

export const REGULATION = {
  code: 'Reg M-D',
  name: '标准精选 M-D',
  game: 'Pokémon Champions',
  patch: 'Ver. 1.3.0',
  startUTC: '2026-12-02 02:00 UTC',
  endUTC: '2027-03-03 01:59 UTC',
  startCST: '2026-12-02 10:00（北京时间）',
  endCST: '2027-03-03 09:59（北京时间）',
  format: '双打 6v6',
  level: 50,
  iv: 31,
  spTotal: 66,
  spMax: 32,
  source: 'The Pokémon Company 官方赛制说明 · Bulbapedia 1.3.0 更新日志',
  updated: '2026-12-22',
} as const;

/** 当前版本实际可用的对战特殊机制（以游戏本体为准） */
export const GIMMICKS = {
  mega: { available: true, note: '通过万能指环（Omni Ring）超级进化；每场对战只能超级进化一次' },
  tera: { available: false, note: '太晶化尚未实装，官网表述为「未来可能支持」' },
  zmove: { available: false, note: 'Z 招式尚未实装，官网表述为「未来可能支持」' },
  dynamax: { available: false, note: '极巨化 / 超极巨化尚未实装，官网表述为「未来可能支持」' },
} as const;

/** M-D 核心规则条目（用于界面展示与合法性校验） */
export const MD_RULES: { tag: string; title: string; detail: string }[] = [
  { tag: '持有物', title: '禁止重复持有物', detail: '参赛的 6 只宝可梦中，不可有 2 只或以上的宝可梦携带相同持有物。' },
  { tag: '超级进化', title: '每场限一次 Mega', detail: '携带对应超级石的特定宝可梦可超级进化；每场对战仅能使用一次。' },
  { tag: '牵绊变身', title: '甲贺忍蛙（牵绊变身）', detail: '特性为「牵绊变身」的甲贺忍蛙可参加 M-D，且无法在训练中更改该特性。' },
  { tag: '能力训练', title: '66 SP / 单项 32', detail: 'EV 被能力点数（SP）取代；Lv50、IV 固定 31，1 SP = +1 能力值。' },
  { tag: '计时', title: '20 分钟 / 回合 45 秒', detail: '总时间 20 分钟、玩家时间 7 分钟、每回合 45 秒、选出上场宝可梦 90 秒。' },
  { tag: 'PP', title: 'PP 固定 8/12/16/20', detail: '招式 PP 按原基础值归并为 8、12、16、20 四档（守住类统一 8）。' },
];

/** M-D 新增可超级进化（4 个 Mega，英文 identifier） */
export const MD_NEW_MEGA = ['mega-latias', 'mega-latios', 'mega-heatran', 'mega-tatsugiri'];

/** M-D 新增可用宝可梦（官方繁中「标准精选M-D」介绍名单，英文 identifier） */
export const MD_NEW_POKEMON = [
  'spoink', 'flygon', 'zangoose', 'seviper', 'kecleon',
  'regirock', 'regice', 'regigigas', 'latias', 'latios',
  'porygon-z', 'heatran', 'froslass', 'cobalion', 'terrakion', 'virizion',
  'greninja', 'regieleki', 'regidrago', 'graffalai', 'flamigo',
  'dondozo', 'tatsugiri', 'tatsugiri-curly', 'tatsugiri-droopy', 'tatsugiri-stretchy',
];

/** M-D 新增可用持有物（英文 identifier → 简体中文展示名） */
export const MD_NEW_ITEMS: { en: string; name: string }[] = [
  { en: 'choice-band', name: '专爱头巾' },
  { en: 'choice-specs', name: '专爱眼镜' },
  { en: 'assault-vest', name: '突击背心' },
  { en: 'weakness-policy', name: '弱点保险' },
  { en: 'toxic-orb', name: '剧毒宝珠' },
  { en: 'flame-orb', name: '火焰宝珠' },
  { en: 'adrenaline-orb', name: '活力宝珠' },
  { en: 'mirror-herb', name: '镜像香草' },
];
export const MD_NEW_ITEM_NAMES = new Set(MD_NEW_ITEMS.map(i => i.name));

/** 12 月平衡更新：招式命中率 / 附加效果调整（适用于所有赛制），key 为招式英文 identifier */
export const MOVE_BALANCE: Record<string, { accuracy?: number; flinch?: number; note: string }> = {
  screech: { accuracy: 100, note: '命中 85% → 100%' },
  'rock-slide': { accuracy: 95, flinch: 20, note: '命中 90% → 95%，畏缩 30% → 20%' },
  'steel-wing': { accuracy: 100, note: '命中 90% → 100%' },
  'metal-sound': { accuracy: 100, note: '命中 85% → 100%' },
  'frost-breath': { accuracy: 100, note: '命中 90% → 100%' },
};

/** 12 月平衡更新：特性调整（适用于所有赛制），key 为特性英文 identifier */
export const ABILITY_BALANCE: Record<string, string> = {
  'flash-fire': '触发后获得「火属性强化（Fire Boost）」状态，且超级进化后仍保留。',
  stalwart: '除原本效果外，使用招式时无视目标的替身效果。',
};

/** 12 月平衡更新：新增学习招式（招式英文 identifier → 宝可梦英文 identifier[]） */
export const LEARNSET_ADDITIONS: Record<string, string[]> = {
  'psych-up': [
    'alakazam', 'starmie', 'mr-mime', 'mawile', 'altaria', 'castform', 'absol', 'roserade', 'weavile',
    'rotom', 'rotom-heat', 'rotom-wash', 'rotom-frost', 'rotom-fan', 'rotom-mow',
    'liepard', 'musharna', 'audino', 'cofagrigus', 'slurpuff', 'drampa', 'annihilape',
  ],
  'slack-off': ['emboar'],
  roost: ['beedrill', 'hydreigon'],
  tailwind: ['emolga'],
  'wonder-room': ['umbreon'],
  'play-rough': ['vaporeon', 'jolteon', 'flareon', 'espeon', 'umbreon', 'leafeon', 'glaceon'],
};

/** 12 月平衡更新日志（界面展示；中文名来自 PokeAPI 官方简中映射） */
export const BALANCE_PATCH_LOG = {
  version: 'Ver. 1.3.0 · 2026-12-02',
  scope: '以下调整适用于所有赛制，不仅限于 M-D',
  moves: [
    '刺耳声（Screech）命中 85% → 100%',
    '岩崩（Rock Slide）命中 90% → 95%，畏缩 30% → 20%',
    '钢翼（Steel Wing）命中 90% → 100%',
    '金属音（Metal Sound）命中 85% → 100%',
    '冰息（Frost Breath）命中 90% → 100%',
  ],
  abilities: [
    '引火（Flash Fire）：触发后获得 Fire Boost，超级进化后仍保留',
    '坚毅（Stalwart）：使用招式时无视目标替身',
  ],
  learnsets: ['自我暗示 / 偷懒 / 羽栖 / 顺风 / 奇妙空间 / 嬉闹 新增分配'],
  source: 'Pokémon US · Balance Patch Update: December 2026',
};
