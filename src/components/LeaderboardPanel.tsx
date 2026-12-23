import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { ChevronDown, ChevronUp, ExternalLink, Info, Upload, Swords, Layers } from 'lucide-react';
import { LEADERBOARD, POKEMON_BY_NAME, LeaderboardTeam, LeaderboardMon } from '../data';
import { rankedTeams, archetypeOptions, heatScore, toTeamSlots, SortKey } from '../engine/leaderboard';
import { PokeAvatar, RippleButton, TypeBadge, TiltCard } from './ui';

export function LeaderboardPanel({
  onImportTeam, onCalc, onDex,
}: {
  onImportTeam: (slots: ReturnType<typeof toTeamSlots>) => void;
  onCalc: (name: string) => void;
  onDex: (name: string) => void;
}) {
  const [sort, setSort] = useState<SortKey>('rank');
  const [arch, setArch] = useState<string>('全部');
  const [openRank, setOpenRank] = useState<number | null>(1);

  const options = archetypeOptions();
  const teams = useMemo(() => rankedTeams(sort, arch), [sort, arch]);

  const toggle = (rank: number) => setOpenRank(r => r === rank ? null : rank);

  return (
    <div className="stack">
      <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
        <div>
          <span className="pill"><span className="dot" /> 05 / 热门配队 · {LEADERBOARD.teams.length} 支真实高分队伍</span>
          <h1 className="outline-title mint" style={{ fontSize: 'clamp(24px, 4.5vw, 36px)', margin: '9px 0 4px' }}>
            照着榜单抄作业
          </h1>
          <div className="muted">Pikalytics Top Teams · Limitless 公开队伍表 · 更新 {LEADERBOARD.updated} · 从高到低排序，点击展开逐只配置</div>
        </div>
        <span className="caption">离线快照 · 非实时</span>
      </div>

      {/* 体系占比 */}
      <div className="card card-pad">
        <div className="card-head">
          <div className="card-title"><Layers size={15} /> 主流体系占比</div>
          <span className="muted">Pikalytics Top Archetypes · 占比可重叠（一支队伍可兼具多种体系）</span>
        </div>
        <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
          {LEADERBOARD.archetypes.map(a => <RippleButton key={a.en} xs
            active={arch === a.name} onClick={() => setArch(arch === a.name ? '全部' : a.name)}>
            {a.name} <b className="tabular" style={{ color: 'var(--mint-deep)' }}>{a.share}%</b>
            <span className="muted" style={{ fontSize: 9 }}>({a.teams} 队)</span>
          </RippleButton>)}
        </div>
      </div>

      {/* 排序与筛选 */}
      <div className="card card-pad" style={{ padding: '10px 14px' }}>
        <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
          <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
            <span className="caption">排序</span>
            <RippleButton xs active={sort === 'rank'} onClick={() => setSort('rank')}>榜单热度</RippleButton>
            <RippleButton xs active={sort === 'winRate'} onClick={() => setSort('winRate')}>胜率</RippleButton>
          </div>
          <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
            <span className="caption">体系</span>
            {options.map(o => <RippleButton key={o} xs active={arch === o} onClick={() => setArch(o)}>{o}</RippleButton>)}
          </div>
        </div>
      </div>

      {/* 口径说明 */}
      <div className="row" style={{ gap: 6, alignItems: 'flex-start' }}>
        <Info size={13} color="var(--mint-deep)" style={{ flexShrink: 0, marginTop: 2 }} />
        <div className="muted" style={{ fontSize: 10, lineHeight: 1.7 }}>
          <b>口径透明</b>：每只精灵的 <b>道具 / 特性 / 性格 / 4 招</b> 来自 Limitless 选手公开队伍表（真实实测）；
          <b>SP 点数</b> 因赛事公开表按规则不披露个人加点，展示 Pikalytics 该宝可梦的「环境主流 SP 分配」作为参考（附占比），非该选手实际点数。
          「导入队伍工坊」可一键载入编辑，SP 可按此参考微调。
        </div>
      </div>

      {/* 排行榜主体 */}
      <div className="stack" style={{ gap: 10 }}>
        {teams.map((t, idx) => {
          const isOpen = openRank === t.rank;
          const heat = heatScore(t);
          return (
            <TiltCard key={`${t.rank}-${t.player}`}>
              <div className="card card-pad" style={{ padding: isOpen ? '14px 16px' : '11px 14px' }}>
                {/* 榜单行 */}
                <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', gap: 10, cursor: 'pointer' }}
                  onClick={() => toggle(t.rank)}>
                  <div className="row" style={{ gap: 10, alignItems: 'center', minWidth: 0 }}>
                    <div style={{
                      width: 34, height: 34, borderRadius: 9, flexShrink: 0,
                      display: 'grid', placeItems: 'center', fontWeight: 900,
                      fontFamily: 'var(--font-display)', fontSize: 16,
                      background: idx < 3 ? 'var(--gold)' : 'var(--ink)',
                      color: idx < 3 ? 'var(--ink)' : '#fff',
                    }}>{idx + 1}</div>
                    <div style={{ minWidth: 0 }}>
                      <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
                        <b style={{ fontSize: 14 }}>{t.player}</b>
                        <span className="tabular" style={{ fontWeight: 900, color: 'var(--mint-deep)', fontSize: 13 }}>{t.record}</span>
                        <span className="pill" style={{ fontSize: 9, padding: '1px 6px' }}>{t.archetypeZh}</span>
                      </div>
                      <div className="muted" style={{ fontSize: 10, marginTop: 2 }}>{t.event} · 胜率 <b className="tabular">{t.winRate}%</b> · 热度 <b className="tabular">{heat}</b></div>
                    </div>
                  </div>
                  <div className="row" style={{ gap: 3, flexShrink: 0 }}>
                    {t.pokemon.map((m, i) => <PokeAvatar key={i} pokemon={POKEMON_BY_NAME[m.name]} size={26} />)}
                    {isOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                  </div>
                </div>

                {/* 6 只精灵名速览（收起时） */}
                {!isOpen && <div className="row" style={{ gap: 4, flexWrap: 'wrap', marginTop: 8 }}>
                  {t.pokemon.map((m, i) => <span key={i} className="caption" style={{ padding: '1px 6px', borderRadius: 6, background: 'rgba(35,24,63,.06)' }}>{m.name}</span>)}
                </div>}

                {/* 展开：逐只完整配置 */}
                {isOpen && <motion.div initial={false} animate={{ opacity: 1 }} style={{ marginTop: 12 }}>
                  <div className="row" style={{ justifyContent: 'space-between', marginBottom: 10, flexWrap: 'wrap', gap: 6 }}>
                    <div className="muted" style={{ fontSize: 10 }}>逐只配置 · 道具/特性/性格/招式为真实实测，SP 为环境主流参考</div>
                    <div className="row" style={{ gap: 6 }}>
                      <RippleButton xs mint onClick={() => onImportTeam(toTeamSlots(t))}><Upload size={12} /> 导入队伍工坊</RippleButton>
                      <a href={t.source} target="_blank" rel="noreferrer" className="btn sm ink" style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                        <ExternalLink size={11} /> 原始队伍表
                      </a>
                    </div>
                  </div>
                  <div className="grid-2" style={{ gap: 8 }}>
                    {t.pokemon.map((m, i) => <MonCard key={i} m={m} onCalc={onCalc} onDex={onDex} />)}
                  </div>
                </motion.div>}
              </div>
            </TiltCard>
          );
        })}
      </div>
    </div>
  );
}

function MonCard({ m, onCalc, onDex }: { m: LeaderboardMon; onCalc: (n: string) => void; onDex: (n: string) => void }) {
  const p = POKEMON_BY_NAME[m.name];
  return (
    <div style={{ border: '1.8px solid var(--ink)', borderRadius: 10, padding: '10px 12px', background: '#fffdf6' }}>
      <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', gap: 6, marginBottom: 7 }}>
        <div className="row" style={{ gap: 6, alignItems: 'center' }}>
          <PokeAvatar pokemon={p} size={30} />
          <div>
            <div className="row" style={{ gap: 4 }}>
              <b style={{ fontSize: 13 }}>{m.name}</b>
              {m.isMega && <span className="pill" style={{ fontSize: 8, padding: '1px 5px', background: 'var(--gold)' }}>MEGA</span>}
            </div>
            <div className="row" style={{ gap: 2 }}>{p?.types.map(t => <TypeBadge key={t} type={t} small />)}</div>
          </div>
        </div>
        <div className="row" style={{ gap: 3 }}>
          <RippleButton xs onClick={() => onDex(m.name)}>图鉴</RippleButton>
          <RippleButton xs onClick={() => onCalc(m.name)}><Swords size={10} /> 计算</RippleButton>
        </div>
      </div>

      <div className="row" style={{ gap: 5, flexWrap: 'wrap', fontSize: 10, marginBottom: 7 }}>
        <span className="caption" style={{ padding: '2px 7px', borderRadius: 6, background: 'rgba(92,232,188,.18)', fontWeight: 700 }}>道具 {m.item}</span>
        <span className="caption" style={{ padding: '2px 7px', borderRadius: 6, background: 'rgba(35,24,63,.07)' }}>特性 {m.ability}</span>
        <span className="caption" style={{ padding: '2px 7px', borderRadius: 6, background: 'rgba(35,24,63,.07)' }}>性格 {m.nature}</span>
      </div>

      <div style={{ marginBottom: 6 }}>
        <div className="caption" style={{ marginBottom: 3, fontWeight: 800 }}>携带技能</div>
        <div className="row" style={{ gap: 4, flexWrap: 'wrap' }}>
          {m.moves.map((mv, j) => <span key={j} style={{ fontSize: 10, fontWeight: 700, padding: '2px 7px', borderRadius: 6, border: '1.2px solid var(--ink)', background: '#fff' }}>{mv}</span>)}
        </div>
      </div>

      <div className="row" style={{ gap: 5, alignItems: 'center' }}>
        <span className="caption" style={{ fontWeight: 800 }}>SP 参考</span>
        <span className="tabular" style={{ fontSize: 11, fontWeight: 800, color: 'var(--mint-deep)' }}>{m.sp}</span>
        {m.spShare != null && <span className="muted" style={{ fontSize: 9 }}>({m.spShare}% 主流)</span>}
      </div>
    </div>
  );
}
