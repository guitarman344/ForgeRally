// Fisica arcade scritta su misura. Funzioni pure sullo stato dell'auto, passo fisso di 1/60 s.
// L'auto ha due assi. Ogni asse scivola per conto suo: la forza laterale cresce con l'angolo di deriva
// fino a un massimo, poi cala. Se cede il davanti l'auto allarga, se cede il dietro parte la derapata.
// Il peso si sposta in frenata e in accelerazione, e gas e freno consumano parte dell'aderenza dell'asse.
// Le guide sono tre, scelte da tune.model: "arcade" (arcade), "classica" (classic) e "moderna" (dentro stepCar). Pareti, salti e molle sono in comune.
// Queste righe descrivono le ultime due; l'arcade non simula le gomme e ha una spiegazione sua.
import { SURFACES, GEARS, LAYOUT, RACE, CLASSIC, ARCADE, FLOW } from './data.js';

export const DT = 1 / 60;
const PULL = .68; // spinta della guida moderna: da 0 a 100 km/h in circa 3,3 s, come un'auto da rally
const G = 22; // gravità arcade della guida moderna; la classica usa CLASSIC.gravity
const ARM = 1.3, INERTIA = 1.9, SUB = 4; // distanza degli assi dal baricentro, inerzia di rotazione, sottopassi
const HALF_L = 1.75, HALF_W = .8; // ingombro usato negli urti con le pareti
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t, wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
// quota di aderenza usata a un certo angolo di deriva (x = angolo / angolo migliore): sale, tocca 1, poi cala di "fall"
const tyre = (x, fall) => { const m = Math.abs(x); return Math.sign(x) * (m < 1 ? m * (1.5 - .5 * m * m) : 1 - fall * (1 - Math.exp(1 - m))); };

// Più si va forte, più l'auto è schiacciata a terra: così gira anche ad alta velocità. PRESS è per (m/s)².
const PRESS = .0002, OWN = { classica: CLASSIC, arcade: ARCADE }, old = tune => tune.model === 'classica'; // OWN: guide con una tabella propria
export const pressOf = tune => OWN[tune.model]?.press ?? PRESS;
export const gripOf = (surf, tune, spec, wet = 0) => (OWN[tune.model] ? OWN[tune.model].grip * (1 + (OWN[tune.model].surf[surf].grip - 1) * tune.mix) : 28.5 + (SURFACES[surf].grip - 28.5) * tune.mix) * tune.grip * spec.grip * (1 - wet * (OWN[tune.model]?.rain ?? 1) * (1 - SURFACES[surf].wet));

