#!/usr/bin/env node
/**
 * 抓取 Pikalytics Top Teams (Reg M-D) 对应的 Limitless 公开队伍表
 * 数据来源：https://play.limitlesstcg.com/tournament/<id>/player/<slug>/teamlist
 * 公开队伍表含：物种 / 道具 / 特性 / 性格 / 4 招（不含 SP 点数，赛事规则排除 stats）
 * 输出：.dataset/top-teams-raw.json 供 build-data.mjs 整合进数据内核
 */
import { execFileSync } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';

// 来源：Pikalytics Top Teams (updated 2026-12-18, 59,781 games)
// 按榜单排名从高到低，取前 20 支（覆盖 Tailwind / Trick Room / Sun / Rain / Sand 五大主流体系）
const TEAMS = [
  { rank: 1, player: 'AdityaKS', record: '13-1', event: "Maddo's Cup #14", archetype: 'Tailwind', url: 'https://play.limitlesstcg.com/tournament/6af9f938b2fccaf0272d3610/player/adityaks/teamlist' },
  { rank: 2, player: 'Gus_0Z', record: '11-0', event: 'Mons at Noon #2', archetype: 'Tailwind', url: 'https://play.limitlesstcg.com/tournament/6b1eb65bd3a8bbad63668e30/player/gus_0z/teamlist' },
  { rank: 3, player: 'jnrsalvador', record: '8-0', event: 'Tuesday Throwdowns #5', archetype: 'Tailwind', url: 'https://play.limitlesstcg.com/tournament/6b18f54d13afd1a674547345/player/jnrsalvador/teamlist' },
  { rank: 4, player: 'lorcylovesyou', record: '12-0', event: 'Covert Cloak Champions #1', archetype: 'Tailwind', url: 'https://play.limitlesstcg.com/tournament/6b0b8345e0b5cca158bbfe37/player/lorcylovesyou/teamlist' },
  { rank: 5, player: 'LpZ', record: '11-1', event: 'Sitrus-Series x USPA #86', archetype: 'Tailwind', url: 'https://play.limitlesstcg.com/tournament/6b0cd4e8e0b5cca158bc07f1/player/lpz/teamlist' },
  { rank: 6, player: 'aerxdri', record: '10-1', event: 'METAVGC ARENA #7', archetype: 'Tailwind', url: 'https://play.limitlesstcg.com/tournament/6b18276a13afd1a674546c27/player/aerxdri/teamlist' },
  { rank: 7, player: 'AKImain', record: '11-0', event: 'Sheep Cup #16', archetype: 'Sand', url: 'https://play.limitlesstcg.com/tournament/6b0698daada8eea1c94d233d/player/akimain/teamlist' },
  { rank: 8, player: 'LpZ', record: '12-0', event: 'Friday Fight Night 85', archetype: 'Tailwind', url: 'https://play.limitlesstcg.com/tournament/6b13bbc875e96b8a5f61fa96/player/lpz/teamlist' },
  { rank: 9, player: 'okaime', record: '9-1', event: 'Intimidators #59', archetype: 'Tailwind', url: 'https://play.limitlesstcg.com/tournament/6b1fdab4d3a8bbad6366971b/player/okaime/teamlist' },
  { rank: 10, player: 'Comedier', record: '8-0', event: 'Off Meta Fight Club #13', archetype: 'Tailwind', url: 'https://play.limitlesstcg.com/tournament/6b0ccc55ada8eea1c94d5c33/player/comedier/teamlist' },
  { rank: 11, player: 'Zach K', record: '8-0', event: 'Road to Area 229 #8', archetype: 'Tailwind', url: 'https://play.limitlesstcg.com/tournament/6b1b373810f9412be58ba23a/player/zachk052510/teamlist' },
  { rank: 12, player: 'SkullTTBone', record: '9-1', event: 'ApexVGC Tour M-D #2', archetype: 'Tailwind', url: 'https://play.limitlesstcg.com/tournament/6b12e9f7e0b5cca158bc3b1d/player/skullttbone/teamlist' },
  { rank: 13, player: 'Mahir X', record: '7-0', event: 'Sunday Showdown #8', archetype: 'Tailwind', url: 'https://play.limitlesstcg.com/tournament/6b0d71a9ada8eea1c94d5fa8/player/fardeen_003x/teamlist' },
  { rank: 14, player: 'Twexxx', record: '10-2', event: 'Beans VGC! #7', archetype: 'Rain', url: 'https://play.limitlesstcg.com/tournament/6b060f48ada8eea1c94d1fd8/player/twexxx/teamlist' },
  { rank: 15, player: 'JoMcCloud23', record: '7-1', event: 'UNDERDOG CUP #4', archetype: 'Balance', url: 'https://play.limitlesstcg.com/tournament/6b1d5f7b0b0fde77631dc402/player/jomccloud23/teamlist' },
  { rank: 16, player: 'Mlgreen', record: '10-0', event: 'Amyverse #22', archetype: 'Tailwind', url: 'https://play.limitlesstcg.com/tournament/6b0e28fee0b5cca158bc15e7/player/mlgreen/teamlist' },
  { rank: 17, player: 'Kotori', record: '9-0', event: 'Off Meta Fight Club #14', archetype: 'Rain', url: 'https://play.limitlesstcg.com/tournament/6b17575f13afd1a674546770/player/kotori/teamlist' },
  { rank: 18, player: 'trashstarqueen', record: '7-0', event: 'Beans! #7', archetype: 'Tailwind', url: 'https://play.limitlesstcg.com/tournament/6b185c4213afd1a674546e28/player/trashstarqueen/teamlist' },
  { rank: 19, player: 'Leon000', record: '9-1', event: 'CROWN FIGHT #94', archetype: 'Tailwind', url: 'https://play.limitlesstcg.com/tournament/6ac969038a8383117e3e8160/player/leon000/teamlist' },
  { rank: 20, player: 'Flaneurx', record: '7-1', event: 'Off Meta Fight Club #15', archetype: 'Balance', url: 'https://play.limitlesstcg.com/tournament/6b1f44990b0fde77631dd8a9/player/flaneurx/teamlist' },
];

