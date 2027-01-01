// I circuiti: forma, fondi, ostacoli, luce e tempo atmosferico. Un circuito nuovo si aggiunge qui, poi "node tools/piste.mjs" lo controlla.
// points: [x, z, altezza, larghezza, ambiente e fondo da qui in poi]. Si parte verso z crescente; x crescente è a sinistra.
// at: posizione lungo il giro (0-1). bumps e dips su tutta la larghezza, ramps solo su un lato, tunnels con ingresso e lunghezza in metri.
// wet: quanto è bagnata la strada (0-1), toglie tenuta. times: oro, argento e bronzo sul giro, in secondi, con la guida classica; arcade e moderna: con le altre due.
// solo: non si può scegliere nelle gare con gli amici, finché il server non lo conosce.
// look: luce del luogo. sun: direzione del sole o della luna. clouds: copertura. Gli altri valori stanno in LOOK, qui solo ciò che cambia.
export const LOOK = {
  sun: [.60, .56, -.50], sunColor: 0xffe0b6, sunPower: 6, hemi: [0xc3d6f2, 0xa98260, 3], haze: [.50, .62, .78], hazeSun: [1.25, .86, .52], hazeK: 1, expo: 1.55, sat: 1.09, contrast: .16, tint: [1, 1, 1],
  zenith: [.075, .20, .50], horizon: [.62, .74, .88], glow: [1.05, .86, .66], glowK: .45, clouds: .485, cloudLit: [1.38, 1.27, 1.12], cloudDark: [.40, .47, .60], hills: [.62, .42, .29], hillsHaze: [.50, .62, .78], stars: 0, disc: 34, rain: 0, night: false, storm: false,
};
export const STAGES = {
  stagioni: {
    name: 'Quattro Stagioni', place: 'Un giro, quattro climi', song: 0, verge: 3.5, wet: 0, times: [39.2, 41.3, 45], arcade: [30.5, 33, 37], moderna: [47, 50, 54.5],
    points: [
      [0, 0, 0, 18, 'canyon', 'sterrato'], [0, 90, 0, 18], [0, 165, 1, 18], [0, 212, 2, 19], [7, 231, 2, 19], [24, 239, 2, 19],
      [41, 231, 2, 19], [48, 212, 2, 19], [48, 172, 3, 18], [62, 132, 4, 17], [108, 108, 5, 17], [165, 114, 5, 17],
      [222, 108, 4, 17, 'bosco', 'sterrato'], [262, 150, 5, 16, 'bosco', 'fango'], [272, 215, 8, 16, 'bosco', 'sterrato'],
      [318, 252, 11, 17, 'neve', 'neve'], [374, 226, 13, 17], [384, 160, 14, 17], [352, 100, 13, 17], [368, 38, 10, 17],
      [340, -28, 7, 17, 'campagna', 'asfalto'], [280, -46, 4, 16], [225, -16, 3, 16], [170, 14, 3, 16],
      [118, -10, 2, 16, 'campagna', 'sterrato'], [98, -72, 1, 17], [46, -104, 0, 17, 'canyon', 'sterrato'], [2, -70, 0, 18],
    ],
    bumps: [{ at: 0.285, len: 28, h: 1.5 }, { at: 0.44, len: 26, h: 1.4 }, { at: 0.795, len: 22, h: 1.1 }],
    items: [0.03, 0.262, 0.5, 0.745],
    pads: [{ at: 0.33, lat: -3 }, { at: 0.7, lat: 3 }, { at: 0.905, lat: -3 }],
    rocks: [{ at: 0.232, lats: [-4.5, 4], period: 9 }, { at: 0.965, lats: [4.5, -3.5], period: 11 }],
    ramps: [{ at: 0.058, len: 15, h: 1.8, from: -6, to: 1 }], tunnels: [], look: {},
  },
  costa: {
    name: 'Capo Faro', place: 'Scogliera e macchia, asfalto', song: 1, verge: 3.2, wet: 0, times: [42.8, 45.3, 49], arcade: [33.3, 36, 40], moderna: [45, 48, 52],
    points: [
      [0, 0, 7, 17, 'mare', 'asfalto'], [0, 80, 7, 17], [14, 160, 8, 17], [10, 240, 10, 16], [-18, 310, 12, 16], [-20, 390, 13, 16], [8, 455, 11, 17], [0, 520, 9, 17], [-50, 560, 9, 17],
      [-110, 545, 11, 16, 'macchia', 'sterrato'], [-130, 485, 14, 16], [-105, 430, 18, 16], [-125, 370, 22, 16], [-185, 350, 25, 16], [-240, 380, 27, 16], [-290, 350, 27, 16], [-300, 285, 25, 16],
      [-260, 235, 23, 16, 'macchia', 'asfalto'], [-200, 225, 21, 16], [-160, 185, 18, 16], [-185, 130, 15, 16], [-240, 100, 13, 16], [-250, 40, 11, 17], [-205, -5, 9, 17],
      [-140, 0, 8, 17, 'mare', 'asfalto'], [-95, -50, 7, 17], [-40, -80, 6, 17], [-5, -55, 6, 17],
    ],
    bumps: [{ at: 0.095, len: 30, h: 1.3 }, { at: 0.475, len: 26, h: 1.6 }, { at: 0.87, len: 26, h: 1.2 }],
    items: [0.05, 0.31, 0.545, 0.8], pads: [{ at: 0.115, lat: 3 }, { at: 0.52, lat: -3 }, { at: 0.84, lat: 3 }],
    rocks: [{ at: 0.415, lats: [4, -3.5], period: 10 }], ramps: [{ at: 0.03, len: 14, h: 1.7, from: 0, to: 7 }], tunnels: [{ at: 0.148, len: 78 }],
    look: { sun: [.62, .60, .42], sunColor: 0xfff0d2, sunPower: 6.4, hemi: [0xb9dcff, 0xb39a72, 3.1], haze: [.52, .72, .90], hazeSun: [1.1, .95, .72], hazeK: .8, zenith: [.04, .19, .56], horizon: [.50, .75, .95], glowK: .3, clouds: .55, hills: [.50, .50, .40], sat: 1.14 },
  },
  tuono: {
    name: 'Bosco Tuono', place: 'Foresta sotto il temporale', song: 2, verge: 3.3, wet: 1, times: [45.4, 48, 51.5], arcade: [36.8, 39.8, 44], moderna: [55, 59.5, 66],
    points: [
      [0, 0, 0, 17, 'bosco', 'sterrato'], [0, 85, 1, 17], [-20, 150, 3, 16], [-75, 175, 5, 16], [-125, 140, 6, 16], [-180, 135, 7, 16, 'bosco', 'fango'], [-215, 185, 9, 17], [-195, 245, 12, 16, 'bosco', 'sterrato'], [-135, 265, 14, 16],
      [-90, 310, 16, 16], [-110, 370, 17, 17], [-175, 385, 16, 17], [-235, 350, 14, 16], [-290, 310, 12, 16, 'bosco', 'fango'], [-345, 330, 11, 17], [-395, 290, 10, 17], [-390, 225, 9, 16, 'bosco', 'sterrato'], [-335, 190, 9, 16],
      [-300, 135, 8, 16], [-330, 75, 6, 17], [-310, 10, 4, 17], [-250, -15, 3, 17, 'bosco', 'asfalto'], [-205, 30, 3, 16], [-150, 45, 3, 16], [-105, 5, 2, 16], [-95, -55, 1, 17, 'bosco', 'sterrato'], [-45, -85, 0, 17], [-5, -60, 0, 17],
    ],
    bumps: [{ at: 0.05, len: 28, h: 1.3 }, { at: 0.4, len: 28, h: 1.7 }, { at: 0.665, len: 26, h: 1.4 }],
    items: [0.075, 0.33, 0.56, 0.82], pads: [{ at: 0.245, lat: 0 }, { at: 0.515, lat: -3 }, { at: 0.79, lat: 3 }],
    rocks: [], ramps: [{ at: 0.435, len: 14, h: 1.6, from: -5.5, to: 1 }], tunnels: [],
    look: { sun: [.42, .80, -.40], sunColor: 0xc6d4e6, sunPower: 1.7, hemi: [0xa9bccf, 0x5b5b46, 3.1], haze: [.30, .36, .41], hazeSun: [.42, .47, .50], hazeK: 2.4, expo: 2.1, sat: .98, zenith: [.10, .13, .17], horizon: [.32, .37, .42], glow: [.42, .46, .50], glowK: .3, clouds: .33, cloudLit: [.42, .47, .53], cloudDark: [.11, .13, .17], hills: [.12, .16, .13], hillsHaze: [.27, .32, .37], disc: 0, rain: 1, storm: true },
  },
  orso: {
    name: 'Passo dell\'Orso', place: 'Neve e ghiaccio, di notte', song: 0, verge: 3.3, wet: 0, times: [47.8, 50.3, 54], arcade: [34.8, 37.8, 42], moderna: [59, 63.5, 70],
    points: [
      [0, 0, 0, 18, 'neve', 'neve'], [0, 90, 1, 18], [10, 170, 4, 17], [60, 225, 8, 17], [130, 215, 12, 17], [165, 155, 15, 17], [225, 130, 18, 17], [285, 165, 21, 17], [300, 235, 24, 17], [260, 295, 26, 17], [190, 300, 27, 17],
      [130, 345, 28, 17], [125, 415, 28, 18], [180, 460, 27, 18], [255, 445, 25, 17, 'neve', 'asfalto'], [320, 400, 22, 17], [375, 340, 19, 17], [385, 260, 16, 17, 'neve', 'neve'], [365, 180, 13, 17],
      [380, 105, 10, 17], [345, 40, 7, 18], [275, 25, 5, 17], [215, 55, 4, 17], [160, 40, 3, 17], [130, -20, 2, 17], [80, -65, 1, 18], [20, -55, 0, 18],
    ],
    bumps: [{ at: 0.05, len: 28, h: 1.4 }, { at: 0.36, len: 28, h: 1.5 }, { at: 0.7, len: 30, h: 1.7 }],
    items: [0.075, 0.29, 0.52, 0.78], pads: [{ at: 0.2, lat: 3 }, { at: 0.555, lat: -3 }, { at: 0.86, lat: 3 }],
    rocks: [{ at: 0.655, lats: [-4, 4], period: 12 }], ramps: [{ at: 0.025, len: 15, h: 1.7, from: -1, to: 6 }], tunnels: [{ at: 0.565, len: 92 }],
    look: { sun: [-.48, .62, .50], sunColor: 0x9fbcff, sunPower: 1.15, hemi: [0x5f7fc0, 0x3c4a68, 1.15], haze: [.035, .055, .105], hazeSun: [.09, .13, .22], hazeK: 1.5, expo: 2.0, sat: 1.05, zenith: [.006, .012, .035], horizon: [.035, .06, .12], glow: [.05, .08, .14], glowK: .5, clouds: .60, cloudLit: [.10, .13, .20], cloudDark: [.02, .03, .05], hills: [.05, .06, .09], hillsHaze: [.03, .05, .10], stars: 1, disc: 5, night: true },
  },
  mesa: {
    name: 'Mesa Rossa', place: 'Canyon veloce al tramonto', song: 1, verge: 3.6, wet: 0, times: [40.6, 42.5, 45.8], arcade: [30, 32.5, 36.5], moderna: [44, 47.5, 52],
    points: [
      [0, 0, 0, 20, 'canyon', 'sterrato'], [0, 100, 0, 20], [0, 200, 2, 20], [25, 280, 4, 19], [90, 320, 6, 19], [150, 285, 8, 18], [165, 215, 9, 18], [215, 165, 9, 18], [290, 175, 10, 18], [345, 225, 12, 19], [420, 235, 14, 20], [470, 180, 14, 20],
      [465, 100, 12, 19], [410, 50, 10, 18], [330, 60, 8, 18, 'canyon', 'asfalto'], [260, 45, 6, 18], [235, -20, 5, 18], [275, -85, 4, 18, 'canyon', 'sterrato'], [255, -150, 3, 19], [185, -185, 2, 19], [110, -165, 1, 19], [40, -150, 0, 19], [0, -95, 0, 20],
    ],
    bumps: [{ at: 0.115, len: 32, h: 1.7 }, { at: 0.45, len: 30, h: 1.8 }, { at: 0.9, len: 30, h: 1.5 }],
    items: [0.03, 0.3, 0.505, 0.77], pads: [{ at: 0.02, lat: -4 }, { at: 0.36, lat: -3 }, { at: 0.655, lat: 3 }, { at: 0.86, lat: -3 }],
    rocks: [{ at: 0.27, lats: [-4.5, 4], period: 9 }, { at: 0.83, lats: [4.5, -4], period: 10 }], ramps: [{ at: 0.055, len: 16, h: 2.1, from: -7, to: 0 }], tunnels: [{ at: 0.63, len: 60 }],
    look: { sun: [-.70, .245, .42], sunColor: 0xffa35c, sunPower: 7.2, hemi: [0xb8a6d8, 0xa9603c, 2.5], haze: [.66, .44, .42], hazeSun: [1.9, .92, .38], hazeK: 1.15, expo: 1.5, sat: 1.12, zenith: [.10, .15, .40], horizon: [.80, .50, .40], glow: [1.6, .74, .30], glowK: .75, clouds: .50, cloudLit: [1.7, .92, .55], cloudDark: [.42, .30, .42], hills: [.55, .27, .20], hillsHaze: [.72, .45, .42], disc: 26 },
  },
  borgo: {
    name: 'Borgo Sasso', place: 'Campagna, muretti e aria di temporale', song: 2, solo: true, verge: 2.8, wet: 0, times: [33.1, 35.1, 37.8], arcade: [24.6, 26.6, 29.6], moderna: [35.3, 37.7, 41],
    points: [
      [0, 0, 4, 16, 'campagna', 'asfalto'], [0, 95, 5, 16], [-8, 190, 9, 15], [10, 270, 13, 15], [62, 318, 14, 15], [135, 310, 11, 15], [190, 262, 8, 15], [255, 250, 10, 15], [318, 285, 14, 15], [385, 262, 16, 15],
      [405, 190, 13, 15], [372, 125, 9, 15], [385, 50, 6, 15], [350, -15, 5, 15], [275, -30, 8, 15], [205, 5, 11, 15], [135, -5, 9, 15], [95, -65, 6, 15], [35, -80, 4, 16], [2, -50, 4, 16],
    ],
    bumps: [{ at: 0.075, len: 30, h: 1.4 }, { at: 0.4, len: 28, h: 1.4 }, { at: 0.63, len: 28, h: 1.3 }],
    items: [0.04, 0.29, 0.53, 0.78], pads: [{ at: 0.12, lat: 3 }, { at: 0.45, lat: -3 }, { at: 0.85, lat: 3 }], rocks: [], ramps: [], tunnels: [],
    look: { sun: [.50, .62, -.45], sunColor: 0xffe2b8, sunPower: 3.6, hemi: [0xa9b8c8, 0x6f6748, 2.5], haze: [.27, .33, .38], hazeSun: [.62, .60, .54], hazeK: 1.2, expo: 1.75, sat: 1.06, zenith: [.07, .10, .14], horizon: [.36, .41, .45], glow: [.66, .66, .62], glowK: .35, clouds: .36, cloudLit: [.50, .53, .57], cloudDark: [.10, .13, .17], hills: [.14, .19, .12], hillsHaze: [.25, .31, .35], disc: 0 },
  },
  giada: {
    name: 'Valle Giada', place: 'Risaie, lanterne e picchi nella nebbia', song: 1, solo: true, verge: 3, wet: .25, times: [39.4, 41.6, 44.9], arcade: [30.4, 32.8, 36.5], moderna: [47.4, 51, 56],
    points: [
      [0, 0, 2, 17, 'risaia', 'sterrato'], [0, 85, 3, 17], [20, 160, 5, 16], [75, 195, 8, 16], [130, 165, 10, 16], [150, 105, 12, 16], [200, 70, 14, 16], [255, 95, 16, 16, 'risaia', 'asfalto'], [265, 155, 18, 16], [225, 205, 20, 16],
      [215, 265, 22, 16], [260, 310, 23, 16], [325, 300, 22, 16], [365, 250, 19, 16, 'risaia', 'sterrato'], [360, 185, 16, 16], [335, 125, 13, 16], [355, 65, 11, 16], [405, 20, 9, 16], [400, -45, 7, 16, 'risaia', 'fango'], [345, -75, 6, 17],
      [285, -45, 5, 17, 'risaia', 'sterrato'], [225, -15, 5, 16], [165, -30, 4, 16], [130, -85, 3, 16], [70, -110, 2, 17], [15, -75, 2, 17],
    ],
    bumps: [{ at: 0.1, len: 28, h: 1.5 }, { at: 0.37, len: 28, h: 1.5 }, { at: 0.63, len: 30, h: 1.8 }, { at: 0.83, len: 26, h: 1.3 }],
    items: [0.05, 0.29, 0.54, 0.78], pads: [{ at: 0.08, lat: 3 }, { at: 0.44, lat: -3 }, { at: 0.7, lat: 3 }], rocks: [], ramps: [{ at: 0.03, len: 14, h: 1.7, from: -6, to: 1 }], tunnels: [],
    look: { sun: [.55, .36, .60], sunColor: 0xffd9a0, sunPower: 5, hemi: [0xc8dcd8, 0x7f8a58, 2.9], haze: [.60, .70, .68], hazeSun: [1.35, 1.02, .62], hazeK: 2, expo: 1.5, sat: 1.14, zenith: [.13, .28, .42], horizon: [.72, .78, .74], glow: [1.25, .98, .66], glowK: .6, clouds: .50, cloudLit: [1.4, 1.22, 1.0], cloudDark: [.50, .56, .60], hills: [.24, .36, .24], hillsHaze: [.62, .72, .69] },
  },
  vulcano: {
    name: 'Bocca Nera', place: 'Cenere e basalto accanto alla lava', song: 2, solo: true, verge: 3.3, wet: 0, times: [40.7, 43, 46.4], arcade: [30.7, 33.2, 36.9], moderna: [43.6, 46.9, 51.5],
    points: [
      [0, 0, 2, 18, 'vulcano', 'sterrato'], [0, 110, 3, 18], [-15, 200, 6, 18], [-65, 255, 10, 17], [-135, 250, 14, 17], [-175, 195, 17, 17], [-165, 130, 19, 17], [-195, 75, 21, 17], [-255, 65, 23, 17], [-300, 105, 25, 17], [-300, 170, 27, 17, 'vulcano', 'asfalto'], [-275, 235, 28, 17],
      [-300, 300, 27, 17], [-365, 320, 25, 17], [-425, 285, 22, 17], [-440, 215, 19, 18, 'vulcano', 'sterrato'], [-425, 140, 16, 18], [-440, 65, 13, 18], [-420, -10, 10, 18], [-360, -45, 8, 18], [-290, -35, 7, 17], [-225, -10, 6, 17], [-165, -30, 4, 17], [-120, -85, 3, 17], [-55, -105, 2, 18], [-10, -70, 2, 18],
    ],
    bumps: [{ at: 0.075, len: 30, h: 1.6 }, { at: 0.33, len: 28, h: 1.5 }, { at: 0.66, len: 32, h: 1.9 }, { at: 0.83, len: 28, h: 1.4 }],
    items: [0.05, 0.27, 0.55, 0.79], pads: [{ at: 0.1, lat: -3 }, { at: 0.5, lat: 3 }, { at: 0.72, lat: -3 }], rocks: [{ at: 0.305, lats: [-4, 4], period: 9 }, { at: 0.6, lats: [4.5, -4], period: 11 }], ramps: [{ at: 0.035, len: 16, h: 2, from: -1, to: 7 }], tunnels: [{ at: 0.415, len: 70 }],
    look: { sun: [-.55, .42, .55], sunColor: 0xffc4a0, sunPower: 3.4, hemi: [0x9ea6c4, 0xc86a3c, 3], haze: [.17, .125, .13], hazeSun: [.80, .32, .12], hazeK: .9, expo: 2.0, sat: 1.12, contrast: .2, zenith: [.035, .025, .045], horizon: [.34, .12, .07], glow: [.85, .24, .07], glowK: .7, clouds: .42, cloudLit: [.62, .24, .14], cloudDark: [.07, .045, .05], hills: [.10, .065, .06], hillsHaze: [.24, .10, .08], disc: 8 },
  },
  porto: {
    name: 'Porto Ferro', place: 'Container e gru, di notte sul bagnato', song: 0, solo: true, verge: 2.8, wet: .6, times: [40.9, 43.2, 46.6], arcade: [34.2, 36.9, 41], moderna: [44.7, 48.1, 52.9],
    points: [
      [0, 0, 2, 18, 'molo', 'asfalto'], [0, 100, 2, 18], [0, 200, 2, 18], [0, 285, 2, 18], [-14, 325, 2, 18], [-50, 342, 2, 18, 'porto', 'asfalto'], [-105, 340, 2, 17], [-140, 322, 2, 17], [-152, 285, 2, 17], [-154, 235, 2, 17], [-170, 198, 2, 17], [-206, 184, 2, 17], [-255, 186, 2, 17, 'porto', 'sterrato'], [-292, 202, 2, 17], [-306, 240, 2, 17],
      [-308, 295, 2, 17], [-324, 334, 2, 17], [-362, 348, 2, 17], [-402, 332, 2, 17], [-418, 290, 2, 18], [-420, 210, 2, 18], [-418, 130, 2, 18], [-402, 92, 2, 17, 'porto', 'asfalto'], [-364, 78, 2, 17], [-310, 82, 2, 17], [-250, 92, 2, 17], [-200, 82, 2, 17], [-172, 48, 2, 17], [-172, -5, 2, 17], [-160, -50, 2, 17], [-122, -72, 2, 17], [-70, -78, 2, 17], [-25, -92, 2, 18], [-2, -66, 2, 18],
    ],
    bumps: [{ at: 0.1, len: 26, h: 1.3 }, { at: 0.54, len: 28, h: 1.6 }, { at: 0.75, len: 26, h: 1.3 }],
    items: [0.06, 0.29, 0.56, 0.8], pads: [{ at: 0.12, lat: -3 }, { at: 0.5, lat: 3 }, { at: 0.71, lat: -3 }], rocks: [], ramps: [{ at: 0.045, len: 15, h: 1.8, from: -1, to: 7 }, { at: 0.58, len: 15, h: 1.8, from: -7, to: 1 }], tunnels: [],
    look: { sun: [.48, .60, .50], sunColor: 0xa8bcff, sunPower: 1.6, hemi: [0x9a9cc0, 0xa07c54, 2.7], haze: [.055, .055, .085], hazeSun: [.11, .13, .22], hazeK: 1.3, expo: 2.0, sat: 1.1, zenith: [.008, .012, .035], horizon: [.13, .085, .075], glow: [.30, .16, .07], glowK: .6, clouds: .46, cloudLit: [.17, .13, .14], cloudDark: [.025, .025, .045], hills: [.05, .045, .06], hillsHaze: [.08, .06, .075], stars: 1, aurora: false, disc: 5, night: true },
  },
};
