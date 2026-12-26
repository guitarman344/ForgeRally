// Ritmo e pulizia: premia chi guida bene e tiene il conto degli errori. Lo usa race.js, quindi niente grafica qui.
// Il ritmo (c.flow, 0-5) sale con curve pulite, derapate, sorpassi e sfiorate; un errore lo fa scendere. La pulizia (0-100) decide il voto a fine gara.
import { FLOW, gradeOf } from './data.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// tratti in curva del circuito: indici di inizio e fine, verso e raggio
export function cornersOf(track) {
  const S = track.samples, N = track.N, K = track.lineK, out = []; let from = -1;
  for (let i = 0; i <= N; i++) { const k = i < N ? K[i] : 0, on = Math.abs(k) > .0105 && (from < 0 || Math.sign(k) === Math.sign(K[from])); if (on && from < 0) from = i; else if (!on && from >= 0) { if ((i - from) * track.step > 16) out.push({ a: from, b: i - 1, dir: Math.sign(K[from]), k: Math.max(...Array.from(K.subarray ? K.subarray(from, i) : K.slice(from, i), Math.abs)) }); from = Math.abs(k) > .0105 && i < N ? i : -1; } }
  return out;
}

export function createFlow(track, race) {
  const corners = cornersOf(track), at = new Int16Array(track.N).fill(-1), L = track.length; corners.forEach((c, n) => { for (let i = c.a; i <= c.b; i++) at[i] = n; });
  const push = e => race.events.push(e), fresh = () => ({ pts: 0, lost: 0, faults: 0, lapFaults: 0, calm: 9, out: 0, corner: -1, dev: 0, n: 0, dirty: false, pos: 0, near: new Map(), rocks: new Set(), draft: 0, air: 0, top: 0 });

  function style(r, kind) {
    const [, pts, nitro, heat] = FLOW.style[kind], c = r.c, F = r.flow, got = Math.round(pts * (1 + Math.floor(c.flow)) / 10) * 10;
    F.pts += got; c.flow = clamp(c.flow + heat, 0, FLOW.max); F.top = Math.max(F.top, c.flow); if (race.nitro) c.boost = Math.min(1, c.boost + nitro); push({ type: 'style', r, kind, pts: got });
  }
  function fault(r, kind) {
    const [, heat, pen] = FLOW.fault[kind], c = r.c, F = r.flow; if (F.calm < .5 && kind !== 'botta') return;
    F.calm = 0; F.lost += pen; F.faults++; F.lapFaults++; F.dirty = true; const was = c.flow; c.flow = Math.max(0, c.flow - heat); push({ type: 'fault', r, kind, drop: Math.floor(was) - Math.floor(c.flow) });
  }
  function step(r, dt) { // dopo ogni passo di fisica, per le auto calcolate qui
    const c = r.c, F = r.flow, i = c.idx, cpu = !!r.cpu; if (r.done || c.spinT > 0) return; F.calm += dt;
    for (const e of c.events) {
      if (e.type === 'wall') fault(r, e.force > 8 ? 'botta' : 'muro');
      if (e.type === 'bank' && e.level) style(r, 'derapata' + e.level);
      if (e.type === 'land') { if (e.air > .45) F.air = .35; }
    }
    if (F.air > 0 && (F.air -= dt) <= 0 && F.calm > .6 && c.surf !== 'bordo' && Math.abs(c.slip) < .3) style(r, 'volo'); // conta solo se dopo l'atterraggio si resta composti
    if (c.grounded && c.surf === 'bordo' && c.speed > 6) { F.out += dt; if (F.out > .35 && !F.wide) { F.wide = true; fault(r, 'fuori'); } if (F.wide) { c.flow = Math.max(0, c.flow - .5 * dt); F.lost += 2 * dt; } } else { F.out = Math.max(0, F.out - 2 * dt); if (!F.out) F.wide = false; }
    if (!cpu && c.speed > .6 * (c.top || 50) && F.calm > 1) c.flow = Math.min(FLOW.max, c.flow + .03 * dt);
    // curve: si giudicano all'uscita. Contano la linea ideale e non aver toccato niente
    const n = at[i]; if (n >= 0) { if (F.corner !== n) { F.corner = n; F.dev = F.n = 0; F.dirty = false; F.from = i; } F.dev += Math.abs(c.lat - track.line[i]); F.n++; }
    else if (F.corner >= 0) { const k = corners[F.corner]; if (!F.dirty && F.n > 12 && c.speed > 20 && ((F.from - k.a + track.N) % track.N) < 8) style(r, F.dev / F.n < 1.9 && k.k > .016 ? 'linea' : 'curva'); F.corner = -1; }
    if (cpu) return;
    // sfiorate e sorpassi: passare vicino a un'altra auto o a un masso senza toccare
    for (const o of race.racers) if (o !== r) { const d = ((o.c.q.s - c.q.s) % L + L * 1.5) % L - L / 2, was = F.near.get(o); F.near.set(o, d); if (was > 0 && d <= 0 && was < 6 && F.calm > .8) { const side = Math.abs(o.c.lat - c.lat), rush = c.speed - o.c.speed; if (side < 2.9 && rush > 5) style(r, 'sfioro'); else if (o.pos < r.pos || r.pos < F.pos) style(r, 'sorpasso'); } }
    F.pos = r.pos;
    for (const k of race.rocks) { const d = ((k.s - c.q.s) % L + L * 1.5) % L - L / 2, was = F.near.get(k); F.near.set(k, d); if (k.phase !== 'via' && was > 0 && d <= 0 && was < 6 && Math.abs(k.lat - c.lat) < 4.6 && F.calm > .5) style(r, 'sfioro'); }
    F.draft = c.draft > .7 ? F.draft + dt : 0; if (F.draft > 1.3) { F.draft = -6; style(r, 'scia'); }
  }
  function lap(r) { if (r.lap < 2 || r.net || (r.done && r.done < race.time)) return; if (!r.flow.lapFaults) style(r, 'giro'); r.flow.lapFaults = 0; }
  const tidy = r => { const laps = Math.max(.5, r.prog / L); return Math.round(clamp(100 - r.flow.lost / laps * 1.6, 0, 100)); };
  return { fresh, step, style, fault, lap, tidy, grade: r => gradeOf(tidy(r)), corners };
}
