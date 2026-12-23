import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { X, GripHorizontal, ShieldAlert, Search } from 'lucide-react';
import { CHAMPIONS_ROSTER, POKEMON_BY_NAME } from '../data';
import { weaknessProfile } from '../engine/types';
import { speedTiers } from '../engine/analysis';
import { DEFAULT_FIELD } from '../engine/damage';
import { TypeBadge } from './ui';

export interface HudData { name: string; mode: 'weak' | 'speed' | 'info' }

const MODES: { key: HudData['mode']; label: string }[] = [
  { key: 'weak', label: '弱点' },
  { key: 'speed', label: '速度线' },
  { key: 'info', label: '实战信息' },
];
const ROSTER_SORTED = [...CHAMPIONS_ROSTER].sort((a, b) => a.name.localeCompare(b.name, 'zh'));
const STAT_LABEL: Record<string, string> = { hp: 'HP', atk: '攻', def: '防', spa: '特攻', spd: '特防', spe: '速' };

export function HudOverlay({ data, onClose }: { data: HudData; onClose: () => void }) {
  const [mode, setMode] = useState<HudData['mode']>(data.mode);
  const [name, setName] = useState(data.name || '烈箭鹰');
  const [query, setQuery] = useState('');
  const [pos, setPos] = useState(() => ({
    x: typeof window !== 'undefined' ? Math.max(8, Math.min(24, window.innerWidth - 350)) : 24,
    y: 110,
  }));
  const [mobile, setMobile] = useState(() => typeof window !== 'undefined' && window.matchMedia('(max-width: 640px)').matches);
  const drag = useRef<{ sx: number; sy: number; ox: number; oy: number } | null>(null);

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 640px)');
    const sync = () => setMobile(mq.matches);
    sync();
    mq.addEventListener?.('change', sync);
    return () => mq.removeEventListener?.('change', sync);
  }, []);

  // 从外部重新打开浮窗时同步初始模式/精灵
  useEffect(() => { setMode(data.mode); setName(data.name || '烈箭鹰'); setQuery(''); }, [data]);

  const p = POKEMON_BY_NAME[name] || POKEMON_BY_NAME['烈箭鹰'];
  const w = p ? weaknessProfile(p.types) : null;
  const tiers = useMemo(() => speedTiers(DEFAULT_FIELD).slice(0, 12), []);
  const rank = p ? tiers.findIndex(t => t.pokemon.name === p.name) : -1;
  const mySpeed = p ? Math.floor((p.base.spe + 32 + 20) * 1.0) : 0; // 胆小 32 SP 满速
  const options = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? ROSTER_SORTED.filter(x => x.name.toLowerCase().includes(q) || x.en.toLowerCase().includes(q)) : ROSTER_SORTED;
  }, [query]);

  const down = (e: React.PointerEvent) => {
    if (mobile) return; // 移动端固定底部抽屉，不拖拽
    if ((e.target as HTMLElement).closest('button')) return; // 按钮不触发拖拽/指针捕获
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    drag.current = { sx: e.clientX, sy: e.clientY, ox: pos.x, oy: pos.y };
  };
  const move = (e: React.PointerEvent) => {
    if (!drag.current) return;
    setPos({ x: Math.max(4, Math.min(window.innerWidth - 334, drag.current.ox + e.clientX - drag.current.sx)),
      y: Math.max(4, Math.min(window.innerHeight - 240, drag.current.oy + e.clientY - drag.current.sy)) });
  };

  return (
    <motion.div className={`floating-panel${mobile ? ' mobile' : ''}`} style={mobile ? undefined : { left: pos.x, top: pos.y }}
      initial={{ opacity: 0, scale: .9, y: 18 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: .9 }}
      transition={{ type: 'spring', stiffness: 340, damping: 26 }}>
      <div className="floating-head" onPointerDown={down} onPointerMove={move} onPointerUp={() => drag.current = null}>
        <span className="row" style={{ gap: 6 }}><GripHorizontal size={14} color="var(--mint)" />
          {mode === 'weak' ? `${p?.name} · 弱点速查` : mode === 'speed' ? '速度线 Top 12' : `${p?.name} · 实战信息`}
        </span>
        {/* 阻止 pointerdown 冒泡到标题栏，避免 setPointerCapture 吞掉 click */}
        <button aria-label="关闭浮窗" onPointerDown={e => e.stopPropagation()} onClick={onClose}
          style={{ border: 0, background: 'rgba(255,255,255,.12)', borderRadius: 7, width: 22, height: 22,
            display: 'grid', placeItems: 'center', color: '#fff', cursor: 'pointer' }}><X size={14} /></button>
      </div>

      <div className="floating-body">
        {/* 模式切换 + 精灵选择器：浮窗内可随时修改 */}
        <div className="row" style={{ gap: 4, marginBottom: 9 }}>
          {MODES.map(m => <button key={m.key} onClick={() => setMode(m.key)} style={{
            flex: 1, border: '1px solid rgba(94,234,212,.35)', borderRadius: 7, padding: '5px 4px',
            background: mode === m.key ? 'var(--mint)' : 'rgba(94,234,212,.08)',
            color: mode === m.key ? 'var(--ink)' : '#d8cff0', fontWeight: 800, fontSize: 10, cursor: 'pointer',
          }}>{m.label}</button>)}
        </div>

        <div className="row" style={{ gap: 5, marginBottom: 10 }}>
          <div style={{ position: 'relative', flex: 1 }}>
            <Search size={11} style={{ position: 'absolute', left: 7, top: 7, color: '#9d90bd', pointerEvents: 'none' }} />
            <input value={query} onChange={e => setQuery(e.target.value)} placeholder="筛选精灵…"
              style={{ width: '100%', padding: '5px 7px 5px 22px', borderRadius: 7, fontSize: 10,
                border: '1px solid rgba(94,234,212,.3)', background: 'rgba(255,255,255,.06)', color: '#fff' }} />
          </div>
          <select value={p?.name || ''} onChange={e => setName(e.target.value)} aria-label="选择精灵"
            style={{ flex: 1, maxWidth: 130, padding: '5px 4px', borderRadius: 7, fontSize: 10, fontWeight: 700,
              border: '1px solid rgba(94,234,212,.4)', background: '#2c1f4d', color: '#fff', cursor: 'pointer' }}>
            {options.map(x => <option key={x.id} value={x.name}>{x.name}</option>)}
          </select>
        </div>

        {/* 模式 1：弱点速查 —— 4×/2× 弱点、4×/2× 抗性、免疫五档分列 */}
        {mode === 'weak' && p && w && <>
          <div className="row" style={{ gap: 4, marginBottom: 9 }}>
            {p.types.map(t => <TypeBadge key={t} type={t} small />)}
            <span className="muted" style={{ fontSize: 9, marginLeft: 'auto' }}>胆小 32 SP 速 {mySpeed}</span>
          </div>
          {([
            { label: '4× 致命弱点', note: '受击 4×', types: w.w4, color: '#fda4af', danger: true },
            { label: '2× 弱点', note: '受击 2×', types: w.w2, color: '#fcd34d' },
            { label: '4× 抗性', note: '受击 0.25×', types: w.r025, color: 'var(--mint)', ring: 'var(--mint)' },
            { label: '2× 抗性', note: '受击 0.5×', types: w.r05, color: '#7dd3fc' },
            { label: '免疫', note: '受击 0×', types: w.immune, color: '#c4b5fd', ring: '#c4b5fd' },
          ] as { label: string; note: string; types: string[]; color: string; danger?: boolean; ring?: string }[]).map(sec =>
            <div key={sec.label} style={{ marginBottom: 8 }}>
              <div className="row" style={{ justifyContent: 'space-between', marginBottom: 4 }}>
                <span style={{ fontSize: 10, fontWeight: 900, color: sec.color }}>{sec.label}</span>
                <span style={{ fontSize: 9, color: '#9d90bd', fontWeight: 700 }}>{sec.note}</span>
              </div>
              <div className="row" style={{ gap: 4 }}>
                {sec.types.length
                  ? sec.types.map(t => <TypeBadge key={t} type={t} small x4={sec.danger} ring={sec.ring} />)
                  : <span style={{ color: '#9d90bd', fontSize: 10 }}>无</span>}
              </div>
            </div>
          )}
        </>}

        {/* 模式 2：速度线 */}
        {mode === 'speed' && <>
          <div className="row" style={{ justifyContent: 'space-between', marginBottom: 6, fontSize: 10 }}>
            <span className="muted">胆小 · 32 SP 满速</span>
            <span style={{ color: 'var(--mint)', fontWeight: 800 }}>{p?.name} {rank >= 0 ? `第 ${rank + 1} 位 · ${tiers[rank].spe}` : `未进前 12 · ${mySpeed}`}</span>
          </div>
          {tiers.map((t, i) => <div key={t.pokemon.id}
            className="row" style={{ justifyContent: 'space-between', padding: '4px 6px', borderBottom: '1px solid rgba(94,234,212,.14)',
              background: t.pokemon.name === name ? 'rgba(94,234,212,.22)' : undefined, borderRadius: 5 }}>
            <span style={{ fontWeight: 800, fontSize: 11 }}>#{i + 1} {t.pokemon.name}</span>
            <b className="tabular" style={{ color: 'var(--mint)' }}>{t.spe}</b>
          </div>)}
        </>}

        {/* 模式 3：实战信息（当前精灵综合速查） */}
        {mode === 'info' && p && w && <>
          <div className="row" style={{ gap: 4, marginBottom: 8 }}>
            {p.types.map(t => <TypeBadge key={t} type={t} small />)}
            <span className="muted" style={{ fontSize: 9, marginLeft: 'auto' }}>No.{p.dex || '—'} · {p.en}</span>
          </div>
          <div style={{ fontSize: 10, fontWeight: 900, color: 'var(--mint)', marginBottom: 4 }}>种族值 · 总和 {Object.values(p.base).reduce((a, b) => a + b, 0)}</div>
          <div className="row" style={{ gap: 3, marginBottom: 9 }}>
            {Object.entries(STAT_LABEL).map(([k, label]) => <div key={k} style={{ flex: 1, textAlign: 'center', padding: '4px 1px', borderRadius: 6, background: 'rgba(94,234,212,.1)' }}>
              <div style={{ fontSize: 8, color: '#9d90bd' }}>{label}</div>
              <div className="tabular" style={{ fontSize: 11, fontWeight: 900, color: '#fff' }}>{(p.base as any)[k]}</div>
            </div>)}
          </div>
          <div style={{ fontSize: 10, fontWeight: 900, color: 'var(--mint)', marginBottom: 3 }}>特性</div>
          <div className="row" style={{ gap: 4, marginBottom: 9 }}>
            {p.abilities.map(a => <span key={a} style={{ fontSize: 10, fontWeight: 700, padding: '2px 7px', borderRadius: 6, border: '1px solid rgba(94,234,212,.35)' }}>{a}</span>)}
          </div>
          <div style={{ fontSize: 10, fontWeight: 900, color: 'var(--mint)', marginBottom: 3 }}>常见招式</div>
          <div className="row" style={{ gap: 4, marginBottom: 9 }}>
            {p.topMoves.slice(0, 4).map(mv => <span key={mv} style={{ fontSize: 10, fontWeight: 700, padding: '2px 6px', borderRadius: 6, background: 'rgba(255,255,255,.08)' }}>{mv}</span>)}
          </div>
          <div style={{ fontSize: 10, fontWeight: 900, color: 'var(--mint)', marginBottom: 3 }}>攻防速记</div>
          <div className="muted" style={{ fontSize: 10, lineHeight: 1.6 }}>
            弱点 {w.w4.length ? `4× ${w.w4.join('·')}，` : ''}{w.w2.length ? `2× ${w.w2.join('·')}` : '无 2× 弱点'}；
            满速 {mySpeed}（胆小 32 SP）· 速度线第 {rank >= 0 ? rank + 1 : '12+'} 位。
          </div>
        </>}
        <div className="row" style={{ gap: 5, marginTop: 10, color: '#9d90bd', fontSize: 9 }}>
          <ShieldAlert size={11} /> 不触碰游戏进程/内存 · 数据为离线快照 · Reg M-D Ver.1.3.0
        </div>
      </div>
    </motion.div>
  );
}