// Guida classica: lo sterzo gira le ruote, senza seguire la strada. A sterzo pieno le ruote davanti cedono subito e la coda si allarga
// finché le gomme dietro, che oltre un certo angolo tengono sempre uguale, pareggiano: il traverso si ferma lì e si tiene a gas pieno.
// Lasciando lo sterzo il muso smette di girare e l'auto torna dritta da sola. Niente freno a mano, niente boost, quattro marce.
function classic(c, input, tune, wet, q, top, assist, dt) {
  const S = c.spec, K = CLASSIC, lay = LAYOUT[S.layout], side = clamp((Math.abs(q.lat) - q.half + .8) / 1.6, 0, 1), road = q.surf === 'bordo' ? q.road : q.surf; // side: quante ruote sono sull'erba
  const v0 = c.vx * Math.sin(c.h) + c.vz * Math.cos(c.h), mu = lerp(gripOf(road, tune, S, wet), gripOf('bordo', tune, S, wet), side) * (1 + K.press * Math.min(v0 * v0, 3000)) * c.load;
  const turbo = c.turboT > 0 && v0 > 3, u = v0 / top; c.throttle = input.gas; c.boosting = turbo; c.box = K.gears; c.top = top;
  // --- cambio: automatico, oppure a mano con input.shift (+1 sale, -1 scala)
  const was = c.gear; c.shift = Math.max(0, c.shift - dt);
  if (input.manual) c.gear = clamp(c.gear + (input.shift || 0), 1, 4); else if (c.gear < 4 && u > K.gears[c.gear] * .94) c.gear++; else if (c.gear > 1 && u < K.gears[c.gear - 1] * .82) c.gear--;
  c.gear = Math.min(c.gear, 4); if (c.gear !== was) c.shift = .1;
  // la coppia sale fino a tre quarti dei giri e cala vicino al limite; oltre il limite il motore frena
  const x = u / K.gears[c.gear], tq = x > 1 ? -Math.min(1.4, (x - 1) * 9) : x > .86 ? 1 - (x - .86) * 3 : .62 + .38 * clamp((x - .32) / .36, 0, 1);
  let F = tq > 0 ? input.gas * tq * K.pull[c.gear] * (c.shift > 0 ? .3 : 1) : tq * K.pull[c.gear]; F *= top * S.accel / 14; if (turbo) F = Math.max(F, S.accel * .8 * clamp(1 - u + .24, 0, 1));
  let stop = 0; if (input.brake > 0) { if (v0 > .5) stop = input.brake * K.brake * top * Math.min(1, mu / 30); else F = -input.brake * 7 * clamp(1 + v0 / 9, 0, 1); }
  const loose = Math.max(u, 0) * Math.max(u, 0) * K.drag * top + (input.gas > 0 ? 0 : Math.min(K.coast * top, Math.abs(v0) * 2)) + side * 1.2;
  // freno e gas spostano il peso: frenando la coda si alleggerisce. Chi spinge davanti allarga, chi spinge dietro scoda di più
  const gas = input.gas * clamp(1.3 - u, 0, 1), muF = mu * .5 * (1 + .12 * input.brake - .1 * gas * lay.front), muR = mu * .5 * (1 - K.tail[0] - .16 * input.brake - gas * K.tail[1] * S.slide);
  const peak = K.slide, lock = lerp(K.lock[0], K.lock[1], clamp(Math.abs(u), 0, 1) ** .6) * tune.steer * S.turn,
    // togliendo gas le ruote sterzano di più; controsterzando ancora di più, quanto più l'auto è di traverso
    wheel = clamp(c.steer * lock * (1 + K.tuck * (1 - input.gas)) * (c.steer * c.slip > 0 ? 1 + K.counter * Math.abs(Math.sin(c.slip)) : 1), -K.most, K.most), cw = Math.cos(wheel), sw = Math.sin(wheel), keep = 1 - Math.min(.8, K.scrub * Math.min(u * u, 1.2) + K.lift * (1 - input.gas)), d = dt / SUB, bend = (a, p) => tyre(a / p, 0);
  const into = Math.abs(c.steer) * (c.steer * c.slip <= 0 ? 1 : K.free), back = lerp(K.loose[0], K.loose[1], Math.min(1, into * 1.4)); // sterzando nella curva la coda cede; lasciando lo sterzo riprende presa e l'auto si raddrizza
  let r = -c.w, ayS = 0, axS = 0;
  for (let n = 0; n < SUB; n++) {
    const fx = Math.sin(c.h), fz = Math.cos(c.h); let vf = c.vx * fx + c.vz * fz, vl = c.vx * -fz + c.vz * fx;
    const V = Math.max(Math.abs(vf), 4), near = clamp(Math.abs(vf) / 14, .3, 1), beta = vf > 2 ? Math.atan2(vl, V) : 0;
    const Yf = -muF * bend(Math.atan2((vl + ARM * r) * cw - vf * sw, V), peak), Yr = -muR * bend(Math.atan2(vl - ARM * r * near, V), back), ay = Yf * cw + Yr + F * lay.front * sw;
    let ax = F * (1 - lay.front + lay.front * cw) - Yf * sw * (1 - keep) - Math.sign(vf) * (stop + (Math.abs(vf) > .3 ? loose : 0)) - K.gravity * .4 * c.grad;
    ax += Math.abs((Yf + Yr) * Math.sin(beta)) * keep * Math.sign(vf);
    if ((stop || !input.gas) && Math.abs(vf) < (stop + loose) * d) { ax = 0; vf = 0; }
    const path = ay / V * Math.sign(vf || 1), hold = c.steer * path > 0 ? Math.min(1, Math.abs(c.steer) * 1.15) : 0; // lo sterzo tiene la rotazione: lasciandolo, il muso si ferma
    let yaw = (Yf * cw - Yr) * ARM / (INERTIA * K.heft) * near + (path * hold - r) * near * (K.calm + K.aid * assist);
    const over = Math.abs(beta) - K.spin; if (over > 0) yaw += Math.sign(beta) * Math.min(over, .6) * 18 * assist; // non ci si gira da soli
    r += yaw * d; vf += ax * d; vl += ay * d; ayS += ay / SUB; axS += ax / SUB;
    c.vx = vf * fx + vl * -fz; c.vz = vf * fz + vl * fx; c.h -= r * d; c.x += c.vx * d; c.z += c.vz * d; c.slip = vf > 4 ? beta : 0;
  }
  c.w = -r; c.ax += (axS - c.ax) * Math.min(1, 9 * dt); c.ay = ayS; c.wheel = wheel;
  c.spin = input.gas > .7 && u < .42 && u > -.02 && !input.brake; c.drifting = v0 > 11 && Math.abs(c.slip) > (c.drifting ? .14 : .24); c.pending = 0; c.driftTime = 0; c.rear = 1;
}

