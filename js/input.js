// Tastiera, gamepad e schermo touch, riuniti in un solo stato di guida. Qui anche la vibrazione.
const clamp = (v, a = -1, b = 1) => Math.max(a, Math.min(b, v));

// Vibrazione: sequenze di [motore lento, motore veloce, millisecondi]. Il lento è un colpo sordo, il veloce un ronzio.
const BUZZ = {
  tocco: [[0, .22, 22]], conferma: [[0, .45, 40]], conto: [[.15, .5, 70]], via: [[.8, .8, 160], [.3, .5, 200]], perfetta: [[.6, .9, 120], [0, 0, 50], [.9, 1, 260]],
  derapa: [[.35, .2, 60]], livello1: [[0, .6, 55]], livello2: [[0, .8, 55], [0, 0, 45], [0, .8, 55]], livello3: [[.3, 1, 60], [0, 0, 40], [.3, 1, 60], [0, 0, 40], [.5, 1, 90]], turbo: [[.8, .9, 130], [.35, .5, 260]],
  prendi: [[0, .5, 45], [0, 0, 40], [0, .7, 60]], doro: [[.2, .7, 60], [0, 0, 40], [.3, .9, 60], [0, 0, 40], [.5, 1, 110]], spinta: [[.5, .8, 180]], usa: [[.45, .7, 120]], centro: [[.5, 1, 90], [0, 0, 60], [.6, 1, 130]],
  allarme: [[.5, .1, 55]], testacoda: [[1, 1, 260], [.6, .8, 420], [.25, .4, 260]], parato: [[.7, .4, 90], [0, .7, 90]], rallentato: [[.6, .2, 420]], pulito: [[0, .4, 40]], giro: [[0, .6, 60], [0, 0, 60], [.3, .9, 160]],
};
const ARROW = { ArrowUp: 'su', ArrowDown: 'giu', ArrowLeft: 'sinistra', ArrowRight: 'destra' };
const PS = { A: '✕', B: '○', X: '□', Y: '△', LB: 'L1', RB: 'R1', LT: 'L2', RT: 'R2', Menu: 'Options', Vista: 'Create' };
export const POWER = { forte: 1.25, media: .85, leggera: .5, no: 0 }, STICK = { dolce: 1.9, normale: 1.4, diretto: 1 };

