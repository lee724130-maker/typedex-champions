import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Save, Download, Upload, ShieldCheck, AlertTriangle, ClipboardPaste } from 'lucide-react';
import { POKEMON_BY_NAME, CHAMPIONS_ROSTER, getPokemon } from '../data';
import { META_TOP20 } from '../data/meta';
import { teamThreats } from '../engine/analysis';
import { effectiveness } from '../engine/types';
import { TeamSlot, checkLegality, parsePokePaste, toPokePaste } from '../engine/team';
import { SP_PRESETS, SP_MAX, SP_TOTAL, STAT_KEYS, STAT_LABEL, spTotal } from '../engine/sp';
import { PokeAvatar, RippleButton, TypeBadge, TiltCard } from './ui';

const KEY = 'typedex_v2_team';
function mk(name = '轰擂金刚猩'): TeamSlot {
  const p = POKEMON_BY_NAME[name] || CHAMPIONS_ROSTER[0];
  return { name: p.name, nature: '内敛', item: '无道具', ability: p.abilities[0] || '',
    sp: { ...SP_PRESETS['极速特攻'] }, moves: p.topMoves.slice(0, 4).map(n => {
      const m = p.learnset.find(x => x.includes(n)); return m || p.topMoves[0];
    }) };
}
const DEFAULT: TeamSlot[] = ['轰擂金刚猩', '炽焰咆哮虎', '席多蓝恩', '烈箭鹰', '赛富豪', '风妖精'].map(mk);

