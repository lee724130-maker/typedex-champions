import { LEADERBOARD, LeaderboardTeam, LeaderboardMon, POKEMON_BY_NAME, MOVE_BY_NAME } from '../data';
import { TeamSlot } from './team';
import { Spread } from './sp';

/**
 * 热门配队排行榜查询层
 * 数据口径：Pikalytics Top Teams（真实锦标赛成绩，从高到低）+ Limitless 公开队伍表逐只配置；
 * SP 为环境主流参考（非选手实测，已在界面标注）。
 */
export type SortKey = 'rank' | 'winRate';
export type ArchetypeFilter = '全部' | string;

/** 热度分 = 榜单排位权重 + 战绩胜率（用于展示从高到低的综合热度） */
export function heatScore(t: LeaderboardTeam): number {
  const rankWeight = Math.max(0, 100 - (t.rank - 1) * 3.5);
  return +(rankWeight * 0.7 + t.winRate * 0.3).toFixed(1);
}

export function rankedTeams(sort: SortKey = 'rank', archetype: ArchetypeFilter = '全部'): LeaderboardTeam[] {
  let list = LEADERBOARD.teams.slice();
  if (archetype !== '全部') list = list.filter(t => t.archetypeZh === archetype || t.archetype === archetype);
  return list.sort((a, b) => sort === 'winRate'
    ? b.winRate - a.winRate || a.rank - b.rank
    : a.rank - b.rank);
}

export function archetypeOptions(): string[] {
  return ['全部', ...LEADERBOARD.archetypes.map(a => a.name)];
}

/** 将 SP 参考字符串（如 "2 HP / 32 特攻 / 32 速"）解析为 Spread，供导入队伍工坊 */
const SP_KEY: Record<string, keyof Spread> = {
  HP: 'hp', 血: 'hp', 攻: 'atk', 防: 'def', 特攻: 'spa', 特防: 'spd', 速: 'spe',
};
export function parseSpText(text: string): Spread {
  const sp: Spread = { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 };
  for (const m of text.matchAll(/(\d+)\s*(HP|特攻|特防|攻|防|速|血)/g)) {
    const k = SP_KEY[m[2]];
    if (k) sp[k] = Math.min(32, +m[1]);
  }
  return sp;
}

/** 排行榜队伍 → 队伍工坊可编辑槽位（SP 为环境主流参考，性格/道具/招式/特性为真实配置） */
export function toTeamSlots(team: LeaderboardTeam): TeamSlot[] {
  return team.pokemon.map((m: LeaderboardMon) => {
    return {
      name: m.name,
      nature: m.nature,
      item: m.item,
      ability: m.ability,
      sp: parseSpText(m.sp),
      moves: m.moves.filter(mv => Boolean(MOVE_BY_NAME[mv])),
    };
  });
}

/** 队伍核心成员（用于榜单卡片展示 6 只精灵名） */
export function teamCoreNames(team: LeaderboardTeam): string[] {
  return team.pokemon.map(m => m.name);
}
