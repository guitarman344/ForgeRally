// Tastiera, gamepad e schermo touch, riuniti in un solo stato di guida.
const clamp = v => Math.max(-1, Math.min(1, v));

export function createInput(onAction, touch) {
  const down = new Set(), prev = {}, GEAR = { ShiftRight: 1, KeyX: 1, ShiftLeft: -1, KeyZ: -1 }; let shift = 0; // cambio a mano: marce chieste dall'ultima lettura
  const act = { KeyR: 'reset', Escape: 'pause', KeyM: 'mute', KeyE: 'item', KeyF: 'item', KeyT: 'tune', KeyC: 'view', KeyN: 'notes', Enter: 'enter' }, MAC = /Mac/.test(navigator.platform); let pad = null, held = { s: 0, w: 0, end: 0 }, sent = 0, buzz = 0;
  addEventListener('keydown', e => {
    if (e.target.matches?.('input[type=text]')) return; // si sta scrivendo il nome o il codice della stanza
    if (e.target.closest?.('button') && /Enter|Space/.test(e.code)) return; // un pulsante selezionato usa questi tasti per sé
    if (e.target.closest?.('input') && /Arrow/.test(e.code)) return;
    if (/^Arrow|Space/.test(e.code)) e.preventDefault();
    if (e.metaKey || e.ctrlKey) return;
    if (!e.repeat && act[e.code]) onAction(act[e.code]); if (!e.repeat && GEAR[e.code]) shift += GEAR[e.code];
    down.add(e.code);
  });
  addEventListener('keyup', e => down.delete(e.code));
  const away = () => { down.clear(); touch.clear(); onAction('blur'); };
  addEventListener('blur', away); document.addEventListener('visibilitychange', () => { if (document.hidden) away(); });
  const k = (...c) => c.some(x => down.has(x));
  // Chrome su macOS tiene l'intensità del primo effetto e scala su quella i successivi: serve reset(). Poi la eleva al quadrato, da cui la radice.
  const motors = (s, w, ms) => { const a = pad?.vibrationActuator, lv = x => { x = Math.min(1, x); return x < .03 ? 0 : MAC ? Math.sqrt(x) : x; }, no = () => {}; if (!a?.playEffect) return; a.reset?.()?.catch(no); s = lv(s); w = lv(w); if (s || w) a.playEffect('dual-rumble', { duration: ms, strongMagnitude: s, weakMagnitude: w })?.catch(no); };
  return { clear() { down.clear(); touch.clear(); },
    // colpo secco (urti, atterraggi): si somma alla vibrazione continua del fondo
    kick(s, w, ms) { const t = performance.now(); held = { s: Math.max(s, held.end > t ? held.s : 0), w: Math.max(w, held.end > t ? held.w : 0), end: t + ms }; motors(held.s, held.w, ms); sent = t; if (touch.on && s > .35 && t - buzz > 160) { buzz = t; navigator.vibrate?.(Math.round(12 + s * 34)); } },
    feel(s, w) { const t = performance.now(); if (!pad || t - sent < 85) return; sent = t; if (held.end > t) { s = Math.max(s, held.s); w = Math.max(w, held.w); } motors(s, w, 200); },
    // classica: niente freno a mano né boost. manual: cambio a mano, sul gamepad con i dorsali
    read(classica = false, manual = false) {
    const right = k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft');
    const o = { raw: +right, analog: false, gas: +k('KeyW', 'ArrowUp'), brake: +k('KeyS', 'ArrowDown'), hand: k('Space'), boost: k('ShiftLeft', 'ShiftRight'), back: k('KeyB') };
    let pads = []; try { pads = navigator.getGamepads?.() || []; } catch { /* non permesso in questa pagina */ }
    const p = [...pads].find(g => g?.connected && g.mapping === 'standard');
    pad = p || null; if (p) {
      const x = p.axes[0], b = i => p.buttons[i]?.value || 0;
      if (Math.abs(x) > .12) { const m = (Math.abs(x) - .12) / .88; o.raw = Math.sign(x) * (classica ? Math.min(1, m < .6 ? m * .5 : .3 + (m - .6) * 1.75) : m ** 1.4); o.analog = true; } // classica: la leva è dolce fino a sei decimi, poi sale in fretta
      o.gas = Math.max(o.gas, b(7)); o.brake = Math.max(o.brake, b(6)); o.hand ||= b(0) > .5; o.boost ||= b(1) > .5; if (!manual) o.back ||= b(4) > .5;
      for (const [i, a] of [[2, 'item'], [3, 'reset'], [5, manual ? 1 : 'view'], [4, manual ? -1 : 0], [9, 'pause'], [0, 'padstart']]) { const v = b(i) > .5; if (v && !prev[i]) { if (typeof a === 'number') shift += a; else onAction(a); } prev[i] = v; }
    }
    touch.read(o); if (classica) { o.hand = o.boost = false; o.manual = manual; o.shift = clamp(shift); } shift = 0; return o;
  } };
}
