// Modello originale: compatta da rally con carrozzeria morbida, passaruota allargati, fari, alettone e cerchi a razze.
import * as THREE from 'three';
import { lacquer, std, mirror } from './gfx.js';
import { join } from './plants.js';

// sezioni da davanti a dietro: [z, mezza larghezza, fondo, cintura, tetto, mezza larghezza tetto]
const SEC = [
  [2.05, .60, .31, .54, .565, .50], [2.0, .74, .26, .61, .645, .60], [1.86, .84, .25, .68, .725, .68], [1.55, .885, .24, .75, .815, .72], [1.2, .90, .24, .80, .885, .74], [.98, .90, .24, .84, .925, .745], [.80, .90, .24, .875, .965, .74],
  [.36, .90, .24, .905, 1.20, .665], [-.04, .90, .24, .925, 1.365, .612], [-.5, .90, .24, .935, 1.425, .612], [-1.1, .90, .24, .95, 1.405, .600], [-1.46, .90, .25, .965, 1.335, .585], [-1.80, .89, .27, .97, 1.09, .640], [-1.95, .86, .27, .95, .985, .665], [-2.03, .81, .285, .88, .905, .64], [-2.06, .74, .30, .80, .82, .60],
];
const cr = (a, b, c, d, t) => .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
const dense = (() => { const R = [], K = 4; for (let i = 0; i < SEC.length - 1; i++) for (let k = 0; k < K; k++) { const g = j => SEC[Math.max(0, Math.min(SEC.length - 1, j))], t = k / K; R.push(SEC[0].map((_, q) => cr(g(i - 1)[q], g(i)[q], g(i + 1)[q], g(i + 2)[q], t))); } R.push(SEC.at(-1)); return R; })();
const TOP = 13; // da questo punto del profilo in poi si è sul tetto o sul cofano
const ring = ([z, w, y0, yb, yr, wr]) => { // profilo a mezza sezione, dal fondo al centro del tetto
  const ew = w + .035 * (Math.exp(-(((Math.abs(z) - 1.27) / .42) ** 2))), h = yr - yb, r = [[w * .80, y0], [w * .93, y0 + .015], [ew * .985, y0 + .07], [ew, y0 + .16], [ew, y0 + .28], [ew * .992, yb - .20], [w * .985, yb - .09], [w * .972, yb - .03], [w * .945, yb], [wr + (w * .945 - wr) * .62, yb + h * .32], [wr + (w * .945 - wr) * .30, yb + h * .62], [wr + (w * .945 - wr) * .08, yb + h * .84], [wr * .985, yb + h * .92], [wr * .93, yb + h * .965], [wr * .78, yr - .012], [wr * .40, yr + .012], [0, yr + .02]];
  return [...r, ...r.slice(0, -1).reverse().map(([x, y]) => [-x, y])];
};
const Z0 = 2.08, Z1 = -2.08, Y0 = .2, Y1 = 1.46, X = .94; // limiti di proiezione della livrea

