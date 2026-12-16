import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import crypto from 'node:crypto';
import sharp from 'sharp';
import subsetFont from 'subset-font';
import * as simpleIcons from 'simple-icons';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..');
const cardsDir = path.join(__dirname, 'cards');
const config = JSON.parse(await fs.readFile(path.join(__dirname, 'config.json'), 'utf8'));
const todayIso = new Date().toISOString().slice(0, 10);

const PALETTES = {
  light: {
    theme: 'light',
    card: '#FBF3EC',
    border: '#EAD3CC',
    text: '#1E0B0C',
    secondary: '#7A5E5A',
    shades: ['#F1E2DD', '#F7C6BF', '#F08A80', '#E1141A', '#9A0B10'],
    accent: '#E1141A',
    photo: ['#FBE7E2', '#F7C6BF', '#F49F97', '#EE7A70', '#E9584E', '#E1141A', '#9A0B10'],
    langColors: ['#9A0B10', '#E1141A', '#F08A80', '#7A5E5A', '#F7C6BF'],
  },
  dark: {
    theme: 'dark',
    card: '#140A0B',
    border: '#2E1A1C',
    text: '#FBF3EC',
    secondary: '#A98F8B',
    shades: ['#24100F', '#5A0D12', '#9A1218', '#E1141A', '#FF5A5E'],
    accent: '#FF5A5E',
    photo: ['#3A1114', '#5A0D12', '#7A0F16', '#9A1218', '#C4131B', '#E1141A', '#FF5A5E'],
    langColors: ['#FF5A5E', '#E1141A', '#9A1218', '#A98F8B', '#5A0D12'],
  },
};

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const BASE_CSS = `
text{font-family:'JBMono',monospace}
.pop{animation:pop 12s linear infinite both;transform-box:fill-box;transform-origin:center}
.nameIn{animation:nameIn 12s linear infinite both;transform-box:fill-box;transform-origin:center}
.streakIn{animation:streakIn 12s linear infinite both;transform-box:fill-box;transform-origin:center}
.flip{animation:flip 12s linear infinite both;transform-box:view-box}
.drop{animation:drop 12s linear infinite both;transform-box:fill-box;transform-origin:center}
.rise{animation:rise 12s linear infinite both}
.fillIn{animation:fillIn 12s linear infinite both}
.fade{animation:fade 12s linear infinite both}
.draw{animation:draw 12s linear infinite both}
.sweep{animation:sweep 12s linear infinite both}
@keyframes pop{0%{opacity:0;transform:scale(0)}2.4%{opacity:1;transform:scale(1)}84%{opacity:1;transform:scale(1)}90%{opacity:0;transform:scale(0)}100%{opacity:0;transform:scale(0)}}
@keyframes nameIn{0%{opacity:0;transform:scale(.15)}1.6%{opacity:1;transform:scale(1)}84%{opacity:1;transform:scale(1)}90%{opacity:0;transform:scale(.15)}100%{opacity:0;transform:scale(.15)}}
@keyframes streakIn{0%{opacity:0;transform:scale(.2)}1.2%{opacity:1;transform:scale(1)}84%{opacity:1;transform:scale(1)}90%{opacity:0;transform:scale(.2)}100%{opacity:0;transform:scale(.2)}}
@keyframes flip{0%{opacity:0;transform:scaleX(0)}2.2%{opacity:1;transform:scaleX(1)}84%{opacity:1;transform:scaleX(1)}90%{opacity:0;transform:scaleX(0)}100%{opacity:0;transform:scaleX(0)}}
@keyframes drop{0%{opacity:0;transform:translateY(-42px) scale(.92)}2.6%{opacity:1;transform:translateY(0) scale(1)}84%{opacity:1;transform:translateY(0) scale(1)}90%{opacity:0;transform:translateY(-18px) scale(.96)}100%{opacity:0;transform:translateY(-18px) scale(.96)}}
@keyframes rise{0%{opacity:0;transform:translateY(10px)}2.4%{opacity:1;transform:translateY(0)}84%{opacity:1;transform:translateY(0)}90%{opacity:0;transform:translateY(10px)}100%{opacity:0;transform:translateY(10px)}}
@keyframes fillIn{0%{opacity:0}2%{opacity:1}84%{opacity:1}90%{opacity:0}100%{opacity:0}}
@keyframes fade{0%{opacity:0}2%{opacity:1}84%{opacity:1}90%{opacity:0}100%{opacity:0}}
@keyframes draw{0%{stroke-dashoffset:1}14%{stroke-dashoffset:0}84%{stroke-dashoffset:0}90%{stroke-dashoffset:1}100%{stroke-dashoffset:1}}
@keyframes sweep{0%,16%{transform:translateX(0);opacity:0}17%{opacity:.8}27%{transform:translateX(900px);opacity:0}100%{transform:translateX(900px);opacity:0}}
@media (prefers-reduced-motion: reduce){
 .pop,.nameIn,.streakIn,.flip,.drop,.rise,.fillIn,.fade,.draw{animation:none!important;opacity:1!important;transform:none!important;stroke-dashoffset:0!important}
 .sweep{animation:none!important;display:none!important}
}
`;

const GLYPHS = {
  ' ': ['00000', '00000', '00000', '00000', '00000', '00000', '00000'],
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  C: ['01110', '10001', '10000', '10000', '10000', '10001', '01110'],
  D: ['11110', '10001', '10001', '10001', '10001', '10001', '11110'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  F: ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
  G: ['01110', '10001', '10000', '10111', '10001', '10001', '01110'],
  H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  I: ['01110', '00100', '00100', '00100', '00100', '00100', '01110'],
  J: ['00111', '00010', '00010', '00010', '00010', '10010', '01100'],
  K: ['10001', '10010', '10100', '11000', '10100', '10010', '10001'],
  L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
  M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
  N: ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
  O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
  Q: ['01110', '10001', '10001', '10001', '10101', '10010', '01101'],
  R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
  S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
  T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
  V: ['10001', '10001', '10001', '10001', '10001', '01010', '00100'],
  W: ['10001', '10001', '10001', '10101', '10101', '10101', '01010'],
  X: ['10001', '10001', '01010', '00100', '01010', '10001', '10001'],
  Y: ['10001', '10001', '01010', '00100', '00100', '00100', '00100'],
  Z: ['11111', '00001', '00010', '00100', '01000', '10000', '11111'],
  0: ['01110', '10001', '10011', '10101', '11001', '10001', '01110'],
  1: ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  2: ['01110', '10001', '00001', '00010', '00100', '01000', '11111'],
  3: ['11111', '00010', '00100', '00010', '00001', '10001', '01110'],
  4: ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
  5: ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
  6: ['00110', '01000', '10000', '11110', '10001', '10001', '01110'],
  7: ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  8: ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
  9: ['01110', '10001', '10001', '01111', '00001', '00010', '01100'],
};

const LANG_HEX = {
  Python: '#3572A5',
  HTML: '#E34C26',
  JavaScript: '#F1E05A',
  TypeScript: '#3178C6',
  Go: '#00ADD8',
  Shell: '#89E051',
  YAML: '#CB171E',
  C: '#555555',
  'C++': '#F34B7D',
  Rust: '#DEA584',
  Java: '#B07219',
  Ruby: '#701516',
  PHP: '#4F5D95',
  CSS: '#663399',
  Dockerfile: '#384D54',
  Makefile: '#427819',
};

const CUSTOM_ICONS = {
  nmap: (c) =>
    `<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4.2"/><circle cx="12" cy="12" r="1" fill="${c}" stroke="none"/><path d="M12 3v4M12 17v4M3 12h4M17 12h4"/>`,
  ffuf: () => `<path d="M4 6l7 6-7 6"/><path d="M12 6l7 6-7 6"/>`,
  repo: () => `<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M3 9h18"/><path d="M9 9v11"/>`,
  fallback: () => `<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M8 12h8M12 8v8"/>`,
};

const R = (v) => Math.round(v * 100) / 100;
const clamp = (v, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));
const esc = (s) =>
  String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');

