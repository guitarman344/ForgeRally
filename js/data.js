// Dati di gioco: fondi, veicolo, pista. Per aggiungere contenuti si modifica solo questo file.

// grip: accelerazione laterale massima (m/s²). speed: quota della velocità massima. drag: rallentamento extra.
// peak: angolo di deriva (rad) con la massima tenuta. fall: tenuta persa oltre quell'angolo. tail: tenuta del retro rispetto al davanti. rough: quanto il fondo scuote la scocca.
export const SURFACES = {
  asfalto:  { name: 'Asfalto',  grip: 28.5, speed: 1,    drag: 0, peak: 0.14, fall: 0.2, tail: 0.99, rough: 0.002,   dust: null },
  sterrato: { name: 'Sterrato', grip: 18.5, speed: 0.95, drag: 0, peak: 0.26, fall: 0.07, tail: 0.94, rough: 0.012,   dust: 0xc49a6c },
  fango:    { name: 'Fango',    grip: 14.2, speed: 0.8,  drag: 1.5, peak: 0.3, fall: 0.05, tail: 0.95, rough: 0.016, dust: 0x5a4430 },
  neve:     { name: 'Neve',     grip: 11.8,  speed: 0.9,  drag: 0, peak: 0.32, fall: 0.1, tail: 0.92, rough: 0.006,   dust: 0xf2f7ff },
  bordo:    { name: 'Fuori pista', grip: 13, speed: 0.6, drag: 3, peak: 0.28, fall: 0.06, tail: 0.95, rough: 0.022,   dust: 0x9a8258 },
};

// accel, top (m/s), brake, turn: prestazioni. grip: tenuta. mass: robustezza negli urti.
// loose: quanto scivola quando perde aderenza. slide: quanto tiene la derapata col gas. layout: ruote motrici. turn: prontezza dello sterzo. help: aiuto in derapata.
// stats: punteggi 1-5 mostrati nel menu. shape: proporzioni della carrozzeria [larghezza, altezza, lunghezza].
export const CARS = {
  grillo: { name: 'Grillo', drive: 'Trazione anteriore', note: 'Agile, perdona gli errori', accel: 14.5, top: 47, brake: 27, turn: 1.04, layout: 'anteriore', grip: 1, mass: .75, loose: 1.1, slide: .6, help: 1.25, shape: [.96, 1.05, .9], stats: [4, 2, 4, 1, 5] },
  mulo:   { name: 'Mulo', drive: 'Trazione integrale', note: 'Solido su ogni fondo', accel: 14, top: 52, brake: 25, turn: 1, layout: 'integrale', grip: .98, mass: 1.35, loose: 1, slide: 1, help: 1, shape: [1, 1, 1], stats: [3, 3, 3, 4, 3] },
  vespro: { name: 'Vespro', drive: 'Trazione posteriore', note: 'Traversi ampi, molto veloce', accel: 15, top: 57, brake: 26, turn: 1.02, layout: 'posteriore', grip: .97, mass: 1.1, loose: .92, slide: 1.2, help: .85, shape: [1.03, .91, 1.06], stats: [4, 5, 2, 3, 2] },
};
// front: quota di spinta davanti. frontGrip / rearGrip: chi cede prima. mix: quanto gas e freno tolgono tenuta laterale.
export const LAYOUT = {
  anteriore:  { front: 1,   frontGrip: .95, rearGrip: 1.01, mix: .3 },
  integrale:  { front: .45, frontGrip: .98, rearGrip: 1,    mix: .3 },
  posteriore: { front: 0,   frontGrip: 1, rearGrip: 1,    mix: .42 },
};
export const STATS = ['Accelerazione', 'Velocità', 'Tenuta', 'Robustezza', 'Facilità'];
export const GEARS = [0, 13, 22, 32, 43, 70]; // velocità (m/s) a cui si cambia marcia

// Regolazioni della guida. "moderna" è quella proposta, "anni90" imita i difetti raccontati dalle recensioni.
export const TUNINGS = {
  moderna: { grip: 1,    steer: 1,    assist: 1,   speed: 1, bounce: 0.08, mix: 1 },
  anni90:  { grip: 0.62, steer: 1.12, assist: 0.6, speed: 1, bounce: 0.6,  mix: 0.35 },
};

