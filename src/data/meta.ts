/**
 * Pokémon Champions · Reg M-D 真实环境快照
 * 来源：Pikalytics (https://www.pikalytics.com/champions)，采集 2026-12-18，59,781 games
 * 口径：Showdown rated replays 使用率 + 游戏内 Ranked Battle Data 排名
 * 2026-12-23 复核：上游页面仍为 12-18 数据（59,781 games）；按官方 Top20 表校正 usage/winRate/tier 的录入错位
 */
export const META_SNAPSHOT = {
  rule: 'Reg M-D',
  updated: '2026-12-18',
  checked: '2026-12-23',
  games: 59781,
  source: 'Pikalytics · Showdown rated replays & In-game Ranked Battle Data',
};

export interface MetaRow {
  showdown: number; ingame: number; name: string; tier: 'S' | 'A' | 'B' | 'C' | 'D';
  usage: number; winRate: number; brought: number;
}

/** Showdown 前 20 使用率榜（含游戏内排名对照） */
export const META_TOP20: MetaRow[] = [
  { showdown: 1, ingame: 1, name: '轰擂金刚猩', tier: 'S', usage: 52.5, winRate: 49.9, brought: 65.6 },
  { showdown: 2, ingame: 2, name: '大狃拉', tier: 'S', usage: 41.2, winRate: 50.8, brought: 70.1 },
  { showdown: 3, ingame: 3, name: '席多蓝恩', tier: 'S', usage: 29.9, winRate: 50.0, brought: 69.1 },
  { showdown: 4, ingame: 11, name: '幽尾玄鱼', tier: 'A', usage: 28.0, winRate: 51.1, brought: 74.9 },
  { showdown: 5, ingame: 10, name: '炽焰咆哮虎', tier: 'A', usage: 24.2, winRate: 48.4, brought: 75.1 },
  { showdown: 6, ingame: 6, name: '雷吉铎拉戈', tier: 'A', usage: 21.9, winRate: 53.6, brought: 75.7 },
  { showdown: 7, ingame: 4, name: '风妖精', tier: 'A', usage: 20.1, winRate: 50.2, brought: 70.8 },
  { showdown: 8, ingame: 8, name: '烈咬陆鲨', tier: 'B', usage: 19.0, winRate: 49.5, brought: 56.0 },
  { showdown: 9, ingame: 12, name: '雪妖女', tier: 'A', usage: 17.7, winRate: 50.4, brought: 74.6 },
  { showdown: 10, ingame: 7, name: '雷吉艾勒奇', tier: 'B', usage: 16.8, winRate: 48.3, brought: 62.0 },
  { showdown: 11, ingame: 9, name: '雷丘', tier: 'A', usage: 16.7, winRate: 51.1, brought: 58.2 },
  { showdown: 12, ingame: 18, name: '暴飞龙', tier: 'B', usage: 16.4, winRate: 50.1, brought: 64.6 },
  { showdown: 13, ingame: 5, name: '西狮海壬', tier: 'A', usage: 16.3, winRate: 50.1, brought: 60.3 },
  { showdown: 14, ingame: 16, name: '仆刀将军', tier: 'A', usage: 16.2, winRate: 53.2, brought: 68.0 },
  { showdown: 15, ingame: 28, name: '永恒花蓓蓓', tier: 'B', usage: 15.3, winRate: 49.7, brought: 55.0 },
  { showdown: 16, ingame: 14, name: '喷火龙', tier: 'B', usage: 14.5, winRate: 50.6, brought: 73.4 },
  { showdown: 17, ingame: 19, name: '赛富豪', tier: 'B', usage: 13.6, winRate: 49.9, brought: 61.0 },
  { showdown: 18, ingame: 13, name: '奇麒麟', tier: 'B', usage: 12.2, winRate: 52.5, brought: 66.0 },
  { showdown: 19, ingame: 15, name: '爱管侍（雌）', tier: 'B', usage: 10.1, winRate: 50.2, brought: 64.0 },
  { showdown: 20, ingame: 21, name: '铝钢桥龙', tier: 'B', usage: 9.9, winRate: 49.5, brought: 84.6 },
];

