// Quello che si vede di un'auto: modello, assetto, polvere, tracce, scudo, corna dell'ariete, scintille e scie. La fisica resta in physics.js.
import * as THREE from 'three';
import { SURFACES, ARCADE, LEVELS } from './data.js';
import { createCarModel, lights } from './car-model.js';
import { DT } from './physics.js';

const lerp = (a, b, t) => a + (b - a) * t, ease = (r, dt) => 1 - Math.exp(-r * dt), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), rand = n => (Math.random() - .5) * n;
const CLOD = { sterrato: 0x6b4426, fango: 0x2b1c12, neve: 0xffffff, bordo: 0x4a3d22 }, EDGE = { canyon: 0xc49a6c, bosco: 0x5f5236, neve: 0xf2f7ff, campagna: 0x8f8a5a, macchia: 0xc8b083, mare: 0xd2c19a, risaia: 0xa98a5c, vulcano: 0x4a4241, gola: 0xd2a878, porto: 0x8c8377, molo: 0x8c8377 }, MUD = { sterrato: new THREE.Color(.24, .145, .08), fango: new THREE.Color(.085, .052, .033), neve: new THREE.Color(.80, .86, .95), bordo: new THREE.Color(.20, .16, .09) };

const levelOf = c => c.drift ? ARCADE.charge.filter(t => c.charge >= t).length : 0, HUE = LEVELS.map(h => new THREE.Color(h)), GAS = new THREE.Color(.31, .56, 1), GOLD = new THREE.Color(1, .55, .1);

// scia luminosa dai fanali quando si è in boost: due nastri che si assottigliano verso il fondo
function ribbon(scene, n = 26) {
  const pos = new Float32Array(n * 12), fade = new Float32Array(n * 4), idx = [], g = new THREE.BufferGeometry(), hue = { value: new THREE.Color(1, 1, 1) }, pts = [];
  for (let s = 0; s < 2; s++) for (let i = 0; i < n - 1; i++) { const a = (s * n + i) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } for (let i = 0; i < n * 2; i++) fade[i * 2] = fade[i * 2 + 1] = (1 - (i % n) / (n - 1)) ** 1.6;
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('fade', new THREE.BufferAttribute(fade, 1)); g.setIndex(idx);
  const k = { value: 0 }, m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { hue, k }, vertexShader: 'attribute float fade;varying float f;void main(){vec4 p=viewMatrix*vec4(position,1.);f=fade*smoothstep(1.6,5.5,-p.z);gl_Position=projectionMatrix*p;}', fragmentShader: 'varying float f;uniform vec3 hue;uniform float k;void main(){gl_FragColor=vec4(hue*f*k*2.6,1.);}' })); m.frustumCulled = false; m.visible = false; scene.add(m);
  return { hue: hue.value, hide() { m.visible = false; k.value = 0; pts.length = 0; },
    draw(P, w, back, on, dt) { k.value = lerp(k.value, on ? 1 : 0, ease(on ? 14 : 5, dt)); m.visible = k.value > .02; if (!m.visible) { pts.length = 0; return; } const sx = Math.sin(P.h), cz = Math.cos(P.h), head = [P.x - sx * back, P.y + .74, P.z - cz * back, cz * w, -sx * w]; if (!pts.length || Math.hypot(pts[0][0] - head[0], pts[0][2] - head[2]) > 30) { pts.length = 0; while (pts.length < n) pts.push([...head]); } else if (Math.hypot(pts[1][0] - head[0], pts[1][2] - head[2]) > .75) { pts.unshift(head); pts.length = n; } else pts[0] = head;
      for (let s = 0; s < 2; s++) for (let i = 0; i < n; i++) { const p = pts[i], o = (s * n + i) * 6, q = s ? -1 : 1, t = .05 * (1 - i / n) + .008; pos[o] = pos[o + 3] = p[0] + p[3] * q; pos[o + 2] = pos[o + 5] = p[2] + p[4] * q; pos[o + 1] = p[1] + t; pos[o + 4] = p[1] - t; } g.attributes.position.needsUpdate = true; } };
}

