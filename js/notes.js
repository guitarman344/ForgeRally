// Note del navigatore ricavate dal circuito: curve da 1 (stretta) a 6 (veloce), tornanti, salti, dossi, massi e gallerie. Niente grafica né suoni.
const GRADES = [[17, 1], [24, 2], [33, 3], [46, 4], [66, 5], [105, 6]], FAR = [30, 40, 50, 60, 80, 100, 150, 200, 300];

export function buildNotes(track) {
  const S = track.samples, N = track.N, step = track.step, L = track.length, at = i => S[((i % N) + N) % N], notes = [];
  const k = S.map((_, i) => { let s = 0; for (let j = -3; j <= 3; j++) s += at(i + j).k; return s / 7; }), on = i => Math.abs(k[((i % N) + N) % N]) > .0075, side = i => Math.sign(k[((i % N) + N) % N]);
  let start = 0; while (on(start) && start < N) start++; // si parte da un punto dritto
  for (let i = start; i < start + N; i++) {
    if (!on(i)) continue; const dir = side(i), a = i; let angle = 0; const bend = [];
    while (i < start + N && on(i) && side(i) === dir) { const v = Math.abs(k[i % N]); angle += v * step; bend.push(v); i++; } i--;
    const deg = angle * 57.3; if (deg < 14) continue; const top = [...bend].sort((p, q) => q - p).slice(0, Math.max(3, bend.length * .25 | 0)), r = top.length / top.reduce((p, q) => p + q, 0), n = bend.length, third = f => bend.slice(n * f | 0, n * (f + .34) | 0).reduce((p, q) => p + q, 0) / Math.max(1, (n * (f + .34) | 0) - (n * f | 0));
    notes.push({ kind: 'turn', dir, s: a % N * step, end: (i + 1) % N * step, grade: deg > 135 && r < 27 ? 'T' : (GRADES.find(g => r < g[0]) || [0, 6])[1], tight: n > 14 && third(.66) > third(0) * 1.55, open: n > 14 && third(0) > third(.66) * 1.55, long: n * step > 125 });
  }
  const mark = (list, kind) => { for (const b of list) notes.push({ kind, s: b.at * L, end: (b.at * L + 12) % L }); };
  mark(track.def.ramps, 'salto'); mark(track.def.bumps, 'dosso'); mark(track.def.rocks, 'massi'); mark(track.def.tunnels, 'tunnel');
  notes.sort((p, q) => p.s - q.s);
  notes.forEach((n, i) => { n.gap = ((notes[(i + 1) % notes.length].s - n.end) % L + L) % L; if (n.gap > L * .6) n.gap = 0; /* la nota dopo comincia prima che questa finisca */ n.hard = n.kind === 'turn' && (n.grade === 'T' || n.grade < 4); });
  return notes;
}
// ritagli di voce da leggere per una nota. In pista si va forte: al massimo tre
export function words(n) {
  if (n.kind !== 'turn') return [{ massi: 'rock', tunnel: 'tunnel' }[n.kind] || n.kind];
  const w = [(n.dir > 0 ? 'd' : 's') + n.grade]; if (n.tight) w.push('tight'); else if (n.open) w.push('open'); else if (n.long) w.push('long');
  if (n.gap < 12) w.push('into'); else if (w.length < 2 && n.gap >= 60) w.push('m' + FAR.reduce((a, b) => Math.abs(b - n.gap) < Math.abs(a - n.gap) ? b : a)); return w;
}
export const label = n => n.kind === 'turn' ? (n.grade === 'T' ? 'tornante' : String(n.grade)) + (n.tight ? ' chiude' : n.open ? ' apre' : n.long ? ' lunga' : '') : { salto: 'salto', dosso: 'dosso', massi: 'massi', tunnel: 'galleria' }[n.kind];

// chi legge le note: tiene il segno lungo il giro e dice quando è ora della prossima
export function createReader(notes, length) {
  let i = 0; const ahead = (a, b) => ((b - a) % length + length) % length;
  return {
    seek(s) { i = 0; let best = 1e9; notes.forEach((n, k) => { const d = ahead(s + 14, n.s); if (d < best) { best = d; i = k; } }); },
    // le prossime k note ancora da affrontare, con la distanza
    next(s, k = 3) { const L = notes.map(n => ({ n, d: ahead(s, n.s), in: ahead(n.s, s) < ahead(n.s, n.end) })); return L.map(o => ({ ...o, d: o.in ? 0 : o.d })).sort((a, b) => a.d - b.d).slice(0, k); },
    // nota da leggere adesso, se è il momento. lead: anticipo in metri
    due(s, speed) { const n = notes[i], d = ahead(s, n.s); if (d > length * .8) { i = (i + 1) % notes.length; return null; } if (d > 26 + speed * 2.6) return null; i = (i + 1) % notes.length; return d < 8 ? null : n; },
  };
}
