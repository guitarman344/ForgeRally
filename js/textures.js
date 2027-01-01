// Quasi tutte le texture nascono dal codice. Terra, roccia e cielo li calcola la scheda grafica in pochi istanti: colore, lucentezza e rilievo.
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
    mesh.material = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, vertexShader: 'varying vec2 v;void main(){v=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'precision highp float;precision highp int;varying vec2 v;' + LIB + fs }); renderer.setRenderTarget(rt); renderer.render(sc, cam); renderer.setRenderTarget(null); mesh.material.dispose(); return Object.assign(rt.texture, { free: () => rt.dispose() });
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
// old: colore della terra ai bordi di una strada vecchia, senza righe e schiarita dal passaggio
const asphalt = (g1 = [84, 92, 44], g2 = [158, 146, 88], old = false) => `
float ck(vec2 u){return abs(fbm(u,vec2(5.))-.485);}
float H(vec2 u){vec2 p=cell(u,vec2(230.));float d=min(u.x,1.-u.x);float g=ss(.155,.135,d+(fbm(u,vec2(5.,16.))-.5)*.05);return .5+ss(.5,.0,p.x)*.010*(1.-g)+fbm(u,vec2(6.))*.08-ss(.0025,.0,ck(u))*ss(.45,.6,fbm(u,vec2(3.,4.)))*.05+g*(.05+fbm(u,vec2(60.))*.4);}
vec4 A(vec2 u,float k){vec2 p=cell(u,vec2(230.));float b=fbm(u,vec2(3.,4.)),d=min(u.x,1.-u.x),f=ns(u,vec2(400.));float l=.105+(b-.5)*.08+(p.y-.5)*.045*ss(.5,.1,p.x)+(f-.5)*.035;l-=.028*(exp(-pow((u.x-.36)/.045,2.))+exp(-pow((u.x-.64)/.045,2.)));l*=1.-.4*ss(.0035,.0,ck(u))*ss(.45,.6,b);vec3 c=vec3(l)*vec3(1.,.985,.97);float ro=.72+(b-.5)*.2;
 float ln=step(.176,d)*step(d,.187)+step(abs(u.x-.5),.0055)*step(fract(u.y*2.),.5);${old ? 'c*=.92+.95*ss(.42,.78,ns(u,vec2(13.,2.))*.6+fbm(u+.3,vec2(26.,2.))*.4)*ss(.13,.24,d);c*=vec3(.93,.99,1.07);' : 'c=mix(c,vec3(.62,.60,.54),ln*ss(.30,.52,fbm(u,vec2(30.)))*.85);'}float g=ss(.155,.135,d+(fbm(u,vec2(5.,16.))-.5)*.05);vec3 gr=mix(${v3(g1)},${v3(g2)},fbm(u,vec2(20.)))*(.6+f*.7);${old ? `gr=mix(gr,${v3(old)}*(.55+f*.8),ss(.085,.115,d+(fbm(u+.6,vec2(7.,22.))-.5)*.07));` : ''}c=mix(c,gr,g);return vec4(c,mix(ro,.95,g));}`;
