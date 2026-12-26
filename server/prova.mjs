// Gara in rete completa senza browser: due piloti automatici, ritardo di rete irregolare, un giro. Poi un'uscita a metà gara.
import assert from 'node:assert/strict';
import { createServer } from './server.mjs';
import { connect } from '../js/net.js';
import { buildTrack } from '../js/track.js';
import { ONLINE } from '../js/data.js';
import { STAGES } from '../js/stages.js';
import { createRace } from '../js/race.js';
import { botInput, newMind } from '../js/bot.js';
import { DT } from '../js/physics.js';
import { VERSION } from '../js/sync.js';

const PISTA = process.argv[2] || 'tuono', tracks = {}, trackOf = id => tracks[id] ||= buildTrack(STAGES[id]), tune = ONLINE, sleep = ms => new Promise(r => setTimeout(r, ms)), server = createServer({ port: 0, laps: 1 });
await new Promise(r => server.web.on('listening', r)); const url = `ws://127.0.0.1:${server.web.address().port}/`;

class SlowSocket { // ritardo da 40 a 90 ms per direzione, senza cambiare l'ordine
  constructor(u) { this.ws = new WebSocket(u); this.out = this.in = 0; const later = (k, f) => { const t = this[k] = Math.max(this[k], performance.now() + 40 + Math.random() * 50); setTimeout(f, t - performance.now()); };
    this.ws.onopen = () => this.onopen(); this.ws.onclose = () => this.onclose(); this.ws.onerror = () => {}; this.ws.onmessage = e => later('in', () => this.onmessage(e)); this.send = s => later('out', () => { if (this.ws.readyState === 1) this.ws.send(s); }); }
  get readyState() { return this.ws.readyState; } close() { this.ws.close(); }
}
function player(name, car, code, pace) {
  const p = { name, room: null, race: null, why: '', picks: 0, uses: 0, onRoom: null }; const mind = newMind(0);
  p.net = connect({ open() { p.net.send({ t: 'ciao', v: VERSION, name, car, code, stage: 'stagioni' }); }, room(m) { p.room = m; }, no(m) { p.why = m.why; }, lost() { p.lost = true; }, via(m) { p.at = m.at; p.stage = m.stage; track = p.track = trackOf(m.stage); p.race = createRace(track, { grid: p.net.grid(m), difficulty: m.level, laps: m.laps }); p.race.remote = true; } }, url, SlowSocket);
  const timer = setInterval(() => {
    const R = p.race; if (!R || p.net.now() < p.at) return; R.started = true;
    while (R.time + DT <= p.net.now() - p.at) { R.events.length = 0; p.net.pull(R, p.at, track, tune); p.picks += R.events.filter(e => e.type === 'pick' && e.r === R.me).length; p.uses += R.events.filter(e => e.type === 'use' && e.r === R.me).length; if (R.me.c.item && Math.random() < .02) p.net.send({ t: 'usa' }); R.step(botInput(R.me.c, track, tune, { pace, mind }), tune); p.net.push(R); }
  }, 8);
  p.stop = () => { clearInterval(timer); p.net.close(); }; return p;
}
let track; // circuito della gara in corso
const until = async (what, f, ms) => { const t = performance.now(); while (!f()) { if (performance.now() - t > ms) throw new Error('tempo scaduto: ' + what); await sleep(20); } };

