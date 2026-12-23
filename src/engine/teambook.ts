import { TeamSlot } from './team';

export interface TeamBookEntry {
  id: string;
  name: string;
  slots: TeamSlot[];
  updated: number;
}
export interface TeamBook {
  active: string;
  teams: TeamBookEntry[];
}
export interface KVStorage {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
}

export const TEAMBOOK_KEY = 'typedex_v2_teambook';
export const LEGACY_TEAM_KEY = 'typedex_v2_team';
export const TEAMBOOK_MAX = 12;
export const TEAM_SIZE = 6;

const uid = () => `t_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
const clone = (slots: TeamSlot[]): TeamSlot[] =>
  slots.slice(0, TEAM_SIZE).map(s => ({ ...s, sp: { ...s.sp }, moves: [...s.moves] }));

export function makeEntry(name: string, slots: TeamSlot[], ts = Date.now()): TeamBookEntry {
  return { id: uid(), name: name.trim() || '未命名队伍', slots: clone(slots), updated: ts };
}

export function emptyTeamBook(defaultSlots: TeamSlot[]): TeamBook {
  const first = makeEntry('我的队伍 1', defaultSlots);
  return { active: first.id, teams: [first] };
}

/** 容错归一化：兼容旧单套存档、空存档、超限套数 */
export function normalizeBook(raw: unknown, defaultSlots: TeamSlot[]): TeamBook {
  const obj = raw && typeof raw === 'object' ? raw as any : null;
  if (!obj || !Array.isArray(obj.teams) || !obj.teams.length) return emptyTeamBook(defaultSlots);
  const teams: TeamBookEntry[] = obj.teams.slice(0, TEAMBOOK_MAX).map((t: any) => ({
    id: typeof t?.id === 'string' && t.id ? t.id : uid(),
    name: typeof t?.name === 'string' && t.name.trim() ? t.name.trim() : '未命名队伍',
    slots: Array.isArray(t?.slots) && t.slots.length ? clone(t.slots) : clone(defaultSlots),
    updated: typeof t?.updated === 'number' ? t.updated : Date.now(),
  }));
  const active = teams.some(t => t.id === obj.active) ? obj.active : teams[0].id;
  return { active, teams };
}

export function addTeam(book: TeamBook, name: string, slots: TeamSlot[]): TeamBook {
  if (book.teams.length >= TEAMBOOK_MAX) return book;
  const entry = makeEntry(name || `我的队伍 ${book.teams.length + 1}`, slots);
  return { active: entry.id, teams: [...book.teams, entry] };
}
export function duplicateTeam(book: TeamBook, id: string): TeamBook {
  const src = book.teams.find(t => t.id === id);
  if (!src || book.teams.length >= TEAMBOOK_MAX) return book;
  return addTeam(book, `${src.name}（副本）`, src.slots);
}
export function renameTeam(book: TeamBook, id: string, name: string): TeamBook {
  const clean = name.trim();
  if (!clean) return book;
  return { ...book, teams: book.teams.map(t => t.id === id ? { ...t, name: clean, updated: Date.now() } : t) };
}
export function deleteTeam(book: TeamBook, id: string): TeamBook {
  if (book.teams.length <= 1) return book; // 至少保留一套
  const teams = book.teams.filter(t => t.id !== id);
  return { active: book.active === id ? teams[0].id : book.active, teams };
}
export function selectTeam(book: TeamBook, id: string): TeamBook {
  return book.teams.some(t => t.id === id) ? { ...book, active: id } : book;
}
export function updateTeamSlots(book: TeamBook, id: string, slots: TeamSlot[]): TeamBook {
  return { ...book, teams: book.teams.map(t => t.id === id ? { ...t, slots: clone(slots), updated: Date.now() } : t) };
}
export function activeEntry(book: TeamBook): TeamBookEntry {
  return book.teams.find(t => t.id === book.active) || book.teams[0];
}

/** 读取并自动迁移旧版单套 localStorage 存档 */
export function loadTeamBook(storage: KVStorage, defaultSlots: TeamSlot[]): TeamBook {
  try {
    const raw = storage.getItem(TEAMBOOK_KEY);
    if (raw) return normalizeBook(JSON.parse(raw), defaultSlots);
    const legacy = storage.getItem(LEGACY_TEAM_KEY);
    if (legacy) {
      const slots = JSON.parse(legacy);
      if (Array.isArray(slots) && slots.length) {
        const book = emptyTeamBook(slots);
        saveTeamBook(storage, book);
        return book;
      }
    }
  } catch {}
  return emptyTeamBook(defaultSlots);
}
export function saveTeamBook(storage: KVStorage, book: TeamBook): void {
  try { storage.setItem(TEAMBOOK_KEY, JSON.stringify(book)); } catch {}
}