// roccia: strati orizzontali piegati, crepe verticali, colature scure
const cliff = ({ hi, mid, lo, crack, strata = 1, vert = 1 }) => `
float W(vec2 u){return (fbm(u,vec2(3.,2.))-.5);}
float fis(vec2 u){vec2 q=u+vec2(W(u)*.10,0.);return rdg(q,vec2(9.,2.));}
float H(vec2 u){float w=W(u);float s=ns(vec2(u.x*1.,u.y+w*.10),vec2(2.,26.)),s2=ns(vec2(u.x,u.y+w*.12),vec2(3.,9.));vec2 c=cell(u+w*.05,vec2(11.,8.));float cr=ss(.80,.97,fis(u));return .5+${strata.toFixed(2)}*(ss(.35,.65,s)*.16+s2*.22)+${vert.toFixed(2)}*ns(u+w*.06,vec2(17.,2.))*.24+fbm(u,vec2(10.))*.34-cr*.42-ss(.35,.0,abs(c.x-.55))*.05+rdg(u,vec2(30.))*.09;}
vec4 A(vec2 u,float k){float w=W(u),s=ns(vec2(u.x,u.y+w*.12),vec2(2.,17.)),s3=ns(vec2(u.x,u.y+w*.10),vec2(3.,60.)),f=ns(u,vec2(300.));float x=fbm(u+.2,vec2(6.,5.))*.7+s*.42*${strata.toFixed(2)}+(s3-.5)*.18+(k-.8)*.55;vec3 c=x>.5?mix(${v3(mid)},${v3(hi)},clamp((x-.5)*2.4,0.,1.)):mix(${v3(lo)},${v3(mid)},clamp(x*2.,0.,1.));float dr=ss(.55,.85,ns(vec2(u.x+w*.03,u.y),vec2(34.,2.)))*ss(.4,.7,fbm(u,vec2(5.)));c=mix(c,${v3(crack)}*1.5,dr*.5);c=mix(c,${v3(crack)},ss(.84,.98,fis(u))*.75);c*=.82+.34*f;c*=.55+.62*ss(.45,1.25,k);return vec4(c,.86+.12*f);}`;
const ground = (a, b, c, { grain = 1, tuft = .5 } = {}) => `
float H(vec2 u){vec2 p=cell(u,vec2(38.));return .5+fbm(u,vec2(7.))*.5+rdg(u,vec2(24.))*.18*${grain.toFixed(2)}+ss(.35,.05,p.x)*step(.8,p.y)*.18;}
vec4 A(vec2 u,float k){float n=ss(.28,.70,fbm(u,vec2(4.))),m=ss(.35,.68,fbm(u+.5,vec2(11.))),f=ns(u,vec2(260.));vec3 c=mix(${v3(a)},${v3(b)},n);c=mix(c,${v3(c)},m*${tuft.toFixed(2)});c*=.70+.6*f;c*=.62+.5*ss(.4,1.1,k);return vec4(c,.95);}`;
// muro a secco: corsi irregolari di pietre squadrate a mano. La tessera copre 4 x 2 metri
const drywall = `
vec4 st(vec2 u){u+=(vec2(ns(u,vec2(12.,8.)),ns(u+.4,vec2(12.,8.)))-.5)*vec2(.012,.022);float R=7.,n=8.,y=u.y*R,r=floor(y),x=u.x*n+h(vec2(r,3.),vec2(R,99.)),i=floor(x);
 #define ED(k) ((k)+.62*(h(vec2(k,r+20.),vec2(n,R))-.5))
 if(x<ED(i))i-=1.;else if(x>=ED(i+1.))i+=1.;float a=ED(i),b=ED(i+1.),dx=min(x-a,b-x)*4./n,dy=min(fract(y),1.-fract(y))*2./R;float k=.05,d=dx<k&&dy<k?k-length(vec2(k-dx,k-dy)):min(dx,dy);return vec4(d,h(vec2(i,r+5.),vec2(n,R)),h(vec2(i+3.,r+9.),vec2(n,R)),0.);}
float H(vec2 u){vec4 s=st(u);return .2+ss(0.,.045,s.x)*(.45+.25*s.y)+fbm(u,vec2(24.,12.))*.30*ss(0.,.03,s.x);}
vec4 A(vec2 u,float k){vec4 s=st(u);float f=ns(u,vec2(300.,150.)),b=fbm(u+.3,vec2(20.,10.));vec3 c=mix(C(196.,168.,118.),C(240.,222.,176.),s.y);c=mix(c,C(150.,138.,118.),step(.72,s.z)*.8);c=mix(c,C(146.,96.,62.),step(s.z,.12)*.7);c*=.68+.64*b;c*=.8+.4*f;c=mix(c,C(98.,104.,52.),ss(.58,.74,fbm(u+.7,vec2(5.,3.)))*.45);c=mix(C(48.,38.,26.),c,ss(.004,.026,s.x));return vec4(c,.93);}`;
// coppi: file di tegole curve. La tessera copre 3 x 3 metri
const tiles = `
vec3 tl(vec2 u){float n=14.,m=9.,c=floor(u.x*n),y=u.y*m+.25*h(vec2(c,1.),vec2(n,9.)),r=floor(y);return vec3(sin(fract(u.x*n)*3.1416),fract(y),h(vec2(c,r),vec2(n,m)));}
float H(vec2 u){vec3 t=tl(u);return .1+t.x*.6+(1.-t.y)*.25+fbm(u,vec2(30.))*.08;}
vec4 A(vec2 u,float k){vec3 t=tl(u);vec3 c=mix(C(128.,62.,40.),C(196.,116.,78.),t.z);c=mix(c,C(120.,112.,84.),ss(.52,.7,fbm(u,vec2(6.)))*.6);c*=(.35+.75*t.x)*(.65+.35*ss(0.,.18,t.y))*(.8+.4*ns(u,vec2(200.)));return vec4(c,.9);}`;
const snow = `float H(vec2 u){return .5+fbm(u,vec2(4.))*.7+ns(u,vec2(90.))*.03;}vec4 A(vec2 u,float k){float f=ns(u,vec2(300.));vec3 c=mix(C(196.,212.,236.),C(246.,249.,255.),ss(.55,1.05,k));return vec4(c*(.93+.1*f),.58+.2*f);}`;
const bark = `float H(vec2 u){vec2 q=u+vec2((fbm(u,vec2(4.,3.))-.5)*.10,0.);return .4+rdg(q,vec2(13.,2.))*.7+fbm(u,vec2(12.,6.))*.2;}vec4 A(vec2 u,float k){float f=ns(u,vec2(200.,120.));vec3 c=mix(C(52.,32.,24.),C(158.,104.,72.),ss(.55,1.02,k));c=mix(c,C(86.,92.,50.),ss(.55,.75,fbm(u+.3,vec2(4.)))*.35);return vec4(c*(.8+.4*f),.95);}`;

