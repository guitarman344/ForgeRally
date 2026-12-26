// Dati di gioco: fondi, veicoli, avversari, potenziamenti. I circuiti stanno in stages.js.

// grip: accelerazione laterale massima (m/s²). speed: quota della velocità massima. drag: rallentamento extra.
// peak: angolo di deriva (rad) con la massima tenuta. fall: tenuta persa oltre quell'angolo. tail: tenuta del retro rispetto al davanti. rough: quanto il fondo scuote la scocca. wet: tenuta che resta sotto la pioggia.
export const SURFACES = {
  asfalto:  { name: 'Asfalto',  grip: 28.5, speed: 1,    drag: 0, peak: 0.14, fall: 0.2, tail: 0.99, rough: 0.002, wet: .8,   dust: null },
  sterrato: { name: 'Sterrato', grip: 18.5, speed: 0.95, drag: 0, peak: 0.26, fall: 0.07, tail: 0.94, rough: 0.012, wet: .92,   dust: 0xc49a6c },
  fango:    { name: 'Fango',    grip: 14.2, speed: 0.8,  drag: 1.5, peak: 0.3, fall: 0.05, tail: 0.95, rough: 0.016, wet: .95, dust: 0x5a4430 },
  neve:     { name: 'Neve',     grip: 11.8,  speed: 0.9,  drag: 0, peak: 0.32, fall: 0.1, tail: 0.92, rough: 0.006, wet: 1,   dust: 0xf2f7ff },
  bordo:    { name: 'Fuori pista', grip: 13, speed: 0.6, drag: 3, peak: 0.28, fall: 0.06, tail: 0.95, rough: 0.022, wet: .94,   dust: 0x9a8258 },
};

// accel, top (m/s), brake, turn: prestazioni. grip: tenuta. mass: robustezza negli urti.
// loose: quanto scivola quando perde aderenza. slide: quanto tiene la derapata col gas. layout: ruote motrici. turn: prontezza dello sterzo. help: aiuto in derapata.
// stats: punteggi 1-5 mostrati nel menu.
export const CARS = {
  grillo: { name: 'Grillo', drive: 'Trazione anteriore', note: 'Agile, perdona gli errori', accel: 14.5, top: 47, brake: 27, turn: 1.04, layout: 'anteriore', grip: 1, mass: .75, loose: 1.1, slide: .6, help: 1.25, stats: [4, 2, 4, 1, 5] },
  mulo:   { name: 'Mulo', drive: 'Trazione integrale', note: 'Solido su ogni fondo', accel: 14, top: 52, brake: 25, turn: 1, layout: 'integrale', grip: .98, mass: 1.35, loose: 1, slide: 1, help: 1, stats: [3, 3, 3, 4, 3] },
  vespro: { name: 'Vespro', drive: 'Trazione posteriore', note: 'Traversi ampi, molto veloce', accel: 15, top: 57, brake: 26, turn: 1.02, layout: 'posteriore', grip: .97, mass: 1.1, loose: .92, slide: 1.2, help: .85, stats: [4, 5, 2, 3, 2] },
};
// front: quota di spinta davanti. frontGrip / rearGrip: chi cede prima. mix: quanto gas e freno tolgono tenuta laterale.
export const LAYOUT = {
  anteriore:  { front: 1,   frontGrip: .95, rearGrip: 1.01, mix: .3 },
  integrale:  { front: .45, frontGrip: .98, rearGrip: 1,    mix: .3 },
  posteriore: { front: 0,   frontGrip: 1, rearGrip: 1,    mix: .42 },
};
export const STATS = ['Accelerazione', 'Velocità', 'Tenuta', 'Robustezza', 'Facilità'];
export const GEARS = [0, 13, 22, 32, 43, 70]; // velocità (m/s) a cui si cambia marcia

