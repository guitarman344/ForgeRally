// Il mixer del gioco. I suoni nascono in synth.js e music.js, qui si scelgono volume, intonazione, posizione ed eco.
import { gearbox } from './physics.js';
import { SR, ENGINES, STEPS, LOOPS, SHOTS, engineLoop, echo } from './synth.js';
import { renderMusic } from './music.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), pick = a => a[Math.random() * a.length | 0], IDLE = 1100, RIVAL = 4100;
const HALL = { canyon: .5, bosco: .2, neve: .12, campagna: .08, macchia: .1, mare: .22 }; // quanta eco restituisce ogni ambiente
const ROLL = { sterrato: 'ghiaia', bordo: 'ghiaia', neve: 'neve', fango: 'fango', asfalto: 'asfalto' };

export function createAudio() {
  let ctx, master, comp, guard, on = true, music = true, mood = 'menu', asleep = false, hush, probe, speaker, stream, route = 'diretta';
  const phone = () => document.documentElement.classList.contains('touch'), level = () => phone() ? .8 : .62;

  // --- i suoni si calcolano a piccoli pezzi mentre si guarda il menu; chi serve prima passa davanti
  const ready = new Map(), wait = new Map(), jobs = new Map(); let busy = false;
  for (const e in ENGINES) { for (const l of ['on', 'off']) for (const r of STEPS[l]) jobs.set(`${e}/${l}/${r}`, () => engineLoop(ENGINES[e], r, l === 'on' ? 1 : 0)); }
  for (const k in LOOPS) jobs.set(k, LOOPS[k]); for (const k in SHOTS) jobs.set(k, SHOTS[k]); jobs.set('eco', () => echo());
  const finish = (k, v) => { ready.set(k, v); jobs.delete(k); for (const f of wait.get(k) || []) f(v); wait.delete(k); };
  const work = () => { if (busy) return; busy = true; const turn = () => { const end = performance.now() + 7; do { const k = wait.keys().next().value ?? jobs.keys().next().value; if (!k) { busy = false; return; } if (jobs.has(k)) finish(k, jobs.get(k)()); else wait.delete(k); } while (performance.now() < end); setTimeout(turn, 12); }; setTimeout(turn, 0); };
  const need = (k, f) => { if (ready.has(k)) f(ready.get(k)); else if (jobs.has(k)) { wait.set(k, [...(wait.get(k) || []), f]); work(); } };
  const buffers = new Map(), buffer = (k, chans, rate = SR) => { if (!buffers.has(k)) { const b = ctx.createBuffer(chans.length, chans[0].length, rate); chans.forEach((d, i) => b.getChannelData(i).set(d)); buffers.set(k, b); } return buffers.get(k); };

  // iPhone: il suono creato dal codice tace se il telefono è in modalità silenziosa, un normale elemento <audio> no.
  // Per questo un file quasi muto gira in ciclo e porta tutta la pagina in modalità "riproduzione".
  // Con "route" si sceglie da dove esce il suono: diretta oppure attraverso un elemento <audio>.
  const wav = (sec, fn) => {
    const r = 11025, n = Math.round(r * sec), b = new DataView(new ArrayBuffer(44 + n * 2)), w = (o, t) => [...t].forEach((c, i) => b.setUint8(o + i, c.charCodeAt(0)));
    w(0, 'RIFF'); b.setUint32(4, 36 + n * 2, true); w(8, 'WAVEfmt '); b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 1, true); b.setUint32(24, r, true); b.setUint32(28, r * 2, true); b.setUint16(32, 2, true); b.setUint16(34, 16, true); w(36, 'data'); b.setUint32(40, n * 2, true);
    for (let i = 0; i < n; i++) b.setInt16(44 + i * 2, fn(i / r) * 32767, true); let t = ''; new Uint8Array(b.buffer).forEach(x => t += String.fromCharCode(x)); return 'data:audio/wav;base64,' + btoa(t);
  };
  function unlock() {
    if (asleep) return; if (phone()) {
      try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* non permesso in questa pagina */ }
      if (!hush) { hush = new Audio(wav(1, t => .002 * Math.sin(t * 440 * Math.PI))); hush.loop = true; hush.setAttribute('playsinline', ''); }
      if (hush.paused) hush.play().catch(() => {});
    }
    if (!ctx) return; if (ctx.state !== 'running') ctx.resume().catch(() => {});
    if (speaker?.paused && route === 'elemento') speaker.play().catch(() => setRoute('diretta'));
  }
  function setRoute(r) {
    route = r; if (!ctx) return; try { guard.disconnect(); } catch { /* non ancora collegato */ }
    if (r === 'elemento') try { stream ||= ctx.createMediaStreamDestination(); if (!speaker) { speaker = new Audio(); speaker.setAttribute('playsinline', ''); speaker.srcObject = stream.stream; } guard.connect(stream); speaker.play().catch(() => setRoute('diretta')); return; } catch { route = 'diretta'; }
    speaker?.pause(); guard.connect(ctx.destination);
  }
  for (const n of ['touchend', 'click', 'keydown']) addEventListener(n, () => { if (!ctx) start(); else if (on && (ctx.state !== 'running' || hush?.paused || (route === 'elemento' && speaker?.paused))) unlock(); }, true);
  // pagina in secondo piano: silenzio completo, poi si riprende da dov'era
  document.addEventListener('visibilitychange', () => { asleep = document.hidden; if (!ctx) return; if (asleep) { hush?.pause(); speaker?.pause(); ctx.suspend().catch(() => {}); } else if (on) unlock(); });

  // --- il mixer: auto, avversari, effetti e musica, ognuno col suo volume; una parte passa dall'eco
  let bus, hall, song; const gain = (v, to) => { const g = ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; }, filter = (type, f, q, to, db = 0) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.gain.value = db; b.connect(to); return b; };
  const panner = to => { if (!ctx.createStereoPanner) return gain(1, to); const p = ctx.createStereoPanner(); p.connect(to); return p; };
  const slide = (p, v, k = .05) => p.setTargetAtTime(v, ctx.currentTime, k);
  function start() {
    if (ctx) { unlock(); return; } const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    try { ctx = new AC({ latencyHint: 'interactive' }); } catch { ctx = new AC(); } unlock();
    comp = ctx.createDynamicsCompressor(); comp.threshold.value = -13; comp.knee.value = 10; comp.ratio.value = 5; comp.attack.value = .004; comp.release.value = .16; guard = ctx.createWaveShaper(); { const a = new Float32Array(2049); for (let i = 0; i < a.length; i++) { const x = i / 1024 - 1, m = Math.abs(x); a[i] = Math.sign(x) * (m < .7 ? m : .7 + .27 * Math.tanh((m - .7) / .27)); } guard.curve = a; } comp.connect(guard); setRoute(route); // guard arrotonda i picchi invece di tagliarli
    master = gain(on ? level() : 0, phone() ? filter('highpass', 95, .7, filter('peaking', 1900, .8, comp, 2.5)) : filter('highpass', 28, .7, comp)); // il telefono non rende i bassi profondi: toglierli lascia spazio al resto
    hall = gain(.2); bus = { voice: gain(1.5, master), car: gain(0, master), rivals: gain(1, master), fx: gain(.85, master), ui: gain(.5, master), music: gain(0, master) };
    need('eco', d => { const k = SR / ctx.sampleRate, n = Math.floor(d[0].length / k), v = ctx.createConvolver(); v.normalize = false; v.buffer = buffer('eco', d.map(s => { const o = new Float32Array(n); for (let i = 0; i < n; i++) { const x = i * k, a = Math.floor(x); o[i] = (s[a] + ((s[a + 1] || 0) - s[a]) * (x - a)) * .5 * k; } return o; }), ctx.sampleRate); hall.connect(v); v.connect(gain(.55, master)); });
    for (const k of ['rivals', 'fx']) bus[k].connect(hall); bus.tail = gain(.6, hall); if (music) { compose(); playSong(); } if (cast) build(); loadVoice();
  }

  // --- motore: registrazioni a giri diversi, sempre in fase tra loro, sfumate l'una nell'altra
  let cast = null, voices = [], mine = null, floor = null, lastC = null, S = null;
  const loop = (k, data, to, rate = SR) => { const s = ctx.createBufferSource(); s.buffer = buffer(k, [data], rate); s.loop = true; s.connect(to); return s; };
  function engine(kind) {
    const out = gain(1, bus.car), tone = filter('lowpass', 9000, .5, out), E = { kind, parts: [], out, tone }; out.connect(bus.tail); let left = STEPS.on.length + STEPS.off.length;
    for (const l of ['on', 'off']) STEPS[l].forEach((r, i) => need(`${kind}/${l}/${r}`, L => { const g = gain(0, tone), p = { l, i, rpm: L.rpm, g, s: loop(`${kind}/${l}/${r}`, L.data, g) }; E.parts.push(p); p.s.playbackRate.value = 1500 / p.rpm; if (--left === 0) { const t = ctx.currentTime + .03; for (const q of E.parts) q.s.start(t); E.live = true; } }));
    E.stop = () => { slide(out.gain, 0, .03); setTimeout(() => { for (const p of E.parts) try { p.s.stop(); } catch { /* mai partito */ } out.disconnect(); }, 250); };
    E.set = (rpm, load) => { if (!E.live) return; for (const p of E.parts) { const A = STEPS[p.l], x = Math.log(clamp(rpm, A[0], A.at(-1))), me = Math.log(A[p.i]), lo = p.i ? Math.log(A[p.i - 1]) : me - 1, hi = p.i < A.length - 1 ? Math.log(A[p.i + 1]) : me + 1, w = x < me ? clamp((x - lo) / (me - lo), 0, 1) : clamp((hi - x) / (hi - me), 0, 1); slide(p.s.playbackRate, rpm / p.rpm, .025); slide(p.g.gain, w * (p.l === 'on' ? load ** .7 : (1 - load) ** .7 * .8), .03); } };
    return E;
  }
  function build() { // un motore completo per l'auto seguita, uno semplice per ogni altra auto in gara
    for (const v of voices) v.stop?.(); voices = cast.map((kind, i) => { const p = panner(bus.rivals), g = gain(0, p), f = filter('lowpass', 2500, .5, g), V = { p, g, f, kind }; need(`${kind}/on/${RIVAL}`, L => { if (V.dead) return; V.rpm = L.rpm; V.s = loop(`${kind}/on/${RIVAL}`, L.data, f); V.s.start(0, i * .13); }); V.stop = () => { V.dead = true; slide(g.gain, 0, .03); setTimeout(() => { try { V.s?.stop(); } catch { /* già fermo */ } p.disconnect(); }, 250); }; return V; });
    if (floor) return; floor = {}; for (const k in LOOPS) need(k, d => { const g = gain(0, bus.car), s = loop(k, d, g); s.start(0, Math.random()); floor[k] = { g, s }; });
    const whine = (type, to) => { const o = ctx.createOscillator(), g = gain(0, to); o.type = type; o.connect(g); o.start(); return { o, g }; }; floor.turbo = whine('sine', bus.car); floor.gear = whine('triangle', filter('lowpass', 2600, .7, bus.car));
  }
  let still = false; const quiet = () => { if (!ctx || !bus || still) return; still = true; slide(bus.car.gain, 0, .06); for (const v of voices) slide(v.g.gain, 0, .06); };

  // --- colpi singoli: volume, intonazione appena diversa ogni volta, lato da cui arrivano
  function hit(k, vol = 1, { rate = 1, vary = .06, pan = 0, to = 'fx' } = {}) {
    if (!ctx || !on || asleep || vol < .01) return; need(k, d => { const s = ctx.createBufferSource(), p = pan ? panner(bus[to]) : bus[to], g = gain(Math.min(1.4, vol), p); if (pan && p.pan) p.pan.value = clamp(pan, -1, 1); s.buffer = buffer(k, [d]); s.playbackRate.value = rate * (1 + (Math.random() - .5) * 2 * vary); s.connect(g); s.start(); });
  }
  const sign = (k, vol = .8) => hit(k, vol, { vary: 0, to: 'ui' });

  // --- musica
  // un brano per tipo di circuito: si compone quando serve e poi resta pronto
  const tunes = new Map(); let track = 0; const LOUD = { menu: .34, gara: .15, pausa: .1, replay: .24 };
  const setMusic = () => { if (ctx && song) slide(bus.music.gain, music ? LOUD[mood] * (talking() ? .55 : 1) : 0, .25); };
  function playSong() {
    const d = tunes.get(track); if (!ctx || !d?.length || song?.n === track) return; const t = ctx.currentTime; if (song) { song.g.gain.setTargetAtTime(0, t, .25); song.s.stop(t + 1.5); }
    const g = gain(0, bus.music), s = ctx.createBufferSource(); s.buffer = buffer('musica' + track, d); s.loop = true; s.connect(g); s.start(); g.gain.setTargetAtTime(1, t, song ? .3 : .02); song = { n: track, g, s }; setMusic();
  }
  const compose = () => { const n = track; if (tunes.has(n)) return; tunes.set(n, []); renderMusic(n).then(d => { tunes.set(n, d); if (music) playSong(); }).catch(() => {}); };

  // --- voce del navigatore: un solo file con tutti i ritagli e il loro indice
  let speech = null, index = null, voice = true, until = 0, said = [], duck = 0; const talking = () => !!ctx && ctx.currentTime < until;
  function loadVoice() { if (!voice || !ctx || index) return; index = {}; Promise.all([fetch('voce/navigatore.json').then(r => r.json()), fetch('voce/navigatore.mp3').then(r => r.arrayBuffer()).then(b => new Promise((ok, no) => ctx.decodeAudioData(b, ok, no)))]).then(([i, b]) => { index = i; speech = b; }).catch(() => { index = null; voice = false; }); }
  // rank: 0 commento (solo se c'è silenzio), 1 nota (aspetta al massimo un attimo), 2 annuncio (interrompe)
  function talk(ids, rank = 0) {
    if (!speech || !voice || !on || asleep || ctx.state !== 'running') return false; const now = ctx.currentTime; if (rank === 0 && now < until + .4) return false; if (rank === 1 && until - now > .75) return false;
    if (rank === 2) { for (const s of said) try { s.stop(); } catch { /* già finito */ } until = 0; } said = []; let t = Math.max(now + .02, until + .05);
    for (const id of ids) { const c = index[id]; if (!c) continue; const s = ctx.createBufferSource(); s.buffer = speech; s.connect(bus.voice); s.start(t, c[0], c[1]); said.push(s); t += c[1] + .015; } until = t; setMusic(); clearTimeout(duck); duck = setTimeout(setMusic, (t - now) * 1000 + 60); return true;
  }
  setTimeout(() => { work(); if (music) compose(); }, 600);

  return {
    talk, setVoice(v) { voice = v; if (v) loadVoice(); else { for (const s of said) try { s.stop(); } catch { /* già finito */ } until = 0; } }, setSong(n) { if (n === track) return; track = n; if (music && (ctx || tunes.size)) { compose(); playSong(); } },
    start, quiet, toggle() { on = !on; if (ctx) { slide(master.gain, on ? level() : 0, .02); if (on) unlock(); } return on; },
    get music() { return music; }, setMusic(v) { music = v; if (v && ctx) { compose(); playSong(); } setMusic(); }, mood(m) { if (m !== mood) { mood = m; setMusic(); } },
    // prova dei suoni: 1 diretta, 2 attraverso l'elemento <audio>, 3 un semplice file
    test(n) { start(); if (n === 3) { probe ||= new Audio(wav(.9, t => .7 * Math.sin(t * 2 * Math.PI * (t < .3 ? 660 : t < .6 ? 880 : 1100)) * Math.min(1, (.9 - t) * 6))); probe.currentTime = 0; probe.play().catch(() => {}); return; } setRoute(n === 2 ? 'elemento' : 'diretta'); [1, 1.335, 1.67].forEach((r, i) => setTimeout(() => hit('tre', 1.2, { rate: r * 1.5, vary: 0, to: 'ui' }), 60 + i * 300)); },
    setRoute, get route() { return route; },
    get state() { return !on ? 'no' : ctx && ctx.state !== 'running' ? 'bloccato' : 'sì'; }, get ctx() { return ctx; }, get out() { return guard; }, get levels() { const o = {}; for (const k in floor || {}) o[k] = +floor[k].g.gain.value.toFixed(3); return { ...o, motore: mine && +mine.out.gain.value.toFixed(2), giri: S && Math.round(S.rpm), sp: S && +S.spool.toFixed(2), voci: voices.map(v => +v.g.gain.value.toFixed(2)) }; }, get pending() { return jobs.size + (tunes.get(track)?.length || !music ? 0 : 1); },
    cast(kinds) { if (cast && kinds.join() === cast.join()) return; cast = kinds; if (ctx) build(); },
    // o: { cars, self, cam {x, z, rx, rz}, zone, vol, pitch, rev, dt }. cars: tutte le auto in gara, self: indice di quella seguita
    update(c, o) {
      if (!ctx || !bus || !floor) return; still = false; const dt = clamp(o.dt || 1 / 60, .001, .1), kind = cast[o.self]; if (mine?.kind !== kind) { mine?.stop(); mine = engine(kind); S = null; }
      if (c !== lastC || !S) { lastC = c; S = { rpm: IDLE, load: 0, gear: 1, shift: 0, spool: 0, vent: 0, pop: 0, crackle: 0 }; }
      const vol = o.vol ?? 1, pitch = o.pitch ?? 1, E = ENGINES[kind], G = gearbox(c), top = E.top, gas = c.throttle || 0; slide(bus.car.gain, vol, .06); slide(hall.gain, o.cave ? 1.15 : HALL[o.zone] ?? .15, o.cave ? .12 : .4);
      // giri: il motore ha un suo peso, sale e scende in un attimo ma non di scatto
      const x = o.rev !== undefined ? .14 + o.rev * .62 : G.rpm + (c.spin ? .1 : 0), want = IDLE + (Math.min(x, 1) - .14) / .86 * (top - IDLE); if (G.gear !== S.gear && typeof G.gear === 'number') { if (G.gear > S.gear && o.rev === undefined) { S.shift = .1; hit('cambio', .3 * vol); if (gas > .6 && Math.random() < .5) S.crackle = .12; } S.gear = G.gear; }
      S.shift = Math.max(0, S.shift - dt); S.rpm += (want - S.rpm) * Math.min(1, dt * (o.rev !== undefined ? 6 : want > S.rpm ? 16 : 11)); S.t = (S.t || 0) + dt; const cut = o.rev > .6 && S.rpm > want * .93 && S.t % .13 < .06; if (cut) { S.rpm -= top * 1.1 * dt; if (Math.random() < .12) S.crackle = .05; } /* in griglia a tutto gas il limitatore taglia e riattacca */ const load = S.shift > 0 || cut ? 0 : clamp(gas, 0, 1); const was = S.load; S.load += (load - S.load) * Math.min(1, dt * (load > S.load ? 18 : 12)); const u = (S.rpm - IDLE) / (top - IDLE);
      mine.set(S.rpm * pitch, S.load); slide(mine.out.gain, (o.rev !== undefined ? .62 : 1) * (.42 + .34 * S.load) * (.72 + .34 * u)); slide(mine.tone.frequency, 1500 + 6500 * (.25 + .75 * S.load) * (.4 + .6 * u), .05);
      // rilascio del gas: sfiato del turbo e scoppiettii allo scarico
      S.spool += (S.load * u - S.spool) * Math.min(1, dt * (S.load > .5 ? 2.2 : 3)); S.vent -= dt; S.pop -= dt; if (was > .55 && gas < .3 && S.shift <= 0 && u > .35) { if (S.vent <= 0) { hit('valvola', .32 * vol * Math.min(1, S.spool * 1.6)); S.vent = 1.4; } S.crackle = Math.max(S.crackle, .2 + .5 * u); }
      if (gas > .4 && S.shift <= 0) S.crackle = Math.min(S.crackle, .05); if (S.crackle > 0) { S.crackle -= dt; if (S.pop <= 0) { S.pop = .045 + Math.random() * .13; hit(pick(['scoppio0', 'scoppio1', 'scoppio2']), (.12 + .3 * Math.random()) * vol, { vary: .22 }); } }
      slide(floor.turbo.o.frequency, pitch * (2300 + 5200 * S.spool)); slide(floor.turbo.g.gain, .011 * S.spool ** 1.5); slide(floor.gear.o.frequency, pitch * (90 + c.speed * 33)); slide(floor.gear.g.gain, c.grounded ? .014 * Math.min(1, c.speed / 25) * (.35 + .65 * S.load) : .004);
      // ruote: rotolamento, scivolata e stridio, secondo il fondo
      const go = Math.min(1, c.speed / 38), q = c.grounded && c.speed > 4 ? clamp((Math.abs(c.slip) - .07) * 2.7 + (c.spin ? .3 : 0) + (o.hand ? .35 : 0), 0, 1) : 0, roll = c.grounded ? go ** .8 : 0, mix = { ghiaia: 0, frana: 0, neve: 0, fango: 0, asfalto: 0, stridio: 0 }; mix[ROLL[c.surf]] = roll * .5;
      if (c.surf === 'asfalto') mix.stridio = q * .62; else if (c.surf === 'neve') mix.neve += q * .55; else if (c.surf === 'fango') mix.fango += q * .6; else mix.frana = q * .8;
      for (const k in mix) if (floor[k]) { slide(floor[k].g.gain, mix[k], .06); slide(floor[k].s.playbackRate, pitch * (k === 'stridio' ? .8 + .32 * go + .12 * q : .72 + .5 * go), .1); }
      if (floor.vento) { slide(floor.vento.g.gain, .55 * go ** 2.4 * (c.grounded ? 1 : 1.35), .1); slide(floor.vento.s.playbackRate, .75 + .55 * go, .1); } if (floor.pioggia) slide(floor.pioggia.g.gain, (o.rain || 0) * (o.cave ? .08 : .42), .2); if (floor.soffio) { slide(floor.soffio.g.gain, c.boosting ? .55 : 0, c.boosting ? .05 : .14); slide(floor.soffio.s.playbackRate, .8 + .4 * u, .1); }
      // altre auto: lato, distanza ed effetto Doppler rispetto alla telecamera
      o.cars.forEach((r, i) => { const V = voices[i]; if (!V) return; if (i === o.self) { slide(V.g.gain, 0); return; } const dx = r.x - o.cam.x, dz = r.z - o.cam.z, d = Math.hypot(dx, dz) || 1; if (d > 95) { slide(V.g.gain, 0, .15); return; }
        const away = V.d === undefined || o.cut ? 0 : clamp((d - V.d) / dt, -80, 80); if (o.cut) V.v = 0; V.d = d; V.v = (V.v || 0) + (away - (V.v || 0)) * Math.min(1, dt * 7); const a = gearbox(r), w = IDLE + (Math.min(1, a.rpm) - .14) / .86 * (ENGINES[V.kind].top - IDLE); V.r = (V.r || w) + (w - (V.r || w)) * Math.min(1, dt * 10);
        if (V.p.pan) slide(V.p.pan, clamp((dx * o.cam.rx + dz * o.cam.rz) / d, -1, 1) * Math.min(1, d / 6) * .8); slide(V.g.gain, (o.near ?? 1) * .34 * (.55 + .45 * (r.throttle || 0)) / (1 + (d / 8) ** 1.7)); slide(V.f.frequency, 500 + 4800 / (1 + d / 14)); if (V.s) slide(V.s.playbackRate, clamp(V.r / V.rpm * 340 / (340 + V.v) * (o.slow ?? 1), .15, 3)); });
    },
    wall: (f, near = 1, pan = 0) => { const v = clamp(.2 + f / 13, 0, 1.15) * near; hit(f > 7 ? 'botta1' : f > 3 ? 'botta0' : 'tocco', v, { vary: .12, pan }); }, land: f => hit('atterra', clamp(.25 + f / 11, 0, 1.1), { vary: .1 }),
    bank: () => sign('carica', .8), pick: () => sign('prendi', .85), denied: () => sign('niente', .5), pad: () => hit('spinta', .75),
    use: (k, near = 1) => { if (SHOTS[k]) hit(k, (k === 'guscio' ? .55 : .8) * near, { vary: .02 }); }, slowed: () => sign('frenata', .7), block: (near = 1) => hit('para', .75 * near),
    thunder: (v = 1) => hit('tuono', 1.1 * v, { vary: .16 }), smash: (kind, near = 1, pan = 0) => { hit(kind === 'birillo' ? 'tocco' : 'botta0', (kind === 'balla' ? .5 : .8) * near, { rate: { birillo: 1.5, bidone: .8, cassetta: 1.2, balla: .55 }[kind], vary: .14, pan }); }, perfect: () => { sign('prendi', .7); hit('spinta', .9); },
    rumble: near => hit('frana1', .85 * near), rock: near => hit('masso', 1.2 * near), place: () => sign('arrivo', 1), lap: () => sign('giro', .85), count: go => sign(go ? 'via' : 'tre', .9),
  };
}