// cielo con nuvole, sole e montagne lontane, dipinto su un panorama a 360°
const f3 = c => `vec3(${c.map(x => x.toFixed(5)).join()})`, f1 = x => x.toFixed(4);
const sky = (sun, L) => `
const vec3 S=${f3(sun.toArray())};
float cl(vec3 d){vec2 p=d.xz/(d.y+.16)*.16;vec2 w=vec2(fbm(p+.5,vec2(9.)),fbm(p+.2,vec2(9.)));float n=fbm(p+w*.10,vec2(7.));return n+.22*(fbm(p*2.+w*.2,vec2(17.))-.5);}
float ridge(float a,float f,float s){return fbm(vec2(a+s,.37+s),vec2(f,3.));}
void main(){float az=(v.x-.5)*6.28318,el=(v.y-.5)*3.14159;vec3 d=vec3(cos(az)*cos(el),sin(el),sin(az)*cos(el));float y=max(d.y,0.),m=max(dot(d,S),0.);
 vec3 sc=${f3(L.hazeSun)}*.8;vec3 c=mix(${f3(L.horizon)},${f3(L.zenith)},pow(y,.50));c=mix(c,${f3(L.glow)},exp(-y*9.)*${f1(L.glowK)});c+=sc*(pow(m,6.)*.20+pow(m,60.)*.5);
 ${L.stars ? `{vec2 q=vec2(v.x*2.,v.y)*vec2(520.,520.),i=floor(q),f=q-i;float r=h(i,vec2(1040.,520.)),b=step(.988,r)*smoothstep(.42,.0,length(f-.5-.3*(vec2(h(i+7.,vec2(1040.,520.)),h(i+19.,vec2(1040.,520.)))-.5)));c+=vec3(.8,.9,1.2)*b*(.25+1.3*fract(r*917.))*smoothstep(.02,.2,d.y);
  float band=ns(vec2(v.x,.3),vec2(9.,1.)),w=fbm(vec2(v.x*1.,.7),vec2(26.,2.)),base=.20+.16*band+.05*w,t=(d.y-base)/(.16+.20*band),ray=.45+.55*ns(vec2(v.x+.01*sin(d.y*9.),.5),vec2(170.,1.));float au=smoothstep(0.,.10,t)*exp(-max(t,0.)*2.6)*ray*smoothstep(.42,.62,ns(vec2(v.x+.31,.5),vec2(5.,1.))+.15);c+=mix(vec3(.05,.95,.45),vec3(.45,.18,.85),clamp(t*.9,0.,1.))*au*${L.aurora === false ? '0.' : '.42'};}` : ''}
 c+=mix(sc,vec3(1.),.4)*smoothstep(${L.night ? '.99905,.99935' : '.99925,.9997'},m)*${f1(L.disc)};
 float n=cl(d),k=smoothstep(${f1(L.clouds)},${f1(L.clouds + .145)},n)*smoothstep(.015,.14,d.y),n1=cl(normalize(d+S*.09));float lit=clamp(.62+(n-n1)*5.5,0.,1.);vec3 cc=mix(${f3(L.cloudDark)},${f3(L.cloudLit)},lit);cc+=sc*pow(m,9.)*(1.-smoothstep(.55,.72,n))*.9;c=mix(c,cc,k*.93);
 float e=el;for(int i=0;i<3;i++){float q=float(i),r=ridge(v.x,mix(9.,23.,q*.5),q*.31),pk=.045+(.15-q*.045)*pow(r*1.55,2.2);float me=step(.52,ns(vec2(v.x+.13*q,.5),vec2(11.,1.)))*step(.5,q);pk=mix(pk,.055+.02*ns(vec2(v.x,.2),vec2(60.,1.)),me*.8);if(e<pk){float t=fbm(vec2(v.x*1.,e*1.4+q),vec2(70.,18.)),g=fbm(vec2(v.x+S.x*.0025,e*1.4+q),vec2(70.,18.));float sh=clamp(.5+(t-g)*7.,0.,1.);vec3 rk=mix(${f3(L.hills)}*vec3(.32,.40,.65),${f3(L.hills)},sh);float sn=smoothstep(.085,.135,e+(t-.5)*.08)*(1.-me);rk=mix(rk,mix(${f3(L.cloudDark)},${f3(L.cloudLit)}*.8,sh),sn);vec3 hz=mix(${f3(L.hillsHaze)},sc,pow(m,5.)*.6);c=mix(rk,hz,.72-q*.13+.1*(1.-e/pk));}}
 if(el<0.)c=mix(c,${f3(L.hillsHaze)}*.5,smoothstep(0.,-.12,el));gl_FragColor=vec4(c,1.);}`;