// Regolazioni della guida. "classica" è quella proposta: si comporta come i rally da sala del 1997. "moderna" ha freno a mano e boost.
export const TUNINGS = {
  classica: { model: 'classica', grip: 1, steer: 1, assist: 1, speed: 1, bounce: 0.2,  mix: 1 },
  moderna:  { model: 'moderna',  grip: 1, steer: 1, assist: 1, speed: 1, bounce: 0.08, mix: 1 },
};
export const ONLINE = TUNINGS.classica; // con gli amici la guida è uguale per tutti: gioco e server leggono questa

// Guida classica. I numeri vengono da misure su un arcade dell'epoca (docs/guida-classica.md), riportate alla scala di questo gioco.
// Velocità e spinte sono in frazioni della velocità massima dell'auto, così valgono per tutte e tre.
export const CLASSIC = {
  tail: [.015, .04],         // quanto la coda è più leggera del muso: sempre, e in più col gas
  grip: 34.7, press: .00043, // tenuta laterale da fermi (m/s²) e quanto cresce con la velocità al quadrato
  lock: [.6, .48],          // sterzo massimo delle ruote (radianti), da fermi e alla velocità massima
  tuck: .4, counter: 1.5, most: .8, // sterzo in più senza gas, sterzo in più controsterzando di traverso, angolo massimo delle ruote
  gravity: 18.4,             // 14,7 m/s² nel programma originale, alla scala di questo gioco
  slide: .71,                // angolo di deriva a cui le gomme danno il massimo: oltre, tengono sempre uguale
  loose: [1, 1.3],           // lo stesso per la coda, a sterzo rilasciato e a sterzo pieno nella curva: più è alto, più scivola e più tardi torna dritta
  calm: 2.5, aid: 4, spin: .55, // quanto si smorza la rotazione, quanto in più con l'aiuto, angolo da cui l'aiuto evita il testacoda
  key: 7,                    // rapidità dello sterzo da tastiera (al secondo)
  scrub: .7, lift: .3,      // velocità persa di traverso: cresce col quadrato della velocità, e di più senza gas
  drag: .115, coast: .035, brake: .26, scrape: .5, // aria, freno motore, freni (velocità massime al secondo), attrito sulle pareti
  top: [52, .45],            // le auto si somigliano di più: velocità di riferimento e quota di differenza che resta
  gears: [0, .36, .64, .9, 1.16], pull: [0, .17, .19, .205, .118], // velocità massima e spinta di ogni marcia
  surf: { asfalto: { grip: 1, speed: 1 }, sterrato: { grip: 1.03, speed: 1 }, fango: { grip: .86, speed: .96 }, neve: { grip: .58, speed: .97 }, bordo: { grip: .74, speed: .88 } },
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
export const RACE = { laps: 3, band: .04, draft: .07, points: [10, 8, 6, 4, 2, 1] }; // band: recupero massimo, 4% di velocità. draft: velocità in più in scia. points: punti del campionato
export const RIVALS = [
  { name: 'Nina Brace',      car: 'vespro', lane: -.8, paint: ['#b3261c', '#fff0d2', '#1b1b1f', '11', 'BRACE'] },
  { name: 'Otto Valanga',    car: 'mulo',   lane: .9,  paint: ['#e9edf0', '#2456a6', '#e8a01c', '4', 'VALANGA'] },
  { name: 'Bruna Scintilla', car: 'grillo', lane: 0,   paint: ['#f0b916', '#1d1d20', '#d8431c', '23', 'SCINTILLA'] },
  { name: 'Elio Nebbia',     car: 'vespro', lane: 1.4, paint: ['#5b3f8c', '#e8e2f2', '#8fd14a', '9', 'NEBBIA'] },
  { name: 'Rocco Mistral',   car: 'grillo', lane: -1.5, paint: ['#2f7d3b', '#f4efe2', '#f0641a', '16', 'MISTRAL'] },
];
export const PLAYER_PAINT = ['#0e6a70', '#f6efdc', '#f07a1c', '7', 'FORGE'];
