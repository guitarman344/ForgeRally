// Forme di piante, massi e gomme: poche superfici ben messe, ripetute migliaia di volte.
import * as THREE from 'three';
import { rnd } from './textures.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
function mesh() { // raccoglie quadrati con normali scelte a mano, così le chiome prendono luce come volumi pieni
  const p = [], n = [], u = [];
  return { quad(a, b, c, d, N, u0 = 0, u1 = 1) { for (const [q, x, y] of [[a, u0, 0], [b, u1, 0], [c, u0, 1], [b, u1, 0], [d, u1, 1], [c, u0, 1]]) { p.push(q.x, q.y, q.z); const m = N(q); n.push(m.x, m.y, m.z); u.push(x, y); } }, done() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); return g; } };
}
export function fir(layers) { // palchi di rami piegati a tetto: dal tronco verso l'esterno, più corti e più alti verso la cima
  const m = mesh(); for (let l = 0; l < layers; l++) { const t = l / (layers - 1), y = .13 + t * .74, r = .235 * (1 - t) ** .85 + .045, k = l > layers - 3 ? 4 : l > layers / 2 ? 5 : 6, dip = .42 - t * .75;
    for (let i = 0; i < k; i++) { const a = (i + l * .5 + rnd() * .35) / k * 6.283, c = Math.cos(a), s = Math.sin(a), q = r * (.86 + rnd() * .3), w = q * .62, y0 = y + rnd() * .02, at = (d, side, dy) => V(c * d - s * side, y0 + dy, s * d + c * side), N = p => V(p.x * 3, .22 + (p.y - y) * 1.5, p.z * 3).normalize();
      const b = at(0, 0, .05), e = at(q, 0, .02 - q * dip); m.quad(at(q * .06, -w, -w * .62), b, at(q, -w, -q * dip - w * .62), e, N, 0, .5); m.quad(b, at(q * .06, w, -w * .62), e, at(q, w, -q * dip - w * .62), N, .5, 1); } }
  for (const a of [0, 1.05, 2.1]) { const x = Math.cos(a) * .055, z = Math.sin(a) * .055; m.quad(V(-x, .80, -z), V(x, .80, z), V(-x, 1.03, -z), V(x, 1.03, z), () => V(0, 1, 0)); } return m.done();
}
function puffs(count, cy, rx, ry, size, flat = 0) { // ciuffi sparsi su un ellissoide
  const m = mesh(), c = V(0, cy, 0); for (let i = 0; i < count; i++) { const y = 1 - 2 * (i + .5) / count, r = Math.sqrt(1 - y * y), a = i * 2.39996 + rnd() * .5, k = .62 + rnd() * .38, o = V(Math.cos(a) * r * rx * k, cy + y * ry * k, Math.sin(a) * r * rx * k), out = V(o.x, (o.y - cy) * 1.2 + flat, o.z).normalize().add(V(rnd() - .5, rnd() - .5, rnd() - .5).multiplyScalar(1.1)).normalize(), R = V(0, 1, 0).cross(out).normalize(), U = out.clone().cross(R), s = size * (.75 + rnd() * .5) / 2; R.multiplyScalar(s); U.multiplyScalar(s);
    const P = (a, b) => o.clone().addScaledVector(R, a).addScaledVector(U, b); m.quad(P(-1, -1), P(1, -1), P(-1, 1), P(1, 1), p => p.clone().sub(c).setY((p.y - cy) * 1.1 + .16 * ry).normalize()); } return m.done();
}
export const crown = n => puffs(n, .66, .33, .27, .42), shrub = n => puffs(n, .32, .42, .24, .62), canopy = n => puffs(n, 0, .46, .16, .5, .5), umbrella = n => puffs(n, .86, .34, .11, .34, .7);
// alberi grandi di campagna: più masse di foglie che scendono fin sul muro, invece di una palla sopra un tronco. k = quanti ciuffi
function masses(list, k) { const m = mesh(), core = V(0, .5, 0); for (const [x, y, z, rx, ry, count, size] of list) { const c = V(x, y, z), n = Math.max(4, Math.round(count * k)); for (let i = 0; i < n; i++) { const v = 1 - 2 * (i + .5) / n, r = Math.sqrt(1 - v * v), a = i * 2.39996 + rnd() * .5, f = .7 + rnd() * .34, o = V(x + Math.cos(a) * r * rx * f, y + v * ry * f, z + Math.sin(a) * r * rx * f), out = o.clone().sub(c).normalize().add(V(rnd() - .5, rnd() - .5, rnd() - .5).multiplyScalar(1.2)).normalize(), R = V(0, 1, 0).cross(out).normalize(), U = out.clone().cross(R), s = size * (.75 + rnd() * .5) / 2 / Math.sqrt(k); R.multiplyScalar(s); U.multiplyScalar(s);
    const P = (a, b) => o.clone().addScaledVector(R, a).addScaledVector(U, b); m.quad(P(-1, -1), P(1, -1), P(-1, 1), P(1, 1), p => p.clone().sub(c).normalize().add(p.clone().sub(core).multiplyScalar(1.3)).normalize()); } } return m.done(); }
