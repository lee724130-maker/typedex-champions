import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Save, Download, Upload, ShieldCheck, AlertTriangle, ClipboardPaste, Plus, Copy, Trash2, Pencil, FolderOpen, Image as ImageIcon, X } from 'lucide-react';
import { POKEMON_BY_NAME, CHAMPIONS_ROSTER, getPokemon, NATURE_EN } from '../data';
import { META_TOP20 } from '../data/meta';
import { teamThreats } from '../engine/analysis';
import { effectiveness } from '../engine/types';
import { enemyPresets, analyzeTeamMatchup } from '../engine/matchup';
import { DEFAULT_FIELD } from '../engine/damage';
import { TeamSlot, checkLegality, parsePokePaste, toPokePaste } from '../engine/team';
import {
  TeamBook, TEAMBOOK_MAX, loadTeamBook, saveTeamBook, activeEntry,
  addTeam, duplicateTeam, renameTeam, deleteTeam, selectTeam, updateTeamSlots,
} from '../engine/teambook';
import { SP_PRESETS, SP_MAX, SP_TOTAL, STAT_KEYS, STAT_LABEL, spTotal } from '../engine/sp';
import { buildShareCardSvg, downloadShareCard } from '../engine/sharecard';
import { PokeAvatar, RippleButton, TypeBadge, TiltCard } from './ui';

function mk(name = '轰擂金刚猩'): TeamSlot {
  const p = POKEMON_BY_NAME[name] || CHAMPIONS_ROSTER[0];
  return { name: p.name, nature: '内敛', item: '无道具', ability: p.abilities[0] || '',
    sp: { ...SP_PRESETS['极速特攻'] }, moves: p.topMoves.slice(0, 4).map(n => {
      const m = p.learnset.find(x => x.includes(n)); return m || p.topMoves[0];
    }) };
}
const DEFAULT: TeamSlot[] = ['轰擂金刚猩', '炽焰咆哮虎', '席多蓝恩', '烈箭鹰', '赛富豪', '风妖精'].map(mk);

