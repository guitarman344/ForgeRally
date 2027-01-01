// Cuore della grafica: materiali con luce fisica, ombre fisse del paesaggio, foschia e passata finale (bagliori, colore, scia di velocità).
import * as THREE from 'three';

export const SUN = new THREE.Vector3(.60, .56, -.50).normalize(); // direzione della luce: cambia con il circuito
const U = { // valori condivisi da tutti i materiali
  sunMap: { value: null }, sunMat: { value: new THREE.Matrix4() }, sunDir: { value: SUN }, time: { value: 0 }, detailN: { value: null },
  haze: { value: new THREE.Color(.50, .62, .78) }, hazeSun: { value: new THREE.Color(1.25, .86, .52) }, hazeK: { value: 1 }, wetK: { value: 0 }, flash: { value: 0 },
};
// luce del circuito: sole, foschia, strada bagnata e colori della passata finale
export const LIGHT = { expo: 1.55, sat: 1.09, contrast: .16, tint: new THREE.Vector3(1, 1, 1), beam: new THREE.Vector3(1, .72, .42), night: false };
export function setLook(L, wet = 0) { SUN.set(...L.sun).normalize(); U.haze.value.setRGB(...L.haze); U.hazeSun.value.setRGB(...L.hazeSun); U.hazeK.value = L.hazeK; U.wetK.value = wet; U.flash.value = 0; const m = Math.max(...L.hazeSun, .001); Object.assign(LIGHT, { expo: L.expo, sat: L.sat, contrast: L.contrast, night: L.night }); LIGHT.tint.set(...L.tint); LIGHT.beam.set(...L.hazeSun).multiplyScalar(Math.min(1, m) / m); }
export const FLASH = U.flash, setFlash = v => { U.flash.value = v; }; // lampi del temporale
export const tickGfx = dt => { U.time.value = (U.time.value + dt) % 3600; };

const HEAD = `float refl=0., pud=0.; varying vec3 vWPos; uniform highp sampler2DShadow sunMap; uniform mat4 sunMat; uniform vec3 sunDir, haze, hazeSun; uniform sampler2D detailN; uniform float time, hazeK, wetK, flash;
float sunMask(vec3 p, vec3 n){ vec3 c=(sunMat*vec4(p+n*.22,1.)).xyz*.5+.5; if(min(c.x,c.y)<.002||max(c.x,c.y)>.998||c.z>1.) return 1.; c.z-=.0011; float s=0.; const float e=.00026;
  s+=texture(sunMap,c+vec3(-e,-e*.4,0.)); s+=texture(sunMap,c+vec3(e*.4,-e,0.)); s+=texture(sunMap,c+vec3(e,e*.4,0.)); s+=texture(sunMap,c+vec3(-e*.4,e,0.)); return s*.25; }
vec3 air(vec3 col, vec3 p){ vec3 d=p-cameraPosition; float l=length(d); d/=l; float k=1.-exp(-l*.00135*hazeK*exp(-max(0.,(p.y+cameraPosition.y)*.5-6.)*.012)-l*l*.0000011*hazeK); float s=pow(max(dot(d,sunDir),0.),7.); return mix(col,mix(haze,hazeSun,s*.75)*(1.+flash*2.),clamp(k,0.,.94)); }
float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); vec4 h=fract(sin(vec4(dot(i,vec2(12.98,78.23)),dot(i+vec2(1,0),vec2(12.98,78.23)),dot(i+vec2(0,1),vec2(12.98,78.23)),dot(i+1.,vec2(12.98,78.23))))*4375.85); return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y); }
`;
const WIND = { tree: 'float sw=sin(time*1.7+wAt.x*.21+wAt.z*.17)+.4*sin(time*4.1+position.y*5.+wAt.x); transformed.x+=sw*.012*position.y; transformed.z+=sw*.008*position.y;', grass: 'float sw=sin(time*2.6+wAt.x*.5+wAt.z*.4)+.5*sin(time*6.+wAt.x*2.); transformed.x+=sw*.07*position.y; transformed.z+=sw*.05*position.y;', folk: 'float ph=wAt.x*3.7+wAt.z*5.3; transformed.y+=abs(sin(time*(4.2+fract(ph)*1.6)+ph))*.13*step(.9,fract(ph*.37)+.55); transformed.x+=sin(time*2.3+ph)*.03*position.y;' };

