// Server delle gare con gli amici: stanze, orologio comune, avversari CPU, casse e potenziamenti.
// Ogni giocatore calcola la propria auto e la manda qui; il server la gira agli altri. Le regole sono quelle di js/race.js.
import http from 'node:http';
import { randomInt } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { WebSocketServer } from 'ws';
import { buildTrack } from '../js/track.js';
import { STAGES } from '../js/stages.js';
import { ONLINE, CARS, DIFFICULTY, RIVALS, PLAYER_PAINT, RACE } from '../js/data.js';
import { createRace } from '../js/race.js';
import { DT } from '../js/physics.js';
import { SIZE, VERSION, speedOf, pack, unpack, packEvent } from '../js/sync.js';

const SEATS = 6, ROOMS = 20, RATE = 60 /* messaggi al secondo per giocatore */, WAIT = 5 /* secondi tra il via e la partenza */, PATIENCE = 60 /* dopo il primo arrivo, poi si può ripartire comunque */;
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ', SITES = /^https:\/\/www\.aessedigitalstudio\.it$|^https:\/\/([a-z0-9-]+--)?forge-rally\.netlify\.app$|^http:\/\/(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+)(:\d+)?$/;
const tracks = {}, trackOf = id => tracks[id] ||= buildTrack(STAGES[id]), tune = ONLINE, now = () => performance.now() / 1000;
const has = (o, k) => typeof k === 'string' && Object.hasOwn(o, k);