function hashSeed(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash7(str) {
  return crypto.createHash('sha1').update(str).digest('hex').slice(0, 7);
}

function hexLum(hex) {
  const clean = String(hex).replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const nums = [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16) / 255);
  const lin = nums.map((v) => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)));
  return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
}

function contrastRatio(a, b) {
  const l1 = hexLum(a);
  const l2 = hexLum(b);
  const hi = Math.max(l1, l2);
  const lo = Math.min(l1, l2);
  return (hi + 0.05) / (lo + 0.05);
}

class Chars {
  constructor() {
    this.set = new Set();
  }
  add(s) {
    for (const ch of String(s)) {
      if (ch !== '\n' && ch !== '\r' && ch !== '\t') this.set.add(ch);
    }
  }
  toString() {
    const s = [...this.set].sort().join('');
    return s || ' ';
  }
}

function T(chars, x, y, str, opts = {}) {
  const { size = 16, weight = 400, fill = '#000', anchor = 'start', spacing = 0 } = opts;
  chars.add(str);
  let attrs = `x="${R(x)}" y="${R(y)}" font-size="${size}" font-weight="${weight}" fill="${fill}"`;
  if (anchor !== 'start') attrs += ` text-anchor="${anchor}"`;
  if (spacing) attrs += ` letter-spacing="${spacing}"`;
  return `<text ${attrs}>${esc(str)}</text>`;
}

