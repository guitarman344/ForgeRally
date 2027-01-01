// Confronta la guida classica con le misure di docs/guida-classica.md, su un piano infinito. Velocità in centesimi della massima.
import { CARS, TUNINGS } from '../js/data.js';
import { createCar, stepCar, smoothSteer } from '../js/physics.js';

const tune = TUNINGS.classica, plane = surf => ({ N: 1, def: { wet: 0 }, samples: [{ x: 0, y: 0, z: 0, tx: 0, tz: 1, s: 0, surf }], query: () => ({ i: 0, s: 0, lat: 0, y: 0, grad: 0, tx: 0, tz: 1, half: 1e6, wall: 2e6, surf, road: surf }) });
const deg = a => a * 180 / Math.PI; let bad = 0;
const check = (what, v, lo, hi) => { const ok = v >= lo && v <= hi; bad += !ok; console.log(`${ok ? 'ok ' : 'NO '} ${what}: ${v.toFixed(2)} (atteso ${lo}-${hi})`); };
// steps: [secondi, comandi]. Restituisce lo stato ogni 0,1 s
function drive(car, surf, from, steps) {
  const T = plane(surf), c = createCar(CARS[car], T), out = []; stepCar(c, { raw: 0, gas: 0, brake: 0 }, T, tune); c.vz = from * c.top; let k = 0, path = 0;
  for (const [sec, cmd] of steps) for (let n = Math.round(sec * 60); n > 0; n--) { const i = { raw: 0, gas: 0, brake: 0, ...cmd }, a = Math.atan2(c.vx, c.vz); smoothSteer(c, i.raw, false); stepCar(c, i, T, tune); const b = Math.atan2(c.vx, c.vz); path += (Math.atan2(Math.sin(a - b), Math.cos(a - b)) * 60 - path) * .2; if (++k % 6 === 0) out.push({ t: k / 60, u: c.speed / c.top * 100, slip: deg(c.slip), w: -c.w, path, g: c.gear }); }
  return out;
}
const verbose = process.argv[2], show = (n, o) => verbose && console.log(n, o.filter((_, i) => i % 2 === 1).map(p => `${p.t.toFixed(1)}s ${p.u.toFixed(0)}% ${p.slip.toFixed(0)}° ${p.path.toFixed(2)} m${p.g}`).join(' | '));
const at = (o, t) => o.find(p => p.t >= t - 1e-6) || o.at(-1), when = (o, u) => o.find(p => p.u >= u)?.t ?? 99;
for (const car of ['grillo', 'mulo', 'vespro']) { // le auto arrivate dopo sono pensate per la guida arcade
  console.log(CARS[car].name);
  const go = drive(car, 'asfalto', 0, [[16, { gas: 1 }]]); show('partenza', go);
  check('partenza: secondi per arrivare a 34%', when(go, 34), 2.2, 3.3); check('partenza: secondi per arrivare a 68%', when(go, 68), 4.4, 5.9); check('velocità dopo 16 s', at(go, 16).u, 95, 102);
  // i limiti minimi del traverso servono: sotto, l'auto sembra sui binari. Serve anche il massimo della rotazione: sopra, "tiene troppo la strada"
  const turn = drive(car, 'asfalto', .82, [[4, { gas: 1, raw: 1 }], [1.2, { gas: 1 }]]); show('curva piena', turn);
  check('sterzo pieno da 82%: gradi di traverso dopo 0,7 s', Math.abs(at(turn, .7).slip), 14, 40); check('gradi tenuti a gas pieno', Math.abs(at(turn, 3).slip), 30, 45); check('gradi in più tra 2 e 4 s', Math.abs(at(turn, 4).slip) - Math.abs(at(turn, 2).slip), -5, 5);
  check('velocità dopo 1,5 s', at(turn, 1.5).u, 58, 82); check('velocità tenuta di traverso', at(turn, 4).u, 45, 78); check('rotazione tenuta (rad/s)', at(turn, 3).path, .75, 1.2);
  check('gradi rimasti 0,6 s dopo aver raddrizzato', Math.abs(at(turn, 4.6).slip), 8, 27); check('gradi dopo 1,2 s', Math.abs(at(turn, 5.2).slip), 0, 16);
  const fast = drive(car, 'sterrato', .82, [[2, { gas: 1, raw: .5 }]]); show('curva veloce', fast); check('mezzo sterzo: velocità persa in 2 s', 82 - at(fast, 2).u, -4, 14);
  const tap = u => Math.max(...drive(car, 'asfalto', u, [[.6, { gas: 1, raw: 1 }], [.4, { gas: 1 }]]).map(p => Math.abs(p.slip))); check('colpo di sterzo di 0,6 s: gradi a 32%', tap(.32), 7, 18); check('gradi in più a 82%, non troppi', tap(.82) - tap(.32), 0, 22);
  const nose = drive(car, 'sterrato', .5, [[.3, { gas: 1, raw: 1 }]]).at(-1); check('appena si sterza: rotazione dopo 0,3 s, non di scatto', Math.abs(nose.path), .1, .8);
  const stop = drive(car, 'asfalto', .9, [[2, { brake: 1 }]]); show('frenata', stop); check('frenata: centesimi persi al secondo', 90 - at(stop, 1).u, 24, 36);
  const ice = drive(car, 'neve', .75, [[3, { gas: 1, raw: 1 }]]); show('neve', ice); check('neve: gradi tenuti', Math.abs(at(ice, 3).slip), 20, 42);
}
process.exit(bad ? 1 : 0);