// opzioni: ground = grana fine a terra, snow = neve sulle superfici piane, wind, leaf = fogliame, rough = lucentezza nel canale alfa della texture
export function patch(m, { ground = 0, snow = 0, wind = '', leaf = false, rough = false, macro = 0, wet = '', cave = null, lava = null } = {}) {
  m.fog = false; m.customProgramCacheKey = () => [ground, snow, wind, leaf, rough, macro, wet, !!cave, lava].join();
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, cave && { cave }); // cave: buio della galleria, uno per auto
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWPos; uniform float time;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n#ifdef USE_INSTANCING\nvec3 wAt=instanceMatrix[3].xyz;\n#else\nvec3 wAt=modelMatrix[3].xyz;\n#endif\n${WIND[wind] || ''}`)
      .replace('#include <project_vertex>', '#include <project_vertex>\n{ vec4 w=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nw=instanceMatrix*w;\n#endif\nvWPos=(modelMatrix*w).xyz; }');
    let f = s.fragmentShader.replace('#include <common>', '#include <common>\n' + HEAD + (cave ? 'uniform vec3 cave;\n' : '')).replace('#include <opaque_fragment>', `#include <opaque_fragment>\n#ifdef OPAQUE\ngl_FragColor.a=1.-refl;\n#endif\n${cave ? 'gl_FragColor.rgb*=cave;' : ''}gl_FragColor.rgb=air(gl_FragColor.rgb,vWPos);`)
      .replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight );\ndirectLight.color*=sunMask(vWPos,inverseTransformDirection(nonPerturbedNormal,viewMatrix));'));
    if (rough) f = f.replace('#include <map_fragment>', '#include <map_fragment>\nfloat texR=sampledDiffuseColor.a; diffuseColor.a=opacity;').replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor*texR,.06,1.);');
    // quanto è bagnato il punto: pozzanghere nelle conche, asfalto umido, ghiaccio sulla neve. refl finisce nel canale alfa e guida i riflessi.
    if (wet) f = f.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n' + {
      asfalto: '{ float q=n2(vWPos.xz*.16)+.5*n2(vWPos.xz*.43)+.22*n2(vWPos.xz*1.7); float road=smoothstep(.17,.20,min(vMapUv.x,1.-vMapUv.x)); pud=smoothstep(1.34-.58*wetK,1.42-.51*wetK,q)*road; float damp=max(smoothstep(1.02,1.36,q)*.8,wetK*.9)*road; diffuseColor.rgb*=mix(1.,.55,damp)*mix(1.,.62,pud); roughnessFactor=mix(mix(roughnessFactor,.34,damp),.035,pud); refl=max(damp*.34,pud); }',
      sterrato: '{ float q=n2(vWPos.xz*.19)+.5*n2(vWPos.xz*.63); pud=max(smoothstep(.30,.12,roughnessFactor),smoothstep(1.10,1.20,q)*.92)*wetK; diffuseColor.rgb*=mix(1.,.55,wetK)*(1.-.35*pud); roughnessFactor=mix(mix(roughnessFactor,.55,wetK*.7),.045,pud); refl=max(pud*.85,wetK*.10); }',
      mare: '{ pud=1.; roughnessFactor=.07; refl=.55; }',
      fango: '{ float q=n2(vWPos.xz*.21)+.5*n2(vWPos.xz*.7); pud=max(smoothstep(.45,.16,roughnessFactor),smoothstep(1.02,1.12,q)*.95); diffuseColor.rgb*=1.-.45*pud; roughnessFactor=mix(roughnessFactor,.04,pud); refl=pud*.9; }',
      neve: '{ float q=n2(vWPos.xz*.13)+.5*n2(vWPos.xz*.37); pud=smoothstep(1.02,1.2,q)*.8; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.42,.56,.70),pud*.75); roughnessFactor=mix(roughnessFactor,.09,pud); refl=pud*.62; }' }[wet]);
    if (macro) f = f.replace('#include <color_fragment>', `#include <color_fragment>\n{ float q=n2(vWPos.xz*.035)+.5*n2(vWPos.xz*.11+vWPos.y*.2)+.25*n2(vWPos.xz*.6); diffuseColor.rgb*=1.+(q-.87)*${macro.toFixed(2)}; }`);
    if (leaf) f = f.replace('#include <map_fragment>', '#include <map_fragment>\n{ vec2 a=dFdx(vMapUv)*512.,b=dFdy(vMapUv)*512.; diffuseColor.a*=1.+max(0.,.5*log2(max(dot(a,a),dot(b,b))))*.24; }' /* da lontano le foglie non si assottigliano */).replace('#include <normal_fragment_begin>', 'float faceDirection=1.; vec3 normal=normalize(vNormal); vec3 nonPerturbedNormal=normal;')
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n{ vec3 V=normalize(vWPos-cameraPosition); float t=pow(max(dot(V,sunDir),0.),3.)*sunMask(vWPos,vec3(0.)); reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(1.1,1.,.45)*(.10+t*.9); }');
    // lava: crosta nera che scorre piano con le crepe accese. 'cone': solo colate strette sui fianchi del vulcano
    if (lava) f = f.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + (lava === 'cone' ? '{ vec2 d=normalize(vWPos.xz-vec2(modelAt.x,modelAt.z)); float a=atan(d.y,d.x)+.16*n2(vec2(vWPos.y*.035,1.))+.05*n2(vec2(vWPos.y*.12,5.)), up=clamp(vWPos.y/200.,0.,1.); float r=n2(vec2(a*9.+40.,3.)); float k=smoothstep(.80-.10*up,.93,r)*smoothstep(.12,.55,up)+smoothstep(.90,1.02,up)*.5; totalEmissiveRadiance+=vec3(3.6,.75,.10)*k*(.6+.4*n2(vec2(a*30.,vWPos.y*.1+time*.5))); }' : '{ vec2 q=vWPos.xz*.16; q+=vec2(n2(q*1.3+time*.03),n2(q*1.3+7.-time*.025))*1.5; float a=abs(n2(q+time*.02)-.5), b=abs(n2(q*2.7-time*.03)-.5); float k=smoothstep(.16,.0,a)+.55*smoothstep(.10,.0,b); float h=smoothstep(.45,.85,n2(vWPos.xz*.05+time*.015)); k=clamp(k+h*.7,0.,1.5); totalEmissiveRadiance+=mix(vec3(.30,.02,.004),vec3(4.2,1.05,.13),k*k*.55)*(.35+k); }'));
    if (lava === 'cone') { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 modelAt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nmodelAt=modelMatrix[3].xyz;'); f = f.replace('#include <common>', '#include <common>\nvarying vec3 modelAt;'); }
    let nm = ''; if (ground) nm += `{ float fd=exp(-length(vWPos-cameraPosition)*.035); vec2 q=(texture2D(detailN,vWPos.xz*.37).xy+texture2D(detailN,vWPos.zx*.113+.3).xy-1.)*${ground.toFixed(2)}*fd; normal=normalize(normal+(viewMatrix*vec4(q.x,0.,q.y,0.)).xyz); }\n`;
    if (snow) nm += `{ float up=inverseTransformDirection(normal,viewMatrix).y+(n2(vWPos.xz*.8+vWPos.y)-.5)*.35; float k=smoothstep(.38,.62,up)*${snow.toFixed(2)}; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.91,1.),k); roughnessFactor=mix(roughnessFactor,.62,k); normal=normalize(mix(normal,nonPerturbedNormal,k*.6)); }\n`;
    if (wet === 'mare') nm += '{ float fd=exp(-length(vWPos-cameraPosition)*.004); vec2 p=vWPos.xz; vec2 q=(texture2D(detailN,p*.021+time*vec2(.010,.006)).xy+texture2D(detailN,p.yx*.053-time*vec2(.012,-.009)).xy+texture2D(detailN,p*.19+time*vec2(-.05,.04)).xy*.6-1.3)*(.10+.42*fd); normal=normalize(nonPerturbedNormal+(viewMatrix*vec4(q.x,0.,q.y,0.)).xyz); float cr=smoothstep(.62,.80,n2(p*.11+time*.22)*.6+n2(p*.47-time*.35)*.4); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.75,.85,.88),cr*fd*.35); }\n';
    else if (wet) nm += '{ vec2 rp=vec2(n2(vWPos.xz*5.+time*.9),n2(vWPos.zx*5.-time*.8))-.5; normal=normalize(mix(normal,normalize(nonPerturbedNormal+(viewMatrix*vec4(rp.x,0.,rp.y,0.)).xyz*.035),pud*.97)); }\n';
    if (nm) f = f.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + nm);
    s.fragmentShader = f;
  };
  return m;
}
export const std = (o = {}, p) => patch(new THREE.MeshStandardMaterial({ roughness: .9, metalness: 0, ...o }), p);
export const lacquer = (o = {}, p) => patch(new THREE.MeshPhysicalMaterial({ roughness: .32, metalness: 0, clearcoat: 1, clearcoatRoughness: .04, ...o }), p);

