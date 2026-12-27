/* sky.js: the light, the air and the ground behind the plane.
   The ground is a real satellite picture painted as seen from 11 km up, the clouds are a separate layer, and the haze and sky colours
   are worked out from the height of the sun, so any place can be shown at any hour. Needs three.js r128. */
window.Sky = (T, R3) => {
const PI = Math.PI, D = PI / 180, RE = 6371, HI = 11, TOP = Math.acos(RE / (RE + HI)) + .02 * D, BOT = PI / 4, clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), lerp = (a, b, t) => a + (b - a) * t, smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x) };

/* where the sun is: bearing and height for a moment and a place (good to about a quarter of a degree) */
const sunAt = (date, lat, lon) => {
  const d = date / 864e5 + 2440587.5 - 2451545, g = (357.529 + .98560028 * d) * D, q = 280.459 + .98564736 * d, L = (q + 1.915 * Math.sin(g) + .02 * Math.sin(2 * g)) * D, e = (23.439 - 3.6e-7 * d) * D, ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L)), dec = Math.asin(Math.sin(e) * Math.sin(L)), gm = (18.697374558 + 24.06570982441908 * d) % 24, H = (gm * 15 + lon) * D - ra, la = lat * D;
  return { el: Math.asin(Math.sin(la) * Math.sin(dec) + Math.cos(la) * Math.cos(dec) * Math.cos(H)), az: Math.atan2(-Math.sin(H), Math.tan(dec) * Math.cos(la) - Math.sin(la) * Math.cos(H)) };
};

