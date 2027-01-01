// Ciò che rende unici i luoghi nuovi: risaie, picchi e lanterne (Valle Giada), lava e vulcano (Bocca Nera), container, gru e navi (Porto Ferro).
// scenery() si chiama prima delle piante, così nulla cresce dentro a un container. Poi draw() monta tutto.
import * as THREE from 'three';
import { std } from './gfx.js';
import { rnd } from './textures.js';
import { join, boulder, giant, limbs } from './plants.js';

const V3 = THREE.Vector3, box = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z), cyl = (a, b, h, x = 0, y = 0, z = 0, n = 10) => new THREE.CylinderGeometry(a, b, h, n).translate(x, y, z);
const glow = (r, g, b) => new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b) });
const PAINT = ['#b23a22', '#1f5f8c', '#c98a1c', '#2f7358', '#8d9499', '#7a2f2a', '#d9d4c6', '#2b4a6b'];

// picco di calcare: una torre di roccia ripida, verde in cima e sulle cenge. Alta uno, larga uno
function pinnacle() {
  const g = new THREE.CylinderGeometry(.20, .5, 1, 18, 12, false).translate(0, .5, 0).toNonIndexed(), p = g.attributes.position, c = [], k = new THREE.Color(); const f = (a, y) => 1 + .16 * Math.sin(a * 3 + y * 5) + .09 * Math.sin(a * 7 - y * 11) + .06 * Math.sin(a * 11 + y * 23);
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), q = f(a, y) * (1 + .35 * Math.sqrt(Math.max(0, 1 - y)) * Math.min(1, y * 4)), dome = y > .999 && Math.hypot(x, z) < .01 ? .09 : 0; p.setXYZ(i, x * q, y + dome, z * q); }
  g.computeVertexNormals(); const n = g.attributes.normal; for (let i = 0; i < p.count; i++) { const y = p.getY(i), a = Math.atan2(p.getZ(i), p.getX(i)), green = Math.max(0, Math.min(1, n.getY(i) * 2.2 + (y > .82 ? .7 : 0) + .75 * Math.sin(a * 4 + y * 17) * Math.sin(y * 29 + a) - .05)); k.setRGB(.85, .83, .76).lerp(new THREE.Color(.16, .30, .09), green); c.push(k.r, k.g, k.b); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 6, u.getY(i) * 5); return g;
}
function culms() { const L = []; for (let i = 0; i < 9; i++) { const a = i * 2.4, r = .05 + .018 * i, h = .78 + (i * 7 % 5) * .05; L.push([cyl(.005, .009, h, 0, h / 2, 0, 5).rotateZ(Math.cos(a) * .10).rotateX(Math.sin(a) * .10).translate(Math.cos(a) * r, 0, Math.sin(a) * r), i % 3 ? 0x8aa04a : 0xb3b45c]); } return join(L); }
function basalt() { const L = []; for (let i = 0; i < 13; i++) { const a = i * 2.4, r = .085 * Math.sqrt(i), h = Math.max(.3, 1 - r * 2.1 - (i * 7 % 5) * .07); L.push([cyl(.088, .088, h + .2, Math.cos(a) * r * 1.7, h / 2 - .1, Math.sin(a) * r * 1.7, 6), [0x5a5557, 0x4a4648, 0x686164][i % 3]]); } return join(L); }

