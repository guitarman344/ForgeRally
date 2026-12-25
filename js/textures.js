// Tutte le texture nascono dal codice. Terra, roccia e cielo li calcola la scheda grafica in pochi istanti: colore, lucentezza e rilievo.
import * as THREE from 'three';

let seed = 11; export const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), mixc = (a, b, t) => [0, 1, 2].map(i => a[i] + (b[i] - a[i]) * t);

// rumori ripetibili: per = periodo, così i bordi della texture combaciano
const LIB = `
uint hu(uvec2 q){q=q*1664525u+1013904223u;q.x+=q.y*1664525u;q.y+=q.x*1664525u;q^=q>>16u;q.x+=q.y*1664525u;q.y+=q.x*1664525u;q^=q>>16u;return q.x;}
float h(vec2 p,vec2 per){p=mod(p,per);return float(hu(uvec2(p))&0xffffffu)/16777215.;}
float ns(vec2 u,vec2 per){vec2 p=u*per,i=floor(p),f=p-i;f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(h(i,per),h(i+vec2(1,0),per),f.x),mix(h(i+vec2(0,1),per),h(i+1.,per),f.x),f.y);}
float fbm(vec2 u,vec2 per){float s=0.,a=.5;for(int i=0;i<6;i++){s+=ns(u+float(i)*.137,per)*a;per*=2.;a*=.5;}return s;}
float rdg(vec2 u,vec2 per){float s=0.,a=.5;for(int i=0;i<5;i++){s+=(1.-abs(ns(u+float(i)*.21,per)*2.-1.))*a;per*=2.;a*=.5;}return s;}
vec2 cell(vec2 u,vec2 per){vec2 p=u*per,i=floor(p),f=p-i;float d=9.,id=0.;for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 g=vec2(x,y),q=i+g;vec2 o=vec2(h(q,per),h(q+vec2(37.,11.)*per+17.,per*1.));o=vec2(h(q,per),h(q.yx+5.,per.yx));float l=length(g+o*.8+.1-f);if(l<d){d=l;id=h(q+3.,per);}}return vec2(d,id);}
float ss(float a,float b,float x){return smoothstep(a,b,x);} vec3 C(float r,float g,float b){return pow(vec3(r,g,b)/255.,vec3(2.2));}
`;
function baker(renderer) {
  const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); const cam = new THREE.Camera(), sc = new THREE.Scene(), mesh = new THREE.Mesh(tri); mesh.frustumCulled = false; sc.add(mesh);
  const run = (w, h, fs, { srgb = false, half = false, wrap = true, mip = true } = {}) => {
    const rt = new THREE.WebGLRenderTarget(w, h, { depthBuffer: false, type: half ? THREE.HalfFloatType : THREE.UnsignedByteType, colorSpace: srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace, generateMipmaps: mip, minFilter: mip ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: wrap ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping, anisotropy: 8 });
    mesh.material = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, vertexShader: 'varying vec2 v;void main(){v=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'precision highp float;precision highp int;varying vec2 v;' + LIB + fs }); renderer.setRenderTarget(rt); renderer.render(sc, cam); renderer.setRenderTarget(null); mesh.material.dispose(); return rt.texture;
  };
  // body definisce H(uv) = altezza e A(uv, altezza) = colore + ruvidezza; bump = forza del rilievo
  const surface = (body, bump = 2, size = 1024) => ({ map: run(size, size, body + 'void main(){gl_FragColor=clamp(A(v,H(v)),0.,1.);}', { srgb: true }), normalMap: run(size, size, body + `void main(){float e=1./${size}.;float a=H(v),x=H(v+vec2(e,0.)),y=H(v+vec2(0.,e));vec3 n=normalize(vec3((a-x)*${bump.toFixed(1)}*${(size / 16).toFixed(1)},(a-y)*${bump.toFixed(1)}*${(size / 16).toFixed(1)},1.));gl_FragColor=vec4(n*.5+.5,1.);}`) });
  return { run, surface };
}
const v3 = c => `C(${c.map(x => x.toFixed(1)).join()})`;

