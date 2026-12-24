import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowLeftRight, Shield, SlidersHorizontal, Zap, Gauge, Crosshair, History, Save, Trash2, Play } from 'lucide-react';
import { POKEMON_BY_NAME, getMove, CHAMPIONS_ROSTER, Pokemon } from '../data';
import { Combatant, Field, DEFAULT_FIELD, computeDamage, computeMoves, matchupMatrix, DamageResult, ITEM_MULT, ITEM_TYPE } from '../engine/damage';
import { calcStat, SP_PRESETS, NATURES, STAT_KEYS, STAT_LABEL, spTotal } from '../engine/sp';
import { speedTiers } from '../engine/analysis';
import { META_TOP20 } from '../data/meta';
import { CalcSnapshot, makeSnapshot, saveSnapshot, loadHistory, persistHistory, diffSnapshot } from '../engine/history';
import { SCENARIOS, applyScenario, activeScenarioKey } from '../engine/scenarios';
import { PokeAvatar, RippleButton, TypeBadge, TiltCard, Gooey } from './ui';

function mk(p: Pokemon, nature = '内敛', spKey = '极速特攻'): Combatant {
  return { pokemon: p, nature, sp: { ...SP_PRESETS[spKey] }, item: '无道具', ability: p.abilities[0] || '' };
}
const DEFAULT_A = mk(POKEMON_BY_NAME['永恒花蓓蓓'] || POKEMON_BY_NAME['轰擂金刚猩'], '内敛', '极速特攻');
const DEFAULT_D = mk(POKEMON_BY_NAME['超级艾路雷朵'], '认真', '耐久特攻');
/** 道具下拉直接取引擎判定用表，界面与引擎单一真源 */
const ITEM_OPTIONS = ['无道具', ...Object.keys(ITEM_MULT), ...Object.keys(ITEM_TYPE)];
/** 能力等级字段（仅影响伤害的 4 项） */
const BOOST_KEYS = ['atk', 'def', 'spa', 'spd'] as const;
const BOOST_LABEL: Record<(typeof BOOST_KEYS)[number], string> = { atk: '攻击', def: '防御', spa: '特攻', spd: '特防' };

