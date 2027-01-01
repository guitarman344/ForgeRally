// Stanza per le gare con gli amici: nome, codice, invito, scelta dell'auto. La gara vera e propria resta in main.js.
import { CARS, DIFFICULTY } from './data.js';
import { STAGES } from './stages.js';
import { connect } from './net.js';
import { VERSION } from './sync.js';

// on: { via(messaggio), lost(), car(chiave), stage(circuito della stanza) }
export function createLobby($, saved, store, on) {
  let net = null, room = null; const say = t => { $('lobbyMsg').textContent = t; }, link = () => location.origin + location.pathname + '?stanza=' + room.code;
  const mine = () => room?.players.find(p => p.id === room.you), boss = () => room && room.host === room.you;
  $('roomCars').innerHTML = Object.entries(CARS).map(([k, c]) => `<button type="button" data-c="${k}">${c.name}</button>`).join(''); $('roomStages').innerHTML = Object.entries(STAGES).filter(([, s]) => !s.solo).map(([k, s]) => `<button type="button" data-s="${k}">${s.name}</button>`).join(''); $('roomLevels').innerHTML = Object.entries(DIFFICULTY).map(([k, d]) => `<button type="button" data-d="${k}">${d.name}</button>`).join('');

  function draw() {
    $('join').hidden = !!room; $('room').hidden = !room; $('lobbyClose').textContent = room ? 'Esci dalla stanza' : 'Chiudi'; for (const id of ['create', 'enter']) $(id).disabled = !!net && !room; if (!room) return;
    $('roomCode').textContent = room.code; const list = $('drivers'); list.textContent = '';
    for (const p of room.players) { const li = document.createElement('li'), b = document.createElement('b'), s = document.createElement('span'); b.textContent = p.name + (p.id === room.you ? ' (tu)' : ''); s.textContent = CARS[p.car].name + (p.racing ? ' · in gara' : p.id === room.host ? ' · dà il via' : ''); li.append(b, s); list.append(li); }
    const free = 6 - room.players.length; if (free) { const li = document.createElement('li'); li.className = 'cpu'; li.textContent = free === 1 ? '1 avversario CPU' : free + ' avversari CPU'; list.append(li); }
    for (const b of $('roomCars').children) { const sel = b.dataset.c === mine()?.car; b.classList.toggle('on', sel); b.setAttribute('aria-pressed', String(sel)); }
    for (const b of $('roomLevels').children) { const sel = b.dataset.d === room.level; b.classList.toggle('on', sel); b.setAttribute('aria-pressed', String(sel)); b.disabled = !boss() && !sel; }
    for (const b of $('roomStages').children) { const sel = b.dataset.s === (room.stage || 'stagioni'); b.classList.toggle('on', sel); b.setAttribute('aria-pressed', String(sel)); b.disabled = !boss() && !sel; }
    $('roomGo').disabled = !boss() || room.busy; $('roomGo').textContent = room.busy ? 'Gara in corso…' : boss() ? 'Via!' : 'Aspettiamo il via';
  }
  function enter(code) {
    if (net) return; saved.nick = $('nick').value.trim(); store(); say('Collegamento…');
    const here = net = connect({
      open: () => here.send({ t: 'ciao', v: VERSION, name: saved.nick, car: saved.car, level: saved.level, stage: STAGES[saved.stage]?.solo ? 'stagioni' : saved.stage, code }), no: m => { drop(); say(m.why); },
      room: m => { const first = !room; room = m; if (first) say(''); draw(); on.stage(room.stage); }, via: m => { say(''); show(false); on.via(m); },
      lost: () => { const had = room; drop(); on.lost(!!had); say(had ? 'Collegamento perso: rientra nella stanza con lo stesso codice.' : 'Il server delle gare non risponde. Riprova tra poco.'); if (had) $('code').value = had.code; },
    }); draw();
  }
  const drop = () => { net?.close(); net = room = null; draw(); }, show = yes => { $('lobby').hidden = !yes; if (yes) draw(); };
  $('create').onclick = () => enter(); $('join').onsubmit = e => { e.preventDefault(); const c = $('code').value.trim().toUpperCase(); if (c.length === 4) enter(c); else { say('Il codice ha quattro lettere.'); $('code').focus(); } };
  for (const b of $('roomCars').children) b.onclick = () => { on.car(b.dataset.c); net?.send({ t: 'auto', car: b.dataset.c }); };
  for (const b of $('roomLevels').children) b.onclick = () => net?.send({ t: 'livello', level: b.dataset.d }); for (const b of $('roomStages').children) b.onclick = () => net?.send({ t: 'pista', stage: b.dataset.s }); $('roomGo').onclick = () => net?.send({ t: 'via' });
  $('share').onclick = async () => { const url = link(); try { if (navigator.share && matchMedia('(pointer: coarse)').matches) await navigator.share({ title: 'Forge Rally', text: 'Corri con me! Stanza ' + room.code, url }); else { await navigator.clipboard.writeText(url); say('Link copiato: mandalo a chi vuoi.'); } } catch (e) { if (e.name !== 'AbortError') say(url); } };
  $('nick').value = saved.nick || '';
  return {
    get net() { return net; }, get shown() { return !$('lobby').hidden; }, leave: drop,
    open(code = '') { show(true); if (code) $('code').value = code; if (!room) $(saved.nick && code ? 'enter' : 'nick').focus(); },
    back() { net?.send({ t: 'stanza' }); show(true); $('roomGo').focus(); }, close() { drop(); say(''); show(false); },
  };
}
