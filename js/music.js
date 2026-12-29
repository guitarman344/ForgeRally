// Musica originale composta e suonata dal codice: batteria, basso, due chitarre distorte e una melodia.
// Si calcola una volta sola, fuori dal gioco, e poi gira in ciclo.
const BARS = 16, SR = 32000;
const hz = m => 440 * 2 ** ((m - 69) / 12);
// root: giro di accordi, uno per battuta. riff e stab: chitarre nella prima e nella seconda metà. lead: [passo, nota, durata] della melodia.
const SONGS = [
  { bpm: 134, root: [40, 40, 43, 45, 40, 40, 36, 38, 36, 38, 40, 40, 36, 38, 43, 35], riff: 'X.xxX.x.X.xxx.X.', stab: 'X.....X...X.....', kick: ['x.....x...x.....', 'x..x..x...x..x..'], snare: ['....X.......X..o', '....X..o.o..X...'],
    lead: [[0, 76, 3], [3, 79, 3], [6, 81, 4], [10, 79, 2], [12, 76, 4], [16, 74, 3], [19, 76, 3], [22, 78, 6], [28, 74, 4], [32, 71, 6], [38, 74, 2], [40, 76, 12], [56, 79, 2], [58, 78, 2], [60, 76, 4], [64, 76, 3], [67, 79, 3], [70, 84, 4], [74, 83, 2], [76, 79, 4], [80, 81, 6], [86, 78, 6], [92, 81, 4], [96, 83, 10], [106, 81, 2], [108, 79, 4], [112, 78, 8], [120, 75, 8]] },
  { bpm: 148, root: [45, 45, 38, 40, 45, 45, 38, 40, 42, 38, 45, 40, 42, 38, 40, 40], riff: 'X.X.xX.xX.X.xXx.', stab: 'X..X..X...X.X...', kick: ['x...x...x...x...', 'x...x.x.x...x.x.'], snare: ['....X.......X...', '....X..o....X.o.'],
    lead: [[0, 78, 4], [4, 81, 4], [8, 80, 2], [10, 78, 2], [12, 76, 4], [16, 74, 6], [22, 76, 2], [24, 78, 8], [32, 76, 4], [36, 73, 4], [40, 76, 2], [42, 78, 2], [44, 81, 4], [48, 80, 6], [54, 78, 2], [56, 76, 8], [64, 78, 4], [68, 81, 4], [72, 85, 4], [76, 83, 4], [80, 81, 6], [86, 83, 2], [88, 85, 4], [92, 81, 4], [96, 83, 6], [102, 81, 2], [104, 80, 4], [108, 78, 4], [112, 76, 4], [116, 80, 4], [120, 83, 8]] },
  { bpm: 122, root: [38, 38, 46, 48, 38, 38, 41, 36, 38, 46, 41, 48, 38, 46, 43, 45], riff: 'X.xxX.xxX.xxX.xx', stab: 'X.......X..X....', kick: ['x.xxx.xxx.xxx.xx', 'x.xxx.xxx.xx..x.'], snare: ['....X.......X...', '....X.......X.oX'],
    lead: [[0, 74, 6], [6, 77, 2], [8, 81, 8], [16, 82, 4], [20, 81, 4], [24, 77, 8], [32, 79, 4], [36, 81, 4], [40, 84, 6], [46, 82, 2], [48, 79, 8], [56, 76, 8], [64, 74, 3], [67, 77, 3], [70, 81, 2], [72, 86, 8], [80, 84, 4], [84, 82, 4], [88, 81, 4], [92, 77, 4], [96, 79, 6], [102, 82, 2], [104, 81, 4], [108, 79, 4], [112, 76, 4], [116, 73, 4], [120, 76, 4], [124, 81, 4]] },
];

