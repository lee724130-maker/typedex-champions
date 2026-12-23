#!/usr/bin/env node
/**
 * 将 Limitless 真实队伍表 + Pikalytics 主流 SP 参考 → 中文结构化热门配队排行榜
 * 输出：src/data/real/top-teams.json
 *
 * 口径透明：
 * - 物种 / 道具 / 特性 / 性格 / 4 招：来自 Limitless 公开队伍表（选手实测，100% 真实）
 * - SP 点数：赛事公开队伍表按规则不含个人点数，故展示 Pikalytics 该宝可梦的
 *   「环境主流 SP 分配」（Ranked Battle Data 2026-12-18）并显式标注为参考值
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
const D = '.dataset';

const raw = JSON.parse(readFileSync('.dataset/top-teams-raw.json', 'utf8'));
const spBuilds = JSON.parse(readFileSync('.dataset/sp-builds.json', 'utf8'));
const data = JSON.parse(readFileSync('src/data/real/champions-data.json', 'utf8'));
const norm = s => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');

const pokeByEn = Object.fromEntries(data.pokemon.map(p => [norm(p.en), p]));
const moveByEn = Object.fromEntries(data.moves.map(m => [norm(m.en), m.name]));
const itemByEn = Object.fromEntries(data.items.map(i => [norm(i.en), i.name]));
// 用 PokeAPI 官方 CSV 建立英文特性 → 简体中文映射（313 条，覆盖全部）
const csv = p => readFileSync(join(D, p), 'utf8').trim().split(/\r?\n/).map(l => l.split(','));
const id2en = {}, id2zh = {};
csv('abilities.csv').forEach(r => { if (r[0] !== 'id') id2en[r[0]] = r[1]; });
csv('ability_names.csv').forEach(r => {
  if (r[1] === '9') id2en[r[0]] = r[2];
  if (r[1] === '12') id2zh[r[0]] = r[2];
});
const abilByEn = {};
Object.entries(id2en).forEach(([id, en]) => { if (id2zh[id]) abilByEn[norm(en)] = id2zh[id]; });
Object.assign(abilByEn, { commander: '指挥', stormdrain: '引水' });

// 补充英文名映射（Showdown / Limitless 命名 → 本项目规范英文名或中文名）
const POKE_ALIAS = {
  'indeedeefemale': 'indeedeefemale', 'indeedeef': 'indeedeefemale',
  'floetteeternal': 'mega-floette', 'ninetalesalola': 'alolan-ninetales',
  'rotomwash': 'rotom-wash', 'garchompmegaz': 'mega-garchomp',
  'charizardmegay': 'mega-charizard-y', 'raichumegay': 'mega-raichu-y',
  'raichumegax': 'mega-raichu-x', 'gardevoirmega': 'mega-gardevoir',
  'gengarmega': 'mega-gengar', 'metagrossmega': 'mega-metagross',
  'salamencemega': 'mega-salamence', 'tyranitarmega': 'mega-tyranitar',
  'froslassmega': 'mega-froslass', 'staraptormega': 'mega-staraptor',
  'golisopodmega': 'mega-golisopod', 'heatranmega': 'mega-heatran',
  'sceptilemega': 'mega-sceptile', 'swampertmega': 'mega-swampert',
  'starmiemega': 'mega-starmie', 'scovillainmega': 'mega-scovillain',
};
// 携带 Mega 石时，优先匹配对应超级形态（M-D 每场限一次 Mega）
const MEGA_STONE_FORM = {
  charizarditey: 'mega-charizard-y', charizarditex: 'mega-charizard-x',
  gardevoirite: 'mega-gardevoir', gengarite: 'mega-gengar',
  metagrossite: 'mega-metagross', salamencite: 'mega-salamence',
  tyranitarite: 'mega-tyranitar', garchompitez: 'mega-garchomp',
  garchompite: 'mega-garchomp', raichunitey: 'mega-raichu-y',
  raichunitex: 'mega-raichu-x', froslassite: 'mega-froslass',
  staraptite: 'mega-staraptor', golisopite: 'mega-golisopod',
  heatranite: 'mega-heatran', sceptilite: 'mega-sceptile',
  swampertite: 'mega-swampert', starminite: 'mega-starmie',
  floettite: 'mega-floette',
};
const EN_NATURE = {
  Adamant: '固执', Jolly: '开朗', Timid: '胆小', Modest: '内敛',
  Bold: '大胆', Calm: '沉着', Careful: '慎重', Impish: '淘气',
  Naive: '天真', Lonely: '怕寂寞', Gentle: '温和',
  Serious: '认真', Hardy: '认真', Quirky: '认真', Docile: '认真',
  Relaxed: '悠闲', Sassy: '悠闲', Brave: '勇敢', Quiet: '安静',
};
const ABIL_ALIAS = {
  "dragon'smaw": '龙之牙', 'dragonmaw': '龙之牙', 'grassysurge': '草丛之主',
  'psychicsurge': '精神制造者', 'galewings': '疾风之翼', 'justified': '正义之心',
  'cursedbody': '咒术之躯', 'synchronize': '同步', 'hospitality': '款待',
  'important': '', // placeholder
};

function mapPokemon(en) {
  const k = norm(en);
  const aliasKey = POKE_ALIAS[k];
  return pokeByEn[norm(aliasKey || k)] || pokeByEn[k];
}
function mapAbility(en) {
  if (!en) return '';
  const k = norm(en);
  if (abilByEn[k]) return abilByEn[k];
  if (ABIL_ALIAS[k]) return ABIL_ALIAS[k];
  return en;
}
function mapSp(rawName) {
  const b = spBuilds[rawName];
  if (!b) return { text: '暂无统计', share: null };
  const ST = { HP: 'HP', Atk: '攻', Def: '防', SpA: '特攻', SpD: '特防', Spe: '速' };
  return {
    text: b.spread.map(p => `${p.sp} ${ST[p.stat] || p.stat}`).join(' / '),
    share: b.share,
  };
}

const teams = [];
for (const t of raw) {
  const mons = t.pokemon.map(m => {
    const megaForm = MEGA_STONE_FORM[norm(m.item)];
    const megaPoke = megaForm ? pokeByEn[norm(megaForm)] : null;
    const p = megaPoke || mapPokemon(m.name);
    if (!p) throw new Error(`未映射宝可梦: ${m.name} (item=${m.item})`);
    const sp = mapSp(m.name);
    return {
      name: p.name,
      en: p.en,
      item: itemByEn[norm(m.item)] || m.item || '无道具',
      ability: mapAbility(m.ability),
      nature: EN_NATURE[m.nature] || m.nature || '认真',
      moves: m.moves.map(mv => moveByEn[norm(mv)] || mv),
      sp: sp.text,
      spShare: sp.share,
      isMega: Boolean(megaPoke),
    };
  });
  // 热度分：榜单排名 + 战绩胜率（用于从高到低排序展示）
  const [w, l] = String(t.record).split('-').map(Number);
  const winRate = w + l ? +(w / (w + l) * 100).toFixed(1) : 0;
  teams.push({
    rank: t.rank,
    player: t.player,
    record: t.record,
    winRate,
    event: t.event,
    archetype: t.archetype,
    source: t.url,
    pokemon: mons,
  });
}
teams.sort((a, b) => a.rank - b.rank);

// 体系占比（Pikalytics Top Archetypes 官方口径）
const archetypes = [
  { name: '顺风', en: 'Tailwind', share: 58.0, teams: 116 },
  { name: '空间', en: 'Trick Room', share: 23.0, teams: 46 },
  { name: '晴天', en: 'Sun', share: 20.0, teams: 40 },
  { name: '雨天', en: 'Rain', share: 11.0, teams: 22 },
  { name: '沙暴', en: 'Sand', share: 6.0, teams: 12 },
];
const ARCH_ZH = { Tailwind: '顺风', 'Trick Room': '空间', Sun: '晴天', Rain: '雨天', Sand: '沙暴', Balance: '平衡' };
teams.forEach(t => { t.archetypeZh = ARCH_ZH[t.archetype] || t.archetype; });

const out = {
  updated: '2026-12-18',
  source: 'Pikalytics Top Teams · Limitless 公开队伍表',
  spSource: 'Pikalytics Best Stat Point Builds · Pokemon Champions Ranked Battle Data（环境主流参考，非选手实测）',
  teams,
  archetypes,
};
writeFileSync('src/data/real/top-teams.json', JSON.stringify(out));

console.log(`热门配队排行榜构建完成: ${teams.length} 支队伍 × 6 只 = ${teams.length * 6} 条配置`);
const missAbil = teams.flatMap(t => t.pokemon).filter(m => /^[A-Za-z]/.test(m.ability));
const missMove = teams.flatMap(t => t.pokemon).flatMap(m => m.moves).filter(mv => /^[A-Za-z]/.test(mv));
const missItem = teams.flatMap(t => t.pokemon).filter(m => /^[A-Za-z]/.test(m.item));
console.log('未映射特性:', missAbil.length ? [...new Set(missAbil.map(m => m.ability))].join(' | ') : '无');
console.log('未映射招式:', missMove.length ? [...new Set(missMove)].join(' | ') : '无');
console.log('未映射道具:', missItem.length ? [...new Set(missItem.map(m => m.item))].join(' | ') : '无');
console.log('示例 #1', teams[0].player, teams[0].pokemon.map(m => `${m.name}[${m.item}/${m.nature}]`).join(' / '));