/* ---- air: light scattered on the way to the eye, for every direction ---- */
const BR = [.0058, .0135, .0331], BO = [.00065, .00188, .00009], HR = 8, HM = 1.25, RA = RE + 100;
const NU = 48, NV = 160, vOf = v => { const x = v * 2 - 1; return -TOP + (x < 0 ? -(x * x) * (PI / 2 - TOP) : x * x * (PI / 2 + TOP)) }; /* rows bunch up at the horizon */
const air = (el, haze = 1, clear = .58, tint = null) => {
  const bm = .0042 * haze, be = bm * 1.12, rho = h => [Math.exp(-h / HR), Math.exp(-h / HM), Math.max(0, 1 - Math.abs(h - 25) / 15)];
  /* sunlight left after crossing the air: table by height and sun angle */
  const TH = 40, TM = 96, tab = new Float32Array(TH * TM * 3);
  for (let i = 0; i < TH; i++) for (let j = 0; j < TM; j++) {
    const h = 60 * (i / (TH - 1)) ** 2, mu = -.32 + 1.32 * j / (TM - 1), r = RE + h, b = r * mu, q = r * r * (1 - mu * mu); let o = [0, 0, 0]; const len = -b + Math.sqrt(b * b - r * r + RA * RA), n = 26; let soft = 1;
    if (mu < 0) soft = smooth(-3, 3, Math.sqrt(q) - RE); for (let k = 0; k < n; k++) { const t = len * ((k + .5) / n) ** 2, dt = len * (((k + 1) / n) ** 2 - (k / n) ** 2), hh = Math.sqrt(r * r + t * t + 2 * r * t * mu) - RE, p = rho(Math.max(0, hh)); o = o.map((v, c) => v + p[c] * dt) }
    for (let c = 0; c < 3; c++) tab[(i * TM + j) * 3 + c] = soft * Math.exp(-(BR[c] * o[0] + be * o[1] + BO[c] * o[2]));
  }
  const sun = (h, mu) => { const a = clamp(Math.sqrt(Math.max(h, 0) / 60)) * (TH - 1), b = clamp((mu + .32) / 1.32) * (TM - 1), i = Math.min(TH - 2, a | 0), j = Math.min(TM - 2, b | 0), u = a - i, v = b - j; return [0, 1, 2].map(c => { const g = (x, y) => tab[(x * TM + y) * 3 + c]; return (g(i, j) * (1 - v) + g(i, j + 1) * v) * (1 - u) + (g(i + 1, j) * (1 - v) + g(i + 1, j + 1) * v) * u }) };
  const out = new Uint16Array(NU * NV * 4), f = T.DataUtils.toHalfFloat, C = RE + HI, ce = Math.cos(el), se = Math.sin(el), up = [0, 0, 0], rows = []; let wsum = 0;
  const g = .76, pr = m => .75 * (1 + m * m) / (4 * PI), pm = m => 1.5 * (1 - g * g) / (2 + g * g) * (1 + m * m) / Math.pow(1 + g * g - 2 * g * m, 1.5) / (4 * PI);
  for (let v = 0; v < NV; v++) {
    const e = vOf((v + .5) / NV), sd = Math.sin(e), cd = Math.cos(e), hit = e < -TOP + .0004, b = C * sd, len = hit ? -b - Math.sqrt(Math.max(0, b * b - C * C + RE * RE)) : -b + Math.sqrt(b * b - C * C + RA * RA), n = 34, S = [];
    let od = [0, 0, 0]; for (let k = 0; k < n; k++) { const t = len * (hit ? (k + .5) / n : ((k + .5) / n) ** 1.7), dt = hit ? len / n : len * (((k + 1) / n) ** 1.7 - (k / n) ** 1.7), r = Math.sqrt(C * C + t * t + 2 * C * t * sd), h = Math.max(0, r - RE), p = rho(h).map((x, c) => h < HI && c < 2 ? x * clear : x), o = p.map((x, c) => x * dt); S.push({ t, dt, h, r, p, tv: [0, 1, 2].map(c => Math.exp(-(BR[c] * (od[0] + o[0] / 2) + be * (od[1] + o[1] / 2) + BO[c] * (od[2] + o[2] / 2)))) }); od = od.map((x, c) => x + o[c]) }
    const Tg = Math.exp(-(BR[1] * od[0] + be * od[1] + BO[1] * od[2]));
    for (let u = 0; u < NU; u++) {
      const a = (u + .5) / NU * PI, m = cd * Math.cos(a) * ce + sd * se, A = pr(m), M = pm(m), L = [0, 0, 0];
      for (const s of S) { const ph = Math.atan2(s.t * cd, C + s.t * sd), mu = se * Math.cos(ph) + ce * Math.sin(ph) * Math.cos(a), q = sun(s.h, mu), w = sun(s.h, Math.max(mu, .06)), dusk = smooth(-.16, .1, mu); for (let c = 0; c < 3; c++) L[c] += s.tv[c] * s.dt * PI * (BR[c] * s.p[0] * (A * q[c] + .052 * w[c] * dusk) + bm * s.p[1] * (M * q[c] + .06 * w[c] * dusk)) }
      if (tint) { /* what one bounce of light leaves out at sunrise and sunset: the pink band opposite the sun and the glow around it */
        const up2 = e + TOP, anti = .5 - .5 * Math.cos(a), pro = Math.pow(.5 + .5 * Math.cos(a), 1.5), under = up2 < 0 ? Math.exp(up2 / (3.2 * D)) : 1, g1 = Math.exp(-(((e - 5.5 * D) / (6.5 * D)) ** 2)) * anti * under, g2 = Math.exp(-(((e + .5 * D) / (3.6 * D)) ** 2)) * (.35 + .65 * anti), g3 = Math.exp(-((Math.abs(up2) / (5.5 * D)) ** 1.15)) * pro * (up2 < 0 ? .55 * under : 1), g4 = Math.exp(-((Math.max(0, up2) / (26 * D)) ** 1.3)) * (.35 + .65 * pro) * under, base = up2 < 0 ? .5 * under + .12 : 1;
        const q = [1 - .30 * g2 * tint.low, 1 - .06 * g2 * tint.low, 1 + .18 * g2 * tint.low]; for (let c = 0; c < 3; c++) L[c] = L[c] * q[c] + (tint.pink * g1 * [.62, .36, .47][c] + tint.blue * g2 * [.20, .25, .40][c] + tint.fire * (g3 * [1.0, .42, .13][c] + g4 * [.15, .14, .25][c]) + tint.deep * base * [.030, .055, .14][c]) / tint.ex;
      }
      const i = (v * NU + u) * 4; const wh = smooth(4 * D, 22 * D, el) * (1 - Tg); L[0] *= 1 - .1 * wh; L[1] *= 1 - .02 * wh; L[2] *= 1 + .34 * wh; for (let c = 0; c < 3; c++) out[i + c] = f(Math.max(0, L[c])); out[i + 3] = f(hit ? Tg : 0);
      if (e > 0) { const w = Math.sin(e) * cd * (vOf((v + 1) / NV) - vOf(v / NV)) * (PI / NU) * 2; wsum += w; for (let c = 0; c < 3; c++) up[c] += L[c] * w }
    }
  }
  const t = new T.DataTexture(out, NU, NV, T.RGBAFormat, T.HalfFloatType); t.minFilter = t.magFilter = T.LinearFilter; t.wrapS = T.ClampToEdgeWrapping; t.needsUpdate = true;
  return { tex: t, sun, amb: up.map(x => x / PI) };
};

