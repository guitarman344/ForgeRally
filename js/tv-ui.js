// Grafica in onda e comandi del replay. Qui solo pagina e tasti: il gioco dice cosa mostrare con update().
import { VIEWS } from './tv.js';
import { CARS, KMH } from './data.js';

export function createTvUi($, on, calm) {
  const box = $('tv'), seek = $('tvSeek'), clock = t => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0'); let idle = 0, open = false, order = '', dragging = false, info = {};
  const wake = () => { idle = 0; box.classList.remove('quiet'); }, set = (id, t) => { const e = $(id); if (e.textContent !== t) e.textContent = t; };
  $('tvPlay').onclick = () => on.play(); $('tvBack').onclick = () => on.jump(-5); $('tvFwd').onclick = () => on.jump(5); $('tvSlow').onclick = () => on.slow(); $('tvCam').onclick = () => on.view(1); $('tvWho').onclick = () => on.who(); $('tvBest').onclick = () => on.best(); $('tvExit').onclick = () => on.exit();
  seek.oninput = () => { dragging = true; on.seek(+seek.value); }; seek.onchange = () => { dragging = false; seek.blur(); };
  for (const e of ['pointermove', 'pointerdown', 'touchstart']) box.addEventListener(e, wake, { passive: true });
  addEventListener('keydown', e => {
    if (!open || e.metaKey || e.ctrlKey || e.altKey) return; const k = e.code, act = { Space: on.play, KeyC: () => on.view(1), KeyV: on.who, KeyS: on.slow, KeyB: on.best, ArrowLeft: () => on.jump(-5), ArrowRight: () => on.jump(5) }[k];
    if (!act || (k.startsWith('Arrow') && e.target === seek)) return; e.preventDefault(); e.stopImmediatePropagation(); wake(); act();
  }, true);
  return {
    get open() { return open; }, wake,
    show(v) { open = v; box.hidden = !v; order = ''; info = {}; wake(); if (v) $('tvPlay').focus({ preventScroll: true }); },
    wipe(mid) { const w = $('wipe'); if (calm) { mid(); return; } w.classList.remove('go'); void w.offsetWidth; w.classList.add('go'); setTimeout(mid, 330); },
    update(dt, r) { // r: stato del replay
      idle += dt; if (idle > 3.5 && r.play && !dragging) box.classList.add('quiet'); const c = r.who.c;
      if (!dragging) seek.value = r.t; if (+seek.max !== r.length) seek.max = r.length; set('tvTime', clock(r.t) + ' / ' + clock(r.length)); set('tvPlay', r.play ? '❚❚' : '▶'); $('tvPlay').ariaLabel = r.play ? 'Ferma' : 'Riproduci';
      set('tvCam', VIEWS[r.view]); set('tvSlow', r.speed === 1 ? '1×' : r.speed === .5 ? '½×' : '¼×'); if (info.best !== !!r.segs) { info.best = !!r.segs; $('tvBest').classList.toggle('on', info.best); $('tvBest').setAttribute('aria-pressed', String(info.best)); }
      set('tvName', r.who.name === 'Tu' ? 'Tu' : r.who.name); set('tvCar', CARS[r.who.car].name + ' · ' + r.who.pos + '° posto'); set('tvKmh', String(Math.round(c.speed * KMH))); $('tvLower').style.setProperty('--c', r.who.paint[0]);
      set('tvLap', r.free ? 'Giro libero' : 'Giro ' + Math.max(1, Math.min(r.laps, r.who.lap)) + ' di ' + r.laps); set('tvWhat', r.what || ''); $('tvWhat').hidden = !r.what; $('tvSlowmo').hidden = !(r.slow < .8 && r.play);
      const o = r.free ? '' : r.order.map(q => q.name + (q === r.who ? '*' : '')).join(); if (o !== order) { order = o; const t = $('tvTower'); t.textContent = ''; if (o) for (const q of r.order) { const li = document.createElement('li'), i = document.createElement('i'); i.style.background = q.paint[0]; li.append(i, q.name.split(' ').at(-1)); if (q === r.who) li.className = 'on'; t.append(li); } }
    },
  };
}
