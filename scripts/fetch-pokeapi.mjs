#!/usr/bin/env node
/** 从 PokeAPI 拉取全量 1025 物种的准确种族值/属性/特性/可学招式，缓存到 .dataset/pokeapi.json */
import { writeFileSync, existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const PROXY = 'http://127.0.0.1:7890';
const CACHE = join(process.cwd(), '.dataset', 'pokeapi.json');
const out = existsSync(CACHE) ? JSON.parse(readFileSync(CACHE, 'utf8')) : {};
const total = 1025;
let fetched = 0, failed = 0;

async function get(url) {
  const r = await fetch(url, {
    // Node 原生 fetch 不直接支持 HTTP_PROXY，用 undici/手动 agent 不便，这里用 child curl
  });
  return r;
}
import { execFileSync } from 'node:child_process';
function curlJson(url) {
  return JSON.parse(execFileSync('curl', ['-sL', '--max-time', '20', '-x', PROXY, url], { encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 }));
}

const CONCURRENCY = 12;
const ids = Array.from({ length: total }, (_, i) => i + 1);
let cursor = 0;
async function worker() {
  while (cursor < ids.length) {
    const id = ids[cursor++];
    if (out[id]) continue;
    try {
      const d = curlJson(`https://pokeapi.co/api/v2/pokemon/${id}`);
      out[id] = {
        name: d.name,
        types: d.types.sort((a, b) => a.slot - b.slot).map(t => t.type.name),
        stats: Object.fromEntries(d.stats.map(s => [s.stat.name, s.base_stat])),
        abilities: d.abilities.sort((a, b) => a.slot - b.slot).map(a => a.ability.name),
        moves: d.moves.map(m => m.move.name),
      };
      fetched++;
      if (fetched % 100 === 0) { console.log('进度', Object.keys(out).length, '/', total); writeFileSync(CACHE, JSON.stringify(out)); }
    } catch (e) { failed++; console.error('失败', id, String(e).slice(0, 80)); }
  }
}
await Promise.all(Array.from({ length: CONCURRENCY }, worker));
writeFileSync(CACHE, JSON.stringify(out));
console.log('完成:', Object.keys(out).length, '失败:', failed);