export function scenery({ scene, track, T, S, N, at, info, bankH, lean, safe, strip, L, busy, ZONES, SEA, night, small, env, paint }) {
  const verge = track.def.verge, step = track.step, wrap = i => ((i % N) + N) % N, zones = new Set(S.map(p => p.zone)), has = z => zones.has(z), cave = (i, r) => { for (let k = -r; k <= r; k++) if (S[wrap(i + k)].cave) return true; return false; };
  const edge = (i, s) => S[i].half + verge + lean[s][i], yaw = (i, s) => Math.atan2(s * S[i].tz, -s * S[i].tx), bend = i => Math.max(...[-8, -4, 0, 4, 8].map(k => Math.abs(S[wrap(i + k)].k)));
  const solid = (g, m, x, y, z, r = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.rotation.y = r; scene.add(o); return o; };
  // fin dove ci si può allargare da un lato prima di incontrare un altro tratto di pista
  const reach = (s, max) => { const R = S.map((p, i) => { for (let d = 4; d <= max; d += 3) { const lat = s * (p.half + verge + d); if (safe(i, lat) !== lat) return max; const [x, , z] = at(i, lat), b = info(x, z).b, g = Math.abs(b - i); if (Math.min(g, N - g) * step > 40) return d - 4; } return max; }), low = R.map((_, i) => { let m = max; for (let k = -8; k <= 8; k++) m = Math.min(m, R[wrap(i + k)]); return m; }); return low.map((_, i) => { let t = 0; for (let k = -6; k <= 6; k++) t += low[wrap(i + k)]; return t / 13; }); };
  const spots = (from, gap, ok) => { const o = []; for (let i = from; i < N - 12; i++) if (ok(i)) { o.push(i); i += gap; } return o; }, jobs = [];

  if (has('risaia')) {
    // terrazze allagate a sinistra: acqua ferma che riflette il cielo, arginelli d'erba e file di riso
    const R = reach(-1, 52), LV = 5, e = (i, k) => { const j = wrap(i), a = lean[-1][j] + 3.5; return a + Math.max(.3, R[j] - a) * k / LV; }, lv = (i, k) => bankH[-1][wrap(i)] + .5 + k * .95;
    const P = (i, d, y, v, ao = 1) => [safe(i, -(S[wrap(i)].half + verge + d)), y, i * step / 6, v, ao];
    for (let k = 0; k < LV; k++) {
      strip(0, N, i => [P(i, e(i, k), lv(i, k), 0), P(i, e(i, k + 1), lv(i, k), 1)], {}, { tint: .1, mat: { color: 0x33463f, roughness: .07, envMap: env, envMapIntensity: 1 }, fx: { wet: 'mare' } });
      strip(0, N, i => { const a = e(i, k), y = lv(i, k); return [P(i, a - .45, y - 1.7, 0, .7), P(i, a - .3, y + .2, .3), P(i, a + .35, y + .2, .45), P(i, a + .6, y - .2, .6, .7)]; }, T.cliff('risaia'), { tint: .3 });
    }
    strip(0, N, i => { const a = e(i, LV), y = lv(i, LV - 1); return [P(i, a - .4, y - .2, 0, .8), P(i, a, y + .3, .2), P(i, a + 1, y + .3, .4), P(i, a + 4, y - 7, 2)]; }, T.cliff('risaia'), { tint: .3 });
    for (let n = 0; n < (small ? 3200 : 7500); n++) { const i = rnd() * N | 0, k = Math.min(LV - 1, rnd() ** 1.5 * LV | 0), a = e(i, k), b = e(i, k + 1); if (b - a < 2.5) continue; const row = a + .9 + Math.round(rnd() * (b - a - 1.6) / .8) * .8, [x, , z] = at(i, -(S[i].half + verge + row)); if (safe(i, -(S[i].half + verge + row)) !== -(S[i].half + verge + row)) continue; L.grass.push([x, S[i].y + lv(i, k) - .05, z, .42 + rnd() * .25]); }
    // picchi lontani, a gruppi
    L.peak = []; const xs = S.map(p => p.x), zs = S.map(p => p.z), x0 = Math.min(...xs) - 175, x1 = Math.max(...xs) + 175, z0 = Math.min(...zs) - 175, z1 = Math.max(...zs) + 175;
    for (let n = 0; n < 900 && L.peak.length < 70; n++) { const x = x0 + rnd() * (x1 - x0), z = z0 + rnd() * (z1 - z0), r = 20 + rnd() * 22, q = info(x, z); if (q.out < r * .62 + 46 || L.peak.some(p => (p[0] - x) ** 2 + (p[2] - z) ** 2 < (r * .7) ** 2)) continue; L.peak.push([x, S[q.b].y - 8, z, r * (1.6 + rnd() * 2.1), r * 1.25]); }
    // portali rossi sulla strada e fili di lanterne fra i pali
    const gates = spots(20, 170, i => bend(i) < .006 && !cave(i, 8)).slice(0, 4), strings = spots(34, 24, i => bend(i) < .010 && !cave(i, 6) && !gates.some(g => Math.abs(g - i) < 9)).slice(0, 18); L.lantern = []; L.cord = []; L.mast = [];
    for (const i of gates) for (const s of [-1, 1]) { const [x, , z] = at(i, s * (S[i].half + verge + .5)); busy.push([x, z, 3]); }
    for (const i of strings) { const w = S[i].half + verge + .25, h = 6.6; for (const s of [-1, 1]) { const [x, y, z] = at(i, s * w, -.4); L.mast.push([x, y, z, h + .5]); } for (let k = 0; k < 9; k++) { const t = (k + .5) / 9 * 2 - 1, [x, y, z] = at(i, t * w, h - 1.15 * (1 - t * t)); L.lantern.push([x, y - .42, z, .3]); L.cord.push([x, y, z, w * 2 / 9 * 1.04, Math.atan(2.3 * t / w), Math.atan2(S[i].tz * -1, S[i].tx) + Math.PI / 2]); } }
    jobs.push(inst => {
      inst(pinnacle(), std({ ...T.cliff('neve'), vertexColors: true, roughness: 1, color: 0xffffff }, { rough: true, macro: .5 }), L.peak, { size: (h, r) => new V3(r, h, r), vary: .25 });
      inst(culms(), std({ vertexColors: true, roughness: .7 }, { wind: 'tree' }), L.bamboo, { far: 420 });
      const red = std({ color: 0xb02a18, roughness: .5 }), dark = std({ color: 0x31443f, roughness: .55 }), gold = std({ color: 0xd9a63a, roughness: .4, metalness: .5 });
      for (const i of gates) { const g = new THREE.Group(), w = S[i].half + verge + .5, add = (geo, m) => { const o = new THREE.Mesh(geo, m); o.castShadow = o.receiveShadow = true; g.add(o); };
        for (const s of [-1, 1]) { add(cyl(.42, .48, 9.4, s * w, 4.1, 0, 14), red); add(box(1.5, 1.1, 1.5, s * w, .1, 0), std({ ...T.stone, roughness: 1 }, { rough: true })); } add(box(w * 2 + 2.6, .6, .5, 0, 8.3, 0), red); add(box(w * 2, .45, .4, 0, 6.7, 0), red); add(box(5, 1.15, .24, 0, 7.5, 0), gold);
        const roof = (half, y, d) => { const n = 12, pos = [], q = k => { const t = k / n * 2 - 1; return [t * half, y + Math.abs(t) ** 4 * 1.1]; }; for (let k = 0; k < n; k++) for (const s of [-1, 1]) { const [a, ya] = q(k), [b, yb] = q(k + 1); pos.push(a, ya, s * d, b, yb, s * d, b * .97, yb + 1.15, 0, a, ya, s * d, b * .97, yb + 1.15, 0, a * .97, ya + 1.15, 0); } const r = new THREE.BufferGeometry(); r.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); r.computeVertexNormals(); dark.side = THREE.DoubleSide; add(r, dark); }; roof(w + 2.6, 8.8, 1.9); roof(w * .42, 10.3, 1.6);
        for (const t of [-.62, -.34, .34, .62]) { const o = new THREE.Mesh(new THREE.SphereGeometry(.44, 12, 9).scale(1, 1.15, 1), glow(3.4, .62, .16)); o.position.set(t * w, 5.85, 0); g.add(o); }
        g.position.set(S[i].x, S[i].y, S[i].z); g.rotation.y = Math.atan2(S[i].tx, S[i].tz); scene.add(g); }
      inst(new THREE.SphereGeometry(1, 12, 9).scale(1, 1.15, 1), glow(3, .55, .14), L.lantern, { far: 420, vary: 0 }); inst(cyl(.05, .07, 1, 0, .5, 0, 6), red, L.mast, { size: h => new V3(1.4, h, 1.4), far: 420 });
      const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), c = new THREE.InstancedMesh(box(1, .03, .03), std({ color: 0x2a211c }), L.cord.length); L.cord.forEach((p, k) => c.setMatrixAt(k, M.compose(new V3(p[0], p[1], p[2]), Q.setFromEuler(E.set(0, p[5], p[4], 'YXZ')), new V3(p[3], 1, 1)))); c.frustumCulled = false; scene.add(c);
    });
  }

  if (has('vulcano')) {
    // fiume di lava a sinistra, sotto un parapetto nero: scende insieme alla strada
    const R = reach(-1, 38); strip(0, N, i => { const j = wrap(i), w = S[j].half + verge; return [1.2, .25 * R[j] + 1, .5 * R[j] + 1, .75 * R[j] + 1, R[j] + 1.5].map((d, k) => [safe(i, -(w + d)), -1, k / 4, i * step / 8]); }, {}, { tint: 0, mat: { color: 0x120c0a, roughness: .9 }, fx: { lava: true } });
    for (let a = 0; a < N; a++) { if (bankH[-1][a] > -.4 || S[a].cave) continue; let b = a; while (b < N && bankH[-1][wrap(b)] <= -.4 && !S[wrap(b)].cave) b++; if (b - a > 4) strip(a, b, i => { const w = S[wrap(i)].half + verge, h = .55 * Math.min(1, (i - a) / 3 + .1, (b - i) / 3 + .1), u = i * step / 4; return [[-(w - .1), -.2, u, 0, .7], [-w, h, u, .3], [-(w + .55), h, u, .45], [-(w + .6), -1.8, u, .8]]; }, T.stone, { tint: .2, mat: { color: 0x8a7a76 } }); a = b; }
    jobs.push(inst => {
      inst(basalt(), std({ vertexColors: true, roughness: .8 }, { macro: .4 }), L.basalt, { size: s => new V3(s * .8, s, s * .8), far: 420 }); inst(limbs(), std({ color: 0x6a5f5c, vertexColors: true, roughness: 1 }), L.burnt, { far: 330 });
      // il vulcano, davanti a chi parte: colate accese sui fianchi e fumo in cima
      const xs = S.map(p => p.x), x = (Math.min(...xs) + Math.max(...xs)) / 2 + 70, z = Math.max(...S.map(p => p.z)) + 330, H = 215, g = new THREE.CylinderGeometry(34, 285, H, 72, 30, true), p = g.attributes.position;
      for (let i = 0; i < p.count; i++) { const y = p.getY(i) / H + .5, a = Math.atan2(p.getZ(i), p.getX(i)), q = (1 - y * (1 - y) * 1.15) * (1 + (1 - y) * (.05 * Math.sin(a * 9 + y * 4) + .035 * Math.sin(a * 21 - y * 7)) + y * .06 * Math.sin(a * 5)); p.setX(i, p.getX(i) * q); p.setZ(i, p.getZ(i) * q); if (y > .99) p.setY(i, p.getY(i) + 9 * Math.sin(a * 2 + 1) + 4 * Math.sin(a * 7)); } g.computeVertexNormals();
      solid(g, std({ color: 0x2b2224, roughness: 1, side: THREE.DoubleSide }, { lava: 'cone', macro: .5 }), x, H / 2 - 18, z); solid(new THREE.CircleGeometry(33, 32).rotateX(-Math.PI / 2), glow(7, 2.1, .4), x, H - 30, z);
      const pos = [], al = [], F = new THREE.BufferGeometry(); for (let k = 0; k < 70; k++) { const t = (k + rnd()) / 70, r = 14 + t * 60; pos.push(x + t * t * 190 + (rnd() - .5) * r, H - 12 + t * 210 + (rnd() - .5) * r * .5, z - t * 40 + (rnd() - .5) * r); al.push(t); } F.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); F.setAttribute('t', new THREE.Float32BufferAttribute(al, 1));
      const smoke = new THREE.Points(F, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { map: { value: T.puff } }, vertexShader: 'attribute float t;varying float f;void main(){f=t;vec4 p=modelViewMatrix*vec4(position,1.);gl_PointSize=min(400.,(75.+t*150.)*700./max(1.,-p.z));gl_Position=projectionMatrix*p;}', fragmentShader: 'uniform sampler2D map;varying float f;void main(){float a=texture2D(map,gl_PointCoord).a*.75*(1.-f*.85);if(a<.01)discard;gl_FragColor=vec4(mix(vec3(1.5,.42,.12),vec3(.10,.075,.08),smoothstep(0.,.20,f)),a);}' })); smoke.frustumCulled = false; smoke.renderOrder = 4; scene.add(smoke);
    });
  }

  if (has('porto') || has('molo')) {
    const C = [6.06, 2.6, 2.44]; L.box = []; L.lamp = []; L.pool = []; L.pole = [];
    const quay = i => S[i].zone === 'molo', cranes = spots(26, 44, i => quay(i) && quay(wrap(i + 14)) && bend(i) < .004).slice(0, 4);
    for (const i of cranes) for (const s of [-1, 1]) for (const d of [-5, 5]) { const [x, , z] = at(i + Math.round(d / step), s * (S[i].half + verge + 1.6)); busy.push([x, z, 2]); }
    // ponti di container sopra la strada, su due pile
    const over = spots(60, 120, i => S[i].zone === 'porto' && bend(i) < .006 && !track.ramps.some(r => Math.abs(r.s0 - i * step) < 50)).slice(0, 3);
    const stack = (i, lat, y0, n, r) => { const [x, , z] = at(i, lat); for (let k = 0; k < n; k++) L.box.push([x, S[i].y + y0 + k * C[1], z, 1, 0, r + (rnd() - .5) * .03]); return [x, z]; };
    for (const i of over) { const w = S[i].half + verge + 2, n = Math.ceil((w * 2 + 3) / C[0]), a = Math.atan2(-S[i].tx, -S[i].tz); for (const s of [-1, 1]) { const q = stack(i, s * (w + 1), .2, 3, a); busy.push([...q, 3.4]); } for (let k = 0; k < n; k++) stack(i, (k - (n - 1) / 2) * C[0], .2 + 3 * C[1], k % 2 ? 1 : 2, a); }
    // file di container lungo la strada, con qualche varco, e una seconda fila più alta dietro
    const level = (i, k) => { const v = .5 + .5 * Math.sin(i * .061 + k * 2.1) * Math.cos(i * .023 + k); return v < .12 ? 0 : 1 + (v * 2.9 | 0); };
    for (const s of [-1, 1]) for (let f = 2; f < N - 2; f += 6.5 / step) for (const row of [0, 1]) { const i = Math.round(f); if (s < 0 && quay(i)) continue; const inner = s * S[i].k > .012; if (inner && (row || Math.round(f / 3.2) % 2)) continue; const n = level(i, s + row * 3) + (row ? 1 : 0), lat = s * (edge(i, s) + 1.9 + row * 3.1); if (!n || safe(i, lat) !== lat) continue;
      const [x, , z] = at(i, lat), p = S[i]; if (busy.some(b => b[3] !== 1 && (b[0] - x) ** 2 + (b[1] - z) ** 2 < (b[2] + 3.1) ** 2)) continue; if ([-3, 3].some(d => info(x + p.tx * d, z + p.tz * d).out < 2.3)) continue; stack(i, lat, bankH[s][i], n, Math.atan2(-p.tz, p.tx)); busy.push([x, z, 2.6, 1]); }
    // mucchi più lontani, nei piazzali
    for (let n = 0; n < (small ? 130 : 260); n++) { const i = rnd() * N | 0, s = rnd() < .5 || quay(i) ? 1 : -1, lat = s * (edge(i, s) + 15 + rnd() * 75); if (safe(i, lat) !== lat) continue; const [x, , z] = at(i, lat), q = info(x, z); if (q.out < 12 || (q.s < 0 && quay(q.b))) continue; const r = Math.atan2(-S[i].tz, S[i].tx); for (let k = 0; k < 3; k++) { const o = k * 2.6, h = 1 + rnd() * 4 | 0; for (let m = 0; m < h; m++) L.box.push([x + S[i].tz * o, S[q.b].y + .1 + m * C[1], z - S[i].tx * o, 1, 0, r]); } }
    for (let i = 9, n = 0; i < N - 6; i += small ? 24 : 18, n++) { const s = quay(i) ? 1 : n % 2 ? 1 : -1, lat = s * (S[i].half + verge + .35), [x, y, z] = at(i, lat); L.pole.push([x, y, z, 1, 0, Math.atan2(s * S[i].tz, -s * S[i].tx)]); const [a, b, c] = at(i, s * (S[i].half + verge - 3.2)); L.pool.push([a, b + .05, c, 1, 0, 0]); }
    jobs.push(inst => {
      const map = paint(256, 128, (g, w, h) => { for (let x = 0; x < w; x++) { const v = Math.sin(x / 256 * 6.283 * 20), c = 178 + v * 52; g.fillStyle = `rgb(${c},${c},${c})`; g.fillRect(x, 0, 1, h); } g.fillStyle = '#8a8a8a'; g.fillRect(0, 0, w, 7); g.fillRect(0, h - 8, w, 8); g.fillRect(0, 0, 6, h); g.fillRect(w - 6, 0, 6, h); g.fillStyle = 'rgba(70,40,20,.28)'; for (let k = 0; k < 16; k++) g.fillRect(rnd() * w, rnd() * h * .6, 2 + rnd() * 5, h * .5); g.fillStyle = 'rgba(255,255,255,.85)'; g.font = '34px "Racing Sans One",Impact,sans-serif'; g.fillText('FORGE', 24, 52); }); map.anisotropy = 8;
      inst(box(C[0], C[1] - .04, C[2], 0, C[1] / 2, 0), std({ map, roughness: .55, metalness: .15 }, { macro: .35 }), L.box, { tints: PAINT });
      const pole = join([[cyl(.09, .14, 9.5, 0, 4.75, 0, 8), 0x4a5258], [box(.12, .12, 3.6, 0, 9.4, 1.7), 0x4a5258], [box(.5, .16, 1.1, 0, 9.35, 3.4), 0x31373b]]); inst(pole, std({ vertexColors: true, roughness: .5, metalness: .4 }), L.pole, { vary: 0, far: 420 }); inst(box(.4, .05, .95, 0, 9.24, 3.4), glow(9, 6.2, 2.9), L.pole, { vary: 0 });
      inst(new THREE.PlaneGeometry(17, 17).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: T.puff, color: new THREE.Color(.62, .41, .18), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), L.pool, { vary: 0, far: 260 }); // chiazze di luce sotto i lampioni
      // gru a portale: la strada passa fra le gambe e il braccio esce sull'acqua
      const beam = (L, a, b, t, hex) => { const A = new V3(...a), B = new V3(...b), d = B.clone().sub(A), g = new THREE.BoxGeometry(t, d.length(), t).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), d.clone().normalize())).translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); L.push([g, hex]); };
      cranes.forEach((i, n) => { const w = S[i].half + verge + 1.6, c = n % 2 ? 0x2a6f9c : 0xc4441f, P = []; for (const x of [-w, w]) { for (const z of [-5, 5]) beam(P, [x, -9, z], [x, 27, z * .7], 1.1, c); beam(P, [x, 10, -5], [x, 10, 5], .8, c); beam(P, [x, 10, -5], [x, 26, 3.6], .4, c); } for (const z of [-3.5, 3.5]) { beam(P, [-w, 27, z], [w, 27, z], 1, c); beam(P, [-w, 13, z * 1.2], [w, 13, z * 1.2], .7, c); beam(P, [-w - 14, 28, z * .5], [w + 46, 28, z * .5], 1, c); beam(P, [w, 27, z], [w - 3, 42, 0], .7, c); beam(P, [-w, 27, z], [w - 3, 42, 0], .5, c); } for (let k = 0; k < 9; k++) beam(P, [-w - 10 + k * 9, 28, -1.7], [-w - 1 + k * 9, 28, 1.7], .3, c); for (const q of [18, 42]) beam(P, [w - 3, 42, 0], [w + q, 28.4, 0], .25, 0x30363a); P.push([box(6, 3.4, 4.4, -w - 8, 30.5, 0), 0xe7e1d2], [box(2.2, 2.2, 2.2, w + 9, 26.2, 0), 0xe7e1d2]); for (const q of [-.6, .6]) beam(P, [w + 13, 27.5, q], [w + 13, 15, q], .1, 0x15181a); P.push([box(2.5, .5, 6.1, w + 13, 14.8, 0), 0xf2c21a]);
        const g = new THREE.Group(), m = new THREE.Mesh(join(P), std({ vertexColors: true, roughness: .55, metalness: .25 })); m.castShadow = true; g.add(m); for (const [x, y, z, r, q] of [[-w, 12.4, 0, .4, 0], [0, 12.4, 4.2, .4, 0], [0, 12.4, -4.2, .4, 0], [w - 3, 42.8, 0, .5, 1], [w + 46, 29, 0, .45, 1], [w + 9, 25, 0, .5, 0]]) { const o = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 6), q ? glow(8, .5, .25) : glow(9, 7.4, 4.6)); o.position.set(x, y, z); g.add(o); }
        g.position.set(S[i].x, S[i].y, S[i].z); g.rotation.y = Math.atan2(S[i].tx, S[i].tz); scene.add(g); });
      // navi portacontainer ormeggiate al largo del molo
      const coast = S.map((p, i) => i).filter(i => quay(i) && bend(i) < .004); for (const [u, d] of [[.30, 62], [.82, 105]]) { const i = coast[coast.length * u | 0]; if (i === undefined) continue; const [x, , z] = at(i, -(S[i].half + verge + d)); if (info(x, z).out < 40) continue; const P = [], hull = [[-52, -9], [-52, 9], [38, 9], [58, 0], [38, -9]], sh = new THREE.Shape(hull.map(([a, b]) => new THREE.Vector2(a, b))); P.push([new THREE.ExtrudeGeometry(sh, { depth: 8, bevelEnabled: false }).rotateX(-Math.PI / 2), 0x7c2a1e], [new THREE.ExtrudeGeometry(sh, { depth: 1.1, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, 7, 0), 0xe4dfd2], [box(9, 15, 16, -43, 15, 0), 0xe9e4d8], [box(4, 6, 5, -49, 24, 0), 0xc4441f]);
        for (let a = -34; a < 34; a += 6.5) for (let b = -7.4; b < 8; b += 2.5) { const h = 1 + (Math.sin(a * 3.1 + b * 1.7) * .5 + .5) * 4 | 0; for (let k = 0; k < h; k++) P.push([box(6.1, 2.5, 2.4, a, 9.4 + k * 2.6, b), new THREE.Color(PAINT[(a * 7 + b * 13 + k * 5 + 999 | 0) % 8]).getHex()]); }
        const r = Math.atan2(-S[i].tz, S[i].tx); solid(join(P), std({ vertexColors: true, roughness: .7 }), x, SEA - 1.5, z, r); const lit = []; for (let k = 0; k < 4; k++) for (let b = -6; b <= 6; b += 2) lit.push([box(.1, .9, 1.2, -38.45, 11 + k * 3, b), 0xffffff], [box(1.2, .9, .1, -43 + b * .55, 11 + k * 3, 8.05), 0xffffff], [box(1.2, .9, .1, -43 + b * .55, 11 + k * 3, -8.05), 0xffffff]); solid(join(lit), glow(4, 2.9, 1.3), x, SEA - 1.5, z, r); }
    });
  }
  // quanto coprono la vista i container accanto alla strada: serve alla regia del replay
  return { tall: (i, s) => S[i].zone === 'porto' || (S[i].zone === 'molo' && s > 0) ? 5.2 : 0, draw(inst) { for (const j of jobs) j(inst); } };
}
