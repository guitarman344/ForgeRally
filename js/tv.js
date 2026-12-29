// Regia televisiva del replay: sceglie le inquadrature, muove la telecamera come un operatore e cambia al momento giusto.
import * as THREE from 'three';
import { seats } from './car-model.js';

const lerp = (a, b, t) => a + (b - a) * t, ease = (r, dt) => 1 - Math.exp(-r * dt), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), pick = L => L[Math.random() * L.length | 0], V3 = THREE.Vector3;
export const VIEWS = { regia: 'Regia TV', pista: 'Bordo pista', elicottero: 'Elicottero', cofano: 'Cofano', ruota: 'Ruota', scia: 'Inseguimento' };

export function createDirector(track, world, calm) {
  const S = track.samples, N = track.N, wrap = i => ((Math.round(i) % N) + N) % N, aim = new V3(), pos = new V3(), want = new V3(), M = new THREE.Matrix4(), E = new THREE.Euler(0, 0, 0, 'YXZ'), O = new V3();
  let shot = null, fov = 40, age = 0, hist = [], t0 = 0, noise = Math.random() * 100;
  const caveNear = (i, back, fwd) => { for (let k = -back; k <= fwd; k += 2) if (S[wrap(i + k)].cave) return true; return false; }; // galleria nei dintorni: niente riprese dall'alto
  const point = (i, lat, y) => { const p = S[wrap(i)]; return new V3(p.x - p.tz * lat, p.y + y, p.z + p.tx * lat); };
  // la visuale è libera se la linea tra telecamera e auto resta sopra la strada o passa sopra le sponde
  function clear(a, b, hint) {
    for (let k = 1; k < 9; k++) { const u = k / 9, x = lerp(a.x, b.x, u), z = lerp(a.z, b.z, u), y = lerp(a.y, b.y + .7, u), q = track.query(x, z, hint), out = Math.abs(q.lat) - q.wall; if (y < q.y + .15 || (S[q.i].cave && y > q.y + 4)) return false; if (out > -.1) { const s = q.lat < 0 ? -1 : 1, zone = S[q.i].zone, l = world.lean[s][q.i] || 1; if (y < q.y + (world.high(q.i, s) - S[q.i].y) * clamp(out / l, .35, 1) + (zone === 'bosco' ? 7 : .8)) return false; } } return true;
  }
  // bordo pista: si provano tanti punti e, conoscendo già il futuro, si tiene quello che vede l'auto più a lungo
  function trackside(ghost, who, now) {
    const c = who.c, ahead = clamp(c.speed * 1.5, 14, 62) / track.step; let best = null;
    for (let n = 0; n < 34; n++) {
      const i = wrap(c.idx + ahead * (.55 + Math.random() * .75)), k = S[i].k, s = Math.abs(k) > .008 && Math.random() < .75 ? -Math.sign(k) : Math.random() < .5 ? -1 : 1, kind = pick(caveNear(i, 6, 6) ? ['basso', 'spalla'] : ['basso', 'basso', 'spalla', 'spalla', 'gru']), h = kind === 'basso' ? .45 + Math.random() * .4 : kind === 'spalla' ? 1.5 + Math.random() * .7 : 4.5 + Math.random() * 3.5, p = point(i, s * (S[i].half + track.def.verge - (kind === 'gru' ? 1.2 : .75)), h);
      let seen = 0, near = 99, dead = 0; for (let t = 0; t < 8; t += .3) { const f = ghost.where(now + t, who), d = Math.hypot(f.x - p.x, f.z - p.z); if (d < 3.1) { dead = 1; break; } near = Math.min(near, d); if (d < 88 && clear(p, f, f.idx)) seen = t; else if (t > .3) break; else { seen = 0; break; } }
      if (dead) { if (seen < 1.6) continue; seen -= .5; } const last = hist.at(-1), score = Math.min(seen, 5.4) + (near < 9 ? 1.5 : 0) + (last?.kind === kind ? -1 : 0) + Math.random() * 1.1; if (seen > 1.7 && (!best || score > best.score)) best = { type: 'pista', kind, p, i, score, seen, tight: kind === 'basso' ? 8.5 : kind === 'spalla' ? 6.4 : 11 + Math.random() * 6 };
    } return best;
  }
  const make = (type, ghost, who, now) => type === 'pista' ? trackside(ghost, who, now) : { type, seen: type === 'elicottero' ? 6.5 : type === 'scia' ? 4 : type === 'fronte' ? 3.6 : type === 'gru' ? 6 : 3.8, side: Math.random() < .5 ? -1 : 1, a: Math.random() * 6 };
  function next(ghost, who, now, mode) {
    const zone = S[who.c.idx].zone, last = hist.at(-1)?.type; let s = null;
    if (mode !== 'regia') s = make(mode, ghost, who, now) || make('scia', ghost, who, now);
    else if (now < 1.2 && who.c.speed < 6) s = make('gru', ghost, who, now);
    else { const free = ['pista', 'pista', 'pista', 'pista', zone === 'bosco' || caveNear(who.c.idx, 20, 130) ? 'pista' : 'elicottero', 'cofano', 'ruota', 'fronte', 'scia'].filter(t => t === 'pista' || !hist.slice(-3).some(h => h.type === t)); for (let k = 0; k < 4 && !s; k++) s = make(k > 2 ? 'fronte' : last && last !== 'pista' && k < 2 ? 'pista' : pick(free), ghost, who, now); s ||= make('scia', ghost, who, now); }
    s.t0 = now; hist.push(s); if (hist.length > 6) hist.shift(); shot = s; age = 0; return s;
  }
  return {
    cut() { shot = null; }, get shot() { return shot; },
    // restituisce messa a fuoco e apertura; cam viene mossa qui. dt è il tempo reale, now quello della registrazione
    update(cam, ghost, who, dt, now, mode, wide) {
      const c = who.c; let cutNow = false; age += dt; const run = shot ? now - shot.t0 : 0;
      let over = !shot || run < -.05 || shot.who !== who || (mode !== 'regia' && shot.type !== mode && !(mode === 'pista' && shot.type === 'scia' && run < 2.5));
      if (!over) { if (shot.type === 'pista') over = run > shot.seen - .15 || Math.hypot(c.x - shot.p.x, c.z - shot.p.z) < 2.6; else if (mode === 'regia') over = run > shot.seen; }
      if (!over && run > .6 && ['scia', 'fronte', 'gru', 'ruota'].includes(shot.type) && mode === 'regia') over = ghost.racers.some(r => r !== who && Math.hypot(r.c.x - pos.x, r.c.z - pos.z) < 2.8); // un'altra auto copre l'obiettivo
      if (over) { next(ghost, who, now, mode); shot.who = who; cutNow = true; }
      O.set(c.x, c.y + .75, c.z); const T = shot.type; let near = .3, lens = 0, want2 = 50, follow = 9;
      if (T === 'pista') { pos.copy(shot.p); const f = ghost.where(now + .10, who), d = Math.max(3, Math.hypot(f.x - pos.x, f.z - pos.z)); want.set(f.x, f.y + .7, f.z); want2 = 2 * Math.atan(shot.tight / (2 * d)) * 57.3; follow = clamp(14 - d * .06, 8, 14); lens = clamp((34 - want2) / 22, .25, 1); if (shot.kind === 'gru') pos.y += Math.sin(clamp(run / shot.seen, 0, 1) * 1.57) * 1.6; }
      else if (T === 'elicottero') { const i = c.idx - 8 - 2 * Math.sin(run * .3), p = S[wrap(i)], q = S[wrap(i + 1)], u = i - Math.floor(i), lat = shot.side * 4.2 * Math.sin(run * .22 + .5), h = caveNear(i, 14, 22) ? 3 : 12.5 + Math.sin(run * .4) * 1.2; want.set(lerp(p.x, q.x, u) - p.tz * lat, p.y + h, lerp(p.z, q.z, u) + p.tx * lat); if (cutNow) pos.copy(want); pos.lerp(want, ease(2.4, dt)); const f = ghost.where(now + .35, who); want.set(f.x, f.y + .5, f.z); want2 = 44; follow = 5; lens = .12; }
      else if (T === 'gru') { const a = shot.a + run * .16, r = 9 + run * .5; pos.set(c.x + Math.sin(a) * Math.min(r, 6.5) , c.y + 1.1 + run * .55, c.z + Math.cos(a) * r); const q = track.query(pos.x, pos.z, c.idx), over2 = Math.abs(q.lat) - q.wall + .8; if (over2 > 0) { pos.x += q.tz * Math.sign(q.lat) * over2; pos.z -= q.tx * Math.sign(q.lat) * over2; } want.copy(O); want2 = 42; follow = 6; lens = .35; }
      else if (T === 'fronte') { const f = ghost.where(now + 8.6 / Math.max(8, c.speed), who), k = 8.6; want.set(f.x, f.y + .85, f.z); if (c.speed < 8) want.set(c.x + Math.sin(c.h) * k, c.y + .85, c.z + Math.cos(c.h) * k); if (cutNow) pos.copy(want); pos.lerp(want, ease(45, dt)); want.copy(O); want2 = 38; follow = 20; lens = .4; }
      else if (T === 'scia') { const f = ghost.where(Math.max(0, now - 6 / Math.max(8, c.speed)), who); want.set(f.x, f.y + 1.05, f.z); if (c.speed < 8) want.set(c.x - Math.sin(c.h) * 6, c.y + 1.05, c.z - Math.cos(c.h) * 6); if (cutNow) pos.copy(want); pos.lerp(want, ease(24, dt)); want.copy(O); want.y += .15; want2 = 46; follow = 12; lens = .25; }
      else { // fissate alla carrozzeria: seguono rollio e beccheggio
        const B = c.body; E.set(-(c.grounded ? Math.atan(c.grad || 0) : clamp(c.vy * .025, -.25, .25)) + B.pitch, c.h, B.roll); M.makeRotationFromEuler(E); const v = T === 'cofano' ? [...seats(who.car).cofano, 0, .82, 9] : [shot.side * 1.62, .78, -2.75, shot.side * .92, .66, 4]; pos.set(v[0], v[1], v[2]).applyMatrix4(M).add(want.set(c.x, c.y + (B.y || 0), c.z)); want.set(v[3], v[4], v[5]).applyMatrix4(M); want.x += c.x; want.y += c.y + (B.y || 0); want.z += c.z; want2 = T === 'cofano' ? 68 : 58; follow = 60; near = .12; lens = 0; }
      if (cutNow) aim.copy(want); aim.lerp(want, ease(follow, dt)); if (wide) want2 = Math.min(85, want2 * wide); want2 = clamp(want2, 7.5, 86); fov = cutNow ? want2 : lerp(fov, want2, ease(T === 'pista' ? 3.2 : 6, dt)); if (T === 'pista' && fov > want2 * 1.35) fov = want2 * 1.35; if (T === 'pista' && fov < want2 * .72) fov = want2 * .72;
      cam.position.copy(pos); cam.near = near; cam.fov = fov; cam.updateProjectionMatrix(); cam.lookAt(aim); noise += dt;
      const hand = calm ? 0 : T === 'pista' ? .0035 * Math.sqrt(fov / 30) : T === 'elicottero' ? .0022 : T === 'gru' ? .001 : 0, bump = calm || !['cofano', 'ruota'].includes(T) ? 0 : clamp(c.speed / 60, 0, 1) * .004; cam.rotateX(hand * (Math.sin(noise * 2.1) + .5 * Math.sin(noise * 5.3)) + bump * Math.sin(noise * 47)); cam.rotateY(hand * (Math.sin(noise * 1.7 + 2) + .5 * Math.sin(noise * 4.4))); if (bump) cam.rotateZ(bump * Math.sin(noise * 39));
      return { cut: cutNow, focus: O.distanceTo(cam.position), lens, dist: O.distanceTo(cam.position) };
    },
  };
}
