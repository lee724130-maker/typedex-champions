#!/usr/bin/env node
/**
 * 构建 TypeDex v2 真实数据内核 → src/data/real/champions-data.json
 * 数据来源（均已在 .dataset/ 落地）：
 *   - PokeAPI：全量物种准确种族值/属性/特性/可学招式 + 简体中文名 (CC BY-SA 4.0)
 *   - pokemon-champions-data v1.1.0：258 首发名单、494 Champions 可用招式、583 道具、25 性格、学习集 (CC BY 4.0)
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = process.cwd();
const D = join(ROOT, '.dataset');
const OUT = join(ROOT, 'src', 'data', 'real');
const json = p => JSON.parse(readFileSync(join(D, p), 'utf8'));
const csv = p => readFileSync(join(D, p), 'utf8').trim().split(/\r?\n/).map(l => l.split(','));
const norm = s => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
const slug = s => String(s).toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');

// Showdown 官方 moves.ts 的招式 flags（contact/punch/bite/slicing/pulse 等），
// 用于精确判定招式类别相关特性（硬爪/铁拳/强壮之颚/锋锐/超级发射器），替代中文名正则近似。
const moveFlagsByEn = {};
if (existsSync(join(D, 'ps-moves.ts'))) {
  const src = readFileSync(join(D, 'ps-moves.ts'), 'utf8');
  for (const m of src.matchAll(/(\w+):\s*\{([\s\S]*?)\n\t\},/g)) {
    const nameM = m[2].match(/name:\s*"([^"]+)"/);
    const flagsM = m[2].match(/flags:\s*\{([^}]*)\}/);
    if (!nameM) continue;
    const flags = [];
    if (flagsM) for (const f of flagsM[1].matchAll(/(\w+)\s*:/g)) flags.push(f[1]);
    moveFlagsByEn[norm(nameM[1])] = flags;
  }
}

function enZhMap(mainCsv, nameCsv) {
  const id2en = {}, id2zh = {};
  csv(mainCsv).forEach(r => { const id = r[0]; if (id !== 'id') id2en[id] = r[1]; });
  csv(nameCsv).forEach(r => { if (r[1] === '9') id2en[r[0]] = r[2]; });
  csv(nameCsv).forEach(r => { if (r[1] === '12') id2zh[r[0]] = r[2]; });
  const map = {};
  Object.entries(id2en).forEach(([id, en]) => { if (id2zh[id]) map[norm(en)] = id2zh[id]; });
  return map;
}
const pokeZh = enZhMap('pokemon_species.csv', 'pokemon_species_names.csv');
const moveZh = enZhMap('moves.csv', 'move_names.csv');
const abilZh = enZhMap('abilities.csv', 'ability_names.csv');
const itemZh = enZhMap('items.csv', 'item_names.csv');

const TYPE_ZH = {
  Normal: '一般', Fire: '火', Water: '水', Electric: '电', Grass: '草', Ice: '冰',
  Fighting: '格斗', Poison: '毒', Ground: '地面', Flying: '飞行', Psychic: '超能', Bug: '虫',
  Rock: '岩石', Ghost: '幽灵', Dragon: '龙', Dark: '恶', Steel: '钢', Fairy: '妖精',
};
const TYPE_EN = Object.fromEntries(Object.entries(TYPE_ZH).map(([k, v]) => [v, k]));
const TYPE_ZH_LOWER = Object.fromEntries(Object.entries(TYPE_ZH).map(([k, v]) => [k.toLowerCase(), v]));
const FORM_ZH = { Mega: '超级', Alolan: '阿罗拉', Hisuian: '洗翠', Galarian: '伽勒尔', Paldean: '帕底亚' };

const FORM_SPECIAL = {
  'indeedee-female': '爱管侍（雌）', 'indeedee male': '爱管侍（雄）',
  'charizard-mega-x': '超级喷火龙X', 'charizard-mega-y': '超级喷火龙Y',
  'charizard-mega': '超级喷火龙Y', 'floette-eternal': '永恒花蓓蓓',
  'gardevoir-mega': '超级沙奈朵', 'gengar-mega': '超级耿鬼',
  'metagross-mega': '超级巨金怪', 'garchomp-mega': '超级烈咬陆鲨',
  'salamence-mega': '超级暴飞龙', 'lucario-mega': '超级路卡利欧',
  'raichu-mega-y': '超级雷丘Y', 'ninetales-alola': '阿罗拉九尾',
  'basculegion-male': '幽尾玄鱼', 'calyrex-ice': '蕾冠王（骑白马）',
  'calyrex-shadow': '蕾冠王（骑黑马）', 'dialga-origin': '帝牙卢卡（起源）',
  'palkia-origin': '帕路奇亚（起源）', 'giratina-origin': '骑拉帝纳（起源）',
  'kyurem-white': '蕾冠王', 'kyurem-black': '黑龙',
  'landorus-therian': '土地云（灵兽）', 'enamorus-incarnate': '眷恋云',
  'thundurus-incarnate': '闪电鸟（化形）', 'tornadus-incarnate': '龙卷云（化形）',
  'mega-floette': '永恒花蓓蓓', 'indeedee': '爱管侍', 'indeedee-male': '爱管侍',
  'mega-metagross': '超级巨金怪', 'mega-salamence': '超级暴飞龙',
  'tatsugiri-curly': '米立龙', 'mimikyu-disguised': '谜拟丘',
  'dudunsparce-two-segment': '土龙节节（二节）', 'maushold-family-of-four': '一家鼠（四口）',
  'nidoran-f': '尼多兰', 'nidoran-m': '尼多朗',
  'rotom-wash': '洛托姆（洗车）', 'rotom-heat': '洛托姆（加热）',
  'rotom-frost': '洛托姆（冷藏）', 'rotom-fan': '洛托姆（旋转）', 'rotom-mow': '洛托姆（割草）',
};

function formNameZh(en) {
  const key = String(en || '').toLowerCase().replace(/\s+/g, '-');
  if (FORM_SPECIAL[key]) return FORM_SPECIAL[key];
  let s = key;
  let prefix = '';
  for (const [k, v] of Object.entries(FORM_ZH)) {
    if (s.startsWith(k.toLowerCase() + '-')) {
      prefix = v; s = s.slice(k.length + 1); break;
    }
  }
  const xy = s.match(/-(x|y)$/i);
  if (xy) s = s.slice(0, -2);
  const base = pokeZh[norm(s)] || s.replace(/-/g, ' ');
  return prefix ? `${prefix}${base}${xy ? xy[1].toUpperCase() : ''}` : base;
}

// —— 官方 Ver. 1.3.0 / 2026-12-02 平衡更新（适用于所有赛制）——
// 来源：Pokémon US Balance Patch Update: December 2026 & Bulbapedia Ver.1.3.0
const MOVE_BALANCE = {
  'screech': { accuracy: 100 },
  'rock-slide': { accuracy: 95, flinch: 20 },
  'steel-wing': { accuracy: 100 },
  'metal-sound': { accuracy: 100 },
  'frost-breath': { accuracy: 100 },
};
// Champions PP 固定为 8/12/16/20 四档（原 5/10/15/≥20）
const fixedPP = pp => pp == null ? null : pp <= 5 ? 8 : pp <= 10 ? 12 : pp <= 15 ? 16 : 20;

// —— Champions 494 可用招式 ——
const championMoves = json('moves_moves.json').filter(m => m.inChampions);
const movesOut = championMoves.map(m => {
  const bal = MOVE_BALANCE[slug(m.name)];
  return {
    en: m.name,
    name: moveZh[norm(m.name)] || m.name,
    type: TYPE_ZH[m.type] || m.type,
    category: m.category === 'Physical' ? '物理' : m.category === 'Special' ? '特殊' : '变化',
    power: m.power || 0,
    accuracy: bal?.accuracy ?? m.accuracy ?? null,
    pp: fixedPP(m.pp),
    priority: m.priority || 0,
    target: m.target || 'normal',
    isSpread: /all|adjacent|foes|allies|field/i.test(m.target || ''),
    description: m.description || '',
    ...(bal?.flinch ? { flinch: bal.flinch } : {}),
    ...(bal ? { patched130: true } : {}),
    ...(moveFlagsByEn[norm(m.name)] ? { flags: moveFlagsByEn[norm(m.name)] } : {}),
  };
});
// M-D 新增宝可梦带来的高频专属招式（首发 494 招式表未收录，来自 Showdown data/moves.ts）
// 数值/flags 已核对 Showdown：Dragon Energy 为满血 150 威力（随 HP 比例衰减）
const MD_EXTRA_MOVES = [
  { en: 'Dragon Energy', name: '龙能', type: '龙', category: '特殊', power: 150, accuracy: 100, pp: 8, priority: 0, target: 'allAdjacentFoes', isSpread: true, description: '威力随使用者剩余 HP 比例变化（满血 150）。', flags: ['protect', 'mirror'] },
  { en: 'Magma Storm', name: '熔岩风暴', type: '火', category: '特殊', power: 100, accuracy: 75, pp: 8, priority: 0, target: 'normal', isSpread: false, description: '命中后束缚目标 4–5 回合。', flags: ['protect', 'mirror', 'metronome'] },
  { en: 'Thunder Cage', name: '雷狱', type: '电', category: '特殊', power: 80, accuracy: 90, pp: 16, priority: 0, target: 'normal', isSpread: false, description: '命中后束缚目标 4–5 回合。', flags: ['protect', 'mirror'] },
  { en: 'Make It Rain', name: '撒钱', type: '钢', category: '特殊', power: 120, accuracy: 100, pp: 8, priority: 0, target: 'allAdjacentFoes', isSpread: true, description: '命中所有相邻对手，使用后自身特攻降低 1 级。', flags: ['protect', 'mirror'] },
];
for (const m of MD_EXTRA_MOVES) if (!movesOut.some(x => norm(x.en) === norm(m.en))) movesOut.push(m);
const moveByEn = Object.fromEntries(movesOut.map(m => [norm(m.en), m]));
const moveIdentifierSet = new Set([...json('moves_moves.json').filter(m => m.inChampions).map(m => norm(m.name)), ...MD_EXTRA_MOVES.map(m => norm(m.en))]);

// —— 中文特性/道具映射 ——
const abilZhMap = {};
const showdownAbilityByNorm = {};
const abilitiesRaw = json('abilities_abilities.json');
(Array.isArray(abilitiesRaw) ? abilitiesRaw : Object.values(abilitiesRaw)).forEach(a => {
  const en = a.name || a.identifier;
  abilZhMap[norm(en)] = abilZh[norm(en)] || en;
  showdownAbilityByNorm[norm(en)] = en; // Showdown 官方英文名（用于 Showdown 文本无损导出）
});
// Z-A / M-D 新增特性，abilities.csv 无简中词条，按官方简中补录
Object.assign(abilZhMap, { commander: '指挥', stormdrain: '引水' });
const abilityEnByZh = {};
Object.entries(abilZhMap).forEach(([k, zh]) => {
  if (showdownAbilityByNorm[k] && norm(zh) !== k) abilityEnByZh[zh] = showdownAbilityByNorm[k];
});
// Z-A / M-D 新增特性 → Showdown 标准英文名（PokeAPI 简中无词条，直接补录）
Object.assign(abilityEnByZh, { 指挥: 'Commander', 引水: 'Storm Drain' });
// 9 个 abilities_abilities.json 未收录、但 PokeAPI 简中词条存在的在役特性：
// 中文名取 abilZh（官方简中，单一真源），同时补进 abilZhMap 与 abilityEnByZh，
// 使界面展示与 Showdown 导出两端统一为官方简中 / 标准英文名。
const ABILITY_EN_FALLBACK = {
  'grassy-surge': 'Grassy Surge', 'psychic-surge': 'Psychic Surge',
  'dragons-maw': "Dragon's Maw", 'emergency-exit': 'Emergency Exit',
  fluffy: 'Fluffy', 'good-as-gold': 'Good as Gold',
  'slow-start': 'Slow Start', transistor: 'Transistor', 'water-veil': 'Water Veil',
};
Object.entries(ABILITY_EN_FALLBACK).forEach(([slugKey, en]) => {
  const k = norm(slugKey), zh = abilZh[k];
  if (zh) { abilZhMap[k] = zh; abilityEnByZh[zh] = en; }
});
const itemOut = (Array.isArray(json('items_items.json')) ? json('items_items.json') : Object.values(json('items_items.json')))
  .map(i => {
    const en = i.name || i.identifier;
    return { en, name: itemZh[norm(en)] || en };
  });
const itemZhByNorm = Object.fromEntries(itemOut.map(i => [norm(i.en), i.name]));

// —— Champions 首发名单（258 只，含 Mega/地区形态准确种族值）——
const roster = json('pokemon_roster.json');
const baseStats = json('pokemon_base-stats.json');
const learnsets = json('learnsets_learnsets.json');
const statByName = Object.fromEntries(baseStats.map(b => [b.name, b]));
const learnByName = Object.fromEntries(Object.entries(learnsets).map(([k, v]) => [k, v.moves || []]));
const championsSet = new Set(roster.map(r => slug(r.name)));
// M-D 赛季（12月）新增的宝可梦：4 月首发名单里没有，但真实环境中已是主流
const MD_SEASON_ADDITIONS = [
  'rillaboom', 'sneasler', 'heatran', 'basculegion', 'gholdengo', 'regidrago', 'regieleki',
  'froslass', 'kingambit', 'primarina', 'archaludon', 'golisopod', 'farigiraf', 'talonflame',
  'indeedee-female', 'floette-eternal', 'staraptor', 'sirfetchd', 'ursaluna', 'diancie',
  'mega-diancie', 'mega-gallade', 'mega-salamence', 'mega-charizard-y', 'mega-gengar',
  'mega-metagross', 'mega-gardevoir', 'mega-raichu-y', 'mega-garchomp',
  'basculegion-male', 'basculegion-female',
  // 官方「标准精选 M-D」新增宝可梦（Ver. 1.3.0 / 2026-12-02）
  'spoink', 'flygon', 'zangoose', 'seviper', 'kecleon', 'regirock', 'regice', 'regigigas',
  'latias', 'latios', 'porygon-z', 'cobalion', 'terrakion', 'virizion', 'greninja',
  'graffalai', 'flamigo', 'dondozo', 'tatsugiri', 'tatsugiri-curly', 'tatsugiri-droopy',
  'tatsugiri-stretchy',
  // M-D 新增 4 个超级进化 + 超级雷丘 Y（Pikalytics M-D 顶级队伍已出现）
  'mega-latias', 'mega-latios', 'mega-heatran', 'mega-tatsugiri', 'mega-raichu-y',
  // M-D 主流补录实体
  'mega-metagross', 'mega-salamence', 'indeedee', 'mega-floette',
  // Pikalytics Top Teams 真实出现的 M-D 新增宝可梦（PokeAPI 官方种族值）
  'sceptile', 'swampert', 'scrafty', 'houndstone', 'rotom-wash',
].map(slug);
MD_SEASON_ADDITIONS.forEach(n => championsSet.add(n));

// 12 月平衡更新：新增学习招式（英文招式 identifier → 宝可梦 identifier[]）
const LEARNSET_ADDITIONS_130 = {
  'psych-up': ['alakazam', 'starmie', 'mr-mime', 'mawile', 'altaria', 'castform', 'absol', 'roserade',
    'weavile', 'rotom', 'rotom-heat', 'rotom-wash', 'rotom-frost', 'rotom-fan', 'rotom-mow',
    'liepard', 'musharna', 'audino', 'cofagrigus', 'slurpuff', 'drampa', 'annihilape'],
  'slack-off': ['emboar'],
  'roost': ['beedrill', 'hydreigon'],
  'tailwind': ['emolga'],
  'wonder-room': ['umbreon'],
  'play-rough': ['vaporeon', 'jolteon', 'flareon', 'espeon', 'umbreon', 'leafeon', 'glaceon'],
};
const additionsByPokemon = {};
for (const [moveSlug, list] of Object.entries(LEARNSET_ADDITIONS_130)) {
  const moveName = moveByEn[norm(moveSlug)]?.name;
  if (!moveName) continue;
  for (const p of list) (additionsByPokemon[slug(p)] ||= []).push(moveName);
}

// —— PokeAPI 全量物种 ——
const pokeapi = json('pokeapi.json');
const combined = { ...pokeapi };
// 合并 Champions 名单中的 Mega / 地区形态（PokeAPI 无独立端点，但 Showdown 数据准确）
for (const r of roster) {
  const id = slug(r.name);
  if (combined[id]) continue;
  const s = statByName[r.name];
  if (!s) continue;
  combined[id] = {
    name: id,
    types: (r.types || []).map(t => t.toLowerCase()),
    stats: { hp: s.hp, attack: s.atk, defense: s.def, 'special-attack': s.spa, 'special-defense': s.spd, speed: s.spe },
    abilities: Object.values(r.abilities || {}),
    moves: (learnByName[r.name] || []).map(m => m.name),
  };
}

// 补录 M-D 主流但 4 月首发名单未收录的确定实体（官方种族值，Gen 6 起稳定）
// 2026-12-23 补录：M-D 新增 4 Mega + 超级雷丘 Y，来源 Pokémon Database（与 52poke 种族值总和交叉印证）
const MD_EXTRA_ENTITIES = {
  'mega-metagross': { types: ['steel', 'psychic'], stats: { hp: 80, attack: 145, defense: 150, 'special-attack': 105, 'special-defense': 110, speed: 105 }, abilities: ['tough-claws'], base: 'metagross' },
  'mega-salamence': { types: ['dragon', 'flying'], stats: { hp: 95, attack: 145, defense: 130, 'special-attack': 120, 'special-defense': 90, speed: 120 }, abilities: ['intimidate'], base: 'salamence' },
  'indeedee': { types: ['normal', 'psychic'], stats: { hp: 60, attack: 65, defense: 65, 'special-attack': 85, 'special-defense': 105, speed: 95 }, abilities: ['own-tempo', 'psychic-surge'], base: 'indeedee-female' },
  'mega-floette': { types: ['fairy'], stats: { hp: 54, attack: 45, defense: 47, 'special-attack': 75, 'special-defense': 98, speed: 52 }, abilities: ['flower-gift'], base: 'floette' },
  // M-D 新增 4 个超级进化（Legends: Z-A / Ver.1.3.0 官方种族值）
  // 拉帝亚斯原型不在现有缓存，借用同族拉帝欧斯学习集（招式池一致，种族值/属性/特性为超级拉帝亚斯自身）
  'mega-latias': { types: ['dragon', 'psychic'], stats: { hp: 80, attack: 100, defense: 120, 'special-attack': 140, 'special-defense': 150, speed: 110 }, abilities: ['levitate'], base: 'latios' },
  'mega-latios': { types: ['dragon', 'psychic'], stats: { hp: 80, attack: 130, defense: 100, 'special-attack': 160, 'special-defense': 120, speed: 110 }, abilities: ['levitate'], base: 'latios' },
  'mega-heatran': { types: ['fire', 'steel'], stats: { hp: 91, attack: 120, defense: 106, 'special-attack': 175, 'special-defense': 141, speed: 67 }, abilities: ['flash-fire', 'flame-body'], base: 'heatran' },
  'mega-tatsugiri': { types: ['dragon', 'water'], stats: { hp: 68, attack: 65, defense: 90, 'special-attack': 135, 'special-defense': 125, speed: 92 }, abilities: ['commander', 'storm-drain'], base: 'tatsugiri-curly' },
  // 超级雷丘 Y（Z-A Mega Dimension DLC；Pikalytics M-D 顶级队伍出现）
  'mega-raichu-y': { types: ['electric'], stats: { hp: 60, attack: 100, defense: 55, 'special-attack': 160, 'special-defense': 80, speed: 130 }, abilities: ['no-guard'], base: 'raichu' },
  // M-D 新增名单中的 4 只（Pikalytics Top Teams 出现，PokeAPI 官方种族值）
  'sceptile': { types: ['grass'], stats: { hp: 70, attack: 85, defense: 65, 'special-attack': 105, 'special-defense': 85, speed: 120 }, abilities: ['overgrow', 'unburden'], base: 'sceptile' },
  'swampert': { types: ['water', 'ground'], stats: { hp: 100, attack: 110, defense: 90, 'special-attack': 85, 'special-defense': 90, speed: 60 }, abilities: ['torrent', 'damp'], base: 'swampert' },
  'scrafty': { types: ['dark', 'fighting'], stats: { hp: 65, attack: 90, defense: 115, 'special-attack': 45, 'special-defense': 115, speed: 58 }, abilities: ['shed-skin', 'moxie', 'intimidate'], base: 'scrafty' },
  'houndstone': { types: ['ghost'], stats: { hp: 72, attack: 101, defense: 100, 'special-attack': 50, 'special-defense': 97, speed: 68 }, abilities: ['sand-rush', 'fluffy'], base: 'houndstone' },
  'rotom-wash': { types: ['electric', 'water'], stats: { hp: 50, attack: 65, defense: 107, 'special-attack': 105, 'special-defense': 107, speed: 86 }, abilities: ['levitate'], base: 'rotom' },
};
// 按规范名查 PokeAPI 缓存（pokeapi.json 以数字物种 id 为键）或已合并的 slug 条目
const combinedByName = Object.fromEntries(Object.values(combined).map(p => [slug(p.name), p]));
for (const [id, e] of Object.entries(MD_EXTRA_ENTITIES)) {
  if (combined[id] || combinedByName[id]) continue;
  const baseEntry = combinedByName[slug(e.base)] || combined[slug(e.base)];
  combined[id] = { name: id, types: e.types, stats: e.stats, abilities: e.abilities, moves: baseEntry?.moves || [] };
}

// 按规范英文名去重（PokeAPI 缓存可能含同物种不同 id 的重复条目）
const dedup = {};
for (const p of Object.values(combined)) {
  const key = slug(p.name);
  if (!dedup[key] || (p.types || []).length > (dedup[key].types || []).length) dedup[key] = p;
}

const pokemonOut = Object.values(dedup).map(p => {
  const en = p.name;
  const s = p.stats || {};
  const zh = formNameZh(en);
  const learnset = Array.from(new Set([
    ...(p.moves || [])
      .filter(m => moveIdentifierSet.has(norm(m)))
      .map(m => moveByEn[norm(m)]?.name)
      .filter(Boolean),
    ...(additionsByPokemon[slug(en)] || []),
  ]));
  const offensive = (p.moves || [])
    .map(m => moveByEn[norm(m)])
    .filter(m => m && m.category !== '变化' && m.power > 0)
    .sort((a, b) => b.power - a.power)
    .slice(0, 14)
    .map(m => m.name);
  return {
    id: en,
    en,
    name: zh,
    dex: 0, // 稍后从 species.csv 补
    types: (p.types || []).map(t => TYPE_ZH[t] || TYPE_ZH_LOWER[String(t).toLowerCase()] || t),
    base: {
      hp: s.hp || 0, atk: s.attack || 0, def: s.defense || 0,
      spa: s['special-attack'] || 0, spd: s['special-defense'] || 0, spe: s.speed || 0,
    },
    abilities: (p.abilities || []).map(a => abilZhMap[norm(a)] || a),
    learnset,
    topMoves: offensive,
    inChampions: championsSet.has(slug(en)),
  };
}).sort((a, b) => a.name.localeCompare(b.name, 'zh'));

// 补 dex 编号（identifier → species id）
const speciesIdByNorm = {};
csv('pokemon_species.csv').forEach(r => { if (r[0] !== 'id') speciesIdByNorm[norm(r[1])] = +r[0]; });
pokemonOut.forEach(p => {
  let base = p.en.replace(/^(mega|alolan|hisuian|galarian|paldean)-/, '').replace(/-(x|y)$/i, '').replace(/-(male|female|incarnate|therian|ordinary|curly|disguised|family-of-four|two-segment|single-strike|rapid-strike|dusk-mane|ice|shadow)$/, '');
  p.dex = speciesIdByNorm[norm(base)] || 0;
});

const out = {
  pokemon: pokemonOut,
  moves: movesOut,
  items: itemOut,
  abilityEn: abilityEnByZh, // 中文特性 → Showdown 官方英文名，用于完整格式无损导出
  types: Object.keys(TYPE_ZH).map(k => TYPE_ZH[k]),
  typeEn: TYPE_EN,
  meta: {
    ...json('meta_version.json'),
    regulation: 'Reg M-D',
    patch: 'Ver. 1.3.0 (2026-12-02)',
    spFormula: 'HP = Base + SP + 75; Other = floor((Base + SP + 20) * Alignment); 1 SP = +1',
    gimmicks: { mega: true, tera: false, zmove: false, dynamax: false },
    balance130: MOVE_BALANCE,
  },
};
writeFileSync(join(OUT, 'champions-data.json'), JSON.stringify(out));
console.log('v2 数据内核构建完成:');
console.log('  宝可梦:', pokemonOut.length, '| Champions 首发名单标记:', pokemonOut.filter(p => p.inChampions).length);
console.log('  Champions 可用招式:', movesOut.length, '| 道具:', itemOut.length);
console.log('  中文覆盖率:', ((pokemonOut.filter(p => !/[A-Za-z]{3}/.test(p.name)).length / pokemonOut.length) * 100).toFixed(1) + '%');
console.log('  关键角色:', ['轰擂金刚猩', '炽焰咆哮虎', '席多蓝恩', '烈箭鹰', '赛富豪', '超级艾路雷朵', '永恒花蓓蓓']
  .map(n => { const p = pokemonOut.find(x => x.name === n); return n + (p ? '✓' : '✗'); }).join(' '));
console.log('  文件大小:', (JSON.stringify(out).length / 1024).toFixed(0), 'KB');
