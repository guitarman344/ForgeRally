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
// stats: punteggi 1-5 mostrati nel menu. rough: quanto soffre il fuori pista (1 se manca), solo nella guida arcade.
export const CARS = {
  grillo: { name: 'Grillo', drive: 'Trazione anteriore', note: 'Agile, perdona gli errori', accel: 14.5, top: 47, brake: 27, turn: 1.04, layout: 'anteriore', grip: 1, mass: .75, loose: 1.1, slide: .6, help: 1.25, stats: [4, 2, 4, 1, 5] },
  mulo:   { name: 'Mulo', drive: 'Trazione integrale', note: 'Solido su ogni fondo', accel: 14, top: 52, brake: 25, turn: 1, layout: 'integrale', grip: .98, mass: 1.35, loose: 1, slide: 1, help: 1, stats: [3, 3, 3, 4, 3] },
  vespro: { name: 'Vespro', drive: 'Trazione posteriore', note: 'Traversi ampi, molto veloce', accel: 15, top: 57, brake: 26, turn: 1.02, layout: 'posteriore', grip: .97, mass: 1.1, loose: .92, slide: 1.2, help: .85, stats: [4, 5, 2, 3, 2] },
  falco:  { name: 'Falco', drive: 'Motore centrale', note: 'Scatto feroce, non perdona', accel: 16.5, top: 55, brake: 28, turn: 1.08, layout: 'posteriore', grip: 1.02, mass: .8, loose: 1.05, slide: 1.05, help: .7, stats: [5, 4, 4, 1, 1] },
  bisonte: { name: 'Bisonte', drive: 'Integrale rialzata', note: 'Un ariete, anche fuori pista', accel: 13.4, top: 50, brake: 25, turn: .97, layout: 'integrale', grip: .96, mass: 1.75, loose: .95, slide: .9, help: 1.2, rough: .35, stats: [2, 3, 2, 5, 4] },
};
// front: quota di spinta davanti. frontGrip / rearGrip: chi cede prima. mix: quanto gas e freno tolgono tenuta laterale.
export const LAYOUT = {
  anteriore:  { front: 1,   frontGrip: .95, rearGrip: 1.01, mix: .3 },
  integrale:  { front: .45, frontGrip: .98, rearGrip: 1,    mix: .3 },
  posteriore: { front: 0,   frontGrip: 1, rearGrip: 1,    mix: .42 },
};
export const STATS = ['Accelerazione', 'Velocità', 'Tenuta', 'Robustezza', 'Facilità'];
export const GEARS = [0, 13, 22, 32, 43, 70]; // velocità (m/s) a cui si cambia marcia

// Regolazioni della guida. "arcade" è quella proposta: derapata a comando, turbo in uscita, boost che si guadagna guidando puliti.
// "classica" si comporta come i rally da sala del 1997. "moderna" ha freno a mano e boost.
export const TUNINGS = {
  arcade:   { model: 'arcade',   grip: 1, steer: 1, assist: 1, speed: 1, bounce: 0.12, mix: 1 },
  classica: { model: 'classica', grip: 1, steer: 1, assist: 1, speed: 1, bounce: 0.2,  mix: 1 },
  moderna:  { model: 'moderna',  grip: 1, steer: 1, assist: 1, speed: 1, bounce: 0.08, mix: 1 },
};
export const ONLINE = TUNINGS.arcade; // con gli amici la guida è uguale per tutti: gioco e server leggono questa