// strada: u attraversa la pista, v segue la marcia
const road = ({ base, light, dark, edge, rut = 1, stones = .5, wet = 0, dry = .92 }) => `
float rl(float x,float c,float w){float k=(x-c)/w;return exp(-k*k);}
float ruts(vec2 u){float x=u.x+.016*sin(u.y*6.2832)+.010*sin(u.y*12.566+2.);float a=rl(x,.30,.022)+rl(x,.37,.018)*.8+rl(x,.47,.026)*.9+rl(x,.545,.018)*.7+rl(x,.64,.024)+rl(x,.71,.018)*.8;return a*(.45+.9*ns(u,vec2(8.,5.)));}
float H(vec2 u){float r=ruts(u);vec2 p=cell(u,vec2(150.)),q=cell(u+.3,vec2(60.));float st=ss(.42,.1,p.x)*step(.55,p.y)*.07+ss(.36,.05,q.x)*step(${(1 - stones * .28).toFixed(3)},q.y)*.2;float tr=ns(vec2(u.x,u.y),vec2(190.,9.))*.10+ns(u,vec2(70.,5.))*.12;float d=min(u.x,1.-u.x);return .5+fbm(u,vec2(9.))*.34+tr-r*.26*${rut.toFixed(2)}+st*(1.-.7*min(r,1.))+ss(.17,.05,d+(ns(u,vec2(5.,14.))-.5)*.08)*.12;}
vec4 A(vec2 u,float k){float b=fbm(u+.4,vec2(4.)),r=ruts(u),f=ns(u,vec2(330.));vec3 c=mix(${v3(dark)},${v3(light)},ss(.25,.72,b));c=mix(c,${v3(base)},.45);c=mix(c,${v3(light)},ss(.55,.95,ns(u,vec2(120.,6.)))*.35);c=mix(c,${v3(dark)}*.8,min(r,1.)*.42);
 vec2 p=cell(u,vec2(150.)),q=cell(u+.3,vec2(60.));float sp=ss(.40,.2,p.x)*step(.72,p.y),sq=ss(.34,.14,q.x)*step(${(1 - stones * .28).toFixed(3)},q.y);c=mix(c,mix(${v3(dark)}*.7,${v3(light)}*1.1,fract(p.y*17.)),sp*.6);c=mix(c,mix(${v3(dark)}*.85,${v3(light)}*1.15,fract(q.y*31.)),sq*.85);
 float d=min(u.x,1.-u.x)+(fbm(u,vec2(6.,12.))-.5)*.16;c=mix(c,${v3(edge)}*(.6+f*.7),ss(.17,.07,d));c*=.80+.4*f;c*=.72+.56*ss(.35,.95,k);float w=${wet.toFixed(2)}*ss(.50,.40,k-.12*b);c=mix(c,c*vec3(.42,.40,.40),w);return vec4(c,mix(${dry.toFixed(2)},.10,w));}`;
const asphalt = `
float ck(vec2 u){return abs(fbm(u,vec2(5.))-.485);}
float H(vec2 u){vec2 p=cell(u,vec2(230.));float d=min(u.x,1.-u.x);float g=ss(.155,.135,d+(fbm(u,vec2(5.,16.))-.5)*.05);return .5+ss(.5,.0,p.x)*.10*(1.-g)+fbm(u,vec2(6.))*.10-ss(.0035,.0,ck(u))*.07+g*(.05+fbm(u,vec2(60.))*.4);}
vec4 A(vec2 u,float k){vec2 p=cell(u,vec2(230.));float b=fbm(u,vec2(3.,4.)),d=min(u.x,1.-u.x),f=ns(u,vec2(400.));float l=.105+(b-.5)*.08+(p.y-.5)*.07*ss(.5,.1,p.x)+(f-.5)*.035;l-=.028*(exp(-pow((u.x-.36)/.045,2.))+exp(-pow((u.x-.64)/.045,2.)));l*=1.-.4*ss(.0035,.0,ck(u))*ss(.45,.6,b);vec3 c=vec3(l)*vec3(1.,.985,.97);float ro=.72+(b-.5)*.2;
 float ln=step(.176,d)*step(d,.187)+step(abs(u.x-.5),.0055)*step(fract(u.y*2.),.5);c=mix(c,vec3(.62,.60,.54),ln*ss(.30,.52,fbm(u,vec2(30.)))*.85);float g=ss(.155,.135,d+(fbm(u,vec2(5.,16.))-.5)*.05);vec3 gr=mix(C(84.,92.,44.),C(158.,146.,88.),fbm(u,vec2(20.)))*(.6+f*.7);c=mix(c,gr,g);return vec4(c,mix(ro,.95,g));}`;
