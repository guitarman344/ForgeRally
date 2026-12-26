// Ciclo principale: menu, conto alla rovescia, gara, pausa, risultati. Le regole sono in race.js, la guida in physics.js.
import * as THREE from 'three';
import { CARS, STATS, RACE, TUNINGS, SURFACES, ITEMS, DIFFICULTY } from './data.js';
import { STAGES, LOOK } from './stages.js';
import { buildTrack } from './track.js';
import { buildNotes, createReader, words, label } from './notes.js';
import { gearbox, DT } from './physics.js';
import { createRace } from './race.js';
import { cornerLimit } from './bot.js';
import { buildWorld, createDust, createSkids } from './scene.js';
import { createViews } from './car-view.js';
import { createGhost, seats } from './car-model.js';
import { createGhostLap } from './ghost.js';
import { createProps, drawIcon } from './props.js';
import { makeTextures } from './textures.js';
import { SUN, setLook, setFlash, tickGfx, bakeSun, setDetail, createPost, createProbes, createAir, createRain } from './gfx.js';
import { createRecorder } from './replay.js';
import { createDirector, VIEWS } from './tv.js';
import { createTvUi } from './tv-ui.js';
import { createHud } from './hud.js';
import { createAudio } from './audio.js';
import { createInput } from './input.js';
import { createTouch } from './touch.js';
import { createLobby } from './lobby.js';

document.documentElement.classList.toggle('sito', location.hostname.endsWith('.netlify.app'));
const $ = id => document.getElementById(id), KEY = 'gran-traverso-1' /* nome vecchio: cambiarlo cancellerebbe i record */, TRACK_ID = 'prova-2';
const lerp = (a, b, t) => a + (b - a) * t, ease = (r, dt) => 1 - Math.exp(-r * dt), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
let saved = {}; try { saved = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { /* salvataggi non disponibili */ }
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch { /* idem */ } };
const SLIDERS = [['grip', 'Aderenza', .4, 1.6], ['steer', 'Sterzo', .6, 1.6], ['assist', 'Aiuto in derapata', 0, 1.5], ['mix', 'Differenza tra fondi', 0, 1.3], ['speed', 'Velocità', .7, 1.4], ['bounce', 'Rimbalzo sui muri', 0, .9]];
const GFX = { auto: [2.1, 1.05], alta: [4.2, 2.2], leggera: [.8, .42] }; // milioni di pixel da disegnare: computer, telefono
const tune = { ...TUNINGS.moderna };
for (const [k, , lo, hi] of SLIDERS) if (Number.isFinite(saved.tune?.[k])) tune[k] = clamp(saved.tune[k], lo, hi);
if (saved.track !== TRACK_ID) { saved.track = TRACK_ID; saved.best = {}; } // pista cambiata: i vecchi record non valgono più
delete saved.lines; if (!GFX[saved.gfx]) saved.gfx = 'auto'; if (!CARS[saved.car]) saved.car = 'mulo'; if (!DIFFICULTY[saved.level]) saved.level = 'facile';
const CUP = ['costa', 'stagioni', 'mesa', 'tuono', 'orso'], MEDAL = ['oro', 'argento', 'bronzo'], CAMS = { vicina: 'vicina', lontana: 'lontana', cofano: 'dal cofano', paraurti: 'dal paraurti' }, READ = { voce: 'voce e note', scritte: 'solo note', no: 'no' };
if (!Object.hasOwn(STAGES, saved.stage)) saved.stage = 'costa'; if (!CAMS[saved.cam]) saved.cam = 'vicina'; if (!READ[saved.notes]) saved.notes = 'voce'; if (!(saved.cup?.i < CUP.length)) delete saved.cup;

