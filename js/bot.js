// Pilota della CPU: segue la traiettoria, frena per le curve, evita chi ha davanti e ogni tanto sbaglia.
// Guida con la stessa fisica del giocatore: riceve solo sterzo, gas e freno.
import { gripOf, pressOf } from './physics.js';
const norm = a => Math.atan2(Math.sin(a), Math.cos(a)), clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// Velocità massima adesso per riuscire a fare le curve in arrivo. La usa anche l'aiuto in frenata del telefono.
export function cornerLimit(c, track, tune, pace, K = track.lineK) {
  const press = pressOf(tune); let limit = 99; for (let d = 0; d < 85; d += 4) {
    const i = (c.idx + Math.round(d / track.step)) % track.N, g = gripOf(track.samples[i].surf, tune, c.spec, track.def.wet), corner = Math.sqrt(g * .95 / Math.max(Math.abs(K[i]) - g * .95 * press, .002)) * pace;
    limit = Math.min(limit, Math.sqrt(corner * corner + 2 * g * .6 * d));
  } return limit;
}

// quanto lontano guarda (metri e secondi), quanto conta il muso rispetto alla direzione di marcia, forza dello sterzo
export const STYLE = { moderna: [7, .42, .35, 2.6], classica: [12, .45, .5, 4] };

export const newMind = (lane = 0, rand = Math.random) => ({ lane, off: 0, err: 0, next: 6 + rand() * 12, wob: 0, stuck: 0, rand });

// obstacles: [{ dist, lat, speed }] davanti all'auto, già ordinati per distanza
export function botInput(c, track, tune, { pace = .95, mind = null, obstacles = [], error = 0, dt = 1 / 60 } = {}) {
  const S = track.samples, N = track.N, wrap = d => (c.idx + Math.round(d / track.step) + N) % N, v = Math.max(c.speed, 1);
  let want = mind ? mind.lane : 0, slow = 99, hurry = 0;
  if (mind) {
    for (const o of obstacles) {
      if (o.dist > (o.fixed ? 12 + v * 1.9 : 8 + v * .75)) continue;
      const line = track.line[wrap(o.dist)], planned = o.fixed && o.dist > 8 ? line + mind.lane : c.lat, gap = o.lat - planned, room = o.fixed ? 4.2 : 2.7;
      if (Math.abs(gap) > room || o.speed > c.speed + 2) continue;
      const half = S[wrap(o.dist)].half - 1.6, right = half - o.lat, left = o.lat + half, side = Math.abs(right - left) < 2 ? (gap > 0 ? -1 : 1) : right > left ? 1 : -1;
      want = o.lat + side * (o.fixed ? 5.4 : 3.1) - line; if (o.dist < 7 && Math.abs(o.lat - c.lat) < 1.7) slow = Math.max(o.speed - 1, 8); break;
    }
    mind.off += clamp(want - mind.off, -9 * dt, 9 * dt);
    if (error) { mind.next -= dt; if (mind.next <= 0) { mind.next = error * (.6 + mind.rand() * .8); mind.err = .9 + mind.rand() * .8; mind.wob = mind.rand() < .5 ? -1 : 1; } }
    if (mind.err > 0) { mind.err -= dt; hurry = .22; }
  }
  const [near, far, mix, gain] = STYLE[tune.model] || STYLE.moderna, look = near + v * far, ti = wrap(look), p = S[ti], lat = clamp(track.line[ti] + (mind ? mind.off : 0), -p.half + 1.4, p.half - 1.4), tx = p.x - p.tz * lat, tz = p.z + p.tx * lat;
  const vh = c.speed > 5 ? Math.atan2(c.vx, c.vz) : c.h, err = norm(Math.atan2(tx - c.x, tz - c.z) - (vh + norm(c.h - vh) * mix));
  let limit = cornerLimit(c, track, tune, pace + hurry);
  const steer = clamp(-err * gain + (mind && mind.err > 0 ? mind.wob * .3 : 0), -1, 1); limit = Math.min(limit, slow);
  return { steer, raw: steer, analog: true, gas: v < limit ? 1 : 0, brake: v > limit + 2 ? .8 : 0, hand: false, boost: c.boost > .3 && limit > 58 && !hurry, straight: limit > 58 };
}