// Le ombre di pareti, alberi e insegne non cambiano mai: si calcolano una volta sola per tutta la pista e poi non costano quasi nulla.
let baked = null;
export function bakeSun(renderer, scene, box, size = 4096) {
  if (baked) { baked.depthTexture.dispose(); baked.dispose(); }
  const rt = new THREE.WebGLRenderTarget(size, size, { depthBuffer: true, generateMipmaps: false, format: THREE.RedFormat }); rt.depthTexture = new THREE.DepthTexture(size, size, THREE.UnsignedIntType); Object.assign(rt.depthTexture, { compareFunction: THREE.LessEqualCompare, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); baked = rt;
  const c = box.getCenter(new THREE.Vector3()), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 1400); cam.position.copy(c).addScaledVector(SUN, 700); cam.lookAt(c); cam.updateMatrixWorld(); const v = new THREE.Vector3(); let X = 0, Y = 0;
  for (let i = 0; i < 8; i++) { v.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).applyMatrix4(cam.matrixWorldInverse); X = Math.max(X, Math.abs(v.x)); Y = Math.max(Y, Math.abs(v.y)); }
  Object.assign(cam, { left: -X, right: X, top: Y, bottom: -Y }); cam.updateProjectionMatrix(); U.sunMap.value = null; const auto = renderer.shadowMap.enabled; renderer.shadowMap.enabled = false; renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, cam); renderer.setRenderTarget(null); renderer.shadowMap.enabled = auto;
  U.sunMat.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); U.sunMap.value = rt.depthTexture;
}
export const setDetail = t => { U.detailN.value = t; };

