import React from 'react';
import { BarChart3, Calculator, Users, BookOpen, Monitor, Trophy } from 'lucide-react';

export type TabKey = 'meta' | 'calc' | 'team' | 'dex' | 'hud' | 'rank';
export const TABS: { key: TabKey; num: string; label: string; icon: React.ReactNode }[] = [
  { key: 'meta', num: '01', label: '环境情报', icon: <BarChart3 size={14} /> },
  { key: 'calc', num: '02', label: '对战计算', icon: <Calculator size={14} /> },
  { key: 'team', num: '03', label: '队伍工坊', icon: <Users size={14} /> },
  { key: 'dex', num: '04', label: '图鉴资料', icon: <BookOpen size={14} /> },
  { key: 'rank', num: '05', label: '热门配队', icon: <Trophy size={14} /> },
  { key: 'hud', num: '06', label: '实战 HUD', icon: <Monitor size={14} /> },
];

export function TabBar({ active, onChange }: { active: TabKey; onChange: (k: TabKey) => void }) {
  const idx = TABS.findIndex(t => t.key === active);
  const n = TABS.length;
  const gap = 3;
  return (
    <div className="tabbar" role="tablist">
      <div className="tab-indicator" style={{
        left: `calc(5px + ${idx} * ((100% - ${10 + (n - 1) * gap}px) / ${n} + ${gap}px))`,
        width: `calc((100% - ${10 + (n - 1) * gap}px) / ${n})`,
        transition: 'left .38s cubic-bezier(0.34,1.56,0.64,1)',
      }} />
      {TABS.map(t => (
        <button key={t.key} role="tab" aria-selected={active === t.key}
          className={`tabbar-btn ${active === t.key ? 'active' : ''}`} onClick={() => onChange(t.key)}>
          {t.icon}<span style={{ opacity: .55, fontSize: 10 }}>{t.num}</span>{t.label}
        </button>
      ))}
    </div>
  );
}