// Guida classica. I numeri vengono da misure su un arcade dell'epoca (docs/guida-classica.md), riportate alla scala di questo gioco.
// Velocità e spinte sono in frazioni della velocità massima dell'auto, così valgono per tutte e tre.
export const CLASSIC = {
  tail: [.075, .09],         // quanto la coda è più leggera del muso: sempre, e in più col gas
  grip: 26, press: .0005,  // tenuta laterale da fermi (m/s²) e quanto cresce con la velocità al quadrato
  lock: [1.05, .36],        // sterzo massimo delle ruote (radianti), da fermi e alla velocità massima: più si va forte, meno girano
  tuck: .4, counter: 1.5, most: .9, // sterzo in più senza gas, sterzo in più controsterzando di traverso, angolo massimo delle ruote
  gravity: 18.4,             // 14,7 m/s² nel programma originale, alla scala di questo gioco
  slide: .78,                // angolo di deriva a cui le gomme danno il massimo: oltre, tengono sempre uguale
  loose: [1, 1.75],          // lo stesso per la coda, a sterzo rilasciato e a sterzo pieno nella curva: più è alto, più scivola e più tardi torna dritta
  calm: 1.9, aid: 4, spin: .55, // quanto si smorza la rotazione, quanto in più con l'aiuto, angolo da cui l'aiuto evita il testacoda
  free: .15,                 // quanto la coda resta scivolosa controsterzando: a zero la derapata si spegne di colpo
  heft: 1.6,                 // quanto l'auto è pesante da girare: più è alto, più tardi entra in curva
  key: 3.5, stick: 4.5, back: 10, // rapidità dello sterzo (corse al secondo): coi tasti, con leva e touch, lasciando o invertendo i tasti
  scrub: .7, lift: .3,      // velocità persa di traverso: cresce col quadrato della velocità, e di più senza gas
  drag: .115, coast: .035, brake: .26, scrape: .5, // aria, freno motore, freni (velocità massime al secondo), attrito sulle pareti
  top: [52, .45],            // le auto si somigliano di più: velocità di riferimento e quota di differenza che resta
  gears: [0, .36, .64, .9, 1.16], pull: [0, .17, .19, .205, .118], // velocità massima e spinta di ogni marcia
  // su ogni fondo l'auto si comporta come sulla neve, che resta il più scivoloso
  surf: { asfalto: { grip: .82, speed: 1 }, sterrato: { grip: .8, speed: 1 }, fango: { grip: .74, speed: .96 }, neve: { grip: .64, speed: .97 }, bordo: { grip: .62, speed: .88 } },
  rain: .5,                  // quanto pesa la strada bagnata: a uno, con la pioggia si scivolerebbe come sulla neve
};

// Guida arcade. L'auto segue una traiettoria (turn: rotazione della direzione di marcia) e la carrozzeria ci sta sopra di traverso come una molla.
// Sterzare è immediato; tenendo il tasto della derapata la curva si stringe molto di più e si carica un turbo, a tre livelli.
export const ARCADE = {
  top: [52, .5, 1.05], accel: 1.12, brake: 34, coast: .10, // velocità di riferimento, quota di differenza tra le auto, moltiplicatore
  grip: 32, press: .0003, lag: 11,                         // tenuta laterale da fermi (m/s²), crescita con la velocità al quadrato, prontezza (1/s)
  key: 7.5, stick: 18,                                     // quanto in fretta sale lo sterzo da tastiera e da gamepad (corse al secondo)
  drift: { min: 13, turn: [.48, 1.48], angle: [.34, .56, .76], loss: 2.1 }, // velocità minima; curva controsterzando e sterzando dentro; angolo da fuori a dentro; velocità persa
  charge: [.65, 1.5, 2.6], turbo: [.6, 1.05, 1.7], gain: [.10, .20, .34], // secondi per ogni livello, durata del turbo in uscita, boost incassato
  boost: { top: 1.26, accel: 2.3, last: 2.4 },             // boost: velocità, spinta, secondi con la barra piena
  gravity: 24, air: .62,                                   // gravità e quanto si sterza in volo rispetto a terra
  gears: [0, .2, .37, .55, .74, .93, 1.4],
  // loose: quanto l'auto si mette di traverso anche senza derapare. back: quanto in fretta torna dritta
  surf: { asfalto: { grip: 1, speed: 1, loose: .09, back: 10 }, sterrato: { grip: .97, speed: 1, loose: .13, back: 8 }, fango: { grip: .9, speed: .97, loose: .16, back: 7 }, neve: { grip: .84, speed: .98, loose: .2, back: 6 }, bordo: { grip: .8, speed: .8, loose: .18, back: 7 } },
};

// Potenziamenti. gold: durata, portata o quantità nella versione d'oro, che si prende arrivando alla cassa con il ritmo alto.
export const ITEMS = {
  turbina: { name: 'Turbina', text: 'Boost gratuito per 2 secondi', color: '#ffb21f', time: 2, gold: 3.2 },
  guscio:  { name: 'Guscio',  text: 'Assorbe un urto o un attacco, dura 6 secondi', color: '#58d8ff', time: 6, gold: 10 },
  onda:    { name: 'Onda',    text: 'Rallenta per un attimo chi ti è vicino', color: '#ff5fa8', time: 1.5, range: 24, gold: 40 },
  segugio: { name: 'Segugio', text: 'Insegue chi ti sta davanti e lo manda in testacoda', color: '#ff4a32', time: 7, range: 170, gold: 2 },
  chiazza: { name: 'Chiazza', text: 'Lascia dietro una macchia d\'olio: ferma anche i segugi', color: '#9be24a', time: 16, gold: 3 },
  ariete:  { name: 'Ariete',  text: 'Per 5 secondi corri di più e chi tocchi vola via', color: '#c78bff', time: 5, gold: 8 },
};
// Ogni fila di casse offre sempre velocità, difesa e attacco: si sceglie la corsia. Presa una cassa, al suo posto arriva l'altra della coppia.
export const CRATES = [['turbina', 'ariete'], ['guscio', 'chiazza'], ['onda', 'segugio']];
export const swapCrate = kind => { const g = CRATES.find(p => p.includes(kind)); return g[1 - g.indexOf(kind)]; };

