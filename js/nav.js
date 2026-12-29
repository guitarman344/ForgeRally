// Menu senza mouse: la croce e la leva del gamepad (o le frecce) spostano la selezione sul pulsante più vicino in quella direzione.
const ROOTS = ['ears', 'help', 'lobby', 'tune', 'results', 'pause', 'tv', 'title'], FIRST = { title: 'go', pause: 'resume', results: 'again', tune: 'presets', help: 'helpClose', tv: 'tvPlay' };

export function createNav($, { back, start }) {
  const root = () => ROOTS.map($).find(e => e && !e.hidden), seen = e => e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden';
  const list = r => [...r.querySelectorAll('button:not(:disabled),input:not(:disabled)')].filter(seen), mid = e => { const b = e.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2, w: b.width / 2, h: b.height / 2 }; };
  const go = e => { e.focus({ preventScroll: true }); e.scrollIntoView({ block: 'nearest', inline: 'nearest' }); };
  function first(r) { const f = $(FIRST[r.id]), e = f && (f.matches('button,input') ? f : f.querySelector('.on,button')); return e && !e.disabled && seen(e) ? e : list(r)[0]; }
  const DIR = { su: [0, -1], giu: [0, 1], sinistra: [-1, 0], destra: [1, 0] };
  return dir => { // restituisce true se è successo qualcosa
    const r = root(); if (!r) return false; const now = r.contains(document.activeElement) && document.activeElement !== r ? document.activeElement : null;
    if (dir === 'start') return start(); if (dir === 'indietro') return back(r.id);
    if (dir === 'ok') { if (!now) { const f = first(r); go(f); f.click(); return true; } if (now.matches('input')) return false; now.click(); return true; }
    if (dir === 'prima' || dir === 'dopo') { const g = r.querySelector('[data-schede]'); if (!g) return false; const L = list(g), i = Math.max(0, L.findIndex(b => b.classList.contains('on'))), b = L[(i + (dir === 'dopo' ? 1 : L.length - 1)) % L.length]; b.click(); go(b); return true; }
    if (!DIR[dir]) return false; if (!now) { const f = first(r); if (f) go(f); return !!f; }
    const [dx, dy] = DIR[dir]; if (dx && now.type === 'range') { const s = (now.max - now.min) / 20; now.value = +now.value + dx * s; for (const n of ['input', 'change']) now.dispatchEvent(new Event(n, { bubbles: true })); go(now); return true; }
    const a = mid(now); let best = null, bd = 1e9; for (const e of list(r)) { if (e === now) continue; const b = mid(e), along = (b.x - a.x) * dx + (b.y - a.y) * dy, gap = dx ? Math.max(0, Math.abs(b.y - a.y) - b.h - a.h) : Math.max(0, Math.abs(b.x - a.x) - b.w - a.w), side = dx ? Math.abs(b.y - a.y) : Math.abs(b.x - a.x); if (along < 6 || (dx && gap > 0)) continue; const d = along + side * .35 + gap * 9; if (d < bd) { bd = d; best = e; } }
    if (best) go(best); else if (dy) r.scrollBy({ top: dy * 120 }); return !!best; // senza altri pulsanti si scorre il testo
  };
}