function fetchHtml(url) {
  return execFileSync('curl', ['-sS', '-m', '25', url], { encoding: 'utf8', maxBuffer: 4 * 1024 * 1024 });
}

/** 从 const teamlist = `...` 解析出 6 只宝可梦的 PokePaste 块 */
function parsePokePaste(html) {
  const m = html.match(/const teamlist = `([\s\S]*?)`/);
  if (!m) return [];
  return m[1].split(/\n\s*\n/).map(block => {
    const lines = block.trim().split('\n').map(l => l.trim()).filter(Boolean);
    if (!lines.length) return null;
    const head = lines[0];
    const at = head.indexOf(' @ ');
    const name = at > 0 ? head.slice(0, at) : head;
    const item = at > 0 ? head.slice(at + 3) : '';
    const abilityLine = lines.find(l => l.startsWith('Ability:'));
    const natureLine = lines.find(l => /Nature$/.test(l));
    const moves = lines.filter(l => l.startsWith('- ')).map(l => l.slice(2).trim());
    return {
      name,
      item: item || '无道具',
      ability: abilityLine ? abilityLine.slice(8).trim() : '',
      nature: natureLine ? natureLine.replace(/\s*Nature$/, '').trim() : '',
      moves,
    };
  }).filter(Boolean);
}

const out = [];
for (const t of TEAMS) {
  try {
    const html = fetchHtml(t.url);
    const mons = parsePokePaste(html);
    if (mons.length !== 6) {
      console.error(`  ! ${t.player} 解析出 ${mons.length} 只（期望 6），跳过`);
      continue;
    }
    out.push({ ...t, pokemon: mons });
    console.log(`  ✓ #${t.rank} ${t.player} (${t.record}) — ${mons.map(m => m.name).join(' / ')}`);
  } catch (e) {
    console.error(`  ! ${t.player} 抓取失败: ${e.message}`);
  }
}
mkdirSync('.dataset', { recursive: true });
writeFileSync('.dataset/top-teams-raw.json', JSON.stringify(out, null, 2));
console.log(`\n成功抓取 ${out.length} / ${TEAMS.length} 支完整队伍 → .dataset/top-teams-raw.json`);
