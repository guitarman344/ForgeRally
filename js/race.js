// Regole di gara senza grafica: griglia, avversari, urti, potenziamenti, massi, giri e classifica.
import { CARS, ITEMS, DIFFICULTY, RACE, RIVALS, PLAYER_PAINT } from './data.js';
import { createCar, placeOnTrack, stepCar, smoothSteer, DT } from './physics.js';
import { botInput, newMind } from './bot.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), KINDS = Object.keys(ITEMS), IDLE = { raw: 0, analog: true, gas: 0, brake: 1, hand: false, boost: false };

// grid: piloti già decisi, per le gare in rete. Chi ha net: true è guidato altrove e arriva da sync.js. Chi gioca qui è sempre l'ultimo dell'elenco.
export function createRace(track, { grid = null, car = 'mulo', difficulty = 'normale', free = false, laps = RACE.laps, rand = Math.random } = {}) {
  const L = track.length, N = track.N, diff = DIFFICULTY[difficulty], events = [];
  const racers = grid || (free ? [] : RIVALS.map(r => ({ ...r, cpu: true }))).concat({ name: 'Tu', car, lane: 0, paint: PLAYER_PAINT, player: true });
  racers.forEach((r, i) => { const slot = r.slot ?? i; // il giocatore parte in fondo alla griglia
    r.c = createCar(CARS[r.car], track, 0); placeOnTrack(r.c, track, N - 6 - slot * 4, free ? 0 : slot % 2 ? 3.2 : -3.2);
    r.c.q = track.query(r.c.x, r.c.z, r.c.idx);
    Object.assign(r, { lap: 0, lapT: 0, best: 0, last: 0, prevS: track.samples[r.c.idx].s, prog: 0, pos: slot + 1, done: 0, mind: newMind(r.lane, rand), itemT: 0, bump: 0, seen: 0, skill: 1 - (r.cpu ? rand() * .05 : 0), total: 0 });
  });
  const me = racers.at(-1), boxes = [], rocks = track.def.rocks.map(d => ({ ...d, s: d.at * L, lat: 0, phase: 'via', y: 40, t: 0, n: 0 }));
  if (!free) track.def.items.forEach((at, row) => [-5, 0, 5].forEach((lat, k) => { const i = Math.round(at * N) % N, p = track.samples[i]; boxes.push({ x: p.x - p.tz * lat, y: p.y + 1, z: p.z + p.tx * lat, kind: KINDS[(row + k) % 3], wait: 0 }); }));
  const pads = track.def.pads.map(p => ({ ...p, s: p.at * L }));
  const race = { racers, me, boxes, rocks, pads, events, free, laps, time: 0, started: false, auto: false, difficulty };
  const ahead = (a, b) => ((b - a) % L + L) % L; // distanza lungo la pista da a verso b

  function use(r) {
    const k = r.c.item; if (!k) return; r.c.item = null; events.push({ type: 'use', r, kind: k });
    if (k === 'turbina') r.c.turboT = ITEMS.turbina.time; if (k === 'guscio') r.c.shieldT = ITEMS.guscio.time;
    if (k === 'onda') for (const o of racers) if (o !== r && Math.hypot(o.c.x - r.c.x, o.c.z - r.c.z) < ITEMS.onda.range) { if (o.c.shieldT > 0) { o.c.shieldT = 0; events.push({ type: 'block', r: o, by: r }); } else { o.c.slowT = ITEMS.onda.time; events.push({ type: 'slowed', r: o, by: r }); } }
  }
  function hit(r, dvx, dvz, force) { // il guscio assorbe un colpo forte
    if (r.c.shieldT > 0) { if (force > 3) { r.c.shieldT = Math.min(r.c.shieldT, .15); events.push({ type: 'block', r }); } return; }
    const m = Math.hypot(dvx, dvz), k = m > 5 ? 5 / m : 1; r.c.vx += dvx * k; r.c.vz += dvz * k; // un urto da solo non decide la gara
  }
  function collide() {
    for (let i = 0; i < racers.length; i++) for (let j = i + 1; j < racers.length; j++) {
      const A = racers[i], B = racers[j], a = A.c, b = B.c; if (Math.abs(a.y - b.y) > 1.3 || (a.x - b.x) ** 2 + (a.z - b.z) ** 2 > 20) continue;
      let deep = 0, nx = 0, nz = 0, oa = 0, ob = 0;
      for (const u of [-1, 1]) for (const w of [-1, 1]) { const dx = b.x + Math.sin(b.h) * w - a.x - Math.sin(a.h) * u, dz = b.z + Math.cos(b.h) * w - a.z - Math.cos(a.h) * u, d = Math.hypot(dx, dz) || .01, o = 1.9 - d; if (o > deep) { deep = o; nx = dx / d; nz = dz / d; oa = u; ob = w; } }
      if (!deep) continue; const ma = a.spec.mass, mb = b.spec.mass, sum = ma + mb;
      a.x -= nx * deep * mb / sum; a.z -= nz * deep * mb / sum; b.x += nx * deep * ma / sum; b.z += nz * deep * ma / sum;
      const rel = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz; if (rel <= 0) continue; const imp = 1.15 * rel / sum;
      hit(A, -nx * imp * mb, -nz * imp * mb, rel); hit(B, nx * imp * ma, nz * imp * ma, rel);
      a.w = clamp(a.w + (Math.cos(a.h) * -nx - Math.sin(a.h) * -nz) * oa * rel * .04, -2.4, 2.4); b.w = clamp(b.w + (Math.cos(b.h) * nx - Math.sin(b.h) * nz) * ob * rel * .04, -2.4, 2.4);
      if (rel > 1.5 && A.bump <= 0 && B.bump <= 0) { events.push({ type: 'bump', a: A, b: B, force: rel, x: (a.x + b.x) / 2, y: a.y + .5, z: (a.z + b.z) / 2 }); A.bump = B.bump = .3; }
    }
  }
  function stepRocks(dt) { // un masso: avviso (1,8 s), caduta, sosta, poi si sbriciola
    for (const k of rocks) {
      k.t += dt; const was = k.phase;
      if (k.phase === 'via' && k.t > k.period - 6.4) { k.phase = 'avviso'; k.t -= k.period - 6.4; k.lat = k.lats[k.n++ % k.lats.length]; const p = track.samples[Math.round(k.s / track.step) % N]; k.x = p.x - p.tz * k.lat; k.z = p.z + p.tx * k.lat; k.ground = p.y; k.y = p.y + 30; }
      else if (k.phase === 'avviso') { k.y = k.ground + 30 * (1 - clamp((k.t - 1.2) / .6, 0, 1) ** 2) + 1; if (k.t > 1.8) { k.phase = 'fermo'; k.t -= 1.8; k.y = k.ground + 1; } }
      else if (k.phase === 'fermo' && k.t > 4) { k.phase = 'via'; k.t -= 4; }
      if (k.phase !== was) events.push({ type: 'rock', rock: k, phase: k.phase });
      if (k.phase === 'fermo' || (k.phase === 'avviso' && k.y < k.ground + 3)) for (const r of racers) {
        const dx = r.c.x - k.x, dz = r.c.z - k.z, d = Math.hypot(dx, dz) || .01; if (d > 2.7 || r.c.y > k.ground + 2.2) continue;
        const nx = dx / d, nz = dz / d, vn = -(r.c.vx * nx + r.c.vz * nz); r.c.x = k.x + nx * 2.7; r.c.z = k.z + nz * 2.7; if (vn > 0) { const s = Math.min(vn * 1.1, 14); if (r.c.shieldT > 0) hit(r, 0, 0, vn); else { r.c.vx += nx * s; r.c.vz += nz * s; } if (vn > 2 && r.bump <= 0) { r.bump = .4; events.push({ type: 'bump', a: r, b: null, force: vn, x: k.x, y: k.y, z: k.z }); } }
      }
    }
  }
  const obstacles = r => {
    const s = r.c.q.s, list = []; for (const o of racers) if (o !== r) { const d = ahead(s, o.c.q.s); if (d < 60) list.push({ dist: d, lat: o.c.lat, speed: o.c.speed }); }
    for (const k of rocks) if (k.phase !== 'via') { const d = ahead(s, k.s); if (d < 90) list.push({ dist: d, lat: k.lat, speed: 0, fixed: true }); } return list.sort((a, b) => a.dist - b.dist);
  };
  function think(r, tune) {
    const c = r.c, people = racers.filter(o => !o.cpu), gap = people.length ? people.reduce((s, o) => s + o.prog, 0) / people.length - r.prog : 0; // gli avversari restano vicini alle persone in gara
    c.band = r.done ? .8 : (diff.top * (1 + clamp(gap / 260, -1, 1) * RACE.band));
    const i = botInput(c, track, tune, { pace: diff.pace * r.skill * (r.done ? .8 : 1), mind: r.mind, obstacles: obstacles(r), error: diff.error });
    if (c.item) { r.itemT -= DT; if (r.itemT <= 0) { const near = racers.some(o => o !== r && Math.hypot(o.c.x - c.x, o.c.z - c.z) < 14); if (c.item === 'turbina' ? i.straight && !r.mind.err : near) use(r); } }
    r.mind.stuck = c.speed < 2.5 || c.forward < -1 ? r.mind.stuck + DT : 0; if (r.mind.stuck > 2.2) { placeOnTrack(c, track, c.idx); c.q = track.query(c.x, c.z, c.idx); r.mind.stuck = 0; r.prevS = track.samples[c.idx].s; }
    return i;
  }
  // scia: chi sta attaccato alla coda di un'altra auto prende velocità
  function slipstream(r) {
    const c = r.c, fx = Math.sin(c.h), fz = Math.cos(c.h); let pull = 0;
    if (c.speed > 24 && c.grounded) for (const o of racers) if (o !== r && o.c.speed > 20) { const dx = o.c.x - c.x, dz = o.c.z - c.z, f = dx * fx + dz * fz, l = Math.abs(dx * -fz + dz * fx); if (f > 3 && f < 22 && l < 1.9) pull = Math.max(pull, 1 - Math.max(0, f - 12) / 10); }
    const was = c.draft; c.draft = clamp(was + (pull > was ? 1.1 : -1.4) * DT, 0, Math.max(pull, was)); if (was < .55 && c.draft >= .55 && race.time - (r.drafted || -9) > 12) { r.drafted = race.time; events.push({ type: 'draft', r }); }
  }
  race.launch = (r = me) => { r.c.turboT = 1.1; events.push({ type: 'launch', r }); }; // gas premuto un attimo prima del via
  race.use = (r = me) => use(r);
  race.reset = () => { placeOnTrack(me.c, track, me.c.idx); me.c.q = track.query(me.c.x, me.c.z, me.c.idx); me.prevS = track.samples[me.c.idx].s; };
  race.sync = t => { // in rete fa fede l'orologio del server: se qui si è perso tempo, tempo e massi lo raggiungono
    const d = t - race.time; if (Math.abs(d) < .05) return; race.time = t; me.lapT += d;
    if (d < 0) for (const k of rocks) k.t += d; else for (let left = d; left > 0; left -= DT) stepRocks(Math.min(left, DT));
    if (d > 1) events.length = 0; // dopo un'assenza lunga i massi caduti nel frattempo non fanno rumore tutti insieme
  };
  race.step = (input, tune) => {
    events.length = 0; if (!race.started) return; race.time += DT;
    for (const r of racers) {
      const c = r.c, i = r.net ? race.time - r.seen > .5 ? IDLE : r.input || IDLE : r.cpu || r.done || race.auto ? think(r, tune) : input; r.input = i; r.bump -= DT;
      slipstream(r); smoothSteer(c, i.raw, i.analog); stepCar(c, i, track, tune);
    }
    collide(); stepRocks(DT);
    for (const r of racers) {
      const c = r.c, s = c.q.s; r.lapT += DT;
      if (r.prevS > .75 * L && s < .25 * L) { r.lap++; if (r.lap > (r.top || 0)) { r.top = r.lap; if (r.lap > 1) { r.last = r.lapT; if (!r.best || r.lapT < r.best) r.best = r.lapT; } r.lapT = 0; if (!free && r.lap > laps && !r.done && !r.net) { r.done = race.time; } events.push({ type: 'lap', r }); } } else if (r.prevS < .25 * L && s > .75 * L) r.lap--;
      r.prevS = s; r.prog = (r.lap - 1) * L + s;
      for (const p of pads) if (c.grounded && Math.abs(s - p.s) < 3 && Math.abs(c.lat - p.lat) < 2.4 && c.turboT < .4) { c.turboT = .9; events.push({ type: 'pad', r }); }
      if (!race.remote) for (const b of boxes) if (b.wait <= 0 && !c.item && Math.abs(c.y - b.y) < 2.5 && (c.x - b.x) ** 2 + (c.z - b.z) ** 2 < 4.4) { c.item = b.kind; b.wait = 5; r.itemT = .8 + rand() * 3; b.kind = KINDS[(KINDS.indexOf(b.kind) + 1) % 3]; events.push({ type: 'pick', r, box: b }); }
    }
    for (const b of boxes) b.wait -= DT;
    race.order = [...racers].sort((a, b) => a.done && b.done ? a.done - b.done : a.done ? -1 : b.done ? 1 : b.prog - a.prog); race.order.forEach((r, i) => { r.pos = i + 1; });
  };
  race.order = [...racers];
  return race;
}