// look3d: { env, probes, small, track, world, night, eye, clip } del circuito attuale. clip: chi gioca, quando la telecamera lo segue
export function createViews(scene, dust, skids, calm, look3d) {
  const cache = new Map(), trails = [], hornG = new THREE.ConeGeometry(.17, 1.05, 12).rotateX(Math.PI / 2 - .32), hornM = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 1.3, 6) }), shieldG = new THREE.IcosahedronGeometry(2.35, 2).scale(.8, .62, 1.05);
  const modelFor = r => { // i modelli si riusano da una gara all'altra
    const key = r.car + r.paint.join(); if (!cache.has(key)) { const m = createCarModel(r.paint, r.car, look3d); lamps(m, r.car); m.shield = new THREE.Mesh(shieldG, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { k: { value: .3 }, hue: { value: new THREE.Color(.35, 1.7, 2.6) } }, vertexShader: 'varying vec3 n,e,p;void main(){vec4 m=modelViewMatrix*vec4(position,1.);n=normalize(normalMatrix*normal);e=normalize(-m.xyz);p=position;gl_Position=projectionMatrix*m;}', fragmentShader: 'varying vec3 n,e,p;uniform float k;uniform vec3 hue;void main(){float f=pow(1.-abs(dot(normalize(n),normalize(e))),2.2);float g=smoothstep(.90,1.,max(abs(sin(p.y*9.)),max(abs(sin(p.x*7.+p.y*4.)),abs(sin(p.x*7.-p.y*4.)))));gl_FragColor=vec4(hue*(f*2.2+g*.35+.05)*k*3.,1.);}' })); m.shield.position.y = .75; m.group.add(m.shield); m.horns = new THREE.Group(); for (const s of [-1, 1]) { const o = new THREE.Mesh(hornG, hornM); o.position.set(s * .52, .72, m.nose + .42); o.rotation.y = s * .16; m.horns.add(o); } m.horns.visible = false; m.body.add(m.horns); scene.add(m.group); cache.set(key, m); if (cache.size > 11) for (const [k, o] of cache) if (!o.group.visible && o !== m) { o.dispose(); o.shield.material.dispose(); scene.remove(o.group); cache.delete(k); break; } /* provando auto e livree la memoria del telefono non deve crescere */ } return cache.get(key);
  };
  // di notte ogni auto ha un alone sui fari e una macchia di luce a terra
  const poolG = new THREE.PlaneGeometry(7.5, 17, 1, 6).rotateX(-Math.PI / 2).translate(0, .16, 10.4), glowM = (r, g, b) => new THREE.SpriteMaterial({ map: glowT, color: new THREE.Color(r, g, b), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0 });
  const glowT = (() => { const c = document.createElement('canvas'); c.width = 128; c.height = 64; const g = c.getContext('2d'); g.fillRect(0, 0, 128, 64); g.globalCompositeOperation = 'lighter'; for (const x of [34, 94]) { const q = g.createRadialGradient(x, 32, 0, x, 32, 32); q.addColorStop(0, '#fff'); q.addColorStop(.22, '#6a6a6a'); q.addColorStop(.55, '#1c1c1c'); q.addColorStop(1, '#000'); g.fillStyle = q; g.fillRect(0, 0, 128, 64); } return new THREE.CanvasTexture(c); })();
  const poolM = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -40, vertexShader: 'varying vec2 v;void main(){v=vec2(uv.x*2.-1.,1.-uv.y);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 v;void main(){float t=clamp(1.-v.y,0.,1.),w=mix(.22,.95,t);float a=smoothstep(1.,.15,abs(v.x)/w)*smoothstep(0.,.16,t)*pow(1.-t,1.3);gl_FragColor=vec4(vec3(1.,.90,.68)*a*.42,1.);}' });
  function lamps(m, kind) { const L = lights(kind), pool = new THREE.Mesh(poolG, poolM), front = new THREE.Sprite(glowM(1.5, 1.35, 1)), rear = new THREE.Sprite(glowM(.9, .05, .03)); front.position.set(0, L.y, L.z + .25); front.scale.set(2.9, 1.45, 1); rear.position.set(0, .82, L.tail - .15); rear.scale.set(2.7, 1.35, 1); pool.renderOrder = 2; m.night = [pool, front, rear]; m.group.add(...m.night); }
  const dustOf = c => { const track = look3d.track, p = track.samples[c.idx]; if (track.def.wet && c.surf !== 'neve') return 0x574635; if (c.surf === 'sterrato' && p.zone !== 'bosco') return EDGE[p.zone]; return c.surf === 'bordo' || c.surf === 'asfalto' ? EDGE[p.zone] : p.zone === 'bosco' && c.surf === 'sterrato' ? 0x9a7b58 : SURFACES[c.surf].dust; };

  function view(r, slot) {
    const c = r.c, v = { r, old: null, eye: false /* si guarda da questa auto */, pose: { x: c.x, y: c.y, z: c.z, h: c.h }, pitch: 0, model: modelFor(r) };
    v.remodel = () => { v.model.group.visible = false; v.model = modelFor(r); v.model.group.visible = true; };
    v.save = () => { v.old = { x: c.x, y: c.y, z: c.z, h: c.h }; };
    v.fx = near => { // dopo ogni passo di fisica: urti, polvere e tracce
      for (const e of c.events) {
        if (e.type === 'wall' && near) for (let k = 0; k < 12; k++) dust.emit(c.x - c.q.tz * Math.sign(c.lat), c.y + .5 + Math.random(), c.z + c.q.tx * Math.sign(c.lat), rand(7), Math.random() * 4, rand(7), .5 + Math.random() * .7, .7, dustOf(c), { alpha: .6 });
      }
      const fx = Math.sin(c.h), fz = Math.cos(c.h), sf = SURFACES[c.surf], q = Math.abs(c.slip), soft = c.surf !== 'asfalto', slide = c.grounded && c.speed > 5 && (q > .17 || c.spin || (r.input?.hand && !r.cpu));
      [-1, 1].forEach((s, w) => {
        const x = c.x - fx * 1.3 + fz * -v.model.track * s, z = c.z - fz * 1.3 - fx * -v.model.track * s, amount = r.cpu ? .6 : 1;
        skids.mark(slot * 2 + w, x, c.y, z, -fz, fx, near && c.grounded && c.speed > 3 ? (slide ? .75 : soft ? .3 : 0) : 0, c.surf);
        if (!near || !c.grounded || c.speed < 6) return;
        if (Math.random() < (sf.dust ? .16 + c.speed / 130 + q * .8 : slide ? .4 : 0) * amount) dust.emit(x + rand(.4), c.y + .3, z + rand(.4), c.vx * .3 + rand(3), .8 + Math.random() * 1.4, c.vz * .3 + rand(3), .7 + Math.random() * .6 + q * .6, .45 + Math.random() * .4, sf.dust ? dustOf(c) : 0xd9d9dc, { alpha: .3 + Math.min(.2, q * .5) });
        if (!soft && c.speed > 15 && Math.random() < .3 * amount) dust.emit(x + rand(.3), c.y + .2, z + rand(.3), c.vx * .5 + rand(2), 1 + Math.random() * 1.6, c.vz * .5 + rand(2), .6 + Math.random() * .5, .4, 0xdfe6ec, { alpha: .13, grow: 3 });
        if (soft && Math.random() < (.25 + q * 1.5) * amount) dust.emit(x, c.y + .15, z, c.vx * .55 + rand(5), 2 + Math.random() * 3, c.vz * .55 + rand(5), .07 + Math.random() * .08, .5, CLOD[c.surf], { alpha: .95, grow: 0, heavy: true });
      });
      // scintille: ambra appena si derapa, poi azzurre, arancio e fucsia a ogni livello di turbo
      if (c.drift && near && c.grounded) { const L = levelOf(c), n = r.cpu ? 1 : L ? 3 : 1; if (L > (v.level || 0)) for (let k = 0; k < 16; k++) dust.emit(c.x - fx * 1.4 + rand(1.6), c.y + .25, c.z - fz * 1.4 + rand(1.6), c.vx * .5 + rand(9), 2 + Math.random() * 5, c.vz * .5 + rand(9), .11 + Math.random() * .1, .45, HUE[L], { alpha: 1, grow: 0, heavy: true, glow: true }); v.level = L;
        for (let k = 0; k < n; k++) for (const s of [-1, 1]) if (Math.random() < (L ? .8 : .45)) dust.emit(c.x - fx * 1.35 - fz * v.model.track * s, c.y + .12, c.z - fz * 1.35 + fx * v.model.track * s, c.vx * .45 - fx * 3 + rand(5), 1 + Math.random() * (2.5 + L), c.vz * .45 - fz * 3 + rand(5), .06 + Math.random() * .05 + L * .018, .22 + Math.random() * .25, HUE[L], { alpha: 1, grow: 0, heavy: true, glow: true }); } else if (!c.drift) { if (v.level) v.hue = HUE[v.level]; v.level = 0; }
      if (c.spinT > 0 && near) for (let k = 0; k < 2; k++) dust.emit(c.x + rand(3), c.y + .3, c.z + rand(3), rand(4), 1 + Math.random() * 2, rand(4), .9 + Math.random() * .8, .6, c.surf === 'asfalto' ? 0xd9d9dc : dustOf(c), { alpha: .4 });
      const D = v.model, K = MUD[c.surf]; if (K && c.grounded && c.speed > 5) { D.mudK.value = Math.min(1, D.mudK.value + (c.surf === 'fango' ? .0011 : .00028)); D.mudC.lerp(K, .003); } else if (look3d.track.def.wet && c.surf === 'asfalto') D.mudK.value = Math.max(.2, D.mudK.value - .0004);
      if (c.slowT > 0 && near && Math.random() < .5) dust.emit(c.x + rand(2), c.y + .4 + Math.random(), c.z + rand(2), rand(2), 2, rand(2), .3, .4, 0xff5fa8, { alpha: .8, grow: 0 });
    };
    v.draw = (dt, a) => {
      const far = v.old && Math.abs(v.old.x - c.x) + Math.abs(v.old.z - c.z) > 4, o = v.old && !far ? v.old : c /* rimessa in pista: niente scivolata tra i due punti */, P = v.pose, m = v.model; P.x = lerp(o.x, c.x, a); P.y = lerp(o.y, c.y, a); P.z = lerp(o.z, c.z, a); P.h = o.h + Math.atan2(Math.sin(c.h - o.h), Math.cos(c.h - o.h)) * a;
      v.pitch = lerp(v.pitch, c.grounded ? -Math.atan(c.grad || 0) : clamp(-c.vy * .025, -.25, .25), ease(9, dt));
      m.group.position.set(P.x, P.y, P.z); m.group.rotation.set(v.pitch, P.h, 0, 'YXZ'); const B = c.body, k = ease(40, dt); m.body.rotation.set(lerp(m.body.rotation.x, B.pitch, k), 0, lerp(m.body.rotation.z, B.roll, k));
      m.body.position.y = lerp(m.body.position.y, calm ? Math.min(0, B.y) : B.y, k);
      for (const w of m.wheels) { w.spin.rotation.x += (!w.front && r.input?.hand && c.grounded ? 0 : (c.forward || 0) + (c.spin && c.grounded ? 9 : 0)) * dt / m.radius; if (w.front) w.pivot.rotation.y = lerp(w.pivot.rotation.y, -clamp(c.wheel * 1.15, -.6, .6), ease(22, dt)); }
      if (look3d.probes) look3d.probes.at(c.idx, m.probe); const lum = look3d.world.inside(c.idx); m.cave.setRGB(...lum.map(x => .16 + .84 * x)); for (const o of m.night) o.visible = look3d.night;
      if (look3d.night) { const e = look3d.eye, dx = e.x - P.x, dz = e.z - P.z, f = (dx * Math.sin(P.h) + dz * Math.cos(P.h)) / (Math.hypot(dx, dz) + .1); m.night[0].visible = c.grounded && !!r.cpu; m.night[1].material.opacity = Math.max(0, f - .1); m.night[1].visible = !v.eye; m.night[2].material.opacity = Math.max(0, -f - .1) * (v.eye ? 0 : 1) * (c.throttle < .1 && c.speed > 2 ? 1 : .45); } m.under.value = lerp(m.under.value, c.grounded ? 1 : .25, ease(12, dt)); if (c.boosting && !v.lit) m.hue.copy(c.ramT > 0 ? HUE[3] : c.turboT > 0 ? v.hue || GOLD : GAS); if (!c.boosting && !(c.turboT > 0)) v.hue = null; v.lit = c.boosting; m.flames.forEach(f => { f.visible = c.boosting; const s = .95 + Math.random() * .4; f.scale.set(s * 1.15, s * 1.15, s * 1.45); });
      if (v.trail) { v.trail.hue.copy(m.hue); v.trail.draw(P, m.track * .92, -m.tail, c.boosting && !v.eye, dt); } m.stop.opacity = c.throttle < .1 && c.speed > 2 ? .9 : 0;
      if (look3d.clip && r !== look3d.clip) { const e = look3d.eye; m.group.visible = (e.x - P.x) ** 2 + (e.z - P.z) ** 2 > 6.5 || Math.abs(e.y - P.y) > 3; } // chi sta attaccato dietro non copre la vista
      const ram = c.ramT > 0, left = ram ? c.ramT : c.shieldT; m.horns.visible = ram && (left > 1 || Math.sin(left * 24) > 0); m.shield.visible = left > 0; if (left > 0) { const U = m.shield.material.uniforms; ram ? U.hue.value.setRGB(1.5, .5, 2.6) : U.hue.value.setRGB(.35, 1.7, 2.6); U.k.value = (left < 1.2 ? .15 + .15 * Math.sin(left * 24) : .26 + .06 * Math.sin(performance.now() * .008)) * (ram ? .42 : 1); }
    };
    return v;
  }
  return { hide() { for (const m of cache.values()) m.group.visible = false; for (const t of trails) t?.hide(); }, relight() { for (const m of cache.values()) { m.setEnv(look3d.env, look3d.probes.first); m.mudK.value = .25; } }, build(race) { for (const m of cache.values()) m.group.visible = false; for (const t of trails) t?.hide(); return race.racers.map((r, i) => { const v = view(r, i); if (!calm && (!look3d.small || r === race.me)) v.trail = trails[i] ||= ribbon(scene); v.model.group.visible = true; v.model.body.rotation.set(0, 0, 0); return v; }); } };
}