export function TeamPanel({ incoming }: { incoming?: { team: TeamSlot[]; seq: number } | null }) {
  const [book, setBook] = useState<TeamBook>(() => loadTeamBook(localStorage, DEFAULT));
  const entry = activeEntry(book);
  const team = entry.slots;
  const setSlots = (fn: (s: TeamSlot[]) => TeamSlot[]) =>
    setBook(b => updateTeamSlots(b, b.active, fn(activeEntry(b).slots)));
  const [sel, setSel] = useState(0);
  const [pasteOpen, setPasteOpen] = useState(false);
  const [paste, setPaste] = useState('');
  const [toast, setToast] = useState('');
  const [renaming, setRenaming] = useState(false);
  const [draftName, setDraftName] = useState('');
  const [enemyId, setEnemyId] = useState('meta-top6');
  const [focusEnemy, setFocusEnemy] = useState(0);
  const [shareOpen, setShareOpen] = useState(false);
  useEffect(() => { saveTeamBook(localStorage, book); }, [book]);

  const flash = (s: string) => { setToast(s); setTimeout(() => setToast(''), 2200); };
  useEffect(() => {
    if (incoming && incoming.team.length) {
      setBook(b => addTeam(b, `排行榜导入 ${b.teams.length + 1}`, incoming.team));
      setSel(0);
      flash('已从热门配队排行榜新建队伍（SP 为环境主流参考）');
    }
  }, [incoming?.seq]);
  const slot = team[sel];
  const p = POKEMON_BY_NAME[slot.name] || CHAMPIONS_ROSTER[0];
  const issues = checkLegality(team);
  // 槽位级冲突映射：用于把重复持有物 / Mega 次数 / 牵绊变身高亮到具体卡片
  const slotErrors = new Map<number, string[]>();
  const slotWarns = new Map<number, string[]>();
  issues.forEach(x => {
    const target = x.level === 'error' ? slotErrors : slotWarns;
    x.slots.forEach(s => { const arr = target.get(s) || []; arr.push(x.message); target.set(s, arr); });
  });
  const dupItems = new Set(issues.filter(x => /重复持有物/.test(x.message))
    .flatMap(x => x.message.match(/「([^」]+)」/)?.[1] ? [x.message.match(/「([^」]+)」/)![1]] : []));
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
  const presets = enemyPresets();
  const enemyPreset = presets.find(x => x.id === enemyId) || presets[0];
  const report = analyzeTeamMatchup(team, enemyPreset.team, DEFAULT_FIELD);
  const focusSwitch = report.switchIn(Math.min(focusEnemy, enemyPreset.team.length - 1));
  const verdictColor = (v: string) => v === '优势' ? '#e8faf5' : v === '劣势' ? '#fde2e8' : '#fffdf6';
  const verdictFg = (v: string) => v === '优势' ? 'var(--mint-deep)' : v === '劣势' ? 'var(--danger)' : 'var(--ink)';
  const update = (patch: Partial<TeamSlot>) => setSlots(t => t.map((s, i) => i === sel ? { ...s, ...patch } : s));

  const doImport = (asNew = false) => {
    const parsed = parsePokePaste(paste);
    if (parsed.length) {
      if (asNew) setBook(b => addTeam(b, `导入队伍 ${b.teams.length + 1}`, parsed));
      else setSlots(() => parsed);
      setSel(0); setPasteOpen(false);
      flash(`已${asNew ? '另存为' : '导入'} ${parsed.length} 只（Showdown 双向无损）`);
    } else flash('未识别到有效队伍，请检查格式');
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
          <div className="muted">总 SP ≤ 66 · 单项 ≤ 32 · 合法性与招式学习集校验 · Showdown 双向无损 · 多套队伍库</div>
        </div>
        <div className="row" style={{ gap: 4 }}>
          <RippleButton sm onClick={() => setPasteOpen(s => !s)}><ClipboardPaste size={13} /> 导入/导出</RippleButton>
          <RippleButton sm onClick={doExport}><Download size={13} /> 复制队伍</RippleButton>
          <RippleButton sm mint onClick={() => setShareOpen(true)}><ImageIcon size={13} /> 分享卡片</RippleButton>
        </div>
      </div>

      {/* 多套队伍管理 */}
      <div className="card card-pad" style={{ padding: '10px 14px' }}>
        <div className="row" style={{ gap: 6 }}>
          <FolderOpen size={15} />
          <b style={{ fontSize: 12 }}>队伍库</b>
          <span className="caption">{book.teams.length} / {TEAMBOOK_MAX} 套</span>
          <select value={book.active} onChange={e => { setBook(b => selectTeam(b, e.target.value)); setSel(0); }}
            aria-label="切换队伍"
            style={{ flex: 1, minWidth: 130, maxWidth: 260, border: '2px solid var(--ink)', borderRadius: 8,
              fontSize: 11, fontWeight: 800, padding: '5px 7px', background: '#fff' }}>
            {book.teams.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
          <RippleButton xs onClick={() => { setBook(b => addTeam(b, `我的队伍 ${b.teams.length + 1}`, DEFAULT)); setSel(0); flash('已新建队伍'); }}>
            <Plus size={12} /> 新建
          </RippleButton>
          <RippleButton xs onClick={() => { setBook(b => duplicateTeam(b, b.active)); setSel(0); flash('已复制当前队伍'); }}>
            <Copy size={12} /> 复制
          </RippleButton>
          <RippleButton xs onClick={() => { setDraftName(entry.name); setRenaming(true); }}>
            <Pencil size={12} /> 重命名
          </RippleButton>
          <RippleButton xs onClick={() => { setBook(b => deleteTeam(b, b.active)); setSel(0); flash('已删除队伍'); }}
            disabled={book.teams.length <= 1}>
            <Trash2 size={12} /> 删除
          </RippleButton>
        </div>
        {renaming && <div className="row" style={{ gap: 6, marginTop: 8 }}>
          <input value={draftName} onChange={e => setDraftName(e.target.value)} autoFocus
            onKeyDown={e => { if (e.key === 'Enter') { setBook(b => renameTeam(b, b.active, draftName)); setRenaming(false); flash('已重命名'); } }}
            placeholder="输入队伍名称" aria-label="队伍名称"
            style={{ flex: 1, maxWidth: 260, border: '2px solid var(--ink)', borderRadius: 8, padding: '5px 8px', fontSize: 11, fontWeight: 700 }} />
          <RippleButton xs mint onClick={() => { setBook(b => renameTeam(b, b.active, draftName)); setRenaming(false); flash('已重命名'); }}>保存</RippleButton>
          <RippleButton xs onClick={() => setRenaming(false)}>取消</RippleButton>
        </div>}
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
          {issues.slice(0, 6).map((x, i) => <button key={i} onClick={() => setSel(x.slot)}
            style={{ fontSize: 11, color: x.level === 'error' ? 'var(--danger)' : '#92400e', textAlign: 'left',
              background: 'transparent', border: 0, padding: 0, cursor: 'pointer', textDecoration: 'underline dotted' }}>
            #{x.slots.map(s => s + 1).join('/#')} · {x.message}
          </button>)}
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

      {/* 对位推演：最优首发 / 6v6 胜负矩阵 / 推荐换人 */}
      <div className="card card-pad">
        <div className="card-head">
          <div className="card-title">对位推演 · 最优首发与推荐换人</div>
          <div className="row" style={{ gap: 6 }}>
            <select value={enemyId} onChange={e => { setEnemyId(e.target.value); setFocusEnemy(0); }}
              style={{ border: '2px solid var(--ink)', borderRadius: 7, fontSize: 10, fontWeight: 800, padding: '4px 6px', maxWidth: 230 }}>
              {presets.map(p => <option key={p.id} value={p.id}>{p.label}</option>)}
            </select>
          </div>
        </div>
        <div className="row muted" style={{ gap: 6, marginBottom: 10 }}>
          复用单一 DamageEngine（16 档 roll）· 威胁值 = 最优一击最大伤害% + OHKO×0.4 · 速度先手 ±6 · ≥15 优势 / ≤−15 劣势
        </div>

        <div className="grid-2 team-matchup-grid" style={{ gap: 14 }}>
          {/* 6×6 矩阵 */}
          <div>
            <div style={{ fontSize: 10, fontWeight: 900, color: 'var(--mint-deep)', marginBottom: 6 }}>
              我方（行）× 假想敌（列）· 点击列头切换推荐换人目标
            </div>
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'separate', borderSpacing: 3, fontSize: 10 }}>
                <thead><tr>
                  <th style={{ textAlign: 'left' }}>我方 \ 敌方</th>
                  {enemyPreset.team.map((e, j) => <th key={j}
                    onClick={() => setFocusEnemy(j)} style={{ cursor: 'pointer', textDecoration: focusEnemy === j ? 'underline' : 'none',
                      color: focusEnemy === j ? 'var(--mint-deep)' : 'var(--ink)', whiteSpace: 'nowrap' }}>
                    {e.name}
                  </th>)}
                </tr></thead>
                <tbody>
                  {team.map((a, i) => <tr key={i}>
                    <td style={{ fontWeight: 800, whiteSpace: 'nowrap' }}>{a.name}</td>
                    {enemyPreset.team.map((_, j) => {
                      const c = report.matrix[i]?.[j];
                      return <td key={j} title={c ? `${c.allyBest?.move.name || '—'} ${c.allyBest?.minPct}-${c.allyBest?.maxPct}% / 被 ${c.enemyBest?.move.name || '—'} ${c.enemyBest?.minPct}-${c.enemyBest?.maxPct}%` : ''}
                        style={{ textAlign: 'center', padding: '4px 2px', borderRadius: 6,
                          background: c ? verdictColor(c.verdict) : '#fff', border: '1.5px solid var(--ink-2)',
                          fontWeight: 900, color: c ? verdictFg(c.verdict) : 'var(--ink)' }}>
                        {c ? c.verdict : '—'}
                      </td>;
                    })}
                  </tr>)}
                </tbody>
              </table>
            </div>
          </div>

          {/* 建议区 */}
          <div className="stack" style={{ gap: 8 }}>
            {report.bestLead && <div style={{ background: '#e8faf5', border: '2px solid var(--ink)', borderRadius: 9, padding: '8px 10px' }}>
              <div style={{ fontSize: 10, fontWeight: 900, color: 'var(--mint-deep)' }}>最优首发建议</div>
              <div style={{ fontSize: 14, fontWeight: 900, marginTop: 2 }}>
                {report.bestLead.name} <span className="muted" style={{ fontSize: 11 }}>均分 {report.bestLead.score > 0 ? '+' : ''}{report.bestLead.score}</span>
              </div>
              <div className="muted" style={{ fontSize: 10 }}>
                对假想敌 {report.leadScores[0]?.wins} 优势 / {report.leadScores[0]?.losses} 劣势
              </div>
            </div>}
            {focusSwitch && <div style={{ background: '#fffdf6', border: '2px solid var(--ink)', borderRadius: 9, padding: '8px 10px' }}>
              <div style={{ fontSize: 10, fontWeight: 900 }}>针对 <b>{enemyPreset.team[focusEnemy]?.name}</b> 的推荐换人</div>
              <div style={{ fontSize: 14, fontWeight: 900, marginTop: 2 }}>
                {focusSwitch.name} <span className="muted" style={{ fontSize: 11 }}>对位分 {focusSwitch.score > 0 ? '+' : ''}{focusSwitch.score}</span>
              </div>
              <div className="muted" style={{ fontSize: 10 }}>
                {focusSwitch.eval.allyBest?.move.name} {focusSwitch.eval.allyBest?.minPct}-{focusSwitch.eval.allyBest?.maxPct}% ·
                受 {focusSwitch.eval.enemyBest?.move.name} {focusSwitch.eval.enemyBest?.minPct}-{focusSwitch.eval.enemyBest?.maxPct}%
              </div>
            </div>}
            <div style={{ border: '1.5px solid var(--ink-2)', borderRadius: 9, padding: '7px 10px' }}>
              <div style={{ fontSize: 10, fontWeight: 900, color: 'var(--danger)', marginBottom: 4 }}>我方最危险对位</div>
              {report.danger.slice(0, 4).map((d, i) => <div key={i} className="row" style={{ justifyContent: 'space-between', fontSize: 10, padding: '2px 0' }}>
                <span>{d.ally} <span className="muted">vs</span> {d.enemy}</span>
                <b className="tabular" style={{ color: 'var(--danger)' }}>{d.score}</b>
              </div>)}
            </div>
          </div>
        </div>
      </div>

      <div className="grid-2 team-main-grid">
        {/* 队伍 6 只 */}
        <div className="card card-pad">
          <div className="card-head"><div className="card-title">我方 6 只</div><span className="caption">自动保存 ✓</span></div>
          <div className="stack" style={{ gap: 7 }}>
            {team.map((s, i) => {
              const pk = POKEMON_BY_NAME[s.name]; if (!pk) return null;
              const es = slotErrors.get(i), ws = slotWarns.get(i);
              const border = es ? '2.5px solid var(--danger)' : sel === i ? '2.5px solid var(--mint-deep)' : '1.8px solid var(--ink)';
              const bg = es ? '#fff3f5' : sel === i ? '#e8faf5' : '#fff';
              return <motion.button key={i} layout onClick={() => setSel(i)} title={[...(es || []), ...(ws || [])].join('；')}
                style={{ display: 'flex', alignItems: 'center', gap: 8, textAlign: 'left', borderRadius: 9,
                  border, background: bg, padding: '7px 9px' }}>
                <PokeAvatar pokemon={pk} size={30} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <b style={{ fontSize: 12 }}>{pk.name} {es && <span style={{ color: 'var(--danger)', fontSize: 11 }}>⚠</span>}</b>
                  <div className="muted" style={{ fontSize: 10 }}>
                    {s.nature} · <span style={dupItems.has(s.item) ? { color: 'var(--danger)', fontWeight: 900 } : undefined}>{s.item}</span> · SP {spTotal(s.sp)}/66
                  </div>
                  {es && <div style={{ fontSize: 9, color: 'var(--danger)', fontWeight: 800, marginTop: 2 }}>{es[0]}</div>}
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
            <RippleButton xs onClick={() => setSlots(t => t.map((s, i) => i === sel ? mk() : s))}>重置</RippleButton>
          </div>

          <div className="grid-2" style={{ gap: 8 }}>
            <div className="field"><label>宝可梦</label>
              <select value={slot.name} onChange={e => {
                const np = POKEMON_BY_NAME[e.target.value];
                setSlots(t => t.map((s, i) => i === sel ? { ...mk(np.name), nature: s.nature, sp: s.sp } : s));
              }}>{CHAMPIONS_ROSTER.map(x => <option key={x.id} value={x.name}>{x.name}</option>)}</select>
            </div>
            <div className="field"><label>性格</label>
              <select value={slot.nature} onChange={e => update({ nature: e.target.value })}>
                {Object.keys(NATURE_EN).map(n => <option key={n}>{n}</option>)}
              </select></div>
            <div className="field"><label>特性</label>
              <select value={slot.ability} onChange={e => update({ ability: e.target.value })}>
                {(p.abilities.length ? p.abilities : ['—']).map(a => <option key={a}>{a}</option>)}
              </select></div>
            <div className="field"><label style={dupItems.has(slot.item) ? { color: 'var(--danger)' } : undefined}>
              携带道具 {dupItems.has(slot.item) && '⚠ 重复'}
            </label>
              <select value={slot.item} onChange={e => update({ item: e.target.value })}
                style={dupItems.has(slot.item) ? { borderColor: 'var(--danger)', background: '#fff3f5' } : undefined}>
                {Array.from(new Set([
                  '无道具', '生命宝珠', '气势披带', '聚焦镜', '吃剩的东西',
                  '专爱眼镜', '专爱头巾', '突击背心', '弱点保险', '剧毒宝珠', '火焰宝珠', '活力宝珠', '镜像香草',
                ])).map(x => <option key={x}>{x}</option>)}
              </select></div>
          </div>
          {(slotErrors.get(sel)?.length || slotWarns.get(sel)?.length) ? <div style={{ marginTop: 8, fontSize: 10,
            color: 'var(--danger)', background: '#fff3f5', border: '1.5px solid var(--danger)', borderRadius: 7, padding: '5px 8px' }}>
            {[...(slotErrors.get(sel) || []), ...(slotWarns.get(sel) || [])].map((m, k) => <div key={k}>⚠ {m}</div>)}
          </div> : null}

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
          <div className="grid-3 sp-grid" style={{ gap: 7 }}>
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
            <span className="muted">标准 Showdown 英文格式双向无损 · Lv50 · EV 换算：前 4 EV = 1 SP，此后每 8 EV = 1 SP（252 EV = 32 SP）。</span>
            <div className="row" style={{ gap: 4 }}>
              <RippleButton sm onClick={() => navigator.clipboard?.writeText(paste).then(() => flash('已复制'))}><Save size={12} /> 复制</RippleButton>
              <RippleButton sm onClick={() => doImport(true)}><Upload size={12} /> 另存为新队伍</RippleButton>
              <RippleButton sm mint onClick={() => doImport(false)}><Upload size={12} /> 覆盖当前</RippleButton>
            </div>
          </div>
        </motion.div>
      )}

      {shareOpen && (() => {
        const svg = buildShareCardSvg(entry.name, team);
        const fname = `typedex_${(entry.name || 'team').replace(/[\\/:*?"<>|]/g, '_')}`;
        return <div className="modal-backdrop" onClick={() => setShareOpen(false)}>
          <motion.div className="card card-pad modal-card" initial={{ opacity: 0, scale: .96 }} animate={{ opacity: 1, scale: 1 }}
            onClick={e => e.stopPropagation()} style={{ maxWidth: 480, maxHeight: '90vh', overflow: 'auto' }}>
            <div className="card-head">
              <div className="card-title"><ImageIcon size={15} /> 队伍分享卡片</div>
              <button className="btn xs" onClick={() => setShareOpen(false)} aria-label="关闭分享卡片"><X size={14} /></button>
            </div>
            <div className="share-preview" dangerouslySetInnerHTML={{ __html: svg }} />
            <div className="row" style={{ marginTop: 10, justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
              <span className="muted" style={{ fontSize: 10 }}>含 6 只精灵属性 / 道具 / 特性 / 性格 / 66 SP / 4 招 · 纯前端离线生成</span>
              <div className="row" style={{ gap: 4 }}>
                <RippleButton sm onClick={() => downloadShareCard(svg, fname, 'svg').then(() => flash('已下载 SVG 矢量卡'))}><Download size={12} /> SVG</RippleButton>
                <RippleButton sm mint onClick={() => downloadShareCard(svg, fname, 'png').then(() => flash('已下载 PNG 图片')).catch(() => flash('PNG 生成失败，请改用 SVG'))}><Download size={12} /> 下载 PNG</RippleButton>
              </div>
            </div>
          </motion.div>
        </div>;
      })()}
    </div>
  );
}