// roccia: strati orizzontali piegati, crepe verticali, colature scure
const cliff = ({ hi, mid, lo, crack, strata = 1, vert = 1 }) => `
float W(vec2 u){return (fbm(u,vec2(3.,2.))-.5);}
float fis(vec2 u){vec2 q=u+vec2(W(u)*.10,0.);return rdg(q,vec2(9.,2.));}
float H(vec2 u){float w=W(u);float s=ns(vec2(u.x*1.,u.y+w*.10),vec2(2.,26.)),s2=ns(vec2(u.x,u.y+w*.12),vec2(3.,9.));vec2 c=cell(u+w*.05,vec2(11.,8.));float cr=ss(.80,.97,fis(u));return .5+${strata.toFixed(2)}*(ss(.35,.65,s)*.16+s2*.22)+${vert.toFixed(2)}*ns(u+w*.06,vec2(17.,2.))*.24+fbm(u,vec2(10.))*.34-cr*.42-ss(.35,.0,abs(c.x-.55))*.05+rdg(u,vec2(30.))*.09;}
vec4 A(vec2 u,float k){float w=W(u),s=ns(vec2(u.x,u.y+w*.12),vec2(2.,17.)),s3=ns(vec2(u.x,u.y+w*.10),vec2(3.,60.)),f=ns(u,vec2(300.));float x=fbm(u+.2,vec2(6.,5.))*.7+s*.42*${strata.toFixed(2)}+(s3-.5)*.18+(k-.8)*.55;vec3 c=x>.5?mix(${v3(mid)},${v3(hi)},clamp((x-.5)*2.4,0.,1.)):mix(${v3(lo)},${v3(mid)},clamp(x*2.,0.,1.));float dr=ss(.55,.85,ns(vec2(u.x+w*.03,u.y),vec2(34.,2.)))*ss(.4,.7,fbm(u,vec2(5.)));c=mix(c,${v3(crack)}*1.5,dr*.5);c=mix(c,${v3(crack)},ss(.84,.98,fis(u))*.75);c*=.82+.34*f;c*=.55+.62*ss(.45,1.25,k);return vec4(c,.86+.12*f);}`;
const ground = (a, b, c, { grain = 1, tuft = .5 } = {}) => `
float H(vec2 u){vec2 p=cell(u,vec2(38.));return .5+fbm(u,vec2(7.))*.5+rdg(u,vec2(24.))*.18*${grain.toFixed(2)}+ss(.35,.05,p.x)*step(.8,p.y)*.18;}
vec4 A(vec2 u,float k){float n=ss(.28,.70,fbm(u,vec2(4.))),m=ss(.35,.68,fbm(u+.5,vec2(11.))),f=ns(u,vec2(260.));vec3 c=mix(${v3(a)},${v3(b)},n);c=mix(c,${v3(c)},m*${tuft.toFixed(2)});c*=.70+.6*f;c*=.62+.5*ss(.4,1.1,k);return vec4(c,.95);}`;
const snow = `float H(vec2 u){return .5+fbm(u,vec2(4.))*.7+ns(u,vec2(90.))*.03;}vec4 A(vec2 u,float k){float f=ns(u,vec2(300.));vec3 c=mix(C(196.,212.,236.),C(246.,249.,255.),ss(.55,1.05,k));return vec4(c*(.93+.1*f),.58+.2*f);}`;
const bark = `float H(vec2 u){vec2 q=u+vec2((fbm(u,vec2(4.,3.))-.5)*.10,0.);return .4+rdg(q,vec2(13.,2.))*.7+fbm(u,vec2(12.,6.))*.2;}vec4 A(vec2 u,float k){float f=ns(u,vec2(200.,120.));vec3 c=mix(C(52.,32.,24.),C(158.,104.,72.),ss(.55,1.02,k));c=mix(c,C(86.,92.,50.),ss(.55,.75,fbm(u+.3,vec2(4.)))*.35);return vec4(c*(.8+.4*f),.95);}`;