export async function renderMusic(song = 0) {
  const { bpm, root: ROOT, riff: RIFF, stab: STAB, kick: KICK, snare: SNARE, lead: LEAD } = SONGS[song], STEP = 60 / bpm / 4;
  const Off = window.OfflineAudioContext || window.webkitOfflineAudioContext, len = BARS * 16 * STEP, tail = 1.6, c = new Off(2, Math.ceil((len + tail) * SR), SR);
  const G = (v, to) => { const g = c.createGain(); g.gain.value = v; g.connect(to); return g; }, F = (type, f, q, to, db = 0) => { const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.gain.value = db; b.connect(to); return b; };
  const P = (v, to) => { if (!c.createStereoPanner) return G(1, to); const p = c.createStereoPanner(); p.pan.value = v; p.connect(to); return p; };
  const dist = (k, to) => { const w = c.createWaveShaper(), a = new Float32Array(1025); for (let i = 0; i < 1025; i++) { const x = i / 512 - 1; a[i] = Math.tanh(x * k + .12) - Math.tanh(.12); } w.curve = a; w.oversample = '2x'; w.connect(to); return w; };
  const comp = c.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 3; comp.connect(c.destination); const out = G(.8, comp);
  const nb = c.createBuffer(1, SR, SR), nd = nb.getChannelData(0); let sd = 17; for (let i = 0; i < SR; i++) nd[i] = (sd = sd * 16807 % 2147483647) / 1073741823.5 - 1;
  const env = (g, t, a, v, d) => { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(.0008, t + a + d); };
  const noise = (t, f, q, type, v, d, to) => { const s = c.createBufferSource(), g = G(0, to); s.buffer = nb; env(g, t, .001, v, d); s.connect(F(type, f, q, g)); s.start(t, (t * 7.13) % .6, d + .05); };
  const osc = (type, f, t, d, to, det = 0) => { const o = c.createOscillator(); o.type = type; o.frequency.value = f; o.detune.value = det; o.connect(to); o.start(t); o.stop(t + d); return o; };
  // eco breve della sala per rullante e melodia
  const room = c.createConvolver(), ir = c.createBuffer(2, SR * .9, SR); for (const ch of [0, 1]) { const d = ir.getChannelData(ch); for (let i = 0; i < d.length; i++) d[i] = nd[(i * (ch ? 3 : 1) + ch * 999) % SR] * Math.exp(-i / SR / .16) * .5; } room.buffer = ir; room.connect(F('highpass', 300, .7, G(.35, out)));
  const kick = t => { const g = G(0, out), o = osc('sine', 52, t, .3, g); o.frequency.setValueAtTime(170, t); o.frequency.exponentialRampToValueAtTime(48, t + .07); env(g, t, .002, .95, .24); noise(t, 3000, .8, 'bandpass', .25, .012, out); };
  const snare = (t, v) => { const b = G(v, out); b.connect(room); noise(t, 1900, .5, 'bandpass', 1.1, .15, b); noise(t, 5200, .7, 'highpass', .35, .1, b); const g = G(0, b), o = osc('triangle', 190, t, .16, g); o.frequency.exponentialRampToValueAtTime(150, t + .1); env(g, t, .001, .6, .1); };
  const cab = side => F('lowpass', 3400, .8, F('peaking', 1500, .9, F('highpass', 130, .7, G(.2, P(side * .75, out))), 4)), amps = [dist(9, cab(-1)), dist(9, cab(1))], bassAmp = dist(2.4, F('lowpass', 1500, .7, G(.5, out)));
  const leadBus = G(.13, out), delay = c.createDelay(1), fb = G(.32, delay); delay.delayTime.value = STEP * 3; leadBus.connect(delay); delay.connect(fb); delay.connect(G(.4, P(.4, out))); leadBus.connect(room);
  for (let b = 0; b < BARS; b++) {
    const T = b * 16 * STEP, B = b >= 8, fill = b % 8 === 7, root = ROOT[b]; if (b % 8 === 0) noise(T, 6500, .4, 'highpass', .28, 1.1, out);
    for (let s = 0; s < 16; s++) {
      const t = T + s * STEP, k = KICK[b % 2][s], n = SNARE[b % 2][s]; if (k === 'x' && !(fill && s > 11)) kick(t); if (n === 'X') snare(t, .55); else if (n === 'o') snare(t, .16); if (fill && s > 11) snare(t, .28 + (s - 12) * .09);
      if (s % 2 === 0 || (B && s % 4 === 3)) noise(t, 8200, .8, 'highpass', s % 4 === 2 ? .17 : .1, s % 4 === 2 ? .09 : .035, out);
      const r = RIFF[s]; if (r !== '.') { const d = STEP * (r === 'X' ? 1.7 : .9), m = root - 12 + (s === 14 ? 12 : 0) + (m => m < 26 ? 12 : 0)(root - 12), f = F('lowpass', 500, 3, bassAmp), g = G(0, f); f.frequency.setValueAtTime(r === 'X' ? 1500 : 900, t); f.frequency.exponentialRampToValueAtTime(260, t + d); env(g, t, .004, .7, d * 1.3); osc('sawtooth', hz(m), t, d * 1.4, g); osc('square', hz(m), t, d * 1.4, g, 6); }
      const chord = B ? STAB[s] : r, long = B ? STEP * (s === 10 ? 6 : s ? 4 : 6) : chord === 'X' ? STEP * 1.9 : STEP * .7; if (chord !== '.' && chord !== undefined) amps.forEach((amp, i) => { const g = G(0, amp), v = chord === 'X' ? .34 : .2; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .004); g.gain.setTargetAtTime(B ? v * .7 : v * .35, t + .01, long * .4); g.gain.setTargetAtTime(0, t + long * .9, .012); const base = root + (root < 40 ? 12 : 0); for (const [q, det] of [[0, 0], [7, 2], [12, -3]]) osc('sawtooth', hz(base + q), t, long + .1, g, det + (i ? 7 : -7)); });
    }
  }
  for (const [s, m, n] of LEAD) { const t = (8 * 16 + s) * STEP, d = n * STEP, f = F('lowpass', 2600, 1.2, leadBus), g = G(0, f); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.8, t + .012); g.gain.setTargetAtTime(.55, t + .03, .12); g.gain.setTargetAtTime(0, t + d * .92, .03); for (const [w, det] of [['sawtooth', -8], ['square', 6]]) { const o = osc(w, hz(m), t, d + .15, g, det), v = osc('sine', 5.6, t, d + .15, G(9, o.detune)); void v; } }
  const r = await new Promise((ok, no) => { c.oncomplete = e => ok(e.renderedBuffer); const p = c.startRendering(); p?.catch?.(no); });
  // la coda finale rientra all'inizio, così il ciclo non si sente
  const n = Math.round(len * SR); return [0, 1].map(ch => { const d = r.getChannelData(ch), o = d.slice(0, n); for (let i = n; i < d.length; i++) o[i - n] += d[i]; return o; });
}