/* ---- the picture behind the plane ---- */
const blank = c => { const t = new T.DataTexture(new Uint8Array(c), 1, 1, T.RGBAFormat); t.needsUpdate = true; return t }, white = blank([255, 255, 255, 255]), none = blank([0, 0, 0, 0]), sea = blank([22, 50, 74, 255]);
const v3 = (x = 0, y = 0, z = 0) => ({ value: new T.Vector3(x, y, z) }), U = { tG: { value: sea }, tU: { value: sea }, tN: { value: none }, tC: { value: none }, tCU: { value: none }, tS: { value: white }, tSU: { value: white }, tA: { value: null }, sunD: v3(0, 1, 0), hdg: { value: 0 }, sAz: { value: 0 }, cAz: { value: 0 }, sunG: v3(1, 1, 1), ambG: v3(.2, .2, .2), sunC: v3(1, 1, 1), ambC: v3(.2, .2, .2), sunS: v3(1, 1, 1), night: { value: 0 }, dim: { value: 0 }, veil: v3(.8, .85, .9), px: { value: .001 }, go: { value: 0 }, haveG: { value: 0 }, haveC: { value: 0 }, gain: { value: 2.3 }, skyK: { value: 1 }, wb: v3(1, 1, 1), glare: { value: 1 }, seed: { value: 0 }, grain: { value: .006 } };
const frag = `uniform sampler2D tG,tU,tN,tC,tCU,tS,tSU,tA;uniform vec3 sunD,sunG,ambG,sunC,ambC,sunS,veil,wb;uniform float grain,hdg,sAz,cAz,night,dim,px,go,haveG,haveC,gain,skyK,glare,seed;varying vec3 vd;
#define TAU 6.2831853
const float R=6371.,H=11.,TOP=${TOP.toFixed(7)},BOT=${BOT.toFixed(7)},HC=2.3;
float hs(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec4 airAt(vec3 d){float e=asin(clamp(d.y,-1.,1.)),x=e+TOP;x=x<0.?-sqrt(-x/(1.5707963-TOP)):sqrt(x/(1.5707963+TOP));float a=acos(clamp(dot(normalize(d.xz+vec2(1e-6)),normalize(sunD.xz+vec2(1e-6))),-1.,1.));return texture2D(tA,vec2(a/3.14159265,x*.5+.5));}
void slide(inout float az,inout float dep,float K,float s){if(s==0.)return;float C=R+H,h=C-K,b=smoothstep(.28,.5,dep),r=h*cos(dep)/max(sin(dep),.01);if(b<1.)r=mix(K*(dep-acos(min(1.,C/K*cos(dep)))),r,b);vec2 g=vec2(sin(az),cos(az))*r;g.y+=s;r=max(length(g),1e-4);az=atan(g.x,g.y);float ph=r/K;dep=atan(h+r*r/(2.*K),r*(1.-ph*ph/6.));}
vec4 pick(sampler2D S,sampler2D N,float az,float dep,float w,float turn,float hh){ /* strip for the distance, square for straight down */
 float b=smoothstep(.74,.78,dep);vec4 a=vec4(0.),c=vec4(0.);
 if(b<1.){float l=log2(max(px*w/TAU,.001));a=texture2DLodEXT(S,vec2(fract((az-turn)/TAU),1.-clamp((dep-TOP)/(BOT-TOP),.0005,.9995)),max(l,0.));}
 if(b>0.){float r=hh/tan(dep),q=az-turn;float m=log2(max(px*hh/(sin(dep)*sin(dep))*w*.25/24.,.001));c=texture2DLodEXT(N,vec2(.5)+vec2(sin(q),cos(q))*r/24.,max(m,0.));}
 return mix(a,c,b);}
void main(){vec3 d=normalize(vd);float dep=asin(clamp(-d.y,-1.,1.));vec4 A=airAt(d);vec3 col=A.rgb*skyK;
 float mu=max(dot(d,sunD),0.);
 if(dep>TOP){float az=atan(d.x,-d.z),da=dep,g=az;slide(az,da,R,go);float ga=az+hdg;
  vec3 tx=pick(tG,tU,ga,da,8192.,0.,H).rgb;tx=mix(vec3(.085,.19,.28),tx,haveG);
  float wat=smoothstep(.035,.12,tx.b-tx.r)*(1.-smoothstep(.34,.5,tx.g));vec3 al=pow(tx,vec3(2.2))*gain;al=mix(vec3(dot(al,vec3(.3,.55,.15))),al,1.12);
  float dc=dep,ac=atan(d.x,-d.z);slide(ac,dc,R+HC,go);
  float sh=1.;vec4 cl=vec4(0.);if(haveC>0.){vec4 s0=pick(tS,tSU,az,da,4096.,cAz,H);sh=mix(1.,s0.r,haveC);cl=pick(tC,tCU,ac,dc,8192.,cAz,H);cl.a*=haveC;}
  vec3 lit=al*(sunG*sh+ambG);
  /* water: mirrors the sky and glitters under the sun */
  vec3 rf=vec3(d.x,-d.y,d.z);float ct=clamp(-d.y,0.,1.),F=.02+.98*pow(1.-ct,5.);vec3 sk=airAt(normalize(rf+vec3(0.,.12,0.))).rgb*skyK;float gl=max(dot(rf,sunD),0.);lit+=wat*(F*sk*.55+sunG*sh*glare*(F+.02)*(5.5*exp((gl-1.)*130.)+1.6*exp((gl-1.)*22.)));
  if(night>0.){vec3 n=pick(tN,tN,ga,da,4096.,0.,H).rgb;lit+=pow(n,vec3(1.8))*vec3(1.,.72,.42)*1.55*night;}
  float Tg=A.a;vec3 Tv=vec3(pow(Tg,.62),Tg,pow(Tg,1.75));vec3 c=lit*Tv+A.rgb*skyK;
  if(cl.a>.002){float l=cl.r*cl.r*1.5;vec3 cc=sunC*l*1.18+ambC*(.55+.35*(1.-smoothstep(.1,.7,l)));vec3 Tc=vec3(pow(Tg,.34),pow(Tg,.44),pow(Tg,.62));float k=(1.-Tc.g)/max(1.-Tg,.001);c=mix(c,cc*Tc+A.rgb*skyK*k,cl.a);}
  col=c;}
 else{if(night>0.){vec2 g=vec2(atan(d.x,d.z)*160.,d.y*170.),i=floor(g);float r=hs(i+7.);col+=night*night*step(.955,r)*smoothstep(.12,.0,length(fract(g)-.5+(hs(i+3.)-.5)*.5))*smoothstep(-.02,.2,d.y)*(r-.95)*16.;}
  col+=sunS*glare*(smoothstep(.999965,.99999,mu)*22.+pow(mu,2600.)*2.2+pow(mu,300.)*.32+pow(mu,28.)*.05);}
 col=mix(col*wb,veil,dim);gl_FragColor=vec4(max(col,0.),1.);
 #include <tonemapping_fragment>
 #include <encodings_fragment>
 gl_FragColor.rgb+=(hs(gl_FragCoord.xy+seed)-.5)*grain;
}`;
const mat = new T.ShaderMaterial({ uniforms: U, side: T.BackSide, depthWrite: false, depthTest: false, extensions: { shaderTextureLOD: true }, vertexShader: 'varying vec3 vd;void main(){vd=position;vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.);gl_Position=p.xyww;}', fragmentShader: frag });
const dome = new T.Mesh(new T.SphereGeometry(10, 48, 32), mat); dome.frustumCulled = false; dome.renderOrder = -10;

