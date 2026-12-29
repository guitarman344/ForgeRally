// Auto in rete: chi la guida manda stato e comandi, gli altri la fanno proseguire con la stessa fisica fino al presente. Usato dal gioco e dal server.
import { ITEMS, swapCrate } from './data.js';
import { stepCar, smoothSteer, DT, SPIN } from './physics.js';

const NUM = ['x', 'y', 'z', 'vx', 'vy', 'vz', 'h', 'w', 'steer', 'boost', 'turboT', 'slowT', 'shieldT', 'band', 'draft', 'ramT', 'spinT', 'turn', 'drift', 'charge', 'driftTime', 'flow'], HEAD = 9;
export const VERSION = 2; // cambia insieme a questi elenchi o alla guida: il server rifiuta chi ha una versione diversa
export const SIZE = HEAD + NUM.length, speedOf = p => Math.hypot(p[HEAD + 3], p[HEAD + 5]);
const round = v => Math.round(v * 1000) / 1000, turn = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

export function pack(race, r) {
  const c = r.c, i = r.input || {};
  return [race.time, r.lap, r.best, r.done, (i.hand ? 1 : 0) + (i.boost ? 2 : 0) + (i.analog ? 4 : 0) + (c.grounded ? 8 : 0), i.raw || 0, i.gas || 0, i.brake || 0, r.tidy || 0, ...NUM.map(k => c[k])].map(round);
}

// keep: quanta parte dello scarto resta da recuperare nei pacchetti successivi. 0 = subito a posto (server), .7 = correzione morbida (schermo)
export function unpack(race, r, p, track, tune, keep = 0) {
  if (r.seen && p[0] <= r.seen) return;
  const c = r.c, was = { x: c.x, z: c.z, h: c.h }, first = !r.seen, f = p[4], L = track.length; r.seen = p[0] || DT;
  r.input = { hand: !!(f & 1), boost: !!(f & 2), analog: !!(f & 4), raw: p[5], gas: p[6], brake: p[7] };
  NUM.forEach((k, i) => { c[k] = p[HEAD + i]; }); c.grounded = !!(f & 8); c.speed = Math.hypot(c.vx, c.vz); c.q = track.query(c.x, c.z, c.idx); c.idx = c.q.i;
  const prog = (p[1] - 1) * L + c.q.s;
  for (let n = Math.round(Math.min(.25, Math.max(0, race.time - p[0])) / DT); n > 0; n--) { smoothSteer(c, r.input.raw, r.input.analog); stepCar(c, r.input, track, tune); }
  if (keep && !first && Math.hypot(was.x - c.x, was.z - c.z) < 8) { c.x += (was.x - c.x) * keep; c.z += (was.z - c.z) * keep; c.h += turn(c.h, was.h) * keep; }
  c.q = track.query(c.x, c.z, c.idx); c.idx = c.q.i; c.lat = c.q.lat;
  r.prevS = c.q.s; r.lap = r.top = 1 + Math.round((prog - r.prevS) / L); r.best = p[2]; r.done = p[3]; r.tidy = p[8]; // il giro si ricava dalla strada fatta: sul traguardo non può saltare avanti e indietro
}

// potenziamenti: decide il server, qui si applica l'esito. e: [tipo, pilota, valore, cassa]
export const packEvent = (race, e, num) => e.type === 'pick' ? ['pick', num(e.r), e.r.c.item, race.boxes.indexOf(e.box), e.r.c.gold ? 1 : 0] : e.type === 'use' ? ['use', num(e.r), e.kind, e.to ? num(e.to) : -1, e.gold ? 1 : 0] : e.type === 'spin' ? ['spin', num(e.r), num(e.by), e.kind] : (e.type === 'slowed' || e.type === 'block') && e.by ? [e.type, num(e.r), num(e.by)] : null;
export function applyEvent(race, [type, i, v, b, gold], byNum) {
  const r = byNum(i), c = r.c;
  if (type === 'pick') { const box = race.boxes[b]; c.item = v; c.gold = !!gold; box.wait = 5; box.kind = swapCrate(v); race.events.push({ type, r, box }); }
  if (type === 'use') { const to = byNum(b); c.item = null; c.gold = false; race.fire(r, v, !!gold, to); race.events.push({ type, r, kind: v, gold: !!gold, to }); }
  if (type === 'spin') { c.spinT = SPIN; r.safe = 3.2; race.events.push({ type, r, by: byNum(v), kind: b }); for (const o of race.shots) if (o.to === r && o.dist < 30) o.gone = true; }
  if (type === 'slowed') { c.slowT = ITEMS.onda.time; race.events.push({ type, r, by: byNum(v) }); }
  if (type === 'block') { c.shieldT = 0; race.events.push({ type, r, by: byNum(v) }); }
}