export function CalcPanel({ focusName }: { focusName?: string }) {
  const [attacker, setAttacker] = useState<Combatant>(() => focusName && POKEMON_BY_NAME[focusName] ? mk(POKEMON_BY_NAME[focusName]) : DEFAULT_A);
  const [defender, setDefender] = useState<Combatant>(DEFAULT_D);
  const [field, setField] = useState<Field>(DEFAULT_FIELD);
  const [sub, setSub] = useState<'single' | 'matrix' | 'speed' | 'coverage'>('single');
  const [showParams, setShowParams] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [history, setHistory] = useState<CalcSnapshot[]>(() => loadHistory());
  const [toast, setToast] = useState('');
  const [focusMove, setFocusMove] = useState('魔法闪耀');
  useEffect(() => { persistHistory(history); }, [history]);
  const [myTeam, setMyTeam] = useState<Pokemon[]>(() =>
    ['轰擂金刚猩', '炽焰咆哮虎', '席多蓝恩', '烈箭鹰', '赛富豪', '风妖精'].map(n => POKEMON_BY_NAME[n]).filter(Boolean));
  const [oppTeam, setOppTeam] = useState<Pokemon[]>(() =>
    ['大狃拉', '幽尾玄鱼', '雷吉铎拉戈', '烈咬陆鲨', '暴飞龙', '仆刀将军'].map(n => POKEMON_BY_NAME[n]).filter(Boolean));

  const results = useMemo(() => computeMoves(attacker, defender, field), [attacker, defender, field]);
  const focus = useMemo(() => {
    const mv = getMove(focusMove);
    return mv && mv.power > 0 ? computeDamage(attacker, defender, mv, field) : results[0];
  }, [attacker, defender, field, focusMove, results]);

  const matrix = useMemo(() => sub === 'matrix'
    ? matchupMatrix(myTeam.map(p => mk(p)), oppTeam.map(p => mk(p, '认真', '平衡输出')), field) : [], [sub, myTeam, oppTeam, field]);
  const tiers = useMemo(() => sub === 'speed' ? speedTiers(field) : [], [sub, field]);

  const setF = (p: Partial<Field>) => setField(f => ({ ...f, ...p }));
  const swap = () => { setAttacker(defender); setDefender(attacker); };
  const flash = (s: string) => { setToast(s); setTimeout(() => setToast(''), 1800); };
  const doSave = () => {
    const snap = makeSnapshot(attacker, defender, field, focus.move.name);
    if (!snap) return;
    setHistory(h => saveSnapshot(h, snap));
    setShowHistory(true);
    flash('已保存当前伤害快照');
  };
  const doReplay = (s: CalcSnapshot) => {
    setAttacker(s.attacker); setDefender(s.defender); setField(s.field); setFocusMove(s.moveName); setSub('single');
    flash('已回放该配置');
  };

  return (
    <div className="stack">
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <div>
          <span className="pill"><span className="dot" /> 02 / 对战计算 · DamageEngine</span>
          <h1 className="outline-title mint" style={{ fontSize: 'clamp(24px, 4.5vw, 36px)', margin: '9px 0 4px' }}>
            66 SP · 16 档精确伤害
          </h1>
          <div className="muted">Champions 官方精确式（1 SP = +1）· 单一引擎 · Lv50 / IV31 / 单项 SP≤32 · 含 Ver.1.3.0 平衡更新</div>
        </div>
        <div className="row" style={{ gap: 4 }}>
          <RippleButton sm onClick={() => setShowHistory(s => !s)}><History size={13} /> 对抗历史{history.length ? ` (${history.length})` : ''}</RippleButton>
          {([['single', '单招'], ['matrix', '6v6 矩阵'], ['speed', '速度线'], ['coverage', '打击面']] as const).map(([k, l]) =>
            <RippleButton key={k} sm active={sub === k} onClick={() => setSub(k)}>{l}</RippleButton>)}
        </div>
      </div>

      {showHistory && (
        <div className="card card-pad">
          <div className="card-head">
            <div className="card-title"><History size={15} /> 伤害计算对抗历史 · 对比不同 SP / 道具 / 场地</div>
            <div className="row" style={{ gap: 4 }}>
              {toast && <span className="caption" style={{ background: '#e8faf5' }}>{toast}</span>}
              <RippleButton xs onClick={doSave}><Save size={11} /> 保存当前</RippleButton>
              <RippleButton xs onClick={() => { setHistory([]); flash('已清空历史'); }}><Trash2 size={11} /> 清空</RippleButton>
            </div>
          </div>
          {!history.length ? <div className="muted" style={{ fontSize: 11 }}>
            暂无快照。调整 SP 分配 / 道具 / 场地后点「保存快照对比」，即可回看与回放各配置的伤害差异。
          </div> : <div className="stack" style={{ gap: 6 }}>
            {history.map(s => {
              const d = diffSnapshot(s, focus);
              const fmt = (n: number) => n > 0 ? `+${n}` : `${n}`;
              return <div key={s.id} className="row" style={{ justifyContent: 'space-between', gap: 8,
                border: '1.5px solid var(--ink-2)', borderRadius: 8, padding: '6px 9px', background: '#fffdf6', fontSize: 11 }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 800 }}>{s.label}</div>
                  <div className="muted" style={{ fontSize: 10 }}>
                    {new Date(s.ts).toLocaleTimeString('zh-CN', { hour12: false })} · {s.minPct}–{s.maxPct}% · OHKO {s.ohkoChance}%
                  </div>
                </div>
                <div className="row" style={{ gap: 6 }}>
                  <span className="caption" title="相对当前一击的伤害区间差">Δ {fmt(d.min)}~{fmt(d.max)}%</span>
                  <RippleButton xs onClick={() => doReplay(s)}><Play size={11} /> 回放</RippleButton>
                </div>
              </div>;
            })}
          </div>}
        </div>
      )}

      {sub === 'single' && (
        <div className="grid-2" style={{ gridTemplateColumns: 'minmax(0, 1.3fr) minmax(0, 1fr)' }}>
          <div className="stack">
            {/* 双方选择 */}
            <div className="card card-pad">
              <div className="row" style={{ justifyContent: 'space-between', marginBottom: 10 }}>
                <div className="card-title"><Zap size={15} /> 攻防双方</div>
                <div className="row" style={{ gap: 4 }}>
                  <RippleButton xs onClick={swap}><ArrowLeftRight size={11} /> 互换</RippleButton>
                  <RippleButton xs onClick={() => setShowParams(s => !s)}><SlidersHorizontal size={11} /> 参数</RippleButton>
                </div>
              </div>
              <div className="grid-2" style={{ gap: 9 }}>
                {([['攻击方', attacker, setAttacker], ['防守方', defender, setDefender]] as const).map(([label, c, setC]) => {
                  const st = calcStat(c.pokemon.base, c.sp, c.nature);
                  return <div key={label} style={{ border: '2px solid var(--ink)', borderRadius: 10, padding: 9, background: label === '攻击方' ? '#fff0e6' : '#e8faf5' }}>
                    <div className="row" style={{ gap: 7 }}>
                      <PokeAvatar pokemon={c.pokemon} size={32} />
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: 10, fontWeight: 900, color: label === '攻击方' ? '#c2410c' : 'var(--mint-deep)' }}>{label}</div>
                        <select value={c.pokemon.name} onChange={e => setC(mk(POKEMON_BY_NAME[e.target.value], c.nature))}
                          style={{ border: 0, background: 'transparent', fontWeight: 900, fontSize: 13, width: '100%', padding: 0 }}>
                          {CHAMPIONS_ROSTER.map(p => <option key={p.id} value={p.name}>{p.name}</option>)}
                        </select>
                      </div>
                    </div>
                    <div className="row" style={{ gap: 4, marginTop: 7 }}>
                      {c.pokemon.types.map(t => <TypeBadge key={t} type={t} small />)}
                      <span className="spacer" />
                      <span className="tabular muted" style={{ fontSize: 10 }}>HP {st.hp} · 速 {st.spe}</span>
                    </div>
                  </div>;
                })}
              </div>

              {/* 常见对局情景一键填充（复用单一 DamageEngine，不引入新近似） */}
              <div style={{ marginTop: 11 }}>
                <div className="row" style={{ gap: 6, marginBottom: 6, flexWrap: 'wrap' }}>
                  <span className="muted" style={{ fontSize: 10, fontWeight: 800 }}>常见对局情景</span>
                  {SCENARIOS.map(s => <RippleButton key={s.key} xs active={activeScenarioKey(field, attacker.boosts, defender.boosts) === s.key}
                    onClick={() => {
                      const a = applyScenario(s);
                      setField(a.field);
                      setAttacker(x => ({ ...x, boosts: a.attackerBoosts }));
                      setDefender(x => ({ ...x, boosts: a.defenderBoosts }));
                      flash(`${s.label}：${s.desc}`);
                    }}>{s.label}</RippleButton>)}
                  {toast && <span className="caption" style={{ background: '#e8faf5' }}>{toast}</span>}
                </div>
                <div className="muted" style={{ fontSize: 10 }}>
                  {SCENARIOS.find(s => s.key === activeScenarioKey(field, attacker.boosts, defender.boosts))?.desc || '自定义参数 · 点上方情景可一键重置'}
                  {(attacker.boosts || defender.boosts) && <> · 当前能力等级：攻 {JSON.stringify(attacker.boosts || {})} / 守 {JSON.stringify(defender.boosts || {})}</>}
                </div>
              </div>

              {showParams && (
                <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} style={{ marginTop: 12 }}>
                  <div className="divider" />
                  <div className="grid-3" style={{ gap: 8 }}>
                    <div className="field"><label>天气</label><select value={field.weather} onChange={e => setF({ weather: e.target.value as Field['weather'] })}>
                      <option value="none">无</option><option value="sun">日照</option><option value="rain">降雨</option><option value="snow">下雪</option><option value="sand">沙暴</option>
                    </select></div>
                    <div className="field"><label>地形</label><select value={field.terrain} onChange={e => setF({ terrain: e.target.value as Field['terrain'] })}>
                      <option value="none">无</option><option value="electric">电气场地</option><option value="grassy">青草场地</option><option value="psychic">超能场地</option><option value="misty">薄雾场地</option>
                    </select></div>
                    <div className="field"><label>分散招式惩罚</label><select value={field.spreadPenalty ? 'on' : 'off'} onChange={e => setF({ spreadPenalty: e.target.value === 'on' })}>
                      <option value="off">关闭</option><option value="on">双打群攻 ×0.75</option>
                    </select></div>
                  </div>
                  <div className="divider" />
                  {([['攻击方', attacker, setAttacker], ['防守方', defender, setDefender]] as const).map(([label, c, setC]) =>
                    <div key={label} style={{ marginBottom: 10 }}>
                      <div style={{ fontSize: 10, fontWeight: 900, color: label === '攻击方' ? '#c2410c' : 'var(--mint-deep)', marginBottom: 5 }}>{label}配置</div>
                      <div className="grid-3" style={{ gap: 8 }}>
                        <div className="field"><label>道具</label><select value={c.item} onChange={e => setC({ ...c, item: e.target.value })}>
                          {Array.from(new Set([c.item, ...ITEM_OPTIONS])).map(x => <option key={x}>{x}</option>)}
                        </select></div>
                        <div className="field"><label>性格</label><select value={c.nature} onChange={e => setC({ ...c, nature: e.target.value })}>
                          {Array.from(new Set([c.nature, ...Object.keys(NATURES)])).map(n => <option key={n}>{n}</option>)}
                        </select></div>
                        <div className="field"><label>特性</label><select value={c.ability} onChange={e => setC({ ...c, ability: e.target.value })}>
                          {Array.from(new Set([c.ability, ...(c.pokemon.abilities || [])])).map(a => <option key={a}>{a}</option>)}
                        </select></div>
                      </div>
                      <div className="grid-3" style={{ gap: 8, marginTop: 6 }}>
                        <div className="field"><label>SP 模板</label><select value="" onChange={e => { if (e.target.value) setC({ ...c, sp: { ...SP_PRESETS[e.target.value] } }); }}>
                          <option value="">选择模板 ▾</option>{Object.keys(SP_PRESETS).map(k => <option key={k}>{k}</option>)}
                        </select></div>
                        <div className="field"><label>SP 已用</label><div className="tabular" style={{ fontWeight: 900, fontSize: 13, paddingTop: 4 }}>{spTotal(c.sp)} / 66</div></div>
                        <div className="field"><label>能力等级</label><div className="row" style={{ gap: 3, flexWrap: 'wrap', paddingTop: 2 }}>
                          {BOOST_KEYS.map(k => <span key={k} className="caption" title={`${BOOST_LABEL[k]} ${c.boosts?.[k] || 0}`}>
                            {BOOST_LABEL[k]}{c.boosts?.[k] ? (c.boosts[k]! > 0 ? `+${c.boosts[k]}` : c.boosts[k]) : ''}
                          </span>)}
                        </div></div>
                      </div>
                      <div className="grid-4" style={{ gap: 5, marginTop: 6 }}>
                        {BOOST_KEYS.map(k => <div key={k} className="field">
                          <label>{BOOST_LABEL[k]} {c.boosts?.[k] || 0}</label>
                          <div className="row" style={{ gap: 2 }}>
                            <RippleButton xs onClick={() => setC({ ...c, boosts: { ...c.boosts, [k]: Math.max(-6, (c.boosts?.[k] || 0) - 1) } })}>−</RippleButton>
                            <RippleButton xs onClick={() => setC({ ...c, boosts: { ...c.boosts, [k]: Math.min(6, (c.boosts?.[k] || 0) + 1) } })}>+</RippleButton>
                          </div>
                        </div>)}
                      </div>
                      {label === '攻击方' && <div className="grid-3" style={{ gap: 6, marginTop: 6 }}>
                        {STAT_KEYS.map(k => <div key={k} className="field">
                          <label>SP·{STAT_LABEL[k]}</label>
                          <input type="number" min={0} max={32} value={c.sp[k]}
                            onChange={e => setC({ ...c, sp: { ...c.sp, [k]: Math.min(32, +e.target.value) } })} />
                        </div>)}
                      </div>}
                    </div>)}
                </motion.div>
              )}
            </div>

            {/* 招式列表 */}
            <div className="card card-pad">
              <div className="card-head"><div className="card-title">{attacker.pokemon.name} · 全部招式</div>
                <span className="caption">{field.doubles ? '双打' : '单打'} · 16 档 roll</span></div>
              <div className="stack" style={{ gap: 6 }}>
                {results.map(r => (
                  <motion.button key={r.move.name} layout onClick={() => setFocusMove(r.move.name)}
                    style={{ display: 'flex', alignItems: 'center', gap: 9, width: '100%', textAlign: 'left',
                      border: focus.move.name === r.move.name ? '2.5px solid var(--danger)' : '1.8px solid var(--ink)',
                      borderRadius: 9, padding: '7px 10px', background: focus.move.name === r.move.name ? '#fff3f5' : '#fff' }}>
                    <TypeBadge type={r.move.type} small />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div className="row" style={{ gap: 5 }}>
                        <b style={{ fontSize: 12 }}>{r.move.name}</b>
                        {r.stab && <span style={{ fontSize: 9, fontWeight: 900, color: 'var(--mint-deep)' }}>本系</span>}
                        {r.ohkoChance > 0 && <span style={{ background: 'var(--danger)', color: '#fff', fontSize: 9, fontWeight: 900, padding: '1px 5px', borderRadius: 4 }}>OHKO {r.ohkoChance}%</span>}
                      </div>
                      <div className="bar" style={{ marginTop: 4 }}><div className={`bar-fill ${r.ohkoChance > 0 ? 'danger' : ''}`} style={{ width: `${Math.min(100, r.maxPct)}%` }} /></div>
                    </div>
                    <span className="tabular" style={{ fontWeight: 900, fontSize: 12, whiteSpace: 'nowrap' }}>{r.minPct}–{r.maxPct}%</span>
                  </motion.button>
                ))}
              </div>
            </div>
          </div>

          {/* 右侧：结论 */}
          <div className="stack">
            <TiltCard><div className="card card-pad dark" style={{ textAlign: 'center' }}>
              <div className="row" style={{ justifyContent: 'center', gap: 6 }}>
                <TypeBadge type={focus.move.type} small />
                <span style={{ fontFamily: 'var(--font-display)', fontWeight: 900, fontSize: 17 }}>{focus.move.name}</span>
                {field.lightScreen && <span className="caption">+ 光墙</span>}
              </div>
              <motion.div key={`${focus.minPct}-${field.lightScreen}`} initial={false} animate={{ scale: 1, opacity: 1 }}
                className="tabular" style={{ fontFamily: 'var(--font-display)', fontWeight: 900,
                  fontSize: 'clamp(30px, 6vw, 44px)', color: focus.ohkoChance >= 50 ? '#ff8fa3' : 'var(--mint)', margin: '12px 0' }}>
                {focus.minPct}–{focus.maxPct}%
              </motion.div>
              <div className="hp-bar">
                {Array.from({ length: 16 }).map((_, i) =>
                  <div key={i} className={`hp-cell ${i < Math.round(focus.maxPct / 100 * 16) ? (focus.ohkoChance >= 50 ? 'danger' : 'on') : ''}`} />)}
              </div>
              <div className="row" style={{ justifyContent: 'center', marginTop: 10, flexWrap: 'wrap', gap: 4 }}>
                <span className="caption">{focus.minDamage}–{focus.maxDamage} / {focus.defenderHp} HP</span>
                <span className="caption">属性 ×{focus.eff}</span>
                {focus.accuracy != null && <span className="caption">命中 {focus.accuracy}%</span>}
                {focus.flinch != null && <span className="caption">畏缩 {focus.flinch}%</span>}
              </div>
              {(focus.traits?.length || focus.negated?.length) ? <div className="row" style={{ justifyContent: 'center', marginTop: 8, flexWrap: 'wrap', gap: 4 }}>
                {focus.traits?.map((t, i) => <span key={i} className="caption" style={{ padding: '2px 7px', borderRadius: 999, background: 'rgba(92,232,188,.16)', color: 'var(--mint-deep)', fontWeight: 700 }}>{t}</span>)}
                {focus.negated?.map((t, i) => <span key={`n${i}`} className="caption" style={{ padding: '2px 7px', borderRadius: 999, background: 'rgba(255,143,163,.16)', color: '#ff8fa3', fontWeight: 700 }}>破格无视 {t}</span>)}
              </div> : null}
              <div style={{ marginTop: 14, display: 'inline-block', padding: '7px 18px', borderRadius: 999,
                background: focus.ohkoChance > 0 ? 'var(--danger)' : 'var(--mint)',
                color: focus.ohkoChance > 0 ? '#fff' : 'var(--ink)', fontWeight: 900, fontSize: 14 }}>
                {focus.ohkoChance === 100 ? '必定 OHKO' : focus.ohkoChance > 0 ? `${focus.ohkoChance}% 概率 OHKO` : `存活 · 至少剩 ${focus.remainingMin}%`}
              </div>
              <div className="muted" style={{ color: '#a99cc9', marginTop: 12 }}>16 档随机伤害（0.85–1.00）· {field.critical ? '要害' : '未要害'}</div>
              <div style={{ marginTop: 10 }}>
                <RippleButton xs mint onClick={doSave}><Save size={12} /> 保存快照对比</RippleButton>
              </div>
            </div></TiltCard>

            <div className="card card-pad">
              <div className="card-title" style={{ marginBottom: 10, fontSize: 14 }}>场地条件</div>
              <div className="stack" style={{ gap: 9 }}>
                <button className="switch" onClick={() => setF({ lightScreen: !field.lightScreen })}>
                  <span className={`switch-track ${field.lightScreen ? 'on' : ''}`}><span className="switch-thumb" /></span>
                  <Shield size={14} color="var(--mint-deep)" /> 光墙（特攻减伤 ×{field.doubles ? '2/3' : '1/2'}）
                </button>
                <button className="switch" onClick={() => setF({ reflect: !field.reflect })}>
                  <span className={`switch-track ${field.reflect ? 'on' : ''}`}><span className="switch-thumb" /></span>
                  <Shield size={14} /> 反射壁（物攻减伤）
                </button>
                <button className="switch" onClick={() => setF({ critical: !field.critical })}>
                  <span className={`switch-track ${field.critical ? 'on' : ''}`}><span className="switch-thumb" /></span>
                  击中要害（×1.5，无视屏障）
                </button>
                <button className="switch" onClick={() => setF({ doubles: !field.doubles })}>
                  <span className={`switch-track ${field.doubles ? 'on' : ''}`}><span className="switch-thumb" /></span>
                  双打模式
                </button>
                <button className="switch" onClick={() => setF({ spreadPenalty: !field.spreadPenalty })}>
                  <span className={`switch-track ${field.spreadPenalty ? 'on' : ''}`}><span className="switch-thumb" /></span>
                  分散招式惩罚（双打群攻 ×0.75）
                </button>
              </div>
              <div className="row" style={{ gap: 4, flexWrap: 'wrap', marginTop: 9 }}>
                <span className="caption">天气：{{ none: '无', sun: '日照', rain: '降雨', snow: '下雪', sand: '沙暴' }[field.weather]}</span>
                <span className="caption">地形：{{ none: '无', electric: '电气', grassy: '青草', psychic: '超能', misty: '薄雾' }[field.terrain]}</span>
                <span className="caption">情景：{SCENARIOS.find(s => s.key === activeScenarioKey(field, attacker.boosts, defender.boosts))?.label || '自定义'}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {sub === 'matrix' && (
        <div className="card card-pad">
          <div className="card-head"><div className="card-title">6v6 全对位伤害矩阵</div>
            <span className="muted">每格 = 我方最优招式的最低伤害% / OHKO 概率</span></div>
          <div className="row" style={{ gap: 5, marginBottom: 10 }}>
            <b style={{ fontSize: 11 }}>我方：</b>
            {myTeam.map((p, i) => <RippleButton key={i} xs onClick={() => {
              const next = [...myTeam]; next[i] = CHAMPIONS_ROSTER[(CHAMPIONS_ROSTER.findIndex(x => x.name === p.name) + 1) % CHAMPIONS_ROSTER.length]; setMyTeam(next);
            }}>{p.name} ↻</RippleButton>)}
          </div>
          <div className="row" style={{ gap: 5, marginBottom: 12 }}>
            <b style={{ fontSize: 11 }}>对手：</b>
            {oppTeam.map((p, i) => <RippleButton key={i} xs onClick={() => {
              const next = [...oppTeam]; next[i] = CHAMPIONS_ROSTER[(CHAMPIONS_ROSTER.findIndex(x => x.name === p.name) + 1) % CHAMPIONS_ROSTER.length]; setOppTeam(next);
            }}>{p.name} ↻</RippleButton>)}
          </div>
          <div className="matrix">
            <table>
              <thead><tr><th>我方 ↓ / 对手 →</th>{oppTeam.map((p, j) => <th key={j}>{p.name}</th>)}</tr></thead>
              <tbody>
                {matrix.map((row, i) => <tr key={i}>
                  <th style={{ textAlign: 'left' }}>{myTeam[i].name}</th>
                  {row.map((res: DamageResult | null, j) => <td key={j}
                    className={!res ? '' : res.ohkoChance >= 50 ? 'ohko' : res.minPct >= 70 ? 'twohko' : 'three'}>
                    {res ? <>{res.move.name}<br /><b className="tabular">{res.minPct}%</b>{res.ohkoChance > 0 && <span style={{ color: 'var(--danger)' }}> OHKO</span>}</> : '—'}
                  </td>)}
                </tr>)}
              </tbody>
            </table>
          </div>
          <div className="muted" style={{ marginTop: 10 }}>点击队伍标签可轮换宝可梦；矩阵基于双方 66 SP 默认模板实时重算。</div>
        </div>
      )}

      {sub === 'speed' && (
        <div className="card card-pad">
          <div className="card-head"><div className="card-title"><Gauge size={15} /> 速度线 · 32 SP 满速 / 胆小性格</div>
            <span className="caption">66 SP 制速度层被压缩，微小差异更关键</span></div>
          <div className="grid-3" style={{ gap: 6 }}>
            {tiers.slice(0, 30).map((t, i) => <div key={t.pokemon.id} className="row"
              style={{ justifyContent: 'space-between', border: '1.5px solid var(--ink)', borderRadius: 8, padding: '5px 8px', background: '#fff' }}>
              <span style={{ fontSize: 11, fontWeight: 800 }}><b className="tabular muted">#{i + 1}</b> {t.pokemon.name}</span>
              <b className="tabular" style={{ color: 'var(--mint-deep)' }}>{t.spe}</b>
            </div>)}
          </div>
        </div>
      )}

      {sub === 'coverage' && (
        <div className="coverage-wrap card card-pad">
          <div className="card-head"><div className="card-title"><Crosshair size={15} /> 打击面分析</div>
            <span className="muted">对真实 M-D 环境 Top 20 的招式覆盖</span></div>
          <div className="row" style={{ marginBottom: 10 }}>
            <span style={{ fontSize: 11, fontWeight: 800 }}>分析对象：</span>
            <select value={attacker.pokemon.name} onChange={e => setAttacker(mk(POKEMON_BY_NAME[e.target.value], attacker.nature))}
              style={{ border: '2px solid var(--ink)', borderRadius: 8, padding: '5px 8px', fontWeight: 800, fontSize: 12 }}>
              {CHAMPIONS_ROSTER.map(p => <option key={p.id} value={p.name}>{p.name}</option>)}
            </select>
          </div>
          <div className="muted" style={{ marginBottom: 8 }}>招式池：{attacker.pokemon.topMoves.slice(0, 6).join(' / ')}</div>
          <div className="grid-3" style={{ gap: 6 }}>
            {META_TOP20.map(m => {
              const p = POKEMON_BY_NAME[m.name]; if (!p) return null;
              const def: Combatant = { pokemon: p, nature: '认真', sp: { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 }, item: '无道具', ability: p.abilities[0] || '' };
              const best = computeMoves(attacker, def, field)[0];
              return <div key={m.name} className="row" style={{ justifyContent: 'space-between', border: '1.5px solid var(--ink)', borderRadius: 8, padding: '5px 8px',
                background: best.eff >= 2 ? '#e8faf5' : best.eff < 1 ? '#fde2e8' : '#fff' }}>
                <span style={{ fontSize: 11, fontWeight: 800 }}>{m.name}</span>
                <span className="tabular" style={{ fontSize: 11, fontWeight: 900, color: best.eff >= 2 ? 'var(--mint-deep)' : best.eff < 1 ? 'var(--danger)' : undefined }}>
                  ×{best.eff}
                </span>
              </div>;
            })}
          </div>
        </div>
      )}
    </div>
  );
}
