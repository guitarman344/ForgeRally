// Strumenti di gara disegnati su un canvas alto 480 unità, qualunque sia lo schermo.
import { ITEMS, LEVELS, FLOW, gradeOf } from './data.js';
import { drawIcon } from './props.js';

const A = '#ffd23c', INK = '#120d0a';
const SEG = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg', R: 'eg', '-': 'g', ' ': '' };
const BAR = { a: [.18, 0, .64, .11], g: [.18, .445, .64, .11], d: [.18, .89, .64, .11], f: [0, .06, .17, .4], b: [.83, .06, .17, .4], e: [0, .54, .17, .4], c: [.83, .54, .17, .4] };

const GRADE = { T: '#ff3d2e', 1: '#ff3d2e', 2: '#ff6a2a', 3: '#ff9a2a', 4: '#ffd23c', 5: '#b9e34a', 6: '#6fdc6a' }, BEND = { T: 3.0, 1: 2.0, 2: 1.75, 3: 1.45, 4: 1.1, 5: .75, 6: .45 }; // colore e piega della freccia per ogni grado di curva

export function createHud(canvas) {
  const g = canvas.getContext('2d'); let k = 1, W = 800, unit = 1; const H = 480;
  let track = null, mx = 0, mz = 0, ms = 1; const mp = (x, z) => [138 - (x - mx) * ms, H - 18 - (z - mz) * ms];
  const MC = { asfalto: '#d8d6cf', sterrato: '#e8a05a', fango: '#a9774b', neve: '#ffffff' };
  const text = (t, x, y, size, { font = 'Racing Sans One', fill = '#fff', align = 'left', stroke = size * .16 } = {}) => { g.font = `${font === 'Orbitron' ? 700 : 400} ${size}px "${font}",Impact,sans-serif`; g.textAlign = align; g.textBaseline = 'alphabetic'; g.lineJoin = 'round'; g.lineWidth = stroke; g.strokeStyle = INK; g.strokeText(t, x, y); g.fillStyle = fill; g.fillText(t, x, y); };
  const clock = (t, x, y, size, fill, align = 'left') => { const w = size * .84, cw = ch => /\d|-/.test(ch) ? w : w * .5; const total = [...t].reduce((s, c) => s + cw(c), 0); let p = align === 'right' ? x - total : align === 'center' ? x - total / 2 : x; for (const c of t) { text(c, p + cw(c) / 2, y, size, { font: 'Orbitron', fill, align: 'center' }); p += cw(c); } };
  const metal = (y, s) => { const q = g.createLinearGradient(0, y - s * .75, 0, y); q.addColorStop(0, '#ffffff'); q.addColorStop(.48, '#c9c6bd'); q.addColorStop(.52, '#8f8b82'); q.addColorStop(1, '#efece3'); return q; };
  const gold = (y, s) => { const q = g.createLinearGradient(0, y - s * .75, 0, y); q.addColorStop(0, '#fff2a8'); q.addColorStop(.5, '#ffc21f'); q.addColorStop(1, '#f0641a'); return q; };
  const digit = (c, x, y, w, h, on) => { for (const s in BAR) { const [a, b, p, q] = BAR[s]; g.fillStyle = SEG[c]?.includes(s) ? on : '#ffffff10'; g.fillRect(x + a * w, y + b * h, p * w, q * h); } };
  // note delle curve: freccia piegata quanto la curva, colore secondo la difficoltà, distanza sotto
  const sign = (n, x, y, s) => { // disegna in un quadrato di lato s centrato in x, y
    const col = n.kind === 'turn' ? GRADE[n.grade] : '#58d8ff'; g.fillStyle = '#120d0ac4'; g.fillRect(x - s / 2, y - s / 2, s, s); g.fillStyle = col; g.fillRect(x - s / 2, y + s / 2 - s * .07, s, s * .07); g.save(); g.translate(x, y); g.scale(s / 100, s / 100); g.lineCap = g.lineJoin = 'round';
    if (n.kind === 'turn') { g.scale(n.dir, 1); const b = BEND[n.grade], L = n.grade === 'T' ? 62 : 66, P = []; let a = 0, px = n.grade === 'T' ? -16 : -6 - b * 6, py = 36; for (let i = 0; i <= 16; i++) { P.push([px, py]); const u = i / 16, da = b * (n.tight ? u * 2 : n.open ? (1 - u) * 2 : 1) / 17; a += da * (u > .18 ? 1.22 : 0); px += Math.sin(a) * L / 14; py -= Math.cos(a) * L / 14; } for (const [w, c] of [[21, INK], [13, col]]) { g.strokeStyle = g.fillStyle = c; g.lineWidth = w; g.beginPath(); P.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](...p)); g.stroke(); const [ex, ey] = P[16], sx = Math.sin(a), cx = Math.cos(a), t = w === 21 ? 25 : 19; g.beginPath(); g.moveTo(ex + sx * t, ey - cx * t); g.lineTo(ex - cx * t * .85, ey - sx * t * .85); g.lineTo(ex + cx * t * .85, ey + sx * t * .85); g.closePath(); g.fill(); } }
    else { for (const [w, c] of [[17, INK], [9, col]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); if (n.kind === 'salto') { g.moveTo(-34, 24); g.lineTo(2, 4); g.lineTo(2, 24); g.moveTo(8, -12); g.quadraticCurveTo(22, -22, 34, -4); } else if (n.kind === 'dosso') { g.moveTo(-36, 18); g.bezierCurveTo(-12, 18, -14, -18, 0, -18); g.bezierCurveTo(14, -18, 12, 18, 36, 18); } else if (n.kind === 'tunnel') { g.moveTo(-26, 26); g.lineTo(-26, 0); g.arc(0, 0, 26, Math.PI, 0); g.lineTo(26, 26); } else { g.moveTo(-28, 22); g.lineTo(-20, -8); g.lineTo(4, -20); g.lineTo(26, 0); g.lineTo(24, 22); g.closePath(); } g.stroke(); } }
    g.restore(); if (n.kind === 'turn' && n.grade !== 'T') text(String(n.grade), x + n.dir * s * .30, y + s * .32, s * .34, { align: 'center', stroke: s * .08 });
  };
  const fmt = t => { const c = Math.round(t * 100), p = v => String(v).padStart(2, '0'); return `${p(Math.floor(c / 6000))}:${p(Math.floor(c / 100) % 60)}:${p(c % 100)}`; };
  // sul telefono gli angoli in basso servono ai pollici: velocità, giri e boost stanno al centro
  const compact = (d, HH) => {
    const bare = d.boost === null, x = d.lift ? 94 : W / 2, y = HH - (bare ? -8 : 10) - (d.lift ? d.lift * unit : 0), n = bare ? 0 : 14; g.fillStyle = '#120d0ab8'; g.fillRect(x - 74, y - 76, 148, bare ? 58 : 78);
    for (let i = 0; i < 20; i++) { g.fillStyle = i / 20 < d.rpm ? i > 15 ? '#ff4a26' : '#ffd23c' : '#ffffff24'; g.fillRect(x - 67 + i * 6.75, y - 70, 5, 8); }
    [...String(Math.round(d.kmh)).padStart(3, ' ')].forEach((c, i) => digit(c, x - 66 + i * 22, y - 55, 15, 28, '#ffb52e')); text('KM/H', x + 2, y - 28, 11, { stroke: 0 }); digit(String(d.gear), x + 49, y - 55, 15, 28, '#7dffa0');
    for (let i = 0; i < n; i++) { const f = (i + .5) / n; g.fillStyle = f < d.boost ? '#58d8ff' : f < d.boost + d.pending ? '#ffd23c' : '#ffffff2e'; g.fillRect(x - 67 + i * 9.6, y - 18, 8, 12); }
  };
  // quando un valore cambia, per un attimo si ingrandisce: 1 appena cambiato, poi 0
  let now = 0; const seen = {}, pop = (id, v, ms) => { const o = seen[id] ||= { v, t: -1e4 }; if (o.v !== v) { o.v = v; o.t = now; } return v ? Math.max(0, 1 - (now - o.t) / ms) ** 2 : 0; };
  // tasto da premere: tondo e colorato per il gamepad, squadrato per la tastiera
  const PADS = { A: '#6fdc6a', B: '#ff5a4a', X: '#4aa8ff', Y: '#ffd23c', '✕': '#8ab4ff', '○': '#ff7a7a', '□': '#ff9ad5', '△': '#6fe0c0' };
  const badge = (t, x, y, s) => { if (!t) return; const c = PADS[t]; g.fillStyle = INK; g.strokeStyle = c || '#fff'; g.lineWidth = 2; if (c) { g.beginPath(); g.arc(x, y, s * .62, 0, 7); } else { const w = Math.max(s * 1.15, t.length * s * .56 + 6); g.beginPath(); g.roundRect(x - w / 2, y - s * .58, w, s * 1.16, 3); } g.fill(); g.stroke(); text(t, x, y + s * .28, s * .8, { align: 'center', fill: c || '#fff', stroke: 0 }); };
  const num = v => String(Math.round(v)).replace(/\B(?=(\d{3})+$)/g, '.');
  // ritmo: quanto valgono i punti stile adesso, più la pulizia della gara con il voto che ne verrebbe
  function flow(d, HH) {
    if (d.flow === null || d.flow === undefined) return; const side = d.touch && W >= 520, al = side ? 'left' : 'right', x = side ? 16 : W - 16, y = side ? 222 : d.right + (d.free ? 144 : 140), n = 1 + Math.floor(d.flow + 1e-6), top = d.flow >= FLOW.gold, hop = pop('flow', n, 320), s = 40 * (1 + hop * .35), k = side ? 1 : -1, col = top ? '#ffd23c' : ['#fff', '#fff', '#b9e34a', '#6fdc6a', '#58d8ff', '#58d8ff'][n - 1] || '#fff';
    text(top ? 'RITMO D\'ORO' : 'RITMO', x, y, 14, { fill: top && now % 500 < 250 ? '#fff' : A, align: al }); text('×' + n, x, y + 38, s, { fill: top ? gold(y + 38, s) : col, align: al, stroke: 6 });
    for (let i = 0; i < FLOW.max; i++) { const f = Math.max(0, Math.min(1, d.flow - i)), w = 19, x0 = side ? x + i * 22 : x - (FLOW.max - i) * 22 + 3; g.fillStyle = INK; g.fillRect(x0 - 1.5, y + 46, w + 3, 10); g.fillStyle = '#ffffff2e'; g.fillRect(x0, y + 47.5, w, 7); g.fillStyle = col; g.fillRect(x0, y + 47.5, w * f, 7); }
    text(num(d.pts), x + k * 1, y + 73, 14, { font: 'Orbitron', align: al }); if (!d.free) { const [m, , bonus] = gradeOf(d.tidy); text(`PULIZIA ${d.tidy}%  ${m}`, x, y + 90, 13, { align: al, fill: bonus ? '#7dffa0' : m === 'C' ? A : '#ff8a72' }); }
  }
  // carica della derapata: tre tacche, una per livello di turbo
  function charge(d, HH) {
    if (!d.drift) return; const w = 46, y = d.touch ? HH - 106 - (d.lift ? d.lift * unit + 64 : 0) : HH - 60, x0 = W / 2 - w * 1.5 - 6, { level, k } = d.drift, hop = pop('level', level, 260); g.save(); g.translate(W / 2, y); g.scale(1 + hop * .16, 1 + hop * .16); g.translate(-W / 2, -y);
    for (let i = 0; i < 3; i++) { const x = x0 + i * (w + 6), f = i < level ? 1 : i === level ? k : 0, para = (x, w, m) => { g.beginPath(); g.moveTo(x + 6 - m, y - 7 - m); g.lineTo(x + w + 6 + m, y - 7 - m); g.lineTo(x + w - m * -1, y + 7 + m); g.lineTo(x - m, y + 7 + m); g.fill(); }; g.fillStyle = INK; para(x, w, 2.5); g.fillStyle = '#ffffff2e'; para(x, w, 0); g.fillStyle = level === 3 && now % 160 < 80 ? '#fff' : LEVELS[i + 1]; if (f) para(x, w * f, 0); }
    g.restore(); if (level) text(['TURBO', 'SUPER TURBO', 'MEGA TURBO'][level - 1], W / 2, y - 14, 15, { align: 'center', fill: LEVELS[level] });
  }
  // segugio in arrivo: bordo rosso e distanza, sempre più in fretta
  function alarm(d, HH) {
    if (!d.alarm) return; const near = Math.max(0, 1 - d.alarm / 90), on = now % (420 - 300 * near) < (420 - 300 * near) * .55, y = d.touch ? 268 : HH - 104; if (on) { const e = g.createLinearGradient(0, HH, 0, HH - 110); e.addColorStop(0, '#ff2a1ac0'); e.addColorStop(1, '#ff2a1a00'); g.fillStyle = e; g.fillRect(0, HH - 110, W, 110); }
    drawIcon(g, 'segugio', W / 2 - 34, y, 40); text(Math.round(d.alarm) + ' m', W / 2 - 8, y + 8, 24, { fill: on ? '#fff' : '#ff8a72' });
  }
  // linee di velocità ai bordi, col boost
  const rush = (k, HH) => { g.lineCap = 'round'; for (let i = 0; i < 30; i++) { const a = Math.random() * 6.283, c = Math.cos(a), s = Math.sin(a) * .62, r = W * (.36 + Math.random() * .2), l = W * (.06 + Math.random() * .16); g.strokeStyle = `rgba(255,255,255,${(.10 + Math.random() * .28) * k})`; g.lineWidth = 1 + Math.random() * 2.2; g.beginPath(); g.moveTo(W / 2 + c * r, HH / 2 + s * r); g.lineTo(W / 2 + c * (r + l), HH / 2 + s * (r + l)); g.stroke(); } };
  return {
    fmt, num, setTrack(t) { track = t; const xs = t.samples.map(p => p.x), zs = t.samples.map(p => p.z); mx = Math.min(...xs); mz = Math.min(...zs); ms = Math.min(118 / (Math.max(...xs) - mx), 100 / (Math.max(...zs) - mz)); },
    resize(w, h, dpr) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); k = canvas.height / H; W = canvas.width / k; if (W < 460) { k = canvas.width / 460; W = 460; } unit = dpr / k; },
    draw(d) { // d.keys: tasti da mostrare, d.pops: punti stile, d.drift: carica della derapata, d.alarm: metri dal segugio in arrivo
      g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, W, canvas.height / k); const HH = canvas.height / k; now = performance.now(); if (!d) return; if (d.rush > .02) rush(d.rush, HH);
      // giro e tempi a sinistra
      const R = W - 16, y0 = d.right; text('GIRO', 16, 26, 17, { fill: A }); text(String(d.lap), 16, 74, 54, { fill: metal(74, 54), stroke: 7 }); if (!d.free) text('/' + d.laps, 20 + g.measureText(String(d.lap)).width * 1, 74, 26, { fill: metal(74, 26), stroke: 5 });
      text('QUESTO GIRO', 16, 100, 13, { fill: A }); clock(fmt(d.lapT), 16, 118, 15, '#fff'); if (d.delta !== null && d.delta !== undefined) { const v = d.delta, s = (v < 0 ? '-' : '+') + Math.abs(v).toFixed(2); text(s, 110, 117, 14, { font: 'Orbitron', fill: v < 0 ? '#7dffa0' : '#ff8a72' }); } text('TOTALE', 16, 138, 13, { fill: A }); clock(fmt(d.total), 16, 156, 15, '#fff'); text('RECORD', 16, 176, 13, { fill: A }); clock(d.best ? fmt(d.best) : '--:--:--', 16, 194, 15, '#fff');
      // posizione e distacchi a destra
      if (d.free) { let y = y0 + 64; for (const [i, c] of [[0, '#ffd23c'], [1, '#d5dbe2'], [2, '#d98a4a']]) { const t = d.goal[i], ok = d.best && d.best <= t; g.fillStyle = INK; g.beginPath(); g.arc(R - 7, y + 4, 7.5, 0, 7); g.fill(); g.fillStyle = ok ? c : '#ffffff30'; g.beginPath(); g.arc(R - 7, y + 4, 5.5, 0, 7); g.fill(); clock(fmt(t), R - 20, y + 9, 12, ok ? c : '#ffffffb0', 'right'); y += 18; } text('ULTIMO GIRO', R, y0 + 26, 13, { fill: A, align: 'right' }); clock(d.last ? fmt(d.last) : '--:--:--', R, y0 + 44, 15, '#fff', 'right'); }
      else {
        text('POSIZIONE', R, y0 + 24, 17, { fill: A, align: 'right' }); text('/' + d.count, R, y0 + 72, 26, { fill: metal(y0 + 72, 26), stroke: 5, align: 'right' }); text(String(d.pos), R - 32, y0 + 72, 54 * (1 + pop('pos', d.pos, 420) * .4), { fill: d.pos === 1 ? gold(y0 + 72, 54) : metal(y0 + 72, 54), stroke: 7, align: 'right' });
        let y = y0 + 94; for (const [o, mark, col] of [[d.ahead, '▲ ', '#ffb0a0'], [d.behind, '▼ ', '#b8f0c0']]) { if (o) text(`${mark}${o.name}  ${o.gap.toFixed(1)}s`, R, y, 14, { align: 'right', fill: col }); y += 19; }
      }
      // mappa
      g.save(); if (d.touch) g.translate(...(W < 520 ? [0, -156] : [118, -350])); /* in verticale la mappa sta sotto i tempi */ else g.translate(0, HH - H); g.lineCap = 'round'; for (const pass of [0, 1]) track.samples.forEach((p, i) => { if (i % 2) return; const q = track.samples[(i + 2) % track.N]; g.lineWidth = pass ? 3 : 6.5; g.strokeStyle = pass ? MC[p.surf] : INK; g.beginPath(); g.moveTo(...mp(p.x, p.z)); g.lineTo(...mp(q.x, q.z)); g.stroke(); });