// --- fogliame: rametti dipinti, poi montati su molti piani per fare chiome piene
const finish = c => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
const brush = (w, h, fn) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); return finish(c); };
const rgb = (c, f = 1) => `rgb(${c.map(v => Math.round(clamp(v * f, 0, 255))).join()})`;
const leaves = (dark, light, n, size, shape = .5) => brush(256, 256, (g, w) => { // ciuffo di foglie, più rado ai bordi
  g.fillStyle = rgb(dark) .replace('rgb', 'rgba').replace(')', ',.01)'); g.fillRect(0, 0, w, w); g.strokeStyle = '#4a3624'; g.lineWidth = 3; for (let k = 0; k < 9; k++) { const a = rnd() * 6.283; g.beginPath(); g.moveTo(w / 2, w / 2); g.lineTo(w / 2 + Math.cos(a) * w * .34, w / 2 + Math.sin(a) * w * .34); g.stroke(); }
  for (let k = 0; k < n; k++) { const a = rnd() * 6.283, r = Math.pow(rnd(), .62) * w * (.40 + .07 * Math.sin(a * 5 + 1)), l = .15 + .85 * k / n * (.45 + rnd() * .55); g.fillStyle = rgb(mixc(dark, light, l)); g.save(); g.translate(w / 2 + Math.cos(a) * r, w / 2 + Math.sin(a) * r); g.rotate(rnd() * 6.283); g.beginPath(); g.ellipse(0, 0, size * (.7 + rnd() * .6), size * shape * (.7 + rnd() * .6), 0, 0, 7); g.fill(); g.restore(); }
});
// rami ed erba veri, montati da tools/rami.py con foto di dominio pubblico (Poly Haven, CC0). Se un file manca il gioco va avanti con il ciuffo dipinto.
const photo = async (name, spare) => { try { const i = new Image(); i.src = new URL(`../img/${name}.webp`, import.meta.url).href; await i.decode(); const t = finish(i); t.needsUpdate = true; return t; } catch { return spare(); } };
const puff = () => brush(128, 128, g => { for (let k = 0; k < 60; k++) { const a = rnd() * 6.283, r = rnd() * 34, x = 64 + Math.cos(a) * r, y = 64 + Math.sin(a) * r, s = 12 + rnd() * 18, q = g.createRadialGradient(x, y, 0, x, y, s); q.addColorStop(0, 'rgba(255,255,255,.16)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); } });

// Le texture dei fondi si calcolano la prima volta che un circuito le chiede: tutte insieme peserebbero troppo sul telefono.
export async function makeTextures(renderer, small = false) {
  const { run, surface } = baker(renderer), S = small ? 512 : 1024, r = o => () => surface(road(o), o.bump || .75, 1024), tar = (a, b, old) => () => surface(asphalt(a, b, old), .7, 1024);
  const lazy = def => { const o = {}, made = {}; for (const k in def) Object.defineProperty(o, k, { enumerable: true, get: () => made[k] ||= def[k]() }); o.free = keep => { for (const k in made) if (!keep.includes(k)) { made[k].map.free(); made[k].normalMap.free(); delete made[k]; } }; return o; };
  const roads = lazy({
    'canyon/sterrato': r({ base: [190, 128, 80], light: [224, 172, 120], dark: [140, 86, 52], edge: [186, 116, 70] }), 'canyon/asfalto': tar([150, 92, 56], [206, 146, 96], [176, 100, 60]),
    'bosco/sterrato': r({ base: [124, 90, 62], light: [158, 122, 88], dark: [78, 54, 38], edge: [84, 84, 44], stones: .7 }), 'bosco/fango': r({ base: [92, 66, 47], light: [124, 94, 68], dark: [52, 36, 27], edge: [74, 74, 40], rut: 1.5, wet: 1, stones: .4 }), 'bosco/asfalto': tar([62, 64, 32], [112, 100, 58], [92, 68, 46]),
    'neve/neve': r({ base: [214, 224, 238], light: [240, 245, 253], dark: [158, 176, 202], edge: [236, 242, 250], rut: 1.1, stones: .05, dry: .62 }), 'neve/asfalto': tar([206, 216, 230], [244, 248, 254], [176, 186, 204]),
    'campagna/asfalto': tar([52, 84, 26], [104, 132, 48], [142, 92, 62]), 'campagna/sterrato': r({ base: [150, 122, 88], light: [188, 162, 124], dark: [104, 82, 58], edge: [112, 114, 56] }),
    'macchia/sterrato': r({ base: [196, 172, 132], light: [226, 206, 168], dark: [150, 124, 88], edge: [160, 142, 88], stones: .8 }), 'macchia/asfalto': tar([128, 118, 66], [196, 176, 122], [172, 128, 82]), 'mare/asfalto': tar([170, 154, 112], [214, 198, 156], [198, 164, 112]),
    'risaia/sterrato': r({ base: [172, 134, 84], light: [206, 170, 116], dark: [122, 88, 52], edge: [104, 116, 50], stones: .6 }), 'risaia/fango': r({ base: [112, 82, 52], light: [146, 112, 76], dark: [66, 46, 30], edge: [82, 96, 42], rut: 1.5, wet: 1, stones: .3 }), 'risaia/asfalto': tar([66, 96, 36], [122, 142, 62], [148, 112, 68]),
    'vulcano/sterrato': r({ base: [104, 102, 106], light: [142, 138, 140], dark: [60, 58, 63], edge: [62, 57, 60], stones: .9 }), 'vulcano/asfalto': tar([52, 45, 46], [92, 80, 78], [80, 60, 54]),
    'gola/sterrato': r({ base: [206, 158, 112], light: [236, 198, 152], dark: [156, 108, 74], edge: [204, 150, 104], stones: .8 }), 'gola/asfalto': tar([176, 122, 84], [226, 176, 128], [196, 128, 86]),
    'porto/asfalto': tar([92, 92, 88], [138, 134, 124], [104, 98, 90]), 'porto/sterrato': r({ base: [136, 128, 116], light: [172, 164, 150], dark: [92, 86, 78], edge: [110, 106, 98], stones: .9 }), 'molo/asfalto': tar([112, 112, 108], [158, 154, 144], [128, 122, 112]),
  });
  const cliffs = lazy({
    canyon: () => surface(cliff({ hi: [238, 172, 108], mid: [204, 122, 68], lo: [142, 72, 42], crack: [74, 36, 24] }), 2.6, 1024), bosco: () => surface(ground([74, 56, 36], [104, 82, 50], [72, 84, 38]), 1.6, S),
    neve: () => surface(cliff({ hi: [158, 154, 154], mid: [112, 108, 110], lo: [66, 64, 70], crack: [32, 32, 38], strata: .5, vert: 1.3 }), 2.8, S), campagna: () => surface(ground([92, 98, 44], [140, 132, 70], [104, 116, 50]), 1.4, S),
    macchia: () => surface(ground([150, 128, 82], [192, 168, 114], [112, 116, 58], { tuft: .75 }), 1.6, S), mare: () => surface(cliff({ hi: [244, 230, 204], mid: [214, 194, 160], lo: [150, 130, 102], crack: [92, 78, 60], strata: .7, vert: .9 }), 2.6, S),
    risaia: () => surface(ground([92, 104, 42], [134, 142, 62], [84, 118, 40]), 1.5, S), vulcano: () => surface(cliff({ hi: [104, 101, 106], mid: [68, 66, 71], lo: [38, 37, 42], crack: [14, 13, 16], strata: .5, vert: 1.5 }), 2.8, S),
    gola: () => surface(cliff({ hi: [250, 206, 158], mid: [226, 152, 102], lo: [172, 92, 62], crack: [98, 52, 40], strata: 1.25, vert: .8 }), 2.6, S),
    porto: () => surface(ground([118, 114, 106], [150, 146, 136], [96, 94, 88], { tuft: .4 }), 1.1, S), molo: () => surface(cliff({ hi: [176, 170, 158], mid: [140, 136, 126], lo: [92, 90, 84], crack: [52, 50, 46], strata: 1.1, vert: .2 }), 1.4, S),
  });
  const country = lazy({ wall: () => surface(drywall, 1.5, S), roof: () => surface(tiles, 1.6, S) }); // muri e tetti
  const tuftOf = (a, b) => () => leaves(a, b, 900, 9), green = tuftOf([26, 40, 14], [142, 160, 62]), [fir, snowFir, oak, autumn, olive, pine, grass, straw] = await Promise.all([['abete', green], ['abete-neve', green], ['quercia', green], ['autunno', tuftOf([82, 40, 12], [226, 150, 54])], ['olivo', green], ['pino', green], ['erba', green], ['paglia', green]].map(a => photo(...a)));
  return {
    road: (zone, surf) => roads[zone + '/' + surf], cliff: zone => cliffs[zone], free(zones) { roads.free(zones.flatMap(z => ['asfalto', 'sterrato', 'fango', 'neve'].map(f => z + '/' + f))); cliffs.free([...zones, 'canyon', 'neve']); }, // canyon e neve servono anche ai massi
    country, snow: surface(snow, 1.1, S), earth: surface(ground([164, 100, 58], [206, 142, 88], [180, 118, 70]), 1.5, S), land: surface(ground([170, 170, 170], [236, 236, 236], [205, 205, 205], { tuft: .6 }), 1.3, S), bark: surface(bark, 2.4, S), stone: surface(cliff({ hi: [190, 182, 166], mid: [150, 142, 128], lo: [98, 92, 84], crack: [46, 42, 38], strata: 1.2, vert: .4 }), 2.2, S),
    detail: run(512, 512, 'float H(vec2 u){vec2 p=cell(u,vec2(26.));return fbm(u,vec2(14.))*.8+ss(.4,.05,p.x)*step(.6,p.y)*.22;}void main(){float e=1./512.,a=H(v);gl_FragColor=vec4(clamp(vec2(a-H(v+vec2(e,0.)),a-H(v+vec2(0.,e)))*9.+.5,0.,1.),1.,1.);}'),
    sky: (sun, look) => Object.assign(run(small ? 2048 : 4096, small ? 1024 : 2048, sky(sun, look), { half: true, wrap: false, mip: false }), { mapping: THREE.EquirectangularReflectionMapping }),
    fir, snowFir, oak, autumn, olive, pine, grass, straw, bush: leaves([44, 52, 20], [156, 152, 78], 1000, 6, .4), dry: leaves([92, 66, 34], [210, 172, 104], 700, 9, .18), canopy: leaves([16, 30, 14], [96, 126, 54], 1300, 8, .4), puff: puff(),
  };
}
