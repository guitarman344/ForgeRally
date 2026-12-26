// Suoni calcolati dal codice, senza file audio: motori, gomme, urti e segnali. Solo matematica, nessuna API audio.
// Ogni ciclo si richiude su sé stesso senza scatti: le code dei suoni rientrano dall'inizio.
export const SR = 32000;
const TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const dice = seed => () => (seed = seed * 16807 % 2147483647) / 2147483647;

// filtri: ogni funzione restituisce un passo "campione dentro, campione fuori"
function biquad(type, f, q, db = 0) {
  const w = TAU * Math.min(f, SR * .45) / SR, c = Math.cos(w), al = Math.sin(w) / (2 * q), A = 10 ** (db / 40); let b0, b1, b2, a0 = 1 + al, a1 = -2 * c, a2 = 1 - al;
  if (type === 'low') { b1 = 1 - c; b0 = b2 = b1 / 2; } else if (type === 'high') { b1 = -1 - c; b0 = b2 = -b1 / 2; } else if (type === 'band') { b0 = al; b1 = 0; b2 = -al; } else { b0 = 1 + al * A; b1 = -2 * c; b2 = 1 - al * A; a0 = 1 + al / A; a2 = 1 - al / A; }
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0; return x => { const y = (b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0; x2 = x1; x1 = x; y2 = y1; y1 = y; return y; };
}
const chain = (...F) => x => { for (const f of F) x = f(x); return x; };
function level(d, target) { let s = 0, m = 0; for (const v of d) s += v; const dc = s / d.length; s = 0; for (let i = 0; i < d.length; i++) { d[i] -= dc; s += d[i] * d[i]; } const k = target / (Math.sqrt(s / d.length) || 1); for (let i = 0; i < d.length; i++) { d[i] *= k; m = Math.max(m, Math.abs(d[i])); } if (m > .98) for (let i = 0; i < d.length; i++) d[i] = Math.tanh(d[i] * 1.1) * .9; return d; }
// i filtri hanno memoria: si passa due volte sullo stesso giro e si tiene il secondo
function settle(src, f) { const out = new Float32Array(src.length); for (let i = 0; i < src.length; i++) f(src[i]); for (let i = 0; i < src.length; i++) out[i] = f(src[i]); return out; }
// rumore lento che si richiude: serve per far respirare i suoni
function drift(n, points, rnd) { const p = Array.from({ length: points }, () => rnd() * 2 - 1); return i => { const x = i / n * points, a = Math.floor(x), u = x - a, s = u * u * (3 - 2 * u); return p[a % points] * (1 - s) + p[(a + 1) % points] * s; }; }

// --- motori. La voce nasce dagli scoppi nei cilindri, che passano nei tubi di scarico e nella marmitta.
// fire: momento dello scoppio di ogni cilindro nel ciclo (0-1). force: quanto spinge ciascuno. pipes: lunghezza dei tubi (m). body: risonanze [Hz, larghezza, dB].
export const ENGINES = {
  grillo: { fire: [0, .25, .5, .75], force: [1, .9, .97, .88], pipes: [.62, .7], body: [[210, 1, 6], [640, 1.4, 4], [1750, 1.6, 3]], width: .0021, grit: .3, drive: 1.5, bright: 5200, top: 8200 },
  mulo:   { fire: [0, .235, .5, .765], force: [1, .66, .93, .7], pipes: [.95, 1.42], body: [[125, .9, 8], [340, 1.2, 6], [900, 1.5, 3]], width: .0027, grit: .38, drive: 1.9, bright: 4200, top: 7300 },
  falco:  { fire: [0, .166, .333, .5, .666, .833], force: [1, .92, .97, .9, .96, .93], pipes: [.55, .62], body: [[240, 1, 5], [760, 1.5, 5], [2300, 1.7, 4]], width: .0019, grit: .26, drive: 1.7, bright: 6400, top: 8900 },
  bisonte: { fire: [0, .115, .25, .375, .5, .615, .75, .875], force: [1, .62, .9, .7, .96, .6, .92, .72], pipes: [1.15, 1.6], body: [[95, .9, 9], [260, 1.2, 6], [720, 1.4, 3]], width: .0031, grit: .44, drive: 2.1, bright: 3600, top: 6400 },
  vespro: { fire: [0, .2, .4, .6, .8], force: [1, .84, .95, .78, .9], pipes: [.78, .92], body: [[160, .9, 7], [480, 1.3, 5], [1300, 1.6, 4]], width: .0023, grit: .32, drive: 1.8, bright: 5000, top: 7900 },
};
export const STEPS = { on: [1100, 1900, 2900, 4100, 5600, 7400], off: [1100, 2300, 4100, 6800] };

export function engineLoop(E, rpm, load, seed = 11) { // restituisce { data, rpm }: i giri esatti del ciclo
  const rnd = dice(seed + Math.round(rpm)), cycles = Math.max(6, Math.round(1.05 * rpm / 120)), n = Math.round(cycles * SR * 120 / rpm), per = n / cycles, banks = [new Float32Array(n), new Float32Array(n)], air = new Float32Array(n);
  const W = Math.round(E.width * SR * (1.5 - .5 * rpm / 7400)), noise = E.grit * (.5 + load);
  for (let m = 0; m < cycles; m++) E.fire.forEach((at, k) => {
    // al rilascio la combustione è irregolare: qualche scoppio manca, qualcuno è più forte
    const wild = load ? .1 : .55, amp = E.force[k] * (1 + (rnd() - .5) * wild) * (!load && rnd() < .16 ? .25 : 1), t = (m + at + (rnd() - .5) * (load ? .004 : .009)) * per, i0 = Math.ceil(t), fr = i0 - t, out = banks[k % 2];
    for (let j = 0; j < W * 5; j++) { const x = (j + fr) / W, e = (1 - Math.exp(-x * 9)) * Math.exp(-x * 1.9), p = e * Math.cos(x * 2.1) + (rnd() * 2 - 1) * e * noise; out[(i0 + j) % n] += p * amp; air[(i0 + j) % n] += (rnd() * 2 - 1) * e * amp; }
  });
  const pipe = (len, back) => { const D = Math.round(2 * len / 480 * SR), b = new Float32Array(D); let i = 0, lp = 0; return x => { lp += (b[i] - lp) * .42; const y = x - lp * back; b[i] = y; i = (i + 1) % D; return y; }; }; // l'onda rimbalza in fondo al tubo e torna indietro
  const A = settle(banks[0], pipe(E.pipes[0], load ? .5 : .62)), B = settle(banks[1], pipe(E.pipes[1], load ? .5 : .62)), mix = new Float32Array(n), breath = settle(air, chain(biquad('band', 900 + rpm * .22, .8), biquad('high', 500, .7)));
  // dal terminale esce la variazione di pressione, non la pressione: è questo che dà grinta al suono
  let peak = 0; for (let i = 0; i < n; i++) { const j = (i + n - 1) % n; mix[i] = A[i] + B[i] * .9 - .93 * (A[j] + B[j] * .9); } for (const v of mix) peak += v * v; peak = Math.sqrt(peak / n) * 2.6;
  const body = chain(...E.body.map(([f, q, db]) => biquad('peak', f, q, db)), biquad('high', 45, .7)), push = E.drive * (load ? 1.5 : 1.1) / peak; let wet = settle(mix, body); for (let i = 0; i < n; i++) wet[i] = Math.tanh(wet[i] * push) + breath[i] * (load ? .3 - .15 * rpm / 7400 : .16);
  // parti meccaniche: valvole e catena, sottili, legate ai giri
  const mech = [8, 12.5, 19].map((h, q) => [Math.round(h * cycles) / n * TAU, .02 / (q + 1)]); for (let i = 0; i < n; i++) for (const [w, a] of mech) wet[i] += Math.sin(w * i) * a;
  wet = settle(wet, chain(biquad('low', load ? E.bright * (.55 + .4 * rpm / 7400) : E.bright * .55, .7), biquad('low', E.bright * 1.15, .6)));
  return { data: level(wet, .2), rpm: cycles * 120 * SR / n };
}

// --- fondi: migliaia di piccoli colpi per la ghiaia, soffi per la neve, gomma che stride per l'asfalto
function grains(d, rnd, count, [f0, f1], [t0, t1], amp = 1) { const n = d.length; for (let g = 0; g < count; g++) { const f = f0 * (f1 / f0) ** rnd(), tau = (t0 + rnd() * (t1 - t0)) * SR, a = amp * (.15 + .85 * rnd() ** 5) * (rnd() < .5 ? -1 : 1), i0 = Math.floor(rnd() * n), w = TAU * f / SR, len = Math.min(n, Math.round(tau * 5)); for (let j = 0; j < len; j++) d[(i0 + j) % n] += a * Math.exp(-j / tau) * Math.min(1, j / 6) * Math.sin(w * j + a * 9); } }
const hiss = (n, rnd, f) => { const d = new Float32Array(n); for (let i = 0; i < n; i++) d[i] = rnd() * 2 - 1; return settle(d, f); };
const add = (d, s, k, env) => { for (let i = 0; i < d.length; i++) d[i] += s[i] * k * (env ? env(i) : 1); };
export const LOOPS = {
  ghiaia() { const n = SR * 2.6 | 0, r = dice(5), d = new Float32Array(n), m = drift(n, 34, r); grains(d, r, 5200, [500, 3600], [.0006, .003]); grains(d, r, 500, [160, 520], [.003, .011], 1.3); add(d, hiss(n, r, biquad('low', 190, .7)), 1.5, i => .8 + .5 * m(i)); return level(d, .15); },
  frana() { const n = SR * 2.6 | 0, r = dice(6), d = new Float32Array(n), m = drift(n, 60, r); grains(d, r, 6500, [380, 2700], [.0008, .004]); grains(d, r, 900, [140, 420], [.004, .014], 1.2); add(d, hiss(n, r, biquad('band', 820, .55)), .8, i => .75 + .6 * m(i)); return level(d, .17); },
  neve() { const n = SR * 2.6 | 0, r = dice(7), d = new Float32Array(n), m = drift(n, 78, r); add(d, hiss(n, r, chain(biquad('band', 1500, .5), biquad('low', 3800, .7))), 1, i => .55 + .75 * Math.max(0, m(i))); add(d, hiss(n, r, biquad('low', 230, .7)), .9); grains(d, r, 2600, [900, 3000], [.0008, .0025], .5); return level(d, .14); },
  fango() { const n = SR * 2.6 | 0, r = dice(8), d = new Float32Array(n), m = drift(n, 52, r); grains(d, r, 1500, [140, 700], [.004, .016]); add(d, hiss(n, r, biquad('band', 420, .6)), .9, i => .6 + .7 * Math.max(0, m(i))); add(d, hiss(n, r, biquad('band', 1900, .8)), .16, i => Math.max(0, m(i))); return level(d, .15); },
  asfalto() { const n = SR * 2.2 | 0, r = dice(9), d = new Float32Array(n), m = drift(n, 20, r); add(d, hiss(n, r, chain(biquad('band', 520, .6), biquad('low', 1500, .7))), 1, i => 1 + .25 * m(i)); add(d, hiss(n, r, biquad('low', 160, .8)), 1.3); return level(d, .13); },
  stridio() { // la gomma si aggrappa e scivola centinaia di volte al secondo: note sporche, mai ferme
    const n = SR * 2.4 | 0, r = dice(12), d = new Float32Array(n), breath = drift(n, 26, r); for (const [f, a, pts] of [[742, 1, 38], [981, .7, 31], [1424, .4, 45]]) { const m = drift(n, pts, r), v = drift(n, 90, r); let sum = 0; const inc = new Float32Array(n); for (let i = 0; i < n; i++) sum += inc[i] = f * (1 + .05 * m(i) + .012 * v(i)) / SR; const k = Math.round(sum) / sum, env = drift(n, 29, r); let p = 0; for (let i = 0; i < n; i++) { p += inc[i] * k; const s = Math.sin(TAU * p); d[i] += a * Math.tanh(s * 1.7 + .5 * Math.sin(TAU * 2 * p)) * (.62 + .38 * env(i)); } }
    add(d, hiss(n, r, biquad('band', 1300, .7)), 1.5, i => .7 + .4 * breath(i)); return level(settle(d, chain(biquad('peak', 1050, 1, 4), biquad('low', 3000, .7), biquad('high', 420, .7))), .14);
  },
  pioggia() { const n = SR * 2.6 | 0, r = dice(33), d = new Float32Array(n), a = drift(n, 9, r); add(d, hiss(n, r, biquad('high', 2400, .6)), .7, i => .8 + .25 * a(i)); add(d, hiss(n, r, biquad('band', 520, .6)), .55); for (let k = 0; k < 420; k++) { const p = r() * n | 0, f = 900 + r() * 2600, v = .25 + r() * .8, m = SR * .012 | 0; for (let i = 0; i < m; i++) d[(p + i) % n] += Math.sin(i / SR * f * TAU) * Math.exp(-i / m * 5) * v; } return level(d, .11); },
  vento() { const n = SR * 3.4 | 0, r = dice(14), d = new Float32Array(n), a = drift(n, 13, r), b = drift(n, 17, r); add(d, hiss(n, r, biquad('low', 330, .6)), 1.5, i => .8 + .35 * a(i)); add(d, hiss(n, r, biquad('band', 950, .7)), .5, i => .6 + .5 * b(i)); return level(d, .13); },
  soffio() { const n = SR * 1.6 | 0, r = dice(15), d = new Float32Array(n), m = drift(n, 40, r); add(d, hiss(n, r, biquad('band', 1500, .6)), 1, i => .9 + .2 * m(i)); add(d, hiss(n, r, biquad('low', 260, .8)), 1.6); return level(d, .15); }, // fiamma del boost
};

// --- colpi singoli
const shot = (sec, fn) => { const n = Math.round(sec * SR), d = new Float32Array(n); fn(d, n); let m = 0; for (const v of d) m = Math.max(m, Math.abs(v)); for (let i = 0; i < n; i++) d[i] = d[i] / (m || 1) * .9 * Math.min(1, (n - i) / 400); return d; };
const thud = (d, f0, f1, tau, a) => { let p = 0; for (let i = 0; i < d.length; i++) { const t = i / SR; p += (f1 + (f0 - f1) * Math.exp(-t * 26)) / SR; d[i] += a * Math.sin(TAU * p) * Math.exp(-t / tau) * Math.min(1, i / 40); } };
const blast = (d, r, f, tau, a, at = 0) => { const s = Math.round(at * SR); for (let i = s; i < d.length; i++) d[i] += f(r() * 2 - 1) * a * Math.exp(-(i - s) / SR / tau) * Math.min(1, (i - s) / 12); };
const ring = (d, parts, a, at = 0) => { const s = Math.round(at * SR); for (const [f, tau, k] of parts) for (let i = s; i < d.length; i++) { const t = (i - s) / SR; d[i] += a * k * Math.sin(TAU * f * t) * Math.exp(-t / tau) * Math.min(1, (i - s) / 20); } };
const bell = (d, f, a, at = 0, tau = .22) => { const s = Math.round(at * SR); for (let i = s; i < d.length; i++) { const t = (i - s) / SR, e = Math.exp(-t / tau) * Math.min(1, (i - s) / 60); d[i] += a * e * (Math.sin(TAU * f * t + 1.1 * Math.exp(-t / .06) * Math.sin(TAU * f * 2 * t)) + .28 * Math.sin(TAU * f * 2.002 * t) * Math.exp(-t / .1)); } };
const sweep = (d, r, f0, f1, tau, a) => { const lo = [0, 0]; for (let i = 0; i < d.length; i++) { const u = i / d.length, f = f0 * (f1 / f0) ** u, k = Math.min(1.4, TAU * f / SR), x = r() * 2 - 1; lo[0] += k * lo[1]; lo[1] += k * (x - lo[0] - .8 * lo[1]); d[i] += lo[1] * a * Math.sin(Math.PI * Math.min(1, u * 1.02)) ** tau; } };
export const SHOTS = {
  // lamiera contro roccia: colpo sordo, metallo che risuona, pezzetti che saltano
  botta0: () => shot(.75, d => { const r = dice(21); thud(d, 150, 58, .09, 1.2); blast(d, r, chain(biquad('band', 700, .6), biquad('low', 3200, .7)), .06, 1.8); ring(d, [[312, .09, 1], [517, .07, .8], [853, .05, .7], [1390, .035, .5]], .22); grains(d.subarray(900, 15000), r, 26, [900, 3800], [.002, .008], .3); }),
  botta1: () => shot(.95, d => { const r = dice(22); thud(d, 120, 44, .14, 1.4); blast(d, r, chain(biquad('band', 480, .5), biquad('low', 2600, .7)), .11, 2); ring(d, [[233, .15, 1], [401, .12, .8], [688, .08, .7], [1127, .06, .5], [1811, .04, .3]], .26); grains(d.subarray(1400, 21000), r, 60, [700, 3600], [.002, .01], .36); }),
  tocco: () => shot(.35, d => { const r = dice(23); thud(d, 190, 90, .05, 1); blast(d, r, biquad('band', 950, .7), .03, 1.5); ring(d, [[441, .05, 1], [733, .035, .6]], .18); }),
  atterra: () => shot(.6, d => { const r = dice(24); thud(d, 105, 46, .12, 1.3); blast(d, r, biquad('low', 420, .7), .08, 1.8); ring(d, [[178, .08, 1], [263, .06, .6]], .2, .03); grains(d.subarray(500, 14000), r, 40, [400, 2200], [.002, .007], .25); }),
  tuono: () => shot(4.2, d => { const r = dice(41), n = d.length, a = biquad('low', 95, .8), b = biquad('band', 260, .6), c = biquad('high', 1500, .6), w = drift(n, 23, r); for (let i = 0; i < n; i++) { const t = i / SR, x = r() * 2 - 1; d[i] = a(x) * 4.2 * Math.exp(-t * .9) * (.55 + .45 * w(i)) * Math.min(1, t * 14) + b(x) * 1.1 * Math.exp(-t * 2.4) + c(x) * .30 * Math.exp(-t * 16); } }),
  frana1: () => shot(1.9, d => { const r = dice(25), n = d.length; blast(d, r, biquad('low', 130, .8), 1.4, 2.4); for (let k = 0; k < 8; k++) { const s = Math.floor(n * (.05 + .1 * k)); grains(d.subarray(s, Math.min(n - 1, s + 5200)), r, 14, [160, 900], [.006, .022], .2 + .05 * k); } for (let i = 0; i < n; i++) d[i] *= Math.min(1, i / n * 1.8); }),
  masso: () => shot(1.5, d => { const r = dice(26); thud(d, 92, 34, .26, 1.6); blast(d, r, chain(biquad('low', 900, .6)), .16, 1.7); grains(d.subarray(1500, 40000), r, 130, [250, 2400], [.003, .013], .32); }),
  // scoppi allo scarico quando si lascia il gas, valvola del turbo, cambio
  scoppio0: () => shot(.28, d => { const r = dice(31); thud(d, 260, 95, .028, 1); blast(d, r, chain(biquad('band', 620, .5), biquad('low', 3400, .7)), .02, 2.4); blast(d, r, biquad('band', 420, .8), .05, .7, .012); }),
  scoppio1: () => shot(.32, d => { const r = dice(32); thud(d, 210, 80, .035, 1); blast(d, r, chain(biquad('band', 480, .5), biquad('low', 2800, .7)), .026, 2.4); blast(d, r, biquad('band', 900, .8), .04, .5, .03); }),
  scoppio2: () => shot(.2, d => { const r = dice(33); thud(d, 330, 130, .02, .8); blast(d, r, chain(biquad('band', 900, .6), biquad('low', 4200, .7)), .014, 2.2); }),
  valvola: () => shot(.42, d => { const r = dice(34), f = biquad('band', 2500, .8), g = biquad('high', 1100, .7); for (let i = 0; i < d.length; i++) { const t = i / SR; d[i] = g(f(r() * 2 - 1)) * Math.min(1, t / .012) * Math.exp(-t / .1) * (.8 + .2 * Math.sin(TAU * (34 - 30 * t) * t)); } }),
  cambio: () => shot(.13, d => { const r = dice(35); thud(d, 170, 85, .025, 1); blast(d, r, biquad('band', 1500, .9), .01, 1.1); blast(d, r, biquad('band', 800, .9), .012, .8, .045); }),
  // segnali di gioco: campanelli morbidi accordati tra loro
  prendi: () => shot(.55, d => { bell(d, 659, .6, 0, .12); bell(d, 988, .7, .07, .2); }),
  carica: () => shot(.6, d => { const r = dice(41); sweep(d, r, 400, 2600, 1.2, .5); bell(d, 494, .5, .03, .12); bell(d, 740, .6, .11, .22); }),
  niente: () => shot(.2, d => { bell(d, 196, .8, 0, .05); bell(d, 185, .6, .07, .05); }),
  spinta: () => shot(.85, d => { const r = dice(42); sweep(d, r, 300, 3400, .8, 1.2); thud(d, 90, 60, .2, .8); }),
  turbina: () => shot(1.1, d => { const r = dice(43); sweep(d, r, 240, 4200, .7, 1.3); thud(d, 80, 48, .3, .9); let p = 0; for (let i = 0; i < d.length; i++) { const u = i / d.length; p += (320 + 1500 * u ** .6) / SR; d[i] += .12 * Math.sin(TAU * p) * Math.sin(Math.PI * u); } }),
  guscio: () => shot(1, d => { bell(d, 523, .5, 0, .35); bell(d, 784, .45, .06, .35); bell(d, 1175, .35, .12, .4); sweep(d, dice(44), 1800, 700, 1.5, .25); }),
  onda: () => shot(1, d => { const r = dice(45); thud(d, 230, 52, .3, 1.3); sweep(d, r, 3200, 260, .9, .9); }),
  // guida arcade: livelli della derapata, turbo in uscita, stile ed errori
  livello1: () => shot(.4, d => { bell(d, 740, .6, 0, .12); sweep(d, dice(51), 900, 3600, 1, .25); }),
  livello2: () => shot(.5, d => { bell(d, 740, .5, 0, .1); bell(d, 988, .65, .07, .16); sweep(d, dice(52), 1100, 4600, 1, .35); }),
  livello3: () => shot(.75, d => { bell(d, 740, .45, 0, .1); bell(d, 988, .55, .06, .12); bell(d, 1480, .7, .13, .3); sweep(d, dice(53), 1300, 6200, .9, .5); }),
  turbo: () => shot(.95, d => { const r = dice(54); thud(d, 130, 46, .22, 1.3); blast(d, r, chain(biquad('band', 520, .5), biquad('low', 3000, .7)), .05, 1.6); sweep(d, r, 260, 5200, .5, 1.2); }),
  stile: () => shot(.45, d => { bell(d, 1175, .5, 0, .09); bell(d, 1568, .6, .05, .18); }),
  errore: () => shot(.4, d => { bell(d, 262, .8, 0, .08); bell(d, 208, .8, .09, .14); }),
  // potenziamenti
  segugio: () => shot(1.1, d => { const r = dice(55); thud(d, 160, 60, .1, 1.1); sweep(d, r, 700, 4800, .45, 1.3); let p = 0; for (let i = 0; i < d.length; i++) { const u = i / d.length; p += (900 - 520 * u) / SR; d[i] += .22 * Math.sin(TAU * p) * Math.exp(-u * 3.2); } }),
  chiazza: () => shot(.6, d => { const r = dice(56); for (const [at, f] of [[0, 420], [.08, 300], [.17, 220]]) { const s = Math.round(at * SR); let p = 0; for (let i = s; i < d.length; i++) { const t = (i - s) / SR; p += f * (1 + 1.4 * Math.exp(-t * 30)) / SR; d[i] += .8 * Math.sin(TAU * p) * Math.exp(-t / .05); } } blast(d, r, chain(biquad('band', 900, .8), biquad('low', 2200, .7)), .09, 1.1); }),
  ariete: () => shot(1.2, d => { let p = 0, q = 0; for (let i = 0; i < d.length; i++) { const t = i / SR, u = i / d.length, f = 146 * (1 + .5 * Math.min(1, t / .16)) * (1 + .012 * Math.sin(TAU * 6 * t)); p += f / SR; q += f * 1.5 / SR; const e = Math.min(1, t / .03) * Math.exp(-u * 2.2); d[i] = e * (Math.tanh(2.4 * Math.sin(TAU * p)) + .6 * Math.tanh(2 * Math.sin(TAU * q))); } thud(d, 100, 46, .25, 1.2); }),
  scoppio: () => shot(1.1, d => { const r = dice(57); thud(d, 140, 38, .2, 1.7); blast(d, r, chain(biquad('low', 1600, .6)), .13, 1.9); blast(d, r, biquad('band', 2600, .6), .04, 1.1); }),
  testacoda: () => shot(1.1, d => { const r = dice(58), f = biquad('band', 1250, 3.5); let p = 0; for (let i = 0; i < d.length; i++) { const u = i / d.length, t = i / SR; p += (1250 - 520 * u + 130 * Math.sin(TAU * 4.2 * t)) / SR; const e = Math.sin(Math.PI * Math.min(1, u * 1.03)) ** .5; d[i] = e * (.75 * Math.sin(TAU * p + .8 * Math.sin(TAU * p * .5)) + 1.6 * f(r() * 2 - 1)); } }),
  allarme: () => shot(.16, d => { ring(d, [[988, .05, 1], [1976, .03, .4]], .9); }),
  frenata: () => shot(.8, d => { let p = 0; for (let i = 0; i < d.length; i++) { const u = i / d.length; p += (430 - 300 * u ** .7) / SR; d[i] = (Math.sin(TAU * p) + .3 * Math.sin(TAU * 3 * p)) * Math.sin(Math.PI * Math.min(1, u * 1.02)) ** .7 * (.7 + .3 * Math.sin(TAU * 13 * u)); } }),
  para: () => shot(.6, d => { ring(d, [[880, .16, 1], [1320, .13, .7], [2093, .08, .5], [2960, .05, .3]], .6); blast(d, dice(46), biquad('band', 2600, .8), .03, .8); }),
  giro: () => shot(.8, d => { bell(d, 659, .6, 0, .16); bell(d, 831, .6, .1, .16); bell(d, 988, .7, .2, .28); }),
  tre: () => shot(.4, d => { ring(d, [[440, .16, 1], [880, .1, .35], [1320, .06, .18]], .8); }),
  via: () => shot(.95, d => { ring(d, [[880, .34, 1], [1760, .2, .3], [1318.5, .3, .5]], .7); sweep(d, dice(47), 500, 3000, 1, .25); }),
  arrivo: () => shot(2.2, d => { [[523, 0], [659, .13], [784, .26], [1047, .42], [784, .42], [659, .42]].forEach(([f, t]) => bell(d, f, .5, t, t > .4 ? .7 : .2)); }),
};

// eco dell'ambiente: prime pareti vicine, poi coda di rumore che si spegne e si scurisce. Due canali.
export function echo(sec = 1.5) { const n = SR * sec | 0; return [71, 97].map(seed => { const r = dice(seed), d = new Float32Array(n); let lp = 0; for (let i = 0; i < n; i++) { const t = i / SR, k = .5 * Math.exp(-t * 2.4) + .04; lp += (r() * 2 - 1 - lp) * k; d[i] = lp * Math.exp(-t / (sec * .19)) * Math.min(1, t / .02); } for (let k = 0; k < 7; k++) d[Math.round((.013 + .017 * k + r() * .012) * SR)] += (r() < .5 ? -1 : 1) * .55 * .72 ** k; const o = d.map(biquad('high', 220, .7)), e = Math.sqrt(o.reduce((s, v) => s + v * v, 0)); return o.map(v => v / e); }); } // energia pari a 1: così il volume dell'eco lo decide solo chi la usa