function wrapText(text, maxChars, maxLines) {
  const words = String(text).trim().split(/\s+/).filter(Boolean);
  const lines = [];
  let cur = '';
  for (const word of words) {
    const candidate = cur ? `${cur} ${word}` : word;
    if (candidate.length <= maxChars) {
      cur = candidate;
    } else {
      if (cur) lines.push(cur);
      let w = word;
      while (w.length > maxChars) {
        lines.push(w.slice(0, maxChars));
        w = w.slice(maxChars);
      }
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  if (lines.length > maxLines) {
    const kept = lines.slice(0, maxLines);
    let last = kept[maxLines - 1];
    if (last.length > maxChars - 3) last = last.slice(0, maxChars - 3);
    kept[maxLines - 1] = last.replace(/[\s,;:.]+$/, '') + '...';
    return kept;
  }
  return lines;
}

function frame(w, h, palette) {
  return `<rect x="1" y="1" width="${w - 2}" height="${h - 2}" rx="24" fill="${palette.card}" stroke="${palette.border}" stroke-width="2"/>`;
}

function heading(chars, x, y, label, palette) {
  const text = label.toUpperCase();
  chars.add(text);
  return (
    `<rect x="${x}" y="${y - 11}" width="10" height="10" rx="2" fill="${palette.accent}"/>` +
    `<text x="${x + 18}" y="${y}" font-size="14" font-weight="700" fill="${palette.secondary}" letter-spacing="2">${esc(text)}</text>`
  );
}

function sampleBadge(chars, cardW, palette) {
  const label = 'Sample data';
  chars.add(label);
  const w = 104;
  const h = 24;
  const x = cardW - 36 - w;
  const y = 26;
  return (
    `<g><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${h / 2}" fill="${palette.shades[0]}" stroke="${palette.border}"/>` +
    `<text x="${R(x + w / 2)}" y="${y + 16}" font-size="11.5" fill="${palette.secondary}" text-anchor="middle">${esc(label)}</text></g>`
  );
}

function iconSvg(slug, x, y, size, palette) {
  const custom = CUSTOM_ICONS[slug];
  if (custom) {
    return `<svg x="${R(x)}" y="${R(y)}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${palette.accent}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${custom(palette.accent)}</svg>`;
  }
  const key = 'si' + slug.charAt(0).toUpperCase() + slug.slice(1);
  const icon = simpleIcons[key];
  if (!icon) {
    return `<svg x="${R(x)}" y="${R(y)}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${palette.accent}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${CUSTOM_ICONS.fallback()}</svg>`;
  }
  const brand = `#${icon.hex}`;
  const fill = contrastRatio(brand, palette.card) >= 2.0 ? brand : palette.text;
  return `<svg x="${R(x)}" y="${R(y)}" width="${size}" height="${size}" viewBox="0 0 24 24"><path d="${icon.path}" fill="${fill}"/></svg>`;
}

function languageColor(lang, palette) {
  const hex = LANG_HEX[lang];
  if (!hex) return palette.secondary;
  return contrastRatio(hex, palette.card) >= 2.0 ? hex : palette.accent;
}

// ---- data resolution ----

async function loadPhotoGrid() {
  const avatarPath = path.join(__dirname, 'avatar.jpg');
  const meta = await sharp(avatarPath).metadata();
  const short = Math.min(meta.width || 1, meta.height || 1);
  const side = Math.max(1, Math.round(short * 0.68));
  const left = Math.max(0, Math.round((meta.width - side) / 2));
  const top = Math.max(0, Math.round((meta.height - side) * 0.02));
  const { data, info } = await sharp(avatarPath)
    .extract({ left, top, width: side, height: side })
    .sharpen({ sigma: 1.0 })
    .resize(40, 40, { fit: 'fill' })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const channels = info.channels;
  const pixels = [];
  for (let y = 0; y < 40; y++) {
    const row = [];
    for (let x = 0; x < 40; x++) {
      const i = (y * 40 + x) * channels;
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      row.push({
        lum: (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255,
        r,
        g,
        b,
      });
    }
    pixels.push(row);
  }

  const inHead = (x, y) => ((x - 20) / 12.8) ** 2 + ((y - 17) / 15.7) ** 2 <= 1;
  const inShoulder = (x, y) => y >= 28 && Math.abs(x - 20) <= Math.min(19.5, 7 + (y - 28) * 1.7);
  const inside = (x, y) => inHead(x, y) || inShoulder(x, y);
  const isBg = (p) => p.b > p.r * 1.18 && p.b > p.g * 1.05 && p.b > 60;

  const values = [];
  for (let y = 0; y < 40; y++) {
    for (let x = 0; x < 40; x++) {
      if (inside(x, y) && !isBg(pixels[y][x])) values.push(pixels[y][x].lum);
    }
  }
  const sorted = [...values].sort((a, b) => a - b);
  const lo = sorted.length ? sorted[Math.floor(sorted.length * 0.03)] : 0;
  const hi = sorted.length ? sorted[Math.floor(sorted.length * 0.97)] : 1;
  const span = hi - lo || 1;

  let lumGrid = [];
  for (let y = 0; y < 40; y++) {
    const row = [];
    for (let x = 0; x < 40; x++) {
      const p = pixels[y][x];
      if (!inside(x, y) || isBg(p)) {
        row.push(-1);
      } else {
        row.push(clamp((p.lum - lo) / span));
      }
    }
    lumGrid.push(row);
  }

  const amount = 0.9;
  const sharpened = [];
  for (let y = 0; y < 40; y++) {
    const row = [];
    for (let x = 0; x < 40; x++) {
      if (lumGrid[y][x] < 0) {
        row.push(-1);
        continue;
      }
      let sum = 0;
      let count = 0;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const yy = y + dy;
          const xx = x + dx;
          if (yy < 0 || yy >= 40 || xx < 0 || xx >= 40) continue;
          const v = lumGrid[yy][xx];
          if (v < 0) continue;
          sum += v;
          count++;
        }
      }
      const blur = count ? sum / count : lumGrid[y][x];
      row.push(clamp(lumGrid[y][x] + amount * (lumGrid[y][x] - blur)));
    }
    sharpened.push(row);
  }
  return sharpened;
}


async function loadPhotoUri() {
  const avatarPath = path.join(__dirname, 'avatar.jpg');
  const buf = await sharp(avatarPath)
    .resize(360, 360, { fit: 'cover' })
    .jpeg({ quality: 86 })
    .toBuffer();
  return `data:image/jpeg;base64,${buf.toString('base64')}`;
}

function dateStr(ms) {
  return new Date(ms).toISOString().slice(0, 10);
}

function sampleCalendar() {
  const now = new Date();
  const todayMs = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const todayDow = new Date(todayMs).getUTCDay();
  const week0Sunday = todayMs - todayDow * 86400000 - 52 * 7 * 86400000;
  const rng = mulberry32(hashSeed('sample-calendar-' + config.username));
  const forcedLong = new Set();
  for (let i = 0; i < 14; i++) forcedLong.add(dateStr(todayMs - (63 - i) * 86400000));
  const forcedCurrent = new Set();
  for (let i = 0; i < 5; i++) forcedCurrent.add(dateStr(todayMs - i * 86400000));
  const weeks = [];
  for (let wi = 0; wi < 53; wi++) {
    const days = [];
    for (let wd = 0; wd < 7; wd++) {
      const ms = week0Sunday + (wi * 7 + wd) * 86400000;
      const date = dateStr(ms);
      let count = 0;
      if (ms <= todayMs) {
        if (forcedLong.has(date) || forcedCurrent.has(date)) {
          count = 2 + Math.floor(rng() * 6);
        } else {
          const weekendPenalty = wd === 0 || wd === 6 ? 0.55 : 1;
          count = rng() < 0.42 * weekendPenalty ? 1 + Math.floor(rng() * 8) : 0;
        }
      }
      days.push({ date, count, weekday: wd });
    }
    weeks.push({ days });
  }
  return weeks;
}

function computeStreaks(weeks, todayIsoValue) {
  const byDate = new Map();
  for (const wk of weeks) {
    for (const d of wk.days || []) {
      if (d && d.date) byDate.set(d.date, { date: d.date, count: d.count || 0 });
    }
  }
  const days = [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date));
  const ms = (s) => Date.parse(`${s}T00:00:00Z`);
  let longest = { length: 0, start: null, end: null, days: [] };
  let run = 0;
  let runStart = null;
  let runDays = [];
  let prevMs = null;
  for (const d of days) {
    if (d.count > 0) {
      if (run > 0 && prevMs !== null && ms(d.date) - prevMs === 86400000) {
        run++;
        runDays.push(d.date);
      } else {
        run = 1;
        runStart = d.date;
        runDays = [d.date];
      }
      if (run > longest.length) {
        longest = { length: run, start: runStart, end: d.date, days: [...runDays] };
      }
      prevMs = ms(d.date);
    } else {
      run = 0;
      runStart = null;
      runDays = [];
      prevMs = null;
    }
  }
  const past = days.filter((d) => d.date <= todayIsoValue);
  let i = past.length - 1;
  if (i >= 0 && past[i].date === todayIsoValue && past[i].count === 0) i--;
  const curDays = [];
  for (; i >= 0 && past[i].count > 0; i--) curDays.unshift(past[i].date);
  const current = curDays.length
    ? { length: curDays.length, start: curDays[0], end: curDays[curDays.length - 1], days: curDays }
    : { length: 0, start: null, end: null, days: [] };
  const total = days.reduce((s, d) => s + d.count, 0);
  return { total, current, longest };
}

function allocateLanguages(langs) {
  const total = langs.reduce((s, l) => s + (l.size || 0), 0);
  if (!total) return null;
  const sorted = [...langs].filter((l) => l.size > 0).sort((a, b) => b.size - a.size);
  const top = sorted.slice(0, 4).map((l) => ({ name: l.name, raw: (l.size / total) * 100 }));
  if (sorted.length > 4) {
    const rest = sorted.slice(4).reduce((s, l) => s + l.size, 0);
    top.push({ name: 'Other', raw: (rest / total) * 100 });
  }
  const floors = top.map((t) => Math.floor(t.raw));
  let rem = 100 - floors.reduce((a, b) => a + b, 0);
  const order = top.map((t, i) => ({ i, frac: t.raw - floors[i] })).sort((a, b) => b.frac - a.frac);
  for (let k = 0; k < rem; k++) floors[order[k % order.length].i]++;
  return top.map((t, i) => ({ name: t.name, pct: floors[i] })).filter((t) => t.pct > 0);
}

function fmtDate(iso, withYear = true) {
  const [y, m, d] = iso.split('-').map(Number);
  return `${MONTHS[m - 1]} ${d}${withYear ? `, ${y}` : ''}`;
}

