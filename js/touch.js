// Comandi per telefono e tablet: volantino a sinistra, pedali a destra. Il pollice può scorrere da un tasto all'altro.
import { ITEMS } from './data.js';
import { drawIcon } from './props.js';

export function createTouch(onAction) {
  const box = document.getElementById('touch'), wheel = document.getElementById('wheel'), knob = wheel.firstElementChild, keys = [...box.querySelectorAll('[data-k]')], itemKey = box.querySelector('[data-k=item]'), icon = itemKey.querySelector('canvas');
  const fingers = new Map(); let steer = 0, shown;
  const root = document.documentElement, set = on => root.classList.toggle('touch', on);
  set(matchMedia('(pointer: coarse)').matches);
  addEventListener('touchstart', () => set(true), { passive: true });
  addEventListener('keydown', e => { if (!e.target.matches?.('input[type=text]')) set(false); }); // con una tastiera collegata i tasti sullo schermo spariscono

  const keyAt = (x, y) => { // il tasto più vicino al dito, con un margine generoso
    let best = null, bd = 34; for (const b of keys) { const r = b.getBoundingClientRect(), d = Math.hypot(Math.max(r.left - x, 0, x - r.right), Math.max(r.top - y, 0, y - r.bottom)); if (d < bd) { bd = d; best = b; } } return best;
  };
  const update = () => {
    let s = null; const held = new Set(); for (const f of fingers.values()) if (f.side === 'wheel') s = f.steer; else if (f.key) held.add(f.key);
    steer = s ?? 0; knob.style.transform = `translateX(${steer * 100}%)`; wheel.classList.toggle('on', s !== null); keys.forEach(b => b.classList.toggle('on', held.has(b)));
  };
  // le frecce danno già lo sterzo pieno; in mezzo si può dosare
  const aim = (f, x) => { const r = wheel.getBoundingClientRect(), u = Math.max(-1, Math.min(1, (x - r.left - r.width / 2) / (r.width * .34))), m = Math.abs(u); f.steer = m < .1 ? 0 : Math.sign(u) * (.12 + .88 * ((m - .1) / .9) ** 1.25); };
  // eventi touch e non pointer: su iPhone restano agganciati al dito anche quando scorre fuori dal tasto
  const track = e => {
    e.preventDefault(); const alive = new Set([...e.touches].map(t => t.identifier)); for (const id of fingers.keys()) if (!alive.has(id)) fingers.delete(id);
    for (const t of e.targetTouches) {
      let f = fingers.get(t.identifier); const fresh = !f; if (fresh) { f = { side: t.clientX < innerWidth * .47 ? 'wheel' : 'keys', steer: 0, key: null }; fingers.set(t.identifier, f); }
      if (f.side === 'wheel') aim(f, t.clientX); else { const k = keyAt(t.clientX, t.clientY) || (fresh ? null : f.key); if (k === itemKey && f.key !== k) onAction('item'); f.key = k; }
    }
    update();
  };
  for (const n of ['touchstart', 'touchmove', 'touchend', 'touchcancel']) box.addEventListener(n, track, { passive: false });
  for (const n of ['contextmenu', 'gesturestart', 'dblclick']) document.addEventListener(n, e => { if (root.classList.contains('touch')) e.preventDefault(); });

  return {
    get on() { return root.classList.contains('touch'); },
    clear() { fingers.clear(); update(); },
    top: () => wheel.getBoundingClientRect().top,
    item(kind) { if (kind === shown) return; shown = kind; const g = icon.getContext('2d'); g.clearRect(0, 0, 96, 96); if (kind) drawIcon(g, kind, 48, 48, 88); itemKey.style.borderColor = kind ? ITEMS[kind].color : ''; itemKey.classList.toggle('empty', !kind); itemKey.setAttribute('aria-label', kind ? 'Usa ' + ITEMS[kind].name : 'Nessun potenziamento'); },
    // derapata, boost e potenziamento tengono premuto anche il gas: basta un solo pollice
    read(o) { if (!fingers.size) return o; const k = {}; for (const f of fingers.values()) if (f.key) k[f.key.dataset.k] = true; if (steer) { o.raw = steer; o.analog = true; } if (k.gas || k.hand || k.boost || k.item) o.gas = 1; if (k.brake) o.brake = 1; o.hand ||= !!k.hand; o.boost ||= !!k.boost; return o; },
  };
}