// Specchi del paesaggio: fotografie a 360° prese lungo la pista. La vernice riflette quelle più vicine all'auto.
export function createProbes(renderer, scene, track, world, n, size) {
  const list = [], up = new THREE.Vector3(); for (let k = 0; k < n; k++) {
    const p = track.samples[Math.round(k / n * track.N) % track.N], rt = new THREE.WebGLCubeRenderTarget(size, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), c = new THREE.CubeCamera(.4, 1000, rt);
    c.position.set(p.x, p.y + 1.25, p.z); up.copy(c.position); world.update(up); scene.add(c); c.updateMatrixWorld(true); c.update(renderer, scene); scene.remove(c); list.push(rt);
  }
  return { dispose() { list.forEach(t => t.dispose()); }, at(idx, u) { const f = idx / track.N * n, i = Math.floor(f) % n; u.PA.value = list[i].texture; u.PB.value = list[(i + 1) % n].texture; u.PK.value = f - Math.floor(f); }, first: list[0].texture };
}
export function mirror(m, u) { // la vernice trasparente (e i vetri) riflette le fotografie della pista
  const base = m.onBeforeCompile, key = m.customProgramCacheKey; m.customProgramCacheKey = () => key() + 'specchio';
  m.onBeforeCompile = (s, r) => { base(s, r); Object.assign(s.uniforms, u); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform samplerCube PA,PB; uniform float PK;')
    .replace('#include <lights_fragment_maps>', THREE.ShaderChunk.lights_fragment_maps.replace('clearcoatRadiance += getIBLRadiance( geometryViewDir, geometryClearcoatNormal, material.clearcoatRoughness );', '{ vec3 q=inverseTransformDirection(reflect(-geometryViewDir,geometryClearcoatNormal),viewMatrix); q=normalize(q+vec3(0.,.02,0.)); clearcoatRadiance+=min(mix(textureLod(PA,q,.6).rgb,textureLod(PB,q,.6).rgb,PK),vec3(9.))*1.5; }')); }; return m;
}

