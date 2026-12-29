// Registra la gara (30 fotogrammi al secondo) e la rimette in scena con auto "fantasma" che hanno gli stessi campi di quelle vere.
import { CARS, ITEMS, ARCADE } from './data.js';
import { DT } from './physics.js';

const F = 20, EVERY = 2, HZ = 1 / (DT * EVERY), MAX = 60 * 60 * 8 / EVERY; // al massimo 8 minuti
const SURF = ['asfalto', 'sterrato', 'fango', 'neve', 'bordo'], PH = ['via', 'avviso', 'fermo'], KINDS = Object.keys(ITEMS);
const lerp = (a, b, t) => a + (b - a) * t, turn = (a, b, t) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * t;

export function createRecorder(track) {
  let race = null, chunks = [], n = 0, tick = 0, marks = [], log = [], extra = [], cars = 0, boxes = 0, rocks = 0, size = 0, lastPos = 0; const PER = 300; // blocchi da 10 secondi, creati quando servono
  const at = f => [chunks[f / PER | 0], (f % PER) * size];
  const mark = (score, what, before = 2.6, after = 2.4) => marks.push({ t: n / HZ, score, what, before, after });
  return {
    get length() { return Math.max(0, (n - 1) / HZ); }, get ready() { return n > HZ * 3; }, get race() { return race; },
    start(r) { race = r; chunks = []; marks = []; log = []; extra = []; n = tick = 0; cars = r.racers.length; boxes = r.boxes.length; rocks = r.rocks.length; size = cars * F + boxes + rocks * 5; lastPos = r.me.pos; },
    step() { // chiamata dopo ogni passo di gara
      if (!race || n >= MAX) return; const me = race.me;
      for (const e of race.events) { if (e.type === 'use' || e.type === 'slowed' || e.type === 'block' || e.type === 'rock' || e.type === 'bump' || e.type === 'spin' || e.type === 'pop' || e.type === 'smash') log.push({ f: n, type: e.type, kind: e.kind, gold: e.gold, i: race.racers.indexOf(e.r), k: race.rocks.indexOf(e.rock), phase: e.phase, x: e.x, y: e.y, z: e.z, force: e.force });
        if (e.type === 'bump' && (e.a === me || e.b === me)) mark(1.2 + Math.min(2, e.force / 5), e.b ? 'Contatto' : 'Masso'); if (e.type === 'use' && e.r === me) mark(1.6, ITEMS[e.kind].name); if (e.type === 'spin' && (e.r === me || e.by === me)) mark(3.4, e.r === me ? 'Testacoda' : 'Centro!'); if (e.type === 'smash' && e.r === me) mark(3.2, 'Sfondato!'); if (e.type === 'style' && e.r === me && e.kind === 'sfioro') mark(2.4, 'Sfiorato'); if (e.type === 'lap' && e.r === me && me.done) mark(9, 'Arrivo', 5, 3.4); }
      for (const e of me.c.events) { if (e.type === 'land' && e.air > .3) mark(2 + e.air * 2.5, 'Salto', 2.6 + e.air, 1.6); if (e.type === 'bank' && (e.level ? e.level > 1 : e.amount > .16)) mark(1.4 + e.amount * 4, 'Traverso', 3.4, .8); if (e.type === 'wall' && e.force > 6) mark(1.5, 'Botta'); }
      if (me.pos < lastPos && race.time > 4) mark(2.6, 'Sorpasso', 3, 2.2); lastPos = me.pos;
      if (tick++ % EVERY) return; if (n % PER === 0) chunks.push(new Float32Array(PER * size)); const [d, o0] = at(n); let o = o0;
      for (const r of race.racers) { const c = r.c, B = c.body; d.set([c.x, c.y, c.z, c.h, c.grad || 0, c.vy, B.pitch, B.roll, B.y, c.wheel, c.forward || 0, c.vx, c.vz, c.slip, c.throttle, c.shieldT, c.idx, r.pos + Math.max(0, r.lap) * 10, (c.grounded ? 1 : 0) + (c.spin ? 2 : 0) + (c.boosting ? 4 : 0) + (r.input?.hand ? 8 : 0) + (c.slowT > 0 ? 16 : 0) + SURF.indexOf(c.surf) * 32 + (c.drift ? 1024 + ARCADE.charge.filter(t => c.charge >= t).length * 256 : 0) + (c.ramT > 0 ? 2048 : 0) + (c.spinT > 0 ? 4096 : 0), c.lat], o); o += F; }
      for (const b of race.boxes) d[o++] = KINDS.indexOf(b.kind) + (b.wait <= 0 ? 8 : 0); if (race.shots.length || race.traps.length) extra[n] = { shots: race.shots.map(s => ({ id: s.id, x: s.x, y: s.y, z: s.z, h: s.h })), traps: race.traps.map(t => ({ ...t, by: null })) };
      for (const k of race.rocks) { d.set([k.x || 0, k.y, k.z || 0, k.ground || 0, PH.indexOf(k.phase) + Math.min(.99, k.t / 20)], o); o += 5; } n++;
    },
    // i momenti migliori: si prendono i più spettacolari, senza ripetizioni, e si uniscono quelli vicini
    best(max = 9) {
      const len = (n - 1) / HZ, seen = {}, pick = [{ t: 0, score: 8, what: 'Partenza', before: 0, after: 6 }, ...marks].sort((a, b) => b.score - a.score).filter(m => { const c = seen[m.what] = (seen[m.what] || 0) + 1; return c <= 3; }).slice(0, max).sort((a, b) => a.t - b.t), out = [];
      for (const m of pick) { const a = Math.max(0, m.t - m.before), b = Math.min(len, m.t + m.after), l = out.at(-1); if (l && a < l.b + .8 && Math.max(l.b, b) - l.a > 11) { if (b - l.b > 1.5) out.push({ a: l.b, b, what: m.what, score: m.score }); } else if (l && a < l.b + .8) { l.b = Math.max(l.b, b); if (m.score > l.score) { l.score = m.score; l.what = m.what; } } else out.push({ a, b, what: m.what, score: m.score }); } return out;
    },
    // copia della gara da mostrare: stessi piloti e stesse auto, ma guidati dalla registrazione
    ghost() {
      const src = race, racers = src.racers.map(r => ({ name: r.name, car: r.car, paint: r.paint, cpu: r.cpu, player: r.player, pos: 1, lap: 0, input: { hand: false }, c: { spec: CARS[r.car], events: [], body: {}, q: null, item: null, turboT: 0, box: r.c.box, top: r.c.top } }));
      const g = { racers, me: racers[src.racers.indexOf(src.me)], boxes: src.boxes.map(b => ({ ...b })), rocks: src.rocks.map(k => ({ ...k })), order: [...racers], events: [], shots: [], traps: [], laps: src.laps, free: src.free, ghost: true, now: 0 };
      const place = (t, i, out) => { const f = Math.max(0, Math.min(n - 1.001, t * HZ)), a = Math.floor(f), u = f - a, [d, o] = at(a), [e, p] = at(Math.min(n - 1, a + 1)), k = i * F; out.x = lerp(d[o + k], e[p + k], u); out.y = lerp(d[o + k + 1], e[p + k + 1], u); out.z = lerp(d[o + k + 2], e[p + k + 2], u); out.h = turn(d[o + k + 3], e[p + k + 3], u); out.idx = d[o + k + 16]; out.air = !(d[o + k + 18] & 1); return out; };
      g.where = (t, r = g.me) => place(t, racers.indexOf(r), {}); g.airAt = (t, r = g.me) => g.where(t, r).air;
      g.seek = t => {
        g.now = t; const f = Math.max(0, Math.min(n - 1.001, t * HZ)), a = Math.floor(f), u = f - a, [d, o0] = at(a), [e, p0] = at(Math.min(n - 1, a + 1)); let o = o0, p = p0;
        for (const r of racers) { const c = r.c, L = j => lerp(d[o + j], e[p + j], u), B = c.body; c.x = L(0); c.y = L(1); c.z = L(2); c.h = turn(d[o + 3], e[p + 3], u); c.grad = L(4); c.vy = L(5); B.pitch = L(6); B.roll = L(7); B.y = L(8); c.wheel = L(9); c.forward = L(10); c.vx = L(11); c.vz = L(12); c.slip = L(13); c.throttle = L(14); c.shieldT = L(15); c.idx = d[o + 16]; c.lat = L(19);
          const pl = d[o + 17], w = d[o + 18]; r.pos = pl % 10; r.lap = Math.floor(pl / 10); c.grounded = !!(w & 1); c.spin = !!(w & 2); c.boosting = !!(w & 4); r.input.hand = !!(w & 8); c.slowT = w & 16 ? 1 : 0; c.surf = SURF[(w >> 5) & 7]; c.drift = w & 1024 ? 1 : 0; c.charge = w & 768 ? ARCADE.charge[((w >> 8) & 3) - 1] : 0; c.ramT = w & 2048 ? 2 : 0; c.spinT = w & 4096 ? .5 : 0; c.speed = Math.hypot(c.vx, c.vz); const s = track.samples[c.idx]; c.q = { i: c.idx, s: s.s, tx: s.tx, tz: s.tz, y: s.y, lat: c.lat }; o += F; p += F; }
        for (const b of g.boxes) { const v = d[o++]; p++; b.kind = KINDS[v & 7]; b.wait = v & 8 ? 0 : 1; }
        const X = extra[a], Y = extra[a + 1]; g.traps = X?.traps || []; g.shots = (X?.shots || []).map(s => { const q = Y?.shots.find(o => o.id === s.id); return q ? { ...s, x: lerp(s.x, q.x, u), y: lerp(s.y, q.y, u), z: lerp(s.z, q.z, u) } : s; });
        for (const k of g.rocks) { const v = d[o + 4], same = Math.floor(v) === Math.floor(e[p + 4]); k.x = d[o]; k.y = same ? lerp(d[o + 1], e[p + 1], u) : d[o + 1]; k.z = d[o + 2]; k.ground = d[o + 3]; k.phase = PH[Math.floor(v)]; k.t = v % 1 * 20; o += 5; p += 5; }
        g.order.sort((a, b) => a.pos - b.pos);
      };
      g.log = (a, b) => log.filter(e => e.f / HZ > a && e.f / HZ <= b); return g;
    },
  };
}