function fmtRange(start, end) {
  if (!start || !end) return '';
  if (start === end) return fmtDate(start);
  if (start.slice(0, 4) === end.slice(0, 4)) {
    return `${fmtDate(start, false)} - ${fmtDate(end, false)}, ${end.slice(0, 4)}`;
  }
  return `${fmtDate(start)} - ${fmtDate(end)}`;
}

// ---- resolved state ----

let photoGrid = [];
let photoUri = '';
let statsData;
let languageInfo;
let streakInfo;

async function resolveData() {
  let fetched = null;
  try {
    fetched = JSON.parse(await fs.readFile(path.join(__dirname, 'data', 'github.json'), 'utf8'));
  } catch {
    fetched = null;
  }

  const hasFetched = Boolean(fetched);
  const statsSample = !hasFetched;
  statsData = hasFetched
    ? {
        commits: fetched.commits || 0,
        pullRequests: fetched.pullRequests || 0,
        issues: fetched.issues || 0,
        stars: fetched.stars || 0,
        repos: fetched.repos || 0,
        sample: false,
      }
    : { commits: 286, pullRequests: 24, issues: 11, stars: 47, repos: 8, sample: true };

  let langsList = hasFetched ? fetched.languages || [] : [];
  let languagesSample = !(langsList && langsList.length);
  let allocated = allocateLanguages(langsList);
  if (!allocated) {
    languagesSample = true;
    allocated = allocateLanguages([
      { name: 'Python', size: 62 },
      { name: 'JavaScript', size: 23 },
      { name: 'HTML', size: 9 },
      { name: 'Go', size: 6 },
    ]);
  }
  languageInfo = { list: allocated, sample: languagesSample };

  let weeks = hasFetched ? fetched.calendar?.weeks || [] : [];
  let streakSample = !(weeks && weeks.length);
  if (streakSample) weeks = sampleCalendar();
  const streaks = computeStreaks(weeks, todayIso);
  streakInfo = {
    weeks,
    sample: streakSample,
    total: streakSample ? streaks.total : fetched.totalContributions ?? streaks.total,
    current: streaks.current,
    longest: streaks.longest,
  };


  photoUri = await loadPhotoUri();
}

// ---- cards ----

function buildHeader(palette, chars) {
  const w = 1280;
  const h = 420;
  const parts = [frame(w, h, palette)];

  const photoClip = `photo-clip-${palette.theme}`;
  parts.push(
    `<defs><clipPath id="${photoClip}"><rect x="56" y="62" width="300" height="300" rx="20"/></clipPath></defs>`
  );
  parts.push(
    `<image x="56" y="62" width="300" height="300" xlink:href="${photoUri}" clip-path="url(#${photoClip})" preserveAspectRatio="xMidYMid slice"/>`
  );
  parts.push(
    `<rect x="56" y="62" width="300" height="300" rx="20" fill="none" stroke="${palette.border}" stroke-width="2"/>`
  );

  const name = String(config.name || config.username || '').toUpperCase();
  const letters = name.split('').map((ch) => GLYPHS[ch] || GLYPHS[' ']);
  const cols = Math.max(5, letters.length * 6 - 1);
  const rows = 7;
  const pitchN = 15;
  const sizeN = 12.5;
  const nx = 430;
  const ny = 132;
  const gridW = cols * pitchN - (pitchN - sizeN);
  const gridH = rows * pitchN - (pitchN - sizeN);

  const rng = mulberry32(hashSeed('name-' + config.username));
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const p = rng();
      const lvl = p < 0.45 ? 0 : p < 0.75 ? 1 : 2;
      const delay = (c * 0.015 + r * 0.004).toFixed(3);
      parts.push(
        `<rect x="${R(nx + c * pitchN)}" y="${R(ny + r * pitchN)}" width="${sizeN}" height="${sizeN}" rx="2.6" fill="${palette.shades[lvl]}" class="pop" style="animation-delay:${delay}s"/>`
      );
    }
  }

  letters.forEach((glyph, li) => {
    for (let r = 0; r < 7; r++) {
      const row = glyph[r];
      for (let c = 0; c < 5; c++) {
        if (row[c] === '1') {
          const col = li * 6 + c;
          const delay = (col * 0.045 + r * 0.006).toFixed(3);
          parts.push(
            `<rect x="${R(nx + col * pitchN)}" y="${R(ny + r * pitchN)}" width="${sizeN}" height="${sizeN}" rx="2.6" fill="${palette.accent}" class="nameIn" style="animation-delay:${delay}s"/>`
          );
        }
      }
    }
  });

  const clipId = `clip-${palette.theme}`;
  const gradId = `sweep-${palette.theme}`;
  parts.push(
    `<defs><linearGradient id="${gradId}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="0.5" stop-color="#fff" stop-opacity="0.8"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient><clipPath id="${clipId}"><rect x="${nx}" y="${ny}" width="${R(gridW)}" height="${R(gridH)}" rx="4"/></clipPath></defs>`
  );
  parts.push(
    `<g clip-path="url(#${clipId})"><rect class="sweep" x="${nx - 160}" y="${ny - 12}" width="160" height="${R(gridH + 24)}" fill="url(#${gradId})"/></g>`
  );

  parts.push(T(chars, nx, 292, config.role || '', { size: 26, weight: 700, fill: palette.text }));
  parts.push(T(chars, nx, 330, config.location || '', { size: 19, fill: palette.secondary }));
  return parts.join('\n');
}

function buildAbout(palette, chars) {
  const w = 1280;
  const h = 360;
  const parts = [frame(w, h, palette)];
  parts.push(
    `<rect x="24" y="24" width="1232" height="312" rx="16" fill="${palette.shades[0]}" fill-opacity="0.45" stroke="${palette.border}"/>`
  );
  parts.push(`<rect x="48" y="43" width="10" height="10" rx="2" fill="${palette.shades[2]}"/>`);
  parts.push(`<rect x="64" y="43" width="10" height="10" rx="2" fill="${palette.shades[3]}"/>`);
  parts.push(`<rect x="80" y="43" width="10" height="10" rx="2" fill="${palette.shades[1]}"/>`);
  parts.push(T(chars, 104, 54, 'git log --graph --oneline', { size: 15, fill: palette.secondary }));
  parts.push(T(chars, 1232, 54, 'main', { size: 15, fill: palette.secondary, anchor: 'end' }));
  parts.push(`<line x1="48" y1="72" x2="1232" y2="72" stroke="${palette.border}" stroke-width="1.5"/>`);

  const rows = (config.about || []).slice(0, 5);
  const firstY = 132;
  const gap = 56;
  const lastRowY = firstY + Math.max(0, rows.length - 1) * gap;
  parts.push(
    `<line x1="72" y1="${firstY - 7}" x2="72" y2="${lastRowY - 7}" stroke="${palette.secondary}" stroke-width="2" stroke-linecap="round" pathLength="1" stroke-dasharray="1" stroke-dashoffset="1" class="draw" opacity="0.55"/>`
  );

  rows.forEach((item, i) => {
    const rowY = firstY + i * gap;
    const delay = (0.35 + i * 0.42).toFixed(2);
    const hash = hash7(item.message || '');
    parts.push(`<g class="rise" style="animation-delay:${delay}s">`);
    parts.push(`<rect x="66" y="${rowY - 13}" width="12" height="12" rx="3" fill="${palette.accent}"/>`);
    parts.push(T(chars, 100, rowY, hash, { size: 17, fill: palette.secondary }));
    let msgX = 184;
    if (i === 0) {
      const deco = '(HEAD -> main)';
      const decoX = 181;
      parts.push(T(chars, decoX, rowY, deco, { size: 17, weight: 700, fill: palette.accent }));
      msgX = decoX + deco.length * 17 * 0.6 + 14;
    }
    parts.push(T(chars, msgX, rowY, item.message || '', { size: 21, weight: 700, fill: palette.text }));
    parts.push(T(chars, 1232, rowY, item.date || '', { size: 15, fill: palette.secondary, anchor: 'end' }));
    parts.push('</g>');
  });
  return parts.join('\n');
}