// Guida arcade. Lo stato è la direzione di marcia (th), la velocità V e quanto la direzione sta girando (c.turn). Il muso sta di traverso
// di un angolo b rispetto alla marcia, tirato da una molla: b si vede e carica il turbo, ma a decidere la curva è solo c.turn.
// Derapata: tasto (input.hand) o freno col gas giù, mentre si sterza. Tenendo il tasto dura finché lo si lascia; con un tocco dura finché si sterza.
function arcade(c, input, tune, wet, q, top, assist, dt) {
  const S = c.spec, K = ARCADE, D = K.drift, off = clamp((Math.abs(q.lat) - q.half + .8) / 1.6, 0, 1), road = K.surf[q.surf === 'bordo' ? q.road : q.surf], soft = k => lerp(road[k], K.surf.bordo[k], off);
  const fx = Math.sin(c.h), fz = Math.cos(c.h), vf = c.vx * fx + c.vz * fz, vl = c.vx * -fz + c.vz * fx, raw = input.raw ?? input.steer ?? 0, s = clamp(c.steer * tune.steer * S.turn, -1, 1);
  c.box = K.gears; c.top = top; c.throttle = input.gas; c.shift = Math.max(0, c.shift - dt); if (!input.hand) c.again = true;
  const was = c.gear, u = vf / top; if (c.gear < 6 && u > K.gears[c.gear]) c.gear++; else if (c.gear > 1 && u < K.gears[c.gear - 1] * .88) c.gear--; if (c.gear > was) c.shift = .07;

  if (vf < 0 || (vf < 1.5 && input.brake > 0 && !input.gas)) { // retromarcia, o rimbalzo all'indietro
    const r = clamp(s * vf * .3, -1.6, 1.6), v = vf + (input.gas * S.accel * 1.4 - input.brake * 9 * clamp(1 + vf / 10, 0, 1) - (input.gas || input.brake ? 0 : Math.sign(vf) * Math.min(4, Math.abs(vf) / dt))) * dt, side = vl * Math.exp(-7 * dt);
    c.h -= r * dt; const x = Math.sin(c.h), z = Math.cos(c.h); c.vx = v * x - side * z; c.vz = v * z + side * x; c.x += c.vx * dt; c.z += c.vz * dt;
    c.w = -r; c.turn = r; c.drift = c.charge = c.driftTime = 0; c.boosting = c.drifting = c.spin = false; c.slip = 0; c.wheel = s * .5; c.ax *= .9; c.ay = 0; return;
  }
  // --- spinta: turbo (potenziamenti, strisce, uscita di derapata) e boost della barra si comportano allo stesso modo
  let V = Math.hypot(c.vx, c.vz); const own = c.turboT <= 0 && input.boost && c.boost > 0; c.boosting = (c.turboT > 0 || own) && V > 3; if (own && c.boosting) c.boost = Math.max(0, c.boost - dt / K.boost.last);
  const vmax = top * (c.boosting ? K.boost.top : 1), pull = S.accel * K.accel * (1 + .6 * clamp(1 - V / 26, 0, 1)) * (c.boosting ? K.boost.accel : c.shift > 0 ? .4 : 1), gas = c.boosting ? 1 : input.gas, k = V / top;
  let a = gas > 0 || V > vmax ? Math.max(gas, .5) * pull * clamp(1 - (V / vmax) ** 2.4, -.3, 1) : 0;
  if (!gas) a -= Math.min(V / dt, 1.2 + V * K.coast); a -= input.brake * K.brake * soft('grip') * (V > .5) + G * .42 * c.grad;

  // --- derapata: inizio, durata, incasso
  const dir = Math.sign(raw), ask = input.hand ? c.again : input.brake > .35 && input.gas > .5 && Math.abs(raw) > .55;
  if (!c.drift && ask && dir && Math.abs(raw) > .25 && V > D.min) { c.drift = dir; c.driftTime = c.charge = c.tap = c.rest = 0; c.again = false; c.body.rollV += dir * 1.1; c.events.push({ type: 'drift' }); }
  if (c.drift) {
    const into = raw * c.drift; c.driftTime += dt; if (input.hand) c.tap += dt; c.rest = !input.hand && into < .12 || input.gas < .2 && !c.boosting ? c.rest + dt : 0;
    const level = K.charge.filter(t => c.charge >= t).length; if (off < .6) c.charge = Math.min(K.charge[2] + .2, c.charge + dt * (.85 + .3 * clamp(into, 0, 1)) * (.9 + .1 * S.slide)); // fuori strada il turbo non si carica
    const now = K.charge.filter(t => c.charge >= t).length; if (now > level) c.events.push({ type: 'level', level: now });
    if (V < D.min * .7) c.drift = 0; else if ((!input.hand && c.tap > .3) || c.rest > .16) { // si incassa
      c.drift = 0; if (now) { c.turboT = Math.max(c.turboT, K.turbo[now - 1]); c.boost = Math.min(1, c.boost + K.gain[now - 1]); V += 1 + now * .6; c.events.push({ type: 'bank', level: now, amount: K.gain[now - 1], time: c.driftTime }); }
    }
    if (!c.drift) c.charge = c.driftTime = 0;
  }
  c.pending = 0;

  // --- traiettoria
  const mu = lerp(gripOf(q.surf === 'bordo' ? q.road : q.surf, tune, S, wet), gripOf('bordo', tune, S, wet), off) * (1 + K.press * Math.min(V * V, 3600)) * c.load, max = Math.min(V * .3, 2.3, mu / Math.max(V, 4)), into = s * c.drift;
  let want = c.drift ? c.drift * max * lerp(D.turn[0], D.turn[1], (into + 1) / 2) : s * max;
  let th = V > .5 ? Math.atan2(c.vx, c.vz) : c.h; if (V < 7) th += wrap(c.h - th) * Math.min(1, 9 * dt);
  if (!c.drift && Math.abs(raw) < .15 && V > 12) want += clamp(-wrap(Math.atan2(q.tx, q.tz) - th) * 1.3, -.32, .32) * Math.min(1, assist); // mani ferme: l'auto si raddrizza lungo la strada
  a -= c.drift ? D.loss * (.6 + .6 * Math.abs(into)) * k : Math.abs(s) * 1.7 * k; // sterzare costa poco, derapare un po' di più: lo ripaga il turbo
  const turn = c.turn + (want - c.turn) * Math.min(1, (c.drift ? 7.5 : K.lag) * dt), b = wrap(th - c.h), back = soft('back'), hang = c.drift ? c.drift * (into < 0 ? lerp(D.angle[1], D.angle[0], -into) : lerp(D.angle[1], D.angle[2], into)) * (.85 + .15 * S.slide) : s * soft('loose') * clamp(V / 24, 0, 1.2) * (1 + .8 * input.brake);
  const rate = c.drift ? 8.5 : back, bv = -c.w - c.turn + (rate * rate * (hang - b) - 2 * .78 * rate * (-c.w - c.turn)) * dt, r = clamp(turn + bv, -5, 5); // molla poco smorzata: la coda arriva con un filo di ritardo
  V = Math.max(0, V + a * dt); th -= turn * dt; c.h -= r * dt; c.vx = V * Math.sin(th); c.vz = V * Math.cos(th); c.x += c.vx * dt; c.z += c.vz * dt;
  c.turn = turn; c.w = -r; c.slip = V > 4 ? -wrap(th - c.h) : 0; c.ax += (a - c.ax) * Math.min(1, 9 * dt); c.ay = turn * V * .8; c.rear = 1;
  c.wheel = c.drift ? clamp(c.slip * .8 + s * .3, -.6, .6) : s * lerp(.5, .24, Math.min(1, k)); // di traverso le ruote davanti controsterzano da sole
  c.spin = gas > .7 && V < 13 && !input.brake; c.drifting = !!c.drift || (V > 11 && Math.abs(c.slip) > .24);
}