// Passate finali. Prima: riflessi sul bagnato cercati nell'immagine stessa e ombre di contatto. Poi: bagliori, raggi, messa a fuoco, scia, colore.
export function createPost(renderer, { samples = 4, small = false } = {}) {
  const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), mesh = new THREE.Mesh(tri); mesh.frustumCulled = false; const sc = new THREE.Scene(); sc.add(mesh);
  const pass = (fs, uniforms, defines = {}) => new THREE.ShaderMaterial({ uniforms, defines, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 v;void main(){v=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'varying vec2 v;\n' + fs });
  const O = { type: THREE.HalfFloatType, depthBuffer: false }, main = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) }), lit = new THREE.WebGLRenderTarget(4, 4, O), chain = Array.from({ length: 5 }, () => new THREE.WebGLRenderTarget(4, 4, O)), V = () => ({ value: null }), V2 = () => ({ value: new THREE.Vector2() });
  const solve = pass(`uniform sampler2D t;uniform highp sampler2D z;uniform mat4 pm,ip,vm;uniform vec2 px;
    vec3 P(vec2 u){vec4 p=ip*vec4(vec3(u,texture2D(z,u).r)*2.-1.,1.);return p.xyz/p.w;}
    float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
    vec3 N(vec3 p,float w){vec3 a=P(v+vec2(px.x*w,0.))-p,b=p-P(v-vec2(px.x*w,0.)),c=P(v+vec2(0.,px.y*w))-p,d=p-P(v-vec2(0.,px.y*w));return normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(d.z)?c:d));}
    void main(){vec4 s=texture2D(t,v);vec3 c=max(s.rgb,vec3(0.));float r=1.-s.a,zz=texture2D(z,v).r;
      if(zz<1.){vec3 p=P(v);
        #ifdef AO
        if(p.z>-70.){vec3 n=N(p,1.);float o=0.,a=ign(gl_FragCoord.xy)*6.2832,R=.85;for(int i=0;i<10;i++){float k=(float(i)+.5)/10.;vec2 q=vec2(cos(a),sin(a))*sqrt(k)*R*pm[1][1]*.5/-p.z;q.x*=px.x/px.y;a+=2.39996;vec3 d=P(v+q)-p;float l=length(d);o+=max(0.,dot(n,d)/(l+.001)-.2)*smoothstep(R*1.6,R*.3,l);}c*=1.-min(.62,o/10.*1.75)*smoothstep(70.,35.,-p.z);}
        #endif
        if(r>.03){vec3 V=normalize(p),up=(vm*vec4(0.,1.,0.,0.)).xyz,n=N(p,3.);if(dot(n,up)<.7)n=up;n=normalize(mix(n,up,.35));vec3 d=reflect(V,n);float F=mix(.30,1.,pow(clamp(1.+dot(V,n),0.,1.),2.6))*r,j=ign(gl_FragCoord.xy),st=.22,l=st*(.4+j);vec3 hit=vec3(0.);float ok=0.;vec2 u=v;float lz=1.;
          for(int i=0;i<STEPS;i++){vec3 q=p+d*l;vec4 h=pm*vec4(q,1.);u=h.xy/h.w*.5+.5;if(q.z>-.35||u.x<0.||u.x>1.||u.y<0.||u.y>1.){lz=0.;break;}lz=texture2D(z,u).r;float g=P(u).z-q.z;if(lz<1.&&g>0.&&g<st*1.6+.25){float a=l-st,b=l;for(int k=0;k<5;k++){float m=(a+b)*.5;vec3 w=p+d*m;h=pm*vec4(w,1.);vec2 e=h.xy/h.w*.5+.5;if(P(e).z>w.z){b=m;u=e;}else a=m;}ok=1.;break;}st*=GROW;l+=st;}
          if(ok<.5&&lz>=1.)ok=.85; vec2 e=smoothstep(vec2(0.),vec2(.10,.12),u)*smoothstep(vec2(0.),vec2(.10,.05),1.-u);hit=min(texture2D(t,u).rgb,vec3(9.));c=mix(c,hit*.92,F*ok*e.x*e.y);}
      } gl_FragColor=vec4(c,1.);}`, { t: V(), z: V(), pm: { value: new THREE.Matrix4() }, ip: { value: new THREE.Matrix4() }, vm: { value: new THREE.Matrix4() }, px: V2() }, small ? { STEPS: 16, GROW: '1.32' } : { STEPS: 30, GROW: '1.16', AO: 1 });
  const down = pass('uniform sampler2D t;uniform vec2 px;uniform float first;vec3 g(vec2 o){vec3 c=min(texture2D(t,v+o*px).rgb,vec3(14.));if(first>.5){float l=max(c.r,max(c.g,c.b));c*=max(0.,l-1.05)/max(l,.001);}return c;}void main(){gl_FragColor=vec4((g(vec2(0.))*2.+g(vec2(-1.))+g(vec2(1.))+g(vec2(1.,-1.))+g(vec2(-1.,1.)))/6.,1.);}', { t: V(), px: V2(), first: { value: 0 } });
  const up = pass('uniform sampler2D t;uniform vec2 px;void main(){vec3 c=vec3(0.);c+=texture2D(t,v+px*vec2(-1.,0.)).rgb+texture2D(t,v+px*vec2(1.,0.)).rgb+texture2D(t,v+px*vec2(0.,1.)).rgb+texture2D(t,v+px*vec2(0.,-1.)).rgb;gl_FragColor=vec4(c*.25,1.);}', { t: V(), px: V2() }); up.blending = THREE.AdditiveBlending; up.transparent = true;
  const last = pass(`uniform sampler2D t,b,b2;uniform highp sampler2D z;uniform float speed,time,expo,focus,lens,asp,nf,sat,con;uniform vec3 tint,beam;uniform vec2 sunAt;uniform float sunOn;
    vec3 aces(vec3 x){x*=.62;const mat3 A=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777),B=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);x=A*x;x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.432951)+.238081);return clamp(B*x,0.,1.);}
    float D(vec2 u){float d=texture2D(z,u).r*2.-1.;return 2.*nf*1000./(1000.+nf-d*(1000.-nf));} float co(vec2 u){float d=D(u);return clamp((abs(d-focus)-focus*.05-1.6)/d*lens,0.,1.);}
    void main(){ vec2 d=v-vec2(.5,.52);float r=dot(d,d);vec3 c=texture2D(t,v).rgb;
      if(lens>0.){float k=co(v),w=1.;vec3 s=c;float a=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2832;for(int i=0;i<TAPS;i++){a+=2.39996;vec2 q=vec2(cos(a),sin(a)*asp)*sqrt((float(i)+.5)/float(TAPS))*.0105;float e=co(v+q),f=max(step(.6,e*1.2-length(q)*20.)*e,k);s+=min(texture2D(t,v+q*max(k,e*.8)).rgb,vec3(7.))*f;w+=f;}c=s/w;}
      if(speed>.02){vec2 s=d*smoothstep(.07,.45,r)*speed*.052;for(int i=1;i<6;i++)c+=texture2D(t,v-s*float(i)*.4).rgb;c/=6.;}
      vec3 bl=texture2D(b,v).rgb;c+=bl*.16; if(sunOn>.0){vec2 q=v-sunAt;c+=beam*sunOn*(.08*exp(-dot(q,q)*7.));
        vec3 g=vec3(0.);vec2 st=(clamp(sunAt,-.6,1.6)-v)/float(RAYS)*.85;float w=1.;for(int i=1;i<=RAYS;i++){g+=min(texture2D(b2,v+st*float(i)).rgb,vec3(3.))*w;w*=.93;}c+=g/float(RAYS)*mix(beam,vec3(1.),.25)*.34*sunOn;}
      c=aces(c*tint*expo); float l=dot(c,vec3(.2126,.7152,.0722)); c=max(mix(vec3(l),c,sat),0.); c=mix(c,c*c*(3.-2.*c),con); c*=1.-r*.42;
      c=mix(c*12.92,1.055*pow(max(c,vec3(.0)),vec3(1./2.4))-.055,step(.0031308,c)); c+=(fract(sin(dot(gl_FragCoord.xy+time,vec2(12.9898,78.233)))*43758.5453)-.5)/160.; gl_FragColor=vec4(c,1.); }`,
    { t: V(), b: V(), b2: V(), z: V(), speed: { value: 0 }, time: { value: 0 }, expo: { value: 1.55 }, focus: { value: 10 }, lens: { value: 0 }, asp: { value: 1 }, nf: { value: .3 }, sunAt: V2(), sunOn: { value: 0 }, sat: { value: 1.09 }, con: { value: .16 }, tint: { value: LIGHT.tint }, beam: { value: LIGHT.beam } }, small ? { TAPS: 12, RAYS: 8 } : { TAPS: 26, RAYS: 18 });
  const draw = (m, to) => { mesh.material = m; renderer.setRenderTarget(to); renderer.render(sc, cam); }, at = new THREE.Vector3(), fwd = new THREE.Vector3(); let info = {};
  return {
    resize(w, h) { main.setSize(w, h); lit.setSize(w, h); chain.forEach((c, i) => c.setSize(Math.max(2, w >> (i + 1)), Math.max(2, h >> (i + 1)))); },
    render(scene, camera, { speed = 0, focus = 10, lens = 0, light = false } = {}) {
      renderer.setRenderTarget(main); renderer.clear(); renderer.render(scene, camera); info = { calls: renderer.info.render.calls, tris: renderer.info.render.triangles };
      const s = solve.uniforms, out = light ? main : lit; // grafica leggera: niente riflessi cercati nell'immagine
      if (!light) { s.t.value = main.texture; s.z.value = main.depthTexture; s.pm.value.copy(camera.projectionMatrix); s.ip.value.copy(camera.projectionMatrixInverse); s.vm.value.copy(camera.matrixWorldInverse); s.px.value.set(1 / main.width, 1 / main.height); draw(solve, lit); }
      let src = out; chain.forEach((c, i) => { down.uniforms.t.value = src.texture; down.uniforms.px.value.set(.75 / src.width, .75 / src.height); down.uniforms.first.value = i ? 0 : 1; draw(down, c); src = c; });
      renderer.autoClear = false; for (let i = chain.length - 1; i > 0; i--) { up.uniforms.t.value = chain[i].texture; up.uniforms.px.value.set(1 / chain[i].width, 1 / chain[i].height); draw(up, chain[i - 1]); } renderer.autoClear = true;
      const u = last.uniforms; u.expo.value = LIGHT.expo; u.sat.value = LIGHT.sat; u.con.value = LIGHT.contrast; u.t.value = out.texture; u.z.value = main.depthTexture; u.b.value = chain[0].texture; u.b2.value = chain[2].texture; u.speed.value = speed; u.focus.value = focus; u.lens.value = lens; u.asp.value = main.width / main.height; u.nf.value = camera.near; u.time.value = U.time.value % 7; at.copy(camera.position).addScaledVector(SUN, 500).project(camera); camera.getWorldDirection(fwd); u.sunOn.value = Math.max(0, fwd.dot(SUN)); u.sunAt.value.set(at.x * .5 + .5, at.y * .5 + .5); draw(last, null); return info;
    },
  };
}