function buildStack(palette, chars) {
  const w = 1280;
  const h = 380;
  const parts = [frame(w, h, palette)];
  parts.push(heading(chars, 48, 58, 'STACK', palette));
  parts.push(T(chars, 1232, 58, `${config.stack.length} tools`, { size: 14, fill: palette.secondary, anchor: 'end' }));

  const cols = 8;
  const gap = 14;
  const marginX = 40;
  const tileW = (w - 2 * marginX - (cols - 1) * gap) / cols;
  const tileH = 124;
  const startY = 84;
  const rowGap = 16;
  (config.stack || []).slice(0, 16).forEach((tool, i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = marginX + col * (tileW + gap);
    const y = startY + row * (tileH + rowGap);
    const cx = x + tileW / 2;
    const cy = y + tileH / 2;
    const delay = (i * 0.09).toFixed(2);
    parts.push(`<g class="flip" style="animation-delay:${delay}s;transform-origin:${R(cx)}px ${R(cy)}px">`);
    parts.push(
      `<rect x="${R(x)}" y="${R(y)}" width="${R(tileW)}" height="${tileH}" rx="18" fill="${palette.shades[0]}" stroke="${palette.border}" stroke-width="1.5"/>`
    );
    parts.push(iconSvg(tool.icon, x + (tileW - 44) / 2, y + 22, 44, palette));
    parts.push(T(chars, cx, y + 96, tool.name, { size: 13.5, weight: 700, fill: palette.text, anchor: 'middle' }));
    parts.push('</g>');
  });
  return parts.join('\n');
}

function buildStats(palette, chars) {
  const w = 630;
  const h = 420;
  const parts = [frame(w, h, palette)];
  parts.push(heading(chars, 36, 54, 'STATS', palette));
  if (statsData.sample) parts.push(sampleBadge(chars, w, palette));

  const items = [
    ['commits', statsData.commits],
    ['PRs', statsData.pullRequests],
    ['issues', statsData.issues],
    ['stars', statsData.stars],
    ['repos', statsData.repos],
  ];
  const baseline = 342;
  const towerW = 58;
  const blockH = 12;
  const blockGap = 3;
  const pitch = blockH + blockGap;
  const maxBlocks = 12;
  const ref = Math.max(...items.map((it) => it[1]), 20);

  parts.push(`<line x1="36" y1="${baseline}" x2="594" y2="${baseline}" stroke="${palette.border}" stroke-width="1.5"/>`);
  const slot = (w - 72) / items.length;
  items.forEach(([label, value], ti) => {
    const cx = 36 + slot * (ti + 0.5);
    const blocks =
      value <= 0 ? 1 : Math.max(1, Math.round((Math.log10(value + 2) / Math.log10(ref + 2)) * maxBlocks));
    const muted = value <= 0;
    for (let b = 0; b < blocks; b++) {
      const by = baseline - (b + 1) * pitch + blockGap;
      const fill = muted ? palette.shades[1] : palette.shades[3];
      const delay = (0.12 + ti * 0.13 + b * 0.05).toFixed(3);
      parts.push(
        `<rect x="${R(cx - towerW / 2)}" y="${R(by)}" width="${towerW}" height="${blockH}" rx="3" fill="${fill}" class="drop" style="animation-delay:${delay}s"/>`
      );
    }
    const topY = baseline - blocks * pitch + blockGap;
    const numDelay = (0.12 + ti * 0.13 + blocks * 0.05 + 0.15).toFixed(3);
    parts.push(`<g class="fade" style="animation-delay:${numDelay}s">`);
    parts.push(
      T(chars, cx, topY - 12, value.toLocaleString('en-US'), {
        size: 22,
        weight: 700,
        fill: palette.text,
        anchor: 'middle',
      })
    );
    parts.push('</g>');
    parts.push(T(chars, cx, baseline + 28, label, { size: 14, weight: 700, fill: palette.secondary, anchor: 'middle' }));
  });
  return parts.join('\n');
}

function buildLanguages(palette, chars) {
  const w = 630;
  const h = 420;
  const parts = [frame(w, h, palette)];
  parts.push(heading(chars, 36, 54, 'LANGUAGES', palette));
  if (languageInfo.sample) parts.push(sampleBadge(chars, w, palette));

  const list = languageInfo.list;
  const colors = palette.langColors;
  const gridX = 40;
  const gridY = 92;
  const cell = 26;
  const gap = 5;
  const pitch = cell + gap;
  let idx = 0;
  for (let r = 0; r < 10; r++) {
    for (let c = 0; c < 10; c++) {
      let acc = 0;
      let li = 0;
      for (; li < list.length; li++) {
        acc += list[li].pct;
        if (idx < acc) break;
      }
      if (li >= list.length) li = list.length - 1;
      const fill = colors[li % colors.length];
      parts.push(
        `<rect x="${gridX + c * pitch}" y="${gridY + r * pitch}" width="${cell}" height="${cell}" rx="5" fill="${fill}" class="pop" style="animation-delay:${(idx * 0.024).toFixed(3)}s"/>`
      );
      idx++;
    }
  }

  let ly = 110;
  list.forEach((lang, li) => {
    const color = colors[li % colors.length];
    parts.push(`<rect x="380" y="${ly - 14}" width="14" height="14" rx="3" fill="${color}"/>`);
    parts.push(T(chars, 404, ly, lang.name, { size: 16, weight: 700, fill: palette.text }));
    parts.push(T(chars, 594, ly, `${lang.pct}%`, { size: 14, fill: palette.secondary, anchor: 'end' }));
    ly += 46;
  });
  parts.push(T(chars, 594, 396, '1 square = 1%', { size: 13, fill: palette.secondary, anchor: 'end' }));
  return parts.join('\n');
}