// cielo con nuvole, sole e montagne lontane, dipinto su un panorama a 360°
const sky = sun => `
const vec3 S=vec3(${sun.toArray().map(x => x.toFixed(5)).join()});
float cl(vec3 d){vec2 p=d.xz/(d.y+.16)*.16;vec2 w=vec2(fbm(p+.5,vec2(9.)),fbm(p+.2,vec2(9.)));float n=fbm(p+w*.10,vec2(7.));return n+.22*(fbm(p*2.+w*.2,vec2(17.))-.5);}
float ridge(float a,float f,float s){return fbm(vec2(a+s,.37+s),vec2(f,3.));}
void main(){float az=(v.x-.5)*6.28318,el=(v.y-.5)*3.14159;vec3 d=vec3(cos(az)*cos(el),sin(el),sin(az)*cos(el));float y=max(d.y,0.),m=max(dot(d,S),0.);
 vec3 c=mix(vec3(.62,.74,.88),vec3(.075,.20,.50),pow(y,.50));c=mix(c,vec3(1.05,.86,.66),exp(-y*9.)*.45);c+=vec3(1.,.70,.40)*(pow(m,6.)*.20+pow(m,60.)*.5);c+=vec3(1.,.90,.74)*smoothstep(.99925,.9997,m)*34.;
 float n=cl(d),k=smoothstep(.485,.63,n)*smoothstep(.015,.14,d.y),n1=cl(normalize(d+S*.09));float lit=clamp(.62+(n-n1)*5.5,0.,1.);vec3 cc=mix(vec3(.40,.47,.60),vec3(1.38,1.27,1.12),lit);cc+=vec3(1.1,.8,.5)*pow(m,9.)*(1.-smoothstep(.55,.72,n))*.9;c=mix(c,cc,k*.93);
 float e=el;for(int i=0;i<3;i++){float q=float(i),r=ridge(v.x,mix(9.,23.,q*.5),q*.31),pk=.045+(.15-q*.045)*pow(r*1.55,2.2);float me=step(.52,ns(vec2(v.x+.13*q,.5),vec2(11.,1.)))*step(.5,q);pk=mix(pk,.055+.02*ns(vec2(v.x,.2),vec2(60.,1.)),me*.8);if(e<pk){float t=fbm(vec2(v.x*1.,e*1.4+q),vec2(70.,18.)),g=fbm(vec2(v.x+S.x*.0025,e*1.4+q),vec2(70.,18.));float sh=clamp(.5+(t-g)*7.,0.,1.);vec3 rk=mix(vec3(.20,.17,.19),vec3(.62,.42,.29),sh);float sn=smoothstep(.085,.135,e+(t-.5)*.08)*(1.-me);rk=mix(rk,mix(vec3(.45,.55,.75),vec3(1.1,1.05,1.),sh),sn);vec3 hz=mix(vec3(.50,.62,.78),vec3(1.2,.86,.55),pow(m,5.)*.6);c=mix(rk,hz,.72-q*.13+.1*(1.-e/pk));}}
 if(el<0.)c=mix(c,vec3(.34,.27,.20),smoothstep(0.,-.12,el));gl_FragColor=vec4(c,1.);}`;