for (const o of [...d.dots].sort((p, q) => p.me - q.me)) { const [a, b] = mp(o.x, o.z); g.fillStyle = o.me ? '#f0641a' : o.color; g.strokeStyle = o.me ? '#fff' : INK; g.lineWidth = 2; g.beginPath(); g.arc(a, b, o.me ? 5.4 : 3.8, 0, 7); g.fill(); g.stroke(); } g.restore();
      if (d.touch) compact(d, HH); else {
      // contagiri
      const cx = W - 88, cy = HH - 84, r = 66, ang = v => (.78 + v * 1.24) * Math.PI, arc = (r2, a0, a1, w, col) => { g.lineWidth = w; g.strokeStyle = col; g.lineCap = 'butt'; g.beginPath(); g.arc(cx, cy, r2, ang(a0), ang(a1)); g.stroke(); };
      g.fillStyle = '#120d0a8c'; g.beginPath(); g.arc(cx, cy, r + 8, 0, 7); g.fill(); arc(r, -.01, 1.01, 15, INK); arc(r, 0, .8, 11, '#ece7da'); arc(r, .8, 1, 11, '#e2451a');
      for (let i = 0; i <= 8; i++) { const t = ang(i / 8), c = Math.cos(t), s = Math.sin(t); g.strokeStyle = INK; g.lineWidth = 2.4; g.beginPath(); g.moveTo(cx + c * (r - 7), cy + s * (r - 7)); g.lineTo(cx + c * (r + 7), cy + s * (r + 7)); g.stroke(); if (i) text(String(i), cx + c * (r - 17), cy + s * (r - 17) + 4.5, 12, { align: 'center', stroke: 0 }); }
      const t = ang(d.rpm); g.lineCap = 'round'; for (const [w, col] of [[6, INK], [3, '#ff8a1f']]) { g.lineWidth = w; g.strokeStyle = col; g.beginPath(); g.moveTo(cx - Math.cos(t) * 10, cy - Math.sin(t) * 10); g.lineTo(cx + Math.cos(t) * (r - 3), cy + Math.sin(t) * (r - 3)); g.stroke(); } g.fillStyle = INK; g.beginPath(); g.arc(cx, cy, 6, 0, 7); g.fill();
      // display digitale: velocità e marcia
      g.fillStyle = INK; g.fillRect(cx - 38, cy + 21, 116, 36); g.strokeStyle = '#4b4740'; g.lineWidth = 1.5; g.strokeRect(cx - 38, cy + 21, 116, 36); const v = String(Math.round(d.kmh)).padStart(3, ' '); [...v].forEach((c, i) => digit(c, cx - 31 + i * 21, cy + 27, 14, 24, '#ffb52e')); digit(String(d.gear), cx + 53, cy + 27, 14, 24, '#7dffa0');
      text('KM/H', cx - 2, cy + 69, 10, { align: 'center', stroke: 2.5 }); text('MARCIA', cx + 60, cy + 69, 10, { align: 'center', stroke: 2.5 });
      // boost: barra a tacche, in giallo la parte che si sta guadagnando. Piena, lampeggia
      const bx = W - 336, n = d.boost === null ? 0 : 14, full = d.boost > .97 && now % 400 < 200; if (n) { text('BOOST', bx, HH - 34, 14, { fill: full ? '#fff' : A }); if (d.boost > .2 && !d.boosting) badge(d.keys.boost, bx + 62, HH - 39, 15); }
      for (let i = 0; i < n; i++) { const f = (i + .5) / n, x = bx + i * 11.4; for (const [m, col] of [[1, INK], [0, f < d.boost ? full || d.boosting ? '#e8fbff' : '#58d8ff' : f < d.boost + d.pending ? '#ffd23c' : '#ffffff2e']]) { g.fillStyle = col; g.beginPath(); g.moveTo(x + 4 - m, HH - 27 - m); g.lineTo(x + 13 + m, HH - 27 - m); g.lineTo(x + 9 + m, HH - 12 + m); g.lineTo(x - m, HH - 12 + m); g.fill(); } } text(d.draft > .5 ? 'IN SCIA' : d.surf.toUpperCase(), bx + 162, HH - 34, 13, { align: 'right', fill: d.draft > .5 ? '#8be6ff' : '#fff' });
      // potenziamento in mano
      if (!d.free) { const s = 54, x = bx, y = HH - 110, I = ITEMS[d.item], hop = pop('item', d.item, 240); g.save(); g.translate(x + s / 2, y + s / 2); g.scale(1 + hop * .3, 1 + hop * .3); g.fillStyle = '#120d0ab8'; g.fillRect(-s / 2, -s / 2, s, s); g.lineWidth = 3.5; g.strokeStyle = I ? d.gold ? '#ffd23c' : I.color : '#ffffff40'; g.strokeRect(-s / 2, -s / 2, s, s); if (I) drawIcon(g, d.item, 0, 0, 44, d.gold); g.restore();
        if (I) { text(I.name.toUpperCase() + (d.gold ? ' D\'ORO' : ''), x - 1, y - 8, 17, { fill: d.gold ? '#ffd23c' : I.color }); badge(d.keys.item, x + s + 20, y + s / 2, 21); } else if (d.shield > 0) { g.globalAlpha = .4 + .6 * d.shield; drawIcon(g, 'guscio', x + s / 2, y + s / 2, 42); g.globalAlpha = 1; } else if (d.ram > 0) { g.globalAlpha = .4 + .6 * d.ram; drawIcon(g, 'ariete', x + s / 2, y + s / 2, 42); g.globalAlpha = 1; } }
      }
      flow(d, HH); charge(d, HH); alarm(d, HH);
      if (d.notes?.length) { const s = d.touch && W < 520 ? 40 : 50, x0 = W / 2 - s * .62; d.notes.forEach((o, i) => { const k = i ? s * .72 : s, x = i ? x0 + s * .5 + 8 + (i - .5) * (s * .72 + 5) : x0, y = 8 + s / 2 - (i ? s * .14 : 0); g.globalAlpha = i ? .8 : 1; sign(o.n, x, y, k); g.globalAlpha = 1; if (!i) text(o.d < 6 ? 'ORA' : Math.round(o.d / 10) * 10 + ' m', x, y + s / 2 + 12, 12, { align: 'center', stroke: 3 }); }); }
      // punti stile ed errori: salgono e sfumano sotto i messaggi
      (d.pops || []).forEach((o, i) => { const u = o.t / o.life, y = (d.touch ? 236 : 208) + i * 25 - (1 - Math.min(1, o.t * 9)) * 14, s = o.big ? 25 : 20; g.globalAlpha = Math.min(1, (1 - u) * 4); text(o.text, W / 2, y, s, { align: 'center', fill: o.bad ? '#ff8a72' : o.big ? gold(y, s) : '#fff', stroke: 5 }); g.globalAlpha = 1; });
      // messaggi
      if (d.msg) { const s = (d.msg.length > 12 ? 44 : 68) * (1 + pop('msg', d.msg, 170) * .5), y = d.touch ? 186 : 150; text(d.msg, W / 2 + 3, y + 4, s, { align: 'center', fill: '#5a1408', stroke: 13 }); text(d.msg, W / 2, y, s, { align: 'center', fill: gold(y, s), stroke: 7 }); } else pop('msg', '', 170);
    },
  };
}