function buildStreak(palette, chars) {
  const w = 1280;
  const h = 420;
  const parts = [frame(w, h, palette)];
  parts.push(heading(chars, 48, 56, 'CONTRIBUTIONS', palette));
  if (streakInfo.sample) parts.push(sampleBadge(chars, w, palette));

  const weeks = streakInfo.weeks.slice(-53);
  const cell = 14;
  const gap = 3;
  const pitch = cell + gap;
  const x0 = 48;
  const y0 = 112;

  let maxCount = 0;
  for (const wk of weeks) for (const d of wk.days || []) maxCount = Math.max(maxCount, d.count || 0);

  const datePos = new Map();
  let lastLabelX = -100;
  for (let wi = 0; wi < weeks.length; wi++) {
    const days = weeks[wi].days || [];
    for (const day of days) {
      if (!day || !day.date) continue;
      const row = Number.isInteger(day.weekday) ? day.weekday : new Date(`${day.date}T00:00:00Z`).getUTCDay();
      if (row < 0 || row > 6) continue;
      datePos.set(day.date, { x: x0 + wi * pitch, y: y0 + row * pitch });
    }
    const monthStart = days.find((d) => d && d.date && d.date.endsWith('-01'));
    if (monthStart) {
      const monthIdx = Number(monthStart.date.slice(5, 7)) - 1;
      const label = MONTHS[monthIdx];
      chars.add(label);
      const lx = x0 + wi * pitch;
      if (lx - lastLabelX > 40 && lx < x0 + weeks.length * pitch - 30) {
        parts.push(`<text x="${lx}" y="${y0 - 10}" font-size="11" fill="${palette.secondary}">${label}</text>`);
        lastLabelX = lx;
      }
    }
  }

  for (let wi = 0; wi < weeks.length; wi++) {
    const days = weeks[wi].days || [];
    for (const day of days) {
      if (!day || !day.date) continue;
      const row = Number.isInteger(day.weekday) ? day.weekday : new Date(`${day.date}T00:00:00Z`).getUTCDay();
      if (row < 0 || row > 6) continue;
      const count = day.count || 0;
      const level = count > 0 && maxCount > 0 ? Math.min(4, Math.ceil((count / maxCount) * 4)) : 0;
      const delay = (wi * 0.012 + row * 0.004).toFixed(3);
      parts.push(
        `<rect x="${x0 + wi * pitch}" y="${y0 + row * pitch}" width="${cell}" height="${cell}" rx="3.5" fill="${palette.shades[level]}" class="pop" style="animation-delay:${delay}s"/>`
      );
    }
  }

  const longestDays = streakInfo.longest.days || [];
  const step = Math.min(0.1, 2.2 / Math.max(1, longestDays.length));
  longestDays.forEach((date, di) => {
    const pos = datePos.get(date);
    if (!pos) return;
    const delay = (0.9 + di * step).toFixed(3);
    parts.push(
      `<rect x="${pos.x}" y="${pos.y}" width="${cell}" height="${cell}" rx="3.5" fill="${palette.accent}" class="streakIn" style="animation-delay:${delay}s"/>`
    );
  });

  const legendY = 262;
  parts.push(T(chars, 48, legendY + 4, 'Less', { size: 12, fill: palette.secondary }));
  let lx = 86;
  for (let l = 0; l < 5; l++) {
    parts.push(`<rect x="${lx}" y="${legendY - 10}" width="13" height="13" rx="3" fill="${palette.shades[l]}"/>`);
    lx += 17;
  }
  parts.push(T(chars, lx + 4, legendY + 4, 'More', { size: 12, fill: palette.secondary }));
  const lx2 = lx + 58;
  parts.push(`<rect x="${lx2}" y="${legendY - 10}" width="13" height="13" rx="3" fill="${palette.accent}"/>`);
  parts.push(T(chars, lx2 + 20, legendY + 4, 'longest streak', { size: 12, fill: palette.secondary }));

  const blockX = 980;
  const blockW = 252;
  const blockH = 88;
  const current = streakInfo.current;
  const longest = streakInfo.longest;
  const blocks = [
    ['TOTAL CONTRIBUTIONS', String(streakInfo.total), 'last 12 months'],
    [
      'CURRENT STREAK',
      `${current.length} day${current.length === 1 ? '' : 's'}`,
      current.length ? fmtRange(current.start, current.end) : 'No active streak',
    ],
    [
      'LONGEST STREAK',
      `${longest.length} day${longest.length === 1 ? '' : 's'}`,
      longest.length ? fmtRange(longest.start, longest.end) : 'No streak yet',
    ],
  ];
  blocks.forEach(([label, value, sub], bi) => {
    const by = 112 + bi * 98;
    parts.push(`<rect x="${blockX}" y="${by}" width="${blockW}" height="${blockH}" rx="16" fill="${palette.shades[0]}" fill-opacity="0.55"/>`);
    parts.push(T(chars, blockX + 18, by + 26, label, { size: 11, weight: 700, fill: palette.secondary, spacing: 1 }));
    parts.push(T(chars, blockX + 18, by + 60, value, { size: 30, weight: 700, fill: palette.text }));
    parts.push(T(chars, blockX + 18, by + 78, sub, { size: 11.5, fill: palette.secondary }));
  });

  return parts.join('\n');
}

function buildProjectsHeading(palette, chars) {
  const w = 1280;
  const h = 120;
  const parts = [frame(w, h, palette)];
  parts.push(`<g class="pop" style="animation-delay:0.05s"><rect x="48" y="48" width="14" height="14" rx="4" fill="${palette.accent}"/></g>`);
  parts.push(`<g class="rise" style="animation-delay:0.12s">`);
  parts.push(T(chars, 78, 74, 'projects', { size: 34, weight: 700, fill: palette.text }));
  parts.push(T(chars, 1232, 72, 'selected open source work', { size: 15, fill: palette.secondary, anchor: 'end' }));
  parts.push('</g>');
  return parts.join('\n');
}