// Ritmo: sale guidando puliti, scende con gli errori. Ogni livello (max 5) moltiplica i punti stile e, nella guida arcade, dà un filo di velocità.
// style: [scritta, punti, boost, ritmo]. fault: [scritta, ritmo perso, punti di pulizia persi].
export const FLOW = {
  max: 5, speed: .008, gold: 4,
  style: { curva: ['Curva pulita', 100, .05, .25], linea: ['Traiettoria perfetta', 250, .10, .45], derapata1: ['Bella derapata', 150, 0, .2], derapata2: ['Gran derapata', 300, 0, .35], derapata3: ['Derapata infinita', 600, 0, .6], sfioro: ['Sfiorato', 200, .08, .3], sorpasso: ['Sorpasso pulito', 300, .10, .4], volo: ['Atterraggio pulito', 200, .06, .3], scia: ['In scia', 100, .05, .15], via: ['Partenza perfetta', 300, .15, .6], giro: ['Giro pulito', 1000, 1, 1] },
  fault: { muro: ['Muro', 1.2, 4], botta: ['Botta', 2.5, 8], contatto: ['Contatto', .9, 3], masso: ['Masso', 2, 6], fuori: ['Fuori pista', .6, 2] },
  grades: [['S', 97, 3], ['A', 88, 2], ['B', 72, 1], ['C', 50, 0], ['D', 0, 0]], // voto, soglia di pulizia (%), punti in più nel campionato
};
export const gradeOf = tidy => FLOW.grades.find(g => tidy >= g[1]);

// Avversari. pace: quanto spingono in curva. top: velocità. error: secondi medi tra un errore e l'altro.
export const DIFFICULTY = {
  facile:    { name: 'Facile',    pace: .72, top: .89, error: 13 },
  normale:   { name: 'Normale',   pace: .85, top: .96, error: 22 },
  difficile: { name: 'Difficile', pace: .97, top: 1,   error: 45 },
};
export const RACE = { laps: 3, band: .04, draft: .07, points: [10, 8, 6, 4, 2, 1] }; // band: recupero massimo, 4% di velocità. draft: velocità in più in scia. points: punti del campionato
export const RIVALS = [
  { name: 'Nina Brace',      car: 'vespro', lane: -.8, paint: ['#b3261c', '#fff0d2', '#1b1b1f', '11', 'BRACE'] },
  { name: 'Otto Valanga',    car: 'bisonte',   lane: .9,  paint: ['#e9edf0', '#2456a6', '#e8a01c', '4', 'VALANGA'] },
  { name: 'Bruna Scintilla', car: 'grillo', lane: 0,   paint: ['#f0b916', '#1d1d20', '#d8431c', '23', 'SCINTILLA'] },
  { name: 'Elio Nebbia',     car: 'falco', lane: 1.4, paint: ['#5b3f8c', '#e8e2f2', '#8fd14a', '9', 'NEBBIA'] },
  { name: 'Rocco Mistral',   car: 'grillo', lane: -1.5, paint: ['#2f7d3b', '#f4efe2', '#f0641a', '16', 'MISTRAL'] },
];
// livree tra cui sceglie chi gioca: colore principale, secondo colore, dettagli, numero, nome sul fianco
export const PAINTS = [
  ['#0e6a70', '#f6efdc', '#f07a1c', '7', 'FORGE'], ['#c8201c', '#fff6e2', '#f7b516', '27', 'LAMPO'], ['#1a3fae', '#f4f1e6', '#ff3d6e', '46', 'COBALTO'],
  ['#f2c012', '#17181c', '#e2341d', '3', 'CALABRONE'], ['#17191e', '#9be24a', '#f4f1e6', '66', 'VELENO'], ['#f3f0e8', '#d81f6a', '#22c3d6', '80', 'NEON'],
];
export const PLAYER_PAINT = PAINTS[0];
export const LEVELS = ['#ffe9b0', '#58d8ff', '#ffb21f', '#ff4fd8']; // colore di scintille e fiamme per ogni livello della derapata
export const KMH = 4.6; // da metri al secondo a quello che segna il tachimetro: generoso, come nei giochi da sala
