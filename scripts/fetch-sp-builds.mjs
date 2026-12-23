#!/usr/bin/env node
/**
 * 抓取 Pikalytics 各宝可梦的「Best Stat Point Builds」Top1（环境主流 SP 分配）
 * 来源：Pokemon Champions Ranked Battle Data, captured 2026-12-18（真实官方排位统计）
 * 用途：热门配队排行榜中，作为「环境主流 SP 参考」展示（赛事公开队伍表不含个人点数）
 * 输出：.dataset/sp-builds.json
 */
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

const raw = JSON.parse(readFileSync('.dataset/top-teams-raw.json', 'utf8'));
const names = [...new Set(raw.flatMap(t => t.pokemon.map(m => m.name)))].sort();
const PROXY = 'http://127.0.0.1:7890';

function fetchHtml(url) {
  return execFileSync('curl', ['-sS', '-m', '25', '-x', PROXY, url],
    { encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 });
}

/** 解析 Top1 SP 分配行 */
function parseTopSp(html) {
  const i = html.indexOf('id="dex_spreads_wrapper"');
  if (i < 0) return null;
  const seg = html.slice(i, i + 1200);
  const row = seg.match(/<div class="pokedex-sp-line">([\s\S]*?)<\/div>/);
  if (!row) return null;
  const parts = [...row[1].matchAll(/<b>(\d+)<\/b>\s*(\w+)/g)].map(m => ({ stat: m[2], sp: +m[1] }));
  const share = seg.match(/pokedex-inline-right">([\d.]+)%/);
  if (!parts.length) return null;
  return { spread: parts, share: share ? +share[1] : null };
}

const out = {};
for (const name of names) {
  const slug = name.toLowerCase().replace(/[^a-z0-9-]/g, '');
  try {
    const html = fetchHtml(`https://www.pikalytics.com/pokemon/${slug}`);
    const top = parseTopSp(html);
    if (top) {
      out[name] = top;
      const txt = top.spread.map(p => `${p.sp}${p.stat}`).join(' / ');
      console.log(`  ✓ ${name.padEnd(18)} ${txt}  (${top.share}%)`);
    } else {
      console.log(`  - ${name.padEnd(18)} 无 SP 数据`);
    }
  } catch (e) {
    console.log(`  ! ${name.padEnd(18)} 抓取失败: ${e.message}`);
  }
}
writeFileSync('.dataset/sp-builds.json', JSON.stringify(out, null, 2));
console.log(`\n获取 ${Object.keys(out).length} / ${names.length} 只宝可梦主流 SP 分配 → .dataset/sp-builds.json`);
