#!/usr/bin/env node
/** 精准补齐 M-D 赛季环境 + 视频阵容涉及的宝可梦（PokeAPI），复用已缓存数据 */
import { writeFileSync, existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';

const PROXY = 'http://127.0.0.1:7890';
const CACHE = join(process.cwd(), '.dataset', 'pokeapi.json');
const out = existsSync(CACHE) ? JSON.parse(readFileSync(CACHE, 'utf8')) : {};

// Pikalytics Reg M-D 榜单 + 视频阵容 + 常见双打核心（英文名 identifier）
const TARGETS = [
  'rillaboom', 'sneasler', 'heatran', 'basculegion', 'incineroar', 'regidrago', 'whimsicott',
  'garchomp', 'froslass', 'regieleki', 'raichu', 'salamence', 'primarina', 'kingambit',
  'floette', 'charizard', 'gholdengo', 'farigiraf', 'indeedee', 'archaludon', 'golisopod',
  'pelipper', 'venusaur', 'camerupt', 'delphox', 'latios', 'metagross', 'terrakion', 'gengar',
  'torkoal', 'talonflame', 'gallade', 'diancie', 'lucario', 'sirfetchd', 'ursaluna',
  'amoonguss', 'kyogre', 'groudon', 'calyrex', 'miraidon', 'koraidon', 'landorus', 'dragonite',
  'togekiss', 'grimmsnarl', 'arcanine', 'enamorus', 'urshifu', 'zacian', 'zamazenta',
  'necrozma', 'maushold', 'armarouge', 'ceruledge', 'baxcalibur', 'chien-pao', 'chi-yu',
  'wo-chien', 'ting-lu', 'iron-hands', 'iron-bundle', 'iron-crown', 'flutter-mane',
  'roaring-moon', 'great-tusk', 'scream-tail', 'garganacl', 'dondozo', 'tatsugiri',
  'pincurchin', 'torterra', 'abomasnow', 'tyranitar', 'ho-oh', 'lugia', 'rayquaza', 'mewtwo',
  'ninetales', 'staraptor', 'regirock', 'regice', 'registeel', 'regigigas', 'gardevoir',
  'gengar', 'gardevoir', 'sableye', 'mimikyu', 'clefairy', 'azumarill', 'rotom', 'thundurus',
  'tornadus', 'enamorus', 'okidogi', 'fezandipiti', 'munkidori', 'pecharunt', 'ogerpon',
  'terapagos', 'chi-yu', 'hydreigon', 'dragapult', 'annihilape', 'raging-bolt', 'iron-valiant',
  'iron-moth', 'iron-thorns', 'bronzeong', 'clodsire', 'skeledirge', 'meowscarada',
  'quaquaval', 'gholdengo', 'dudunsparce', 'farigiraf', 'orthworm', 'tinkaton', 'ceruledge',
].filter((v, i, a) => a.indexOf(v) === i);

function curlJson(url) {
  return JSON.parse(execFileSync('curl', ['-sL', '--max-time', '20', '-x', PROXY, url],
    { encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 }));
}

const need = TARGETS.filter(n => !Object.values(out).some(p => p.name === n));
console.log('目标', TARGETS.length, '已缓存命中', TARGETS.length - need.length, '需补拉', need.length);

let cursor = 0, done = 0;
async function worker() {
  while (cursor < need.length) {
    const name = need[cursor++];
    try {
      const d = curlJson(`https://pokeapi.co/api/v2/pokemon/${name}`);
      out[d.id] = {
        name: d.name,
        types: d.types.sort((a, b) => a.slot - b.slot).map(t => t.type.name),
        stats: Object.fromEntries(d.stats.map(s => [s.stat.name, s.base_stat])),
        abilities: d.abilities.sort((a, b) => a.slot - b.slot).map(a => a.ability.name),
        moves: d.moves.map(m => m.move.name),
      };
      done++;
      if (done % 20 === 0) { writeFileSync(CACHE, JSON.stringify(out)); console.log('补齐进度', done, '/', need.length); }
    } catch (e) { console.error('失败', name, String(e).slice(0, 60)); }
  }
}
await Promise.all(Array.from({ length: 20 }, worker));
writeFileSync(CACHE, JSON.stringify(out));
console.log('完成，缓存总数:', Object.keys(out).length);
