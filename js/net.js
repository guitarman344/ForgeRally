// Collegamento al server delle gare con gli amici: messaggi, orologio comune, stato delle altre auto. Il server è in server/.
import { pack, unpack, applyEvent } from './sync.js';

const HOME = 'wss://adelrosso.ns0.it/forge-rally/', EVERY = 3; // un pacchetto ogni 3 passi: 20 al secondo
const local = globalThis.location && /^(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+)$/.test(location.hostname); // in prova si usa il server avviato sullo stesso computer
export const SERVER = local ? `ws://${location.hostname}:3102/` : HOME;

// on: { open, room, via, no, lost }
export function connect(on, url = SERVER, Socket = globalThis.WebSocket) {
  const ws = new Socket(url), clock = () => performance.now() / 1000, latest = new Map(); let samples = [], known = false, events = [], offset = 0, asks = 0, timer = 0, over = false, ticks = 0, last = false;
  const send = m => { if (ws.readyState === 1) ws.send(JSON.stringify(m)); };
  const ask = () => { send({ t: 'ora', c: clock() }); timer = setTimeout(ask, ++asks < 8 ? 150 : 3000); };
  const end = () => { if (over) return; over = true; clearTimeout(timer); clearTimeout(slow); on.lost(); }, slow = setTimeout(() => { if (ws.readyState !== 1) { end(); ws.close(); } }, 8000);
  ws.onopen = () => { if (over) return; clearTimeout(slow); ask(); }; ws.onclose = ws.onerror = end;
  ws.onmessage = ({ data }) => {
    const m = JSON.parse(data); if (over) return;
    if (m.t === 'ora') { const t = clock(), trip = t - m.c; samples.push({ trip, offset: m.s + trip / 2 - t }); samples = samples.slice(-12); offset = samples.reduce((a, b) => b.trip < a.trip ? b : a).offset; if (!known) { known = true; on.open(); } } // si entra solo con l'orologio già regolato; vale la risposta più veloce
    else if (m.t === 's') for (const [i, s] of m.s) latest.set(i, s);
    else if (m.t === 'e') events.push(m.e); else if (m.t === 'cpu') events.push(['cpu', m.i]);
    else if (m.t === 'via') { latest.clear(); events = []; ticks = 0; last = false; on.via(m); } else on[m.t]?.(m);
  };
  return {
    send, now: () => clock() + offset, close() { over = true; clearTimeout(timer); clearTimeout(slow); ws.close(); },
    // griglia per createRace: chi gioca qui va in fondo all'elenco, ma ognuno conserva numero e posto in griglia del server
    grid: m => { const g = m.grid.map((r, i) => ({ ...r, n: i, slot: i, net: i !== m.me })); return [...g.filter(r => r.net), g[m.me]]; },
    pull(race, at, track, tune) { // prima di ogni passo: orologio, altre auto, potenziamenti
      race.sync(clock() + offset - at); const by = n => race.racers.find(r => r.n === n);
      for (const [i, s] of latest) { const r = by(i); if (r?.net) unpack(race, r, s, track, tune, .7); } latest.clear();
      for (const e of events) { if (e[0] === 'cpu') { const r = by(e[1]); if (r?.net) r.name += ' (CPU)'; } else applyEvent(race, e, by); } events = [];
    },
    push(race) { const done = !!race.me.done; if (last || (ticks++ % EVERY && !done)) return; last = done; send({ t: 's', s: pack(race, race.me) }); }, // dopo ogni passo; l'arrivo parte subito e chiude l'invio
  };
}
