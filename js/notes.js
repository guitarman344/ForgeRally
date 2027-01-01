// Note sullo schermo ricavate dal circuito: curve da 1 (stretta) a 6 (veloce), tornanti, salti, dossi, massi e gallerie. Niente grafica né suoni.
const GRADES = [[17, 1], [24, 2], [33, 3], [46, 4], [66, 5], [105, 6]];

export function buildNotes(track) {
  const S = track.samples, N = track.N, step = track.step, L = track.length, at = i => S[((i % N) + N) % N], notes = [];
  const k = S.map((_, i) => { let s = 0; for (let j = -3; j <= 3; j++) s += at(i + j).k; return s / 7; }), on = i => Math.abs(k[((i % N) + N) % N]) > .0075, side = i => Math.sign(k[((i % N) + N) % N]);
  let start = 0; while (on(start) && start < N) start++; // si parte da un punto dritto
  for (let i = start; i < start + N; i++) {
    if (!on(i)) continue; const dir = side(i), a = i; let angle = 0; const bend = [];
    while (i < start + N && on(i) && side(i) === dir) { const v = Math.abs(k[i % N]); angle += v * step; bend.push(v); i++; } i--;
    const deg = angle * 57.3; if (deg < 14) continue; const top = [...bend].sort((p, q) => q - p).slice(0, Math.max(3, bend.length * .25 | 0)), r = top.length / top.reduce((p, q) => p + q, 0), n = bend.length, third = f => bend.slice(n * f | 0, n * (f + .34) | 0).reduce((p, q) => p + q, 0) / Math.max(1, (n * (f + .34) | 0) - (n * f | 0));
    notes.push({ kind: 'turn', dir, s: a % N * step, end: (i + 1) % N * step, grade: deg > 135 && r < 27 ? 'T' : (GRADES.find(g => r < g[0]) || [0, 6])[1], tight: n > 14 && third(.66) > third(0) * 1.55, open: n > 14 && third(0) > third(.66) * 1.55 });
  }
  const mark = (list, kind) => { for (const b of list) notes.push({ kind, s: b.at * L, end: (b.at * L + 12) % L }); };
  mark(track.def.ramps, 'salto'); mark(track.def.leaps || [], 'salto'); mark(track.def.bumps, 'dosso'); mark(track.def.rocks, 'massi'); mark(track.def.tunnels, 'tunnel');
  notes.sort((p, q) => p.s - q.s);
  return notes;
}
// le prossime k note ancora da affrontare, con la distanza. s: punto del giro, length: lunghezza del circuito
export function nextNotes(notes, length, s, k = 3) {
  const ahead = (a, b) => ((b - a) % length + length) % length;
  return notes.map(n => ({ n, d: ahead(n.s, s) < ahead(n.s, n.end) ? 0 : ahead(s, n.s) })).sort((a, b) => a.d - b.d).slice(0, k);
}
