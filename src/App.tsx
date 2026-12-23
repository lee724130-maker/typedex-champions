import React, { Suspense, lazy, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Monitor, Database } from 'lucide-react';
import { TabBar, TabKey } from './components/TabBar';
import type { HudData } from './components/HudOverlay';
import { DATA } from './data';
import type { TeamSlot } from './engine/team';

// 按模块懒加载：首屏只加载公共壳与当前面板，降低首屏 JS 体积
const MetaPanel = lazy(() => import('./components/MetaPanel').then(m => ({ default: m.MetaPanel })));
const CalcPanel = lazy(() => import('./components/CalcPanel').then(m => ({ default: m.CalcPanel })));
const TeamPanel = lazy(() => import('./components/TeamPanel').then(m => ({ default: m.TeamPanel })));
const DexPanel = lazy(() => import('./components/DexPanel').then(m => ({ default: m.DexPanel })));
const LeaderboardPanel = lazy(() => import('./components/LeaderboardPanel').then(m => ({ default: m.LeaderboardPanel })));
const HudOverlay = lazy(() => import('./components/HudOverlay').then(m => ({ default: m.HudOverlay })));

const PanelFallback = () => (
  <div className="card card-pad" style={{ textAlign: 'center', padding: '36px 15px' }}>
    <div className="gooey" style={{ justifyContent: 'center' }}><span /><span /><span /></div>
    <div className="muted" style={{ marginTop: 10 }}>加载模块…</div>
  </div>
);

const VALID: TabKey[] = ['meta', 'calc', 'team', 'dex', 'rank', 'hud'];