// Neve, foglie e pulviscolo che attraversano l'aria attorno alla telecamera
export function createAir(scene, count) {
  const seed = new Float32Array(count * 3); for (let i = 0; i < seed.length; i++) seed[i] = Math.random(); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(seed, 3));
  const K = { canyon: [[1.5, .95, .55], .045, [2.6, .12, .8], .55, 0], bosco: [[1.5, 1.15, .45], .05, [.5, -.25, .3], .75, 0], neve: [[1.5, 1.6, 1.8], .085, [1.4, -2.1, .6], .95, 0], campagna: [[1.5, .60, .14], .15, [2.3, -1.0, 1.1], 1, 1], macchia: [[1.5, 1.2, .7], .04, [1.2, -.1, .6], .6, 0], risaia: [[1.5, 1.35, .8], .045, [.9, -.35, .5], .7, 0], vulcano: [[5, 1.3, .22], .055, [1.3, 1.5, .5], .95, 0], gola: [[1.5, 1.15, .75], .04, [2.2, .2, .7], .5, 0], porto: [[1.5, 1.4, 1.2], .03, [1.6, -.4, .8], .5, 0], molo: [[1.6, 1.6, 1.5], .035, [2.4, .2, .9], .5, 0], mare: [[1.6, 1.6, 1.5], .035, [2.4, .3, .9], .4, 0] }, u = { cam: { value: new THREE.Vector3() }, time: U.time, col: { value: new THREE.Vector3(1, 1, 1) }, size: { value: .05 }, vel: { value: new THREE.Vector3() }, a: { value: 0 }, leaf: { value: 0 }, k: { value: 700 } };
  const m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: u, vertexShader: 'uniform vec3 cam,vel;uniform float time,size,k;varying float f,sp;void main(){const vec3 B=vec3(34.,16.,34.);vec3 p=position*B+vel*time*(.7+.6*position.zxy)+vec3(sin(time*1.3+position.y*40.),0.,cos(time*1.1+position.x*40.))*.5;p=mod(p-cam,B)-B*.5+cam;vec4 q=viewMatrix*vec4(p,1.);float d=-q.z;f=smoothstep(.8,2.6,d)*smoothstep(17.,9.,d);sp=position.x*6.28+time*(2.+4.*position.y);gl_PointSize=min(size*(.6+.8*position.y)*k/max(.5,d),28.);gl_Position=projectionMatrix*q;}',
    fragmentShader: 'uniform vec3 col;uniform float a,leaf;varying float f,sp;void main(){vec2 q=gl_PointCoord*2.-1.;float c=cos(sp),s=sin(sp);q=mat2(c,s,-s,c)*q;float r=mix(length(q),length(q*vec2(1.,1.4+1.6*abs(sin(sp*1.7)))),leaf);float o=smoothstep(1.,mix(.1,.75,leaf),r)*f*a;if(o<.01)discard;gl_FragColor=vec4(col,o);}' })); m.frustumCulled = false; m.renderOrder = 6; scene.add(m); let now = '', mix = 0;
  return { scale(k) { u.k.value = k; }, update(p, zone, dt) { u.cam.value.copy(p); if (zone !== now) { mix -= dt * 2.5; if (mix <= 0) { now = zone; mix = 0; const z = K[zone]; u.col.value.set(...z[0]); u.col.value.multiplyScalar(LIGHT.night ? .22 : 1); u.size.value = z[1]; u.vel.value.set(...z[2]); u.leaf.value = z[4]; } } else mix = Math.min(1, mix + dt * 1.5); u.a.value = now ? mix * K[now][3] : 0; } };
}

