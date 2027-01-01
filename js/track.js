// Trasforma i punti della pista in campioni ogni 2 m circa e risponde a "cosa c'è sotto l'auto?".
const cr = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);

export function buildTrack(def) {
  const P = def.points, n = P.length, raw = [];
  let zone = P[0][4], surf = P[0][5];
  for (let i = 0; i < n; i++) {
    const [a, b, c, d] = [P[(i + n - 1) % n], P[i], P[(i + 1) % n], P[(i + 2) % n]];
    if (b[4]) { zone = b[4]; surf = b[5]; }
    for (let k = 0; k < 40; k++) {
      const t = k / 40;
      raw.push({ x: cr(a[0], b[0], c[0], d[0], t), z: cr(a[1], b[1], c[1], d[1], t), y: cr(a[2], b[2], c[2], d[2], t), half: (b[3] + (c[3] - b[3]) * t) / 2, surf, zone });
    }
  }
  // ricampiona a passo costante
  const cum = [0];
  for (let i = 1; i <= raw.length; i++) {
    const p = raw[i - 1], q = raw[i % raw.length];
    cum.push(cum[i - 1] + Math.hypot(q.x - p.x, q.z - p.z));
  }
  const length = cum[raw.length], N = Math.round(length / 2), step = length / N, S = [];
  for (let i = 0, j = 0; i < N; i++) {
    const s = i * step;
    while (cum[j + 1] < s) j++;
    const t = (s - cum[j]) / (cum[j + 1] - cum[j]), p = raw[j], q = raw[(j + 1) % raw.length];
    const L = k => p[k] + (q[k] - p[k]) * t;
    S.push({ s, x: L('x'), z: L('z'), y: L('y'), half: L('half'), surf: p.surf, zone: p.zone });
  }
  for (const b of def.bumps) {
    const c = b.at * length;
    for (const p of S) { const u = (p.s - c) / b.len; if (Math.abs(u) < 0.5) p.y += b.h * (0.5 + 0.5 * Math.cos(u * 2 * Math.PI)); }
  }
  // salti a tutta larghezza: rampa che si impenna fino al labbro, poi (con gap) un fosso da scavalcare e la discesa dove si atterra. Chi arriva piano scende nel fosso e risale
  const leaps = (def.leaps || []).map(j => ({ up: 26, h: 2.6, gap: 0, pit: 0, down: 34, ...j, s0: j.at * length }));
  for (const p of S) p.base = p.y; // quota del terreno attorno, senza i salti
  for (const j of leaps) for (const p of S) {
    const d = ((p.s - j.s0) % length + length) % length, e = d - j.up, l = e - j.gap;
    if (d <= j.up) p.y += j.h * (d / j.up) ** 1.7;
    else if (e < j.gap) { const t = e / j.gap; p.y += t < .2 ? (j.h + j.pit) * (.5 + .5 * Math.cos(Math.PI * t / .2)) - j.pit : -j.pit * (.5 + .5 * Math.cos(Math.PI * (t - .2) / .8)); } // risale piano: una parete ripida sparerebbe in aria chi atterra corto
    else if (!j.gap && l < j.down) { const t = l / j.down; p.y += j.h * .88 * (.5 + .5 * Math.cos(Math.PI * t)); }
  }
  const ramps = def.ramps.map(r => ({ ...r, s0: r.at * length })), tunnels = (def.tunnels || []).map(t => ({ a: Math.round(t.at * length / step), b: Math.round((t.at * length + t.len) / step) }));
  for (const t of tunnels) for (let i = t.a; i <= t.b; i++) S[i % N].cave = true; // galleria
  S.forEach((p, i) => {
    const a = S[(i + N - 1) % N], b = S[(i + 1) % N], l = Math.hypot(b.x - a.x, b.z - a.z);
    p.tx = (b.x - a.x) / l; p.tz = (b.z - a.z) / l;
  });
  S.forEach((p, i) => { // curvatura con segno: positiva = curva a destra
    const a = S[(i + N - 2) % N], b = S[(i + 2) % N];
    p.k = (-a.tz * b.tx + a.tx * b.tz) / (4 * step);
  });

  function nearest(x, z, hint) {
    let best = 0, bd = Infinity;
    const scan = (from, to) => { for (let j = from; j <= to; j++) { const i = (j + N) % N, d = (S[i].x - x) ** 2 + (S[i].z - z) ** 2; if (d < bd) { bd = d; best = i; } } };
    if (hint >= 0) scan(hint - 14, hint + 14);
    if (bd > 900) { bd = Infinity; scan(0, N - 1); }
    return best;
  }
  function query(x, z, hint = -1) {
    let i = nearest(x, z, hint);
    let p = S[i], u = (x - p.x) * p.tx + (z - p.z) * p.tz;
    if (u < 0) { i = (i + N - 1) % N; p = S[i]; }
    const q = S[(i + 1) % N], dx = q.x - p.x, dz = q.z - p.z;
    const t = Math.max(0, Math.min(1, ((x - p.x) * dx + (z - p.z) * dz) / (dx * dx + dz * dz)));
    let tx = p.tx + (q.tx - p.tx) * t, tz = p.tz + (q.tz - p.tz) * t; const l = Math.hypot(tx, tz); tx /= l; tz /= l;
    const lat = (x - p.x - dx * t) * -tz + (z - p.z - dz * t) * tx; // positivo = a destra
    let y = p.y + (q.y - p.y) * t, grad = (q.y - p.y) / step;
    const s = p.s + t * step, half = p.half + (q.half - p.half) * t;
    for (const r of ramps) if (s >= r.s0 && s < r.s0 + r.len && lat > r.from && lat < r.to) { y += r.h * (s - r.s0) / r.len; grad += r.h / r.len; }
    return { i, s, lat, y, grad, tx, tz, half, wall: half + def.verge, surf: Math.abs(lat) > half ? 'bordo' : p.surf, road: p.surf };
  }
  // traiettoria: un elastico teso dentro la pista, poi ammorbidito. La usano gli avversari.
  const lim = i => S[i].half - 1.9; let line = new Float64Array(N); const X = i => S[i].x - S[i].tz * line[i], Z = i => S[i].z + S[i].tx * line[i];
  for (let n = 0; n < 500; n++) for (let i = 0; i < N; i++) { const a = (i + N - 2) % N, b = (i + 2) % N, d = ((X(a) + X(b)) / 2 - X(i)) * -S[i].tz + ((Z(a) + Z(b)) / 2 - Z(i)) * S[i].tx; line[i] = Math.max(-lim(i), Math.min(lim(i), line[i] + d * .9)); }
  for (let n = 0; n < 6; n++) line = line.map((_, i) => { let s = 0; for (let j = -7; j <= 7; j++) s += line[(i + j + N) % N]; return s / 15; });
  const lineK = line.map((_, i) => { const a = (i + N - 5) % N, b = (i + 5) % N, ax = X(i) - X(a), az = Z(i) - Z(a), bx = X(b) - X(i), bz = Z(b) - Z(i); return 2 * (ax * bz - az * bx) / ((Math.hypot(ax, az) + Math.hypot(bx, bz)) * Math.hypot(ax, az) * Math.hypot(bx, bz) || 1) * 1; });
  return { def, line, lineK, leaps, samples: S, N, step, length, ramps, tunnels, query };
}
