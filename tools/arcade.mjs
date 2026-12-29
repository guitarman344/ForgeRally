// Controlla che la guida arcade resti pronta e divertente: manovre misurate su un piano infinito. "node tools/arcade.mjs v" le mostra passo per passo.
import { CARS, TUNINGS, ARCADE } from '../js/data.js';
import { createCar, stepCar, smoothSteer, SPIN } from '../js/physics.js';

const tune = TUNINGS.arcade, plane = surf => ({ N: 1, def: { wet: 0 }, samples: [{ x: 0, y: 0, z: 0, tx: 0, tz: 1, s: 0, surf }], query: () => ({ i: 0, s: 0, lat: 0, y: 0, grad: 0, tx: 0, tz: 1, half: 1e6, wall: 2e6, surf, road: surf }) });
const deg = a => a * 180 / Math.PI, verbose = process.argv[2]; let bad = 0;
const check = (what, v, lo, hi) => { const ok = v >= lo && v <= hi; bad += !ok; console.log(`${ok ? 'ok ' : 'NO '} ${what}: ${v.toFixed(2)} (atteso ${lo}-${hi})`); };
function drive(car, surf, from, steps, analog = false) { // steps: [secondi, comandi]. Restituisce lo stato a ogni passo
  const T = plane(surf), c = createCar(CARS[car], T), out = [], log = []; stepCar(c, { raw: 0, gas: 0, brake: 0 }, T, tune); c.vz = from * c.top; let k = 0, th = Math.atan2(c.vx, c.vz);
  for (const [sec, cmd] of steps) for (let n = Math.round(sec * 60); n > 0; n--) { const i = { raw: 0, gas: 0, brake: 0, hand: false, ...cmd }; smoothSteer(c, i.raw, analog); stepCar(c, i, T, tune); const now = Math.atan2(c.vx, c.vz), path = Math.atan2(Math.sin(th - now), Math.cos(th - now)) * 60; th = now; out.push({ t: ++k / 60, v: c.speed, u: c.speed / c.top, slip: deg(c.slip), path, r: c.speed / Math.max(Math.abs(path), 1e-6), boost: c.boosting, drift: c.drift, charge: c.charge }); for (const e of c.events) log.push({ ...e, t: k / 60 }); }
  if (verbose) console.log(surf, out.filter((_, i) => i % 12 === 11).map(p => `${p.t.toFixed(1)}s ${p.v.toFixed(0)} ${p.slip.toFixed(0)}° r${Math.min(999, p.r).toFixed(0)}${p.boost ? '*' : ''}`).join(' | ')); return { out, log, c };
}
const at = ({ out }, t) => out.find(p => p.t >= t - 1e-6) || out.at(-1), when = ({ out }, u) => out.find(p => p.u >= u)?.t ?? 99;
for (const car of Object.keys(CARS)) {
  console.log(CARS[car].name); const go = drive(car, 'asfalto', 0, [[9, { gas: 1 }]]);
  check('secondi da fermo a metà velocità', when(go, .5), .9, 1.7); check('secondi da fermo al 90%', when(go, .9), 2.6, 4.8); check('velocità massima (m/s)', at(go, 9).v, 49, 62);
  const flick = drive(car, 'asfalto', .8, [[.5, { gas: 1, raw: 1 }]], true); check('risposta: secondi per girare a 0,5 rad/s con la leva', flick.out.find(p => Math.abs(p.path) > .5)?.t ?? 9, 0, .14);
  const grip = drive(car, 'asfalto', .85, [[2, { gas: 1, raw: 1 }]]), slide = drive(car, 'asfalto', .85, [[2.4, { gas: 1, raw: 1, hand: true }], [.6, { gas: 1 }]]);
  check('raggio della curva senza derapare', at(grip, 1.5).r, 30, 52); check('in derapata il raggio si stringe di (volte)', at(grip, 1.5).r / at(slide, 1.5).r, 1.3, 1.9);
  check('gradi di traverso in derapata', Math.abs(at(slide, 1.5).slip), 34, 58); check('velocità tenuta in derapata', at(slide, 2.4).u, .7, .97); check('livello di turbo dopo 2,4 s', slide.log.find(e => e.type === 'bank')?.level ?? 0, 2, 3); check('velocità mezzo secondo dopo il turbo', at(slide, 2.95).u, .9, 1.3); check('gradi rimasti mezzo secondo dopo', Math.abs(at(slide, 2.95).slip), 0, 8);
  const tap = drive(car, 'sterrato', .8, [[.1, { gas: 1, raw: 1, hand: true }], [1, { gas: 1, raw: 1 }], [.5, { gas: 1 }]]); check('con un tocco la derapata dura finché si sterza (s)', tap.log.find(e => e.type === 'bank')?.t ?? 0, 1.1, 1.45);
  const wide = drive(car, 'asfalto', .85, [[.4, { gas: 1, raw: 1, hand: true }], [1, { gas: 1, raw: -1, hand: true }]]); check('controsterzando in derapata la curva si allarga: raggio', at(wide, 1.3).r, 60, 140);
  check('neve: raggio senza derapare', at(drive(car, 'neve', .85, [[2, { gas: 1, raw: 1 }]]), 1.5).r, 34, 66); check('frenata: secondi da 90% a 40%', drive(car, 'asfalto', .9, [[2, { brake: 1 }]]).out.find(p => p.u < .4)?.t ?? 9, .5, 1);
}
{ const T = plane('asfalto'), c = createCar(CARS.mulo, T); stepCar(c, { raw: 0, gas: 1, brake: 0 }, T, tune); c.vz = 45; c.spinT = SPIN; for (let k = 0; k < 66; k++) stepCar(c, { raw: 1, gas: 1, brake: 0 }, T, tune); check('dopo un testacoda: gradi fuori asse', Math.abs(deg(Math.atan2(Math.sin(c.h), Math.cos(c.h)))), 0, 4); check('dopo un testacoda: velocità', c.speed, 12, 26); }
process.exit(bad ? 1 : 0);
