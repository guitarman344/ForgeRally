// Fisica arcade scritta su misura. Funzioni pure sullo stato dell'auto, passo fisso di 1/60 s.
// L'auto ha due assi. Ogni asse scivola per conto suo: la forza laterale cresce con l'angolo di deriva
// fino a un massimo, poi cala. Se cede il davanti l'auto allarga, se cede il dietro parte la derapata.
// Il peso si sposta in frenata e in accelerazione, e gas e freno consumano parte dell'aderenza dell'asse.
import { SURFACES, GEARS, LAYOUT, RACE } from './data.js';

export const DT = 1 / 60;
const G = 22; // gravità arcade
const ARM = 1.3, INERTIA = 1.9, SUB = 4; // distanza degli assi dal baricentro, inerzia di rotazione, sottopassi
const HALF_L = 1.75, HALF_W = .8; // ingombro usato negli urti con le pareti
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
// quota di aderenza usata a un certo angolo di deriva (x = angolo / angolo migliore): sale, tocca 1, poi cala di "fall"
const tyre = (x, fall) => { const m = Math.abs(x); return Math.sign(x) * (m < 1 ? m * (1.5 - .5 * m * m) : 1 - fall * (1 - Math.exp(1 - m))); };

// Più si va forte, più l'auto è schiacciata a terra: così gira anche ad alta velocità. PRESS è per (m/s)².
export const PRESS = .0002;
export const gripOf = (surf, tune, spec, wet = 0) => (28.5 + (SURFACES[surf].grip - 28.5) * tune.mix) * tune.grip * spec.grip * (1 - wet * (1 - SURFACES[surf].wet));

export function createCar(spec, track, at = 0) {
  const c = { spec, boost: 0.35, idx: -1, turboT: 0, slowT: 0, shieldT: 0, item: null, band: 1, draft: 0 }; // draft: quanto è in scia, 0-1
  placeOnTrack(c, track, at);
  return c;
}

export function placeOnTrack(c, track, i, lat = 0) {
  i = ((i % track.N) + track.N) % track.N; const p = track.samples[i];
  Object.assign(c, {
    x: p.x - p.tz * lat, z: p.z + p.tx * lat, y: p.y, vx: 0, vz: 0, vy: 0, h: Math.atan2(p.tx, p.tz), w: 0, steer: 0, grounded: true, idx: i,
    surf: p.surf, speed: 0, slip: 0, drifting: false, pending: 0, boosting: false, load: 1, grad: 0, rear: 1, shift: 0, gear: 1,
    air: 0, lat: 0, throttle: 0, driftTime: 0, wallT: 0, q: null, events: [], ax: 0, ay: 0, wheel: 0,
    body: { roll: 0, rollV: 0, pitch: 0, pitchV: 0, y: 0, yV: 0 }, // assetto della scocca sulle molle: si vede, non cambia la guida
  });
}

// input: { steer -1..1 (destra +), gas 0..1, brake 0..1, hand bool, boost bool }
export function stepCar(c, input, track, tune, dt = DT) {
  c.events.length = 0;
  const S = c.spec, q0 = track.query(c.x, c.z, c.idx), sf = SURFACES[q0.surf], lay = LAYOUT[S.layout];
  c.idx = q0.i; c.surf = q0.surf;
  for (const k of ['turboT', 'slowT', 'shieldT']) c[k] = Math.max(0, c[k] - dt);
  const top = S.top * tune.speed * sf.speed * c.band * (1 + RACE.draft * c.draft) * (c.slowT > 0 ? 0.72 : 1), assist = tune.assist * S.help;
  let hitX = 0;

  if (c.grounded) {
    const v0 = c.vx * Math.sin(c.h) + c.vz * Math.cos(c.h), mu = gripOf(q0.surf, tune, S, track.def.wet) * (1 + PRESS * Math.min(v0 * v0, 3000)) * c.load;
    // --- motore, cambio, freni, boost
    c.throttle = input.gas;
    c.boosting = (c.turboT > 0 || (input.boost && c.boost > 0)) && v0 > 3;
    if (c.boosting && c.turboT <= 0) c.boost = Math.max(0, c.boost - dt / 2.6);
    if (c.gear < 5 && v0 > GEARS[c.gear]) { c.gear++; c.shift = .11; } else if (c.gear > 1 && v0 < GEARS[c.gear - 1] - 2.5) c.gear--;
    c.shift = Math.max(0, c.shift - dt);
    const vmax = c.boosting ? top * 1.24 : top, acc = (c.boosting ? S.accel * 1.75 : S.accel) * (c.shift > 0 && !c.boosting ? .35 : 1.04);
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
    c.w += (-c.steer * 0.5 - c.w) * Math.min(1, .8 * dt); c.h += c.w * dt; c.x += c.vx * dt; c.z += c.vz * dt;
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
        const j = vn * (1 + tune.bounce) / (1 + arm * arm / INERTIA), tx = -nz, tz = nx, vt = c.vx * tx + c.vz * tz, rub = Math.min(Math.abs(vt) * .4, j * .16 / S.mass) * Math.sign(vt);
        c.vx -= nx * j + tx * rub; c.vz -= nz * j + tz * rub; c.w = clamp(c.w + j * arm / INERTIA * .55, -2.6, 2.6);
        const vc = c.vx * nx + c.vz * nz; if (vc > 0) { c.vx -= nx * vc; c.vz -= nz * vc; }
        hitX = vn; if (vn > 2.5 && c.wallT === 0) { c.events.push({ type: 'wall', force: vn }); c.wallT = 0.25; c.pending = 0; c.driftTime = 0; }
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
  const ny = c.y + c.vy * dt - G * dt * dt / 2, gap = ny - q.y;
  if (gap <= 0 || (c.grounded && gap < 0.1 && c.vy - groundV < 1.6)) {
    if (!c.grounded) { const hit = groundV - c.vy; c.body.yV -= Math.min(hit, 14) * .22; c.body.pitchV += Math.min(hit, 14) * .05; c.events.push({ type: 'land', force: hit, air: c.air }); c.load = 1.3; }
    const need = 1 + clamp((groundV - (c.grounded ? c.vy : groundV)) / dt / G, -0.55, 0.35);
    c.load += (need - c.load) * 0.2;
    c.y = q.y; c.vy = groundV; c.grounded = true; c.air = 0;
  } else {
    if (c.grounded) c.events.push({ type: 'jump' });
    c.y = ny; c.vy -= G * dt; c.grounded = false;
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
  const back = raw === 0 || raw * c.steer < 0, rate = analog ? 14 : back ? 8 : 4.6;
  c.steer += clamp(raw - c.steer, -rate * dt, rate * dt);
}

// Marcia e giri motore (0-1), usati dal contagiri e dal suono.
export function gearbox(c) {
  let g = c.gear || 0; if (!g) { g = 1; while (g < 5 && c.speed > GEARS[g]) g++; } // la marcia vera; nel replay, dove non è registrata, si ricava dalla velocità
  const lo = GEARS[g - 1] * 0.55, u = clamp((c.speed - lo) / (GEARS[g] - lo), 0, 1);
  return { gear: c.forward < -0.5 ? 'R' : g, rpm: Math.min(1, 0.14 + 0.72 * u * (g === 5 ? 1.35 : 1) + (c.grounded ? 0 : 0.12) + (c.boosting ? 0.08 : 0)) };
}