function livery([teal, cream, orange, number, name], K) {
  const c = document.createElement('canvas'); c.width = c.height = 1024 * K; const g = c.getContext('2d'); g.scale(K, K);
  const dark = '#10161b', glass = '#07090c';
  const side = (oy, flip) => { // vista laterale: x da coda (0) a muso (1), oppure specchiata
    g.save(); g.beginPath(); g.rect(0, oy, 1024, 220); g.clip(); g.translate(flip ? 1024 : 0, oy); if (flip) g.scale(-1, 1);
    const x = z => (z - Z1) / (Z0 - Z1) * 1024, y = v => (Y1 - v) / (Y1 - Y0) * 220, poly = (col, p) => { g.fillStyle = col; g.beginPath(); p.forEach(([a, b], i) => g[i ? 'lineTo' : 'moveTo'](x(a), y(b))); g.fill(); };
    g.fillStyle = teal; g.fillRect(0, 0, 1024, 220); poly(cream, [[-2.1, .2], [-2.1, .82], [-.9, .78], [1.0, .4], [2.1, .4], [2.1, .2]]); poly(orange, [[-2.1, .82], [-2.1, .9], [-.9, .86], [1.05, .47], [2.1, .47], [2.1, .4], [1.0, .4], [-.9, .78]]);
    poly(glass, [[.62, .95], [-.06, 1.31], [-.5, 1.36], [-.5, .96]]); poly(glass, [[-.6, .96], [-.6, 1.36], [-1.2, 1.33], [-1.42, 1.02], [-1.3, .97]]);
    g.strokeStyle = '#08343a'; g.lineWidth = 2; for (const [off, col] of [[1.6, 'rgba(255,255,255,.22)'], [0, 'rgba(0,0,0,.75)']]) { g.strokeStyle = col; for (const p of [[[.74, .30], [.74, .70], [.68, .91]], [[-.52, .30], [-.52, .94]], [[-.60, .72], [-.86, .94]], [[.95, .84], [1.9, .66]], [[-1.62, .46], [-2.06, .46]], [[1.64, .44], [2.06, .44]], [[.82, .30], [-.84, .30]]]) { g.beginPath(); p.forEach(([a, b]) => g.lineTo(x(a) + off, y(b) + off)); g.stroke(); } g.strokeRect(x(-1.52) + off, y(.80) + off, 26, 24); } g.fillStyle = dark; g.fillRect(x(-.42), y(.83), 34, 7);
    
    g.fillStyle = dark; g.fillRect(0, y(.29), 1024, 30); for (const [a, t, w] of [[1.16, 'POLVERE', 74], [-1.0, 'MULO GOMME', 96]]) { g.save(); g.translate(x(a), y(.70)); if (flip) g.scale(-1, 1); g.fillStyle = dark; g.globalAlpha = .8; g.font = '17px "Racing Sans One",Impact,sans-serif'; g.textAlign = 'center'; g.fillText(t, 0, 0, w); g.restore(); } g.restore();
    const px = z => flip ? 1024 - x(z) : x(z); g.textAlign = 'center'; g.textBaseline = 'middle'; // le scritte non vanno specchiate
    g.fillStyle = '#fff6e2'; g.beginPath(); g.arc(px(.1), oy + y(.64), 40, 0, 7); g.fill(); g.strokeStyle = dark; g.lineWidth = 4; g.stroke(); g.fillStyle = dark; g.font = '62px "Racing Sans One",Impact,sans-serif'; g.fillText(number, px(.1), oy + y(.63), 62);
    g.font = '38px "Racing Sans One",Impact,sans-serif'; g.fillStyle = teal; g.fillText(name, px(-.5), oy + y(.42), 150); g.fillStyle = cream; g.font = '30px "Racing Sans One",Impact,sans-serif'; g.fillText('GT', px(1.05), oy + y(.76), 90);
  };
  side(0, false); side(220, true);
  { // vista dall'alto: x lungo l'auto (muso a destra), y attraverso
    g.save(); g.translate(0, 440); const x = z => (z - Z1) / (Z0 - Z1) * 1024, y = v => (v + X) / (2 * X) * 280, poly = (col, p) => { g.fillStyle = col; g.beginPath(); p.forEach(([a, b], i) => g[i ? 'lineTo' : 'moveTo'](x(a), y(b))); g.fill(); };
    g.fillStyle = teal; g.fillRect(0, 0, 1024, 280); poly(cream, [[-2.1, -.34], [2.1, -.12], [2.1, .5], [-2.1, .3]]); poly(orange, [[-2.1, .3], [2.1, .5], [2.1, .62], [-2.1, .42]]);
    poly(glass, [[.8, -.7], [.8, .7], [-.06, .56], [-.06, -.56]]); poly(glass, [[-1.5, -.52], [-1.5, .52], [-1.88, .6], [-1.88, -.6]]);
    g.strokeStyle = '#08343a'; g.lineWidth = 3; g.strokeRect(x(.95), y(-.66), x(1.88) - x(.95), y(.66) - y(-.66)); g.fillStyle = dark; g.fillRect(x(1.25), y(-.14), 60, y(.14) - y(-.14)); g.fillRect(x(-.35), y(-.2), 44, y(.2) - y(-.2));
    for (const s of [-1, 1]) { poly(dark, [[1.98, s * .74], [1.70, s * .84], [1.72, s * .44], [1.99, s * .38]]); poly(dark, [[1.30, s * .30], [1.30, s * .52], [1.06, s * .54], [1.06, s * .32]]); } g.save(); g.translate(x(-.95), y(0)); g.rotate(-Math.PI / 2); g.fillStyle = dark; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '86px "Racing Sans One",Impact,sans-serif'; g.fillText(number, 0, 0, 90); g.restore(); g.restore();
  }
  const end = (ox, back) => { // coda e muso
    g.save(); g.translate(ox, 720); g.beginPath(); g.rect(0, 0, 512, 304); g.clip(); const x = v => (v + X) / (2 * X) * 512, y = v => (Y1 - v) / (Y1 - Y0) * 304, box = (col, a, b, w, h) => { g.fillStyle = col; g.fillRect(x(a), y(b), w / (2 * X) * 512, h / (Y1 - Y0) * 304); };
    box(teal, -X, Y1, 2 * X, Y1 - Y0); box(cream, -X, .64, 2 * X, .3); box(orange, -X, .68, 2 * X, .05);
    if (back) {
      g.fillStyle = glass; g.beginPath(); g.moveTo(x(-.68), y(1.02)); g.lineTo(x(-.54), y(1.33)); g.lineTo(x(.54), y(1.33)); g.lineTo(x(.68), y(1.02)); g.fill();
      for (const s of [-1, 1]) { box(dark, s > 0 ? .46 : -.82, .93, .36, .19); } box('#f3f1e6', -.24, .56, .48, .11); g.fillStyle = dark; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '24px "Racing Sans One",Impact,sans-serif'; g.fillText('FR ' + number.padStart(3, '0'), x(0), y(.502)); g.fillStyle = cream; g.font = '50px "Racing Sans One",Impact,sans-serif'; g.fillText(name, x(0), y(.825), 226);
    } else { box(dark, -.44, .60, .88, .07); box(dark, -.60, .48, 1.2, .16); g.strokeStyle = '#2c343a'; g.lineWidth = 2; for (let k = -11; k < 12; k++) { g.beginPath(); g.moveTo(x(k * .054), y(.48)); g.lineTo(x(k * .054), y(.32)); g.stroke(); } }
    box(dark, -X, back ? .43 : .32, 2 * X, .26); g.restore();
  };
  end(0, true); end(512, false);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
const UV = { // proietta un punto dell'auto sulla zona giusta della texture (1024 px)
  left: (x, y, z) => [1 - (z - Z1) / (Z0 - Z1), 1 - (220 + (Y1 - y) / (Y1 - Y0) * 218) / 1024], right: (x, y, z) => [(z - Z1) / (Z0 - Z1), 1 - ((Y1 - y) / (Y1 - Y0) * 218) / 1024],
  top: (x, y, z) => [(z - Z1) / (Z0 - Z1), 1 - (441 + (-x + X) / (2 * X) * 278) / 1024], back: (x, y) => [(-x + X) / (2 * X) * .5, 1 - (721 + (Y1 - y) / (Y1 - Y0) * 302) / 1024], front: (x, y) => [.5 + (x + X) / (2 * X) * .5, 1 - (721 + (Y1 - y) / (Y1 - Y0) * 302) / 1024],
};


let shared = null; // forme uguali per tutte le auto
function parts() {
  const G = {}, B = (w, h, d, x, y, z, rx = 0, ry = 0, rz = 0) => new THREE.BoxGeometry(w, h, d).rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z), C = (r0, r1, h, x, y, z, n = 14) => new THREE.CylinderGeometry(r0, r1, h, n).rotateX(Math.PI / 2).translate(x, y, z), mir = f => [f(-1), f(1)].flat();
  const P = dense.map(s => ring(s).map(([x, y]) => new THREE.Vector3(x, y, s[0]))), n = P[0].length, N = P.map(r => r.map(() => new THREE.Vector3())), pos = [], uv = [], nor = [], A = new THREE.Vector3(), D = new THREE.Vector3(), quads = [];
  for (let i = 0; i < P.length - 1; i++) for (let k = 0; k < n - 1; k++) { const q = [[i, k], [i, k + 1], [i + 1, k], [i + 1, k + 1]], v = q.map(([a, b]) => P[a][b]); A.subVectors(v[3], v[0]); D.subVectors(v[2], v[1]); const m = new THREE.Vector3().crossVectors(D, A).normalize(); q.forEach(([a, b]) => N[a][b].add(m)); quads.push({ q, v, m, k }); }
  const push = (p, m, pr) => { pos.push(p.x, p.y, p.z); nor.push(m.x, m.y, m.z); uv.push(...pr(p.x, p.y, p.z)); };
  for (const { q, v, m, k } of quads) { const z = v[0].z, top = k >= TOP - 1 && k < n - TOP, roofish = z < .84 && z > -1.5, pr = m.z > .72 && z > 1.7 ? UV.front : m.z < -.5 && z < -1.86 ? UV.back : (top || (!roofish && k > 7 && k < n - 9)) ? UV.top : m.x > 0 ? UV.left : UV.right; for (const t of [0, 2, 1, 1, 2, 3]) push(v[t], N[q[t][0]][q[t][1]].clone().normalize(), pr); }
  for (const [i, pr, nz] of [[0, UV.front, 1], [P.length - 1, UV.back, -1]]) { const r = P[i], c = new THREE.Vector3(0, .5, r[0].z), m = new THREE.Vector3(0, 0, nz); for (let k = 0; k < n; k++) for (const p of nz > 0 ? [c, r[k], r[(k + 1) % n]] : [c, r[(k + 1) % n], r[k]]) push(p, m, pr); }
  const g = G.shell = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));

  const k0 = 0x0d0f12, k1 = 0x22272c, met = 0x8d949b, flare = (s, z) => new THREE.TorusGeometry(.435, .045, 8, 22, Math.PI * 1.06).rotateZ(-.09).rotateY(Math.PI / 2).scale(1.5, 1, 1).translate(s * .90, .36, z), well = (s, z) => new THREE.CylinderGeometry(.43, .43, .36, 20, 1, true).rotateZ(Math.PI / 2).translate(s * .74, .36, z);
  // parti nere: passaruota, minigonne, paraurti, griglie, paraspruzzi, tergicristalli, scarico
  const in2 = (s, z) => { const g = well(s, z), p = g.attributes.normal; for (let i = 0; i < p.count; i++) p.setXYZ(i, -p.getX(i), -p.getY(i), -p.getZ(i)); return g; };
  G.trim = join([...mir(s => [1.27, -1.27].map(z => [in2(s, z), k0])), ...mir(s => [1.27, -1.27].map(z => [new THREE.CircleGeometry(.43, 20).rotateY(s * Math.PI / 2).translate(s * .57, .36, z), k0])), ...mir(s => [[B(.10, .09, 1.62, s * .90, .235, 0), k1], [B(.30, .27, .02, s * .77, .22, -1.74, -.08), 0xb3321a], [B(.035, .27, .38, s * .62, 1.555, -1.73), k0], [B(.035, .22, .10, s * .40, 1.40, -1.66, .3), k1], [B(.10, .03, .05, s * .90, .985, .57), k0], [C(.045, .045, .16, s * .46, .30, -2.08, 12), met]]),
    [B(1.62, .035, .26, 0, .225, 1.99, .03), k0], [B(1.30, .06, .16, 0, .30, 1.98), k1], [B(1.36, .16, .14, 0, .30, -1.99, .35), k0], ...[-.3, -.1, .1, .3].map(x => [B(.018, .09, .20, x, .27, -2.0), k1]), [B(.34, .012, .02, .30, .972, .80, 0, .12), k0], [B(.34, .012, .02, -.24, .972, .80, 0, .12), k0], [new THREE.CylinderGeometry(.005, .008, .42, 5).rotateX(-.5).translate(.18, 1.62, -.96), k0], [new THREE.TorusGeometry(.045, .014, 6, 12).translate(.42, .30, 2.09), 0xc7331a],
    // supporto e corpi dei fari supplementari
    [B(1.02, .03, .05, 0, .70, 1.99), k1], ...[-.375, -.125, .125, .375].map(x => [new THREE.CylinderGeometry(.105, .07, .11, 18).rotateX(Math.PI / 2).translate(x, .80, 2.0), k0])]);
  // parti verniciate: passaruota larghi, alettone, presa d'aria, specchietti
  const foil = (w, x, y, z, d, a) => { const s = new THREE.Shape(); s.moveTo(-d / 2, 0); s.quadraticCurveTo(-d * .3, .05, d * .1, .035); s.lineTo(d / 2, .004); s.lineTo(d / 2, -.004); s.quadraticCurveTo(-d * .1, -.012, -d / 2, 0); return new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: false, curveSegments: 6 }).translate(0, 0, -w / 2).rotateY(Math.PI / 2).rotateX(a).translate(x, y, z); };
  const base = [...mir(s => [1.27, -1.27].map(z => [flare(s, z), 0xffffff])), ...mir(s => [[new THREE.SphereGeometry(.1, 14, 10).scale(1.15, .72, .75).translate(s * 1.0, 1.02, .55), 0xffffff]]), [new THREE.SphereGeometry(.17, 16, 10, 0, 6.3, 0, 1.571).scale(1.15, .62, 1.5).translate(0, 1.415, -.42), 0xffffff]];
  G.paint = [join([...base, [foil(1.16, 0, 1.40, -1.62, .30, .06), 0xffffff]]), join([...base, [foil(1.24, 0, 1.64, -1.74, .36, .10), 0xffffff], [foil(1.24, 0, 1.47, -1.70, .22, .06), 0xffffff]])]; G.trim0 = null;
  // luci: anabbaglianti, supplementari, fanali posteriori
  const lens = (r, x, y, z, sx = 1) => new THREE.SphereGeometry(r, 16, 8, 0, 6.3, 0, 1.2).rotateX(Math.PI / 2).scale(sx, 1, .4).translate(x, y, z);
  G.front = join([...mir(s => [[lens(.075, s * .67, .655, 1.89, 1.35), 0xffffff], [lens(.06, s * .47, .625, 1.97, 1.3), 0xffffff]]), ...[-.375, -.125, .125, .375].map(x => [lens(.1, x, .80, 2.03), 0xfff3d0])]);
  G.tail = join(mir(s => [[B(.30, .035, .03, s * .64, .885, -2.035), 0xffffff], [B(.035, .13, .03, s * .775, .83, -2.03), 0xffffff], [B(.30, .025, .03, s * .64, .785, -2.05), 0xffffff]])); G.stop = join([...mir(s => [[B(.24, .075, .03, s * .63, .835, -2.045), 0xffffff]]), [B(.34, .02, .02, 0, 1.345, -1.50), 0xffffff]]);

  // ruota: spalla arrotondata, battistrada a tasselli, cerchio a dieci razze, disco e pinza
  const lathe = (p, seg) => new THREE.LatheGeometry(p.map(([r, y]) => new THREE.Vector2(r, y)), seg).rotateZ(Math.PI / 2), T = [[lathe([[.245, -.118], [.29, -.128], [.335, -.118], [.355, -.09], [.36, 0], [.355, .09], [.335, .118], [.29, .128], [.245, .118]], 30), 0x17181a]];
  for (let i = 0; i < 26; i++) for (const s of [-1, 0, 1]) { const a = (i + (s ? .5 : 0)) / 26 * 6.283; T.push([new THREE.BoxGeometry(s ? .075 : .085, .022, .05).translate(s * .078, .358, 0).rotateX(a), 0x1d1e20]); } G.tyre = join(T);
  const R = [[lathe([[.25, -.115], [.235, -.10], [.225, 0], [.235, .10], [.25, .115]], 26), 0xffffff], [new THREE.TorusGeometry(.243, .012, 6, 28).rotateY(Math.PI / 2).translate(.112, 0, 0), 0xffffff], [new THREE.TorusGeometry(.243, .012, 6, 28).rotateY(Math.PI / 2).translate(-.112, 0, 0), 0xffffff], [new THREE.CylinderGeometry(.16, .16, .024, 24).rotateZ(Math.PI / 2), 0x565b60]];
  for (const s of [-1, 1]) { R.push([new THREE.CylinderGeometry(.05, .062, .035, 14).rotateZ(-s * Math.PI / 2).translate(s * .085, 0, 0), 0xffffff], [new THREE.CylinderGeometry(.02, .02, .05, 8).rotateZ(Math.PI / 2).translate(s * .09, 0, 0), 0xe2571c]); for (let i = 0; i < 10; i++) R.push([new THREE.BoxGeometry(.022, .19, .026).translate(s * .088, .145, 0).rotateX(i / 10 * 6.283 + (i % 2 ? .10 : -.10)), 0xffffff]); } G.rim = join(R);
  return G;
}