function buildProject(palette, chars, project) {
  const w = 630;
  const h = 220;
  const parts = [frame(w, h, palette)];
  const motif = [palette.accent, palette.shades[3], palette.shades[2], palette.shades[1], palette.shades[0]];
  motif.forEach((color, i) => {
    parts.push(
      `<rect x="${36 + i * 12}" y="30" width="8" height="8" rx="2" fill="${color}" class="pop" style="animation-delay:${(i * 0.04).toFixed(2)}s"/>`
    );
  });
  parts.push(
    `<path d="M585 57 L600 42 M587 42 H600 V55" fill="none" stroke="${palette.secondary}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`
  );
  parts.push(`<g class="rise" style="animation-delay:0.12s">`);
  parts.push(T(chars, 36, 78, project.name, { size: 26, weight: 700, fill: palette.text }));
  parts.push('</g>');

  const descLines = wrapText(project.description || '', Math.floor(558 / (15.5 * 0.6)), 2);
  descLines.forEach((line, i) => {
    parts.push(`<g class="fade" style="animation-delay:${(0.22 + i * 0.1).toFixed(2)}s">`);
    parts.push(T(chars, 36, 112 + i * 23, line, { size: 15.5, fill: palette.secondary }));
    parts.push('</g>');
  });

  const langColor = languageColor(project.language, palette);
  parts.push(`<g class="rise" style="animation-delay:0.44s">`);
  parts.push(`<rect x="36" y="172" width="10" height="10" rx="2.5" fill="${langColor}"/>`);
  parts.push(T(chars, 54, 182, project.language || '', { size: 14, weight: 700, fill: palette.text }));

  const tags = (project.tags || []).slice(0, 3);
  const tagH = 24;
  const tagY = 168;
  const fontSize = 12;
  const padX = 9;
  const gapTag = 8;
  const tagDefs = tags.map((t) => ({ text: t, w: Math.ceil(t.length * fontSize * 0.6) + padX * 2 }));
  const totalW = tagDefs.reduce((s, t) => s + t.w, 0) + Math.max(0, tagDefs.length - 1) * gapTag;
  let tx = 594 - totalW;
  tagDefs.forEach((tag) => {
    parts.push(
      `<rect x="${R(tx)}" y="${tagY}" width="${tag.w}" height="${tagH}" rx="12" fill="${palette.shades[0]}" stroke="${palette.border}" stroke-width="1"/>`
    );
    parts.push(T(chars, tx + tag.w / 2, tagY + 16, tag.text, { size: fontSize, fill: palette.secondary, anchor: 'middle' }));
    tx += tag.w + gapTag;
  });
  parts.push('</g>');
  return parts.join('\n');
}

function buildLink(palette, chars, link) {
  const w = 300;
  const h = 84;
  const parts = [frame(w, h, palette)];
  const size = 16;
  const iconSize = 24;
  const label = link.label || '';
  const labelW = label.length * size * 0.6;
  const contentW = iconSize + 10 + labelW;
  const sx = (w - contentW) / 2;
  parts.push(`<g class="rise" style="animation-delay:0.05s">`);
  parts.push(iconSvg(link.icon, sx, 30, iconSize, palette));
  parts.push(T(chars, sx + iconSize + 10, 49, label, { size, weight: 700, fill: palette.text }));
  parts.push('</g>');
  return parts.join('\n');
}

function buildFooter(palette, chars) {
  const w = 1280;
  const h = 260;
  const parts = [frame(w, h, palette)];
  parts.push(`<g class="fade" style="animation-delay:0.05s">`);
  chars.add('$');
  parts.push(`<text x="56" y="78" font-size="22" font-weight="700" fill="${palette.accent}">$</text>`);
  parts.push(T(chars, 80, 78, 'git push origin main', { size: 22, weight: 700, fill: palette.text }));
  parts.push('</g>');

  const count = 48;
  const sq = 18;
  const gap = 6;
  const x0 = 56;
  const y0 = 116;
  for (let i = 0; i < count; i++) {
    const x = x0 + i * (sq + gap);
    parts.push(`<rect x="${x}" y="${y0}" width="${sq}" height="${sq}" rx="4" fill="${palette.shades[0]}"/>`);
  }
  for (let i = 0; i < count; i++) {
    const x = x0 + i * (sq + gap);
    const delay = (0.5 + i * 0.043).toFixed(3);
    parts.push(
      `<rect x="${x}" y="${y0}" width="${sq}" height="${sq}" rx="4" fill="${palette.accent}" class="pop" style="animation-delay:${delay}s"/>`
    );
  }

  parts.push(`<g class="rise" style="animation-delay:2.75s">`);
  parts.push(`<rect x="56" y="184" width="12" height="12" rx="3" fill="${palette.accent}"/>`);
  parts.push(T(chars, 84, 198, 'Everything up-to-date', { size: 22, weight: 700, fill: palette.text }));
  parts.push('</g>');
  return parts.join('\n');
}

// ---- assembly ----

const fontRegular = await fs.readFile(
  path.join(__dirname, '..', 'node_modules', '@fontsource', 'jetbrains-mono', 'files', 'jetbrains-mono-latin-400-normal.woff2')
);
const fontBold = await fs.readFile(
  path.join(__dirname, '..', 'node_modules', '@fontsource', 'jetbrains-mono', 'files', 'jetbrains-mono-latin-700-normal.woff2')
);
const fontCssCache = new Map();

async function buildFontCss(chars) {
  const text = chars.toString();
  if (fontCssCache.has(text)) return fontCssCache.get(text);
  const [reg, bold] = await Promise.all([
    subsetFont(fontRegular, text, { targetFormat: 'woff2' }),
    subsetFont(fontBold, text, { targetFormat: 'woff2' }),
  ]);
  const css =
    `@font-face{font-family:'JBMono';src:url(data:font/woff2;base64,${reg.toString('base64')}) format('woff2');font-weight:400;font-style:normal}` +
    `@font-face{font-family:'JBMono';src:url(data:font/woff2;base64,${bold.toString('base64')}) format('woff2');font-weight:700;font-style:normal}`;
  fontCssCache.set(text, css);
  return css;
}

