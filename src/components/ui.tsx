import React, { useEffect, useRef, useState } from 'react';
import { motion, useMotionValue, useSpring, useTransform } from 'framer-motion';
import { TYPE_META } from '../data/typesColor';
import { Pokemon } from '../data';

interface RippleProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  sm?: boolean; xs?: boolean; mint?: boolean; ink?: boolean; gold?: boolean; block?: boolean; active?: boolean;
}
export function RippleButton({ className = '', children, onClick, sm, xs, mint, ink, gold, block, active, ...rest }: RippleProps) {
  const [ripples, setRipples] = useState<{ x: number; y: number; id: number }[]>([]);
  const n = useRef(0);
  const down = (e: React.PointerEvent<HTMLButtonElement>) => {
    const r = e.currentTarget.getBoundingClientRect(); const id = ++n.current;
    setRipples(v => [...v, { x: e.clientX - r.left, y: e.clientY - r.top, id }]);
    setTimeout(() => setRipples(v => v.filter(i => i.id !== id)), 600);
  };
  const cls = ['btn', sm && 'sm', xs && 'xs', mint && 'mint', ink && 'ink', gold && 'gold',
    block && 'block', active && 'active', className].filter(Boolean).join(' ');
  return (
    <button className={cls} onPointerDown={down} onClick={onClick} {...rest}>
      {ripples.map(r => <span key={r.id} className="ripple" style={{ left: r.x - 18, top: r.y - 18, width: 36, height: 36 }} />)}
      <span style={{ position: 'relative', zIndex: 1, display: 'inline-flex', alignItems: 'center', gap: 5 }}>{children}</span>
    </button>
  );
}

export function BeamButton({ children, onClick }: { children: React.ReactNode; onClick?: () => void }) {
  return <span className="beam-wrap"><button className="beam-inner" onClick={onClick}>{children}</button></span>;
}

export function TiltCard({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [tilt, setTilt] = useState(false);
  // 仅精确指针 + 宽屏启用 3D 倾斜；触屏/小屏退化为普通卡片，避免编辑表单时误触与眩晕
  useEffect(() => {
    const mq = window.matchMedia('(hover: hover) and (pointer: fine) and (min-width: 641px)');
    const sync = () => setTilt(mq.matches);
    sync();
    mq.addEventListener?.('change', sync);
    return () => mq.removeEventListener?.('change', sync);
  }, []);
  const x = useMotionValue(0), y = useMotionValue(0);
  const rx = useSpring(useTransform(y, [-0.5, 0.5], [5, -5]), { stiffness: 220, damping: 22 });
  const ry = useSpring(useTransform(x, [-0.5, 0.5], [-5, 5]), { stiffness: 220, damping: 22 });
  if (!tilt) return <div className={className}>{children}</div>;
  return (
    <motion.div ref={ref} className={`tilt-card ${className}`} style={{ rotateX: rx, rotateY: ry, perspective: 900 }}
      onPointerMove={e => { const r = ref.current?.getBoundingClientRect(); if (!r) return;
        x.set((e.clientX - r.left) / r.width - 0.5); y.set((e.clientY - r.top) / r.height - 0.5); }}
      onPointerLeave={() => { x.set(0); y.set(0); }}>
      {children}
    </motion.div>
  );
}

export function TypeBadge({ type, x4 = false, small = false, ring }: { type: string; x4?: boolean; small?: boolean; ring?: string }) {
  const m = TYPE_META[type] || { color: '#ccc', text: '#222' };
  return <span className={`type-badge ${x4 ? 'x4' : ''}`}
    style={{ background: m.color, color: m.text, fontSize: small ? 10 : 11, ...(ring ? { outline: `2px solid ${ring}`, outlineOffset: 1 } : {}) }}>{type}</span>;
}

export function PokeAvatar({ pokemon, size = 34 }: { pokemon: Pokemon; size?: number }) {
  const c = TYPE_META[pokemon.types[0]]?.color || '#888';
  return <div className="poke-avatar" style={{
    width: size, height: size, fontSize: size * 0.38,
    background: `linear-gradient(145deg, ${c}, color-mix(in srgb, ${c} 60%, #23183f))`,
  }}>{pokemon.name.replace(/^超级|^阿罗拉|^洗翠|^伽勒尔|^帕底亚/, '').slice(0, 1)}</div>;
}

export function Gooey({ label = '计算中' }: { label?: string }) {
  return <span className="row" style={{ gap: 7 }}><span className="gooey"><span /><span /><span /></span><span className="muted">{label}</span></span>;
}
