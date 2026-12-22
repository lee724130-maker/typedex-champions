import React, { useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { X, GripHorizontal } from 'lucide-react';

export interface FloatData {
  title: string;
  rows: { name: string; tags: string[] }[];
}

export function FloatingOverlay({ data, onClose }: { data: FloatData; onClose: () => void }) {
  const [pos, setPos] = useState({ x: 24, y: 120 });
  const drag = useRef<{ sx: number; sy: number; ox: number; oy: number } | null>(null);

  const onDown = (e: React.PointerEvent) => {
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    drag.current = { sx: e.clientX, sy: e.clientY, ox: pos.x, oy: pos.y };
  };
  const onMove = (e: React.PointerEvent) => {
    if (!drag.current) return;
    setPos({
      x: Math.max(4, Math.min(window.innerWidth - 324, drag.current.ox + e.clientX - drag.current.sx)),
      y: Math.max(4, Math.min(window.innerHeight - 200, drag.current.oy + e.clientY - drag.current.sy)),
    });
  };
  const onUp = () => { drag.current = null; };

  return (
    <motion.div className="floating-panel" style={{ left: pos.x, top: pos.y }}
      initial={{ opacity: 0, scale: .9, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: .9 }} transition={{ type: 'spring', stiffness: 340, damping: 26 }}>
      <div className="floating-head" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp}>
        <span className="row" style={{ gap: 6 }}>
          <GripHorizontal size={15} color="var(--mint)" /> {data.title}
        </span>
        <button onClick={onClose} style={{ border: 0, background: 'transparent', color: '#fff', padding: 2 }}>
          <X size={15} />
        </button>
      </div>
      <div className="floating-body" style={{ maxHeight: '52vh', overflowY: 'auto' }}>
        {data.rows.map((r, i) => (
          <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 8,
            padding: '6px 0', borderBottom: '1px solid rgba(94,234,212,.14)' }}>
            <span style={{ fontWeight: 800, width: 110, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {r.name}
            </span>
            <div className="row" style={{ gap: 4, flex: 1 }}>
              {r.tags.map((t, j) => (
                <span key={j} style={{ fontSize: 11, fontWeight: 900, padding: '2px 6px', borderRadius: 5,
                  background: t.includes('×4') || t.includes('一击倒') ? 'rgba(244,63,94,.35)' : 'rgba(94,234,212,.2)',
                  color: t.includes('×4') || t.includes('一击倒') ? '#ff9fb0' : 'var(--mint)' }}>
                  {t}
                </span>
              ))}
            </div>
          </div>
        ))}
        <div style={{ fontSize: 10, color: '#9d90bd', marginTop: 8 }}>常用数据，仅供参考 · 拖动标题可移动</div>
      </div>
    </motion.div>
  );
}
