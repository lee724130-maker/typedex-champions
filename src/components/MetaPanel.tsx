import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { TrendingUp, TrendingDown, Trophy, ArrowUpRight, ArrowDownRight, Info, ScrollText, Sparkles } from 'lucide-react';
import { META_SNAPSHOT, META_TOP20, BEST_LEADS, TOP_TEAMS, MOVERS, PLATFORM_DIFF, MetaRow } from '../data/meta';
import { REGULATION, MD_RULES, BALANCE_PATCH_LOG, GIMMICKS } from '../data/regulation-md';
import { POKEMON_BY_NAME, getPokemon } from '../data';
import { TYPES } from '../data';
import { PokeAvatar, RippleButton, TypeBadge, TiltCard } from './ui';

type SortKey = 'usage' | 'winRate' | 'brought' | 'showdown' | 'ingame';

export function MetaPanel({ onSelectPokemon }: { onSelectPokemon: (name: string) => void }) {
  const [sort, setSort] = useState<SortKey>('usage');
  const [rankBy, setRankBy] = useState<'showdown' | 'ingame'>('showdown');
  const [tier, setTier] = useState<string>('ALL');
  const [type, setType] = useState<string>('ALL');

  const rows = useMemo(() => {
    let r = [...META_TOP20];
    if (tier !== 'ALL') r = r.filter(x => x.tier === tier);
    if (type !== 'ALL') r = r.filter(x => getPokemon(x.name)?.types.includes(type));
    return r.sort((a, b) => sort === 'showdown' ? a.showdown - b.showdown
      : sort === 'ingame' ? a.ingame - b.ingame : b[sort] - a[sort]);
  }, [sort, tier, type]);

  const open = (name: string) => { if (POKEMON_BY_NAME[name]) onSelectPokemon(name); };

  return (
    <div className="stack">
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <div>
          <span className="pill"><span className="dot" /> 01 / 环境情报 · {META_SNAPSHOT.rule}</span>
          <h1 className="outline-title mint" style={{ fontSize: 'clamp(24px, 4.5vw, 36px)', margin: '9px 0 4px' }}>
            真实天梯，不是猜的
          </h1>
          <div className="muted">数据口径：{META_SNAPSHOT.source} · 更新 {META_SNAPSHOT.updated} · {META_SNAPSHOT.games.toLocaleString()} 场对局</div>
        </div>
        <span className="caption">离线快照 · 非实时</span>
      </div>

      {/* 环境速览 KPI */}
      <div className="grid-4">
        <TiltCard><div className="kpi">
          <div className="kpi-label">使用率最高</div>
          <div className="kpi-val">轰擂金刚猩 <span className="tabular" style={{ color: 'var(--mint-deep)' }}>52.5%</span></div>
          <div className="kpi-sub">Tier S · 被带入 65.6%</div>
        </div></TiltCard>
        <TiltCard><div className="kpi">
          <div className="kpi-label">最佳双打首发</div>
          <div className="kpi-val">具甲武者 + 大嘴鸥</div>
          <div className="kpi-sub">胜率 66.1% · 292 场</div>
        </div></TiltCard>
        <TiltCard><div className="kpi">
          <div className="kpi-label">前十最高胜率</div>
          <div className="kpi-val">雷吉铎拉戈 <span className="tabular" style={{ color: 'var(--danger)' }}>53.6%</span></div>
          <div className="kpi-sub">使用率 21.9%</div>
        </div></TiltCard>
        <TiltCard><div className="kpi">
          <div className="kpi-label">顶级队伍</div>
          <div className="kpi-val">AdityaKS <span className="tabular">13-1</span></div>
          <div className="kpi-sub">Maddo's Cup #14</div>
        </div></TiltCard>
      </div>

      <div className="grid-2" style={{ gridTemplateColumns: 'minmax(0, 1.55fr) minmax(0, 1fr)' }}>
        {/* 主使用率榜 */}
        <div className="card card-pad">
          <div className="card-head">
            <div className="card-title">Most used · Reg M-D</div>
            <div className="row" style={{ gap: 4 }}>
              {(['usage', 'winRate', 'brought', 'showdown', 'ingame'] as SortKey[]).map(k =>
                <RippleButton key={k} xs active={sort === k} onClick={() => setSort(k)}>
                  {{ usage: '使用率', winRate: '胜率', brought: '带入率', showdown: 'SD排名', ingame: '游戏排名' }[k]}
                </RippleButton>)}
            </div>
          </div>
          <div className="row" style={{ gap: 4, marginBottom: 10 }}>
            <span className="muted" style={{ fontWeight: 800 }}>Tier</span>
            {['ALL', 'S', 'A', 'B', 'C', 'D'].map(t =>
              <RippleButton key={t} xs active={tier === t} onClick={() => setTier(t)}>{t}</RippleButton>)}
            <span className="spacer" />
            <select value={type} onChange={e => setType(e.target.value)}
              style={{ border: '2px solid var(--ink)', borderRadius: 7, fontSize: 11, fontWeight: 800, padding: '3px 6px' }}>
              <option value="ALL">全部属性</option>{TYPES.map(t => <option key={t}>{t}</option>)}
            </select>
          </div>
          <div style={{ overflowX: 'auto' }}>
            <table className="data-table">
              <thead><tr>
                <th>#</th><th>宝可梦</th><th>属性</th><th>Tier</th>
                <th className="tabular">Usage</th><th className="tabular">Win%</th><th className="tabular">Brought</th><th className="tabular">游戏内</th>
              </tr></thead>
              <tbody>
                {rows.map((r: MetaRow, i) => {
                  const p = getPokemon(r.name);
                  return <tr key={r.name} onClick={() => open(r.name)}>
                    <td className="tabular" style={{ fontWeight: 900, color: i < 3 ? 'var(--gold)' : 'var(--ink-3)' }}>{r.showdown}</td>
                    <td><div className="row" style={{ gap: 6, flexWrap: 'nowrap' }}>
                      {p && <PokeAvatar pokemon={p} size={24} />}
                      <b style={{ fontSize: 12, whiteSpace: 'nowrap' }}>{r.name}</b>
                    </div></td>
                    <td><div className="row" style={{ gap: 2 }}>{p?.types.map(t => <TypeBadge key={t} type={t} small />)}</div></td>
                    <td><span className={`tier-badge tier-${r.tier}`}>{r.tier}</span></td>
                    <td className="tabular" style={{ minWidth: 66 }}>
                      <div className="row" style={{ gap: 4, flexWrap: 'nowrap' }}><span>{r.usage}%</span></div>
                      <div className="bar" style={{ marginTop: 3 }}><div className="bar-fill" style={{ width: `${r.usage}%` }} /></div>
                    </td>
                    <td className="tabular" style={{ color: r.winRate >= 52 ? 'var(--danger)' : undefined, fontWeight: 800 }}>{r.winRate}%</td>
                    <td className="tabular">{r.brought}%</td>
                    <td className="tabular" style={{ color: 'var(--ink-3)' }}>
                      #{r.ingame} {r.ingame < r.showdown ? <ArrowUpRight size={11} color="var(--mint-deep)" /> : r.ingame > r.showdown ? <ArrowDownRight size={11} color="var(--danger)" /> : null}
                    </td>
                  </tr>;
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* 右侧：趋势 + 平台差异 + 首发 */}
        <div className="stack">
          <div className="card card-pad">
            <div className="card-head"><div className="card-title"><TrendingUp size={15} /> 周趋势 Rising & Falling</div>
              <span className="muted">Week 3 vs Week 2</span></div>
            <div className="grid-2" style={{ gap: 10 }}>
              <div>
                <div style={{ fontSize: 10, fontWeight: 900, color: 'var(--mint-deep)', marginBottom: 6 }}>▲ 上升</div>
                {MOVERS.rising.map(m => <div key={m.name} className="row" style={{ justifyContent: 'space-between', padding: '4px 0', fontSize: 11 }}>
                  <span style={{ fontWeight: 800 }}>{m.name}</span>
                  <span className="tabular" style={{ color: 'var(--mint-deep)', fontWeight: 900 }}>▲{m.delta}</span>
                </div>)}
              </div>
              <div>
                <div style={{ fontSize: 10, fontWeight: 900, color: 'var(--danger)', marginBottom: 6 }}>▼ 下降</div>
                {MOVERS.falling.map(m => <div key={m.name} className="row" style={{ justifyContent: 'space-between', padding: '4px 0', fontSize: 11 }}>
                  <span style={{ fontWeight: 800 }}>{m.name}</span>
                  <span className="tabular" style={{ color: 'var(--danger)', fontWeight: 900 }}>▼{Math.abs(m.delta)}</span>
                </div>)}
              </div>
            </div>
          </div>

          <div className="card card-pad">
            <div className="card-head"><div className="card-title">Showdown vs 游戏内</div>
              <div className="row" style={{ gap: 3 }}>
                <RippleButton xs active={rankBy === 'showdown'} onClick={() => setRankBy('showdown')}>Showdown</RippleButton>
                <RippleButton xs active={rankBy === 'ingame'} onClick={() => setRankBy('ingame')}>In-game</RippleButton>
              </div></div>
            <div className="muted" style={{ marginBottom: 8 }}>游戏内只显示名次，不显示使用率；用 Showdown 反推。</div>
            {(rankBy === 'ingame' ? PLATFORM_DIFF.strongerIngame : PLATFORM_DIFF.strongerShowdown).map(x =>
              <div key={x.name} className="row" style={{ justifyContent: 'space-between', padding: '4px 0', fontSize: 11 }}>
                <span style={{ fontWeight: 800 }}>{x.name}</span>
                <span className="tabular muted">SD #{x.sd} / 游戏 #{x.ig}</span>
                <b className="tabular" style={{ color: rankBy === 'ingame' ? 'var(--mint-deep)' : 'var(--danger)' }}>
                  {x.diff} 位
                </b>
              </div>)}
          </div>

          <div className="card card-pad">
            <div className="card-head"><div className="card-title">最佳双打首发</div><Trophy size={14} /></div>
            {BEST_LEADS.map(l => <div key={l.pair.join()} className="row" style={{ justifyContent: 'space-between', padding: '5px 0', fontSize: 11 }}>
              <span style={{ fontWeight: 800 }}>{l.pair.join(' + ')}</span>
              <span className="tabular"><b>{l.winRate}%</b> <span className="muted">({l.games}场)</span></span>
            </div>)}
          </div>
        </div>
      </div>

      {/* 顶级队伍 */}
      <div className="card card-pad">
        <div className="card-head"><div className="card-title"><Trophy size={15} /> 顶级锦标赛队伍</div>
          <span className="muted">点击宝可梦查看详情 · 来源 Pikalytics Top Teams</span></div>
        <div className="grid-2">
          {TOP_TEAMS.map(t => <div key={t.player} style={{ border: '2px solid var(--ink)', borderRadius: 10, padding: 10, background: '#fff6db' }}>
            <div className="row" style={{ justifyContent: 'space-between', marginBottom: 8 }}>
              <b style={{ fontSize: 13 }}>{t.player} <span className="tabular" style={{ color: 'var(--mint-deep)' }}>{t.record}</span></b>
              <span className="muted">{t.event}</span>
            </div>
            <div className="row" style={{ gap: 4 }}>
              {t.team.map(n => <RippleButton key={n} xs onClick={() => open(n)}>{n}</RippleButton>)}
            </div>
          </div>)}
        </div>
      </div>

      {/* 官方赛制与平衡更新 */}
      <div className="card card-pad">
        <div className="card-head">
          <div className="card-title"><ScrollText size={15} /> {REGULATION.name} · 官方规则 &amp; {REGULATION.patch} 平衡更新</div>
          <span className="caption">{REGULATION.startCST} — {REGULATION.endCST}</span>
        </div>
        <div className="grid-3" style={{ gap: 8, marginBottom: 12 }}>
          {MD_RULES.map(r => <div key={r.title} style={{ border: '1.8px solid var(--ink)', borderRadius: 9, padding: '8px 10px', background: '#fffdf6' }}>
            <div className="row" style={{ gap: 5, marginBottom: 3 }}>
              <span className="pill" style={{ fontSize: 9, padding: '1px 6px' }}>{r.tag}</span>
              <b style={{ fontSize: 12 }}>{r.title}</b>
            </div>
            <div className="muted" style={{ fontSize: 10, lineHeight: 1.6 }}>{r.detail}</div>
          </div>)}
        </div>
        <div className="row" style={{ gap: 6, marginBottom: 10, flexWrap: 'wrap' }}>
          <span className="pill" style={{ background: GIMMICKS.mega.available ? '#e8faf5' : '#fde2e8', color: 'var(--ink)' }}>
            Mega 进化：{GIMMICKS.mega.available ? '已实装' : '未实装'}
          </span>
          <span className="pill" style={{ background: '#fde2e8', color: 'var(--ink)' }}>太晶化：未实装（未来支持）</span>
          <span className="pill" style={{ background: '#fde2e8', color: 'var(--ink)' }}>Z 招 / 极巨化：未实装</span>
          <span className="caption">来源：{REGULATION.source}</span>
        </div>
        <div style={{ borderTop: '2px dashed var(--ink-2)', paddingTop: 10 }}>
          <div className="row" style={{ gap: 6, marginBottom: 6 }}>
            <Sparkles size={14} color="var(--gold)" />
            <b style={{ fontSize: 12 }}>{BALANCE_PATCH_LOG.version} 平衡调整</b>
            <span className="muted" style={{ fontSize: 10 }}>· {BALANCE_PATCH_LOG.scope}</span>
          </div>
          <div className="grid-3" style={{ gap: 10, fontSize: 10 }}>
            <div><div style={{ fontWeight: 900, color: 'var(--mint-deep)', marginBottom: 3 }}>招式</div>
              {BALANCE_PATCH_LOG.moves.map(m => <div key={m} className="muted" style={{ lineHeight: 1.7 }}>• {m}</div>)}</div>
            <div><div style={{ fontWeight: 900, color: 'var(--mint-deep)', marginBottom: 3 }}>特性</div>
              {BALANCE_PATCH_LOG.abilities.map(m => <div key={m} className="muted" style={{ lineHeight: 1.7 }}>• {m}</div>)}</div>
            <div><div style={{ fontWeight: 900, color: 'var(--mint-deep)', marginBottom: 3 }}>新增学习招式</div>
              {BALANCE_PATCH_LOG.learnsets.map(m => <div key={m} className="muted" style={{ lineHeight: 1.7 }}>• {m}</div>)}</div>
          </div>
        </div>
      </div>

      <div className="row muted" style={{ gap: 6 }}><Info size={12} /> 环境数据为 Pikalytics Reg M-D 2026-12-18 离线快照；规则与平衡更新依据官方 2026-12-02 公告；点任意宝可梦可进入图鉴与伤害计算。</div>
    </div>
  );
}
