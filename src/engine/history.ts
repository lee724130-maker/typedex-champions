import { Combatant, Field, DamageResult, computeDamage } from './damage';
import { getMove } from '../data';
import { spTotal } from './sp';

/**
 * 阶段 B · 伤害计算对抗历史
 * 保存计算快照到 localStorage，支持对比不同 SP / 道具 / 场地下的伤害差异与一键回放。
 */
export interface CalcSnapshot {
  id: number;
  ts: number;
  attacker: Combatant;
  defender: Combatant;
  field: Field;
  moveName: string;
  minPct: number;
  maxPct: number;
  ohkoChance: number;
  label: string;
}

export const HISTORY_KEY = 'typedex_calc_history';
export const HISTORY_MAX = 12;

export function makeSnapshot(attacker: Combatant, defender: Combatant, field: Field, moveName: string): CalcSnapshot | null {
  const move = getMove(moveName);
  if (!move || move.power <= 0) return null;
  const r: DamageResult = computeDamage(attacker, defender, move, field);
  const flags = [
    field.lightScreen && '光墙', field.reflect && '反射壁', field.critical && '要害',
    field.weather !== 'none' && field.weather, field.terrain !== 'none' && field.terrain,
    attacker.item !== '无道具' && attacker.item,
  ].filter(Boolean).join('+');
  return {
    id: Date.now() + Math.floor(Math.random() * 1000),
    ts: Date.now(),
    attacker: JSON.parse(JSON.stringify(attacker)),
    defender: JSON.parse(JSON.stringify(defender)),
    field: { ...field },
    moveName, minPct: r.minPct, maxPct: r.maxPct, ohkoChance: r.ohkoChance,
    label: `${attacker.pokemon.name} ${moveName} → ${defender.pokemon.name}${flags ? ' · ' + flags : ''} · SP${spTotal(attacker.sp)}`,
  };
}

export function saveSnapshot(list: CalcSnapshot[], snap: CalcSnapshot): CalcSnapshot[] {
  return [snap, ...list].slice(0, HISTORY_MAX);
}

export function loadHistory(): CalcSnapshot[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr.slice(0, HISTORY_MAX) : [];
  } catch { return []; }
}

export function persistHistory(list: CalcSnapshot[]): void {
  try { localStorage.setItem(HISTORY_KEY, JSON.stringify(list)); } catch {}
}

/** 与当前一击的伤害差异（用于对比不同 SP/道具/场地配置） */
export function diffSnapshot(snap: CalcSnapshot, cur: { minPct: number; maxPct: number; ohkoChance: number }) {
  return {
    min: +(snap.minPct - cur.minPct).toFixed(1),
    max: +(snap.maxPct - cur.maxPct).toFixed(1),
    ohko: +(snap.ohkoChance - cur.ohkoChance).toFixed(1),
  };
}
