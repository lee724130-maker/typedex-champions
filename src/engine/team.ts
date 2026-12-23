import {
  POKEMON_BY_NAME, POKEMON_BY_EN, MOVE_BY_NAME, MOVE_BY_EN,
  ITEM_BY_EN, ITEM_BY_NAME, ABILITY_EN, ABILITY_BY_EN,
  NATURE_EN, NATURE_BY_EN, Pokemon,
} from '../data';
import { SP_MAX, SP_TOTAL, Spread, spTotal, evToSp } from './sp';
import { MD_NEW_ITEM_NAMES } from '../data/regulation-md';

export interface TeamSlot {
  name: string;
  nature: string;
  item: string;
  ability: string;
  sp: Spread;
  moves: string[];
}

const keyOf = (s: string) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');

/** 中文 → Showdown 标准物种名（Title Case；Mega 形态写成 Charizard-Mega-X 形式） */
function toShowdownSpecies(en: string): string {
  const m = en.match(/^mega-(.+?)(-(x|y))?$/);
  if (m) {
    const base = m[1].split('-').map(w => w[0].toUpperCase() + w.slice(1)).join('-');
    return `${base}-Mega${m[2] ? m[2].toUpperCase() : ''}`;
  }
  return en.split('-').map(w => w[0].toUpperCase() + w.slice(1)).join('-');
}
/** Showdown 物种名 → 数据内核实体（兼容 Mega Venusaur / Venusaur-Mega / mega-venusaur / Alolan Ninetales） */
function fromShowdownSpecies(raw: string): Pokemon | undefined {
  if (POKEMON_BY_EN[keyOf(raw)]) return POKEMON_BY_EN[keyOf(raw)];
  const mega = raw.match(/^(.+?)-Mega(-[XY])?$/i);
  if (mega) return POKEMON_BY_EN[keyOf('mega-' + mega[1] + (mega[2] || ''))];
  const pref = raw.match(/^(Mega|Alolan|Hisuian|Galarian|Paldean)\s+(.+)$/i);
  if (pref) return POKEMON_BY_EN[keyOf(pref[1].toLowerCase() + '-' + pref[2])];
  const suffix = raw.match(/^(.+)-(Alola|Hisui|Galar|Paldea)$/i);
  if (suffix) return POKEMON_BY_EN[keyOf(suffix[2].toLowerCase() + '-' + suffix[1])];
  return undefined;
}

export interface LegalityIssue {
  slot: number;
  slots: number[];       // 涉及的全部槽位（用于界面精确定位高亮）
  level: 'error' | 'warn';
  message: string;
}

/** M-D 赛制合法性检查：名单、招式学习集、SP 预算、重复持有物、每场一次 Mega、牵绊变身 */
export function checkLegality(team: TeamSlot[]): LegalityIssue[] {
  const issues: LegalityIssue[] = [];
  const itemOwners = new Map<string, number[]>();
  const megaOwners: number[] = [];

  const add = (slot: number, level: 'error' | 'warn', message: string, slots?: number[]) =>
    issues.push({ slot, slots: slots || [slot], level, message });

  team.forEach((s, i) => {
    const p = POKEMON_BY_NAME[s.name];
    if (!p) { add(i, 'error', `未找到宝可梦「${s.name}」`); return; }
    if (!p.inChampions) add(i, 'error', `${p.name} 不在 Champions M-D 可用名单`);
    const total = spTotal(s.sp);
    if (total > SP_TOTAL) add(i, 'error', `${p.name} SP 总计 ${total} > ${SP_TOTAL}`);
    Object.entries(s.sp).forEach(([k, v]) => {
      if (v > SP_MAX || v < 0) add(i, 'error', `${p.name} ${k} SP 越界 (${v})`);
    });
    s.moves.forEach(m => {
      if (!MOVE_BY_NAME[m]) add(i, 'warn', `${p.name} 招式「${m}」不在 Champions 可用招式库`);
      else if (!p.learnset.includes(m)) add(i, 'warn', `${p.name} 可能学不会「${m}」`);
    });

    // M-D：禁止 2 只及以上携带相同持有物
    if (s.item && s.item !== '无道具') {
      const owners = itemOwners.get(s.item) || [];
      owners.push(i);
      itemOwners.set(s.item, owners);
    }
    // M-D：每场对战只能超级进化一次
    if (/^超级/.test(p.name) || /超级石/.test(s.item)) megaOwners.push(i);
    // M-D：甲贺忍蛙（牵绊变身）无法训练更改特性
    if (p.en === 'greninja' || p.en === 'greninja-battle-bond') {
      if (s.ability !== '牵绊变身') add(i, 'error', 'M-D 中甲贺忍蛙必须为「牵绊变身」，且无法更改');
    }
  });

  itemOwners.forEach((owners, item) => {
    if (owners.length >= 2) add(owners[0], 'error',
      `M-D 禁止重复持有物：「${item}」被 #${owners.map(i => i + 1).join(' / #')} 同时携带`, owners);
  });
  if (megaOwners.length >= 2) add(megaOwners[0], 'error',
    `M-D 每场只能超级进化一次（当前 ${megaOwners.length} 处 Mega 配置）`, megaOwners);

  return issues;
}

