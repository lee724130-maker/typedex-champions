import { POKEMON_BY_NAME, CHAMPIONS_ROSTER, getMove } from '../data';
import { TYPE_META } from '../data/typesColor';
import { TeamSlot } from './team';
import { STAT_LABEL, STAT_KEYS, spTotal } from './sp';

/** XML 文本转义，避免招式/道具名中的特殊字符破坏 SVG */
const esc = (s: string) => String(s ?? '').replace(/[&<>"']/g, c =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[c] || c);

/** 生成 TypeDex 队伍分享卡片（纯 SVG 字符串，无外部依赖，可离线渲染/下载/转 PNG） */
export function buildShareCardSvg(teamName: string, slots: TeamSlot[], date = new Date().toISOString().slice(0, 10)): string {
  const W = 760;
  const titleH = 132;
  const cardH = 152;
  const gap = 12;
  const footH = 66;
  const H = titleH + slots.length * (cardH + gap) + footH + 12;

  const parts: string[] = [];
  parts.push(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">`);
  parts.push(`<defs>
    <pattern id="stripes" width="20" height="20" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
      <rect width="20" height="20" fill="#FBF3DC"/><rect width="8" height="20" fill="#F5E7C0"/>
    </pattern>
    <linearGradient id="head" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#2B1D4E"/><stop offset="1" stop-color="#3A2768"/>
    </linearGradient>
  </defs>`);
  // 背景 + 深紫标题栏
  parts.push(`<rect width="${W}" height="${H}" fill="url(#stripes)"/>`);
  parts.push(`<rect width="${W}" height="${titleH}" fill="url(#head)"/>`);
  parts.push(`<text x="34" y="42" fill="#5EEAD4" font-size="13" font-weight="800" letter-spacing="2" font-family="system-ui,'Microsoft YaHei',sans-serif">TYPEDEX · POKÉMON CHAMPIONS</text>`);
  parts.push(`<text x="34" y="86" fill="#FFFDF6" font-size="32" font-weight="900" font-family="system-ui,'Microsoft YaHei',sans-serif">${esc(teamName || '我的队伍')}</text>`);
  parts.push(`<text x="34" y="114" fill="#C9BCE8" font-size="13" font-family="system-ui,'Microsoft YaHei',sans-serif">Reg M-D · Ver.1.3.0 · 66 SP 制 · Lv50 / IV31</text>`);
  parts.push(`<rect x="${W - 168}" y="34" width="134" height="34" rx="17" fill="rgba(94,234,212,.16)" stroke="#5EEAD4" stroke-width="1.5"/>`);
  parts.push(`<text x="${W - 101}" y="56" text-anchor="middle" fill="#5EEAD4" font-size="14" font-weight="800" font-family="system-ui,'Microsoft YaHei',sans-serif">${esc(date)}</text>`);

  slots.forEach((s, i) => {
    const p = POKEMON_BY_NAME[s.name] || CHAMPIONS_ROSTER[0];
    const x = 24;
    const y = titleH + 10 + i * (cardH + gap);
    const used = spTotal(s.sp);
    // 卡片底
    parts.push(`<rect x="${x}" y="${y}" width="${W - 48}" height="${cardH}" rx="14" fill="#FFFDF6" stroke="#23183F" stroke-width="2.2"/>`);
    // 序号圆
    parts.push(`<circle cx="${x + 32}" cy="${y + 30}" r="16" fill="#23183F"/>`);
    parts.push(`<text x="${x + 32}" y="${y + 35}" text-anchor="middle" fill="#5EEAD4" font-size="14" font-weight="900" font-family="system-ui,sans-serif">${i + 1}</text>`);
    // 名字
    parts.push(`<text x="${x + 60}" y="${y + 37}" fill="#23183F" font-size="23" font-weight="900" font-family="system-ui,'Microsoft YaHei',sans-serif">${esc(s.name)}</text>`);
    // 属性徽章
    let tx = x + 62 + s.name.length * 24;
    (p?.types || []).forEach(t => {
      const m = TYPE_META[t] || { color: '#ccc', text: '#222' };
      const bw = 40;
      parts.push(`<rect x="${tx}" y="${y + 18}" width="${bw}" height="22" rx="6" fill="${m.color}"/>`);
      parts.push(`<text x="${tx + bw / 2}" y="${y + 33}" text-anchor="middle" fill="${m.text}" font-size="12" font-weight="800" font-family="system-ui,'Microsoft YaHei',sans-serif">${esc(t)}</text>`);
      tx += bw + 6;
    });
    // 道具（右上）
    if (s.item && s.item !== '无道具') {
      parts.push(`<rect x="${W - 48 - 152}" y="${y + 15}" width="140" height="26" rx="13" fill="#F5E7C0" stroke="#C9A227" stroke-width="1"/>`);
      parts.push(`<text x="${W - 48 - 82}" y="${y + 33}" text-anchor="middle" fill="#5B4300" font-size="12" font-weight="800" font-family="system-ui,'Microsoft YaHei',sans-serif">${esc(s.item)}</text>`);
    }
    // 特性 · 性格
    parts.push(`<text x="${x + 60}" y="${y + 66}" fill="#5B4A86" font-size="12" font-weight="700" font-family="system-ui,'Microsoft YaHei',sans-serif">特性 ${esc(s.ability || p?.abilities?.[0] || '—')}  ·  性格 ${esc(s.nature)}</text>`);
    // SP 分配
    const spText = STAT_KEYS.filter(k => s.sp[k] > 0)
      .map(k => `${STAT_LABEL[k]}${s.sp[k]}`).join(' / ') || '无分配';
    parts.push(`<text x="${x + 20}" y="${y + 92}" fill="#23183F" font-size="11" font-family="system-ui,'Microsoft YaHei',sans-serif">SP ${esc(spText)}  ·  Σ ${used}/66</text>`);
    // 4 招胶囊
    let mx = x + 20;
    (s.moves || []).slice(0, 4).forEach(mv => {
      const el = getMove(mv);
      const color = el ? (TYPE_META[el.type]?.color || '#A8A77A') : '#A8A77A';
      const fg = el ? (TYPE_META[el.type]?.text || '#222') : '#222';
      const bw = Math.max(76, mv.length * 13 + 22);
      parts.push(`<rect x="${mx}" y="${y + 105}" width="${bw}" height="30" rx="8" fill="${color}"/>`);
      parts.push(`<text x="${mx + bw / 2}" y="${y + 125}" text-anchor="middle" fill="${fg}" font-size="12" font-weight="800" font-family="system-ui,'Microsoft YaHei',sans-serif">${esc(mv)}</text>`);
      mx += bw + 8;
    });
  });

  // 页脚口径
  const fy = H - footH + 12;
  parts.push(`<rect x="24" y="${fy - 10}" width="${W - 48}" height="1.5" fill="#C9BCE8"/>`);
  parts.push(`<text x="24" y="${fy + 16}" fill="#5B4A86" font-size="11" font-family="system-ui,'Microsoft YaHei',sans-serif">TypeDex · 弱点图鉴 — 宝可梦双打对战助手 · 数据源：PokeAPI / pokemon-champions-data / Pikalytics</text>`);
  parts.push(`<text x="24" y="${fy + 36}" fill="#8B7BB0" font-size="10" font-family="system-ui,'Microsoft YaHei',sans-serif">官方精确 66 SP 公式（1 SP = +1，HP=Base+SP+75）· 与 Nintendo / Game Freak / TPC 无关</text>`);
  parts.push('</svg>');
  return parts.join('');
}

/** 触发浏览器下载（SVG 或转 PNG），纯前端离线可用 */
export function downloadShareCard(svg: string, filename: string, format: 'svg' | 'png' = 'png'): Promise<void> {
  if (format === 'svg') {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }));
    a.download = `${filename}.svg`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    return Promise.resolve();
  }
  return new Promise((resolve, reject) => {
    const img = new Image();
    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    img.onload = () => {
      const canvas = document.createElement('canvas');
      const scale = 2;
      canvas.width = img.width * scale;
      canvas.height = img.height * scale;
      const ctx = canvas.getContext('2d');
      if (!ctx) { URL.revokeObjectURL(url); return reject(new Error('canvas unavailable')); }
      ctx.scale(scale, scale);
      ctx.drawImage(img, 0, 0);
      URL.revokeObjectURL(url);
      canvas.toBlob(png => {
        if (!png) return reject(new Error('png encode failed'));
        const a = document.createElement('a');
        a.href = URL.createObjectURL(png);
        a.download = `${filename}.png`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
        resolve();
      }, 'image/png');
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('svg render failed')); };
    img.src = url;
  });
}