// Testacoda da potenziamento, uguale in tutte le guide: due giri su se stessa mentre l'auto prosegue lungo la strada, poi riparte dritta.
export const SPIN = 1.05;
function spinOut(c, q, dt) {
  const turnOf = t => 12.566 * (t / SPIN) ** 1.7, V = Math.hypot(c.vx, c.vz) * Math.exp(-.95 * dt), th = Math.atan2(c.vx, c.vz) + wrap(Math.atan2(q.tx, q.tz) - Math.atan2(c.vx, c.vz)) * Math.min(1, 2.5 * dt), left = Math.max(0, c.spinT - dt);
  c.vx = V * Math.sin(th); c.vz = V * Math.cos(th); c.x += c.vx * dt; c.z += c.vz * dt; c.h = th + turnOf(left); c.spinT = left; c.w = left ? -9 * left : 0; c.turn = c.drift = c.charge = 0; c.slip = left ? .9 : 0; c.throttle = 0; c.boosting = c.spin = false; c.drifting = left > 0; c.ax = c.ay = 0;
}

export function createCar(spec, track, at = 0) {
  const c = { spec, boost: 0.35, idx: -1, turboT: 0, slowT: 0, shieldT: 0, ramT: 0, spinT: 0, item: null, gold: false, flow: 0, band: 1, draft: 0 }; // draft: quanto è in scia, 0-1
  placeOnTrack(c, track, at);
  return c;
}

