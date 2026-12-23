import { POKEMON_BY_NAME, getMove, Move } from '../data';
import { META_TOP20, TOP_TEAMS } from '../data/meta';
import { Combatant, Field, DEFAULT_FIELD, computeMoves, DamageResult } from './damage';
import { calcStat, SP_PRESETS } from './sp';
import { TeamSlot } from './team';

/**
 * 阶段 B · 对位胜负预测与推荐换人
 * 全部复用单一 DamageEngine（16 档 roll）+ 官方精确 SP 公式，杜绝公式漂移。
 * 评分口径透明：威胁值 = 最优一击最大伤害% + OHKO 概率 × 0.4；
 * 对位分 = 我方威胁 − 敌方威胁 + 速度先手修正（±6），≥15 优势 / ≤−15 劣势 / 其余均势。
 */

export type Verdict = '优势' | '均势' | '劣势';

export function slotToCombatant(s: TeamSlot): Combatant | null {
  const p = POKEMON_BY_NAME[s.name];
  if (!p) return null;
  return { pokemon: p, nature: s.nature, sp: s.sp, item: s.item, ability: s.ability };
}

/** 由宝可梦名自动构造合理的假想敌配置（按物攻/特攻种族值选模板） */
export function autoSlot(name: string): TeamSlot | null {
  const p = POKEMON_BY_NAME[name];
  if (!p) return null;
  const physical = p.base.atk >= p.base.spa;
  const preset = physical ? SP_PRESETS['极速物攻'] : SP_PRESETS['极速特攻'];
  const moves = p.topMoves.slice(0, 4).map(n => p.learnset.find(x => x.includes(n)) || p.learnset[0]).filter(Boolean);
  return {
    name: p.name, nature: physical ? '固执' : '内敛', item: '无道具',
    ability: p.abilities[0] || '', sp: { ...preset },
    moves: moves.length ? moves : p.learnset.slice(0, 4),
  };
}

/** 预设假想敌（含 4 支真实锦标赛队伍 + M-D 使用率 Top6 自动队） */
export interface EnemyPreset { id: string; label: string; team: TeamSlot[] }
export function enemyPresets(): EnemyPreset[] {
  const out: EnemyPreset[] = TOP_TEAMS.map(t => ({
    id: t.player, label: `${t.event} · ${t.player} (${t.record})`,
    team: t.team.map(autoSlot).filter((x): x is TeamSlot => Boolean(x)),
  }));
  const top6 = META_TOP20.slice(0, 6).map(r => autoSlot(r.name)).filter((x): x is TeamSlot => Boolean(x));
  out.unshift({ id: 'meta-top6', label: 'M-D 使用率 Top6（自动配置）', team: top6 });
  return out;
}

export interface MatchupEval {
  ally: string;
  enemy: string;
  allyBest: DamageResult | null;
  enemyBest: DamageResult | null;
  allySpeed: number;
  enemySpeed: number;
  score: number;
  verdict: Verdict;
}

const threat = (d: DamageResult | null) => d ? d.maxPct + d.ohkoChance * 0.4 : 0;

/** 单只对位评估：双方各自最优一击 + 速度先手 */
export function evaluateMatchup(ally: TeamSlot, enemy: TeamSlot, field: Field = DEFAULT_FIELD): MatchupEval | null {
  const a = slotToCombatant(ally), e = slotToCombatant(enemy);
  if (!a || !e) return null;
  const aMoves = ally.moves.map(getMove).filter((m): m is Move => Boolean(m));
  const eMoves = enemy.moves.map(getMove).filter((m): m is Move => Boolean(m));
  const aBest = computeMoves(a, e, field, aMoves.map(m => m.name))[0] || null;
  const eBest = computeMoves(e, a, field, eMoves.map(m => m.name))[0] || null;
  const aSpe = calcStat(a.pokemon.base, a.sp, a.nature).spe;
  const eSpe = calcStat(e.pokemon.base, e.sp, e.nature).spe;
  const speedBonus = aSpe > eSpe ? 6 : aSpe < eSpe ? -6 : 0;
  const score = +(threat(aBest) - threat(eBest) + speedBonus).toFixed(1);
  return {
    ally: ally.name, enemy: enemy.name, allyBest: aBest, enemyBest: eBest,
    allySpeed: aSpe, enemySpeed: eSpe, score,
    verdict: score >= 15 ? '优势' : score <= -15 ? '劣势' : '均势',
  };
}

export interface MatchupReport {
  matrix: (MatchupEval | null)[][];
  /** 我方每只对敌方全队的净优势分（选首发依据） */
  leadScores: { index: number; name: string; score: number; wins: number; losses: number }[];
  bestLead: { index: number; name: string; score: number } | null;
  /** 我方最危险的对位（分最低） */
  danger: MatchupEval[];
  /** 针对指定敌方 index，我方最优应对（分最高） */
  switchIn: (enemyIndex: number) => { index: number; name: string; score: number; eval: MatchupEval } | null;
}

export function analyzeTeamMatchup(allyTeam: TeamSlot[], enemyTeam: TeamSlot[], field: Field = DEFAULT_FIELD): MatchupReport {
  const matrix = allyTeam.map(a => enemyTeam.map(e => evaluateMatchup(a, e, field)));
  const leadScores = allyTeam.map((a, i) => {
    const row = matrix[i].filter((x): x is MatchupEval => Boolean(x));
    const score = +(row.reduce((s, x) => s + x.score, 0) / (row.length || 1)).toFixed(1);
    return {
      index: i, name: a.name, score,
      wins: row.filter(x => x.verdict === '优势').length,
      losses: row.filter(x => x.verdict === '劣势').length,
    };
  }).sort((a, b) => b.score - a.score);
  const bestLead = leadScores.length ? { index: leadScores[0].index, name: leadScores[0].name, score: leadScores[0].score } : null;
  const danger = matrix.flat().filter((x): x is MatchupEval => Boolean(x))
    .sort((a, b) => a.score - b.score).slice(0, 6);
  const switchIn = (enemyIndex: number) => {
    const candidates = allyTeam.map((_, i) => matrix[i][enemyIndex])
      .filter((x): x is MatchupEval => Boolean(x))
      .sort((a, b) => b.score - a.score);
    if (!candidates.length) return null;
    const top = candidates[0];
    const idx = allyTeam.findIndex((s, i) => s.name === top.ally && matrix[i][enemyIndex] === top);
    return { index: idx, name: top.ally, score: top.score, eval: top };
  };
  return { matrix, leadScores, bestLead, danger, switchIn };
}