// ui: { menu() dice se si è in un menu, keys() lo stesso per le frecce della tastiera, nav(comando) lo muove, lost() gamepad scollegato, found(nome) }
export function createInput(onAction, touch, ui) {
  const down = new Set(), prev = {}, GEAR = { ShiftRight: 1, KeyX: 1, ShiftLeft: -1, KeyZ: -1 }; let shift = 0; // cambio a mano: marce chieste dall'ultima lettura
  const act = { KeyR: 'reset', Escape: 'pause', KeyM: 'mute', KeyE: 'item', KeyF: 'item', KeyT: 'tune', KeyC: 'view', KeyN: 'notes', Enter: 'enter' }, MAC = /Mac/.test(navigator.platform); let pad = null, device = 'keys', sent = 0, buzz = 0, power = POWER.media, curve = STICK.normale, held = null, again = 0;
  const using = d => { if (d === device) return; device = d; document.documentElement.classList.toggle('pad', d === 'pad'); };
  addEventListener('keydown', e => {
    if (e.target.matches?.('input[type=text]')) return; using('keys'); // si sta scrivendo il nome o il codice della stanza
    if (e.target.closest?.('button') && /Enter|Space/.test(e.code)) return; // un pulsante selezionato usa questi tasti per sé
    if (e.target.closest?.('input') && /Arrow/.test(e.code)) return; if (ARROW[e.code] && ui.keys()) { e.preventDefault(); ui.nav(ARROW[e.code]); return; }
    if (/^Arrow|Space/.test(e.code)) e.preventDefault();
    if (e.metaKey || e.ctrlKey) return;
    if (!e.repeat && act[e.code]) onAction(act[e.code]); if (!e.repeat && GEAR[e.code]) shift += GEAR[e.code];
    down.add(e.code);
  });
  addEventListener('keyup', e => down.delete(e.code)); addEventListener('pointerdown', () => using('keys'), { passive: true });
  const away = () => { down.clear(); touch.clear(); pulses.length = 0; onAction('blur'); };
  addEventListener('blur', away); document.addEventListener('visibilitychange', () => { if (document.hidden) away(); });
  addEventListener('gamepaddisconnected', e => { if (pad?.index === e.gamepad.index) { pad = null; if (device === 'pad') { using('keys'); ui.lost(); } } });
  const k = (...c) => c.some(x => down.has(x));

  // --- vibrazione: a ogni istante si sommano il fondo continuo (strada, derapata, boost) e i colpi in corso; il risultato parte ogni 70 ms, o subito se arriva un colpo
  const pulses = [], base = { s: 0, w: 0, l: 0, r: 0 }; let still = true;
  function motors() {
    const t = performance.now(), a = pad?.vibrationActuator, old = pad?.hapticActuators?.[0]; sent = t; if (!a?.playEffect && !old?.pulse) return; if (device !== 'pad') return;
    let s = base.s, w = base.w; for (let i = pulses.length - 1; i >= 0; i--) { const p = pulses[i]; if (t > p.end) pulses.splice(i, 1); else if (t >= p.from) { s = Math.max(s, p.s); w = Math.max(w, p.w); } }
    const idle = !(s || w || base.l || base.r); if (idle && still) return; still = idle;
    // Chrome su macOS tiene l'intensità del primo effetto e scala su quella i successivi: serve reset(). Poi la eleva al quadrato, da cui la radice.
    const lv = x => { x = Math.min(1, x * power); return x < .03 ? 0 : MAC ? Math.sqrt(x) : x; }, no = () => {}, o = { duration: 130, strongMagnitude: lv(s), weakMagnitude: lv(w) };
    if (!a?.playEffect) { if (s || w) old.pulse(lv(Math.max(s, w)), 130)?.catch?.(no); return; }
    const trig = a.effects?.includes?.('trigger-rumble') && (base.l || base.r); if (MAC || !(o.strongMagnitude || o.weakMagnitude || trig)) a.reset?.()?.catch(no);
    if (trig) a.playEffect('trigger-rumble', { ...o, leftTrigger: lv(base.l), rightTrigger: lv(base.r) })?.catch(no); else if (o.strongMagnitude || o.weakMagnitude) a.playEffect('dual-rumble', o)?.catch(no); // grilletti che tremano: Xbox su Windows
  }
  const pulse = (s, w, ms, wait = 0) => { const t = performance.now() + wait; pulses.push({ s, w, from: t, end: t + ms }); if (pulses.length > 24) pulses.shift(); };
  const phone = (s, ms) => { const t = performance.now(); if (touch.on && s > .3 && power && t - buzz > 160) { buzz = t; navigator.vibrate?.(Math.round(10 + s * ms)); } };

  // --- gamepad: quello toccato per ultimo. Anche i modelli senza mappatura standard vanno, se hanno abbastanza tasti
  const live = p => p.buttons.some(b => b.value > .4) || Math.abs(p.axes[0]) > .5 || Math.abs(p.axes[1]) > .5;
  function pick() {
    let pads = []; try { pads = [...(navigator.getGamepads?.() || [])].filter(g => g?.connected && (g.mapping === 'standard' || (g.buttons.length >= 10 && g.axes.length >= 2))); } catch { /* non permesso in questa pagina */ }
    const now = pads.find(g => g.index !== pad?.index && live(g)) || pads.find(g => g.index === pad?.index) || pads[0] || null; if (now && now.index !== pad?.index) ui.found?.(now.id); pad = now; if (pad && live(pad)) using('pad'); return pad;
  }
  const press = (p, i) => { const v = (p.buttons[i]?.value || 0) > .5, hit = v && !prev[i]; prev[i] = v; return hit; };
  function browse(p) { // nei menu: croce e leva spostano la selezione, tenendoli premuti si ripete
    const b = i => (p.buttons[i]?.value || 0) > .5, [x, y] = p.axes, dir = b(12) || y < -.55 ? 'su' : b(13) || y > .55 ? 'giu' : b(14) || x < -.55 ? 'sinistra' : b(15) || x > .55 ? 'destra' : null, t = performance.now();
    if (dir !== held) { held = dir; again = t + 380; if (dir && ui.nav(dir)) api.buzz('tocco'); } else if (dir && t > again) { again = t + 110; ui.nav(dir); }
    for (const [i, a] of [[0, 'ok'], [1, 'indietro'], [4, 'prima'], [5, 'dopo'], [9, 'start']]) if (press(p, i)) { if (ui.nav(a)) api.buzz('conferma'); }
    for (const i of [2, 3, 6, 7, 8, 10, 11, 12, 13, 14, 15]) press(p, i);
  }
  const api = {
    clear() { down.clear(); touch.clear(); }, set(o) { if (o.power !== undefined) power = POWER[o.power] ?? POWER.media; if (o.stick !== undefined) curve = STICK[o.stick] ?? STICK.normale; },
    get device() { return touch.on ? 'touch' : device; }, get pad() { return pad; },
    // nome del tasto da mostrare: segue il controller collegato
    key(btn, key) { if (device !== 'pad') return key; return /054c|sony|dualsense|dualshock|playstation/i.test(pad?.id || '') ? PS[btn] || btn : btn; },
    buzz(name) { let t = 0; for (const [s, w, ms] of BUZZ[name]) { if (s || w) pulse(s, w, ms, t); t += ms; } phone(Math.max(...BUZZ[name].map(b => b[0])), 34); motors(); },
    kick(s, w, ms) { pulse(s, w, ms); pulse(s * .35, w * .35, ms * .8, ms); phone(s, 34); motors(); }, // urto: colpo secco e una breve coda
    feel(s, w, l = 0, r = 0) { base.s = s; base.w = w; base.l = l; base.r = r; if (pad && performance.now() - sent > 70) motors(); },
    // model: guida in uso. manual: cambio a mano (solo classica), sul gamepad con i dorsali
    read(model = 'arcade', manual = false) {
      const classica = model === 'classica', arcade = model === 'arcade', p = pick(), right = k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft');
      const o = { raw: +right, analog: false, gas: +k('KeyW', 'ArrowUp'), brake: +k('KeyS', 'ArrowDown'), hand: k('Space'), boost: k('ShiftLeft', 'ShiftRight'), back: k('KeyB'), look: 0 };
      if (p && ui.menu()) browse(p); else if (p) {
        held = null; const b = i => p.buttons[i]?.value || 0, on = i => b(i) > .5, x = p.axes[0], dead = .09, m = clamp((Math.abs(x) - dead) / (.96 - dead), 0, 1);
        if (m > 0) { o.raw = Math.sign(x) * (classica ? Math.min(1, m < .6 ? m * .5 : .3 + (m - .6) * 1.75) : m ** curve); o.analog = true; } else if (on(14) || on(15)) o.raw = on(15) - on(14); // classica: la leva è dolce fino a sei decimi, poi sale in fretta
        o.gas = Math.max(o.gas, b(7)); o.brake = Math.max(o.brake, b(6)); o.hand ||= on(0) || (arcade && on(5)); o.boost ||= on(1) || (arcade && on(4)); o.back ||= on(3) || (!arcade && !manual && on(4)) || (p.axes[3] || 0) > .75; o.look = Math.abs(p.axes[2] || 0) > .25 ? p.axes[2] : 0;
        for (const [i, a] of [[2, 'item'], [8, 'reset'], [9, 'pause'], [11, 'view'], [12, 'view'], [13, 'notes'], [0], [1], [3], [5, arcade ? undefined : manual ? 1 : 'view'], [4, manual ? -1 : undefined]]) if (press(p, i)) { if (typeof a === 'number') shift += a; else if (a) onAction(a); }
      }
      touch.read(o); if (classica) { o.hand = o.boost = false; o.manual = manual; o.shift = clamp(shift); } shift = 0; return o;
    },
  };
  return api;
}
