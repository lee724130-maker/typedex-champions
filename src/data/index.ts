import raw from './real/champions-data.json';
import topTeamsRaw from './real/top-teams.json';

export interface LeaderboardMon {
  name: string; en: string; item: string; ability: string; nature: string;
  moves: string[]; sp: string; spShare: number | null; isMega: boolean;
}
export interface LeaderboardTeam {
  rank: number; player: string; record: string; winRate: number;
  event: string; archetype: string; archetypeZh: string; source: string;
  pokemon: LeaderboardMon[];
}
export interface LeaderboardData {
  updated: string; source: string; spSource: string;
  teams: LeaderboardTeam[];
  archetypes: { name: string; en: string; share: number; teams: number }[];
}
export const LEADERBOARD = topTeamsRaw as unknown as LeaderboardData;

export interface BaseStats { hp: number; atk: number; def: number; spa: number; spd: number; spe: number }
export interface Pokemon {
  id: string; en: string; name: string; dex: number; types: string[];
  base: BaseStats; abilities: string[]; learnset: string[]; topMoves: string[]; inChampions: boolean;
}
export interface Move {
  en: string; name: string; type: string; category: '物理' | '特殊' | '变化';
  power: number; accuracy: number | null; pp: number | null; priority: number;
  target: string; isSpread: boolean; description: string;
  flinch?: number; patched130?: boolean; flags?: string[];
}
export interface Item { en: string; name: string }

export const DATA = raw as unknown as {
  pokemon: Pokemon[]; moves: Move[]; items: Item[]; types: string[];
  typeEn: Record<string, string>;
  meta: {
    version: string; lastUpdated: string; counts: Record<string, number>;
    regulation?: string; patch?: string; spFormula?: string;
    gimmicks?: { mega: boolean; tera: boolean; zmove: boolean; dynamax: boolean };
    balance130?: Record<string, { accuracy?: number; flinch?: number }>;
  };
};

export const POKEMON = DATA.pokemon;
export const MOVES = DATA.moves;
export const ITEMS = DATA.items;
export const TYPES = DATA.types;
export const CHAMPIONS_ROSTER = POKEMON.filter(p => p.inChampions);

const keyOf = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
export const POKEMON_BY_NAME: Record<string, Pokemon> = Object.fromEntries(POKEMON.map(p => [p.name, p]));
export const MOVE_BY_NAME: Record<string, Move> = Object.fromEntries(MOVES.map(m => [m.name, m]));
export const MOVE_BY_EN: Record<string, Move> = Object.fromEntries(MOVES.map(m => [keyOf(m.en), m]));
export const ITEM_BY_EN: Record<string, Item> = Object.fromEntries(ITEMS.map(i => [keyOf(i.en), i]));

export function getPokemon(name: string): Pokemon | undefined { return POKEMON_BY_NAME[name]; }
export function getMove(name: string): Move | undefined { return MOVE_BY_NAME[name]; }
export function searchPokemon(q: string): Pokemon[] {
  const k = q.trim().toLowerCase();
  if (!k) return CHAMPIONS_ROSTER;
  return POKEMON.filter(p => p.name.toLowerCase().includes(k) || p.en.toLowerCase().includes(k));
}
