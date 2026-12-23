#!/usr/bin/env node
/**
 * TypeDex 自动化自检（防止公式漂移 / 规则回退 / 界面引用缺口）
 * 用法：npm run verify
 * 通过 esbuild 将 TS 引擎与数据内核打包到临时目录后运行断言，无任何残留文件。
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const esbuild = createRequire(import.meta.url)('esbuild');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'typedex-verify-'));

let passed = 0;
const failures = [];
function check(label, fn) {
  try {
    fn();
    passed++;
    console.log(`  \u2713 ${label}`);
  } catch (e) {
    failures.push({ label, message: e.message });
    console.log(`  \u2717 ${label} — ${e.message}`);
  }
}

try {
  esbuild.buildSync({
    entryPoints: [
      'src/engine/sp.ts', 'src/engine/team.ts', 'src/engine/damage.ts', 'src/engine/matchup.ts', 'src/engine/history.ts',
      'src/data/index.ts', 'src/data/meta.ts', 'src/data/regulation-md.ts',
    ],
    bundle: true, platform: 'node', format: 'cjs',
    outdir: tmp, outbase: 'src', logLevel: 'silent',
  });
  const load = rel => createRequire(import.meta.url)(path.join(tmp, rel));
  const sp = load('engine/sp.js');
  const team = load('engine/team.js');
  const dmg = load('engine/damage.js');
  const data = load('data/index.js');
  const meta = load('data/meta.js');
  const reg = load('data/regulation-md.js');
  const matchup = load('engine/matchup.js');
  const history = load('engine/history.js');

  console.log('\n[1/5] 数据内核规模与口径');
  check('宝可梦 / 招式 / 道具数量达标', () => {
    assert.ok(data.POKEMON.length >= 500, `POKEMON=${data.POKEMON.length}`);
    assert.ok(data.MOVES.length >= 490, `MOVES=${data.MOVES.length}`);
    assert.ok(data.ITEMS.length >= 580, `ITEMS=${data.ITEMS.length}`);
    assert.ok(data.CHAMPIONS_ROSTER.length >= 270, `CHAMPIONS=${data.CHAMPIONS_ROSTER.length}`);
  });
  check('中文覆盖率 ≥ 99%', () => {
    const zh = data.POKEMON.filter(p => /[\u4e00-\u9fa5]/.test(p.name)).length;
    const rate = zh / data.POKEMON.length;
    assert.ok(rate >= 0.99, `中文覆盖率 ${(rate * 100).toFixed(1)}%`);
  });
  check('机制状态：Mega 已实装 / 太晶未实装', () => {
    assert.equal(data.DATA.meta.gimmicks.tera, false);
    assert.equal(reg.GIMMICKS.mega.available, true);
    assert.equal(reg.GIMMICKS.tera.available, false);
  });

  check('环境榜单 usage 严格递减且口径完整', () => {
    assert.equal(meta.META_SNAPSHOT.updated, '2026-12-18');
    assert.equal(meta.META_SNAPSHOT.games, 59781);
    assert.equal(meta.META_TOP20.length, 20);
    for (let i = 1; i < meta.META_TOP20.length; i++) {
      assert.ok(meta.META_TOP20[i - 1].usage > meta.META_TOP20[i].usage,
        `usage 非递减: #${i} ${meta.META_TOP20[i - 1].name}(${meta.META_TOP20[i - 1].usage}) <= #${i + 1} ${meta.META_TOP20[i].name}(${meta.META_TOP20[i].usage})`);
    }
  });

  console.log('\n[2/5] 官方精确 66 SP 能力值公式');
  check('calcStat 官方式：轰擂金刚猩固执 32atk/32spe（125/85）', () => {
    const r = data.getPokemon('轰擂金刚猩');
    assert.ok(r, '缺少轰擂金刚猩');
    const s = sp.calcStat(r.base, { hp: 0, atk: 32, def: 0, spa: 0, spd: 0, spe: 32 }, '固执');
    // atk = floor((125+32+20)×1.1)=194；spe = floor((85+32+20)×1.0)=137；hp = 100+0+75=175
    assert.equal(s.atk, 194, `atk=${s.atk} 期望 194`);
    assert.equal(s.spe, 137, `spe=${s.spe} 期望 137`);
    assert.equal(s.hp, 175, `hp=${s.hp} 期望 175`);
  });
  check('evToSp 精确换算（前 4 EV=1 SP，此后每 8 EV=1 SP）', () => {
    const cases = [[0, 0], [4, 1], [8, 1], [12, 2], [252, 32]];
    for (const [ev, want] of cases) assert.equal(sp.evToSp(ev), want, `EV ${ev} → ${sp.evToSp(ev)} 期望 ${want}`);
  });
  check('SP 预算常量：总 66 / 单项 32', () => {
    assert.equal(sp.SP_TOTAL, 66);
    assert.equal(sp.SP_MAX, 32);
  });

  console.log('\n[3/5] Ver.1.3.0 平衡更新');
  check('招式命中 / 畏缩 / PP 调整已写入', () => {
    const rs = data.getMove('岩崩');
    assert.equal(rs.accuracy, 95, `岩崩命中=${rs.accuracy}`);
    assert.equal(rs.flinch, 20, `岩崩畏缩=${rs.flinch}`);
    assert.equal(rs.pp, 16, `岩崩PP=${rs.pp}`);
    for (const [n, acc] of [['刺耳声', 100], ['钢翼', 100], ['金属音', 100], ['冰息', 100]]) {
      assert.equal(data.getMove(n)?.accuracy, acc, `${n}命中=${data.getMove(n)?.accuracy}`);
    }
  });
  check('新增学习招式已分配', () => {
    const checks = [
      ['月亮伊布', ['奇妙空间', '嬉闹']], ['胡地', ['自我暗示']],
      ['大针蜂', ['羽栖']], ['三首恶龙', ['羽栖']], ['电飞鼠', ['顺风']],
      ['宝石海星', ['自我暗示']], ['弃世猴', ['自我暗示']], ['炎武王', ['偷懒']],
    ];
    for (const [n, moves] of checks) {
      const p = data.getPokemon(n);
      assert.ok(p, `缺少 ${n}`);
      for (const m of moves) assert.ok(p.learnset.includes(m), `${n} 缺少新增招式「${m}」`);
    }
  });

  console.log('\n[4/5] 伤害引擎与队伍合法性');
  check('16 档 roll 伤害计算产出合理区间', () => {
    const r = data.getPokemon('轰擂金刚猩');
    const d = dmg.computeDamage(
      { pokemon: r, nature: '固执', sp: { hp: 0, atk: 32, def: 0, spa: 0, spd: 0, spe: 32 }, item: '生命宝珠', ability: '草丛之主' },
      { pokemon: data.getPokemon('席多蓝恩'), nature: '内敛', sp: { hp: 32, atk: 0, def: 0, spa: 32, spd: 0, spe: 2 }, item: '无道具', ability: '引火' },
      data.getMove('木槌'), dmg.DEFAULT_FIELD);
    assert.equal(d.rolls.length, 16);
    assert.ok(d.minPct > 0 && d.maxPct >= d.minPct, `伤害区间异常 ${d.minPct}-${d.maxPct}`);
    assert.ok(d.ohkoChance >= 0 && d.ohkoChance <= 100);
    assert.ok(d.accuracy === null || (d.accuracy > 0 && d.accuracy <= 100));
  });
  check('PokePaste 导入（英文招式/道具/性格 → 中文 + EV→SP）', () => {
    const parsed = team.parsePokePaste(
      'Rillaboom @ Life Orb\nAbility: Grassy Surge\nEVs: 252 Atk / 4 Spe\nAdamant Nature\n- Wood Hammer\n- Grassy Glide');
    assert.equal(parsed.length, 1);
    assert.equal(parsed[0].name, '轰擂金刚猩');
    assert.equal(parsed[0].nature, '固执');
    assert.equal(parsed[0].sp.atk, 32);
    assert.equal(parsed[0].sp.spe, 1);
    assert.deepEqual(parsed[0].moves, ['木槌', '青草滑梯']);
    assert.equal(team.checkLegality(parsed).length, 0, '合法队伍不应有问题');
  });
  check('M-D：禁止重复持有物（标记全部涉及槽位）', () => {
    const base = team.parsePokePaste('Rillaboom @ Life Orb\nAbility: Grassy Surge\nEVs: 252 Atk\nAdamant Nature\n- Wood Hammer');
    const errs = team.checkLegality([...base, { ...base[0] }]).filter(x => x.level === 'error');
    const dup = errs.find(e => /重复持有物/.test(e.message));
    assert.ok(dup, '未拦下重复持有物');
    assert.deepEqual(dup.slots, [0, 1], `重复持有物槽位=${JSON.stringify(dup.slots)}`);
  });
  check('M-D：每场限一次 Mega（标记全部涉及槽位）', () => {
    const errs = team.checkLegality([
      { name: '超级沙奈朵', nature: '内敛', item: '无道具', ability: '同步', sp: { hp: 0, atk: 0, def: 0, spa: 32, spd: 0, spe: 32 }, moves: ['月亮之力'] },
      { name: '超级暴飞龙', nature: '开朗', item: '无道具', ability: '威吓', sp: { hp: 0, atk: 32, def: 0, spa: 0, spd: 0, spe: 32 }, moves: ['龙爪'] },
    ]).filter(x => x.level === 'error');
    const mega = errs.find(e => /只能超级进化一次/.test(e.message));
    assert.ok(mega, '未拦下双 Mega');
    assert.deepEqual(mega.slots, [0, 1], `双 Mega 槽位=${JSON.stringify(mega.slots)}`);
  });
  check('M-D：甲贺忍蛙牵绊变身锁定', () => {
    const errs = team.checkLegality([
      { name: '甲贺忍蛙', nature: '胆小', item: '无道具', ability: '湿润之躯', sp: { hp: 0, atk: 0, def: 0, spa: 32, spd: 0, spe: 32 }, moves: ['水炮'] },
    ]).filter(x => x.level === 'error');
    assert.ok(errs.some(e => /牵绊变身/.test(e.message)), '未拦下非牵绊变身甲贺忍蛙');
  });

  check('阶段 B：对位预测矩阵 / 最优首发 / 推荐换人', () => {
    const presets = matchup.enemyPresets();
    assert.ok(presets.length >= 5, `假想敌预设数=${presets.length}`);
    const ally = [
      team.parsePokePaste('Rillaboom @ Life Orb\nAbility: Grassy Surge\nEVs: 252 Atk / 4 Spe\nAdamant Nature\n- Wood Hammer\n- Grassy Glide')[0],
      ...['席多蓝恩', '烈箭鹰', '赛富豪', '风妖精', '炽焰咆哮虎'].map(matchup.autoSlot),
    ];
    const enemy = presets[0].team;
    const report = matchup.analyzeTeamMatchup(ally, enemy);
    assert.equal(report.matrix.length, 6);
    assert.equal(report.matrix[0].length, enemy.length);
    assert.ok(report.bestLead && report.bestLead.index >= 0);
    assert.ok(report.danger.length > 0);
    const sw = report.switchIn(0);
    assert.ok(sw && sw.index >= 0 && sw.eval);
    for (const row of report.matrix) for (const cell of row) {
      if (cell) assert.ok(['优势', '均势', '劣势'].includes(cell.verdict));
    }
  });

  check('阶段 B：伤害快照保存 / 差异对比 / 上限裁剪', () => {
    const a = { pokemon: data.getPokemon('轰擂金刚猩'), nature: '固执', sp: { hp: 0, atk: 32, def: 0, spa: 0, spd: 0, spe: 32 }, item: '生命宝珠', ability: '草丛之主' };
    const d = { pokemon: data.getPokemon('席多蓝恩'), nature: '内敛', sp: { hp: 32, atk: 0, def: 0, spa: 32, spd: 0, spe: 2 }, item: '无道具', ability: '引火' };
    const s1 = history.makeSnapshot(a, d, dmg.DEFAULT_FIELD, '木槌');
    assert.ok(s1 && s1.minPct > 0 && s1.label.includes('轰擂金刚猩'));
    // 不同 SP 分配应产出不同伤害
    const a2 = { ...a, sp: { ...a.sp, atk: 0 } };
    const s2 = history.makeSnapshot(a2, d, dmg.DEFAULT_FIELD, '木槌');
    assert.ok(s2 && s2.maxPct < s1.maxPct, '降低攻击 SP 后伤害应下降');
    const diff = history.diffSnapshot(s1, s2);
    assert.ok(diff.max > 0, '差异对比应为正');
    let list = [];
    for (let i = 0; i < 15; i++) list = history.saveSnapshot(list, { ...s1, id: i });
    assert.equal(list.length, history.HISTORY_MAX, '历史应裁剪到上限');
  });

  console.log('\n[5/5] 界面引用完整性');
  check('环境榜单 / 队伍 / 界面硬编码宝可梦名均在数据内核中', () => {
    const names = new Set();
    meta.META_TOP20.forEach(r => names.add(r.name));
    meta.BEST_LEADS.forEach(l => l.pair.forEach(n => names.add(n)));
    meta.TOP_TEAMS.forEach(t => t.team.forEach(n => names.add(n)));
    [...meta.MOVERS.rising, ...meta.MOVERS.falling].forEach(m => names.add(m.name));
    [...meta.PLATFORM_DIFF.strongerIngame, ...meta.PLATFORM_DIFF.strongerShowdown].forEach(m => names.add(m.name));
    [
      '轰擂金刚猩', '炽焰咆哮虎', '席多蓝恩', '烈箭鹰', '赛富豪', '风妖精',
      '超级沙奈朵', '超级耿鬼', '超级巨金怪', '超级喷火龙Y', '超级烈咬陆鲨', '超级暴飞龙',
      '超级雷丘Y', '永恒花蓓蓓',
    ].forEach(n => names.add(n));
    const missing = [...names].filter(n => !data.POKEMON_BY_NAME[n]);
    assert.equal(missing.length, 0, `缺失: ${missing.join(' ')}`);
  });

  console.log(`\n结果：${passed} 项通过，${failures.length} 项失败`);
  if (failures.length) {
    console.error('自检未通过，请修复上述失败项。');
    process.exitCode = 1;
  } else {
    console.log('全部自检通过 \u2714');
  }
} catch (e) {
  console.error('自检执行异常：', e);
  process.exitCode = 1;
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