const old = connect({ open() { old.send({ t: 'ciao', name: 'Vecchio', car: 'mulo', stage: 'stagioni' }); }, no(m) { old.why = m.why; }, room() { old.why = 'entrato'; }, lost() {}, via() {} }, url, SlowSocket); await until('versione vecchia', () => old.why, 3000); assert.match(old.why, /vecchia/); old.close();
const lost = player('Nessuno', 'mulo', 'ZZZZ', .9); await until('codice sbagliato', () => lost.why, 3000); assert.match(lost.why, /non trovata/); lost.stop();
const A = player('Anna', 'vespro', undefined, .9); await until('stanza', () => A.room, 3000);
const B = player('Anna', 'grillo', A.room.code.toLowerCase(), .82); await until('ingresso', () => B.room?.players.length === 2, 3000);
assert.deepEqual(B.room.players.map(p => p.name), ['Anna', 'Anna 2'], 'nomi uguali distinti'); B.net.send({ t: 'via' }); await sleep(300); assert.equal(A.race, null, 'solo chi ha aperto la stanza dà il via');
assert.equal(A.room.stage, 'stagioni', 'circuito di partenza'); B.net.send({ t: 'pista', stage: 'orso' }); A.net.send({ t: 'pista', stage: 'inesistente' }); await sleep(300); assert.equal(B.room.stage, 'stagioni', 'solo chi ha aperto la stanza sceglie il circuito'); A.net.send({ t: 'pista', stage: PISTA }); await until('cambio di circuito', () => B.room.stage === PISTA, 3000);
await sleep(1200); A.net.send({ t: 'via' }); await until('partenza', () => A.race?.started && B.race?.started, 9000);

const gaps = [], bots = []; const view = (from, to) => { const real = from.race.me.c, seen = to.race.racers.find(r => r.n === from.race.me.n).c; return Math.hypot(real.x - seen.x, real.z - seen.z); };
while (!(A.race.me.done && B.race.me.done)) { await sleep(50); assert(A.race.time < 150, 'gara troppo lunga'); if (A.race.time < 2) continue; if (!A.race.me.done) gaps.push(view(A, B)); if (!B.race.me.done) gaps.push(view(B, A)); for (const r of A.race.racers) if (r.cpu) { const o = B.race.racers.find(q => q.n === r.n); bots.push(Math.hypot(o.c.x - r.c.x, o.c.z - r.c.z)); } }
await until('arrivi noti a tutti', () => [A, B].every(p => p.race.racers.every(r => r.cpu || r.done)), 2000); await until('classifica uguale', () => A.race.order.every((r, i) => B.race.order[i].n === r.n), 45000);
const stat = v => { v.sort((a, b) => a - b); return { media: +(v.reduce((s, x) => s + x, 0) / v.length).toFixed(2), p95: +v[v.length * .95 | 0].toFixed(2), max: +v.at(-1).toFixed(2) }; }, g = stat(gaps), b = stat(bots);
console.log('scarto auto dei giocatori (m)', g, '\nscarto avversari tra i due schermi (m)', b, '\nclassifica', A.race.order.map(r => r.name + (r.done ? ' ' + r.done.toFixed(2) : '')).join(', '), '\npotenziamenti presi/usati', A.picks, A.uses, B.picks, B.uses);
assert(g.media < 1 && g.p95 < 3, 'auto dei giocatori fuori posto'); assert(b.media < 1 && b.p95 < 3, 'avversari fuori posto');
for (const [x, y] of [[A, B], [B, A]]) assert(Math.abs(x.race.me.done - y.race.racers.find(r => r.n === x.race.me.n).done) < .002, 'tempi di arrivo diversi'); for (const [x, y] of [[A, B], [B, A]]) assert.equal(y.race.racers.find(r => r.n === x.race.me.n).tidy, x.race.me.tidy, 'pulizia della guida diversa'); assert(A.picks + B.picks > 0, 'nessun potenziamento raccolto');

for (const p of [A, B]) { p.race = null; p.net.send({ t: 'stanza' }); } await until('ritorno in stanza', () => !A.room.busy && A.room.players.every(p => !p.racing), 3000);
A.net.send({ t: 'via' }); await until('seconda gara', () => B.race?.time > 1, 9000); A.stop(); await until('nuovo capo stanza', () => B.room.host === B.room.you, 3000); await until('auto passata alla CPU', () => B.race.racers.some(r => r.name === 'Anna (CPU)'), 3000);
const ghost = B.race.racers.find(r => r.name === 'Anna (CPU)'), s0 = ghost.prog; await sleep(4000); assert(ghost.prog - s0 > 40, 'la CPU deve guidare l\'auto di chi esce');
B.stop(); await until('stanza chiusa', () => server.rooms.size === 0, 3000); server.close(); console.log('tutto a posto'); process.exit(0);
