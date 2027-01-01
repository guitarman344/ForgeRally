// Costruisce il mondo attorno alla pista: strada, scarpate, pareti, terreno, piante, cielo, polvere e tracce.
import * as THREE from 'three';
import { rnd } from './textures.js';
import { std, patch, FLASH } from './gfx.js';
import * as plants from './plants.js';
import { building } from './borgo.js';
import { scenery } from './luoghi.js';

const V3 = THREE.Vector3, leafy = (map, wind = 'tree') => patch(new THREE.MeshLambertMaterial({ map, alphaTest: .4, side: THREE.DoubleSide }), { leaf: true, wind });
const wave = (a, b) => Math.sin(a * .021 + 1.3) * Math.cos(b * .027) + .5 * Math.sin(a * .053 + b * .041) + .25 * Math.sin(b * .11 - a * .07);
const jit = (i, k) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s); };
const soft = (x, k) => { const i = Math.floor(x), f = x - i, t = f * f * (3 - 2 * f); return jit(i, k) * (1 - t) + jit(i + 1, k) * t; }; // come jit, ma senza scatti lungo la pista

// Ogni ambiente dichiara altezza delle sponde, pendenza e colore del terreno. inside = lato interno di una curva.
// La strada è sempre incassata fra sponde vicine, come nei rally da sala del '97. wall(s): muro a secco in cima; rail(s): distanza dello steccato dal ciglio.
// soil: colore di piede, scarpata e ciglio. near: piante a ridosso [specie, peso, distanza, altezza, variazione], ogni `step` campioni. homes: edifici, vedi borgo.js.
const SEA = -.5, ZONES = { // rock: pareti a gradoni invece di scarpate morbide
  canyon:   { land: [.62, .36, .19], rise: 8,  bank: (i, s, inside) => inside ? 2.2 : Math.sin(i * .023 + (s > 0 ? .6 : 3.4)) > .30 ? 2.9 + .6 * Math.sin(i * .11) : 15 + 5 * Math.sin(i * .05 + s) + 3 * Math.sin(i * .13), lean: h => h > 7 ? 3.4 : .5 + h * .7, tile: 15, rock: () => true, rail: () => .9, near: [['cactus', .6, 1.6, 4, 4], ['dry', .4, 1.2, 1.8, 2]], step: 7, homes: ['adobe', 'pompa', 'fienile', 'adobe'] },
  bosco:    { land: [.16, .17, .075], rise: 10, bank: (i, s, inside) => inside ? 1.1 : 2.3 + 1.0 * Math.sin(i * .055 + s * 2) + .4 * Math.sin(i * .16), lean: h => .45 + h * .62, tile: 7, soil: [[.62, .55, .5], [1.25, .98, .85], [.72, 1.05, .5]], rail: () => .55, near: [['fir', 1, 2.2, 12, 9]], step: 9, homes: ['baita', 'catasta', 'fienile', 'catasta', 'baita'] },
  neve:     { land: [.93, .96, 1.0], rise: 34, bank: (i, s, inside) => s > 0 ? 1.7 + .5 * Math.sin(i * .09) : inside ? 2.4 : 5.6 + 2.2 * Math.sin(i * .06), lean: h => h > 4 ? h * .42 : .35 + h * .45, tile: 12, rock: s => s < 0, rail: () => .7, near: [['snowFir', 1, 1.8, 11, 9]], step: 6, homes: ['chalet', 'catasta', 'rifugio', 'chalet'] },
  campagna: { land: [.20, .27, .075], rise: 16, bank: (i, s, inside) => inside ? 1 : s > 0 ? 2.7 + 1.4 * Math.sin(i * .052 + 1) + .5 * Math.sin(i * .17) : 1.35 + .5 * Math.sin(i * .07), lean: h => .45 + h * .62, tile: 6, soil: [[.62, .50, .46], [1.10, .82, .80], [.65, 1, .5]], wall: () => true, rail: s => s > 0 ? 2.4 : 0, near: [['poplar', .24, 2, 15, 7], ['giant', .76, 2.8, 12, 7]], step: 6, homes: ['fienile', 'casa', 'rustico', 'casa', 'fienile', 'torre'] },
  macchia:  { land: [.42, .35, .16], rise: 24, bank: (i, s, inside) => inside ? 1 : s > 0 ? 1.4 + .5 * Math.sin(i * .07) : 2.5 + 1.2 * Math.sin(i * .05), lean: h => .45 + h * .62, tile: 8, soil: [[.68, .6, .54], [1.05, .88, .76], [.92, 1, .64]], wall: () => true, near: [['pine', .4, 2.6, 12, 6], ['cypress', .35, 1.9, 9, 6], ['olive', .25, 2.2, 6, 3]], step: 7, homes: ['casale', 'rustico', 'casale', 'torre'] },
  mare:     { land: [.40, .35, .18], rise: 26, bank: (i, s, inside, p) => s < 0 ? SEA - 2.5 - p.y : inside ? 1.5 : 3.9 + 1.3 * Math.sin(i * .06) + .5 * Math.sin(i * .19), lean: h => h < 0 ? 5 : .4 + h * .5, tile: 13, rock: () => true, wall: s => s > 0, near: [['pine', .4, 2.6, 11, 5], ['cypress', .45, 1.9, 9, 5], ['olive', .15, 2.2, 5, 3]], step: 7, homes: ['casale', 'casale', 'torre'], sea: true }, // a sinistra la scogliera scende in acqua
  risaia:   { land: [.20, .30, .08], rise: 12, bank: (i, s, inside) => s < 0 ? .7 + .25 * Math.sin(i * .05) : inside ? 1.1 : 2.6 + 1.2 * Math.sin(i * .047 + 1) + .4 * Math.sin(i * .15), lean: h => .45 + h * .62, tile: 7, soil: [[.72, .6, .5], [1.05, .9, .7], [.75, 1, .5]], wall: s => s > 0, near: [['bamboo', .8, 2.4, 9, 5], ['giant', .2, 3, 9, 4]], step: 5, homes: ['cortile', 'pagoda', 'cortile', 'cortile'] }, // a sinistra le terrazze allagate, vedi luoghi.js
  vulcano:  { land: [.10, .085, .085], rise: 30, bank: (i, s, inside) => s < 0 ? (Math.sin(i * .031 + .4) > -.45 ? -2 : 3.5) : inside ? 1.6 : 4.6 + 3.2 * Math.sin(i * .05) + 1 * Math.sin(i * .13), lean: h => h < 0 ? 1.2 : h > 4 ? h * .42 : .4 + h * .5, tile: 12, rock: () => true, near: [['basalt', .62, 1.6, 4, 5], ['burnt', .38, 2, 6, 5]], step: 6, homes: ['rifugioNero', 'rifugioNero'], lava: true },
  gola:     { land: [.66, .44, .28], rise: 20, bank: (i, s, inside) => s < 0 ? (Math.sin(i * .019 + 1.9) > -.35 ? -2.2 : 11 + 3 * Math.sin(i * .07)) : inside ? 4 : 17 + 5 * Math.sin(i * .037) + 2.5 * Math.sin(i * .12), lean: h => h < 0 ? 1.2 : h > 7 ? 3 : .5 + h * .6, tile: 17, rock: () => true, near: [['cactus', .35, 1.6, 4, 4], ['dry', .65, 1.2, 1.8, 2]], step: 8, homes: ['adobe', 'pompa'], gorge: true }, // a sinistra lo strapiombo col fiume, vedi luoghi.js
  porto:    { land: [.20, .19, .175], rise: 0, bank: () => .22, lean: () => .5, tile: 8, near: [['dry', 1, 40, 1, 1]], step: 999, homes: ['casa'] },
  molo:     { land: [.20, .19, .175], rise: 0, bank: (i, s, inside, p) => s < 0 ? SEA - 2.5 - p.y : .22, lean: h => h < 0 ? .8 : .5, tile: 9, rock: s => s < 0, near: [['dry', 1, 40, 1, 1]], step: 999, homes: ['casa'], sea: true },
};