export default function App() {
  const [tab, setTab] = useState<TabKey>(() => {
    const h = window.location.hash.replace('#', '') as TabKey;
    return VALID.includes(h) ? h : 'meta';
  });
  const [focus, setFocus] = useState<string | undefined>();
  const [incoming, setIncoming] = useState<{ team: TeamSlot[]; seq: number } | null>(null);
  const [hud, setHud] = useState<HudData | null>(null);
  const [online, setOnline] = useState(() => navigator.onLine);
  useEffect(() => {
    const on = () => setOnline(true), off = () => setOnline(false);
    window.addEventListener('online', on); window.addEventListener('offline', off);
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off); };
  }, []);
  useEffect(() => {
    const onHash = () => {
      const h = window.location.hash.replace('#', '') as TabKey;
      if (VALID.includes(h)) setTab(h);
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);
  const switchTab = (t: TabKey) => { setTab(t); window.history.replaceState(null, '', `#${t}`); };
  const goCalc = (name: string) => { setFocus(name); switchTab('calc'); };
  const goDex = (name: string) => { setFocus(name); switchTab('dex'); };
  const importTeam = (slots: TeamSlot[]) => { setIncoming({ team: slots, seq: Date.now() }); switchTab('team'); };

  return (
    <>
      <div className="app-shell">
        <motion.header className="brand" initial={false} animate={{ opacity: 1, y: 0 }}>
          <div className="row" style={{ gap: 10 }}>
            <div className="brand-logo">TD</div>
            <div>
              <div className="brand-title">TypeDex <span style={{ color: 'var(--ink-3)', fontSize: 13 }}>/ 弱点图鉴</span></div>
              <div className="brand-sub">Pokémon Champions · Reg M-D（Ver. 1.3.0）双打情报台 · 真实数据驱动</div>
            </div>
          </div>
          <div className="row" style={{ gap: 5 }}>
            <span className="caption" title={online ? '本地引擎 · 支持离线速查' : '当前离线 · 数据已内置，可正常使用'}>
              <Database size={10} /> {DATA.pokemon.length} 物种 / {DATA.moves.length} 招式 · {online ? '离线可用' : '离线中'}
            </span>
            <button className="btn sm ink" onClick={() => setHud({ name: '烈箭鹰', mode: 'info' })}><Monitor size={13} /> 实战 HUD</button>
          </div>
        </motion.header>

        <TabBar active={tab} onChange={switchTab} />

        <main style={{ marginTop: 18 }}>
          <Suspense fallback={<PanelFallback />}>
            <AnimatePresence mode="wait">
              <motion.div key={tab} initial={false} animate={{ opacity: 1, y: 0 }}>
                {tab === 'meta' && <MetaPanel onSelectPokemon={goDex} />}
                {tab === 'calc' && <CalcPanel focusName={focus} />}
                {tab === 'team' && <TeamPanel incoming={incoming} />}
                {tab === 'dex' && <DexPanel focusName={focus} onCalc={goCalc} />}
                {tab === 'rank' && <LeaderboardPanel onImportTeam={importTeam} onCalc={goCalc} onDex={goDex} />}
                {tab === 'hud' && <HudPanel onOpen={setHud} />}
              </motion.div>
            </AnimatePresence>
          </Suspense>
        </main>

        <footer style={{ marginTop: 30, textAlign: 'center', fontSize: 10, fontWeight: 700, color: 'var(--ink-2)', lineHeight: 1.8 }}>
          数据：PokeAPI (CC BY-SA 4.0) · pokemon-champions-data (CC BY 4.0) · Pikalytics Reg M-D 快照 · 官方 Ver.1.3.0 规则<br />
          能力值采用 Champions 官方精确式（1 SP = +1，HP=Base+SP+75）· 当前仅 Mega 实装、太晶未实装 · 与 Nintendo / Game Freak / TPC 无关
        </footer>
      </div>

      <Suspense fallback={null}>
        <AnimatePresence>{hud && <HudOverlay data={hud} onClose={() => setHud(null)} />}</AnimatePresence>
      </Suspense>
    </>
  );
}

function HudPanel({ onOpen }: { onOpen: (d: HudData) => void }) {
  return (
    <div className="stack">
      <div>
        <span className="pill"><span className="dot" /> 05 / 实战 HUD</span>
        <h1 className="outline-title mint" style={{ fontSize: 'clamp(24px, 4.5vw, 36px)', margin: '9px 0 4px' }}>
          对战中，随时查
        </h1>
        <div className="muted">可拖拽半透明速查面板 · 弱点 / 速度 / 信息三合一</div>
      </div>
      <div className="grid-3">
        {[
          { mode: 'weak' as const, name: '烈箭鹰', title: '弱点速查', desc: '任意宝可梦的 4×/2× 弱点属性' },
          { mode: 'speed' as const, name: '烈箭鹰', title: '速度线', desc: 'Champions 名单 32 SP 满速 Top 12' },
          { mode: 'info' as const, name: '烈箭鹰', title: '实战信息', desc: '任意精灵的种族值 / 特性 / 常见招式速查' },
        ].map(x => <div key={x.mode} className="card card-pad" style={{ textAlign: 'center' }}>
          <div style={{ fontFamily: 'var(--font-display)', fontWeight: 900, fontSize: 16, marginBottom: 6 }}>{x.title}</div>
          <div className="muted" style={{ marginBottom: 12 }}>{x.desc}</div>
          <button className="btn sm mint" onClick={() => onOpen(x)}><Monitor size={12} /> 打开浮窗</button>
        </div>)}
      </div>
      <div className="card card-pad">
        <div className="card-title" style={{ fontSize: 14, marginBottom: 8 }}>合规边界</div>
        <div className="muted" style={{ lineHeight: 1.9 }}>
          Web 应用不读取游戏内存、不拦截进程、不发送封包。市面上的 Android 截图 OCR + 悬浮窗辅助（如 Pokémon Champions Assistant）属于用户主动授权的本地辅助能力，需要额外安装与权限，不在本 Web 应用内自动执行。所有数值均由本地引擎计算，可离线使用。
        </div>
      </div>
    </div>
  );
}
