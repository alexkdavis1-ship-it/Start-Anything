/*
 * First Million Views business card faces.
 * One source for both outputs:
 *   mode 'mock'  -> on-screen renders with material effects (preview page)
 *   mode 'print' -> production SVG: outlined text, flat layer colors, bleed, dielines (build.js)
 * Units are millimetres throughout.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.FMVCards = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const C = {
    ink: '#161514', paper: '#F3EFE6', card: '#FBF9F4', red: '#E2401F', yel: '#F5D348',
    mute: '#6E685E', line: '#3B3935', soft: '#BDB6AA'
  };
  const METAL = { w: 85.6, h: 54, r: 3.18 };            // CR80 / credit-card size, most metal vendors
  const LAND = { w: 88.9, h: 50.8, bleed: 3.175 };      // 3.5 x 2 in + 0.125 in bleed
  const PORT = { w: 50.8, h: 88.9, bleed: 3.175 };      // 2 x 3.5 in vertical

  const DEFAULTS = {
    name: 'Alex Davis',
    title: 'Founder',
    phone: '+1 (555) 555-0123',
    email: 'alex@firstmillionviews.com',
    web: 'firstmillionviews.com'
  };

  const FAM = {
    Archivo: "Archivo, 'Helvetica Neue', Arial, sans-serif",
    Anton: "Anton, Impact, 'Arial Narrow', sans-serif",
    Plex: "'IBM Plex Mono', ui-monospace, Menlo, monospace"
  };

  const n = v => +(+v).toFixed(3);
  const up = s => String(s || '').toUpperCase();
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const fmt = v => String(Math.round(v)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const growth = (t, k) => (Math.exp(k * t) - 1) / (Math.exp(k) - 1);

  let uid = 0;

  /* ---------- drawing context ---------- */
  function ctx(env) {
    env = env || {};
    const pre = 'fc' + (++uid) + '-';
    const X = { print: env.mode === 'print', id: k => pre + k };
    X.ref = k => 'url(#' + pre + k + ')';
    // layer group: real ids in print files (they become layers in Illustrator), classes on screen
    X.layer = (name, inner) => inner ? (X.print ? `<g id="${name}">${inner}</g>` : `<g class="${name.toLowerCase()}">${inner}</g>`) : '';
    X.T = (x, y, str, o) => {
      o = Object.assign({ f: 'Archivo', w: 700, s: 3, a: 'start', ls: 0, fill: C.ink }, o);
      if (o.f === 'Anton') o.w = 400; // single-weight face; avoid faux bold on screen
      str = String(str);
      if (!str) return '';
      const op = o.op != null ? ` opacity="${o.op}"` : '';
      const cls = o.cls ? ` class="${o.cls}"` : '';
      if (env.outline) return `<path${cls} d="${env.outline(str, x, y, o)}" fill="${o.fill}"${op}/>`;
      const ls = o.ls ? ` letter-spacing="${n(o.ls * o.s)}"` : '';
      return `<text${cls} x="${n(x)}" y="${n(y)}" font-family="${FAM[o.f]}" font-weight="${o.w}" font-size="${o.s}" text-anchor="${o.a}"${ls} fill="${o.fill}"${op}>${esc(str)}</text>`;
    };
    X.qr = (text, x, y, size, o) => qrSvg(env.qrcode, text, x, y, size, o, X.print);
    return X;
  }

  /* ---------- QR ---------- */
  // mode 'dark': modules are ink. mode 'knockout': a filled plate with modules left open
  // (on black metal the plate is engraved silver and the open modules stay black = a normal, scannable QR).
  function qrSvg(lib, text, x, y, size, o, print) {
    o = Object.assign({ quiet: 1.5, mode: 'dark', fill: C.ink }, o);
    lib = lib || (typeof self !== 'undefined' ? self.qrcode : null);
    const crisp = print ? '' : ' shape-rendering="crispEdges"';
    if (!lib) return `<rect x="${x}" y="${y}" width="${size}" height="${size}" fill="${o.fill}" opacity=".2"/>`;
    const q = lib(0, 'M');
    q.addData(text);
    q.make();
    const m = q.getModuleCount();
    const cell = size / (m + 2 * o.quiet);
    const ox = x + o.quiet * cell, oy = y + o.quiet * cell;
    let d = '';
    for (let r = 0; r < m; r++) {
      let c = 0;
      while (c < m) {
        if (!q.isDark(r, c)) { c++; continue; }
        let run = 1;
        while (c + run < m && q.isDark(r, c + run)) run++;
        d += `M${n(ox + c * cell)} ${n(oy + r * cell)}h${n(run * cell)}v${n(cell)}h${n(-run * cell)}z`;
        c += run;
      }
    }
    if (o.mode === 'knockout') return `<path fill-rule="evenodd"${crisp} fill="${o.fill}" d="M${n(x)} ${n(y)}h${n(size)}v${n(size)}h${n(-size)}z${d}"/>`;
    return `<path${crisp} fill="${o.fill}" d="${d}"/>`;
  }

  /* ---------- shapes ---------- */
  function rpoly(pts, r) {
    const L = pts.length;
    let d = '';
    for (let i = 0; i < L; i++) {
      const p = pts[i], a = pts[(i - 1 + L) % L], b = pts[(i + 1) % L];
      const u = dir(p, a), v = dir(p, b);
      d += (i ? 'L' : 'M') + n(p[0] + u[0] * r) + ' ' + n(p[1] + u[1] * r) +
        'Q' + n(p[0]) + ' ' + n(p[1]) + ' ' + n(p[0] + v[0] * r) + ' ' + n(p[1] + v[1] * r);
    }
    return d + 'Z';
  }
  function dir(from, to) { const dx = to[0] - from[0], dy = to[1] - from[1], l = Math.hypot(dx, dy); return [dx / l, dy / l]; }
  // play triangle, centroid at (cx, cy), height h, corner radius r
  function playTri(cx, cy, h, r) {
    const w = h * 0.866;
    return rpoly([[cx - w / 3, cy - h / 2], [cx + 2 * w / 3, cy], [cx - w / 3, cy + h / 2]], r);
  }
  const ICON = {
    heart: 'M12 21.2s-7.6-4.7-9.6-9.3C1.1 8.5 3.3 4.8 6.9 4.8c2.1 0 3.6 1.2 5.1 3 1.5-1.8 3-3 5.1-3 3.6 0 5.8 3.7 4.5 7.1-2 4.6-9.6 9.3-9.6 9.3z',
    bubble: 'M4.5 4.5h15A2.5 2.5 0 0 1 22 7v9a2.5 2.5 0 0 1-2.5 2.5h-9L5.5 22v-3.5h-1A2.5 2.5 0 0 1 2 16V7a2.5 2.5 0 0 1 2.5-2.5z',
    share: 'M13.5 3.5 22 11l-8.5 7.5v-4.3C8 14.2 4.6 16 2 20.5c.9-6.2 4.6-10.4 11.5-11.3V3.5z'
  };
  const icon = (k, x, y, s, fill, op) =>
    `<path transform="translate(${n(x)} ${n(y)}) scale(${n(s / 24)})" d="${ICON[k]}" fill="${fill}"${op != null ? ` opacity="${op}"` : ''}/>`;
  const curve = (x0, y0, w, h, t1, k, steps) => {
    const pts = [];
    for (let i = 0; i <= steps; i++) {
      const t = t1 * i / steps;
      pts.push(n(x0 + w * t) + ',' + n(y0 - h * growth(t, k)));
    }
    return pts.join(' ');
  };
  const rect = (x, y, w, h, fill, extra) => `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" fill="${fill}"${extra || ''}/>`;
  const bleedBg = (S, fill) => rect(-S.bleed, -S.bleed, S.w + 2 * S.bleed, S.h + 2 * S.bleed, fill);

  /* ---------- metal card shell ---------- */
  const stops = list => list.map(s => `<stop offset="${s[0]}" stop-color="${s[1]}"/>`).join('');
  function metalDefs(X, kind) {
    const gold = kind === 'gold';
    const base = gold
      ? stops([[0, '#a87e35'], [0.26, '#e6cc86'], [0.5, '#b58b3d'], [0.76, '#eed899'], [1, '#a2772f']])
      : stops([[0, '#26262a'], [0.45, '#151517'], [1, '#202024']]);
    const eng = gold
      ? stops([[0, '#2b2418'], [1, '#17130c']])
      : stops([[0, '#ececE9'], [0.3, '#a9aaa8'], [0.55, '#f6f6f3'], [0.8, '#9d9e9c'], [1, '#d9d9d6']]);
    const a = gold ? '.42 0 0 0 -.15' : '.24 0 0 0 -.09';
    return `<defs>
<linearGradient id="${X.id('base')}" x1="0" y1="0" x2="1" y2="1">${base}</linearGradient>
<linearGradient id="${X.id('eng')}" x1="0" y1="0" x2="1" y2=".4">${eng}</linearGradient>
<linearGradient id="${X.id('sheen')}" x1="0" y1="0" x2="1" y2="1"><stop offset=".2" stop-color="#fff" stop-opacity="0"/><stop offset=".42" stop-color="#fff" stop-opacity="${gold ? '.2' : '.07'}"/><stop offset=".62" stop-color="#fff" stop-opacity="0"/></linearGradient>
<filter id="${X.id('brush')}" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.02 2.8" numOctaves="2" seed="11"/><feColorMatrix type="matrix" values="0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 ${a}"/></filter>
</defs>`;
  }
  // eng / red: arrays of markup. cut: path data for through-cuts. layerName: production layer for eng.
  function metal(X, kind, eng, red, cut, layerName) {
    const { w, h, r } = METAL;
    const layers = X.layer(layerName || 'ENGRAVE', eng.join('')) + X.layer('COLOR_FILL_RED', (red || []).join(''));
    if (X.print) {
      return `<g id="CARD_OUTLINE"><rect width="${w}" height="${h}" rx="${r}" fill="none" stroke="#00AEEF" stroke-width=".1"/></g>` +
        layers + (cut ? `<g id="CUT_THROUGH"><path d="${cut}" fill="none" stroke="#FF00FF" stroke-width=".1"/></g>` : '');
    }
    const clip = cut
      ? `<mask id="${X.id('m')}" maskUnits="userSpaceOnUse" x="0" y="0" width="${w}" height="${h}"><rect width="${w}" height="${h}" rx="${r}" fill="#fff"/><path d="${cut}" fill="#000"/></mask>`
      : `<clipPath id="${X.id('m')}"><rect width="${w}" height="${h}" rx="${r}"/></clipPath>`;
    return metalDefs(X, kind) + `<defs>${clip}</defs><g ${cut ? 'mask' : 'clip-path'}="${X.ref('m')}">` +
      rect(0, 0, w, h, X.ref('base')) + rect(0, 0, w, h, '#fff', ` filter="${X.ref('brush')}"`) +
      layers + rect(0, 0, w, h, X.ref('sheen')) +
      (cut ? `<path d="${cut}" fill="none" stroke="#000" stroke-opacity=".55" stroke-width=".5"/>` : '') +
      `<rect x=".2" y=".2" width="${w - 0.4}" height="${h - 0.4}" rx="${r - 0.2}" fill="none" stroke="#fff" stroke-opacity="${kind === 'gold' ? '.35' : '.14'}" stroke-width=".3"/></g>`;
  }
  const engFill = X => X.print ? '#000000' : X.ref('eng');

  /* ---------- A. PLAY THROUGH (matte black stainless, cut-through play button) ---------- */
  function ptFront(X) {
    const E = engFill(X);
    return metal(X, 'black', [
      X.T(6.2, 9.4, 'FIRST MILLION VIEWS', { w: 800, s: 2.5, ls: 0.16, fill: E }),
      X.T(5.6, 42, '1,000,000', { f: 'Anton', w: 400, s: 18, fill: E }),
      X.T(6.2, 48.5, 'VIEWS IN 90 DAYS', { w: 800, s: 2.3, ls: 0.12, fill: E })
    ], [
      rect(6.2, 12.2, 8, 1, C.red),
      X.T(79.4, 48.5, 'OR YOUR MONEY BACK', { w: 800, s: 2.3, ls: 0.12, a: 'end', fill: C.red })
    ], playTri(70.6, 16.4, 16, 1.6));
  }
  function ptBack(X, d) {
    const E = engFill(X);
    return metal(X, 'black', [
      X.T(6.2, 15.6, up(d.name), { f: 'Anton', s: 7.2, fill: E }),
      X.T(6.2, 21.2, up(d.title) + ' · FIRST MILLION VIEWS', { w: 800, s: 1.9, ls: 0.14, fill: E }),
      X.T(6.2, 32.6, d.phone, { w: 500, s: 2.7, fill: E }),
      X.T(6.2, 37.4, d.email, { w: 500, s: 2.7, fill: E }),
      X.T(6.2, 42.2, d.web, { w: 500, s: 2.7, fill: E }),
      X.qr('https://' + d.web, 58.4, 7.6, 21, { mode: 'knockout', fill: E, quiet: 1.6 }),
      X.T(68.9, 32.4, 'SCAN FOR RESULTS', { w: 800, s: 1.8, ls: 0.14, a: 'middle', fill: E }),
      X.T(6.2, 48.6, 'TIKTOK / REELS / SHORTS', { w: 800, s: 1.9, ls: 0.16, fill: E })
    ], [
      rect(6.2, 24.6, 5, 0.8, C.red),
      X.T(79.4, 48.6, '1M VIEWS · 90 DAYS', { w: 800, s: 1.9, ls: 0.16, a: 'end', fill: C.red })
    ]);
  }

  /* ---------- B. THE PLAQUE (gold stainless, etched + black fill, blank "presented to" line) ---------- */
  function plaqueFrame(E) {
    return `<rect x="3" y="3" width="79.6" height="48" rx="1.6" fill="none" stroke="${E}" stroke-width=".45"/>` +
      `<rect x="4.3" y="4.3" width="77" height="45.4" rx="1" fill="none" stroke="${E}" stroke-width=".18"/>`;
  }
  function plFront(X) {
    const E = engFill(X);
    return metal(X, 'gold', [
      plaqueFrame(E),
      `<path d="${playTri(42.1, 15.6, 11, 1.1)}" fill="${E}"/>`,
      X.T(42.8, 30.8, '1,000,000 VIEWS', { f: 'Anton', s: 7.6, a: 'middle', fill: E }),
      X.T(42.8, 36.4, 'PRESENTED TO', { w: 800, s: 1.9, ls: 0.3, a: 'middle', fill: E }),
      rect(21.8, 43, 42, 0.25, E),
      X.T(42.8, 47.3, 'FIRST MILLION VIEWS · 90 DAYS OR YOUR MONEY BACK', { w: 700, s: 1.5, ls: 0.14, a: 'middle', fill: E })
    ], [], null, 'ETCH_BLACK_FILL');
  }
  function plBack(X, d) {
    const E = engFill(X);
    return metal(X, 'gold', [
      plaqueFrame(E),
      X.T(8.4, 16.2, up(d.name), { f: 'Anton', s: 6.4, fill: E }),
      X.T(8.4, 21.4, up(d.title) + ' · FIRST MILLION VIEWS', { w: 800, s: 1.7, ls: 0.14, fill: E }),
      X.T(8.4, 30.8, d.phone, { w: 500, s: 2.5, fill: E }),
      X.T(8.4, 35.2, d.email, { w: 500, s: 2.5, fill: E }),
      X.T(8.4, 39.6, d.web, { w: 500, s: 2.5, fill: E }),
      X.qr('https://' + d.web, 58.4, 8.6, 18.6, { fill: E, quiet: 1 }),
      X.T(67.7, 31.2, 'SCAN FOR RESULTS', { w: 800, s: 1.6, ls: 0.14, a: 'middle', fill: E }),
      X.T(42.8, 46.6, 'THIS CARD IS A PROMISE.', { w: 800, s: 1.6, ls: 0.3, a: 'middle', fill: E })
    ], [], null, 'ETCH_BLACK_FILL');
  }

  /* ---------- C. DAY 1 -> DAY 90 (2-frame lenticular flip) ---------- */
  function lenti(X, d, k) {
    const on = k === 1;
    const out = [
      bleedBg(LAND, C.ink),
      X.T(5, 8.6, 'FIRST MILLION VIEWS', { w: 800, s: 2.4, ls: 0.16, fill: C.paper }),
      `<rect x="5" y="12.4" width="${on ? 15.6 : 12.6}" height="4.8" rx="2.4" fill="${on ? C.red : C.line}"/>`,
      X.T(on ? 12.8 : 11.3, 15.75, on ? 'DAY 90' : 'DAY 1', { w: 800, s: 2.2, ls: 0.1, a: 'middle', fill: on ? C.ink : C.soft }),
      rect(52, 20.4, 31.9, 0.22, C.line),
      X.T(4.6, 37, on ? '1,000,000' : '0', { f: 'Anton', s: 16, fill: on ? C.paper : C.mute }),
      X.T(83.9, 37, 'VIEWS', { w: 800, s: 3, ls: 0.12, a: 'end', fill: on ? C.red : C.mute }),
      rect(5, 40.6, 78.9, 0.25, C.line),
      X.T(5, 46.2, up(d.name) + ' · ' + up(d.title), { w: 800, s: 2.1, ls: 0.1, fill: C.paper }),
      X.T(83.9, 46.2, d.web, { w: 600, s: 2.3, a: 'end', fill: C.soft })
    ];
    if (on) {
      out.push(`<polyline points="${curve(52, 20, 31.9, 8.6, 1, 4.6, 40)}" fill="none" stroke="${C.red}" stroke-width=".8" stroke-linecap="round" stroke-linejoin="round"/>`,
        `<circle cx="83.9" cy="11.4" r="1.05" fill="${C.red}"/>`);
    } else {
      out.push(rect(52, 19.7, 31.9, 0.6, C.mute, ' rx=".3"'), `<circle cx="52.6" cy="20" r="1.05" fill="${C.mute}"/>`);
    }
    return out.join('');
  }
  function lentiBack(X, d) {
    return [
      bleedBg(LAND, C.paper),
      X.T(5, 13.8, up(d.name), { f: 'Anton', s: 6.6, fill: C.ink }),
      X.T(5, 19, up(d.title) + ' · FIRST MILLION VIEWS', { w: 800, s: 1.9, ls: 0.14, fill: C.mute }),
      rect(5, 22, 5, 0.8, C.red),
      X.T(5, 30, d.phone, { w: 500, s: 2.6 }),
      X.T(5, 34.6, d.email, { w: 500, s: 2.6 }),
      X.T(5, 39.2, d.web, { w: 500, s: 2.6 }),
      X.qr('https://' + d.web, 63.4, 6.2, 20.5, { quiet: 1 }),
      X.T(73.65, 30.4, 'SCAN FOR RESULTS', { w: 800, s: 1.7, ls: 0.14, a: 'middle' }),
      X.T(5, 46.2, '1,000,000 VIEWS IN 90 DAYS. OR YOUR MONEY BACK.', { w: 800, s: 1.9, ls: 0.12, fill: C.red })
    ].join('');
  }

  /* ---------- D. THE REEL (frosted plastic, vertical video UI) ---------- */
  function reel(X, d) {
    const ink = C.ink, rx = 41.7, lx = 44.2;
    return [
      [0, 1, 2].map(i => rect(4 + i * 14.6, 4, 13.6, 0.7, i ? ink : C.red, ` rx=".35"${i ? ' opacity=".3"' : ''}`)).join(''),
      X.T(4, 10.2, 'FIRST MILLION VIEWS', { w: 800, s: 1.9, ls: 0.14 }),
      X.T(46.8, 10.2, '1.0M VIEWS', { w: 800, s: 1.9, ls: 0.08, a: 'end', fill: C.red }),
      `<path d="${playTri(25.4, 36.5, 15, 1.5)}" fill="${ink}" opacity=".22"/>`,
      icon('heart', rx, 43.2, 5, C.red),
      X.T(lx, 51, '1.0M', { w: 800, s: 1.8, a: 'middle' }),
      icon('bubble', rx, 53.4, 5, ink, 0.85),
      X.T(lx, 61.2, '48K', { w: 800, s: 1.8, a: 'middle' }),
      icon('share', rx, 63.6, 5, ink, 0.85),
      X.T(lx, 71.4, '12K', { w: 800, s: 1.8, a: 'middle' }),
      X.T(4, 71.4, d.name, { w: 800, s: 2.8 }),
      X.T(4, 74.9, up(d.title) + ' · FIRST MILLION VIEWS', { w: 700, s: 1.6, ls: 0.1, op: 0.75 }),
      X.T(4, 78.6, 'Your video. 1M views. 90 days.', { w: 500, s: 2.1 }),
      X.T(4, 82, d.web, { w: 700, s: 2 }),
      X.T(4, 85.3, d.phone, { w: 500, s: 2 })
    ].join('');
  }

  /* ---------- E. THE RECEIPT (uncoated paper, thermal-receipt layout) ---------- */
  function receipt(X, d) {
    const L = 3.6, R = 47.2, s = 2.15, base = { f: 'Plex', w: 500, s };
    const max = Math.floor((R - L) / (s * 0.6));
    const row = (y, l, r, o) => {
      o = Object.assign({}, base, o);
      let out = '';
      if (l && (!r || l.length + r.length + 1 <= max)) out += X.T(L, y, l, o);
      if (r) out += X.T(R, y, r, Object.assign({}, o, { a: 'end' }));
      return out;
    };
    const dash = y => `<line x1="${L}" y1="${y}" x2="${R}" y2="${y}" stroke="${C.ink}" stroke-width=".22" stroke-dasharray=".7 .55"/>`;
    return [
      bleedBg(PORT, C.card),
      X.T(25.4, 8.4, 'FIRST MILLION VIEWS', { f: 'Plex', w: 700, s: 3.1, a: 'middle' }),
      X.T(25.4, 11.9, 'SHORT-FORM VIDEO GROWTH', { f: 'Plex', w: 500, s: 2, a: 'middle' }),
      row(15.3, 'ORDER #0001000000', 'DAY 001', { s: 2, fill: C.mute }),
      dash(17.6),
      row(21.4, 'ORGANIC VIEWS', '1,000,000'),
      row(24.7, 'TIKTOK/REELS/SHORTS', 'INCL'),
      row(28, 'TIMEFRAME', '90 DAYS'),
      dash(30.4),
      row(34.2, 'IF NOT HIT', '100% REFUND', { w: 700 }),
      row(37.5, 'YOUR RISK', '$0.00', { w: 700 }),
      dash(39.8), dash(40.5),
      row(44.6, 'SERVED BY', up(d.name)),
      row(47.9, '', up(d.title)),
      row(51.2, 'TEL', d.phone),
      row(54.5, 'EMAIL', d.email),
      row(57.8, 'WEB', d.web),
      dash(60.2),
      X.qr('https://' + d.web, L - 0.6, 62, 17, { quiet: 1 }),
      X.T(22.6, 66.4, 'SCAN FOR', { f: 'Plex', w: 700, s }),
      X.T(22.6, 69.6, 'REAL CLIENT', { f: 'Plex', w: 700, s }),
      X.T(22.6, 72.8, 'RESULTS', { f: 'Plex', w: 700, s }),
      `<g transform="rotate(-8 36 78.2)"><rect x="25.2" y="74.5" width="21.6" height="7.4" rx="1.2" fill="none" stroke="${C.red}" stroke-width=".45"/>` +
        X.T(36, 79.2, 'GUARANTEED', { f: 'Plex', w: 700, s: 2.6, ls: 0.06, a: 'middle', fill: C.red }) + '</g>',
      X.T(25.4, 85.3, 'THANK YOU. COME BACK AT 1M.', { f: 'Plex', w: 500, s: 2, a: 'middle' })
    ].join('');
  }

  /* ---------- F. THE FLIPBOOK (24 pages, counter climbs 0 -> 1M) ---------- */
  const FLIP_PAGES = 24;
  function flipPage(X, d, i) {
    const N = FLIP_PAGES, last = i >= N - 3, t = last ? 1 : i / (N - 4);
    const views = last ? 1e6 : Math.round(1e6 * growth(t, 5.4));
    const day = Math.max(1, Math.round(1 + 89 * t));
    const out = [
      bleedBg(LAND, C.paper),
      X.T(16, 9.2, 'DAY ' + day, { w: 800, s: 2.6, ls: 0.12, fill: C.red }),
      X.T(84.9, 9.2, 'FIRST MILLION VIEWS', { w: 800, s: 2.1, ls: 0.16, a: 'end', fill: C.mute }),
      X.T(15.4, 28.6, fmt(views), { f: 'Anton', s: 14, fill: last ? C.red : C.ink }),
      X.T(84.9, 28.6, 'VIEWS', { w: 800, s: 2.8, ls: 0.12, a: 'end', fill: C.mute })
    ];
    if (last) {
      out.push(X.T(16, 38.6, 'YOUR TURN.', { f: 'Anton', s: 7.2 }),
        X.T(16, 43.4, up(d.name) + ' · ' + up(d.title), { w: 800, s: 2.1, ls: 0.1 }),
        X.T(16, 47.2, d.phone + '   ' + d.web, { w: 600, s: 2.3, fill: C.mute }));
    } else {
      const x = 16 + 68.9 * t, y = 46 - 12.5 * growth(t, 5.4);
      out.push(rect(16, 46.2, 68.9, 0.25, C.ink, ' opacity=".25"'),
        `<polyline points="${curve(16, 46, 68.9, 12.5, t, 5.4, 40)}" fill="none" stroke="${C.red}" stroke-width=".9" stroke-linecap="round" stroke-linejoin="round"/>`,
        `<circle cx="${n(x)}" cy="${n(y)}" r="1.1" fill="${C.red}"/>`);
    }
    if (!X.print) out.push(`<line x1="11.5" y1="0" x2="11.5" y2="50.8" stroke="${C.ink}" stroke-opacity=".12" stroke-width=".2" stroke-dasharray="1 1"/>`);
    return out.join('');
  }

  /* ---------- G. THE SCREEN (video business card, printed cover; preview only) ---------- */
  function screen(X, d) {
    return [
      bleedBg(LAND, C.ink),
      `<rect x="4" y="6.8" width="48.8" height="36.6" rx="1" fill="#070707"/>`,
      `<rect x="5" y="7.8" width="46.8" height="34.6" fill="#1d1b1a"/>`,
      X.T(28.4, 24.6, '0', { f: 'Anton', s: 11, a: 'middle', fill: C.paper, cls: 'vc-num' }),
      X.T(28.4, 30.2, 'VIEWS', { w: 800, s: 2.2, ls: 0.16, a: 'middle', fill: C.red }),
      X.T(7, 12, 'CLIENT RESULTS · 0:42', { w: 700, s: 1.6, ls: 0.12, fill: C.soft }),
      rect(7, 38.6, 42.8, 0.7, C.line, ' rx=".35"'),
      rect(7, 38.6, 0.1, 0.7, C.red, ' rx=".35" class="vc-bar"'),
      X.T(57, 11.4, 'FIRST MILLION VIEWS', { w: 800, s: 1.9, ls: 0.14, fill: C.paper }),
      `<circle cx="61.4" cy="21" r="4.2" fill="${C.red}"/><path d="${playTri(61.7, 21, 3.4, 0.4)}" fill="${C.ink}"/>`,
      X.T(67.6, 22.1, 'PRESS PLAY', { w: 800, s: 2.4, ls: 0.1, fill: C.paper }),
      X.T(57, 33.2, up(d.name), { f: 'Anton', s: 5, fill: C.paper }),
      X.T(57, 37.4, up(d.title), { w: 800, s: 1.8, ls: 0.14, fill: C.soft }),
      X.T(57, 43, d.web, { w: 600, s: 2, fill: C.soft }),
      X.T(57, 46.6, d.phone, { w: 600, s: 2, fill: C.soft })
    ].join('');
  }

  /* ---------- registry ---------- */
  const FACES = {
    'playthrough-front': { size: METAL, kind: 'metal', draw: ptFront, title: 'Play Through, front' },
    'playthrough-back': { size: METAL, kind: 'metal', draw: ptBack, title: 'Play Through, back' },
    'plaque-front': { size: METAL, kind: 'metal', draw: plFront, title: 'The Plaque, front' },
    'plaque-back': { size: METAL, kind: 'metal', draw: plBack, title: 'The Plaque, back' },
    'lenticular-frame1-day1': { size: LAND, kind: 'paper', draw: (X, d) => lenti(X, d, 0), title: 'Day 1 to Day 90, frame 1' },
    'lenticular-frame2-day90': { size: LAND, kind: 'paper', draw: (X, d) => lenti(X, d, 1), title: 'Day 1 to Day 90, frame 2' },
    'lenticular-back': { size: LAND, kind: 'paper', draw: lentiBack, title: 'Day 1 to Day 90, back' },
    'reel-front': { size: PORT, kind: 'clear', draw: reel, title: 'The Reel' },
    'receipt-front': { size: PORT, kind: 'paper', draw: receipt, title: 'The Receipt' },
    'flipbook-page': { size: LAND, kind: 'paper', draw: flipPage, title: 'Flipbook page', pages: FLIP_PAGES },
    'screen-cover': { size: LAND, kind: 'paper', draw: screen, title: 'The Screen, printed cover', previewOnly: true }
  };

  function render(key, details, env, arg) {
    const f = FACES[key];
    const X = ctx(env);
    const d = Object.assign({}, DEFAULTS);
    Object.keys(details || {}).forEach(k => { if (String(details[k] || '').trim()) d[k] = String(details[k]).trim(); });
    d.web = d.web.replace(/^https?:\/\//i, '').replace(/\/+$/, '');
    let body = f.draw(X, d, arg);
    const S = f.size;
    const b = X.print && S.bleed ? S.bleed : 0;
    if (!X.print && f.kind !== 'metal') {
      const base = f.kind === 'clear'
        ? rect(0, 0, S.w, S.h, '#ffffff', ' fill-opacity=".34"') + `<rect x=".15" y=".15" width="${S.w - 0.3}" height="${S.h - 0.3}" rx="${0.6}" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width=".3"/>`
        : '';
      body = `<defs><clipPath id="${X.id('trim')}"><rect width="${S.w}" height="${S.h}" rx="${f.kind === 'clear' ? 0.75 : 0}"/></clipPath></defs><g clip-path="${X.ref('trim')}">${base}${body}</g>`;
    }
    const W = S.w + 2 * b, H = S.h + 2 * b;
    const dims = X.print ? ` width="${n(W)}mm" height="${n(H)}mm"` : '';
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${n(-b)} ${n(-b)} ${n(W)} ${n(H)}"${dims} role="img" aria-label="${esc(f.title)}"><title>${esc(f.title)}</title>${body}</svg>`;
  }

  return { render, FACES, DEFAULTS, C, METAL, LAND, PORT, fmt, growth, FLIP_PAGES };
});