// Pioggia: strisce allungate dalla velocità relativa, sempre attorno alla telecamera. Tutto il movimento è nella scheda grafica.
export function createRain(scene, count) {
  const seed = new Float32Array(count * 3); for (let i = 0; i < seed.length; i++) seed[i] = Math.random(); const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0], 3)); g.setIndex([0, 1, 2, 1, 3, 2]); g.setAttribute('seed', new THREE.InstancedBufferAttribute(seed, 3)); g.instanceCount = count;
  const u = { cam: { value: new THREE.Vector3() }, off: { value: new THREE.Vector3() }, vel: { value: new THREE.Vector3(0, -11, 0) }, flash: U.flash, a: { value: 1 } }, was = new THREE.Vector3(), v = new THREE.Vector3(), W = new THREE.Vector3(2.2, -12, 1.2); let fresh = true;
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: u, vertexShader: 'attribute vec3 seed;uniform vec3 cam,off,vel;varying float f,e;void main(){const vec3 B=vec3(30.,18.,30.);vec3 p=mod(seed*B+off-cam,B)-B*.5+cam;vec3 s=vel*.026;float l=min(length(s),1.5);s=normalize(s);vec3 q=p-s*l*position.y;vec3 d=q-cameraPosition;float z=length(d);vec3 r=normalize(cross(s,d/z));q+=r*position.x*(.0035+z*.0009);f=smoothstep(.9,2.6,z)*smoothstep(15.,9.,z)*(.5+.5*seed.x);e=position.x;gl_Position=projectionMatrix*viewMatrix*vec4(q,1.);}', fragmentShader: 'uniform float a,flash;varying float f,e;void main(){gl_FragColor=vec4(vec3(.55,.62,.70)*(1.+flash*3.)*f*a*.26*(1.-e*e),1.);}' })); m.frustumCulled = false; m.renderOrder = 6; m.visible = false; scene.add(m);
  return { get on() { return m.visible; }, set on(v) { m.visible = v; fresh = true; }, dry(k) { u.a.value = 1 - k; }, update(p, dt) { if (!m.visible) return; if (dt > 0) { if (fresh || was.distanceTo(p) > 9) v.set(0, 0, 0); else v.lerp(u.vel.value.copy(p).sub(was).divideScalar(dt), Math.min(1, dt * 12)); was.copy(p); fresh = false; const o = u.off.value.addScaledVector(W, dt); o.x %= 30; o.y %= 18; o.z %= 30; } u.cam.value.copy(p); u.vel.value.copy(W).sub(v); } };
}