// --- fogliame: rametti dipinti, poi montati su molti piani per fare chiome piene
const finish = c => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
const brush = (w, h, fn) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); return finish(c); };
const rgb = (c, f = 1) => `rgb(${c.map(v => Math.round(clamp(v * f, 0, 255))).join()})`;
const leaves = (dark, light, n, size, shape = .5) => brush(256, 256, (g, w) => { // ciuffo di foglie, più rado ai bordi
  g.fillStyle = rgb(dark) .replace('rgb', 'rgba').replace(')', ',.01)'); g.fillRect(0, 0, w, w); g.strokeStyle = '#4a3624'; g.lineWidth = 3; for (let k = 0; k < 9; k++) { const a = rnd() * 6.283; g.beginPath(); g.moveTo(w / 2, w / 2); g.lineTo(w / 2 + Math.cos(a) * w * .34, w / 2 + Math.sin(a) * w * .34); g.stroke(); }
  for (let k = 0; k < n; k++) { const a = rnd() * 6.283, r = Math.pow(rnd(), .62) * w * (.40 + .07 * Math.sin(a * 5 + 1)), l = .15 + .85 * k / n * (.45 + rnd() * .55); g.fillStyle = rgb(mixc(dark, light, l)); g.save(); g.translate(w / 2 + Math.cos(a) * r, w / 2 + Math.sin(a) * r); g.rotate(rnd() * 6.283); g.beginPath(); g.ellipse(0, 0, size * (.7 + rnd() * .6), size * shape * (.7 + rnd() * .6), 0, 0, 7); g.fill(); g.restore(); }
});
const needles = (dark, light, snowy) => brush(256, 256, (g, w) => { // ramo d'abete visto dall'alto: punta in basso
  g.strokeStyle = '#3c2a1c'; g.lineWidth = 6; g.beginPath(); g.moveTo(w / 2, 0); g.lineTo(w / 2, w * .93); g.stroke();
  for (let pass = 0; pass < 2; pass++) for (let i = 0; i < 26; i++) { const y = i / 26 * w * .9, len = w * .46 * (1 - (i / 27) ** 1.6) + 10; for (const s of [-1, 1]) { const ex = w / 2 + s * len, ey = y + len * .55; for (let k = 0; k < 26; k++) { const t = k / 26 + rnd() * .03, x0 = w / 2 + (ex - w / 2) * t, y0 = y + (ey - y) * t; g.strokeStyle = rgb(mixc(dark, light, clamp(rnd() * .7 + pass * .3))); g.lineWidth = 2.4; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x0 + s * (3 + rnd() * 5), y0 + 7 + rnd() * 9); g.moveTo(x0, y0); g.lineTo(x0 + s * (6 + rnd() * 5), y0 - 2 - rnd() * 6); g.stroke(); } if (snowy && pass) { g.strokeStyle = 'rgba(238,245,255,.92)'; g.lineWidth = 5 + rnd() * 5; g.beginPath(); g.moveTo(w / 2 + s * 4, y); g.lineTo(w / 2 + s * len * (.55 + rnd() * .35), y + len * .42); g.stroke(); } } }
});
const blades = (dark, light, n = 90) => brush(256, 128, (g, w, h) => { for (let k = 0; k < n; k++) { const x = w * (.08 + rnd() * .84), t = h * (.45 + rnd() * .5) * (1 - Math.abs(x / w - .5) * .9), b = (rnd() - .5) * 46; g.fillStyle = rgb(mixc(dark, light, rnd())); g.beginPath(); g.moveTo(x - 2.6, h); g.quadraticCurveTo(x - 1.5 + b * .3, h - t * .6, x + b, h - t); g.quadraticCurveTo(x + 2 + b * .3, h - t * .6, x + 2.6, h); g.fill(); } });
const puff = () => brush(128, 128, g => { for (let k = 0; k < 60; k++) { const a = rnd() * 6.283, r = rnd() * 34, x = 64 + Math.cos(a) * r, y = 64 + Math.sin(a) * r, s = 12 + rnd() * 18, q = g.createRadialGradient(x, y, 0, x, y, s); q.addColorStop(0, 'rgba(255,255,255,.16)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); } });

export function makeTextures(renderer, sun, small = false) {
  const { run, surface } = baker(renderer), S = small ? 512 : 1024, r = o => surface(road(o), o.bump || .75, 1024);
  return {
    road: {
      canyon: { sterrato: r({ base: [190, 128, 80], light: [224, 172, 120], dark: [140, 86, 52], edge: [186, 116, 70] }) },
      bosco: { sterrato: r({ base: [124, 90, 62], light: [158, 122, 88], dark: [78, 54, 38], edge: [84, 84, 44], stones: .7 }), fango: r({ base: [92, 66, 47], light: [124, 94, 68], dark: [52, 36, 27], edge: [74, 74, 40], rut: 1.5, wet: 1, stones: .4 }) },
      neve: { neve: r({ base: [214, 224, 238], light: [240, 245, 253], dark: [158, 176, 202], edge: [236, 242, 250], rut: 1.1, stones: .05, dry: .62 }) },
      campagna: { asfalto: surface(asphalt, 1.3, 1024), sterrato: r({ base: [150, 122, 88], light: [188, 162, 124], dark: [104, 82, 58], edge: [112, 114, 56] }) },
    },
    cliff: {
      canyon: surface(cliff({ hi: [238, 172, 108], mid: [204, 122, 68], lo: [142, 72, 42], crack: [74, 36, 24] }), 2.6, 1024), bosco: surface(ground([74, 56, 36], [104, 82, 50], [72, 84, 38]), 1.6, S),
      neve: surface(cliff({ hi: [158, 154, 154], mid: [112, 108, 110], lo: [66, 64, 70], crack: [32, 32, 38], strata: .5, vert: 1.3 }), 2.8, S), campagna: surface(ground([92, 98, 44], [140, 132, 70], [104, 116, 50]), 1.4, S),
    },
    snow: surface(snow, 1.1, S), earth: surface(ground([164, 100, 58], [206, 142, 88], [180, 118, 70]), 1.5, S), land: surface(ground([170, 170, 170], [236, 236, 236], [205, 205, 205], { tuft: .6 }), 1.3, S), bark: surface(bark, 2.4, S), stone: surface(cliff({ hi: [190, 182, 166], mid: [150, 142, 128], lo: [98, 92, 84], crack: [46, 42, 38], strata: 1.2, vert: .4 }), 2.2, S),
    detail: run(512, 512, 'float H(vec2 u){vec2 p=cell(u,vec2(26.));return fbm(u,vec2(14.))*.8+ss(.4,.05,p.x)*step(.6,p.y)*.22;}void main(){float e=1./512.,a=H(v);gl_FragColor=vec4(clamp(vec2(a-H(v+vec2(e,0.)),a-H(v+vec2(0.,e)))*9.+.5,0.,1.),1.,1.);}'),
    sky: Object.assign(run(small ? 2048 : 4096, small ? 1024 : 2048, sky(sun), { half: true, wrap: false, mip: false }), { mapping: THREE.EquirectangularReflectionMapping }),
    oak: leaves([26, 40, 14], [142, 160, 62], 900, 9), autumn: leaves([82, 40, 12], [226, 150, 54], 900, 9), bush: leaves([44, 52, 20], [156, 152, 78], 1000, 6, .4), dry: leaves([92, 66, 34], [210, 172, 104], 700, 9, .18), canopy: leaves([16, 30, 14], [96, 126, 54], 1300, 8, .4),
    fir: needles([14, 30, 18], [74, 108, 54]), snowFir: needles([20, 40, 36], [74, 104, 88], true), grass: blades([48, 58, 20], [160, 164, 78]), straw: blades([120, 88, 46], [222, 184, 112], 60), puff: puff(),
  };
}
