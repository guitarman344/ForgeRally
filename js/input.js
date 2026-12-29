// Tastiera, gamepad e schermo touch, riuniti in un solo stato di guida.
export function createInput(onAction, touch) {
  const down = new Set(), prev = {};
  const act = { KeyR: 'reset', Escape: 'pause', KeyM: 'mute', KeyE: 'item', KeyF: 'item', KeyT: 'tune', Enter: 'enter' };
  addEventListener('keydown', e => {
    if (e.target.matches?.('input[type=text]')) return; // si sta scrivendo il nome o il codice della stanza
    if (e.target.closest?.('button') && /Enter|Space/.test(e.code)) return; // un pulsante selezionato usa questi tasti per sé
    if (e.target.closest?.('input') && /Arrow/.test(e.code)) return;
    if (/^Arrow|Space/.test(e.code)) e.preventDefault();
    if (e.metaKey || e.ctrlKey) return;
    if (!e.repeat && act[e.code]) onAction(act[e.code]);
    down.add(e.code);
  });
  addEventListener('keyup', e => down.delete(e.code));
  const away = () => { down.clear(); touch.clear(); onAction('blur'); };
  addEventListener('blur', away); document.addEventListener('visibilitychange', () => { if (document.hidden) away(); });
  const k = (...c) => c.some(x => down.has(x));
  return { clear() { down.clear(); touch.clear(); }, read() {
    const right = k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft');
    const o = { raw: +right, analog: false, gas: +k('KeyW', 'ArrowUp'), brake: +k('KeyS', 'ArrowDown'), hand: k('Space'), boost: k('ShiftLeft', 'ShiftRight') };
    let pads = []; try { pads = navigator.getGamepads?.() || []; } catch { /* non permesso in questa pagina */ }
    const p = [...pads].find(g => g?.connected && g.mapping === 'standard');
    if (p) {
      const x = p.axes[0], b = i => p.buttons[i]?.value || 0;
      if (Math.abs(x) > .12) { o.raw = Math.sign(x) * ((Math.abs(x) - .12) / .88) ** 1.4; o.analog = true; }
      o.gas = Math.max(o.gas, b(7)); o.brake = Math.max(o.brake, b(6)); o.hand ||= b(0) > .5; o.boost ||= b(1) > .5;
      for (const [i, a] of [[2, 'item'], [3, 'reset'], [9, 'pause'], [0, 'padstart']]) { const v = b(i) > .5; if (v && !prev[i]) onAction(a); prev[i] = v; }
    }
    return touch.read(o);
  } };
}
