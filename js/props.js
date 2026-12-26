// Oggetti di gara visibili in pista: casse dei potenziamenti, strisce di spinta, massi, onda. Qui anche le icone.
import * as THREE from 'three';
import { ITEMS } from './data.js';
import { std } from './gfx.js';
import { boulder, join } from './plants.js';

export function drawIcon(g, kind, x, y, s) { // icona centrata in x,y con lato s
  g.save(); g.translate(x, y); g.scale(s / 100, s / 100); g.lineJoin = g.lineCap = 'round'; g.strokeStyle = '#120d0a'; g.fillStyle = ITEMS[kind].color; const path = (p, w = 9) => { g.beginPath(); p.forEach(([a, b], i) => g[i ? 'lineTo' : 'moveTo'](a, b)); g.closePath(); g.lineWidth = w; g.stroke(); g.fill(); };
  if (kind === 'turbina') path([[12, -46], [-30, 8], [-4, 8], [-14, 46], [32, -12], [4, -12]]);
  if (kind === 'guscio') { g.beginPath(); g.moveTo(0, -44); g.quadraticCurveTo(20, -30, 38, -30); g.quadraticCurveTo(40, 22, 0, 46); g.quadraticCurveTo(-40, 22, -38, -30); g.quadraticCurveTo(-20, -30, 0, -44); g.lineWidth = 9; g.stroke(); g.fill(); g.fillStyle = '#fff6e2'; g.beginPath(); g.moveTo(0, -28); g.quadraticCurveTo(-14, -18, -25, -18); g.quadraticCurveTo(-25, 14, 0, 30); g.fill(); }
  if (kind === 'onda') { for (const [w, c] of [[20, '#120d0a'], [11, ITEMS.onda.color]]) { g.lineWidth = w; g.strokeStyle = c; for (const r of [18, 40]) { g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke(); } } g.fillStyle = '#fff6e2'; g.beginPath(); g.arc(0, 0, 7, 0, 7); g.fill(); }
  g.restore();
}

const canvasTex = (w, h, fn) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };

export function createProps(scene, track, T, dust) {
  const mats = Object.fromEntries(Object.keys(ITEMS).map(k => { const map = canvasTex(256, 256, (g, w) => { g.scale(2, 2); w = 128; g.fillStyle = '#c99a5a'; g.fillRect(0, 0, w, w); g.fillStyle = '#a87a40'; for (let i = 0; i < 4; i++) g.fillRect(0, i * 32 + 29, w, 3); g.fillStyle = '#2b211a'; g.fillRect(18, 18, 92, 92); g.strokeStyle = ITEMS[k].color; g.lineWidth = 6; g.strokeRect(18, 18, 92, 92); drawIcon(g, k, 64, 64, 74); }); return [k, std({ map, emissiveMap: map, emissive: 0xffffff, emissiveIntensity: .75, roughness: .45 })]; }));
  const boxG = new THREE.BoxGeometry(1.35, 1.35, 1.35), boxes = []; let race = null, t = 0;
  // strisce di spinta appoggiate alla strada
  const padT = canvasTex(256, 320, (g, w, h) => { g.scale(2, 2); w = 128; h = 160; g.fillStyle = '#2b211acc'; g.fillRect(0, 0, w, h); for (let i = 0; i < 3; i++) { g.strokeStyle = ['#f0641a', '#ffa51f', '#ffe27a'][2 - i]; g.lineWidth = 17; g.beginPath(); const y = 46 + i * 46; g.moveTo(18, y + 16); g.lineTo(64, y - 22); g.lineTo(110, y + 16); g.stroke(); } });
  const pads = track.def.pads.map(p => { const i = Math.round(p.at * track.N) % track.N, s = track.samples[i], q = track.samples[(i + 1) % track.N], m = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 5.6).rotateX(-Math.PI / 2).rotateY(Math.PI), new THREE.MeshBasicMaterial({ map: padT, color: new THREE.Color(2.4, 2.4, 2.4), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); m.position.set(s.x - s.tz * p.lat, s.y + .06, s.z + s.tx * p.lat); m.rotation.set(-Math.atan((q.y - s.y) / track.step), Math.atan2(s.tx, s.tz), 0, 'YXZ'); m.renderOrder = 2; scene.add(m); return m; });
  // massi con il cerchio di avviso a terra
  const rockG = boulder().scale(1.75, 2.2, 1.9);
  const ringT = canvasTex(256, 256, g => { g.scale(2, 2); g.translate(64, 64); g.fillStyle = '#1d1512'; g.beginPath(); g.arc(0, 0, 63, 0, 7); g.fill(); g.strokeStyle = '#ffd23c'; g.lineWidth = 12; g.setLineDash([24, 14]); g.beginPath(); g.arc(0, 0, 53, 0, 7); g.stroke(); g.setLineDash([]); g.fillStyle = '#ffd23c'; g.fillRect(-6, -32, 12, 38); g.fillRect(-6, 14, 12, 12); });
  const rocks = track.def.rocks.map(() => { const m = new THREE.Mesh(rockG, std({ ...T.cliff(track.samples.some(p => p.zone === 'mare') ? 'mare' : track.samples[0].zone === 'neve' ? 'neve' : 'canyon'), roughness: 1 }, { rough: true })), w = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 6.4).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: ringT, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); m.castShadow = true; m.visible = w.visible = false; w.renderOrder = 2; scene.add(m, w); return { m, w }; });
  const waves = Array.from({ length: 4 }, () => { const m = new THREE.Mesh(new THREE.RingGeometry(.86, 1, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: ITEMS.onda.color, transparent: true, side: THREE.DoubleSide, depthWrite: false })); m.visible = false; scene.add(m); return { m, t: 9 }; });
  const rnd = n => (Math.random() - .5) * n;
  // birilli, balle, bidoni e casse a bordo pista: solo scena, volano via quando li si prende e dopo un po' tornano al loro posto
  const cyl = (a, b, h, y, n = 14) => new THREE.CylinderGeometry(a, b, h, n).translate(0, y, 0), KIT = {
    birillo: [join([[new THREE.BoxGeometry(.5, .06, .5).translate(0, .03, 0), 0x24262a], [cyl(.045, .19, .66, .38), 0xf0541a], [cyl(.105, .135, .15, .42), 0xf6f1e6]]), .4],
    balla: [join([[new THREE.CylinderGeometry(.62, .62, 1.05, 18).rotateZ(Math.PI / 2).translate(0, .62, 0), 0xc9a050], [new THREE.CylinderGeometry(.632, .632, .07, 18).rotateZ(Math.PI / 2).translate(.27, .62, 0), 0x8a5f26], [new THREE.CylinderGeometry(.632, .632, .07, 18).rotateZ(Math.PI / 2).translate(-.27, .62, 0), 0x8a5f26]]), .8],
    bidone: [join([[cyl(.3, .3, .88, .44, 18), 0xc9361e], [cyl(.305, .305, .2, .45, 18), 0xf6f1e6], [cyl(.315, .315, .04, .88, 18), 0x2b2f34], [cyl(.315, .315, .04, .02, 18), 0x2b2f34]]), .5],
    cassetta: [join([[new THREE.BoxGeometry(.74, .5, .54).translate(0, .25, 0), 0xb98a4e], [new THREE.BoxGeometry(.77, .07, .57).translate(0, .14, 0), 0x7d5729], [new THREE.BoxGeometry(.77, .07, .57).translate(0, .38, 0), 0x7d5729]]), .5] };
  const loose = []; { const S = track.samples, N = track.N, names = Object.keys(KIT), k = i => (S[((i % N) + N) % N].k + S[((i + 3) % N + N) % N].k) / 2; for (let i = 24, n = 0; i < N - 12; i += 11) { if (S[i].cave || loose.length > 90) continue; const turn = Math.abs(k(i)) > .012, out = -Math.sign(k(i) || 1), at = (j, lat, kind) => { const p = S[j % N]; loose.push({ kind, x: p.x - p.tz * lat, y: p.y, z: p.z + p.tx * lat, h: Math.atan2(p.tx, p.tz) + rnd(.5), fly: 0 }); };
    if (turn && n++ % 2 === 0) for (let j = 0; j < 4; j++) at(i + j * 2, -out * (S[i].half + 1.05), 'birillo'); else if (!turn && n++ % 3 === 0) { const kind = names[1 + n % 3], s = n % 2 ? 1 : -1; for (let j = 0; j < (kind === 'balla' ? 2 : 3); j++) at(i + j, s * (S[i].half + 1.9 + (j % 2) * .5), kind); } } }
  const looseM = std({ vertexColors: true, roughness: .75 }), dummy = new THREE.Object3D(), sets = Object.entries(KIT).map(([kind, [geo]]) => { const L = loose.filter(o => o.kind === kind), m = new THREE.InstancedMesh(geo, looseM, Math.max(1, L.length)); m.count = L.length; m.frustumCulled = false; m.castShadow = true; scene.add(m); return { m, L }; });
  const place = (m, i, o) => { dummy.position.set(o.px ?? o.x, o.py ?? o.y, o.pz ?? o.z); dummy.rotation.set(o.rx || 0, o.ry ?? o.h, o.rz || 0); dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix); }; for (const { m, L } of sets) { L.forEach((o, i) => place(m, i, o)); m.instanceMatrix.needsUpdate = true; }
  function smash(dt, eye, hit) { // cars: tutte le auto; hit(oggetto, auto) per suono e scossa
    for (const { m, L } of sets) { let moved = false; L.forEach((o, i) => {
      if (!o.fly) { for (const r of race.racers) { const c = r.c, dx = o.x - c.x, dz = o.z - c.z; if (dx * dx + dz * dz > 9 || Math.abs(c.y - o.y) > 1.6 || c.speed < 3) continue; const f = dx * Math.sin(c.h) + dz * Math.cos(c.h), l = dx * Math.cos(c.h) - dz * Math.sin(c.h), R = KIT[o.kind][1]; if (Math.abs(f) < 2.05 + R * .5 && Math.abs(l) < .95 + R * .5) { Object.assign(o, { fly: .001, px: o.x, py: o.y, pz: o.z, ry: o.h, rx: 0, rz: 0, vx: c.vx * 1.12 + rnd(5), vz: c.vz * 1.12 + rnd(5), vy: 2.5 + c.speed * .13 + Math.random() * 2, wx: rnd(16), wy: rnd(12), wz: rnd(16), on: true }); hit(o, r); break; } } if (!o.fly) return; }
      o.fly += dt; if (o.on) { moved = true; o.vy -= 18 * dt; o.px += o.vx * dt; o.py += o.vy * dt; o.pz += o.vz * dt; o.rx += o.wx * dt; o.ry += o.wy * dt; o.rz += o.wz * dt; const q = track.query(o.px, o.pz), g = q.y; if (o.py < g) { o.py = g; o.vy = Math.abs(o.vy) * .42; o.vx *= .6; o.vz *= .6; o.wx *= .5; o.wy *= .5; o.wz *= .5; if (Math.hypot(o.vx, o.vz, o.vy) < 1.4) { o.on = false; o.rz = o.kind === 'balla' ? 0 : 1.5; o.rx = 0; } } if (Math.abs(q.lat) > q.wall - .3) { o.px += q.tz * Math.sign(q.lat) * .25; o.pz -= q.tx * Math.sign(q.lat) * .25; o.vx *= -.3; o.vz *= -.3; } }
      if (o.fly > 9 && (o.x - eye.x) ** 2 + (o.z - eye.z) ** 2 > 120 * 120) { o.fly = 0; o.px = o.py = o.pz = o.ry = undefined; o.rx = o.rz = 0; moved = true; } if (moved) place(m, i, o); }); if (moved) m.instanceMatrix.needsUpdate = true; }
  }
  return { smash,
    dispose() { for (const m of [...Object.values(mats), looseM]) { m.map?.dispose(); m.dispose(); } padT.dispose(); ringT.dispose(); scene.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose?.(); o.dispose?.(); } }); scene.removeFromParent(); },
    bind(r) { race = r; while (boxes.length < r.boxes.length) { const m = new THREE.Mesh(boxG, mats.turbina); m.castShadow = true; scene.add(m); boxes.push(m); } boxes.forEach(m => { m.visible = false; }); },
    wave(x, y, z) { const w = waves.sort((a, b) => b.t - a.t)[0]; w.t = 0; w.m.position.set(x, y + .7, z); },
    rock(k) { if (k.phase === 'fermo') for (let i = 0; i < 26; i++) dust.emit(k.x + rnd(3), k.ground + .4, k.z + rnd(3), rnd(13), Math.random() * 5, rnd(13), 1.2 + Math.random(), .9, 0xc49a6c, { alpha: .55 }); if (k.phase === 'via') for (let i = 0; i < 18; i++) dust.emit(k.x + rnd(2.5), k.ground + Math.random() * 2, k.z + rnd(2.5), rnd(7), Math.random() * 3, rnd(7), 1 + Math.random(), .8, 0xb98a5c, { alpha: .6 }); },
    draw(dt) {
      t += dt; if (!race) return;
      race.boxes.forEach((b, i) => { const m = boxes[i]; m.visible = b.wait <= 0; if (!m.visible) return; m.material = mats[b.kind]; m.position.set(b.x, b.y + .15 + Math.sin(t * 2.4 + i) * .16, b.z); m.rotation.y = t * 1.6 + i; });
      race.rocks.forEach((k, i) => { const { m, w } = rocks[i]; m.visible = k.phase === 'fermo' || (k.phase === 'avviso' && k.t > .9); w.visible = k.phase === 'avviso'; if (m.visible) { m.position.set(k.x, k.y + .3, k.z); if (k.phase === 'avviso') m.rotation.set(t * 5, t * 3, 0); } if (w.visible) { w.position.set(k.x, k.ground + .07, k.z); w.material.opacity = .85 + .15 * Math.sin(t * 16); if (Math.random() < .5) dust.emit(k.x + rnd(3), k.ground + 9 + Math.random() * 8, k.z + rnd(3), 0, -6, 0, .4 + Math.random() * .4, .8, 0xc49a6c, { alpha: .5 }); } });
      for (const w of waves) { w.t += dt; const u = w.t / .55; w.m.visible = u < 1; if (u < 1) { const s = 2 + u * ITEMS.onda.range; w.m.scale.set(s, 1, s); w.m.material.opacity = .85 * (1 - u); } }
      pads.forEach(m => { m.material.opacity = .82 + .18 * Math.sin(t * 7); });
    },
  };
}