export function createServer({ port = 3102, host = '127.0.0.1', laps = RACE.laps } = {}) {
  const rooms = new Map(); let lastId = 0;
  const web = http.createServer((q, a) => a.writeHead(200, { 'content-type': 'text/plain' }).end('ok'));
  const wss = new WebSocketServer({ server: web, maxPayload: 1024, verifyClient: ({ origin }) => !origin || SITES.test(origin) });
  const send = (p, m) => { if (p.ws.readyState === 1) p.ws.send(JSON.stringify(m)); };
  const toRacers = (room, m, not) => { const s = JSON.stringify(m); for (const p of room.players) if (p !== not && p.r && p.ws.readyState === 1 && p.ws.bufferedAmount < 65536) p.ws.send(s); };
  const busy = room => !!room.race && room.players.some(p => p.r && !p.r.done) && !(room.first && now() - room.first > PATIENCE);
  const tell = room => { for (const p of room.players) send(p, { t: 'room', code: room.code, you: p.id, host: room.players[0].id, level: room.level, stage: room.stage, busy: busy(room), players: room.players.map(o => ({ id: o.id, name: o.name, car: o.car, racing: !!o.r && !o.r.done })) }); };
  const num = room => r => room.race.racers.indexOf(r);
  const flush = room => { for (const e of room.race.events) { const m = packEvent(room.race, e, num(room)); if (m) toRacers(room, { t: 'e', e: m }); } room.race.events.length = 0; };
  const toCpu = (room, p) => { if (!p.r) return; const r = p.r; p.r = null; r.net = false; if (!r.done && room.race) { r.cpu = true; toRacers(room, { t: 'cpu', i: num(room)(r) }); } if (!room.players.some(o => o.r)) room.race = null; };

  function start(room) {
    const order = [...room.players]; for (let i = order.length - 1; i > 0; i--) { const j = randomInt(i + 1); [order[i], order[j]] = [order[j], order[i]]; }
    const free = SEATS - order.length, paints = [PLAYER_PAINT, ...RIVALS.slice(free).map(r => r.paint)];
    const grid = [...RIVALS.slice(0, free).map(r => ({ ...r, cpu: true })), ...order.map((p, k) => ({ name: p.name, car: p.car, lane: 0, paint: paints[k] }))];
    room.track = trackOf(room.stage); room.race = createRace(room.track, { grid: grid.map(r => ({ ...r, net: !r.cpu })), difficulty: room.level, laps }); room.at = now() + WAIT; room.first = 0; room.ticks = 0;
    order.forEach((p, k) => { p.r = room.race.racers[free + k]; });
    for (const p of order) send(p, { t: 'via', at: room.at, level: room.level, stage: room.stage, laps, grid, me: num(room)(p.r) }); tell(room);
  }
  function step(room) {
    const race = room.race, t = now() - room.at; if (t < 0) return; race.started = true; if (t - race.time > 1) race.sync(t); // il computer si è fermato: non si recupera a raffica
    while (race.time + DT <= t) {
      race.step(null, tune); flush(room);
      if (++room.ticks % 3 === 0) toRacers(room, { t: 's', s: race.racers.flatMap((r, i) => r.net ? [] : [[i, pack(race, r)]]) });
    }
    if (room.first && !room.freed && !busy(room)) { room.freed = true; tell(room); }
    if (race.time > 1200) { for (const p of room.players) p.r = null; room.race = null; tell(room); }
  }
  const leave = p => { const room = p.room; if (!room) return; p.room = null; toCpu(room, p); room.players = room.players.filter(o => o !== p); if (room.players.length) tell(room); else rooms.delete(room.code); };

  const on = {
    ciao(p, m) {
      if (p.room) return; const no = why => send(p, { t: 'no', why });
      if (m.v !== VERSION || !has(STAGES, m.stage)) return no('Questa copia del gioco è vecchia: ricarica la pagina.'); // con una guida diversa le auto si vedrebbero fuori posto
      p.name = String(m.name ?? '').replace(/[^\p{L}\p{N} '._-]/gu, '').trim().slice(0, 14) || 'Pilota'; p.car = has(CARS, m.car) ? m.car : 'mulo';
      let room; if (m.code) { room = rooms.get(String(m.code).toUpperCase()); if (!room) return no('Stanza non trovata: controlla il codice.'); if (room.players.length >= SEATS) return no('La stanza è piena.'); }
      else { if (rooms.size >= ROOMS) return no('Troppe stanze aperte: riprova più tardi.'); let code; do code = Array.from({ length: 4 }, () => LETTERS[randomInt(LETTERS.length)]).join(''); while (rooms.has(code)); room = { code, players: [], level: has(DIFFICULTY, m.level) ? m.level : 'facile', stage: m.stage, race: null, at: 0, first: 0, ticks: 0, freed: false }; rooms.set(code, room); }
      const same = n => room.players.some(o => o.name === n); if (same(p.name)) { let k = 2; while (same(p.name + ' ' + k)) k++; p.name += ' ' + k; }
      p.room = room; room.players.push(p); tell(room);
    },
    ora(p, m) { if (Number.isFinite(m.c)) send(p, { t: 'ora', c: m.c, s: now() }); },
    auto(p, m) { if (p.room && has(CARS, m.car)) { p.car = m.car; tell(p.room); } },
    pista(p, m) { if (p.room?.players[0] === p && has(STAGES, m.stage)) { p.room.stage = m.stage; tell(p.room); } },
    livello(p, m) { if (p.room?.players[0] === p && has(DIFFICULTY, m.level)) { p.room.level = m.level; tell(p.room); } },
    via(p) { if (p.room?.players[0] === p && !busy(p.room)) { p.room.freed = false; start(p.room); } },
    stanza(p) { if (p.room && !(p.r && now() < p.room.at) /* messaggio in ritardo: è già partita un'altra gara */) { toCpu(p.room, p); tell(p.room); } }, // dai risultati alla stanza
    usa(p) { const race = p.room?.race; if (!race?.started || !p.r?.net) return; race.events.length = 0; race.use(p.r); flush(p.room); },
    s(p, m) {
      const race = p.room?.race, r = p.r, s = m.s; if (!race?.started || !r?.net || !Array.isArray(s) || s.length !== SIZE || !s.every(v => Number.isFinite(v) && Math.abs(v) < 1e5)) return;
      if (s[0] > race.time + .5 || s[0] < race.time - 5 || Math.abs(s[5]) > 1 || s[6] < 0 || s[6] > 1 || s[7] < 0 || s[7] > 1 || speedOf(s) > 150) return;
      unpack(race, r, s, p.room.track, tune); toRacers(p.room, { t: 's', s: [[num(p.room)(r), s]] }, p);
      if (r.done) { r.net = false; p.room.first ||= now(); tell(p.room); } // arrivato: da qui in poi la sua auto la porta a spasso il server
    },
  };
  wss.on('connection', ws => {
    const p = { ws, id: ++lastId, room: null, r: null, name: '', car: 'mulo', left: RATE }; ws.alive = true; ws.on('pong', () => { ws.alive = true; }); ws.on('error', () => {}); ws.player = p;
    ws.on('message', raw => { if (p.left-- <= 0) return; let m; try { m = JSON.parse(raw); } catch { return; } if (m && has(on, m.t)) on[m.t](p, m); });
    ws.on('close', () => leave(p));
  });
  const timers = [
    setInterval(() => { for (const room of rooms.values()) if (room.race) try { step(room); } catch (e) { console.error(room.code, e); for (const p of room.players) p.r = null; room.race = null; tell(room); } }, 1000 / 60),
    setInterval(() => { for (const ws of wss.clients) ws.player.left = RATE; }, 1000),
    setInterval(() => { for (const ws of wss.clients) { if (!ws.alive) ws.terminate(); else { ws.alive = false; ws.ping(); } } }, 15000),
  ];
  web.listen(port, host, () => console.log(`Forge Rally, gare con gli amici: ws://${host}:${web.address().port}`));
  return { web, rooms, close() { timers.forEach(clearInterval); for (const ws of wss.clients) ws.terminate(); web.close(); } };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) createServer({ port: +process.env.PORT || 3102, host: process.env.HOST || '127.0.0.1' });