/** 最佳首发组合（双打，胜率 + 样本数） */
export const BEST_LEADS = [
  { pair: ['具甲武者', '大嘴鸥'], winRate: 66.1, games: 292 },
  { pair: ['雷吉铎拉戈', '大狃拉'], winRate: 62.1, games: 1000 },
  { pair: ['幽尾玄鱼', '大嘴鸥'], winRate: 64.0, games: 386 },
  { pair: ['雪妖女', '仆刀将军'], winRate: 64.5, games: 327 },
  { pair: ['仆刀将军', '暴飞龙'], winRate: 64.6, games: 316 },
];

/** 顶级锦标赛队伍 */
export const TOP_TEAMS = [
  { player: 'AdityaKS', record: '13-1', event: "Maddo's Cup #14", team: ['雷吉铎拉戈', '爱管侍（雌）', '超级沙奈朵', '烈箭鹰', '代拉基翁', '超级耿鬼'] },
  { player: 'Gus_0Z', record: '11-0', event: 'Mons at Noon #2', team: ['风妖精', '雷吉铎拉戈', '超级巨金怪', '大狃拉', '爱管侍', '超级喷火龙Y'] },
  { player: 'jnrsalvador', record: '8-0', event: 'Tuesday Throwdowns #5', team: ['炽焰咆哮虎', '轰擂金刚猩', '幽尾玄鱼', '大狃拉', '永恒花蓓蓓', '超级烈咬陆鲨'] },
  { player: 'lorcylovesyou', record: '12-0', event: 'Covert Cloak Champions #1', team: ['大狃拉', '轰擂金刚猩', '超级暴飞龙', '席多蓝恩', '超级雷丘Y', '西狮海壬'] },
];

/** 版本趋势 Rising & Falling */
export const MOVERS = {
  rising: [
    { name: '红莲铠骑', from: 'CD', to: 'C', rank: 40, usage: 3.1, winRate: 51.2, delta: 5 },
    { name: '败露球菇', from: 'C', to: 'C', rank: 36, usage: 4.6, winRate: 48.5, delta: 3 },
    { name: '喷火龙', from: 'B', to: 'B', rank: 16, usage: 14.5, winRate: 50.6, delta: 2 },
    { name: '爱管侍（雌）', from: 'B', to: 'B', rank: 19, usage: 10.1, winRate: 50.2, delta: 2 },
  ],
  falling: [
    { name: '拉帝欧斯', from: 'DC', to: 'D', rank: 44, usage: 3.1, winRate: 47.2, delta: -3 },
    { name: '烈咬陆鲨', from: 'BA', to: 'B', rank: 8, usage: 19.0, winRate: 49.5, delta: -2 },
    { name: '妙蛙花', from: 'C', to: 'C', rank: 38, usage: 2.1, winRate: 53.7, delta: -2 },
    { name: '妖火红狐', from: 'C', to: 'C', rank: 39, usage: 2.1, winRate: 51.3, delta: -2 },
  ],
};

/** 平台差异（Showdown vs In-game 排名差） */
export const PLATFORM_DIFF = {
  strongerIngame: [
    { name: '西狮海壬', sd: 13, ig: 5, diff: 8 },
    { name: '奇麒麟', sd: 18, ig: 13, diff: 5 },
    { name: '爱管侍（雌）', sd: 19, ig: 15, diff: 4 },
    { name: '姆克鹰', sd: 21, ig: 17, diff: 4 },
  ],
  strongerShowdown: [
    { name: '永恒花蓓蓓', sd: 15, ig: 28, diff: 13 },
    { name: '幽尾玄鱼', sd: 4, ig: 11, diff: 7 },
    { name: '暴飞龙', sd: 12, ig: 18, diff: 6 },
    { name: '炽焰咆哮虎', sd: 5, ig: 10, diff: 5 },
  ],
};
