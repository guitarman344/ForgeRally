// Controlla i circuiti: raggi, tratti troppo vicini, tempi sul giro della CPU. Con un percorso come argomento disegna anche le mappe in SVG.
import { writeFileSync } from 'node:fs';
import { STAGES } from '../js/stages.js';
import { CARS, TUNINGS } from '../js/data.js';
import { buildTrack } from '../js/track.js';
import { createCar, stepCar, smoothSteer } from '../js/physics.js';
import { botInput } from '../js/bot.js';

const tune = TUNINGS.moderna, out = []; let bad = 0;
for (const [id, def] of Object.entries(STAGES)) {
  const T = buildTrack(def), S = T.samples, N = T.N; let tight = 99, near = [1e9, 0, 0], climb = 0;
  S.forEach((p, i) => { if (Math.abs(p.k) > 1e-4) tight = Math.min(tight, 1 / Math.abs(p.k)); climb = Math.max(climb, Math.abs(S[(i + 1) % N].y - p.y) / T.step); for (let j = i + 40; j < N && j - i < N - 40; j++) { const d = Math.hypot(p.x - S[j].x, p.z - S[j].z); if (d < near[0]) near = [d, i / N, j / N]; } });
  const laps = {}; let falls = 0;
  for (const [n, spec] of Object.entries(CARS)) for (const pace of [.9, 1, 1.08]) { const c = createCar(spec, T, 0); let prev = 0, t0 = 0, best = 99, walls = 0; for (let k = 0; k < 60 * 200; k++) { const i = botInput(c, T, tune, { pace }); smoothSteer(c, i.steer, true); stepCar(c, { ...i, boost: false }, T, tune); walls += c.events.filter(e => e.type === 'wall').length; const u = c.q.s / T.length; if (prev > .9 && u < .1) { if (t0) best = Math.min(best, (k - t0) / 60); t0 = k; } prev = u; } if (best === 99) falls++; laps[n] = [...(laps[n] || []), `${best.toFixed(1)}(${walls})`]; }
  const ok = near[0] > 40 && tight > 14 && !falls; bad += !ok;
  console.log(`${ok ? 'ok ' : 'NO '} ${def.name}: ${T.length.toFixed(0)} m, raggio minimo ${tight.toFixed(0)} m, tratti più vicini ${near[0].toFixed(0)} m (${near[1].toFixed(2)}-${near[2].toFixed(2)}), pendenza ${(climb * 100).toFixed(0)}%, giri ${JSON.stringify(laps)}`);
  const xs = S.map(p => -p.x), zs = S.map(p => -p.z), x0 = Math.min(...xs) - 40, z0 = Math.min(...zs) - 40, w = Math.max(...xs) + 40 - x0, h = Math.max(...zs) + 40 - z0, C = { asfalto: '#999', sterrato: '#c96', fango: '#743', neve: '#8bf' };
  const mark = (at, t, c) => { const p = S[Math.round(at * N) % N]; return `<circle cx="${-p.x}" cy="${-p.z}" r="7" fill="${c}"/><text x="${-p.x + 9}" y="${-p.z}" font-size="13">${t}</text>`; };
  out.push(`<svg x="${out.length % 3 * 560}" y="${(out.length / 3 | 0) * 600}" width="540" height="580" viewBox="${x0} ${z0} ${w} ${h}"><rect x="${x0}" y="${z0}" width="${w}" height="${h}" fill="#fff"/>${S.map((p, i) => { const q = S[(i + 1) % N]; return `<line x1="${-p.x}" y1="${-p.z}" x2="${-q.x}" y2="${-q.z}" stroke="${C[p.surf]}" stroke-width="${p.half * 2}"/>`; }).join('')}${[0, .1, .2, .3, .4, .5, .6, .7, .8, .9].map(a => mark(a, a, '#000')).join('')}${def.bumps.map(b => mark(b.at, 'dosso', '#a0a')).join('')}${def.ramps.map(b => mark(b.at, 'salto', '#f00')).join('')}${def.tunnels.map(b => mark(b.at, 'galleria', '#00f')).join('')}<text x="${x0 + 10}" y="${z0 + 24}" font-size="20">${def.name}</text></svg>`);
}
if (process.argv[2]) writeFileSync(process.argv[2], `<svg xmlns="http://www.w3.org/2000/svg" width="1680" height="1200">${out.join('')}</svg>`);
process.exit(bad ? 1 : 0);