// Punti della pista: [x, z, altezza, larghezza, ambiente e fondo da qui in poi]
export const TRACK = {
  name: 'Circuito di prova',
  verge: 3.5,
  points: [
    [0, 0, 0, 18, 'canyon', 'sterrato'], [0, 90, 0, 18], [0, 165, 1, 18], [0, 212, 2, 19], [7, 231, 2, 19], [24, 239, 2, 19],
    [41, 231, 2, 19], [48, 212, 2, 19], [48, 172, 3, 18], [62, 132, 4, 17], [108, 108, 5, 17], [165, 114, 5, 17],
    [222, 108, 4, 17, 'bosco', 'sterrato'], [262, 150, 5, 16, 'bosco', 'fango'], [272, 215, 8, 16, 'bosco', 'sterrato'],
    [318, 252, 11, 17, 'neve', 'neve'], [374, 226, 13, 17], [384, 160, 14, 17], [352, 100, 13, 17], [368, 38, 10, 17],
    [340, -28, 7, 17, 'campagna', 'asfalto'], [280, -46, 4, 16], [225, -16, 3, 16], [170, 14, 3, 16],
    [118, -10, 2, 16, 'campagna', 'sterrato'], [98, -72, 1, 17], [46, -104, 0, 17, 'canyon', 'sterrato'], [2, -70, 0, 18],
  ],
  // at: posizione lungo il giro (0-1). I dossi sono su tutta la larghezza, la rampa solo su un lato.
  bumps: [{ at: 0.285, len: 28, h: 1.5 }, { at: 0.44, len: 26, h: 1.4 }, { at: 0.795, len: 22, h: 1.1 }],
  // potenziamenti: file di tre casse. pads: strisce che danno una spinta. rocks: massi che cadono, sempre annunciati.
  items: [0.03, 0.262, 0.5, 0.745],
  pads: [{ at: 0.33, lat: -3 }, { at: 0.7, lat: 3 }, { at: 0.905, lat: -3 }],
  rocks: [{ at: 0.232, lats: [-4.5, 4], period: 9 }, { at: 0.965, lats: [4.5, -3.5], period: 11 }],
  ramps: [{ at: 0.058, len: 15, h: 1.8, from: -6, to: 1 }],
};

export const ITEMS = {
  turbina: { name: 'Turbina', text: 'Boost gratuito per 2 secondi', color: '#ffb21f', time: 2 },
  guscio:  { name: 'Guscio',  text: 'Assorbe un urto o un\'onda, dura 6 secondi', color: '#58d8ff', time: 6 },
  onda:    { name: 'Onda',    text: 'Rallenta per un attimo chi ti è vicino', color: '#ff5fa8', time: 1.5, range: 24 },
};

// Avversari. pace: quanto spingono in curva. top: velocità. error: secondi medi tra un errore e l'altro.
export const DIFFICULTY = {
  facile:    { name: 'Facile',    pace: .72, top: .89, error: 13 },
  normale:   { name: 'Normale',   pace: .85, top: .96, error: 22 },
  difficile: { name: 'Difficile', pace: .97, top: 1,   error: 45 },
};
export const RACE = { laps: 3, band: .04 }; // band: recupero massimo, 4% di velocità
export const RIVALS = [
  { name: 'Nina Brace',      car: 'vespro', lane: -.8, paint: ['#b3261c', '#fff0d2', '#1b1b1f', '11', 'BRACE'] },
  { name: 'Otto Valanga',    car: 'mulo',   lane: .9,  paint: ['#e9edf0', '#2456a6', '#e8a01c', '4', 'VALANGA'] },
  { name: 'Bruna Scintilla', car: 'grillo', lane: 0,   paint: ['#f0b916', '#1d1d20', '#d8431c', '23', 'SCINTILLA'] },
  { name: 'Elio Nebbia',     car: 'vespro', lane: 1.4, paint: ['#5b3f8c', '#e8e2f2', '#8fd14a', '9', 'NEBBIA'] },
  { name: 'Rocco Mistral',   car: 'grillo', lane: -1.5, paint: ['#2f7d3b', '#f4efe2', '#f0641a', '16', 'MISTRAL'] },
];
export const PLAYER_PAINT = ['#0e6a70', '#f6efdc', '#f07a1c', '7', 'FORGE'];