function svgDoc({ w, h, aria, font, body }) {
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(aria)}">
<defs><style><![CDATA[
${font}
${BASE_CSS}
]]></style></defs>
${body}
</svg>
`;
}

async function main() {
  await resolveData();
  await fs.mkdir(cardsDir, { recursive: true });

  const cardDefs = [
    { key: 'header', w: 1280, h: 420, aria: `${config.username} - ${config.role}`, build: (p, c) => buildHeader(p, c) },
    { key: 'about', w: 1280, h: 360, aria: `About ${config.username}`, build: (p, c) => buildAbout(p, c) },
    { key: 'stack', w: 1280, h: 380, aria: 'Tools and skills', build: (p, c) => buildStack(p, c) },
    { key: 'stats', w: 630, h: 420, aria: `GitHub stats for ${config.username}`, build: (p, c) => buildStats(p, c) },
    { key: 'languages', w: 630, h: 420, aria: 'Most used languages', build: (p, c) => buildLanguages(p, c) },
    { key: 'streak', w: 1280, h: 420, aria: `Contributions and streaks for ${config.username}`, build: (p, c) => buildStreak(p, c) },
    { key: 'projects-heading', w: 1280, h: 120, aria: 'Projects', build: (p, c) => buildProjectsHeading(p, c) },
    ...(config.projects || []).map((project, i) => ({
      key: `project-${i + 1}`,
      w: 630,
      h: 220,
      aria: `${project.name} - ${project.description}`,
      build: (p, c) => buildProject(p, c, project),
    })),
    ...(config.links || []).map((link, i) => ({
      key: `link-${i + 1}`,
      w: 300,
      h: 84,
      aria: `${link.label} link`,
      build: (p, c) => buildLink(p, c, link),
    })),
    { key: 'footer', w: 1280, h: 260, aria: 'git push origin main - Everything up-to-date', build: (p, c) => buildFooter(p, c) },
  ];

  const outputs = [];
  for (const card of cardDefs) {
    const chars = new Chars();
    const lightBody = card.build(PALETTES.light, chars);
    const darkBody = card.build(PALETTES.dark, chars);
    const font = await buildFontCss(chars);
    for (const [theme, body] of [
      ['light', lightBody],
      ['dark', darkBody],
    ]) {
      const doc = svgDoc({ w: card.w, h: card.h, aria: card.aria, font, body });
      await fs.writeFile(path.join(cardsDir, `${card.key}-${theme}.svg`), doc);
      outputs.push(`${card.key}-${theme}.svg`);
    }
  }

  const pic = (key, alt, widthPct) =>
    `<picture><source media="(prefers-color-scheme: dark)" srcset="profile/cards/${key}-dark.svg"><source media="(prefers-color-scheme: light)" srcset="profile/cards/${key}-light.svg"><img src="profile/cards/${key}-light.svg" width="${widthPct}%" alt="${esc(alt)}"></picture>`;

  const md = [];
  md.push('<!-- Built with profile/render.mjs. Edit profile/config.json to update. -->');
  md.push(`<p align="center">\n${pic('header', `${config.username} - ${config.role}`, 100)}\n</p>`);
  md.push(`<p align="center">\n${pic('about', `About ${config.username}: a git log of what I am building`, 100)}\n</p>`);
  md.push(`<p align="center">\n${pic('stack', `Tools and skills: ${config.stack.map((t) => t.name).join(', ')}`, 100)}\n</p>`);
  md.push(
    `<p align="center">\n${pic('stats', `GitHub stats for ${config.username}: commits, pull requests, issues, stars and repos`, 49)} ${pic('languages', 'Most used languages by code size', 49)}\n</p>`
  );
  md.push(`<p align="center">\n${pic('streak', `Contribution graph and streaks for ${config.username}`, 100)}\n</p>`);
  md.push(`<p align="center">\n${pic('projects-heading', 'Projects', 100)}\n</p>`);

  const projects = config.projects || [];
  for (let i = 0; i < projects.length; i += 2) {
    const pair = projects.slice(i, i + 2);
    const html = pair
      .map((project, j) => {
        const n = i + j + 1;
        return `<a href="${esc(project.url)}">${pic(`project-${n}`, `${project.name} - ${project.description}`, 49)}</a>`;
      })
      .join(' ');
    md.push(`<p align="center">\n${html}\n</p>`);
  }

  const links = config.links || [];
  if (links.length) {
    const html = links
      .map((link, i) => `<a href="${esc(link.url)}">${pic(`link-${i + 1}`, `${link.label} link`, 23)}</a>`)
      .join(' ');
    md.push(`<p align="center">\n${html}\n</p>`);
  }

  md.push(`<p align="center">\n${pic('footer', 'git push origin main - Everything up-to-date', 100)}\n</p>`);

  await fs.writeFile(path.join(repoRoot, 'README.md'), md.join('\n\n') + '\n');

  const previewLines = [];
  const previewPic = (key, alt, mode, widthPct, href) => {
    const img = `<img src="../profile/cards/${key}-${mode}.svg" style="width:${widthPct}%;display:block" alt="${esc(alt)}">`;
    return href ? `<a href="${esc(href)}">${img}</a>` : img;
  };
  const section = (mode) => {
    const out = [];
    out.push(`<section class="section ${mode}">`);
    out.push(`<h2>${mode === 'light' ? 'Light mode' : 'Dark mode'} — GitHub README width (900px)</h2>`);
    out.push('<div class="readme">');
    out.push(`<div class="full">${previewPic('header', `${config.username} - ${config.role}`, mode, 100)}</div>`);
    out.push(`<div class="full">${previewPic('about', 'About', mode, 100)}</div>`);
    out.push(`<div class="full">${previewPic('stack', 'Stack', mode, 100)}</div>`);
    out.push(
      `<div class="row pair">${previewPic('stats', 'Stats', mode, 100)}${previewPic('languages', 'Languages', mode, 100)}</div>`
    );
    out.push(`<div class="full">${previewPic('streak', 'Contributions', mode, 100)}</div>`);
    out.push(`<div class="full">${previewPic('projects-heading', 'Projects', mode, 100)}</div>`);
    for (let i = 0; i < projects.length; i += 2) {
      const pair = projects
        .slice(i, i + 2)
        .map((project, j) => previewPic(`project-${i + j + 1}`, project.name, mode, 100, project.url))
        .join('');
      out.push(`<div class="row pair">${pair}</div>`);
    }
    if (links.length) {
      const linkHtml = links.map((link, i) => previewPic(`link-${i + 1}`, link.label, mode, 100, link.url)).join('');
      out.push(`<div class="row links">${linkHtml}</div>`);
    }
    out.push(`<div class="full">${previewPic('footer', 'Footer', mode, 100)}</div>`);
    out.push('</div></section>');
    return out.join('\n');
  };
  previewLines.push('<!DOCTYPE html>');
  previewLines.push('<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">');
  previewLines.push('<title>Profile cards preview</title>');
  previewLines.push(`<style>
*{box-sizing:border-box}
body{margin:0;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Helvetica,Arial,sans-serif;background:#e5e5e5}
.section{padding:32px 16px 56px}
.section.light{background:#ffffff;color:#1e0b0c}
.section.dark{background:#0d1117;color:#fbf3ec}
h2{max-width:900px;margin:0 auto 22px;font-size:18px;font-weight:600}
.readme{width:900px;max-width:100%;margin:0 auto;display:flex;flex-direction:column;gap:10px}
.readme .full img,.readme .row img{border-radius:0}
.row{display:flex;justify-content:space-between;gap:2%}
.row.pair>*{width:49%}
.row.pair img{width:100%;height:auto}
.row.links>*{width:23%}
.row.links img{width:100%;height:auto}
@media (max-width:940px){.readme{width:100%}}
</style></head><body>`);
  previewLines.push(section('light'));
  previewLines.push(section('dark'));
  previewLines.push('</body></html>');

  await fs.mkdir(path.join(repoRoot, 'preview'), { recursive: true });
  await fs.writeFile(path.join(repoRoot, 'preview', 'index.html'), previewLines.join('\n') + '\n');

  console.log(`[render] Wrote ${outputs.length} SVG cards to profile/cards/`);
  console.log('[render] Wrote README.md and preview/index.html');
}

await main();
