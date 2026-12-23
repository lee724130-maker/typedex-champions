import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Search, X } from 'lucide-react';
import { POKEMON, CHAMPIONS_ROSTER, Pokemon, getMove } from '../data';
import { weaknessProfile } from '../engine/types';
import { STAT_KEYS, STAT_LABEL } from '../engine/sp';
import { PokeAvatar, RippleButton, TypeBadge, TiltCard } from './ui';

export function DexPanel({ focusName, onCalc }: { focusName?: string; onCalc: (name: string) => void }) {
  const [q, setQ] = useState(focusName || '');
  const [onlyChampions, setOnlyChampions] = useState(true);
  const [sel, setSel] = useState<Pokemon | null>(focusName ? POKEMON.find(p => p.name === focusName) || null : null);

  const results = useMemo(() => {
    const k = q.trim().toLowerCase();
    const pool = onlyChampions ? CHAMPIONS_ROSTER : POKEMON;
    if (!k) return pool.slice(0, 60);
    return pool.filter(p => p.name.toLowerCase().includes(k) || p.en.toLowerCase().includes(k)).slice(0, 80);
  }, [q, onlyChampions]);

  const w = sel ? weaknessProfile(sel.types) : null;
  const top = sel ? sel.base : null;
  const maxStat = top ? Math.max(...Object.values(top)) : 1;

  return (
    <div className="stack">
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <div>
          <span className="pill"><span className="dot" /> 04 / 图鉴资料 · 真实数据</span>
          <h1 className="outline-title mint" style={{ fontSize: 'clamp(24px, 4.5vw, 36px)', margin: '9px 0 4px' }}>
            {POKEMON.length} 只 · 全量中文图鉴
          </h1>
          <div className="muted">来源 PokeAPI + pokemon-champions-data · 种族值 / 属性 / 特性 / 可学招式 / 简体中文名</div>
        </div>
        <div className="row" style={{ gap: 4 }}>
          <RippleButton sm active={onlyChampions} onClick={() => setOnlyChampions(true)}>Champions 名单 {CHAMPIONS_ROSTER.length}</RippleButton>
          <RippleButton sm active={!onlyChampions} onClick={() => setOnlyChampions(false)}>全量 {POKEMON.length}</RippleButton>
        </div>
      </div>

      <div className="card card-pad">
        <div className="field">
          <label>搜索宝可梦（中文名 / 英文名）</label>
          <div className="row" style={{ gap: 6 }}>
            <Search size={15} />
            <input value={q} onChange={e => { setQ(e.target.value); setSel(null); }} placeholder="例如：烈箭鹰 / Talonflame / 超级艾路雷朵" style={{ flex: 1 }} />
            {q && <button className="btn xs" onClick={() => { setQ(''); setSel(null); }}><X size={11} /></button>}
          </div>
        </div>
      </div>

      <div className="grid-2" style={{ gridTemplateColumns: 'minmax(0, .9fr) minmax(0, 1.2fr)' }}>
        <div className="card card-pad">
          <div className="card-head"><div className="card-title">搜索结果</div><span className="caption">{results.length} 项</span></div>
          <div style={{ maxHeight: 560, overflowY: 'auto', display: 'grid', gap: 5, gridTemplateColumns: '1fr 1fr' }}>
            {results.map(p => <button key={p.id} onClick={() => setSel(p)}
              style={{ display: 'flex', alignItems: 'center', gap: 6, textAlign: 'left', border: sel?.id === p.id ? '2.5px solid var(--mint-deep)' : '1.5px solid var(--ink)',
                borderRadius: 8, padding: '5px 7px', background: sel?.id === p.id ? '#e8faf5' : '#fff' }}>
              <PokeAvatar pokemon={p} size={26} />
              <span style={{ fontSize: 11, fontWeight: 800, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.name}</span>
            </button>)}
          </div>
        </div>

        <div>
          {sel && w ? (
            <TiltCard><motion.div className="card card-pad" initial={{ opacity: 0, scale: .97 }} animate={{ opacity: 1, scale: 1 }}>
              <div className="card-head">
                <div className="row" style={{ gap: 9 }}>
                  <PokeAvatar pokemon={sel} size={44} />
                  <div>
                    <div className="card-title" style={{ fontSize: 18 }}>{sel.name}</div>
                    <div className="muted">{sel.en} · {sel.inChampions ? '✓ Champions 可用' : '✗ 不在当前名单'} · 图鉴 #{sel.dex || '—'}</div>
                  </div>
                </div>
                <RippleButton sm mint onClick={() => onCalc(sel.name)}>放入伤害计算</RippleButton>
              </div>

              <div className="row" style={{ gap: 4, marginBottom: 10 }}>{sel.types.map(t => <TypeBadge key={t} type={t} />)}</div>

              <div className="grid-2" style={{ gap: 12 }}>
                <div>
                  <div className="card-title" style={{ fontSize: 12, marginBottom: 7 }}>弱点 / 抗性 / 免疫</div>
                  {([
                    { label: '4× 弱点', types: w.w4, danger: true },
                    { label: '2× 弱点', types: w.w2 },
                    { label: '4× 抗性（0.25×）', types: w.r025, ring: 'var(--mint-deep)' },
                    { label: '2× 抗性（0.5×）', types: w.r05 },
                    { label: '免疫（0×）', types: w.immune, ring: '#7c3aed' },
                  ] as { label: string; types: string[]; danger?: boolean; ring?: string }[]).map((sec, i) => <div key={sec.label}>
                    <div style={{ fontSize: 10, fontWeight: 800, marginBottom: 4 }}>{sec.label}</div>
                    <div className="row" style={{ gap: 3, marginBottom: i < 4 ? 8 : 0 }}>
                      {sec.types.length ? sec.types.map(t => <TypeBadge key={t} type={t} small x4={sec.danger} ring={sec.ring} />) : <span className="muted">无</span>}
                    </div>
                  </div>)}
                </div>
                <div>
                  <div className="card-title" style={{ fontSize: 12, marginBottom: 7 }}>种族值 · 合计 {Object.values(sel.base).reduce((a, b) => a + b, 0)}</div>
                  <div className="stack" style={{ gap: 5 }}>
                    {STAT_KEYS.map(k => <div key={k} className="row" style={{ gap: 6 }}>
                      <span style={{ fontSize: 10, fontWeight: 800, width: 26 }}>{STAT_LABEL[k]}</span>
                      <div className="bar" style={{ flex: 1 }}><div className="bar-fill" style={{ width: `${sel.base[k] / maxStat * 100}%` }} /></div>
                      <span className="tabular" style={{ fontSize: 10, fontWeight: 900, width: 24, textAlign: 'right' }}>{sel.base[k]}</span>
                    </div>)}
                  </div>
                </div>
              </div>

              <div className="divider" />
              <div style={{ fontSize: 11, fontWeight: 800, marginBottom: 6 }}>特性</div>
              <div className="row" style={{ gap: 4, marginBottom: 10 }}>{sel.abilities.map(a => <span key={a} className="caption">{a}</span>)}</div>
              <div style={{ fontSize: 11, fontWeight: 800, marginBottom: 6 }}>常用输出招式（Champions 可用）</div>
              <div className="row" style={{ gap: 4 }}>
                {sel.topMoves.slice(0, 10).map(m => {
                  const mv = getMove(m);
                  return <span key={m} className="caption" style={{ background: '#e8faf5' }}>{m}{mv ? ` · ${mv.type}` : ''}</span>;
                })}
              </div>
            </motion.div></TiltCard>
          ) : (
            <div className="card card-pad" style={{ textAlign: 'center', padding: 48 }}>
              <div style={{ fontSize: 40, marginBottom: 10 }}>◈</div>
              <div style={{ fontWeight: 900, fontSize: 14 }}>选择一只宝可梦查看详情</div>
              <div className="muted" style={{ marginTop: 6 }}>属性相克 · 种族值 · 特性 · 招式池 · Champions 名单标记</div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