async function boot() {
  const small = matchMedia('(pointer: coarse)').matches || Math.min(screen.width, screen.height) < 600; // telefono: texture e piante alleggerite
  const renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: false, powerPreference: 'high-performance' }); renderer.toneMapping = THREE.NoToneMapping;
  $('view').addEventListener('webglcontextrestored', () => location.reload()); // memoria video persa (telefono in secondo piano): si riparte puliti
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.info.autoReset = true;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(62, 1, .3, 1000), T = await makeTextures(renderer, small), post = createPost(renderer, { samples: small ? 2 : 4, small }); setDetail(T.detail);
  const pm = new THREE.PMREMGenerator(renderer), hemi = new THREE.HemisphereLight(), sun = new THREE.DirectionalLight(), sunDir = new THREE.Vector3(), beam = new THREE.SpotLight(0xfff0d2, 54, 130, .60, 1, .55); beam.visible = false; // beam: fari dell'auto seguita, solo di notte
  sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 24, bottom: -24, near: 10, far: 200 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .03; sun.shadow.radius = 2.2; scene.add(cam, hemi, sun, sun.target, beam, beam.target);
  const shine = { env: null, small, probes: null, track: null, world: null, night: false, eye: cam.position }, dust = createDust(scene, T.puff, small ? 500 : 900), skids = createSkids(scene), views = createViews(scene, dust, skids, calm, shine), air = createAir(scene, small ? 240 : 620), rain = createRain(scene, small ? 520 : 1500), audio = createAudio(), hud = createHud($('hud'));

  // --- circuito: cambiandolo si smonta il mondo vecchio e si costruisce il nuovo, con la sua luce e il suo tempo
  let stage = '', def = null, light = LOOK, track = null, world = null, props = null, sky = null, envRT = null, reader = null, rec = null, director = null, storm = { wait: 4, t: 9, boom: 0 };
  function setStage(id) {
    world?.dispose(); props?.dispose(); shine.probes?.dispose(); envRT?.dispose(); sky?.free(); views.hide(); dust.clear(); skids.clear(); if (STAGES[id].look?.night) { dust.dim.setRGB(.26, .33, .46); skids.dim.setRGB(.13, .17, .26); } else { dust.dim.set(0xffffff); skids.dim.setScalar(STAGES[id].look?.rain ? .4 : 1); } rain.on = false; beam.visible = false;
    stage = id; def = STAGES[id]; const L = light = { ...LOOK, ...def.look }; track = shine.track = buildTrack(def); setLook(L, def.wet); T.free([...new Set(track.samples.map(p => p.zone))]); sky = T.sky(SUN, L); envRT = pm.fromEquirectangular(sky); shine.env = envRT.texture; shine.night = L.night;
    hemi.color.set(L.hemi[0]); hemi.groundColor.set(L.hemi[1]); hemi.intensity = L.hemi[2]; sun.color.set(L.sunColor); sun.intensity = L.sunPower; sunDir.copy(SUN).multiplyScalar(90);
    const ground = new THREE.Group(), things = new THREE.Group(); scene.add(ground); world = shine.world = buildWorld(ground, track, T, { small, env: shine.env, sky, night: L.night });
    world.showAll(); bakeSun(renderer, scene, world.box, small ? 2560 : 4096); shine.probes = createProbes(renderer, scene, track, world, small ? 14 : 26, small ? 64 : 128);
    scene.add(things); props = createProps(things, track, T, dust); views.relight(); beam.visible = L.night; reader = createReader(buildNotes(track), track.length); hud.setTrack(track); rec = createRecorder(track); director = createDirector(track, world, calm); audio.setSong(def.song); storm = { wait: 3, t: 9, boom: 0 };
  }
  // cambio con schermata di attesa. Le richieste si mettono in fila: l'ultima vince
  let last = 0, loading = false, queue = Promise.resolve(); const pause2 = ms => new Promise(r => setTimeout(r, ms));
  const change = id => queue = queue.then(async () => { if (id === stage) return; loading = true; audio.quiet(); $('loadName').textContent = STAGES[id].name; $('loadPlace').textContent = STAGES[id].place; show('loading', true); await pause2(60); try { setStage(id); } finally { loading = false; } last = performance.now(); setTimeout(() => { if (!loading) show('loading', false); }, 220); });
  // lens: quanto è sfocato lo sfondo, focus: distanza a fuoco
  let stats = {}; const paint = (dt = 0, lens = 0, focus = 10) => {
    if (window.__skip) return; const on = state === 'replay', fast = calm || !race || state === 'title' ? 0 : on ? (['cofano', 'ruota', 'scia'].includes(director.shot?.type) ? clamp((car.speed - 22) / 34, 0, .8) : 0) : clamp((car.speed - 22) / 30, 0, 1) * (car.boosting ? 1.35 : .8);
    world.update(cam.position); if (race) air.update(cam.position, track.samples[car.idx].zone, dt); rain.on = light.rain > 0 && !!race && (saved.gfx !== 'leggera' || !small); rain.update(cam.position, dt); stats = post.render(scene, cam, { speed: fast, light: saved.gfx === 'leggera' || sharp < .42, lens: state === 'title' ? .3 : lens, focus: state === 'title' ? cam.position.distanceTo(look) : focus });
  };
  function weather(dt) { // fari, lampi e tuoni
    const P = mine.pose, x = Math.sin(P.h), z = Math.cos(P.h); if (light.night) { beam.position.set(P.x + x * 1.7, P.y + 1.05, P.z + z * 1.7); beam.target.position.set(P.x + x * 24, P.y - .1 - Math.sin(mine.pitch) * 24, P.z + z * 24); beam.target.updateMatrixWorld(); }
    if (!light.storm || !dt) return; storm.t += dt; if ((storm.wait -= dt) < 0) { storm.wait = 8 + Math.random() * 11; storm.t = 0; storm.boom = .5 + Math.random() * 2; storm.near = 1.2 - storm.boom * .28; } if (storm.boom > 0 && (storm.boom -= dt) <= 0 && state !== 'title') audio.thunder(storm.near);
    const t = storm.t, f = calm || t > 1.2 ? 0 : (Math.exp(-t * 10) + (t > .17 ? .8 * Math.exp(-(t - .17) * 7) : 0)) * storm.near; setFlash(f); hemi.intensity = light.hemi[2] * (1 + f * 1.5);
  }

  // freccia 3D che annuncia le curve: gialla se media, rossa se stretta
  const arrow = new THREE.Group(); { const p = new THREE.Shape(), a0 = Math.PI * .98, a1 = Math.PI * .3; p.absarc(0, 0, 1.16, a0, a1, true); p.lineTo(Math.cos(a1) * 1.5, Math.sin(a1) * 1.5); p.lineTo(Math.cos(a1 - .62) * 1.02, Math.sin(a1 - .62) * 1.02); p.lineTo(Math.cos(a1) * .42, Math.sin(a1) * .42); p.lineTo(Math.cos(a1) * .74, Math.sin(a1) * .74); p.absarc(0, 0, .74, a1, a0, false); p.closePath();
    const g = new THREE.ExtrudeGeometry(p, { depth: .22, bevelEnabled: true, bevelSize: .03, bevelThickness: .03, bevelSegments: 1, curveSegments: 14 }).translate(0, -.55, -.11), o = { depthTest: true, fog: false, transparent: true }; arrow.add(new THREE.Mesh(g, [new THREE.MeshStandardMaterial({ color: 0xffc21f, emissive: 0x553300, ...o }), new THREE.MeshStandardMaterial({ color: 0xb06a10, ...o })])); arrow.children[0].renderOrder = 9; arrow.visible = false; cam.add(arrow); }
  let state = 'title', race = null, cars = [], car = null, mine = null, free = false, count = 0, msg = '', msgT = 0, arrowT = 0, wrong = 0, shake = 0, endT = 0, camH = 0, camReady = false, online = null; // online: { net, at } durante una gara con gli amici
  let cup = null /* campionato in corso: { i, pts, level } */, behind = false, gasAt = 9, gasWas = false, airT = 0, posWas = 0, lastSay = {};
  const lap = createGhostLap(), ghosts = {}; let ghost = null;
  const comment = (id, wait = 18, rank = 0) => { if (saved.notes !== 'voce' || state === 'title' || race.time - (lastSay[id] ?? -99) < wait) return; if (audio.talk([id], rank)) lastSay[id] = race.time; }
  const camPos = new THREE.Vector3(), look = new THREE.Vector3(), me = () => race.me;
  const show = (id, on) => { $(id).hidden = !on; }, fmt = hud.fmt, say = (t, sec = 1.2) => { msg = t; msgT = sec; };
  const isPreset = () => Object.keys(TUNINGS).find(p => SLIDERS.every(([k]) => Math.abs(TUNINGS[p][k] - tune[k]) < .005)) || 'libera';
  const rules = () => online ? TUNINGS.moderna : tune; // con gli amici la guida è uguale per tutti
  const setKey = () => (online ? 'moderna' : isPreset()) + (saved.car === 'mulo' ? '' : '-' + saved.car), bestKey = () => (stage === 'stagioni' ? '' : stage + ':') + setKey();
  const medal = t => { const k = def.times.findIndex(m => t <= m); return k < 0 ? null : MEDAL[k]; }, medalOf = id => { const L = Object.entries(saved.best).filter(([k]) => (k.includes(':') ? k.split(':')[0] : 'stagioni') === id && !k.includes('libera')).map(e => e[1]); if (!L.length) return { t: 0, m: '' }; const t = Math.min(...L), k = STAGES[id].times.findIndex(x => t <= x); return { t, m: k < 0 ? '' : MEDAL[k] }; };

  function load(options) { race = createRace(track, { car: saved.car, difficulty: saved.level, ...options }); cars = views.build(race); car = race.me.c; mine = cars.at(-1); props.bind(race); camReady = false; shake = 0; behind = false; airT = 0; posWas = race.me.pos; lastSay = {}; reader.seek(track.samples[car.idx].s); lap.load(stage, setKey(), saved.best[bestKey()] || 0); if (ghost) ghost.group.visible = false; ghost = race.free && lap.has ? ghosts[saved.car] ||= (g => { scene.add(g.group); return g; })(createGhost(saved.car)) : null; audio.cast(race.racers.map(r => r.car)); }
  const setOnline = to => { online = to; document.documentElement.classList.toggle('online', !!to); $('again').textContent = to ? 'Stanza' : cup ? 'Avanti' : 'Ancora'; show('restart', !cup && !to); $('pause').firstElementChild.textContent = to ? 'La gara continua' : 'Pausa'; };
  function attract() { cup = null; setOnline(null); load({ laps: 999, difficulty: 'normale' }); race.auto = race.started = true; state = 'title'; audio.quiet(); audio.mood('menu'); msgT = 0; for (const id of ['pause', 'results', 'tuneBtn', 'tune', 'touch', 'pauseBtn']) show(id, false); show('title', true); syncStages(); }
  // m: messaggio di via del server, solo nelle gare con gli amici
  function start(isFree = free, m = null) { if (m) cup = null; const id = m ? (Object.hasOwn(STAGES, m.stage) ? m.stage : 'stagioni') : cup ? CUP[cup.i] : saved.stage; if (id !== stage || loading) change(id).then(() => begin(isFree, m)); else begin(isFree, m); }
  function begin(isFree, m) {
    if (R) { R = null; cam.near = .3; tv.show(false); } if (!m) lobby.close(); setOnline(m && { net: lobby.net, at: m.at });
    free = isFree; if (cup) saved.level = cup.level; load(m ? { grid: lobby.net.grid(m), difficulty: m.level, laps: m.laps } : { free }); race.remote = !!m; pendingUse = false; gasAt = 9; gasWas = false; rec.start(race); count = 3.2; if (light.rain) comment('rain', 0); else if (light.night) comment('night', 0); state = 'count'; endT = 0; msgT = 0; for (const id of ['title', 'pause', 'results', 'help', 'tune']) show(id, false); document.documentElement.classList.remove('paused'); for (const id of ['tuneBtn', 'touch', 'pauseBtn']) show(id, true); resize(); audio.start(); audio.mood('gara'); input.clear(); document.activeElement?.blur?.();
  }
  const muted = () => { const on = audio.toggle(); setTimeout(syncSound, 250); return on; }, syncSound = () => { $('sound').textContent = 'Audio: ' + audio.state; };
  const again = () => { if (cup) return nextRound(); if (!online) return start(); attract(); lobby.back(); }, quit = () => { lobby.close(); if (stage === saved.stage) attract(); else change(saved.stage).then(attract); };
  const paused = () => online ? !$('pause').hidden : state === 'pause';
  const pause = on => {
    if (online) { if (on === paused() || (on && state !== 'drive' && state !== 'count')) return; show('pause', on); show('touch', !on); if (!on) show('tune', false); document.documentElement.classList.toggle('paused', on); input.clear(); if (on) { syncSound(); $('resume').focus(); } else document.activeElement?.blur?.(); return; } // con gli amici la gara non si ferma: si apre solo il menu
    if (on ? state !== 'drive' && state !== 'count' : state !== 'pause') return; if (on) { pause.from = state; state = 'pause'; } else { state = pause.from; audio.start(); input.clear(); } audio.mood(on ? 'pausa' : 'gara'); show('pause', on); show('touch', !on); document.documentElement.classList.toggle('paused', on); if (!on) show('tune', false); if (on) { show('replay2', rec.ready); syncSound(); audio.quiet(); $('resume').focus(); } else document.activeElement?.blur?.();
  };
  const toggleTune = () => { if (state === 'title') return; const h = $('tune').hidden = !$('tune').hidden; $('tuneBtn').setAttribute('aria-expanded', String(!h)); };
  const act = a => {
    if (state === 'replay') { if (a === 'pause' || a === 'padstart') closeReplay(); else if (a === 'mute') muted(); return; }
    const menu = state === 'title' && $('help').hidden && !lobby.shown, over = !$('results').hidden;
    if (loading) return; if (a === 'view') { if (state === 'title') return; const K = Object.keys(CAMS); saved.cam = K[(K.indexOf(saved.cam) + 1) % K.length]; store(); syncOpts(); camReady = false; if (state !== 'pause') say('Vista ' + CAMS[saved.cam], .8); else draw(0, 1); return; } if (a === 'notes') { const K = Object.keys(READ); saved.notes = K[(K.indexOf(saved.notes) + 1) % K.length]; store(); audio.setVoice(saved.notes === 'voce'); syncOpts(); if (state === 'drive') say('Navigatore: ' + READ[saved.notes], .9); return; }
    if (a === 'blur') { if (!online) pause(true); } else if (a === 'mute') { const on = muted(); say(on ? 'Audio attivo' : 'Audio spento', .8); }
    else if (a === 'pause') { if (!$('help').hidden) show('help', false); else if (lobby.shown) lobby.close(); else if (over) quit(); else pause(!paused()); }
    else if (a === 'tune') toggleTune(); else if (a === 'enter' || a === 'padstart') { if (menu) start(false); else if (over) again(); else if (a === 'padstart') pause(false); }
    else if (a === 'reset') { if (over) again(); else if (state === 'drive') { race.reset(); mine.old = null; camReady = false; reader.seek(track.samples[car.idx].s); } }
    else if (a === 'item' && state === 'drive') { if (car.item) { pendingUse = true; } else if (!free) audio.denied(); }
  };
  // da dove si ascolta: la telecamera. heard: quanto si sente un punto, side: da che lato
  const ears = () => { const e = cam.matrixWorld.elements; return { cars: race.racers.map(r => r.c), cam: { x: cam.position.x, z: cam.position.z, rx: e[0], rz: e[2] }, zone: track.samples[car.idx].zone, cave: !!track.samples[car.idx].cave, rain: light.rain }; };
  const heard = o => clamp(1.25 - Math.hypot(o.x - cam.position.x, o.z - cam.position.z) / 45, 0, 1), side = o => { const e = cam.matrixWorld.elements, x = o.x - cam.position.x, z = o.z - cam.position.z; return (x * e[0] + z * e[2]) / (Math.hypot(x, z) + 4) * .8; };
  const touch = createTouch(act), input = createInput(act, touch);
  let pendingUse = false;
  $('go').onclick = () => start(false); $('cup').onclick = () => { cup = saved.cup ||= { i: 0, pts: {}, level: saved.level }; store(); start(false); }; $('viewBtn').onclick = e => { act('view'); e.currentTarget.blur(); }; for (const [id, a] of [['camOpt', 'view'], ['notesOpt', 'notes']]) $(id).onclick = () => act(a);
  const syncOpts = () => { $('camOpt').textContent = 'Vista: ' + CAMS[saved.cam]; $('notesOpt').textContent = 'Navigatore: ' + READ[saved.notes]; }; audio.setVoice(saved.notes === 'voce'); syncOpts(); $('free').onclick = () => start(true); for (const id of ['restart', 'again']) $(id).onclick = again; for (const id of ['menuBtn', 'menuBtn2']) $(id).onclick = quit; $('resume').onclick = () => pause(false); $('pauseBtn').onclick = () => pause(true); $('sound').onclick = muted;
  const syncMusic = () => { for (const id of ['music1', 'music2']) $(id).textContent = 'Musica: ' + (saved.music === false ? 'no' : 'sì'); }; for (const id of ['music1', 'music2']) $(id).onclick = () => { saved.music = saved.music === false; store(); audio.setMusic(saved.music); syncMusic(); }; audio.setMusic(saved.music !== false); syncMusic();
  audio.setRoute(saved.route || 'diretta'); $('mute').onclick = () => { $('earMsg').textContent = ''; show('ears', true); }; $('earsClose').onclick = () => show('ears', false);
  document.querySelectorAll('#ears [data-t]').forEach(b => b.onclick = () => audio.test(+b.dataset.t));
  document.querySelectorAll('#ears [data-ok]').forEach(b => b.onclick = () => { const n = b.dataset.ok; saved.route = n === '1' ? 'diretta' : 'elemento'; store(); audio.setRoute(saved.route); $('earMsg').textContent = n === '3' ? 'Fatto: provo a far uscire i suoni del gioco come quel file. Se la gara resta muta, dimmi "sento solo il 3".' : 'Fatto: il gioco userà il suono ' + n + '.'; }); $('back').onclick = () => { pause(false); act('reset'); }; $('tuneBtn').onclick = e => { toggleTune(); e.currentTarget.blur(); };
  $('helpBtn').onclick = () => { show('help', true); $('helpClose').focus(); }; $('helpClose').onclick = () => { show('help', false); $('helpBtn').focus(); };

  // menu: veicoli, difficoltà, spiegazione dei potenziamenti
  $('cars').innerHTML = Object.entries(CARS).map(([k, c]) => `<button data-c="${k}"><b>${c.name}</b><span>${c.drive}</span><em>${c.note}</em>${STATS.map((s, i) => `<i class="stat"><u>${s}</u><s style="--v:${c.stats[i] / 5}" role="img" aria-label="${c.stats[i]} su 5"></s></i>`).join('')}</button>`).join('');
  $('levels').innerHTML = Object.entries(DIFFICULTY).map(([k, d]) => `<button data-d="${k}">${d.name}</button>`).join('');
  const syncMenu = () => { document.querySelectorAll('#cars button, #levels button').forEach(b => { const on = b.dataset.c === saved.car || b.dataset.d === saved.level; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); }); };
  const pickCar = k => { saved.car = k; store(); syncMenu(); race.me.car = k; car.spec = CARS[k]; mine.remodel(); };
  document.querySelectorAll('#cars button').forEach(b => b.onclick = () => pickCar(b.dataset.c));
  // circuiti: mappa, nome e medaglia del miglior giro
  const FLOOR = { asfalto: '#d8d6cf', sterrato: '#e8a05a', fango: '#a9774b', neve: '#ffffff' };
  $('stages').innerHTML = Object.entries(STAGES).map(([k, d]) => `<button data-s="${k}"><canvas width="132" height="92"></canvas><b>${d.name}</b><span>${d.place}</span><i></i></button>`).join('');
  document.querySelectorAll('#stages button').forEach(b => { const S = buildTrack(STAGES[b.dataset.s]).samples, g = b.firstElementChild.getContext('2d'), xs = S.map(p => -p.x), zs = S.map(p => -p.z), x0 = Math.min(...xs), z0 = Math.min(...zs), w = Math.max(...xs) - x0, h = Math.max(...zs) - z0, k = Math.min(116 / w, 76 / h), at = p => [(-p.x - x0) * k + (132 - w * k) / 2, (-p.z - z0) * k + (92 - h * k) / 2]; g.lineCap = 'round'; for (const pass of [0, 1]) S.forEach((p, i) => { if (i % 3) return; g.strokeStyle = pass ? FLOOR[p.surf] : '#120d0a'; g.lineWidth = pass ? 4 : 8; g.beginPath(); g.moveTo(...at(p)); g.lineTo(...at(S[(i + 3) % S.length])); g.stroke(); }); g.fillStyle = '#f0641a'; g.beginPath(); g.arc(...at(S[0]), 5, 0, 7); g.fill(); b.onclick = () => pickStage(b.dataset.s); });
  const pickStage = id => { if (loading) return; saved.stage = id; store(); syncStages(); change(id).then(() => { if (state === 'title') attract(); }); };
  function syncStages() { document.querySelectorAll('#stages button').forEach(b => { const id = b.dataset.s, on = id === saved.stage, { t, m } = medalOf(id), i = b.lastElementChild; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); i.className = m; i.textContent = t ? fmt(t) : ''; i.title = m ? 'Medaglia di ' + m : 'Oro sotto ' + fmt(STAGES[id].times[0]); }); $('cup').textContent = saved.cup ? 'Campionato: gara ' + (saved.cup.i + 1) + ' di ' + CUP.length : 'Campionato'; }
  // gare con gli amici: la stanza sta sopra il menu, il via arriva dal server
  const lobby = createLobby($, saved, store, { via: m => start(false, m), car: pickCar, lost: () => { if (online) attract(); lobby.open(); }, stage: id => { if (Object.hasOwn(STAGES, id) && id !== stage && state === 'title') change(id).then(() => { if (state === 'title') attract(); }); } });
  $('multi').onclick = () => lobby.open(); $('lobbyClose').onclick = () => { lobby.close(); $('multi').focus(); };
  document.querySelectorAll('#levels button').forEach(b => b.onclick = () => { saved.level = b.dataset.d; store(); syncMenu(); }); syncMenu();
  for (const [k, d] of Object.entries(ITEMS)) { const li = document.createElement('li'), c = document.createElement('canvas'), p = document.createElement('p'), b = document.createElement('b'); c.width = c.height = 96; drawIcon(c.getContext('2d'), k, 48, 48, 88); b.textContent = d.name; p.append(b, d.text); li.append(c, p); $('items').append(li); }

  // --- replay: la registrazione prende il posto della gara, poi tutto torna com'era
  let R = null, opening = false;
  const tv = createTvUi($, { play: () => { if (R.t >= R.end() - .05) { if (R.segs) R.seg(0); else R.go(0); R.play = true; } else R.play = !R.play; }, jump: d => R.go(R.t + d), seek: t => R.go(t), slow: () => { R.speed = R.speed === 1 ? .5 : R.speed === .5 ? .25 : 1; }, view: d => { const k = Object.keys(VIEWS); R.view = k[(k.indexOf(R.view) + d) % k.length]; director.cut(); },
    who: () => { const L = race.order; R.who = L[(L.indexOf(R.who) + 1) % L.length]; car = R.who.c; mine = cars[race.racers.indexOf(R.who)]; director.cut(); }, best: () => { if (R.segs) { R.segs = null; R.what = ''; } else { R.segs = rec.best(); tv.wipe(() => R && R.segs && R.seg(0)); } }, exit: () => closeReplay() }, calm);
  function openReplay() {
    if (!rec.ready || opening || !['pause', 'finish'].includes(state)) return; const from = state; opening = true; audio.start(); audio.quiet(); tv.wipe(() => {
      opening = false; if (state !== from) return; audio.mood('replay'); // nel frattempo si è ripartiti
      R = { from, race, cars, car, mine, t: 0, play: true, speed: 1, slow: 1, view: 'regia', segs: null, k: 0, what: '', dist: 0, length: rec.length, end: () => R.segs ? R.segs.at(-1).b : R.length,
        go(t) { R.segs = null; R.what = ''; R.t = clamp(t, 0, R.length); director.cut(); }, seg(k) { R.k = k; R.t = R.segs[k].a; R.what = R.segs[k].what; director.cut(); } };
      race = rec.ghost(); race.seek(0); cars = views.build(race); R.who = race.me; car = R.who.c; mine = cars[race.racers.indexOf(R.who)]; props.bind(race); state = 'replay'; arrow.visible = false; msgT = 0; director.cut(); for (const id of ['results', 'pause', 'tune', 'tuneBtn', 'touch', 'pauseBtn']) show(id, false); document.documentElement.classList.remove('paused'); hud.draw(null); tv.show(true);
    });
  }
  function closeReplay() {
    if (!R || R.closing) return; R.closing = true; audio.quiet(); tv.wipe(() => {
      if (!R) return; const b = R; R = null; race = b.race; car = b.car; cars = views.build(race); mine = cars.at(-1); props.bind(race); state = b.from; cam.near = .3; camReady = false; accT = 0; tv.show(false); input.clear();
      if (state === 'pause') { show('pause', true); show('tuneBtn', true); document.documentElement.classList.add('paused'); draw(0, 1); audio.quiet(); audio.mood('pausa'); $('replay2').focus(); } else { audio.mood('menu'); show('results', true); $('replay1').focus(); }
    });
  }
  function replayFrame(dt) {
    const was = R.t; let step = 0; if (R.play && !R.closing) {
      const type = director.shot?.type, jump = R.speed === 1 && R.view === 'regia' && ['pista', 'gru'].includes(type) && race.airAt(R.t + .16, R.who) && race.airAt(R.t + .02, R.who), end = R.segs && R.segs[R.k].what === 'Arrivo' && R.t > R.segs[R.k].b - 3.6;
      R.slow = lerp(R.slow, !calm && (jump || end) ? .32 : 1, ease(jump || end ? 9 : 4, dt)); step = dt * R.speed * R.slow; R.t += step;
      if (R.segs && R.t >= R.segs[R.k].b) { if (R.k + 1 < R.segs.length) { if (!R.wiping) { R.wiping = true; tv.wipe(() => { if (R) { R.wiping = false; if (R.segs) R.seg(R.k + 1); } }); } } else R.play = false; } if (R.t >= R.length) { R.t = R.length; R.play = false; }
    }
    race.seek(R.t); const near = v => Math.hypot(v.r.c.x - cam.position.x, v.r.c.z - cam.position.z) < 95;
    accT += step; while (accT >= DT) { cars.forEach(v => v.fx(near(v))); accT -= DT; }
    if (step && R.t - was < .5) for (const e of race.log(was, R.t)) { const o = race.racers[e.i], d = o ? Math.hypot(o.c.x - car.x, o.c.z - car.z) : 99; if (e.type === 'use') { if (e.kind === 'onda') props.wave(o.c.x, o.c.y, o.c.z); audio.use(e.kind, heard(o.c)); } if (e.type === 'rock' && race.rocks[e.k]) props.rock({ ...race.rocks[e.k], phase: e.phase }); if (e.type === 'bump') { for (let k = 0; k < 8; k++) dust.emit(e.x, e.y, e.z, (Math.random() - .5) * 8, Math.random() * 4, (Math.random() - .5) * 8, .12, .4, 0xffd27a, { alpha: .95, grow: 0, heavy: true }); audio.wall(e.force, heard(e), side(e)); } }
    dust.update(step); cars.forEach(v => { v.eye = false; v.draw(step, 1); }); props.draw(step); if (ghost) ghost.group.visible = false; weather(step); const P = mine.pose, f = director.update(cam, race, R.who, dt, R.t, R.view, cam.aspect < 1.2 ? Math.min(2.1, 1.2 / cam.aspect) : 1);
    sun.target.position.set(P.x, P.y, P.z); sun.position.copy(sun.target.position).add(sunDir);
    const inside = ['cofano', 'ruota', 'scia'].includes(director.shot.type), rate = dt && !f.cut ? clamp((f.dist - R.dist) / dt, -70, 70) : 0; R.dist = f.dist; R.rate = lerp(R.rate || 0, rate, ease(8, dt)); const slow = .55 + .45 * Math.min(1, R.speed * R.slow);
    if (R.play && !R.closing) audio.update(car, { ...ears(), self: race.racers.indexOf(R.who), vol: inside ? 1 : 1.25 / (1 + f.dist / 17), pitch: (inside ? 1 : 330 / (330 + R.rate)) * slow, slow, cut: f.cut, dt }); else audio.quiet();
    tv.update(dt, { ...R, order: race.order, laps: race.laps, free: race.free }); paint(step, f.lens, f.focus);
  }
  $('replay1').onclick = $('replay2').onclick = openReplay;

  function drawHud() {
    if (state === 'title') { hud.draw(null); return; } const r = me(), g = gearbox(car), at = race.order.indexOf(r), gap = o => o && Math.abs(o.prog - r.prog) / Math.max(car.speed, 9);
    hud.draw({ free, lap: clamp(r.lap, 1, free ? 999 : race.laps), laps: race.laps, lapT: r.lap ? r.lapT : 0, total: r.done || race.time, best: saved.best[bestKey()], delta: r.lap && !r.dirty ? lap.delta(car.q.s, r.lapT) : null, goal: free ? def.times : null, notes: saved.notes === 'no' || r.done || state === 'count' ? [] : reader.next(car.q.s, 3).filter(o => o.d < 260).map(o => ({ d: o.d, n: o.n, text: label(o.n) })), draft: car.draft, last: r.last, pos: r.pos, count: race.racers.length,
      ahead: race.order[at - 1] && { name: race.order[at - 1].name, gap: gap(race.order[at - 1]) }, behind: race.order[at + 1] && { name: race.order[at + 1].name, gap: gap(race.order[at + 1]) }, dots: race.racers.map(o => ({ x: o.c.x, z: o.c.z, color: o.paint[0], me: o === r })), item: car.item, shield: car.shieldT / ITEMS.guscio.time, slowed: car.slowT > 0,
      rpm: state === 'count' || (state === 'pause' && pause.from === 'count') ? .14 + car.throttle * .5 : g.rpm, gear: race.started ? g.gear : '-', kmh: car.speed * 3.6, boost: car.boost, pending: car.pending, surf: car.grounded ? SURFACES[car.surf].name : 'In volo', msg: msgT > 0 ? msg : '', right: touch.on ? 58 : 44, touch: touch.on, lift });
    touch.item(car.item);
  }
  function showResults() {
    const r = me(), t = $('rows'); t.textContent = ''; const pts = cup?.last; $('results').classList.remove('finale'); $('results').classList.toggle('punti', !!pts); show('menuBtn2', true); $('colCar').textContent = pts ? 'Punti' : 'Auto'; $('place').textContent = r.pos === 1 ? 'Vittoria!' : r.pos + '° posto';
    for (const o of race.order) { const tr = document.createElement('tr'); if (o === r) tr.className = 'me'; for (const v of [o.pos, o.name, pts ? `+${pts[o.name]} = ${cup.pts[o.name]}` : CARS[o.car].name, o.done ? fmt(o.done) : 'in gara', o.best ? fmt(o.best) : '–']) { const td = document.createElement('td'); td.textContent = v; tr.append(td); } t.append(tr); }
    $('recap').textContent = r.record ? 'Nuovo record sul giro: ' + fmt(saved.best[bestKey()]) : saved.best[bestKey()] ? 'Record sul giro: ' + fmt(saved.best[bestKey()]) : ''; const m = saved.best[bestKey()] && medal(saved.best[bestKey()]); $('recap').textContent += m ? ` · medaglia di ${m}` : r.best ? ` · bronzo sotto ${fmt(def.times[2])}` : ''; if (cup) $('recap').textContent = `Campionato, gara ${Math.min(cup.i, CUP.length)} di ${CUP.length}. ` + $('recap').textContent;
  }
  // campionato: i punti si assegnano all'arrivo e restano salvati, così si può riprendere un altro giorno
  const table = () => Object.entries(cup.pts).sort((a, b) => b[1] - a[1] || (a[0] === 'Tu' ? -1 : 1));
  function award() { cup.last = Object.fromEntries(race.order.map((r, i) => [r.name, RACE.points[i]])); for (const n in cup.last) cup.pts[n] = (cup.pts[n] || 0) + cup.last[n]; cup.i++; cup.final = cup.i >= CUP.length; if (cup.final) delete saved.cup; else saved.cup = { i: cup.i, pts: cup.pts, level: cup.level }; store(); $('again').textContent = cup.final ? 'Classifica finale' : 'Prossima gara'; }
  function nextRound() {
    if (!cup.final) { if ($('results').hidden) return; delete cup.last; return start(false); } if (cup.shown) return quit(); cup.shown = true; const L = table(), k = L.findIndex(e => e[0] === 'Tu') + 1, t = $('rows'); $('place').textContent = k === 1 ? 'Campione!' : k + '° in campionato'; $('colCar').textContent = 'Punti'; t.textContent = '';
    L.forEach(([n, p], i) => { const tr = document.createElement('tr'); if (n === 'Tu') tr.className = 'me'; for (const v of [i + 1, n, p, '', '']) { const td = document.createElement('td'); td.textContent = v; tr.append(td); } t.append(tr); }); $('recap').textContent = k === 1 ? 'Cinque circuiti, un solo nome in cima.' : k < 4 ? 'Sul podio dopo cinque gare.' : 'Ci si riprova: il titolo resta in palio.'; $('again').textContent = 'Menu'; show('replay1', false); show('menuBtn2', false); $('results').classList.add('finale'); state = 'ended'; audio.talk([k === 1 ? 'cup' : k < 4 ? 'podium' : 'lose'], 2); if (k === 1) audio.place();
  }
  let accT = 0, sharp = 1; // nitidezza regolata da sola in base alla fluidità
  let lift = 0; // in verticale il tachimetro sta sopra lo sterzo
  const resize = () => {
    const px = Math.min(devicePixelRatio, 2), k = Math.min(1, Math.sqrt(GFX[saved.gfx][small ? 1 : 0] * 1e6 / (innerWidth * innerHeight * px * px))) * px * sharp, w = Math.max(2, Math.round(innerWidth * k)), h = Math.max(2, Math.round(innerHeight * k));
    renderer.setPixelRatio(1); renderer.setSize(w, h, false); post.resize(w, h); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); dust.setScale(h * .8); air.scale(h * .9); const box = $('hud').getBoundingClientRect(); hud.resize(box.width, box.height, Math.min(devicePixelRatio, 2)); const top = touch.top(); lift = innerHeight > innerWidth && top ? box.bottom - top : 0; if (state === 'pause') { paint(); drawHud(); }
  };

  // pannello regolazioni
  $('sliders').innerHTML = SLIDERS.map(([k, n, a, b]) => `<label for="s-${k}">${n}<output id="o-${k}"></output><input type="range" id="s-${k}" min="${a}" max="${b}" step="0.01"></label>`).join('');
  const syncTune = () => { for (const [k] of SLIDERS) { $('s-' + k).value = tune[k]; $('o-' + k).textContent = Math.round(tune[k] * 100) + '%'; } const p = isPreset(); document.querySelectorAll('#presets button').forEach(b => { b.classList.toggle('on', b.dataset.p === p); b.setAttribute('aria-pressed', String(b.dataset.p === p)); }); };
  const changed = () => { me().dirty = true; saved.tune = { ...tune }; store(); syncTune(); };
  for (const [k] of SLIDERS) { $('s-' + k).oninput = e => { tune[k] = +e.target.value; changed(); }; $('s-' + k).onchange = e => e.target.blur(); }
  document.querySelectorAll('#presets button').forEach(b => b.onclick = () => { Object.assign(tune, TUNINGS[b.dataset.p]); changed(); b.blur(); });
  const syncGfx = () => document.querySelectorAll('#gfx button').forEach(b => { const on = b.dataset.g === saved.gfx; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
  document.querySelectorAll('#gfx button').forEach(b => b.onclick = () => { saved.gfx = b.dataset.g; sharp = 1; pace.stop = false; store(); syncGfx(); resize(); b.blur(); }); syncGfx();
  const syncBrake = () => { const on = saved.autoBrake !== false; $('autoBrake').textContent = 'Freno automatico: ' + (on ? 'sì' : 'no'); $('autoBrake').setAttribute('aria-pressed', String(on)); }; $('autoBrake').onclick = e => { saved.autoBrake = saved.autoBrake === false; store(); syncBrake(); e.currentTarget.blur(); }; syncBrake();
  $('copy').onclick = async e => { const b = e.currentTarget, t = SLIDERS.map(([k, n]) => `${n}: ${Math.round(tune[k] * 100)}%`).join(', '); try { await navigator.clipboard.writeText(t); b.textContent = 'Copiato'; } catch { b.textContent = 'Copia non riuscita'; } setTimeout(() => b.textContent = 'Copia valori', 1500); b.blur(); };
  syncTune();

  setStage(saved.stage); attract(); addEventListener('resize', resize); addEventListener('orientationchange', () => setTimeout(resize, 350)); resize();

  function onLap(r) {
    if (r !== me()) return; if (r.lap < 2) { lap.start(); return; } const k = bestKey(), b = saved.best[k];
    if (!r.dirty && (!b || r.last < b)) { const was = b && medal(b), now = medal(r.last); saved.best[k] = r.last; r.record = true; store(); lap.keep(r.last); say(now && now !== was ? 'Medaglia di ' + now + '!' : 'Record!', 1.8); if (!r.done) comment('rec', 5, 2); if (free) ghost = ghosts[saved.car] ||= (g => { scene.add(g.group); return g; })(createGhost(saved.car)); } else if (!r.done) { const end = !free && r.lap === race.laps; say(end ? 'Ultimo giro!' : fmt(r.last), 1.8); if (end) comment('last', 5, 2); }
    r.dirty = false; lap.start(); audio.lap();
    if (r.done && state === 'drive') { state = 'finish'; endT = 0; say(r.pos === 1 ? 'Vittoria!' : r.pos + '° posto', 2.6); audio.place(); if (cup) award(); setTimeout(() => { if (state === 'finish') comment(r.pos === 1 ? 'win' : r.pos < 4 ? 'podium' : 'lose', 0, 2); }, 700); }
  }
  // sul telefono non si frena quasi mai: prima delle curve l'auto alleggerisce il gas e frena da sola quanto basta
  function helped(i) {
    if (!touch.on || saved.autoBrake === false || state !== 'drive' || i.hand || i.gas === 0) return i;
    const limit = cornerLimit(car, track, rules(), .98), v = car.speed; return v > limit + 2.5 ? { ...i, gas: 0, brake: .75, boost: false } : v > limit ? { ...i, gas: .2, boost: false } : i;
  }
  function tick() { // un passo fisso di 1/60 s
    const title = state === 'title', i = online && paused() ? { raw: 0, gas: 0, brake: 0 } : helped(window.__in || input.read()); for (const v of cars) v.save();
    if (state === 'count') {
      const a = Math.ceil(count); count = online ? online.at - online.net.now() : count - DT; const b = Math.ceil(count); if (b !== a && b > 0 && b <= 3) { say(String(b), .9); audio.count(false); } car.throttle = i.gas; if (i.gas > .5 && !gasWas) gasAt = count; gasWas = i.gas > .5;
      if (count > 0) return; state = 'drive'; race.started = true; audio.count(true); if (gasWas && gasAt < .42) { race.launch(); say('Partenza perfetta!', 1.1); audio.perfect(); input.kick(.6, .8, 260); comment('launch', 0, 2); } else { say('Via!', .8); comment('go', 0, 2); }
    }
    race.events.length = 0; // quelli del passo prima sono già stati mostrati: senza questa riga un potenziamento si ripeteva all'infinito
    if (online) online.net.pull(race, online.at, track, rules());
    if (pendingUse) { pendingUse = false; if (state === 'drive') online ? online.net.send({ t: 'usa' }) : race.use(); } const used = [...race.events];
    race.step(i.gas + i.brake === 0 && car.speed < .5 ? { ...i, brake: 1 } : i, rules()); race.events.unshift(...used); behind = !!i.back; if (online) online.net.push(race); if (state === 'drive' || (state === 'finish' && endT < 3.4)) rec.step();
    const dist = o => Math.hypot(o.x - car.x, o.z - car.z);
    cars.forEach(v => v.fx(dist(v.r.c) < 75));
    for (const e of race.events) {
      const mineToo = e.r === me() || e.a === me() || e.b === me(), loud = !title && (mineToo || dist(e.r?.c || e.rock || e) < 30);
      if (e.type === 'lap' && !title) onLap(e.r);
      if (e.type === 'use') { if (e.kind === 'onda') props.wave(e.r.c.x, e.r.c.y, e.r.c.z); if (loud) audio.use(e.kind, mineToo ? 1 : heard(e.r.c)); }
      if (e.type === 'pick' && mineToo && !title) { audio.pick(); if (car.item) say(ITEMS[car.item].name, .7); }
      if (e.type === 'pad' && loud && mineToo) { audio.pad(); input.kick(.3, .6, 180); }
      if (e.type === 'draft' && mineToo && !title) { say('In scia!', .7); comment('draft', 30); }
      if (e.type === 'slowed' && loud && mineToo) { audio.slowed(); say('Rallentato!', .9); }
      if (e.type === 'block' && loud) { audio.block(mineToo ? 1 : heard(e.r.c)); if (mineToo) say('Parato!', .8); }
      if (e.type === 'bump') { for (let k = 0; k < 6; k++) dust.emit(e.x, e.y, e.z, (Math.random() - .5) * 8, Math.random() * 4, (Math.random() - .5) * 8, .12, .4, 0xffd27a, { alpha: .95, grow: 0, heavy: true }); if (loud) audio.wall(e.force, mineToo ? 1 : heard(e), side(e)); if (mineToo) { shake = Math.max(shake, Math.min(1, e.force / 12)); if (!title) { input.kick(Math.min(1, .25 + e.force / 11), .5, 170); if (e.force > 8) comment(Math.random() < .5 ? 'hit1' : 'hit2', 40); } } }
      if (e.type === 'rock') { props.rock(e.rock); const near = title ? 0 : clamp(1 - dist(e.rock) / 130, 0, 1); if (near > 0) e.phase === 'avviso' ? audio.rumble(near) : e.phase === 'fermo' && audio.rock(near); }
    }
    props.smash(DT, cam.position, (o, r) => { const d = dist(o); if (d < 60) for (let k = 0; k < 6; k++) dust.emit(o.x, o.y + .4, o.z, r.c.vx * .4 + (Math.random() - .5) * 6, 1 + Math.random() * 3, r.c.vz * .4 + (Math.random() - .5) * 6, .3 + Math.random() * .4, .6, o.kind === 'balla' ? 0xd2ab5c : 0xb9a48a, { alpha: .6 }); if (title) return; audio.smash(o.kind, r === me() ? 1 : heard(o), side(o)); if (r === me()) { shake = Math.max(shake, .22); input.kick(.35, .55, 100); } });
    if (!title && state === 'drive') {
      const r = me(); airT = car.grounded ? 0 : airT + DT; if (airT > .34) comment('air', 30); if (r.pos !== posWas && race.time > 7) { if (r.pos < posWas) comment(r.pos === 1 ? 'lead' : 'pass', 16); else comment('passed', 24); } posWas = r.pos;
      const n = reader.due(car.q.s, car.speed); if (n && saved.notes === 'voce' && wrong < .3) audio.talk(words(n), 1);
      if (r.lap > 0) lap.step(car, r.lapT); input.feel(clamp((Math.abs(car.slip) - .16) * .9, 0, .35) + (car.boosting ? .14 : 0), car.grounded ? Math.min(.5, car.speed / 40 * SURFACES[car.surf].rough * 13) + clamp((Math.abs(car.slip) - .12) * .7, 0, .25) : 0);
    }
    for (const e of car.events) { if (e.type === 'wall') { shake = Math.min(1, e.force / 14); if (!title) { input.kick(Math.min(1, .2 + e.force / 12), .5, 150); if (e.force > 10) comment(Math.random() < .5 ? 'hit1' : 'hit2', 40); } if (!title) audio.wall(e.force, 1, side({ x: car.x - car.q.tz * Math.sign(car.lat) * 2, z: car.z + car.q.tx * Math.sign(car.lat) * 2 })); } if (title) continue; if (e.type === 'land' && e.air > .12) { audio.land(e.force); input.kick(clamp(e.force / 11, .1, .9), .4, 130); } if (e.type === 'bank' && state === 'drive') { audio.bank(); if (e.amount > .12 && msgT <= 0) say(e.amount > .3 ? 'Che traverso!' : 'Bel traverso', .8); if (e.amount > .3) comment('drift', 26); } }
    if (state === 'finish') { endT += DT; if (endT > 2.4 && (endT % .5 < DT || $('results').hidden)) { showResults(); if ($('results').hidden) { show('results', true); audio.mood('menu'); show('replay1', rec.ready); show('touch', false); show('pauseBtn', false); show('tuneBtn', false); show('tune', false); $('again').focus(); } } }
    wrong = state === 'drive' && car.speed > 6 && car.vx * car.q.tx + car.vz * car.q.tz < -4 ? wrong + DT : 0; if (wrong > .8) { say('Contromano', .3); comment('wrong', 7, 2); }
  }

  const seatM = new THREE.Matrix4(), seatE = new THREE.Euler(0, 0, 0, 'YXZ');
  function draw(dt, a) {
    const demo = state === 'title', inside = !demo && !behind && state !== 'finish' && (saved.cam === 'cofano' || saved.cam === 'paraurti'), wideCam = !demo && saved.cam === 'lontana' ? 1 : 0; for (const v of cars) v.eye = inside && v === mine; cars.forEach(v => v.draw(dt, a)); props.draw(dt); const P = mine.pose;
    // telecamera: segue in parte il muso e in parte la direzione di marcia, così il traverso si vede
    const vd = car.speed > 6 && car.forward > 0 ? Math.atan2(car.vx, car.vz) : P.h, d = Math.atan2(Math.sin(P.h - vd), Math.cos(P.h - vd)), want = vd + d * .45; weather(dt); if (ghost) { const r = me(), q = r.lap > 0 && state !== 'title' ? lap.pose(r.lapT + (a - 1) * DT) : null, g = ghost.group; g.visible = !!q; if (q) { g.position.set(q.x, q.y, q.z); g.rotation.y = q.h; ghost.fade(clamp(Math.hypot(q.x - P.x, q.z - P.z) / 7 - .25, .12, 1)); } }
    if (!camReady) camH = want; camH += Math.atan2(Math.sin(want - camH), Math.cos(want - camH)) * ease(6.5, dt);
    const tall = demo ? 0 : clamp((1.25 - cam.aspect) / .7, 0, 1), dist = demo ? 6.2 : 5.1 + wideCam * 3.1 + tall * 2.6 + car.speed * .022 + (car.boosting ? .5 : 0), sx = Math.sin(camH), sz = Math.cos(camH), orbit = demo ? camH + .62 : behind ? camH + Math.PI : camH;
    let tx = P.x - Math.sin(orbit) * dist, tz = P.z - Math.cos(orbit) * dist; const cq = track.query(tx, tz, car.idx), over = Math.abs(cq.lat) - (cq.wall - .5); if (over > 0) { const s = Math.sign(cq.lat); tx += cq.tz * s * over; tz -= cq.tx * s * over; } // la telecamera non entra nella roccia
    const up = 2.05 + wideCam * .95 + tall * .9, ty = Math.max(P.y + (demo ? 1.5 : up), cq.y + 1); // in verticale la telecamera sta più lontana e guarda più in basso, sopra i pedali
    camPos.set(tx, camReady ? lerp(camPos.y, ty, ease(10, dt)) : ty, tz); look.set(P.x + sx * 7, lerp(P.y, camPos.y - up, .5) + 1.15 - tall * 2.2, P.z + sz * 7); if (behind) look.set(P.x - sx * 7, P.y + .7, P.z - sz * 7); if (demo) { const wide = innerWidth > 640 ? 1.5 : 0; look.set(P.x + Math.cos(orbit) * wide, P.y + 1.25, P.z - Math.sin(orbit) * wide); }
    if (!camReady) cam.fov = 0; camReady = true; shake = Math.max(0, shake - dt * 3); const j = calm ? 0 : shake * .22; cam.position.set(camPos.x + (Math.random() - .5) * j, camPos.y + (Math.random() - .5) * j, camPos.z); cam.lookAt(look);
    if (inside) { const S = seats(me().car)[saved.cam], B = car.body; seatE.set(mine.pitch + B.pitch * .5, P.h, B.roll * .5); seatM.makeRotationFromEuler(seatE); cam.position.set(S[0], S[1], S[2]).applyMatrix4(seatM); cam.position.x += P.x + (Math.random() - .5) * j * .5; cam.position.y += P.y + (B.y || 0) * .6 + (Math.random() - .5) * j * .5; cam.position.z += P.z; look.set(0, S[1] - .10, S[2] + 10).applyMatrix4(seatM); cam.lookAt(look.x + P.x, look.y + P.y, look.z + P.z); camPos.y = P.y + 2; }
    cam.near = inside ? .12 : .3;
    let fov = clamp(58 + car.speed * .2 + (car.boosting ? 7 : 0), 58, 78) + (inside ? 7 : 0); if (cam.aspect < 1.25) fov = Math.min(92, 2 * Math.atan(Math.tan(fov * Math.PI / 360) * Math.sqrt(1.25 / cam.aspect)) * 180 / Math.PI); // in verticale si allarga la vista
    cam.fov = cam.fov ? lerp(cam.fov, fov, ease(4, dt)) : fov; cam.updateProjectionMatrix();
    sun.target.position.set(P.x + sx * 14, P.y, P.z + sz * 14); sun.position.copy(sun.target.position).add(sunDir);
    // freccia: cerca la prossima curva entro la distanza percorsa in circa 2,2 secondi
    let turn = 0; if (state === 'drive' && car.speed > 12) for (let d = 14; d < 20 + car.speed * 2.2; d += 6) { const p = track.samples[(car.idx + Math.round(d / track.step)) % track.N]; if (Math.abs(p.k) > .017 && Math.abs(track.samples[car.idx].k) < .015) { turn = p.k; let m = Math.abs(p.k); for (let e = 0; e < 40; e += 6) m = Math.max(m, Math.abs(track.samples[(car.idx + Math.round((d + e) / track.step)) % track.N].k)); if (m > .03) turn = Math.sign(turn); break; } }
    arrowT = clamp(arrowT + (turn ? dt : -dt) * 5, 0, 1); if (turn) { arrow.userData.dir = Math.sign(turn); const [a, b] = arrow.children[0].material; a.color.set(Math.abs(turn) === 1 ? 0xff5a26 : 0xffd23c); a.emissive.set(Math.abs(turn) === 1 ? 0x992200 : 0x8a5a00); b.color.set(Math.abs(turn) === 1 ? 0x9c2208 : 0xb06a10); }
    arrow.visible = arrowT > 0 && msgT <= 0; if (arrow.visible) { const s = .62 * arrowT, tall = Math.tan(cam.fov * Math.PI / 360) * 5; arrow.position.set(0, tall * .5, -5); arrow.scale.set(s * (arrow.userData.dir || 1), s, s); arrow.rotation.set(-.42, calm ? 0 : Math.sin(performance.now() * .006) * .18, 0); }
    if (msgT > 0 && state !== 'pause') msgT -= dt;
    drawHud(); if (['drive', 'count', 'finish'].includes(state)) audio.update(car, { ...ears(), self: race.racers.length - 1, vol: $('results').hidden ? 1 : .35, near: $('results').hidden ? 1 : .35, rev: state === 'count' ? car.throttle * .8 : undefined, hand: me().input?.hand && !me().done, dt }); else audio.quiet(); paint(dt);
  }

  // se il telefono fatica si abbassa la nitidezza a piccoli passi; se abbassarla non serve (per esempio col risparmio energetico) si torna indietro
  const pace = { t: 0, n: 0, wait: 2, from: 0, tries: 0, stop: false }; function adapt(dt) {
    if (saved.gfx !== 'auto' || pace.stop || document.hidden || dt > .09) return; if (pace.wait > 0) { pace.wait -= dt; return; } pace.t += dt; if (++pace.n < 70) return; const ms = pace.t / pace.n * 1000; pace.t = pace.n = 0;
    if (pace.from && ms > pace.from * .93) { if (++pace.tries > 1) { sharp = Math.min(1, sharp / .64); pace.stop = true; pace.from = 0; resize(); return; } } else pace.tries = 0;
    if (ms > 19.5 && sharp > .4) { pace.from = ms; sharp *= .8; pace.wait = .5; resize(); } else pace.from = 0;
  }
  renderer.setAnimationLoop(now => {
    const dt = Math.min(.1, (now - last) / 1000 || 0); last = now; if (window.__manual || loading) return;
    if (state === 'pause') { input.read(); return; }
    if (state === 'replay') { input.read(); tickGfx(dt); replayFrame(dt); adapt(dt); return; }
    accT += dt; while (accT >= DT) { tick(); accT -= DT; } dust.update(dt); tickGfx(dt); draw(dt, accT / DT); adapt(dt);
  });
  // appiglio per le prove automatiche: permette di avanzare il gioco un passo alla volta (vedi anche window.__in)
  window.__gt = { audio, renderer, get rec() { return rec; }, get director() { return director; }, get world() { return world; }, get stage() { return stage; }, get loading() { return loading; }, change: id => { saved.stage = id; return change(id).then(attract); }, start, post, saved, light: () => light, openReplay, closeReplay, frame: dt => { tickGfx(dt); replayFrame(dt); }, get R() { return R; }, use: () => act('item'), get car() { return car; }, get race() { return race; }, get track() { return track; }, tune, cam, look(x, y, z) { cam.position.set(car.x + x, car.y + y, car.z + z); cam.lookAt(car.x, car.y + .6, car.z); paint(); }, tick, draw: () => { dust.update(DT); tickGfx(DT); draw(DT, 1); }, info: () => ({ state, pos: race.me.pos, lap: race.me.lap, time: race.time, best: saved.best, ...stats }) };
  for (const id of ['go', 'free', 'multi', 'cup']) $(id).disabled = false; $('go').textContent = 'Gara'; show('loading', false);
  const invite = new URLSearchParams(location.search).get('stanza'); if (invite) { history.replaceState(null, '', location.pathname); lobby.open(invite.slice(0, 4).toUpperCase()); } // aperto da un link d'invito
}
// i caratteri servono prima di dipingere livrea e cartelli
try { await Promise.race([Promise.all([document.fonts.load('40px "Racing Sans One"'), document.fonts.load('700 20px Orbitron')]), new Promise(r => setTimeout(r, 2500))]).catch(() => {}); await new Promise(r => setTimeout(r, 30)); await boot(); } catch (e) { console.error(e); $('fail').textContent = 'Il gioco non parte: serve un browser con WebGL 2 attivo.'; $('go').textContent = 'Non disponibile'; }