/** 判断某道具是否为 M-D 新增可用持有物 */
export function isMdNewItem(name: string): boolean { return MD_NEW_ITEM_NAMES.has(name); }

/** 解析 Showdown / PokePaste 队伍文本（中英文物种/道具/特性/性格/招式全标准化） */
export function parsePokePaste(text: string): TeamSlot[] {
  const blocks = text.trim().split(/\n\s*\n/).filter(b => b.trim());
  const out: TeamSlot[] = [];
  for (const b of blocks) {
    const lines = b.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    if (!lines.length) continue;
    const first = lines[0].replace(/\s*\(.*?\)\s*/g, '').replace(/\s*@.*$/, '').trim();
    const p: Pokemon | undefined = POKEMON_BY_NAME[first] || fromShowdownSpecies(first);
    if (!p) continue;
    const itemLine = lines[0].match(/@\s*(.+)$/);
    const rawItem = itemLine ? itemLine[1].trim() : '无道具';
    const item = rawItem === '无道具' ? rawItem
      : (ITEM_BY_EN[keyOf(rawItem)]?.name || ITEM_BY_NAME[rawItem]?.name || rawItem);
    const rawAbility = lines.find(l => l.startsWith('Ability:'))?.replace('Ability:', '').trim();
    const ability = rawAbility ? (ABILITY_BY_EN[keyOf(rawAbility)] || rawAbility) : (p.abilities[0] || '');
    const rawNature = lines.find(l => /Nature$/i.test(l))?.replace(/\s*Nature$/i, '').trim() || '认真';
    const nature = NATURE_BY_EN[keyOf(rawNature)] || rawNature;
    const moves = lines.filter(l => /^- /.test(l)).map(l => {
      const en = l.slice(2).trim();
      return MOVE_BY_NAME[en] ? en : (MOVE_BY_EN[keyOf(en)]?.name || en);
    }).slice(0, 4);
    // Showdown EV 行 → Champions SP（官方精确换算：前 4 EV = 1 SP，此后每 8 EV = 1 SP）
    const sp: Spread = { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 };
    const evLine = lines.find(l => l.startsWith('EVs:'));
    if (evLine) {
      const map: Record<string, keyof Spread> = { hp: 'hp', atk: 'atk', def: 'def', spa: 'spa', spd: 'spd', spe: 'spe' };
      for (const m of evLine.matchAll(/(\d+)\s+(HP|Atk|Def|SpA|SpD|Spe)/gi)) {
        const k = map[m[2].toLowerCase()]; if (k) sp[k] = Math.min(SP_MAX, evToSp(+m[1]));
      }
    }
    out.push({ name: p.name, nature, item, ability, sp, moves: moves.length ? moves : p.topMoves.slice(0, 4) });
    if (out.length >= 6) break;
  }
  return out;
}

/** 导出标准 Showdown 英文格式（Lv50 + 精确 EV 逆算 + 全字段中英标准化，可与 parsePokePaste 无损互转） */
export function toPokePaste(team: TeamSlot[]): string {
  return team.map(s => {
    const p = POKEMON_BY_NAME[s.name];
    const evs = Object.entries(s.sp).filter(([, v]) => v > 0)
      .map(([k, v]) => `${4 + (v - 1) * 8} ${({ hp: 'HP', atk: 'Atk', def: 'Def', spa: 'SpA', spd: 'SpD', spe: 'Spe' } as any)[k]}`).join(' / ');
    const itemEn = s.item !== '无道具' ? (ITEM_BY_NAME[s.item]?.en || s.item) : '';
    return [
      `${toShowdownSpecies(p?.en || s.name)}${itemEn ? ' @ ' + itemEn : ''}`,
      `Ability: ${ABILITY_EN[s.ability] || s.ability}`,
      'Level: 50',
      evs ? `EVs: ${evs}` : '',
      `${NATURE_EN[s.nature] || s.nature} Nature`,
      ...s.moves.map(m => `- ${MOVE_BY_NAME[m]?.en || m}`),
    ].filter(Boolean).join('\n');
  }).join('\n\n');
}
