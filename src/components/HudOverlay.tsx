import React, { useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { X, GripHorizontal, Monitor, ShieldAlert } from 'lucide-react';
import { POKEMON_BY_NAME } from '../data';
import { weaknessProfile } from '../engine/types';
import { speedTiers } from '../engine/analysis';
import { DEFAULT_FIELD } from '../engine/damage';
import { TypeBadge, RippleButton } from './ui';

export interface HudData { name: string; mode: 'weak' | 'speed' | 'info' }

export function HudOverlay({ data, onClose }: { data: HudData; onClose: () => void }) {
  const [pos, setPos] = useState({ x: 24, y: 110 });
  const drag = useRef<{ sx: number; sy: number; ox: number; oy: number } | null>(null);
  const p = POKEMON_BY_NAME[data.name];
  const w = p ? weaknessProfile(p.types) : null;
  const tiers = speedTiers(DEFAULT_FIELD).slice(0, 12);
  const rank = p ? tiers.findIndex(t => t.pokemon.name === p.name) : -1;

  const down = (e: React.PointerEvent) => {
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    drag.current = { sx: e.clientX, sy: e.clientY, ox: pos.x, oy: pos.y };
  };
  const move = (e: React.PointerEvent) => {
    if (!drag.current) return;
    setPos({ x: Math.max(4, Math.min(window.innerWidth - 334, drag.current.ox + e.clientX - drag.current.sx)),
      y: Math.max(4, Math.min(window.innerHeight - 240, drag.current.oy + e.clientY - drag.current.sy)) });
  };

  return (
    <motion.div className="floating-panel" style={{ left: pos.x, top: pos.y }}
      initial={{ opacity: 0, scale: .9, y: 18 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: .9 }}
      transition={{ type: 'spring', stiffness: 340, damping: 26 }}>
      <div className="floating-head" onPointerDown={down} onPointerMove={move} onPointerUp={() => drag.current = null}>
        <span className="row" style={{ gap: 6 }}><GripHorizontal size={14} color="var(--mint)" />
          {data.mode === 'weak' ? `${data.name} · 弱点速查` : data.mode === 'speed' ? '速度线 Top 12' : '实战速查'}
        </span>
        <button onClick={onClose} style={{ border: 0, background: 'transparent', color: '#fff' }}><X size={14} /></button>
      </div>
      <div className="floating-body">
        {data.mode === 'weak' && p && w && <>
          <div className="row" style={{ gap: 4, marginBottom: 10 }}>
            {p.types.map(t => <TypeBadge key={t} type={t} small />)}
          </div>
          <div style={{ fontSize: 10, fontWeight: 900, color: 'var(--mint)', marginBottom: 4 }}>4× 致命弱点</div>
          <div className="row" style={{ gap: 4, marginBottom: 10 }}>{w.w4.length ? w.w4.map(t => <TypeBadge key={t} type={t} x4 />) : <span style={{ color: '#9d90bd' }}>无</span>}</div>
          <div style={{ fontSize: 10, fontWeight: 900, color: 'var(--mint)', marginBottom: 4 }}>2× 弱点</div>
          <div className="row" style={{ gap: 4 }}>{w.w2.length ? w.w2.map(t => <TypeBadge key={t} type={t} small />) : <span style={{ color: '#9d90bd' }}>无</span>}</div>
        </>}
        {data.mode === 'speed' && tiers.map((t, i) => <div key={t.pokemon.id}
          className="row" style={{ justifyContent: 'space-between', padding: '4px 0', borderBottom: '1px solid rgba(94,234,212,.14)',
            background: t.pokemon.name === data.name ? 'rgba(94,234,212,.18)' : undefined }}>
          <span style={{ fontWeight: 800, fontSize: 11 }}>#{i + 1} {t.pokemon.name}</span>
          <b className="tabular" style={{ color: 'var(--mint)' }}>{t.spe}</b>
        </div>)}
        {data.mode === 'info' && <>
          <div style={{ fontSize: 11, lineHeight: 1.7 }}>
            悬浮速查面板 · 可拖动标题栏。<br />
            弱点 / 速度 / 伤害三合一，对战中随时查看。<br />
            规则基准：Pokémon Champions Reg M-D（Ver.1.3.0），66 SP / Lv50 / 仅 Mega 实装。
          </div>
          <div className="divider" style={{ background: 'rgba(94,234,212,.2)' }} />
          <div className="row" style={{ gap: 4 }}>
            <RippleButton xs mint onClick={() => onClose()}>收起</RippleButton>
          </div>
        </>}
        <div className="row" style={{ gap: 5, marginTop: 10, color: '#9d90bd', fontSize: 9 }}>
          <ShieldAlert size={11} /> 不触碰游戏进程/内存 · 数据为离线快照
        </div>
      </div>
    </motion.div>
  );
}