export function createCarModel(paint, shape = [1, 1, 1], wing = 1, { env = null, small = false, probes = null } = {}) {
  const G = shared ||= parts(), car = new THREE.Group(), body = new THREE.Group(); car.add(body);
  const dirty = (m, holes) => { // fango in basso e dietro le ruote; holes ritaglia i passaruota nella scocca
    const base = m.onBeforeCompile, key = m.customProgramCacheKey; m.customProgramCacheKey = () => key() + 'sporco' + holes; m.onBeforeCompile = (s, r) => { base(s, r); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLP=position;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vLP; float mud;').replace('#include <color_fragment>', `#include <color_fragment>\n${holes ? 'if(abs(vLP.x)>.5&&min(length(vLP.zy-vec2(1.27,.36)),length(vLP.zy-vec2(-1.27,.36)))<.432) discard;' : ''}
        { float a=n2(vLP.zy*9.+vLP.x*3.),b=n2(vLP.zy*31.),z=min(abs(vLP.z-.75),abs(vLP.z+1.85)); mud=smoothstep(.50,.98,(1.-smoothstep(.22,.86,vLP.y))*.82+exp(-z*z*9.)*(1.-smoothstep(.35,.95,vLP.y))*.45+(a-.5)*.42+(b-.5)*.24); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.20,.125,.07)*(.7+.6*b),mud*.88); }`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.95,mud);').replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\nmaterial.clearcoat*=1.-mud;\n#endif'); }; return m; };
  const gloss = { envMap: env, envMapIntensity: 1 }, probe = { PA: { value: probes?.first || null }, PB: { value: probes?.first || null }, PK: { value: 0 } }, coat = o => dirty(mirror(lacquer({ ...gloss, roughness: .42, metalness: .12, ...o }), probe), !!o.map);
  const trimM = std({ vertexColors: true, roughness: .62, metalness: .1, envMap: env, envMapIntensity: .6, side: THREE.DoubleSide }), rimM = std({ vertexColors: true, color: 0xc9cdd2, roughness: .30, metalness: .85, envMap: env }), tyreM = dirty(std({ vertexColors: true, roughness: .92 }), false);
  const add = (g, m, cast = true, to = body) => { const o = new THREE.Mesh(g, m); o.castShadow = cast; to.add(o); return o; };
  const shell = add(G.shell, coat({ map: livery(paint, small ? 1 : 2) })); shell.receiveShadow = false; add(G.paint[wing ? 1 : 0], coat({ color: paint[0], vertexColors: true })); add(G.trim, trimM, false);
  add(G.front, new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(3.4, 3.2, 2.7) }), false); add(G.tail, new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, .05, .03) }), false);
  const stop = new THREE.MeshBasicMaterial({ color: new THREE.Color(11, .35, .16), transparent: true, opacity: 0 }); add(G.stop, stop, false);
  const flame = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, vertexShader: 'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 p;void main(){float k=clamp(.5-p.z/.9,0.,1.);gl_FragColor=vec4(mix(vec3(5.,9.,16.),vec3(9.,3.,.6),k)*pow(1.-k,1.4),1.);}' }), flames = [-.46, .46].map(x => { const f = add(new THREE.ConeGeometry(.075, .9, 12, 4, true).rotateX(-Math.PI / 2), flame, false); f.position.set(x, .30, -2.6); f.visible = false; return f; });
  const wheels = [[-.80, 1.27], [.80, 1.27], [-.80, -1.27], [.80, -1.27]].map(([x, z]) => { const pivot = new THREE.Group(), spin = new THREE.Group(); add(G.tyre, tyreM, true, spin); add(G.rim, rimM, false, spin); pivot.position.set(x * shape[0], .36, z * shape[2]); pivot.add(spin); car.add(pivot); return { pivot, spin, front: z > 0 }; });
  // ombra morbida sotto l'auto: la tiene attaccata a terra anche dove il sole non arriva
  const under = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 5.6).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, uniforms: { k: { value: 1 } }, vertexShader: 'varying vec2 v;void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 v;uniform float k;void main(){vec2 q=max(abs(v)-vec2(.42,.62),0.)/vec2(.58,.38);float a=1.-min(1.,length(q));gl_FragColor=vec4(0.,0.,0.,a*a*(3.-2.*a)*.72*k);}' })); under.position.y = .035; under.renderOrder = 1; car.add(under);
  body.scale.set(...shape);
  return { group: car, probe, body, wheels, flames, stop, under: under.material.uniforms.k };
}