export function buildWorld(scene, track, T, { small = false, env = null, sky = null, night = false } = {}) {
  const S = track.samples, N = track.N, verge = track.def.verge, wrap = i => ((i % N) + N) % N;
  const smoothArr = (a, r) => a.map((_, i) => { let s = 0; for (let j = -r; j <= r; j++) s += a[wrap(i + j)]; return s / (2 * r + 1); });
  const kS = smoothArr(S.map(p => p.k), 6);
  const bankH = {}, lean = {};
  for (const s of [-1, 1]) {
    bankH[s] = smoothArr(S.map((p, i) => ZONES[p.zone].bank(i, s, s * kS[i] > .011, p)), 9);
    lean[s] = smoothArr(S.map((p, i) => ZONES[p.zone].lean(ZONES[p.zone].bank(i, s, s * kS[i] > .011, p))), 9);
  }
  // nei fossi dei salti le pareti restano alla quota del terreno, così sembrano scavati
  S.forEach((p, i) => { const d = p.base - p.y; if (d > .3) for (const s of [-1, 1]) { bankH[s][i] = Math.max(bankH[s][i], 0) + d + .4; } });
  const leapAt = i => track.leaps.some(j => { const d = ((i * track.step - j.s0) % track.length + track.length) % track.length; return d < j.up + j.gap + 70 || d > track.length - 25; });
  const wet = track.def.wet, sea = smoothArr(S.map(p => ZONES[p.zone].sea ? 1 : 0), 9), hasSea = S.some(p => ZONES[p.zone].sea), covered = (i, r = 0) => { for (let k = -r; k <= r; k++) if (S[wrap(i + k)].cave) return true; return false; };
  // luce dentro le gallerie: giorno vicino alle uscite, poi lampade ogni 12 metri
  const inside = i => { const t = track.tunnels.find(t => i >= t.a - 2 && i <= t.b + 2) || track.tunnels.find(t => i - N >= t.a && i - N <= t.b); if (!t) return [1, 1, 1]; const e = Math.max(0, Math.min(i - t.a, t.b - i)), day = Math.exp(-e / 3.2) * (night ? .5 : 1), lamp = .10 + .62 * (.5 + .5 * Math.cos((i - t.a) / 6 * 6.283)) ** 3; return [Math.min(1, day + lamp), Math.min(1, day + lamp * .70), Math.min(1, day + lamp * .36)]; };
  const at = (i, lat, dy = 0) => { const p = S[wrap(i)]; return [p.x - p.tz * lat, p.y + dy, p.z + p.tx * lat]; };
  // sul lato interno di una curva stretta non si va oltre il centro di curvatura
  const safe = (i, lat) => { const k = kS[wrap(i)]; return lat * k > 0 ? Math.sign(lat) * Math.min(Math.abs(lat), .9 / Math.abs(k)) : lat; };

  // dove due tratti di pista corrono vicini, la sponda si ferma a metà strada invece di sporgere sull'altro tratto
  const room = {};
  for (const s of [-1, 1]) room[s] = S.map((p, i) => {
    const w = p.half + verge, max = lean[s][i] + 13;
    for (let d = 1; d <= max; d += .5) {
      const lat = s * (w + d); if (safe(i, lat) !== lat) return max;
      const [x, , z] = at(i, lat); let best = 1e9, b = i;
      for (let k = 0; k < N; k += 2) { const q = (S[k].x - x) ** 2 + (S[k].z - z) ** 2; if (q < best) { best = q; b = k; } }
      const gap = Math.abs(b - i); if (Math.min(gap, N - gap) * track.step > 30) return d - .5;
    }
    return max;
  });

  // nastro lungo la pista. cols(i) restituisce [[lat, altezza, u, v], ...]; fade: trasparenza crescente per fondere due tratti
  function strip(from, to, cols, map, { fade = false, tint = .22, mat = {}, fx = {} } = {}) {
    const pos = [], uv = [], cs = [], idx = [], n = cols(from).length;
    for (let i = from; i <= to; i++) cols(i).forEach(([lat, dy, u, v, ao = 1], k) => {
      pos.push(...at(i, lat, dy)); uv.push(u, v); const b = 1 - tint / 2 + tint * (wave(i * 9, k * 30 + lat * 6) * .5); for (let c = 0; c < 3; c++) cs.push(b * (ao[c] ?? ao)); cs.push(fade ? Math.min(1, (i - from) / (to - from)) : 1);
    });
    for (let i = 0; i < to - from; i++) for (let k = 0; k < n - 1; k++) { const o = i * n + k; idx.push(o, o + 1, o + n, o + 1, o + n + 1, o + n); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(cs, 4)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, std({ ...map, roughness: 1, vertexColors: true, side: THREE.DoubleSide, transparent: fade, depthWrite: !fade, ...(fade ? { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 } : {}), ...mat }, { rough: !!map.map, macro: .28, ...fx })); m.receiveShadow = true; scene.add(m); return m;
  }
  // altezza del muro a secco: ondeggia e si abbassa dove comincia e finisce (se il muro non fa tutto il giro)
  const wallH = (i, a, b, s) => (1.12 + .42 * soft(i / 9, 60 + s) + .10 * soft(i / 1.7, 64 + s)) * (b - a >= N ? 1 : Math.max(.05, Math.min(1, (i - a) / 6, (b - i) / 6)));
  const runs = key => { const R = []; let a = 0; for (let i = 1; i <= N; i++) if (i === N || key(S[i]) !== key(S[a])) { R.push([a, i, S[a]]); a = i; } return R; };
  const both = (a, b, p, cols, map, o) => { strip(a, b, cols, map, o); const prev = S[wrap(a - 1)]; if (prev.zone !== p.zone || prev.surf !== p.surf) strip(a - 12, a, cols, map, { ...o, fade: true }); };

  const wetRoad = p => ({ tint: .14, fx: { ground: p.surf === 'asfalto' ? .22 : .6, wet: p.surf === 'sterrato' && !wet ? '' : p.surf }, mat: env && (p.surf !== 'sterrato' || wet) ? { envMap: env, envMapIntensity: .7 } : {} });
  for (const [a, b, p] of runs(p => p.zone + p.surf)) both(a, b, p, i => { const w = S[wrap(i)].half + verge, v = i * track.step / 13, pit = S[wrap(i)].base - S[wrap(i)].y, lum = inside(i).map(q => q * (1 - .5 * Math.max(0, Math.min(1, pit / 3.5)))); return [-1, -.86, -.5, 0, .5, .86, 1].map(t => { const j = wrap(i), H = bankH[t < 0 ? -1 : 1][j], e = Math.abs(t); return [safe(i, t * (w + .4)), 0, t * .5 + .5, v, lum.map(q => q * (H < 0 ? 1 : e === 1 ? 1 - Math.min(.5, H * .06) : e > .8 ? 1 - Math.min(.16, H * .02) : 1))]; }); }, T.road(p.zone, p.surf), wetRoad(p));
  // pareti a gradoni per la roccia, scarpate morbide per il resto
  const low = [[0, -.3], [.12, .1], [.3, .3], [.62, .56], [.82, .8], [1, 1]], ledge = [[0, -.1], [.06, .09], [.12, .22], [.30, .27], [.37, .47], [.42, .55], [.62, .60], [.69, .76], [.74, .86], [.90, .92], [1, 1]];
  for (const [a, b, p] of runs(p => p.zone)) for (const s of [-1, 1]) {
    const Z = ZONES[p.zone], tall = !!Z.rock?.(s), map = p.zone === 'neve' && s > 0 ? T.snow : T.cliff(p.zone), face = tall ? ledge : low, n = face.length;
    const cols = i => {
      const j = wrap(i), w = S[j].half + verge, H = bankH[s][j], L = lean[s][j], rough = tall ? Math.min(2.6, Math.abs(H) * .2) : .3, d = j * track.step, u = i * track.step / Z.tile;
      const c = face.map(([x, y], k) => { const q = k ? (soft(d / 7, k * .37 + s * 9) - .5) * rough + (soft(d / 2.6, k + s * 5) - .5) * rough * (tall ? .14 : .45) : 0, dy = k > 1 ? (soft(d / 9, k + 20 + s) - .5) * rough * .8 : 0; return [safe(i, s * (w + x * L + Math.max(-x * L, q))), !k && H < 0 ? .1 : y * H + dy, u, (y * H + dy) / Z.tile, Z.soil ? Z.soil[y < .15 ? 0 : y < .7 ? 1 : 2] : tall && H > 0 ? .55 + .45 * Math.min(1, y * 2.2 + .1) : k ? 1 : .7]; });
      const top = c[n - 1], up = Math.max(0, S[j].y - S[j].base), R = room[s][j], cut = R < L + 13; c.push([safe(i, s * (w + Math.min(L + 5, R))), top[1] + (H < 0 ? -2 : .3) - up * .5, u, top[3] + .4, Z.soil ? Z.soil[2] : 1], [safe(i, s * (w + Math.min(L + 13, R))), (H < 0 ? H - 5 : cut ? -3 : H - 1.5) - up, u, top[3] + (cut ? (H + 3) / Z.tile : 1), Z.soil ? Z.soil[2] : 1]); return c;
    };
    both(a, b, p, cols, map, { tint: .2, fx: { ground: tall ? 0 : 1.2, snow: p.zone === 'neve' && s < 0 ? 1 : 0, macro: .4 }, mat: { normalScale: new THREE.Vector2(1.2, 1.2) } });
    if (Z.sea && s < 0) { const h = .82; strip(a, b, i => { const w = S[wrap(i)].half + verge, u = i * track.step / 4; return [[s * (w - .15), -.2, u, 0, .6], [s * w, h, u, .3], [s * (w + .5), h, u, .45], [s * (w + .5), -1.6, u, .7]]; }, T.stone, { tint: .2, mat: { color: 0xfff1dc } }); }
    if (Z.wall?.(s)) strip(a, b, i => { const j = wrap(i), l = S[j].half + verge + lean[s][j] + .3, y = bankH[s][j], h = wallH(i, a, b, s), u = i * track.step / 4, P = (d, dy, v, ao) => [safe(i, s * (l + d)), y + dy, u, v, ao]; return [P(-.06, -.7, 0, .7), P(0, .1, .35, .95), P(.05, h, .1 + h / 2, 1), P(.05, h, .1 + h / 2, 1), P(.5, h, .32 + h / 2, 1), P(.5, h, .32 + h / 2, .8), P(.55, -.7, 0, .7)]; }, T.country.wall, { tint: .25 });
    if (Z.rail?.(s)) for (const h of [.6, 1.05]) strip(a + 4, b - 4, i => { const j = wrap(i), l = safe(i, s * (S[j].half + verge + lean[s][j] + Z.rail(s))), y = bankH[s][j] + h + .1 - Math.min(8, Math.max(0, bankH[s][j] - 5.8) * 4), u = i * track.step / 3; return [[l, y, u, .1], [l, y + .15, u, .2], [l + s * .06, y + .15, u, .24]]; }, T.bark, { tint: .3 });
  }

  // terreno lontano: griglia che parte dalla cima delle sponde
  const B = 190, xs = S.map(p => p.x), zs = S.map(p => p.z), minX = Math.min(...xs) - B, maxX = Math.max(...xs) + B, minZ = Math.min(...zs) - B, maxZ = Math.max(...zs) + B;
  const cell = 7, nx = Math.ceil((maxX - minX) / cell), nz = Math.ceil((maxZ - minZ) / cell), H = [], near = [], tp = [], tu = [], tc = [], ti = [];
  const info = (x, z) => { let bd = 1e9, b = 0; for (let k = 0; k < N; k += 2) { const d = (S[k].x - x) ** 2 + (S[k].z - z) ** 2; if (d < bd) { bd = d; b = k; } } const p = S[b], s = (x - p.x) * -p.tz + (z - p.z) * p.tx >= 0 ? 1 : -1; return { b, s, out: Math.sqrt(bd) - p.half - verge }; };
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const x = minX + i * cell, z = minZ + j * cell, q = info(x, z), p = S[q.b], Z = ZONES[p.zone], l = lean[q.s][q.b], far = Math.max(0, q.out - 22);
    let h = q.out < l + 7.5 ? Math.min(p.base, p.y) - 4 : p.base + bankH[q.s][q.b] - Math.max(0, p.base - p.y) - .6 + Math.min(1, far / 40) * 3.5 * (1 + wave(x, z)) + Math.max(0, q.out - 60) / 100 * Z.rise * (.8 + .4 * wave(z, x));
    const w = q.s < 0 ? sea[q.b] : 0; if (w > 0) h += (SEA - 7 - h) * Math.min(1, w * 1.2) * Math.min(1, Math.max(0, q.out - 3) / 6);
    if (Z.lava && q.s < 0) { const k = Math.min(1, Math.max(0, -bankH[-1][q.b] / 1.8)); h += (p.base - 9 - h) * k * Math.min(1, Math.max(0, q.out - 2) / 4) * Math.max(0, Math.min(1, (46 - q.out) / 12)); }
    if (p.zone === 'risaia' && q.s < 0 && q.out < 56) h = Math.min(h, p.base + bankH[-1][q.b] - 2);
    if (Z.gorge && q.s < 0) h = q.out < 3 ? h : q.out < 76 ? p.base - 48 : p.base + 11 + wave(x, z) * 2.5 + Math.min(1, (q.out - 76) / 60) * 14 * (1 + wave(z * .7, x * .7));
    H.push(h); near.push(q); tp.push(x, h, z); tu.push(x / 8, z / 8); const f = .86 + .16 * wave(x * 2, z * 2); tc.push(Z.land[0] * f, Z.land[1] * f, Z.land[2] * f);
  }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const o = j * (nx + 1) + i; ti.push(o, o + nx + 1, o + 1, o + 1, o + nx + 1, o + nx + 2); }
  const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.Float32BufferAttribute(tp, 3)); tg.setAttribute('uv', new THREE.Float32BufferAttribute(tu, 2)); tg.setAttribute('color', new THREE.Float32BufferAttribute(tc, 3)); tg.setIndex(ti); tg.computeVertexNormals();
  const land = new THREE.Mesh(tg, std({ ...T.land, roughness: 1, vertexColors: true }, { rough: true, ground: 1.4, macro: .5 })); land.receiveShadow = true; scene.add(land);
  const gridY = (x, z) => { const u = (x - minX) / cell, v = (z - minZ) / cell, i = Math.max(0, Math.min(nx - 1, u | 0)), j = Math.max(0, Math.min(nz - 1, v | 0)), a = u - i, b = v - j, h = (p, q) => H[(j + q) * (nx + 1) + i + p]; return (h(0, 0) * (1 - a) + h(1, 0) * a) * (1 - b) + (h(0, 1) * (1 - a) + h(1, 1) * a) * b; };

  // --- piante, tronchi e massi: più fitti vicino alla strada
  // --- borgo: case e fienili dietro ai muri della campagna, uno ogni novanta metri circa
  const busy = [];
  for (let i = 14, n = 0; i < N - 10; i++) {
    const z = S[i].zone, first = kS[i] > .008 ? -1 : kS[i] < -.008 ? 1 : n % 2 ? -1 : 1, kind = ZONES[z].homes[n % ZONES[z].homes.length], { w, d } = building.size[kind]; if (S[wrap(i + 12)].zone !== z || S[wrap(i - 12)].zone !== z || covered(i, 14) || leapAt(i) || (z === 'porto' || z === 'molo')) continue;
    for (const s of [first, -first]) {
      const h = bankH[s][i], e = Math.ceil(w / 2 / track.step) + 1; if (h < 0 || h > 5.6 || Math.abs(bankH[s][wrap(i + e)] - h) > 1.1 || Math.abs(bankH[s][wrap(i - e)] - h) > 1.1) continue; const out = lean[s][i] + 2.2 + d / 2, lat = s * (S[i].half + verge + out), [x, , z] = at(i, lat);
      if ([[-1, -1], [1, -1], [-1, 1], [1, 1]].some(([a, b]) => { const p = S[i], q = info(x + p.tx * a * w / 2 - p.tz * b * d / 2, z + p.tz * a * w / 2 + p.tx * b * d / 2); return q.out < lean[q.s][q.b] + 1.2; })) continue;
      const g = building(kind, T, n, night || track.def.wet > .5); g.position.set(x, S[i].y + h + .05, z); g.rotation.y = Math.atan2(s * S[i].tz, -s * S[i].tx); scene.add(g); busy.push([x, z, Math.hypot(w, d) / 2 + 1.2]); n++; i += n % 2 ? 30 : 46; break;
    }
  }
  const L = { giant: [], poplar: [], cypress: [], cope: [], fir: [], snowFir: [], oak: [], autumn: [], olive: [], pine: [], bush: [], dry: [], cactus: [], canopy: [], trunk: [], rock: [], snowRock: [], bamboo: [], basalt: [], burnt: [], grass: [] };
  const own = [], paint = (w, h, fn) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; own.push(t); return t; };
  const place = scenery({ scene, track, T, S, N, at, info, bankH, lean, safe, strip, L, busy, leapAt, ZONES, SEA, night, small, env, paint });
  const put = (kind, i, s, out, size, dy = 0) => {
    if (bankH[s][i] < -.6 || (out < lean[s][i] + 15 && covered(i, 7))) return false; const w = S[i].half + verge, lat = s * (w + out); if (Math.abs(safe(i, lat)) < Math.abs(lat) - .1) return false;
    const [x, , z] = at(i, lat); if (busy.some(b => (b[0] - x) ** 2 + (b[1] - z) ** 2 < (b[2] + (size > 5 ? size * .16 : 0)) ** 2)) return false; const q = info(x, z); if (q.out < Math.min(out, 1.5) - .8) return false;
    const l = lean[s][i], t = Math.max(0, Math.min(1, out / Math.max(l, .1))), y = out < l + 6 ? (out < l + 1 ? S[i].y : Math.min(S[i].y, S[i].base + .2)) + bankH[s][i] * t : Math.max(gridY(x, z), S[i].base + (out < l + 12 ? bankH[s][i] - 1.2 : -9)), wall = S[q.b].y + bankH[q.s][q.b]; if (size > 3 && bankH[q.s][q.b] > 6 && y + size * .3 < wall && q.out < lean[q.s][q.b] + 5 + size * .7) return false; // chioma che spunterebbe dalla parete di roccia
    L[kind].push([x, y + dy, z, size]); return [x, y, z];
  };
  for (let n = 0; n < 5200; n++) {
    const i = rnd() * N | 0, s = rnd() < .5 ? -1 : 1, z = S[i].zone, r = rnd(), low = bankH[s][i] < 6, l = lean[s][i], o = l + .5 + rnd() ** 2 * 70;
    if (z === 'gola' && s < 0 && o > l + 4) continue; if (z === 'canyon' || z === 'gola') { if (low ? r < .15 : r < .08) put(rnd() < .55 ? 'cactus' : 'dry', i, s, low ? l * .7 + rnd() ** 2 * 40 : o, 0, 0) && (() => { const a = L.cactus.at(-1), b = L.dry.at(-1); if (a && !a[3]) a[3] = 4 + rnd() * 4; if (b && !b[3]) b[3] = 1.6 + rnd() * 1.8; })(); else if (r > .93) put('rock', i, s, low ? o : rnd() * .5 - .5, .5 + rnd() * (low ? 1.6 : .8)); }
    else if (z === 'bosco') { if (r < .42) { const d = 1.8 + rnd() ** 1.6 * 55, size = .9 + rnd() * .9, p = put('trunk', i, s, d, size, -1.5); if (p) for (let k = 0; k < 3; k++) L.canopy.push([p[0] + (rnd() - .5) * 7 * (k ? 1 : 0), p[1] + (k ? 13 + rnd() * 9 : 24.5), p[2] + (rnd() - .5) * 7 * (k ? 1 : 0), 11 + rnd() * 6]); } else if (r < .62) put('bush', i, s, l * .5 + rnd() * 25, 1.8 + rnd() * 2); else if (r < .7) put('fir', i, s, 5 + rnd() * 40, 9 + rnd() * 8); }
    else if (z === 'neve') { if (r < .55) put('snowFir', i, s, l + 1.5 + rnd() ** 1.7 * 90, 8 + rnd() * 10); else if (r > .95) put('snowRock', i, s, o, .7 + rnd() * 1.6); }
    else if (z === 'macchia' || z === 'mare') { if (r < .10) put('olive', i, s, l + 1.5 + rnd() ** 1.4 * 70, 5 + rnd() * 3.5); else if (r < .19) put('pine', i, s, l + 2.5 + rnd() ** 1.3 * 80, 10 + rnd() * 6); else if (r < .46) put(rnd() < .7 ? 'bush' : 'dry', i, s, l * .8 + .5 + rnd() ** 1.8 * 60, 1.4 + rnd() * 2.2); else if (r > .955) put('rock', i, s, o, .5 + rnd() * 1.4); }
    else if (z === 'risaia') { if (s < 0) continue; if (r < .16) put('bamboo', i, s, l + 2 + rnd() ** 1.4 * 60, 9 + rnd() * 6); else if (r < .21) put('oak', i, s, l + 12 + rnd() * 70, 7 + rnd() * 6); else if (r < .36) put('bush', i, s, l + .6 + rnd() ** 2 * 50, 1.5 + rnd() * 2); }
    else if (z === 'vulcano') { if (r < .05) put('burnt', i, s, l + 2 + rnd() ** 1.4 * 70, 6 + rnd() * 6); else if (r < .09) put('basalt', i, s, l + 3 + rnd() * 60, 4 + rnd() * 8); else if (r > .86) put('rock', i, s, o, .5 + rnd() * 1.9); }
    else if (z === 'porto' || z === 'molo') continue;
    else if ([1, 2, 3, 4].some(k => S[wrap(i + k * 8)].zone !== z || S[wrap(i - k * 8)].zone !== z)) continue; else if (r < .13) put(rnd() < .9 ? 'oak' : 'autumn', i, s, l + 14 + rnd() ** 1.3 * 85, 8 + rnd() * 7); else if (r < .34) put('bush', i, s, l + .6 + rnd() ** 2 * 60, 1.6 + rnd() * 2.2); else if (r > .97) put('rock', i, s, o, .5 + rnd());
  }
  // alberi grandi a ridosso delle sponde, che chiudono la strada ai lati, e pietre di colmo sui muri
  for (const s of [-1, 1]) for (let i = s > 0 ? 3 : 8; i < N; ) { const Z = ZONES[S[i].zone]; if (bankH[s][i] < 7 && rnd() > .16) { let r = rnd(); const [kind, , d, h, v] = Z.near.find(k => (r -= k[1]) < 0) || Z.near[0]; put(kind, i, s, lean[s][i] + d + rnd() ** 1.5 * 6, h + rnd() * v, -.2); } i += Z.step + (rnd() * 6 | 0); }
  for (const [a, b, p] of runs(p => p.zone)) for (const s of [-1, 1]) if (ZONES[p.zone].wall?.(s)) { const gap = small ? .74 : .46; for (let d = a * track.step + .3; d < b * track.step - .3; d += gap) { const f = d / track.step, i = Math.floor(f), t = f - i, P = i => { const j = wrap(i); return at(i, safe(i, s * (S[j].half + verge + lean[s][j] + .575)), bankH[s][j] + wallH(i, a, b, s)); }, A = P(i), B = P(i + 1), r = jit(d, s); if (r < .035) continue; L.cope.push([A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t + .04 + r * .03, A[2] + (B[2] - A[2]) * t, .8 + r * .55, gap, Math.atan2(-(B[2] - A[2]), B[0] - A[0]) + (r - .5) * .16]); } }
  // erba fitta accanto alla strada, pneumatici all'esterno delle curve, pali della staccionata
  Object.assign(L, { straw: [], stem: [], tyres: [], post: [], stake: [], folk: [] }); const keep = L => small ? L.filter((_, i) => i % 5 < 3) : L;
  for (let n = 0; n < (small ? 5200 : 13000); n++) { const i = rnd() * N | 0, s = rnd() < .5 ? -1 : 1, z = S[i].zone, H = bankH[s][i]; if (z === 'neve' || ((z === 'canyon' || z === 'gola') && H > 6) || z === 'porto' || z === 'molo' || (z === 'vulcano' && rnd() < .8)) continue; put(z === 'canyon' || z === 'gola' || z === 'vulcano' || z === 'mare' || (z === 'macchia' && rnd() < .7) ? 'straw' : 'grass', i, s, rnd() ** 1.6 * (lean[s][i] + 9) - .7, .38 + rnd() * .55, -.04); }
  for (const k of ['fir', 'snowFir', 'oak', 'autumn', 'olive', 'pine', 'bush', 'dry', 'canopy']) L[k] = keep(L[k]);
  const limbs = [...L.giant, ...L.oak, ...L.autumn, ...L.poplar.map(p => [p[0], p[1], p[2], p[3] * .7])]; for (const k of ['fir', 'snowFir']) for (const [x, y, z, h] of L[k]) L.stem.push([x, y - .3, z, h * .9]); for (const [x, y, z, h] of L.olive) L.stem.push([x, y - .3, z, h * .6, 2.6]); for (const [x, y, z, h] of L.pine) L.stem.push([x, y - .3, z, h * .9, 1.15]);
  for (let i = 0; i < N; i += 2) { const k = kS[i], s = k > 0 ? -1 : 1; if (S[i].cave) continue; if ((night || S[i].zone === 'neve') && i % 8 === 0) for (const e of [-1, 1]) { const [x, y, z] = at(i, e * (S[i].half + verge - .55)); L.stake.push([x, y, z, 1]); } if (Math.abs(k) > .019 && bankH[s][i] < 6) { const [x, y, z] = at(i, s * (S[i].half + verge - .3)); L.tyres.push([x, y, z, 1]); } for (const e of [-1, 1]) { const r = ZONES[S[i].zone].rail?.(e); if (r && bankH[e][i] < 5.8) { const [x, y, z] = at(i, safe(i, e * (S[i].half + verge + lean[e][i] + r + .05)), bankH[e][i] - .3); L.post.push([x, y, z, 1]); } } }
  // pubblico a gruppi: all'esterno delle curve, vicino al traguardo e dove si salta
  for (let i = 0; i < N; i += 7) for (const s of [-1, 1]) { const turn = Math.abs(kS[i]) > .013 && s * kS[i] < 0, near = Math.min(i, N - i) < 16 || track.ramps.concat(track.leaps.map(j => ({ s0: j.s0 + j.up + j.gap })), track.def.bumps.map(b => ({ s0: b.at * track.length }))).some(r => Math.abs(i * track.step - r.s0 - 14) < 22); if (bankH[s][i] > 5.5 || bankH[s][i] < -.6 || !(turn || near) || rnd() < .25) continue;
    for (let n = 5 + (rnd() * 7 | 0); n--;) { const j = wrap(i + (rnd() * 9 | 0) - 4); if (bankH[s][j] > 5.5) continue; if (put('folk', j, s, lean[s][j] + .9 + rnd() ** 1.5 * 3.4, .92 + rnd() * .16, -.05)) L.folk.at(-1).push(0, Math.atan2(s * S[j].tz, -s * S[j].tx) + (rnd() - .5) * .9); } }
  // le piante sono divise in riquadri: si disegnano solo quelli davanti alla telecamera e abbastanza vicini
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = new V3(0, 1, 0), C = new THREE.Color(), tiles = [];
  const inst = (geo, mat, list, { size = s => new V3(s, s, s), far = 900, tile = 130, vary = .3, tints = null } = {}) => {
    const groups = new Map(); list.forEach(p => { const k = Math.floor(p[0] / tile) + ',' + Math.floor(p[2] / tile); (groups.get(k) || groups.set(k, []).get(k)).push(p); });
    for (const g of groups.values()) { const m = new THREE.InstancedMesh(geo, mat, g.length); g.forEach((p, i) => { m.setMatrixAt(i, M.compose(new V3(p[0], p[1], p[2]), Q.setFromAxisAngle(UP, p[5] ?? jit(p[0], p[2]) * 6.283), size(p[3], p[4]))); m.setColorAt(i, tints ? C.set(tints[jit(p[2], p[0]) * tints.length | 0]) : C.setScalar(1 - vary / 2 + jit(p[2], p[0]) * vary)); }); m.receiveShadow = false; m.computeBoundingSphere(); scene.add(m); tiles.push({ m, far, c: m.boundingSphere.center, r: m.boundingSphere.radius }); }
  };
  { const list = L.bamboo; if (list.length) inst(plants.poplar(small ? .5 : .9), leafy(T.olive), list, { size: s => new V3(s * .62, s * 1.02, s * .62), tints: ['#c6e06a', '#a9cf5a', '#dbe67e'] }); } place.draw((g, m, l, o) => l.length && inst(g, m, l, o));
  const F = small ? .7 : 1, fir = plants.fir(small ? 9 : 12), crown = plants.crown(small ? 16 : 26), shrub = plants.shrub(small ? 6 : 9), tuft = plants.tuft();
  inst(fir, leafy(T.fir), L.fir); inst(fir, leafy(T.snowFir), L.snowFir); const bough = plants.giant(small ? .4 : .75); inst(bough, leafy(T.oak), L.oak); inst(bough, leafy(T.autumn), L.autumn); inst(crown, leafy(T.olive), L.olive); inst(plants.umbrella(small ? 14 : 24), leafy(T.pine), L.pine); inst(shrub, leafy(T.bush), L.bush, { far: 330 * F }); inst(shrub, leafy(T.dry), L.dry, { far: 330 * F }); inst(plants.canopy(small ? 8 : 13), leafy(T.canopy), L.canopy);
  const lush = ['#c8d2a4', '#aebd86', '#d6cf98', '#93a878', '#b9c690']; inst(plants.giant(small ? .6 : 1.25), leafy(T.oak), L.giant, { tints: lush }); const spire = plants.poplar(small ? .6 : 1.2); inst(spire, leafy(T.oak), L.poplar, { tints: ['#cfd07a', '#b7c46c', '#d8cf80'] }); inst(spire, leafy(T.oak), L.cypress, { size: s => new V3(s * .62, s, s * .62), tints: ['#5f7a56', '#6b8560', '#54704f'] }); if (limbs.length) inst(plants.limbs(), std({ vertexColors: true, roughness: 1 }), limbs, { far: 330 }); if (L.cope.length) inst(plants.coping(), std({ ...T.country.wall, roughness: 1 }, { rough: true }), L.cope, { size: (r, g) => new V3(g * 1.12, .2 * r, .62), far: 120 * F, tile: 45, vary: .5 });
  inst(tuft, leafy(T.grass, 'grass'), L.grass, { far: 95 * F, tile: 45 }); inst(tuft, leafy(T.straw, 'grass'), L.straw, { far: 95 * F, tile: 45 });
  const wood = std({ ...T.bark, roughness: 1 }, { rough: true }); inst(plants.trunk(), wood, L.trunk, { size: s => new V3(s, 1, s), vary: .4 }); inst(new THREE.CylinderGeometry(.012, .034, 1, 6, 1, true).translate(0, .5, 0), wood, L.stem, { size: (h, f = 1) => new V3(h * f, h, h * f), far: 330 }); inst(new THREE.CylinderGeometry(.07, .08, 1.6, 6).translate(0, .8, 0), wood, L.post, { far: 260 });
  inst(plants.cactus(), std({ color: 0x4b5c33, roughness: .8, vertexColors: true }), L.cactus, { far: 420 });
  const stones = plants.boulder(); inst(stones, std({ ...(S[0].zone === 'vulcano' ? T.cliff('vulcano') : hasSea ? T.cliff('mare') : T.cliff(S[0].zone === 'gola' ? 'gola' : 'canyon')), roughness: 1 }, { rough: true, macro: .4 }), L.rock, { far: 420 }); if (L.snowRock.length) inst(stones, std({ ...T.cliff('neve'), roughness: 1 }, { rough: true, snow: 1 }), L.snowRock, { far: 420 }); inst(plants.tyres(), std({ vertexColors: true, roughness: .8 }), L.tyres, { far: 260 });
  { const [pole, band] = plants.stake(); inst(pole, std({ vertexColors: true, roughness: .8 }), L.stake, { far: 200 }); inst(band, new THREE.MeshBasicMaterial({ color: night ? new THREE.Color(3.2, .9, .12) : new THREE.Color(.9, .22, .05) }), L.stake, { far: 240, vary: 0 }); } // paletti che segnano il bordo sulla neve e di notte
  const [shirt, rest] = plants.person(); inst(shirt, std({ roughness: .85, side: THREE.DoubleSide }, { wind: 'folk' }), L.folk, { far: 230 * F, tints: ['#c4301c', '#e8b21a', '#1f5fa8', '#e9e6dc', '#2c7a45', '#e2641c', '#33363c', '#7b3f98', '#4fa3b8'] }); inst(rest, std({ vertexColors: true, roughness: .85 }, { wind: 'folk' }), L.folk, { far: 230 * F, tints: ['#ffffff', '#c99a78', '#8a5d42', '#f2d2b8'] });


  // --- insegne inventate, cartelli e traguardo
  const board = (text, bg, fg, wm, hm) => new THREE.Mesh(new THREE.PlaneGeometry(wm, hm), std({ side: THREE.DoubleSide, roughness: .55, map: paint(512, Math.round(512 * hm / wm), (g, w, h) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = fg; g.font = `${h * .78}px "Racing Sans One",Impact,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, h * .54, w * .92); }) }));
  const face3 = (mesh, i, lat, y, turn = 0) => { const p = S[wrap(i)], [a, b, c] = at(i, lat, y); mesh.position.set(a, b, c); mesh.rotation.y = Math.atan2(-p.tx, -p.tz) + turn; scene.add(mesh); };
  const ads = [['FORGE', '#f2c21a', '#16222c'], ['POLVERE', '#c9361e', '#fff3dc'], ['MULO GOMME', '#0d5c63', '#fff3dc'], ['OLIO VESPRO', '#f4efe2', '#0d5c63']];
  for (let n = 0; n < 10; n++) { const i = 6 + n * 4, s = n % 2 ? 1 : -1, w = S[i].half + verge; const m = board(...ads[n % 4], 6, 1.1); face3(m, i, s * (w - .35), .62); m.rotation.y = Math.atan2(s * S[i].tz, -s * S[i].tx); }
  for (const [spots, text] of [[[...track.ramps, ...track.leaps].map(r => r.at), 'SALTO'], [track.def.bumps.map(b => b.at), 'DOSSO'], [track.def.rocks.map(b => b.at), 'MASSI']]) for (const a of spots) { const i = Math.round((a * track.length - 48) / track.step), w = S[wrap(i)].half + verge - .7, d = board(text, '#f2c21a', '#16222c', 2.6, 1); face3(d, i, w, 1.9); const post = new THREE.Mesh(new THREE.BoxGeometry(.14, 2, .14), std({ color: 0x5a5148 })); face3(post, i, w, .9); }
  const arch = new THREE.Group(), steel = std({ color: 0x59636c, metalness: .7, roughness: .38, envMap: env }), w0 = S[0].half + 2, sign = board('FORGE RALLY', '#c9361e', '#fff3dc', 15, 2.4);
  const bar = (w, h, d, x, y, z = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), steel); m.position.set(x, y, z); m.castShadow = true; arch.add(m); };
  sign.position.set(0, 7.2, -.6); sign.rotation.y = Math.PI; arch.add(sign); const rear = sign.clone(); rear.position.z = -.4; rear.rotation.y = 0; arch.add(rear); for (const s of [-1, 1]) { bar(.35, 9, .35, s * w0, 4.5, -.5); bar(.35, 9, .35, s * w0, 4.5, .5); } bar(w0 * 2, .3, .3, 0, 8.7, -.5); bar(w0 * 2, .3, .3, 0, 5.8, -.5); bar(w0 * 2, .3, .3, 0, 8.7, .5); bar(w0 * 2, .3, .3, 0, 5.8, .5);
  arch.position.set(S[0].x, S[0].y, S[0].z); arch.rotation.y = Math.atan2(S[0].tx, S[0].tz); scene.add(arch); if (night) for (const x of [-7, -3.5, 0, 3.5, 7]) { const m = new THREE.Mesh(new THREE.SphereGeometry(.22, 10, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 7.4, 4.6) })); m.position.set(x, 5.5, -.5); arch.add(m); }
  const line = new THREE.Mesh(new THREE.PlaneGeometry(S[0].half * 2, 2).rotateX(-Math.PI / 2), std({ transparent: true, opacity: .82, polygonOffset: true, polygonOffsetFactor: -2, map: paint(288, 32, (g, w, h) => { for (let x = 0; x < 18; x++) for (let y = 0; y < 2; y++) { g.fillStyle = (x + y) % 2 ? '#26221f' : '#f3ecdf'; g.fillRect(x * 16, y * 16, 16, 16); } }) })); line.position.set(S[0].x, S[0].y + .04, S[0].z); line.rotation.y = arch.rotation.y; line.receiveShadow = true; scene.add(line);

  // gallerie: volta con lampade, collina sopra e due portali in pietra
  for (const t of track.tunnels) {
    const zone = S[wrap(t.a)].zone, W = (i, s) => S[wrap(i)].half + verge + lean[s][wrap(i)] + 13, wall = i => S[wrap(i)].half + verge - .02, vault = i => { const w = wall(i), p = [[-w, -.3], [-w, 1.6], [-w, 3.2]]; for (let k = 1; k < 10; k++) { const a = Math.PI * (1 - k / 10); p.push([Math.cos(a) * w, 3.2 + Math.sin(a) * 3.5]); } return [...p, [w, 3.2], [w, 1.6], [w, -.3]]; };
    strip(t.a, t.b, i => { let u = 0, was = null; const lum = inside(i); return vault(i).map(([x, y], k) => { if (was) u += Math.hypot(x - was[0], y - was[1]); was = [x, y]; const top = Math.max(0, y - 3) / 3.7; return [x, y, i * track.step / 6, u / 6, lum.map(q => q * (.62 + .5 * top))]; }); }, T.stone, { tint: .1, mat: { color: 0xd8d2c6 } });
    const hill = (i, n = 14) => Array.from({ length: n + 1 }, (_, k) => { const x = k / n * 2 - 1, s = x < 0 ? -1 : 1, j = wrap(i), edge = bankH[s][j] < 0 ? bankH[s][j] : bankH[s][j] - 1, c = Math.cos(x * Math.PI / 2) ** .55, y = edge + (12.5 + 1.5 * soft(i / 7, 3) - edge) * c + (soft(i / 5, k * 1.7) - .5) * 2.2 * c; return [safe(i, x * W(i, s)), y]; });
    strip(t.a, t.b, i => hill(i).map(([x, y], k) => [x, y, i * track.step / ZONES[zone].tile, k * 3 / ZONES[zone].tile]), T.cliff(zone), { tint: .3, fx: { snow: zone === 'neve' ? 1 : 0, macro: .5 } });
    for (const [i, off] of [[t.a, -.04], [t.b, .04]]) {
      const rim = hill(i).map(([x, y]) => [x, y + .5]), sh = new THREE.Shape(rim.map(([x, y]) => new THREE.Vector2(x, y))), hole = new THREE.Path(vault(i).map(([x, y]) => new THREE.Vector2(x, y))); const first = rim[0], end = rim.at(-1); sh.lineTo(end[0], -4); sh.lineTo(first[0], -4); sh.closePath(); sh.holes.push(hole);
      const face = (shape, d, mat) => { const g = new THREE.ShapeGeometry(shape), p = g.attributes.position, uv = g.attributes.uv, q = S[wrap(i)]; for (let k = 0; k < p.count; k++) { const x = p.getX(k), y = p.getY(k), [a, b, c] = at(i, x, y); uv.setXY(k, x / 7, y / 7); p.setXYZ(k, a + q.tx * d, b, c + q.tz * d); } g.computeVertexNormals(); const m = new THREE.Mesh(g, mat); m.receiveShadow = true; scene.add(m); };
      face(sh, off, std({ ...T.cliff(zone), roughness: 1, side: THREE.DoubleSide }, { rough: true, macro: .4, snow: zone === 'neve' ? .8 : 0 }));
      const ring = new THREE.Shape(vault(i).map(([x, y]) => new THREE.Vector2(x * 1.10, y > 3.1 ? 3.2 + (y - 3.2) * 1.22 : y))); ring.holes.push(hole); face(ring, off * 4, std({ ...T.stone, color: 0xe8e0d0, roughness: 1, side: THREE.DoubleSide }, { rough: true }));
    }
    const lampG = new THREE.BoxGeometry(1.5, .10, .34), lampM = new THREE.MeshBasicMaterial({ color: new THREE.Color(6.5, 4.3, 1.9) }); for (let i = t.a + 6; i < t.b - 1; i += 6) face3(new THREE.Mesh(lampG, lampM), i, 0, 6.62);
    const d = board('GALLERIA', '#f2c21a', '#16222c', 2.6, .9); face3(d, t.a - 14, S[wrap(t.a - 14)].half + verge - .7, 1.9); const post = new THREE.Mesh(new THREE.BoxGeometry(.14, 2, .14), std({ color: 0x5a5148 })); face3(post, t.a - 14, S[wrap(t.a - 14)].half + verge - .7, .9);
  }
  // mare, con il faro sullo scoglio e qualche vela al largo
  if (hasSea) {
    const water = new THREE.Mesh(new THREE.PlaneGeometry(2600, 2600).rotateX(-Math.PI / 2), std({ color: 0x0b4a5e, roughness: .08, envMap: env, envMapIntensity: .9 }, { wet: 'mare' })); water.position.set((minX + maxX) / 2, SEA, (minZ + maxZ) / 2); scene.add(water);
    const coast = S.map((p, i) => i).filter(i => sea[i] > .98), off = (i, d) => { const [x, , z] = at(i, -(S[i].half + verge + d)); return [x, SEA, z]; }, far = (x, z) => info(x, z).out;
    const M = o => std({ roughness: .7, ...o }), solid = (g, m, x, y, z, r = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.rotation.y = r; scene.add(o); return o; }, [lx, , lz] = off(coast[coast.length * .30 | 0], 62);
    const isle = solid(plants.boulder(), std({ ...T.cliff('mare'), roughness: 1 }, { rough: true }), lx, SEA + .5, lz); isle.scale.set(17, 8, 15);
    const tower = plants.join([...[0, 1, 2, 3, 4].map(k => [new THREE.CylinderGeometry(2.5 - k * .24 - .24, 2.5 - k * .24, 4, 20).translate(0, 2 + k * 4, 0), k % 2 ? 0xc22d1a : 0xf6f0e4]), [new THREE.CylinderGeometry(2.1, 2.1, .35, 20).translate(0, 20.1, 0), 0x2b3036], [new THREE.CylinderGeometry(1.75, 1.75, .3, 16).translate(0, 22.6, 0), 0xc22d1a], [new THREE.ConeGeometry(1.8, 1.5, 16).translate(0, 23.5, 0), 0xc22d1a], [new THREE.BoxGeometry(6, 3.4, 4.6).translate(4.2, 1.7, 0), 0xf6f0e4], [new THREE.BoxGeometry(6.6, .4, 5.2).translate(4.2, 3.5, 0), 0xb0563a]]); solid(tower, M({ vertexColors: true }), lx, SEA + 6.2, lz, 1.2); solid(new THREE.CylinderGeometry(1.05, 1.05, 2.1, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 4.2, 2.4) }), lx, SEA + 6.2 + 21.4, lz);
    const boat = plants.join([[new THREE.SphereGeometry(1, 12, 6, 0, 6.3, 1.57, 1.57).scale(1.3, 1.1, 4.2).translate(0, .7, 0), 0xf4f1ea], [new THREE.CylinderGeometry(.06, .08, 11, 6).translate(0, 6, .4), 0xd8d2c4], [new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([.05, 1.4, .2, .05, 11, .3, .5, 1.6, -3.8], 3)), 0xffffff], [new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([.05, 1.3, 3.9, .05, 10, .5, .4, 1.4, .7], 3)), 0xffffff]].map(([g, c]) => { if (!g.attributes.normal) g.computeVertexNormals(); return [g, c]; })), bm = M({ vertexColors: true, side: THREE.DoubleSide });
    for (let n = 0, k = 0; n < 40 && k < 8 && S[0].zone !== 'molo'; n++) { const [x, y, z] = off(coast[rnd() * coast.length | 0], 90 + rnd() * 170); if (far(x, z) > 75) { solid(boat, bm, x, y, z, rnd() * 6.28); k++; } }
  }

  // salti a tutta larghezza: assi a strisce sul labbro e, se c'è il fosso, anche sul bordo opposto; due stendardi ai lati
  if (track.leaps.length) {
    const stripes = paint(512, 32, (g, w, h) => { for (let x = 0; x < 16; x++) { g.fillStyle = x % 2 ? '#f4efe2' : '#c9361e'; g.fillRect(x * 32, 0, 32, h); } g.fillStyle = 'rgba(60,35,15,.28)'; for (let k = 0; k < 90; k++) g.fillRect(rnd() * w, rnd() * h, 6 + rnd() * 40, 1.5); g.fillRect(0, h - 3, w, 3); }), mat = std({ map: stripes, roughness: .75, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), cloth = [['#c9361e', '#f4efe2'], ['#f2c21a', '#16222c']], pole = std({ color: 0xe8e4da, roughness: .5 });
    track.leaps.forEach((j, n) => {
      const P = (d, lat, y) => { const f = (j.s0 + d) / track.step, i = Math.floor(f), t = f - i, a = at(i, lat), b = at(i + 1, lat); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t + y, a[2] + (b[2] - a[2]) * t]; };
      for (const [a, b] of j.gap ? [[j.up - 1.7, j.up], [j.up + j.gap, j.up + j.gap + 1.7]] : [[j.up - 1.7, j.up]]) { const w = S[wrap(Math.round((j.s0 + a) / track.step))].half + .3, g = new THREE.BufferGeometry(), A = P(a, -w, .05), B = P(a, w, .05), C = P(b, -w, .05), D = P(b, w, .05); g.setAttribute('position', new THREE.Float32BufferAttribute([A, B, C, B, D, C].flat(), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 1, 1, 1, 0, 0, 1, 1, 1, 0, 0, 0], 2)); g.computeVertexNormals(); const m = new THREE.Mesh(g, mat); m.receiveShadow = true; scene.add(m); }
      const i = Math.round((j.s0 + j.up) / track.step), flag = paint(64, 256, (g, w, h) => { const [a, b] = cloth[n % 2]; g.fillStyle = a; g.fillRect(0, 0, w, h); g.fillStyle = b; for (let k = 0; k < 4; k++) { g.beginPath(); g.moveTo(8, 62 + k * 52); g.lineTo(32, 32 + k * 52); g.lineTo(56, 62 + k * 52); g.lineTo(56, 44 + k * 52); g.lineTo(32, 14 + k * 52); g.lineTo(8, 44 + k * 52); g.fill(); } }), fm = std({ map: flag, side: THREE.DoubleSide, roughness: .8 }, { wind: 'folk' });
      for (const s of [-1, 1]) { const x = s * (S[wrap(i)].half + verge - .5); face3(new THREE.Mesh(new THREE.CylinderGeometry(.05, .07, 6, 8), pole), i, x, 2.8); face3(new THREE.Mesh(new THREE.PlaneGeometry(1, 4), fm), i, x - s * .55, 3.6); }
    });
  }

  // rampa di terra con bordo in assi
  for (const r of track.ramps) {
    const P = (d, lat, y) => { const f = (r.s0 + d) / track.step, i = Math.floor(f), t = f - i, a = at(i, lat), b = at(i + 1, lat); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t + y, a[2] + (b[2] - a[2]) * t]; };
    const mesh = (quads, map) => { const pos = [], uv = []; for (const [A, B2, C2, D] of quads) { pos.push(...A, ...B2, ...C2, ...B2, ...D, ...C2); uv.push(0, 0, 1, 0, 0, 1, 1, 0, 1, 1, 0, 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); const m = new THREE.Mesh(g, std({ ...(map.map ? { ...map, roughness: 1 } : { map }), side: THREE.DoubleSide }, { rough: !!map.map })); m.castShadow = m.receiveShadow = true; scene.add(m); };
    const n = 5, top = [], side = [], y = k => r.h * k / n + .03, d = k => r.len * k / n;
    for (let k = 0; k < n; k++) { top.push([P(d(k), r.from, y(k)), P(d(k), r.to, y(k)), P(d(k + 1), r.from, y(k + 1)), P(d(k + 1), r.to, y(k + 1))]); for (const e of [r.from, r.to]) side.push([P(d(k), e, -.1), P(d(k + 1), e, -.1), P(d(k), e, y(k)), P(d(k + 1), e, y(k + 1))]); }
    side.push([P(r.len, r.from, -.1), P(r.len, r.to, -.1), P(r.len, r.from, r.h), P(r.len, r.to, r.h)]);
    mesh(top, T.earth); mesh(side, T.bark); mesh([[P(r.len - .9, r.from, r.h * .945 + .05), P(r.len - .9, r.to, r.h * .945 + .05), P(r.len, r.from, r.h + .05), P(r.len, r.to, r.h + .05)]], paint(64, 16, (g, w, h) => { for (let k = 0; k < 8; k++) { g.fillStyle = k % 2 ? '#f2c21a' : '#2a2521'; g.fillRect(k * 8, 0, 8, h); } }));
  }

  // --- cielo: panorama dipinto attorno alla telecamera
  const dome = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { t: { value: sky }, flash: FLASH }, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform sampler2D t;uniform float flash;varying vec3 d;void main(){vec3 n=normalize(d);gl_FragColor=vec4(textureLod(t,vec2(atan(n.z,n.x)*.15915494+.5,asin(n.y)*.31830989+.5),0.).rgb*(1.+flash*3.5),1.);}' })); dome.frustumCulled = false; dome.renderOrder = 3; dome.material.depthFunc = THREE.LessEqualDepth; scene.add(dome);
  const box = new THREE.Box3(new V3(minX + 60, Math.min(...S.map(p => p.y)) - 6, minZ + 60), new V3(maxX - 60, Math.max(...S.map(p => p.y)) + 42, maxZ - 60));
  const high = (i, s) => S[wrap(i)].y + Math.max(0, bankH[s][wrap(i)]) + 1.5 + place.tall(wrap(i), s);
  return { box, high, lean, inside, dispose() { scene.traverse(o => { if (!o.isMesh && !o.isPoints) return; o.geometry.dispose(); for (const m of [o.material].flat()) m.dispose(); o.dispose?.(); }); own.forEach(t => t.dispose()); scene.removeFromParent(); }, showAll() { for (const t of tiles) t.m.visible = true; }, update(p) { dome.position.copy(p); for (const t of tiles) { const f = t.far + t.r; t.m.visible = (t.c.x - p.x) ** 2 + (t.c.z - p.z) ** 2 < f * f; } } };
}

// Polvere e schizzi: punti sfumati con trasparenza
export function createDust(scene, map, max = 900) {
  const pos = new Float32Array(max * 3), col = new Float32Array(max * 4), size = new Float32Array(max), P = Array.from({ length: max }, () => ({ life: 0 })), g = new THREE.BufferGeometry(), c = new THREE.Color();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('tint', new THREE.BufferAttribute(col, 4)); g.setAttribute('size', new THREE.BufferAttribute(size, 1));
  const m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { map: { value: map }, k: { value: 400 } },
    vertexShader: 'attribute vec4 tint;attribute float size;uniform float k;varying vec4 c;void main(){c=tint;vec4 p=modelViewMatrix*vec4(position,1.);gl_PointSize=size*k/max(.6,-p.z);c.a*=smoothstep(1.3,3.6,-p.z);gl_Position=projectionMatrix*p;}',
    fragmentShader: 'uniform sampler2D map;varying vec4 c;void main(){float a=texture2D(map,gl_PointCoord).a*c.a;if(a<.01)discard;gl_FragColor=vec4(c.rgb,a);\n#include <colorspace_fragment>\n}' }));
  m.frustumCulled = false; m.renderOrder = 5; scene.add(m); let n = 0;
  return {
    dim: new THREE.Color(1, 1, 1), // di notte la polvere non si vede chiara
    setScale(k) { m.material.uniforms.k.value = k; },
    clear() { for (const p of P) p.life = 0; this.update(0); },
    emit(x, y, z, vx, vy, vz, s, life, hex, { alpha = .5, grow = 2.2, heavy = false, glow = false } = {}) { n = (n + 1) % max; P[n] = { x, y, z, vx, vy, vz, s, life, t: life, alpha, grow, heavy }; c.set(hex); glow ? c.multiplyScalar(2.4) : c.multiply(this.dim); /* scintille: brillano anche di notte */ col.set([c.r, c.g, c.b, alpha], n * 4); },
    update(dt) { for (let i = 0; i < max; i++) { const p = P[i]; if (p.life <= 0) { col[i * 4 + 3] = 0; size[i] = 0; continue; } p.life -= dt; const u = Math.max(0, p.life / p.t), f = Math.exp(-(p.heavy ? .5 : 2.6) * dt); p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.vx *= f; p.vz *= f; p.vy = p.heavy ? p.vy - 14 * dt : p.vy * f; pos.set([p.x, p.y, p.z], i * 3); size[i] = p.s * (1 + (1 - u) * p.grow); col[i * 4 + 3] = p.alpha * Math.min(1, u * 1.6); } for (const k of ['position', 'tint', 'size']) g.attributes[k].needsUpdate = true; },
  };
}

// Tracce delle gomme: un anello di rettangoli riusati
export function createSkids(scene, max = 2600) {
  const pos = new Float32Array(max * 12), cs = new Float32Array(max * 16), idx = [], c = new THREE.Color(), g = new THREE.BufferGeometry();
  for (let i = 0; i < max; i++) idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 1, i * 4 + 3, i * 4 + 2);
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(cs, 4)); g.setIndex(idx);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })); m.frustumCulled = false; m.renderOrder = 1; scene.add(m);
  const last = [], tone = { asfalto: 0x17181c, sterrato: 0x5c3a20, fango: 0x241810, neve: 0x7f97ae, bordo: 0x3d3318 }; let n = 0;
  return { dim: new THREE.Color(1, 1, 1), clear() { cs.fill(0); last.length = 0; g.attributes.color.needsUpdate = true; }, mark(w, x, y, z, nx, nz, force, surf) {
    if (force <= 0) { last[w] = null; return; }
    const p = [x - nx * .13, y + .03, z - nz * .13, x + nx * .13, y + .03, z + nz * .13], l = last[w];
    if (l) { if ((l.x - x) ** 2 + (l.z - z) ** 2 < .2) return; pos.set([...l.p, ...p], n * 12); c.set(tone[surf]).multiply(this.dim); for (let k = 0; k < 4; k++) cs.set([c.r, c.g, c.b, k < 2 ? l.f : force], n * 16 + k * 4); n = (n + 1) % max; g.attributes.position.needsUpdate = g.attributes.color.needsUpdate = true; }
    last[w] = { x, z, p, f: force };
  } };
}
