// Quello che si vede di un'auto: modello, assetto, polvere, tracce, scudo. La fisica resta in physics.js.
import * as THREE from 'three';
import { CARS, SURFACES } from './data.js';
import { createCarModel } from './car-model.js';
import { DT } from './physics.js';

const lerp = (a, b, t) => a + (b - a) * t, ease = (r, dt) => 1 - Math.exp(-r * dt), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), rand = n => (Math.random() - .5) * n;
const CLOD = { sterrato: 0x6b4426, fango: 0x2b1c12, neve: 0xffffff, bordo: 0x4a3d22 }, EDGE = { canyon: 0xc49a6c, bosco: 0x5f5236, neve: 0xf2f7ff, campagna: 0x8f8a5a }, WING = { grillo: 0, mulo: 1, vespro: 1.12 };

export function createViews(scene, track, dust, skids, calm, look3d) {
  const cache = new Map(), shieldG = new THREE.IcosahedronGeometry(2.35, 2).scale(.8, .62, 1.05);
  const modelFor = r => { // i modelli si riusano da una gara all'altra
    const key = r.car + r.paint.join(); if (!cache.has(key)) { const m = createCarModel(r.paint, CARS[r.car].shape, WING[r.car], look3d); m.shield = new THREE.Mesh(shieldG, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { k: { value: .3 } }, vertexShader: 'varying vec3 n,e,p;void main(){vec4 m=modelViewMatrix*vec4(position,1.);n=normalize(normalMatrix*normal);e=normalize(-m.xyz);p=position;gl_Position=projectionMatrix*m;}', fragmentShader: 'varying vec3 n,e,p;uniform float k;void main(){float f=pow(1.-abs(dot(normalize(n),normalize(e))),2.2);float g=smoothstep(.90,1.,max(abs(sin(p.y*9.)),max(abs(sin(p.x*7.+p.y*4.)),abs(sin(p.x*7.-p.y*4.)))));gl_FragColor=vec4(vec3(.35,1.7,2.6)*(f*2.2+g*.35+.05)*k*3.,1.);}' })); m.shield.position.y = .75; m.group.add(m.shield); scene.add(m.group); cache.set(key, m); } return cache.get(key);
  };
  const dustOf = c => { const p = track.samples[c.idx]; return c.surf === 'bordo' || c.surf === 'asfalto' ? EDGE[p.zone] : p.zone === 'bosco' && c.surf === 'sterrato' ? 0x9a7b58 : SURFACES[c.surf].dust; };

  function view(r, slot) {
    const c = r.c, v = { r, old: null, pose: { x: c.x, y: c.y, z: c.z, h: c.h }, pitch: 0, model: modelFor(r) };
    v.remodel = () => { v.model.group.visible = false; v.model = modelFor(r); v.model.group.visible = true; };
    v.save = () => { v.old = { x: c.x, y: c.y, z: c.z, h: c.h }; };
    v.fx = near => { // dopo ogni passo di fisica: urti, polvere e tracce
      for (const e of c.events) {
        if (e.type === 'wall' && near) for (let k = 0; k < 12; k++) dust.emit(c.x - c.q.tz * Math.sign(c.lat), c.y + .5 + Math.random(), c.z + c.q.tx * Math.sign(c.lat), rand(7), Math.random() * 4, rand(7), .5 + Math.random() * .7, .7, dustOf(c), { alpha: .6 });
      }
      const fx = Math.sin(c.h), fz = Math.cos(c.h), sf = SURFACES[c.surf], q = Math.abs(c.slip), soft = c.surf !== 'asfalto', slide = c.grounded && c.speed > 5 && (q > .17 || c.spin || (r.input?.hand && !r.cpu));
      [-1, 1].forEach((s, w) => {
        const x = c.x - fx * 1.28 + fz * -.82 * s, z = c.z - fz * 1.28 - fx * -.82 * s, amount = r.cpu ? .6 : 1;
        skids.mark(slot * 2 + w, x, c.y, z, -fz, fx, near && c.grounded && c.speed > 3 ? (slide ? .75 : soft ? .3 : 0) : 0, c.surf);
        if (!near || !c.grounded || c.speed < 6) return;
        if (Math.random() < (sf.dust ? .16 + c.speed / 130 + q * .8 : slide ? .4 : 0) * amount) dust.emit(x + rand(.4), c.y + .3, z + rand(.4), c.vx * .3 + rand(3), .8 + Math.random() * 1.4, c.vz * .3 + rand(3), .7 + Math.random() * .6 + q * .6, .45 + Math.random() * .4, sf.dust ? dustOf(c) : 0xd9d9dc, { alpha: .3 + Math.min(.2, q * .5) });
        if (!soft && c.speed > 15 && Math.random() < .3 * amount) dust.emit(x + rand(.3), c.y + .2, z + rand(.3), c.vx * .5 + rand(2), 1 + Math.random() * 1.6, c.vz * .5 + rand(2), .6 + Math.random() * .5, .4, 0xdfe6ec, { alpha: .13, grow: 3 });
        if (soft && Math.random() < (.25 + q * 1.5) * amount) dust.emit(x, c.y + .15, z, c.vx * .55 + rand(5), 2 + Math.random() * 3, c.vz * .55 + rand(5), .07 + Math.random() * .08, .5, CLOD[c.surf], { alpha: .95, grow: 0, heavy: true });
      });
      if (c.slowT > 0 && near && Math.random() < .5) dust.emit(c.x + rand(2), c.y + .4 + Math.random(), c.z + rand(2), rand(2), 2, rand(2), .3, .4, 0xff5fa8, { alpha: .8, grow: 0 });
    };
    v.draw = (dt, a) => {
      const far = v.old && Math.abs(v.old.x - c.x) + Math.abs(v.old.z - c.z) > 4, o = v.old && !far ? v.old : c /* rimessa in pista: niente scivolata tra i due punti */, P = v.pose, m = v.model; P.x = lerp(o.x, c.x, a); P.y = lerp(o.y, c.y, a); P.z = lerp(o.z, c.z, a); P.h = o.h + Math.atan2(Math.sin(c.h - o.h), Math.cos(c.h - o.h)) * a;
      v.pitch = lerp(v.pitch, c.grounded ? -Math.atan(c.grad || 0) : clamp(-c.vy * .025, -.25, .25), ease(9, dt));
      m.group.position.set(P.x, P.y, P.z); m.group.rotation.set(v.pitch, P.h, 0, 'YXZ'); const B = c.body, k = ease(40, dt); m.body.rotation.set(lerp(m.body.rotation.x, B.pitch, k), 0, lerp(m.body.rotation.z, B.roll, k));
      m.body.position.y = lerp(m.body.position.y, calm ? Math.min(0, B.y) : B.y, k);
      for (const w of m.wheels) { w.spin.rotation.x += (!w.front && r.input?.hand && c.grounded ? 0 : (c.forward || 0) + (c.spin && c.grounded ? 9 : 0)) * dt / .36; if (w.front) w.pivot.rotation.y = lerp(w.pivot.rotation.y, -clamp(c.wheel * 1.15, -.6, .6), ease(22, dt)); }
      if (m.probe && look3d?.probes) look3d.probes.at(c.idx, m.probe); m.under.value = lerp(m.under.value, c.grounded ? 1 : .25, ease(12, dt)); m.flames.forEach(f => { f.visible = c.boosting; f.scale.setScalar(.8 + Math.random() * .5); }); m.stop.opacity = c.throttle < .1 && c.speed > 2 ? .9 : 0;
      m.shield.visible = c.shieldT > 0; if (m.shield.visible) m.shield.material.uniforms.k.value = c.shieldT < 1.2 ? .15 + .15 * Math.sin(c.shieldT * 24) : .26 + .06 * Math.sin(performance.now() * .008);
    };
    return v;
  }
  return { build(race) { for (const m of cache.values()) m.group.visible = false; return race.racers.map((r, i) => { const v = view(r, i); v.model.group.visible = true; v.model.body.rotation.set(0, 0, 0); return v; }); } };
}
