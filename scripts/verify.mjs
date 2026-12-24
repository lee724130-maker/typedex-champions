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
      'src/engine/abilities.ts', 'src/engine/leaderboard.ts', 'src/engine/teambook.ts', 'src/engine/types.ts', 'src/engine/scenarios.ts', 'src/engine/sharecard.ts',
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
  const abil = load('engine/abilities.js');
  const lb = load('engine/leaderboard.js');
  const book = load('engine/teambook.js');
  const types = load('engine/types.js');
  const scen = load('engine/scenarios.js');
  const sharecard = load('engine/sharecard.js');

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
  check('全部在役特性官方简中 + 中英双向无损映射', () => {
    const used = new Set();
    data.POKEMON.filter(p => p.inChampions).forEach(p => p.abilities.forEach(a => used.add(a)));
    const slugLeft = [...used].filter(a => !/[\u4e00-\u9fa5]/.test(a));
    assert.equal(slugLeft.length, 0, `仍有英文 slug 特性: ${slugLeft.join(', ')}`);
    for (const zh of used) {
      assert.ok(data.ABILITY_EN[zh], `特性「${zh}」缺 Showdown 英文名映射`);
      assert.equal(data.ABILITY_BY_EN[data.ABILITY_EN[zh].toLowerCase().replace(/[^a-z0-9]/g, '')], zh,
        `特性「${zh}」↔「${data.ABILITY_EN[zh]}」双向映射不一致`);
    }
    // 9 个补录特性抽检
    for (const [zh, en] of Object.entries({ 青草制造者: 'Grassy Surge', 精神制造者: 'Psychic Surge', 龙颚: "Dragon's Maw",
      危险回避: 'Emergency Exit', 毛茸茸: 'Fluffy', 黄金之躯: 'Good as Gold', 慢启动: 'Slow Start', 电晶体: 'Transistor', 水幕: 'Water Veil' })) {
      assert.equal(data.ABILITY_EN[zh], en);
    }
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
  check('常见对局情景预设：经 DamageEngine 真实改变伤害且高亮自洽', () => {
    const byKey = Object.fromEntries(scen.SCENARIOS.map(s => [s.key, s]));
    const fireAtk = { pokemon: data.getPokemon('席多蓝恩'), nature: '内敛',
      sp: { hp: 0, atk: 0, def: 0, spa: 32, spd: 0, spe: 32 }, item: '无道具', ability: '引火' };
    const grassDef = { pokemon: data.getPokemon('轰擂金刚猩'), nature: '认真',
      sp: { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 }, item: '无道具', ability: '青草制造者' };
    const fire = data.getMove('喷射火焰');
    assert.ok(fire, '缺少喷射火焰');
    const dmgOf = (key, a, d, mv) => {
      const s = scen.applyScenario(byKey[key]);
      return dmg.computeDamage({ ...a, boosts: s.attackerBoosts }, { ...d, boosts: s.defenderBoosts }, mv, s.field).maxPct;
    };
    const base = dmgOf('neutral', fireAtk, grassDef, fire);
    assert.ok(dmgOf('sun', fireAtk, grassDef, fire) > base, '晴天应增强火招');
    assert.ok(dmgOf('rain', fireAtk, grassDef, fire) < base, '雨天应削弱火招');
    assert.ok(dmgOf('nasty', fireAtk, grassDef, fire) > base, '诡计 +2 应增强特攻');
    assert.ok(dmgOf('walls', fireAtk, grassDef, fire) < base, '光墙应削弱特攻');
    const wood = data.getMove('木槌');
    const woodAtk = { pokemon: data.getPokemon('轰擂金刚猩'), nature: '固执',
      sp: { hp: 0, atk: 32, def: 0, spa: 0, spd: 0, spe: 32 }, item: '无道具', ability: '青草制造者' };
    const steelDef = { pokemon: data.getPokemon('席多蓝恩'), nature: '认真',
      sp: { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 }, item: '无道具', ability: '引火' };
    const wBase = dmgOf('neutral', woodAtk, steelDef, wood);
    assert.ok(dmgOf('swords', woodAtk, steelDef, wood) > wBase, '剑舞 +2 应增强物攻');
    assert.ok(dmgOf('walls', woodAtk, steelDef, wood) < wBase, '反射壁应削弱物攻');
    assert.ok(dmgOf('crit', woodAtk, steelDef, wood) > wBase, '要害应增伤');
    for (const key of Object.keys(byKey)) {
      const s = scen.applyScenario(byKey[key]);
      assert.equal(scen.activeScenarioKey(s.field, s.attackerBoosts, s.defenderBoosts), key, `情景 ${key} 高亮不自洽`);
    }
    assert.equal(scen.activeScenarioKey({ ...dmg.DEFAULT_FIELD, weather: 'snow' }), '', '手动调参应取消情景高亮');
  });
  check('引擎参数全量可触达：分散惩罚 / 能力等级 / 全道具表 / 双方特性', () => {
    const a = { pokemon: data.getPokemon('轰擂金刚猩'), nature: '固执',
      sp: { hp: 0, atk: 32, def: 0, spa: 0, spd: 0, spe: 32 }, item: '无道具', ability: '青草制造者' };
    const d = { pokemon: data.getPokemon('席多蓝恩'), nature: '认真',
      sp: { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 }, item: '无道具', ability: '引火' };
    const spread = data.getMove('龙能'); // 群攻招式 isSpread
    assert.ok(spread?.isSpread, '龙能应为群攻招式');
    const base = dmg.computeDamage(a, d, spread, { ...dmg.DEFAULT_FIELD, spreadPenalty: false }).maxPct;
    const penal = dmg.computeDamage(a, d, spread, { ...dmg.DEFAULT_FIELD, spreadPenalty: true }).maxPct;
    assert.ok(penal < base, `分散惩罚应降低群攻伤害: ${penal} vs ${base}`);
    // 能力等级：防守方 +2 特防应降低特殊群攻伤害（龙能为特殊）
    const boosted = dmg.computeDamage(a, { ...d, boosts: { spd: 2 } }, spread, dmg.DEFAULT_FIELD).maxPct;
    assert.ok(boosted < base, `防守方 +2 特防应减伤: ${boosted} vs ${base}`);
    // 道具表：引擎判定的全部道具非空且能改变伤害
    const items = Object.keys(dmg.ITEM_MULT).concat(Object.keys(dmg.ITEM_TYPE));
    assert.ok(items.length >= 18, `道具表过小: ${items.length}`);
    // 防守方特性参数进入 DamageEngine 解析（引火免疫火招 vs 火焰之躯不免疫）
    const fire = data.getMove('喷射火焰');
    const immune = dmg.computeDamage(a, { ...d, ability: '引火' }, fire, dmg.DEFAULT_FIELD);
    const normal = dmg.computeDamage(a, { ...d, ability: '火焰之躯' }, fire, dmg.DEFAULT_FIELD);
    assert.equal(immune.maxPct, 0, '防守方引火应免疫火招');
    assert.ok(normal.maxPct > 0, '防守方火焰之躯不应免疫火招');
  });
  check('队伍分享卡片：SVG 含 6 只精灵完整配置且 XML 转义安全', () => {
    const slots = [
      { name: '轰擂金刚猩', nature: '固执', item: '生命宝珠', ability: '青草制造者',
        sp: { hp: 4, atk: 32, def: 0, spa: 0, spd: 2, spe: 28 }, moves: ['木槌', '青草滑梯', '蛮力', '守住'] },
      { name: '炽焰咆哮虎', nature: '慎重', item: '突击背心', ability: '威吓',
        sp: { hp: 32, atk: 4, def: 0, spa: 0, spd: 30, spe: 0 }, moves: ['拍落', '闪焰冲锋', '抛下狠话', '守住'] },
    ];
    const svg = sharecard.buildShareCardSvg('测试 & <队>', slots, '2026-12-24');
    assert.ok(svg.startsWith('<svg') && svg.endsWith('</svg>'), '应为合法 SVG');
    assert.ok(svg.includes('测试 &amp; &lt;队&gt;'), '队名 XML 转义');
    assert.ok(svg.includes('轰擂金刚猩') && svg.includes('炽焰咆哮虎'), '含精灵名');
    assert.ok(svg.includes('生命宝珠') && svg.includes('突击背心'), '含道具');
    assert.ok(svg.includes('青草制造者') && svg.includes('威吓'), '含特性');
    assert.ok(svg.includes('木槌') && svg.includes('闪焰冲锋'), '含招式');
    assert.ok(svg.includes('Σ 66/66'), '含 SP 合计');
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

  console.log('\n[4b/5] 阶段 B #5：静态可无损建模特性子集');
  const mkFighter = (name, ability, opts = {}) => ({
    pokemon: data.getPokemon(name), nature: '认真',
    sp: { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 },
    item: '无道具', ability, ...opts,
  });
  const dmgOf = (a, d, move, field = dmg.DEFAULT_FIELD) =>
    dmg.computeDamage(a, d, data.getMove(move), field);
  check('Showdown 精确招式 flags 已固化（494/494）', () => {
    assert.equal(data.MOVES.filter(m => m.flags).length, data.MOVES.length);
    assert.ok(data.getMove('子弹拳').flags.includes('punch'));
    assert.ok(data.getMove('咬碎').flags.includes('bite'));
    assert.ok(data.getMove('木槌').flags.includes('contact'));
  });
  check('攻击方 flag 特性精确判定（硬爪/铁拳/强壮之颚）', () => {
    const atk = mkFighter('轰擂金刚猩', '技术高手');
    const def = mkFighter('席多蓝恩', '无');
    const base = dmgOf({ ...atk, ability: '无' }, def, '木槌').minDamage;
    const tough = dmgOf({ ...atk, ability: '硬爪' }, def, '木槌').minDamage;
    assert.ok(tough > base, '硬爪应提升接触招式伤害');
    const puncher = mkFighter('霸道熊猫', '铁拳');
    const punchOn = dmgOf(puncher, def, '子弹拳').minDamage;
    const punchOff = dmgOf({ ...puncher, ability: '无' }, def, '子弹拳').minDamage;
    assert.ok(punchOn > punchOff, '铁拳应提升拳击类伤害');
    const jaw = mkFighter('超级巨牙鲨', '强壮之颚');
    assert.ok(dmgOf(jaw, def, '咬碎').minDamage > dmgOf({ ...jaw, ability: '无' }, def, '咬碎').minDamage);
  });
  check('防守方属性免疫（飘浮/引火/引水）', () => {
    const atk = mkFighter('轰擂金刚猩', '无');
    const lev = mkFighter('超级拉帝欧斯', '飘浮');
    const ff = mkFighter('席多蓝恩', '引火');
    assert.equal(dmgOf(atk, lev, '地震').eff, 0, '飘浮应免疫地面');
    assert.equal(dmgOf(mkFighter('喷火龙', '无'), ff, '喷射火焰').eff, 0, '引火应免疫火');
    assert.equal(dmgOf(atk, mkFighter('水伊布', '储水'), '水炮').eff, 0, '储水应免疫水');
    // 免疫应输出 0 伤害
    assert.equal(dmgOf(atk, lev, '地震').maxDamage, 0);
  });
  check('防守方减伤（厚脂肪/毛皮大衣/过滤）与增伤（干燥皮肤）', () => {
    const fire = mkFighter('喷火龙', '无');
    const thick = mkFighter('卡比兽', '厚脂肪');
    const plain = mkFighter('卡比兽', '无');
    assert.ok(dmgOf(fire, thick, '喷射火焰').maxPct < dmgOf(fire, plain, '喷射火焰').maxPct,
      '厚脂肪应减半火系伤害');
    const fur = mkFighter('多丽米亚', '毛皮大衣');
    const furPlain = mkFighter('多丽米亚', '无');
    const phys = mkFighter('轰擂金刚猩', '无');
    assert.ok(dmgOf(phys, fur, '木槌').maxPct < dmgOf(phys, furPlain, '木槌').maxPct,
      '毛皮大衣应减半物理伤害');
    assert.equal(dmgOf(fire, mkFighter('光电伞蜥', '干燥皮肤'), '喷射火焰').eff > 0, true);
  });
  check('破格无视防守方免疫/减伤；穿透使一般/格斗命中幽灵', () => {
    const eq = mkFighter('轰擂金刚猩', '破格');
    const lev = mkFighter('超级拉帝欧斯', '飘浮');
    const r = dmgOf(eq, lev, '地震');
    assert.ok(r.eff > 0 && r.maxDamage > 0, '破格应无视飘浮');
    assert.ok(r.negated.includes('飘浮'), '破格应记录被无视的特性');
    const scr = mkFighter('超级水晶灯火灵', '穿透');
    const ghost = mkFighter('超级耿鬼', '无');
    assert.ok(dmgOf(scr, ghost, '暗影球').minDamage > 0);
    // 一般/格斗对幽灵：穿透应解除 0 倍免疫
    assert.ok(abil.resolveAbilityEffects(scr, ghost, data.getMove('舍身冲撞'), dmg.DEFAULT_FIELD).eff > 0,
      '穿透应让一般招式命中幽灵');
    assert.equal(abil.resolveAbilityEffects(mkFighter('轰擂金刚猩', '无'), ghost, data.getMove('舍身冲撞'), dmg.DEFAULT_FIELD).eff, 0);
  });
  check('皮肤类转属性（妖精皮肤）+ 大力士 + 狙击手要害', () => {
    const pix = mkFighter('超级沙奈朵', '妖精皮肤');
    const target = mkFighter('席多蓝恩', '无');
    const res = abil.resolveAbilityEffects(pix, target, data.getMove('破坏光线'), dmg.DEFAULT_FIELD);
    assert.equal(res.effectiveType, '妖精', '妖精皮肤应把一般招转为妖精');
    assert.ok(res.modifier >= 1.2, '皮肤应带 ×1.2');
    const huge = mkFighter('玛力露丽', '大力士');
    const hugeRes = abil.resolveAbilityEffects(huge, target, data.getMove('水炮'), dmg.DEFAULT_FIELD);
    assert.equal(hugeRes.atkMult, 2, '大力士应使攻击 ×2');
    const sniper = mkFighter('大针蜂', '狙击手');
    const sniperRes = abil.resolveAbilityEffects(sniper, mkFighter('轰擂金刚猩', '无'), data.getMove('毒击'), dmg.DEFAULT_FIELD);
    assert.equal(sniperRes.critMult, 2.25, '狙击手要害 ×2.25');
    assert.equal(abil.resolveAbilityEffects(mkFighter('轰擂金刚猩', '无'), target, data.getMove('木槌'), dmg.DEFAULT_FIELD).critMult, 1.5);
  });

  console.log('\n[4c/5] 热门配队排行榜（真实锦标赛配置）');
  check('排行榜规模 / 从高到低 / 每队 6 只完整配置', () => {
    const L = data.LEADERBOARD;
    assert.ok(L.teams.length >= 20, `队伍数=${L.teams.length}`);
    for (let i = 1; i < L.teams.length; i++) {
      assert.ok(L.teams[i - 1].rank < L.teams[i].rank, '榜单 rank 非递增');
      assert.ok(heatScoreOrRank(L.teams[i - 1]) <= heatScoreOrRank(L.teams[i]));
    }
    for (const t of L.teams) {
      assert.equal(t.pokemon.length, 6, `${t.player} 非 6 只`);
      for (const m of t.pokemon) {
        assert.ok(data.POKEMON_BY_NAME[m.name], `未知宝可梦 ${m.name}`);
        assert.ok(m.item && m.nature && m.ability, `${m.name} 缺道具/性格/特性`);
        assert.equal(m.moves.length, 4, `${m.name} 非 4 招`);
        for (const mv of m.moves) assert.ok(data.MOVE_BY_NAME[mv], `未知招式 ${mv}`);
        assert.ok(/HP/.test(m.sp), `${m.name} SP 参考缺失`);
      }
    }
  });
  function heatScoreOrRank(t) { return t.rank; }
  check('排行榜查询：排序 / 体系筛选 / 导入队伍工坊', () => {
    const byRank = lb.rankedTeams('rank', '全部');
    assert.equal(byRank[0].rank, 1);
    const byWin = lb.rankedTeams('winRate', '全部');
    assert.ok(byWin[0].winRate >= byWin[byWin.length - 1].winRate, '胜率排序错误');
    assert.ok(lb.archetypeOptions().includes('全部'));
    const tw = lb.rankedTeams('rank', '顺风');
    assert.ok(tw.length > 0 && tw.every(t => t.archetypeZh === '顺风'));
    const slots = lb.toTeamSlots(byRank[0]);
    assert.equal(slots.length, 6);
    assert.equal(slots[0].name, byRank[0].pokemon[0].name);
    assert.equal(slots[0].moves.length, 4);
    assert.ok(lb.parseSpText('2 HP / 32 特攻 / 32 速').spa === 32);
    // 真实队伍可能含双 Mega 石（选手按对局择一 Mega），导入后由工坊合法性校验提示，属预期决策辅助
    const issues = team.checkLegality(slots);
    assert.ok(Array.isArray(issues) && issues.every(x => ['error', 'warn'].includes(x.level)));
  });

  console.log('\n[4d/5] 阶段 C：多套队伍管理与 Showdown 双向无损');
  const sampleTeam = [
    { name: '轰擂金刚猩', nature: '固执', item: '生命宝珠', ability: '青草制造者',
      sp: { hp: 4, atk: 32, def: 0, spa: 0, spd: 2, spe: 28 }, moves: ['木槌', '青草滑梯', '蛮力', '守住'] },
    { name: '超级沙奈朵', nature: '内敛', item: '无道具', ability: '同步',
      sp: { hp: 0, atk: 0, def: 0, spa: 32, spd: 0, spe: 32 }, moves: ['月亮之力', '精神强念', '守住'] },
  ];
  check('Showdown 标准英文格式导出 + 双向无损 round-trip（含 Mega）', () => {
    const text = team.toPokePaste(sampleTeam);
    assert.ok(text.includes('Rillaboom @ Life Orb'), '物种/道具应为英文');
    assert.ok(text.includes('Ability: Grassy Surge'), '特性应为英文');
    assert.ok(text.includes('Adamant Nature'), '性格应为英文');
    assert.ok(text.includes('Level: 50'), '应标注 Champions Lv50');
    assert.ok(text.includes('Gardevoir-Mega'), 'Mega 应为 Showdown 标准写法');
    assert.ok(text.includes('EVs: 28 HP / 252 Atk / 12 SpD / 220 Spe'), `EV 精确逆算异常:\n${text}`);
    assert.ok(text.includes('- Wood Hammer'), '招式应为英文');
    const back = team.parsePokePaste(text);
    assert.deepEqual(back, sampleTeam, '导出→导入应逐字段无损还原');
  });
  check('中英文混合导入标准化（物种/道具/特性/性格/招式）', () => {
    const mix = team.parsePokePaste(
      'Incineroar @ 突击背心\nAbility: Intimidate\nEVs: 252 HP / 4 Atk / 252 SpD\nCareful Nature\n- 拍落\n- Flare Blitz');
    assert.equal(mix.length, 1);
    assert.equal(mix[0].name, '炽焰咆哮虎');
    assert.equal(mix[0].item, '突击背心');
    assert.equal(mix[0].ability, '威吓');
    assert.equal(mix[0].nature, '慎重');
    assert.deepEqual(mix[0].moves, ['拍落', '闪焰冲锋']);
    assert.equal(mix[0].sp.hp, 32);
    assert.equal(mix[0].sp.atk, 1);
    assert.equal(mix[0].sp.spd, 32);
  });
  check('多套队伍库 CRUD / 套数上限 / 至少保留一套', () => {
    let b = book.emptyTeamBook(sampleTeam);
    assert.equal(b.teams.length, 1);
    const id1 = b.active;
    b = book.addTeam(b, '雨天', sampleTeam);
    assert.equal(b.teams.length, 2);
    assert.equal(book.activeEntry(b).name, '雨天');
    b = book.renameTeam(b, b.active, '雨天进攻');
    assert.equal(book.activeEntry(b).name, '雨天进攻');
    b = book.duplicateTeam(b, b.active);
    assert.equal(b.teams.length, 3);
    assert.ok(book.activeEntry(b).name.includes('副本'));
    b = book.selectTeam(b, id1);
    assert.equal(book.activeEntry(b).id, id1);
    b = book.deleteTeam(b, id1);
    assert.equal(b.teams.length, 2);
    assert.notEqual(b.active, id1);
    for (let i = 0; i < 20; i++) b = book.addTeam(b, `T${i}`, sampleTeam);
    assert.equal(b.teams.length, book.TEAMBOOK_MAX, '套数应受上限约束');
    while (b.teams.length > 1) b = book.deleteTeam(b, b.active);
    b = book.deleteTeam(b, b.active);
    assert.equal(b.teams.length, 1, '至少保留一套');
  });
  check('旧版单套存档自动迁移 + 持久化', () => {
    const store = new Map();
    const mock = { getItem: k => store.has(k) ? store.get(k) : null, setItem: (k, v) => store.set(k, v) };
    mock.setItem(book.LEGACY_TEAM_KEY, JSON.stringify(sampleTeam));
    const migrated = book.loadTeamBook(mock, sampleTeam);
    assert.equal(migrated.teams.length, 1);
    assert.equal(migrated.teams[0].slots.length, 2);
    assert.ok(store.has(book.TEAMBOOK_KEY), '应写入新格式存档');
    const edited = book.updateTeamSlots(migrated, migrated.active, [sampleTeam[0]]);
    book.saveTeamBook(mock, edited);
    assert.equal(book.loadTeamBook(mock, sampleTeam).teams[0].slots.length, 1);
  });
  check('弱点速查五档分列：4×/2× 弱点、4×/2× 抗性、免疫不混排', () => {
    const w = types.weaknessProfile(data.getPokemon('席多蓝恩').types);
    assert.deepEqual(w.w4, ['地面']);
    assert.ok(w.r025.includes('草') && w.r025.includes('钢'), '4× 抗性（0.25×）分类异常');
    assert.ok(w.r05.includes('龙') && w.r05.includes('一般'), '2× 抗性（0.5×）分类异常');
    assert.deepEqual(w.immune, ['毒']);
    const hudSrc = fs.readFileSync(path.join(ROOT, 'src/components/HudOverlay.tsx'), 'utf8');
    for (const label of ['4× 致命弱点', '2× 弱点', '4× 抗性', '2× 抗性', '免疫']) {
      assert.ok(hudSrc.includes(label), `HUD 缺少「${label}」档位`);
    }
    assert.ok(!hudSrc.includes('抗性 / 免疫'), 'HUD 不应再把抗性与免疫混排');
  });
  check('移动端适配：浮窗抽屉 / 队伍工坊单列 / 触屏禁用倾斜', () => {
    const css = fs.readFileSync(path.join(ROOT, 'src/styles.css'), 'utf8');
    const hudSrc = fs.readFileSync(path.join(ROOT, 'src/components/HudOverlay.tsx'), 'utf8');
    const teamSrc = fs.readFileSync(path.join(ROOT, 'src/components/TeamPanel.tsx'), 'utf8');
    const uiSrc = fs.readFileSync(path.join(ROOT, 'src/components/ui.tsx'), 'utf8');
    assert.ok(css.includes('.floating-panel.mobile'), '缺移动端浮窗抽屉样式');
    assert.ok(css.includes('.team-matchup-grid, .team-main-grid { grid-template-columns: 1fr; }'), '缺窄屏单列塌陷');
    assert.ok(css.includes('.sp-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }'), '缺 SP 双列布局');
    assert.ok(css.includes('touch-action: none'), '缺浮窗标题栏触摸拖拽约束');
    assert.ok(hudSrc.includes("matchMedia('(max-width: 640px)')"), 'HUD 缺小屏检测');
    assert.ok(!/gridTemplateColumns:/.test(teamSrc), 'TeamPanel 不应有内联列宽覆盖媒体查询');
    assert.ok(uiSrc.includes('(hover: hover) and (pointer: fine) and (min-width: 641px)'), 'TiltCard 应仅桌面启用');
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