export const giant = k => masses([[0, .68, 0, .25, .25, 26, .23], [.2, .52, .08, .19, .19, 16, .20], [-.19, .56, -.1, .19, .2, 16, .20], [.02, .48, -.21, .18, .17, 13, .20], [-.06, .42, .2, .19, .17, 13, .20], [.14, .30, -.13, .14, .11, 7, .16], [-.16, .29, .1, .14, .11, 7, .16]], k);
export const poplar = k => masses([[0, .20, 0, .12, .14, 14, .18], [.01, .40, .01, .15, .18, 24, .20], [-.01, .61, 0, .14, .19, 24, .20], [.01, .82, -.01, .09, .16, 14, .16]], k);
export function limbs() { const L = [[new THREE.CylinderGeometry(.018, .036, .5, 8, 1, true).translate(0, .25, 0), 0x5b4a3a]]; for (let i = 0; i < 6; i++) { const a = i * 2.4, h = .26 + i * .045; L.push([new THREE.CylinderGeometry(.005, .013, .26, 5, 1, true).translate(0, .13, 0).rotateZ(-.85 + i * .06).rotateY(a).translate(0, h, 0), 0x54442f]); } return join(L); }
// pietra di colmo: un sasso smussato, alto e largo uno
export function coping() { const g = new THREE.BoxGeometry(1, 1, 1, 2, 2, 2), p = g.attributes.position, q = V(0, 0, 0); for (let i = 0; i < p.count; i++) { q.fromBufferAttribute(p, i); const l = q.length(), j = 1 + .13 * Math.sin(q.x * 9 + q.y * 5 + q.z * 13); q.multiplyScalar((.55 + .24 / l) * j); p.setXYZ(i, q.x, q.y, q.z); } const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, .03 + u.getX(i) * .06, .03 + u.getY(i) * .06); g.computeVertexNormals(); return g; }
export function tuft() { const m = mesh(); for (let i = 0; i < 3; i++) { const a = i * 1.047, x = Math.cos(a) * .85, z = Math.sin(a) * .85; m.quad(V(-x, 0, -z), V(x, 0, z), V(-x, 1, -z), V(x, 1, z), () => V(0, 1, 0)); } return m.done(); }
export function trunk() { const g = new THREE.CylinderGeometry(.22, .72, 27, 10, 6, true).translate(0, 13.5, 0), p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) { const y = p.getY(i), a = Math.atan2(p.getZ(i), p.getX(i)), f = 1 + .9 * Math.exp(-y * .55) * (1 + .3 * Math.sin(a * 5)); p.setXYZ(i, p.getX(i) * f, y, p.getZ(i) * f); u.setXY(i, u.getX(i) * 2, y / 5); } g.computeVertexNormals(); return g; }
// unisce più forme in una sola, ciascuna con il suo colore
export function join(list) {
  const p = [], n = [], c = [], col = new THREE.Color(); for (const [g0, hex] of list) { const g = g0.index ? g0.toNonIndexed() : g0; col.set(hex); p.push(...g.attributes.position.array); n.push(...g.attributes.normal.array); for (let i = 0; i < g.attributes.position.count; i++) c.push(col.r, col.g, col.b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); return g;
}
export function cactus() {
  const rib = (r, h) => { const g = new THREE.CapsuleGeometry(r, h, 4, 18), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), f = 1 + .13 * Math.cos(a * 9); p.setX(i, p.getX(i) * f); p.setZ(i, p.getZ(i) * f); } g.computeVertexNormals(); return g; };
  const arm = (s, y, h) => [[rib(.042, .13).rotateZ(1.57).translate(s * .11, y, 0), 0xffffff], [rib(.042, h).translate(s * .19, y + h / 2 + .01, 0), 0xffffff]]; return join([[rib(.065, .84).translate(0, .46, 0), 0xffffff], ...arm(1, .42, .26), ...arm(-1, .55, .2)]);
}
export function boulder() {
  const g = new THREE.IcosahedronGeometry(1, 3), p = g.attributes.position, h = (x, y, z) => Math.sin(x * 2.1 + y * 1.3 + 1) * Math.cos(z * 2.4 - y) * .24 + Math.abs(Math.sin(x * 4.3 + z * 3.1 + y * 5.)) * .14 + Math.sin(x * 9 + y * 7) * Math.cos(z * 8) * .05, nn = new Float32Array(p.count * 3), W = V(0, 0, 0), at = (x, y, z) => { W.set(x, y, z).normalize(); const f = .86 + h(W.x, W.y, W.z); return V(W.x * f * 1.2, W.y * f * .82, W.z * f); };
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), o = V(x, y, z).normalize(), t = Math.abs(o.y) > .9 ? V(1, 0, 0) : V(0, 1, 0), a = t.clone().cross(o).normalize().multiplyScalar(.04), b = o.clone().cross(a), c = at(x, y, z), n = at(x + a.x, y + a.y, z + a.z).sub(c).cross(at(x + b.x, y + b.y, z + b.z).sub(c)).normalize(); nn.set([n.x, n.y, n.z], i * 3); W.set(c.x, c.y, c.z); p.setXYZ(i, c.x, c.y, c.z); }
  g.setAttribute('normal', new THREE.BufferAttribute(nn, 3)); return g;
}
export function tyres() { const L = []; for (const [x, z] of [[-.36, 0], [.36, 0]]) for (let k = 0; k < 4; k++) L.push([new THREE.TorusGeometry(.24, .12, 5, 10).rotateX(1.571).translate(x, .13 + k * .23, z), k % 2 ? 0xd8d4c8 : (x > 0 ? 0x8f1f12 : 0x16181a)]); return join(L); }
export const stake = () => [join([[new THREE.CylinderGeometry(.045, .055, 1.5, 6).translate(0, .75, 0), 0x3a2c22]]), new THREE.CylinderGeometry(.062, .062, .26, 6).translate(0, 1.36, 0)];
// spettatore: maglia da colorare a parte, poi pelle e pantaloni. Qualcuno ha le braccia alzate grazie alla posa unica.
export function person() {
  const cap = (r, h, x, y, z, rz = 0, rx = 0) => new THREE.CapsuleGeometry(r, h, 2, 7).rotateZ(rz).rotateX(rx).translate(x, y, z);
  const shirt = join([[cap(.17, .34, 0, 1.18, 0).scale(1.12, 1, .78), 0xffffff], [cap(.055, .24, -.27, 1.50, .03, .45), 0xffffff], [cap(.055, .22, .29, 1.30, .08, -.95), 0xffffff]]); shirt.deleteAttribute('color');
  const rest = join([[new THREE.SphereGeometry(.115, 9, 7).scale(.92, 1.12, 1).translate(0, 1.64, 0), 0xe0a888], [new THREE.SphereGeometry(.122, 9, 5, 0, 6.3, 0, 1.5).translate(0, 1.67, -.012), 0x33241c], [cap(.045, .2, -.40, 1.78, .05, .3), 0xe0a888], [cap(.045, .2, .47, 1.47, .1, -.7), 0xe0a888], [cap(.075, .62, -.095, .46, 0), 0x2f3a52], [cap(.075, .62, .095, .46, .02), 0x2f3a52], [new THREE.BoxGeometry(.11, .08, .26).translate(-.095, .05, .04), 0x1c1c1e], [new THREE.BoxGeometry(.11, .08, .26).translate(.095, .05, .05), 0x1c1c1e]]);
  return [shirt, rest];
}