export function TeamPanel() {
  const [team, setTeam] = useState<TeamSlot[]>(() => {
    try { const r = localStorage.getItem(KEY); if (r) return JSON.parse(r); } catch {}
    return DEFAULT;
  });
  const [sel, setSel] = useState(0);
  const [pasteOpen, setPasteOpen] = useState(false);
  const [paste, setPaste] = useState('');
  const [toast, setToast] = useState('');
  useEffect(() => { localStorage.setItem(KEY, JSON.stringify(team)); }, [team]);

  const flash = (s: string) => { setToast(s); setTimeout(() => setToast(''), 2200); };
  const slot = team[sel];
  const p = POKEMON_BY_NAME[slot.name] || CHAMPIONS_ROSTER[0];
  const issues = checkLegality(team);
  const used = spTotal(slot.sp);
  const allies = team.map(s => POKEMON_BY_NAME[s.name]).filter(Boolean);
  const weaknesses = teamThreats(allies).slice(0, 8);
  // M-D 使用率 Top10 对我方 6 只的属性打击面
  const metaThreats = META_TOP20.slice(0, 10).map(r => {
    const p = getPokemon(r.name);
    if (!p) return null;
    const hit = allies.filter(a => Math.max(...p.types.map(t => effectiveness(t, a.types))) >= 2).length;
    return { name: r.name, usage: r.usage, hit, types: p.types };
  }).filter(Boolean).sort((a, b) => b!.hit - a!.hit || b!.usage - a!.usage) as { name: string; usage: number; hit: number; types: string[] }[];
  const update = (patch: Partial<TeamSlot>) => setTeam(t => t.map((s, i) => i === sel ? { ...s, ...patch } : s));

  const doImport = () => {
    const parsed = parsePokePaste(paste);
    if (parsed.length) { setTeam(parsed); setSel(0); setPasteOpen(false); flash(`已导入 ${parsed.length} 只`); }
    else flash('未识别到有效队伍，请检查格式');
  };
  const doExport = () => {
    const text = toPokePaste(team);
    navigator.clipboard?.writeText(text).then(() => flash('Showdown 队伍已复制到剪贴板')).catch(() => {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
      a.download = 'typedex_team.txt'; a.click(); flash('已导出队伍文件');
    });
    setPaste(text); setPasteOpen(true);
  };

  return (
    <div className="stack">
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <div>
          <span className="pill"><span className="dot" /> 03 / 队伍工坊 · 66 SP</span>
          <h1 className="outline-title mint" style={{ fontSize: 'clamp(24px, 4.5vw, 36px)', margin: '9px 0 4px' }}>
            66 点，取舍才是技术
          </h1>
          <div className="muted">总 SP ≤ 66 · 单项 ≤ 32 · 合法性与招式学习集校验 · Showdown 互通</div>
        </div>
        <div className="row" style={{ gap: 4 }}>
          <RippleButton sm onClick={() => setPasteOpen(s => !s)}><ClipboardPaste size={13} /> 导入/导出</RippleButton>
          <RippleButton sm onClick={doExport}><Download size={13} /> 复制队伍</RippleButton>
        </div>
      </div>

      {/* 合法性条 */}
      <div className="card card-pad" style={{ background: issues.length ? '#fff3f5' : '#e8faf5' }}>
        <div className="row">
          {issues.length ? <AlertTriangle size={16} color="var(--danger)" /> : <ShieldCheck size={16} color="var(--mint-deep)" />}
          <b style={{ fontSize: 12 }}>{issues.length ? `${issues.length} 项需要检查` : '队伍合法 · 全部通过校验'}</b>
          <span className="spacer" />
          <span className="muted">名单 / 学习集 / SP 预算 / 禁止重复持有物 / 每场一次 Mega</span>
        </div>
        {issues.length > 0 && <div className="stack" style={{ gap: 4, marginTop: 8 }}>
          {issues.slice(0, 6).map((x, i) => <div key={i} style={{ fontSize: 11, color: x.level === 'error' ? 'var(--danger)' : '#92400e' }}>
            #{x.slot + 1} · {x.message}
          </div>)}
        </div>}
      </div>

      {/* 队伍盲点分析 */}
      <div className="card card-pad">
        <div className="card-head">
          <div className="card-title">队伍盲点分析 · 对照 Reg M-D 主流</div>
          <span className="caption">基于 18 属性相克 + Pikalytics 使用率</span>
        </div>
        <div className="grid-2" style={{ gap: 14 }}>
          <div>
            <div style={{ fontSize: 10, fontWeight: 900, color: 'var(--mint-deep)', marginBottom: 6 }}>全队最怕的属性（4× / 2× 计数）</div>
            <div className="row" style={{ gap: 5, flexWrap: 'wrap' }}>
              {weaknesses.map(w => <span key={w.type} title={`4× ${w.x4} 只 · 2× ${w.x2} 只`}
                style={{ display: 'inline-flex', alignItems: 'center', gap: 4, border: '1.8px solid var(--ink)', borderRadius: 7,
                  padding: '3px 7px', background: w.x4 > 0 ? '#fde2e8' : '#fffdf6', fontSize: 11 }}>
                <TypeBadge type={w.type} small />
                <b className="tabular">{w.x4 > 0 ? `${w.x4}×4` : ''}{w.x2 > 0 ? `${w.x2}×2` : ''}</b>
              </span>)}
            </div>
          </div>
          <div>
            <div style={{ fontSize: 10, fontWeight: 900, color: 'var(--danger)', marginBottom: 6 }}>M-D Top10 主流 · 属性至少克制我方几只</div>
            <div className="grid-2" style={{ gap: 4 }}>
              {metaThreats.map(m => <div key={m.name} className="row" style={{ justifyContent: 'space-between', padding: '3px 6px',
                border: '1.5px solid var(--ink-2)', borderRadius: 6, fontSize: 10, background: m.hit >= 4 ? '#fde2e8' : '#fff' }}>
                <span style={{ fontWeight: 800 }}>{m.name} <span className="muted">({m.usage}%)</span></span>
                <b className="tabular" style={{ color: m.hit >= 4 ? 'var(--danger)' : 'var(--ink)' }}>打穿 {m.hit}/6</b>
              </div>)}
            </div>
          </div>
        </div>
      </div>

      <div className="grid-2" style={{ gridTemplateColumns: 'minmax(0, .85fr) minmax(0, 1.3fr)' }}>
        {/* 队伍 6 只 */}
        <div className="card card-pad">
          <div className="card-head"><div className="card-title">我方 6 只</div><span className="caption">自动保存 ✓</span></div>
          <div className="stack" style={{ gap: 7 }}>
            {team.map((s, i) => {
              const pk = POKEMON_BY_NAME[s.name]; if (!pk) return null;
              return <motion.button key={i} layout onClick={() => setSel(i)}
                style={{ display: 'flex', alignItems: 'center', gap: 8, textAlign: 'left', borderRadius: 9,
                  border: sel === i ? '2.5px solid var(--mint-deep)' : '1.8px solid var(--ink)',
                  background: sel === i ? '#e8faf5' : '#fff', padding: '7px 9px' }}>
                <PokeAvatar pokemon={pk} size={30} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <b style={{ fontSize: 12 }}>{pk.name}</b>
                  <div className="muted" style={{ fontSize: 10 }}>{s.nature} · {s.item} · SP {spTotal(s.sp)}/66</div>
                </div>
                <div className="row" style={{ gap: 2 }}>{pk.types.map(t => <TypeBadge key={t} type={t} small />)}</div>
              </motion.button>;
            })}
          </div>
          {toast && <motion.div initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }}
            style={{ marginTop: 10, background: 'var(--ink)', color: 'var(--mint)', padding: '7px 10px', borderRadius: 8, fontSize: 11, fontWeight: 800, textAlign: 'center' }}>{toast}</motion.div>}
        </div>

        {/* 编辑卡 */}
        <TiltCard><div className="card card-pad">
          <div className="card-head">
            <div className="row" style={{ gap: 8 }}>
              <PokeAvatar pokemon={p} size={36} />
              <div><div className="card-title">{p.name}</div><div className="muted">#{sel + 1} / 6 · {p.en}</div></div>
            </div>
            <RippleButton xs onClick={() => setTeam(t => t.map((s, i) => i === sel ? mk() : s))}>重置</RippleButton>
          </div>

          <div className="grid-2" style={{ gap: 8 }}>
            <div className="field"><label>宝可梦</label>
              <select value={slot.name} onChange={e => {
                const np = POKEMON_BY_NAME[e.target.value];
                setTeam(t => t.map((s, i) => i === sel ? { ...mk(np.name), nature: s.nature, sp: s.sp } : s));
              }}>{CHAMPIONS_ROSTER.map(x => <option key={x.id} value={x.name}>{x.name}</option>)}</select>
            </div>
            <div className="field"><label>性格</label>
              <select value={slot.nature} onChange={e => update({ nature: e.target.value })}>
                {Object.keys({ 固执: 1, 开朗: 1, 胆小: 1, 内敛: 1, 保守: 1, 温和: 1, 大胆: 1, 沉着: 1, 慎重: 1, 淘气: 1, 认真: 1 }).map(n => <option key={n}>{n}</option>)}
              </select></div>
            <div className="field"><label>特性</label>
              <select value={slot.ability} onChange={e => update({ ability: e.target.value })}>
                {(p.abilities.length ? p.abilities : ['—']).map(a => <option key={a}>{a}</option>)}
              </select></div>
            <div className="field"><label>携带道具</label>
              <select value={slot.item} onChange={e => update({ item: e.target.value })}>
                {Array.from(new Set([
                  '无道具', '生命宝珠', '气势披带', '聚焦镜', '吃剩的东西',
                  '专爱眼镜', '专爱头巾', '突击背心', '弱点保险', '剧毒宝珠', '火焰宝珠', '活力宝珠', '镜像香草',
                ])).map(x => <option key={x}>{x}</option>)}
              </select></div>
          </div>

          <div className="divider" />
          <div className="row" style={{ justifyContent: 'space-between', marginBottom: 8 }}>
            <div className="card-title" style={{ fontSize: 13 }}>66 SP 能力点分配</div>
            <div className="row" style={{ gap: 4 }}>
              <span className={`caption ${used > SP_TOTAL ? '' : ''}`} style={{ background: used > SP_TOTAL ? '#fde2e8' : '#e8faf5' }}>
                {used} / {SP_TOTAL}
              </span>
              <select value="" onChange={e => { if (e.target.value) update({ sp: { ...SP_PRESETS[e.target.value] } }); }}
                style={{ border: '2px solid var(--ink)', borderRadius: 7, fontSize: 10, fontWeight: 800, padding: '3px 5px' }}>
                <option value="">模板 ▾</option>{Object.keys(SP_PRESETS).map(k => <option key={k}>{k}</option>)}
              </select>
            </div>
          </div>
          <div className="grid-3" style={{ gap: 7 }}>
            {STAT_KEYS.map(k => <div key={k} className="field">
              <label>{STAT_LABEL[k]} · 基础 {p.base[k]}</label>
              <div className="row" style={{ gap: 3 }}>
                <RippleButton xs onClick={() => update({ sp: { ...slot.sp, [k]: Math.max(0, slot.sp[k] - 2) } })}>−</RippleButton>
                <span className="tabular" style={{ fontWeight: 900, fontSize: 13, minWidth: 20, textAlign: 'center' }}>{slot.sp[k]}</span>
                <RippleButton xs onClick={() => update({ sp: { ...slot.sp, [k]: Math.min(SP_MAX, slot.sp[k] + 2) } })}>+</RippleButton>
              </div>
            </div>)}
          </div>
          <div className="muted" style={{ marginTop: 6 }}>单项上限 32 · 当前已用 {used} / 66</div>

          <div className="divider" />
          <div className="card-title" style={{ fontSize: 13, marginBottom: 7 }}>携带招式 · 4（仅 Champions 可用招式）</div>
          <div className="grid-2" style={{ gap: 7 }}>
            {slot.moves.map((mv, i) => <div className="field" key={i}>
              <label>招式 {i + 1}</label>
              <select value={mv} onChange={e => {
                const next = [...slot.moves]; next[i] = e.target.value; update({ moves: next });
              }}>{Array.from(new Set([...p.learnset, ...slot.moves])).map(m => <option key={m} value={m}>{m}</option>)}</select>
            </div>)}
          </div>
        </div></TiltCard>
      </div>

      {pasteOpen && (
        <motion.div className="card card-pad" initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }}>
          <div className="card-head"><div className="card-title"><Upload size={15} /> Showdown / PokePaste 队伍</div>
            <button className="btn sm" onClick={() => setPasteOpen(false)}>收起</button></div>
          <textarea rows={8} value={paste} onChange={e => setPaste(e.target.value)}
            placeholder="粘贴 Showdown 队伍文本，每行一只…" style={{ fontFamily: 'var(--font-num)', fontSize: 11 }} />
          <div className="row" style={{ marginTop: 9, justifyContent: 'space-between' }}>
            <span className="muted">按官方精确换算导入：前 4 EV = 1 SP，此后每 8 EV = 1 SP（252 EV = 32 SP）。</span>
            <div className="row" style={{ gap: 4 }}>
              <RippleButton sm onClick={() => navigator.clipboard?.writeText(paste).then(() => flash('已复制'))}><Save size={12} /> 复制</RippleButton>
              <RippleButton sm mint onClick={doImport}><Upload size={12} /> 导入队伍</RippleButton>
            </div>
          </div>
        </motion.div>
      )}
    </div>
  );
}
