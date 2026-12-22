import { POKEMON_BY_NAME, MOVE_BY_NAME, MOVE_BY_EN, ITEM_BY_EN, Pokemon } from '../data';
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

/** Showdown 英文性格 → 本项目中文性格（常见对局性格） */
const EN_NATURE: Record<string, string> = {
  Adamant: '固执', Jolly: '开朗', Timid: '胆小', Modest: '内敛',
  Bold: '大胆', Calm: '沉着', Careful: '慎重', Impish: '淘气',
  Naive: '天真', Lonely: '怕寂寞', Gentle: '温和',
  Serious: '认真', Hardy: '认真', Quirky: '认真', Docile: '认真',
};

export interface LegalityIssue {
  slot: number;
  level: 'error' | 'warn';
  message: string;
}

/** M-D 赛制合法性检查：名单、招式学习集、SP 预算、重复持有物、每场一次 Mega、牵绊变身 */
export function checkLegality(team: TeamSlot[]): LegalityIssue[] {
  const issues: LegalityIssue[] = [];
  const itemOwners = new Map<string, number[]>();
  let megaCount = 0;

  team.forEach((s, i) => {
    const p = POKEMON_BY_NAME[s.name];
    if (!p) { issues.push({ slot: i, level: 'error', message: `未找到宝可梦「${s.name}」` }); return; }
    if (!p.inChampions) issues.push({ slot: i, level: 'error', message: `${p.name} 不在 Champions M-D 可用名单` });
    const total = spTotal(s.sp);
    if (total > SP_TOTAL) issues.push({ slot: i, level: 'error', message: `${p.name} SP 总计 ${total} > ${SP_TOTAL}` });
    Object.entries(s.sp).forEach(([k, v]) => {
      if (v > SP_MAX || v < 0) issues.push({ slot: i, level: 'error', message: `${p.name} ${k} SP 越界 (${v})` });
    });
    s.moves.forEach(m => {
      if (!MOVE_BY_NAME[m]) issues.push({ slot: i, level: 'warn', message: `${p.name} 招式「${m}」不在 Champions 可用招式库` });
      else if (!p.learnset.includes(m)) issues.push({ slot: i, level: 'warn', message: `${p.name} 可能学不会「${m}」` });
    });

    // M-D：禁止 2 只及以上携带相同持有物
    if (s.item && s.item !== '无道具') {
      const owners = itemOwners.get(s.item) || [];
      owners.push(i);
      itemOwners.set(s.item, owners);
    }
    // M-D：每场对战只能超级进化一次
    if (/^超级/.test(p.name) || /超级石/.test(s.item)) megaCount++;
    // M-D：甲贺忍蛙（牵绊变身）无法训练更改特性
    if (p.en === 'greninja' || p.en === 'greninja-battle-bond') {
      if (s.ability !== '牵绊变身') issues.push({ slot: i, level: 'error', message: 'M-D 中甲贺忍蛙必须为「牵绊变身」，且无法更改' });
    }
  });

  itemOwners.forEach((owners, item) => {
    if (owners.length >= 2) issues.push({
      slot: owners[0], level: 'error',
      message: `M-D 禁止重复持有物：「${item}」被 #${owners.map(i => i + 1).join(' / #')} 同时携带`,
    });
  });
  if (megaCount >= 2) issues.push({ slot: 0, level: 'error', message: `M-D 每场只能超级进化一次（当前 ${megaCount} 处 Mega 配置）` });

  return issues;
}

/** 判断某道具是否为 M-D 新增可用持有物 */
export function isMdNewItem(name: string): boolean { return MD_NEW_ITEM_NAMES.has(name); }

/** 解析 Showdown / PokePaste 队伍文本 */
export function parsePokePaste(text: string): TeamSlot[] {
  const blocks = text.trim().split(/\n\s*\n/).filter(b => b.trim());
  const out: TeamSlot[] = [];
  for (const b of blocks) {
    const lines = b.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    if (!lines.length) continue;
    const first = lines[0].replace(/\s*\(.*?\)\s*/g, '').replace(/\s*@.*$/, '').trim();
    const p: Pokemon | undefined = POKEMON_BY_NAME[first] ||
      Object.values(POKEMON_BY_NAME).find(x => x.en.toLowerCase() === first.toLowerCase());
    if (!p) continue;
    const itemLine = lines[0].match(/@\s*(.+)$/);
    const rawItem = itemLine ? itemLine[1].trim() : '无道具';
    const kItem = rawItem.toLowerCase().replace(/[^a-z0-9]/g, '');
    const item = rawItem === '无道具' ? rawItem : (ITEM_BY_EN[kItem]?.name || rawItem);
    const ability = lines.find(l => l.startsWith('Ability:'))?.replace('Ability:', '').trim() || p.abilities[0] || '';
    const rawNature = lines.find(l => /Nature$/i.test(l))?.replace(/\s*Nature$/i, '').trim() || '认真';
    const nature = EN_NATURE[rawNature] || rawNature;
    const moves = lines.filter(l => /^- /.test(l)).map(l => {
      const en = l.slice(2).trim();
      return MOVE_BY_NAME[en] ? en : (MOVE_BY_EN[en.toLowerCase().replace(/[^a-z0-9]/g, '')]?.name || en);
    }).slice(0, 4);
    // Showdown EV 行 → Champions SP（官方精确换算：前 4 EV = 1 SP，此后每 8 EV = 1 SP）
    const sp: Spread = { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 };
    const evLine = lines.find(l => l.startsWith('EVs:'));
    if (evLine) {
      const map: Record<string, keyof Spread> = { HP: 'hp', Atk: 'atk', Def: 'def', SpA: 'spa', SpD: 'spd', Spe: 'spe' };
      for (const m of evLine.matchAll(/(\d+)\s+(HP|Atk|Def|SpA|SpD|Spe)/g)) {
        const k = map[m[2]]; if (k) sp[k] = Math.min(SP_MAX, evToSp(+m[1]));
      }
    }
    out.push({ name: p.name, nature, item, ability, sp, moves: moves.length ? moves : p.topMoves.slice(0, 4) });
    if (out.length >= 6) break;
  }
  return out;
}

export function toPokePaste(team: TeamSlot[]): string {
  return team.map(s => {
    const p = POKEMON_BY_NAME[s.name];
    const evs = Object.entries(s.sp).filter(([, v]) => v > 0)
      .map(([k, v]) => `${4 + (v - 1) * 8} ${({ hp: 'HP', atk: 'Atk', def: 'Def', spa: 'SpA', spd: 'SpD', spe: 'Spe' } as any)[k]}`).join(' / ');
    return [
      `${p?.en || s.name} ${s.item !== '无道具' ? '@ ' + s.item : ''}`.trim(),
      `Ability: ${s.ability}`,
      evs ? `EVs: ${evs}` : '',
      `${s.nature} Nature`,
      ...s.moves.map(m => `- ${MOVE_BY_NAME[m]?.en || m}`),
    ].filter(Boolean).join('\n');
  }).join('\n\n');
}