export function placeOnTrack(c, track, i, lat = 0) {
  i = ((i % track.N) + track.N) % track.N; const p = track.samples[i];
  Object.assign(c, {
    x: p.x - p.tz * lat, z: p.z + p.tx * lat, y: p.y, vx: 0, vz: 0, vy: 0, h: Math.atan2(p.tx, p.tz), w: 0, steer: 0, grounded: true, idx: i,
    surf: p.surf, speed: 0, slip: 0, drifting: false, pending: 0, boosting: false, load: 1, grad: 0, rear: 1, shift: 0, gear: 1,
    air: 0, lat: 0, throttle: 0, driftTime: 0, wallT: 0, turn: 0, drift: 0, charge: 0, tap: 0, rest: 0, again: true, spinT: 0, q: null, events: [], ax: 0, ay: 0, wheel: 0,
    body: { roll: 0, rollV: 0, pitch: 0, pitchV: 0, y: 0, yV: 0 }, // assetto della scocca sulle molle: si vede, non cambia la guida
  });
}

// input: { steer -1..1 (destra +), gas 0..1, brake 0..1, hand bool, boost bool }
export function stepCar(c, input, track, tune, dt = DT) {
  c.events.length = 0;
  const S = c.spec, q0 = track.query(c.x, c.z, c.idx), sf = SURFACES[q0.surf], lay = LAYOUT[S.layout], retro = old(tune), fun = tune.model === 'arcade';
  c.idx = q0.i; c.surf = q0.surf;
  for (const k of ['turboT', 'slowT', 'shieldT', 'ramT']) c[k] = Math.max(0, c[k] - dt);
  let base = S.top * sf.speed; if (retro) base = lerp(CLASSIC.top[0], S.top, CLASSIC.top[1]) * CLASSIC.surf[q0.surf].speed;
  if (fun) { const v = ARCADE.surf[q0.surf].speed; base = lerp(ARCADE.top[0], S.top, ARCADE.top[1]) * ARCADE.top[2] * (q0.surf === 'bordo' ? 1 - (1 - v) * (S.rough ?? 1) : v) * (1 + FLOW.speed * Math.floor(c.flow)); }
  const top = base * tune.speed * (c.ramT > 0 ? 1.12 : 1) * c.band * (1 + RACE.draft * c.draft) * (c.slowT > 0 ? 0.72 : 1), assist = tune.assist * S.help;
  let hitX = 0;

  if (c.spinT > 0) spinOut(c, q0, dt);
  else if (c.grounded && fun) arcade(c, input, tune, track.def.wet, q0, top, assist, dt);
  else if (c.grounded && retro) classic(c, input, tune, track.def.wet, q0, top, assist, dt);
  else if (c.grounded) {
    const v0 = c.vx * Math.sin(c.h) + c.vz * Math.cos(c.h), mu = gripOf(q0.surf, tune, S, track.def.wet) * (1 + PRESS * Math.min(v0 * v0, 3000)) * c.load;
    // --- motore, cambio, freni, boost
    c.throttle = input.gas;
    c.boosting = (c.turboT > 0 || (input.boost && c.boost > 0)) && v0 > 3;
    if (c.boosting && c.turboT <= 0) c.boost = Math.max(0, c.boost - dt / 2.6);
    if (c.gear < 5 && v0 > GEARS[c.gear]) { c.gear++; c.shift = .11; } else if (c.gear > 1 && v0 < GEARS[c.gear - 1] - 2.5) c.gear--;
    c.shift = Math.max(0, c.shift - dt);
    const vmax = c.boosting ? top * 1.24 : top, acc = (c.boosting ? S.accel * 1.75 : S.accel) * PULL * (c.shift > 0 && !c.boosting ? .35 : 1.04);
    const drive = input.gas > 0 ? input.gas * acc * clamp(1 - (Math.max(v0, 0) / vmax) ** 2, -0.6, 1) : 0;
    let stop = 0, back = 0;
    if (input.brake > 0) { if (v0 > .5) stop = input.brake * Math.min(S.brake, mu * 1.35); else back = input.brake * 7 * clamp(1 + v0 / 9, 0, 1); }
    // il peso va davanti in frenata e dietro in accelerazione, con un piccolo ritardo
    const shiftW = clamp(-c.ax * (c.ax < 0 ? .0085 : .003), -.05, .17), Nf = .5 + shiftW, Nr = .5 - shiftW;
    // il freno a mano toglie presa al retro; rilasciandolo la presa torna in circa 0,3 s
    // se si continua a sterzare col gas il retro resta un po' leggero e la derapata si tiene
    const hold = c.drifting && input.gas > .5 && c.steer * c.slip < 0 ? 1 - .07 * Math.abs(c.steer) * S.slide : 1;
    c.rear = input.hand && v0 > 5 ? Math.max(.4, c.rear - dt * 7) : c.rear < hold ? Math.min(hold, c.rear + dt * 1.7) : Math.max(hold, c.rear - dt * .6);
    const peak = sf.peak, muF = mu * Nf * 2, muR = mu * Nr * 2 * lay.rearGrip * sf.tail * (c.rear < .85 ? c.rear * S.loose : c.rear);
    const pullF = drive * lay.front, pullR = drive * (1 - lay.front), lim = mu * 1.7;
    const Ff = clamp(pullF, 0, lim * Nf) - back * .5 - stop * .62, Fr = clamp(pullR, 0, lim * Nr) - back * .5 - stop * .38;
    c.spin = pullR > lim * Nr || pullF > lim * Nf; // ruote che pattinano
    const left = F => Math.sqrt(1 - Math.min(.8, (F / (mu * 1.05)) ** 2) * lay.mix), latF = muF * .5 * left(Ff) * lay.frontGrip, latR = muR * .5 * left(Fr);
    const keep = input.gas > 0 ? .6 : .25, d = dt / SUB;
    let r = -c.w, ayS = 0, axS = 0;
    for (let n = 0; n < SUB; n++) {
      const fx = Math.sin(c.h), fz = Math.cos(c.h); let vf = c.vx * fx + c.vz * fz, vl = c.vx * -fz + c.vz * fx;
      const near = clamp(Math.abs(vf) / 16, .3, 1), V = Math.max(Math.abs(vf), 4), beta = vf > 2 ? Math.atan2(vl, V) : 0, front = vf > 2 ? Math.atan2(vl + ARM * r, V) : 0;
      // le ruote davanti seguono la direzione di marcia e lo sterzo sceglie quanto spingere: anche con la tastiera si controsterza bene
      const lock = .62, ask = c.steer * peak * 1.12 * tune.steer * S.turn, wheel = clamp(front * lerp(.55, clamp(.6 + .4 * assist, .5, 1), Math.min(1, Math.abs(beta) / .3)) + (vf > 9 ? ask : c.steer * lerp(lock, Math.abs(ask), clamp(vf / 9, 0, 1) ** 2 * (c.steer ? 1 / Math.abs(c.steer) : 1))), -lock, lock);
      const cw = Math.cos(wheel), sw = Math.sin(wheel), af = Math.atan2((vl + ARM * r) * cw - vf * sw, V), ar = Math.atan2(vl - ARM * r * near, V);
      const Yf = -latF * tyre(af / peak, sf.fall), Yr = -latR * tyre(ar / peak, sf.fall);
      let ax = Ff * cw - Yf * sw + Fr - Math.sign(vf) * ((Math.abs(vf) > 1 ? sf.drag : 0) + (input.gas > 0 || input.brake > 0 ? 0 : Math.min(3, Math.abs(vf) * 6)) + (input.hand ? Math.min(5, Math.abs(vf) * 4) : 0)) - G * .55 * c.grad;
      const ay = Yf * cw + Yr + Ff * sw;
      ax += Math.abs((Yf + Yr) * Math.sin(beta)) * keep * Math.sign(vf); // conserva slancio di traverso, come negli arcade
      if (stop && Math.abs(vf) < stop * d) { ax = 0; vf = 0; }
      let yaw = (Yf * cw + Ff * sw - Yr) * ARM / INERTIA + (clamp((ay - ax * beta) / V, -3, 3) - r) * near * (1.7 + 2.8 * assist) + beta * (.5 + .5 * assist); // smorza le oscillazioni della coda
      const over = Math.abs(beta) - .62; if (over > 0) yaw += Math.sign(beta) * Math.min(over, .5) * 16 * assist; // aiuto contro il testacoda
      r += yaw * d; vf += ax * d; vl += ay * d; ayS += ay / SUB; axS += ax / SUB;
      c.vx = vf * fx + vl * -fz; c.vz = vf * fz + vl * fx; c.h -= r * d; c.x += c.vx * d; c.z += c.vz * d; c.slip = vf > 4 ? beta : 0; c.wheel = wheel;
    }
    c.w = -r; c.ax += (axS - c.ax) * Math.min(1, 9 * dt); c.ay = ayS;

    // --- derapata pulita: si accumula e si incassa raddrizzando
    const was = c.drifting;
    c.drifting = v0 > 11 && Math.abs(c.slip) > (was ? 0.14 : 0.24);
    if (c.drifting) {
      c.driftTime += dt;
      if (q0.surf !== 'bordo') c.pending = Math.min(0.5, c.pending + dt * 0.12 * clamp(Math.abs(c.slip) / 0.4, 0.4, 1.5));
    } else if (was) {
      if (c.driftTime > 0.45 && c.pending > 0) { c.boost = Math.min(1, c.boost + c.pending); c.events.push({ type: 'bank', amount: c.pending }); }
      c.pending = 0; c.driftTime = 0;
    }
  } else { // in volo si conserva la rotazione, con appena un po' di controllo
    if (!fun) c.w += (-c.steer * 0.5 - c.w) * Math.min(1, .8 * dt); c.h += c.w * dt; c.x += c.vx * dt; c.z += c.vz * dt;
    if (fun && c.speed > 5) { // arcade: in volo si sterza ancora, a mezza forza, e il muso torna da solo verso la marcia
      const V = c.speed, max = Math.min(2.3, gripOf('sterrato', tune, S) * (1 + ARCADE.press * Math.min(V * V, 3600)) / V); c.turn += (c.steer * max * ARCADE.air - c.turn) * Math.min(1, 6 * dt); const th = Math.atan2(c.vx, c.vz) - c.turn * dt;
      c.vx = V * Math.sin(th); c.vz = V * Math.cos(th); c.w += (-c.turn - c.w) * Math.min(1, 5 * dt); if (!c.drift) c.h += wrap(th - c.h) * Math.min(1, 3 * dt);
    }
    c.boosting = false; c.air += dt; c.ax *= .9; c.ay = 0; c.throttle = input.gas; c.wheel = c.steer * .4;
  }

  // --- pareti: tocca lo spigolo più esterno, quindi un colpo di muso o di coda fa anche girare l'auto
  let q = track.query(c.x, c.z, c.idx);
  c.wallT = Math.max(0, c.wallT - dt);
  if (Math.abs(q.lat) > q.wall - 2.2) {
    const side = Math.sign(q.lat), nx = -q.tz * side, nz = q.tx * side, fx = Math.sin(c.h), fz = Math.cos(c.h), fn = fx * nx + fz * nz, rn = -fz * nx + fx * nz;
    const u = Math.sign(fn) * HALF_L * Math.min(1, Math.abs(fn) * 6), s = Math.sign(rn) * HALF_W, over = Math.abs(q.lat) + u * fn + s * rn - q.wall + .25;
    if (over > 0) {
      c.x -= nx * over; c.z -= nz * over;
      // velocità dello spigolo verso la parete e braccio della spinta (r positiva = verso destra)
      const r = -c.w, px = fx * u - fz * s, pz = fz * u + fx * s, vpx = c.vx + r * (-fz * u - fx * s), vpz = c.vz + r * (fx * u - fz * s), vn = vpx * nx + vpz * nz, arm = u * rn - s * fn;
      if (vn > 0) {
        const j = vn * (1 + tune.bounce) / (1 + arm * arm / INERTIA), tx = -nz, tz = nx, vt = c.vx * tx + c.vz * tz, rub = Math.min(Math.abs(vt) * .4, j * (retro ? CLASSIC.scrape : .16 / S.mass)) * Math.sign(vt);
        c.vx -= nx * j + tx * rub; c.vz -= nz * j + tz * rub; c.w = clamp(c.w + j * arm / INERTIA * .55, -2.6, 2.6);
        const vc = c.vx * nx + c.vz * nz; if (vc > 0) { c.vx -= nx * vc; c.vz -= nz * vc; }
        hitX = vn; if (vn > 2.5 && c.wallT === 0) { c.events.push({ type: 'wall', force: vn }); c.wallT = 0.25; c.pending = c.driftTime = c.drift = c.charge = 0; c.again = false; }
      }
      // un aiuto leggero accompagna il muso lungo la parete
      const dir = c.vx * q.tx + c.vz * q.tz >= 0 ? 1 : -1, th = Math.atan2(q.tx * dir, q.tz * dir), a = Math.atan2(Math.sin(th - c.h), Math.cos(th - c.h));
      if (Math.abs(a) < 1.4 && c.speed > 6) c.h += a * .07 * Math.min(1, assist);
      else if (c.speed <= 6 && input.gas > 0 && fn > 0) c.h += clamp(a, -1.9 * dt, 1.9 * dt); // muso contro la roccia: col gas ci si gira e si riparte
      q = track.query(c.x, c.z, c.idx);
    }
  }

  // --- verticale: salti, dossi, atterraggi
  const along = c.vx * q.tx + c.vz * q.tz, groundV = along * q.grad;
  const g = retro ? CLASSIC.gravity : fun ? ARCADE.gravity : G, stick = fun ? 2.6 : 1.6 /* quanto l'auto resta incollata ai dossi */, ny = c.y + c.vy * dt - g * dt * dt / 2, gap = ny - q.y;
  if (gap <= 0 || (c.grounded && gap < 0.1 && c.vy - groundV < stick)) {
    if (!c.grounded) { const hit = groundV - c.vy; c.body.yV -= Math.min(hit, 14) * .22; c.body.pitchV += Math.min(hit, 14) * .05; c.events.push({ type: 'land', force: hit, air: c.air }); c.load = 1.3; }
    const need = 1 + clamp((groundV - (c.grounded ? c.vy : groundV)) / dt / g, -0.55, 0.35);
    c.load += (need - c.load) * 0.2;
    c.y = q.y; c.vy = groundV; c.grounded = true; c.air = 0;
  } else {
    if (c.grounded) c.events.push({ type: 'jump' });
    c.y = ny; c.vy -= g * dt; c.grounded = false;
  }
  c.idx = q.i; c.lat = q.lat; c.q = q;
  c.grad = q.grad * (Math.sin(c.h) * q.tx + Math.cos(c.h) * q.tz);
  c.speed = Math.hypot(c.vx, c.vz); c.forward = c.vx * Math.sin(c.h) + c.vz * Math.cos(c.h);
  // --- molle della scocca: rollio in curva, beccheggio in frenata, affondo negli atterraggi
  const B = c.body, spring = (k, to, freq, damp) => { B[k + 'V'] += ((to - B[k]) * freq * freq - B[k + 'V'] * 2 * damp * freq) * dt; B[k] += B[k + 'V'] * dt; };
  const rough = c.grounded ? sf.rough * Math.min(1, c.speed / 25) * (Math.sin(c.x * 1.9 + c.z * 1.3) + Math.sin(c.z * 2.7 - c.x * .8)) : 0;
  spring('roll', c.grounded ? clamp(-c.ay * .0052, -.12, .12) + rough * .25 : 0, 10, .42); spring('pitch', c.grounded ? clamp(-c.ax * .0034, -.07, .07) : 0, 9, .4);
  spring('y', c.grounded ? (1 - c.load) * .16 + rough : .09, 13, .38); B.y = clamp(B.y, -.17, .12);
  return c;
}