/* pictures come as webp files beside the page */
const loader = new T.TextureLoader(), tidy = (t, wrap) => { t.wrapS = wrap ? T.RepeatWrapping : T.ClampToEdgeWrapping; t.wrapT = T.ClampToEdgeWrapping; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; return t };
const get = (u, wrap) => new Promise(ok => u ? loader.load(u, t => ok(tidy(t, wrap)), undefined, () => ok(null)) : ok(null)), kept = {};
const keep = (u, wrap) => kept[u] || (kept[u] = get(u, wrap));
let current = '', pm = null, room = new T.Scene(); room.add(new T.Mesh(dome.geometry, mat));
const drop = t => t && ![white, none, sea].includes(t) && t.dispose();

/* light the scene for a sun height (radians) and bearing relative to the nose */
let last = null; const light = (el, rel, o = {}) => {
  const night = smooth(-7 * D, -11 * D, el), tw = smooth(4 * D, -6 * D, el), moon = 38 * D, e = night > .5 ? moon : Math.max(el, -8.5 * D), se = Math.sin(e), hor = -Math.sin(TOP) * .8;
  const guess = lerp(1.9, 15, smooth(3 * D, -6 * D, el)), low = smooth(11 * D, 1 * D, el) * (night > .5 ? 0 : 1), deep = smooth(-1 * D, -8 * D, el);
  const a = air(e, o.haze || 1, .58, low > 0 ? { ex: guess, low, pink: low * lerp(.62, .1, deep), blue: low * lerp(.5, .22, deep), fire: low * lerp(.18, .62, smooth(3 * D, -4 * D, el)) * lerp(1, .85, deep), deep: smooth(2 * D, -7 * D, el) } : null);
  U.tA.value && U.tA.value.dispose(); U.tA.value = a.tex; const sd = [Math.sin(rel) * Math.cos(e), se, -Math.cos(rel) * Math.cos(e)]; U.sunD.value.set(...sd); U.sAz.value = U.cAz.value = rel;
  const s11 = a.sun(HI, se), s2 = a.sun(2.6, se).map(x => x * smooth(-1.6 * D, 1 * D, e)), s0 = a.sun(0, se).map(x => x * Math.max(0, se)), k = night > .5 ? [.052, .07, .115] : [1, 1, 1];
  /* the eye opens up as it gets darker */
  const lum = v => .3 * v[0] + .55 * v[1] + .15 * v[2], ex = night > .5 ? 1.45 : lerp(clamp(1.02 / (lum(s11) * .62 + lum(a.amb) * .9 + .12), 1.02, 5.2), guess, smooth(2 * D, -2.5 * D, el));
  const wk = night > .5 ? 0 : lerp(.3, .96, smooth(3 * D, 26 * D, el)) * smooth(.01, .2, lum(s11)), wb = s11.map(x => Math.pow(lum(s11) / Math.max(x, .05), wk)); U.wb.value.set(...wb);
  U.sunG.value.set(...s0.map((x, i) => x * k[i])); U.ambG.value.set(...a.amb.map((x, i) => (x * 1.25 + (low > 0 ? [.085, .09, .115][i] * low / ex * lerp(1.7, .7, deep) : .012)) * k[i])); U.sunC.value.set(...s2.map((x, i) => x * k[i])); U.ambC.value.set(...a.amb.map((x, i) => (x * .95 + (low > 0 ? [.15, .17, .27][i] * low / ex * lerp(1, .42, deep) : .015)) * k[i])); U.sunS.value.set(...s11.map((x, i) => x * k[i])); U.skyK.value = night > .5 ? .05 : 1; U.night.value = night > .5 ? 1 : smooth(-3 * D, -8 * D, el); U.glare.value = night > .5 ? .5 : 1; U.gain.value = night > .5 ? 1.4 : 2.3;
  const rim = smooth(0, -3.5 * D, el) * (night > .5 ? 0 : 1); return last = { sun: new T.Vector3(...sd), col: new T.Color(...s11.map((x, i) => x * wb[i] * (night > .5 ? [.42, .52, .74][i] : 1) + rim * [.27, .17, .17][i] / ex)), amb: a.amb, ex, night: night > .5 ? 1 : 0, dark: smooth(2 * D, -5 * D, el), el, rel };
};
/* which cloud file suits the sun height */
const cloudFor = el => el > 24 * D || el < -11 * D ? 'high' : el > 6 * D ? 'mid' : 'low';
const show = async (o, on = () => {}) => {
  const id = [o.ground, o.clouds, o.lights].join('|'); U.hdg.value = o.hdg * D; U.go.value = 0; if (id === current) return true; current = id; U.haveG.value = 0; U.haveC.value = 0;
  const base = o.base || '', G = o.ground ? [get(base + o.ground + '.webp', 1), get(base + o.ground + '-u.webp')] : [null, null], N = o.lights ? get(base + o.lights + '.webp', 1) : null, C = o.clouds ? ['', '-u', '-s', '-su'].map((x, i) => keep(base + o.clouds + x + '.webp', i % 2 === 0)) : [null];
  const p = Promise.all(G).then(([g, u]) => { if (current !== id) { drop(g); drop(u); return } drop(U.tG.value); drop(U.tU.value); U.tG.value = g || sea; U.tU.value = u || g || sea; U.haveG.value = g ? 1 : 0; on('ground') }), q = Promise.resolve(N).then(n => { if (current !== id) return drop(n); drop(U.tN.value); U.tN.value = n || none }), r = Promise.all(C).then(([c, u, s, v]) => { if (current !== id || !c) return; U.tC.value = c; U.tCU.value = u; U.tS.value = s; U.tSU.value = v; U.haveC.value = 1; on('clouds') });
  await Promise.all([p, q, r]); return current === id;
};
/* reflections for the paint and the metal, taken from the same picture */
const mirror = () => { const old = pm; const g = new T.PMREMGenerator(R3), px = U.px.value, dim = U.dim.value, gl = U.glare.value; U.px.value = .02; U.dim.value = 0; U.glare.value = gl * .12; U.grain.value = 0; const tm = R3.toneMapping; R3.toneMapping = T.NoToneMapping; pm = g.fromScene(room, 0, .1, 100); R3.toneMapping = tm; U.px.value = px; U.dim.value = dim; U.glare.value = gl; U.grain.value = .006; g.dispose(); old && old.dispose(); return pm.texture };
return { dome, U, light, show, mirror, sunAt, cloudFor, air, TOP, get last() { return last } };
};