// Lo sterzo da tastiera sale in modo graduale, così la derapata si può dosare.
export function smoothSteer(c, raw, analog, dt = DT) {
  const back = raw === 0 || raw * c.steer < 0, fun = c.box === ARCADE.gears, sala = c.box === CLASSIC.gears, rate = analog ? (fun ? ARCADE.stick : sala ? CLASSIC.stick : 14) : back ? (fun ? 11 : sala ? CLASSIC.back : 8) : fun ? ARCADE.key : c.box ? CLASSIC.key : 4.6;
  c.steer += clamp(raw - c.steer, -rate * dt, rate * dt);
}

// Marcia e giri motore (0-1), usati dal contagiri e dal suono.
export function gearbox(c) {
  const T = c.box ? c.box.map(u => u * c.top) : GEARS, n = T.length - 1; // le marce della guida in uso
  let g = Math.min(c.gear || 0, n); if (!g) { g = 1; while (g < n && c.speed > T[g]) g++; } // la marcia vera; nel replay, dove non è registrata, si ricava dalla velocità
  const lo = T[g - 1] * 0.55, u = clamp((c.speed - lo) / (T[g] - lo), 0, 1);
  return { gear: c.forward < -0.5 ? 'R' : g, rpm: Math.min(1, 0.14 + 0.72 * u * (g === 5 && !c.box ? 1.35 : 1) + (c.grounded ? 0 : 0.12) + (c.boosting ? 0.08 : 0)) };
}
