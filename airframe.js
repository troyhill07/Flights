/* airframe.js: draws any airliner from its real sizes (types.json) in five paint colours.
   One unit is one metre, the nose points to -z, the right wing to +x. Needs three.js r128.
   Airframe(THREE).build(type, paint, options) returns a group plus the shape functions that the cabin and the window view use. */
window.Airframe = T => {
const PI = Math.PI, D = PI / 180, clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x) }, lin = c => new T.Color(c).convertSRGBToLinear();

/* a smooth line through points that never overshoots */
const curve = pts => {
  const n = pts.length, X = pts.map(p => p[0]), Y = pts.map(p => p[1]), d = [], m = [];
  for (let i = 0; i < n - 1; i++) d.push((Y[i + 1] - Y[i]) / (X[i + 1] - X[i]));
  for (let i = 0; i < n; i++) m.push(i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : 2 / (1 / d[i - 1] + 1 / d[i]));
  return x => {
    if (x <= X[0]) return Y[0]; if (x >= X[n - 1]) return Y[n - 1];
    let i = 0; while (x > X[i + 1]) i++;
    const h = X[i + 1] - X[i], t = (x - X[i]) / h, a = t * t, b = a * t;
    return Y[i] * (2 * b - 3 * a + 1) + h * m[i] * (b - 2 * a + t) + Y[i + 1] * (3 * a - 2 * b) + h * m[i + 1] * (b - a);
  };
};
/* nose shapes, in fuselage half-heights from the tip: top line, bottom line, half width. x runs as a square root so the tip is round */
const NOSE = {
  bus:   { t: [[0,-.27],[.07,-.105],[.24,.04],[.48,.19],[.77,.345],[1.0,.475],[1.4,.715],[1.74,.84],[2.17,.935],[2.66,.985],[3.15,1]], b: [[0,-.27],[.07,-.42],[.24,-.56],[.48,-.675],[.97,-.82],[1.45,-.91],[2.17,-.975],[2.9,-1]], w: [[0,0],[.07,.2],[.24,.385],[.48,.545],[.97,.745],[1.45,.865],[2.17,.962],[3,1]] },
  b737:  { t: [[0,-.36],[.1,-.215],[.35,-.075],[.65,.05],[.95,.17],[1.16,.31],[1.56,.665],[1.92,.81],[2.4,.92],[3,.985],[3.35,1]], b: [[0,-.36],[.1,-.5],[.35,-.635],[.75,-.765],[1.5,-.91],[2.5,-.985],[3.2,-1]], w: [[0,0],[.1,.19],[.35,.385],[.65,.535],[1.16,.725],[1.76,.875],[2.5,.97],[3.25,1]] },
  b777:  { t: [[0,-.31],[.065,-.16],[.23,-.005],[.48,.15],[.8,.315],[1.03,.44],[1.4,.665],[1.78,.8],[2.26,.91],[2.9,.985],[3.3,1]], b: [[0,-.31],[.065,-.455],[.23,-.59],[.48,-.71],[.97,-.845],[1.6,-.94],[2.6,-.99],[3.2,-1]], w: [[0,0],[.065,.18],[.23,.35],[.48,.51],[.97,.7],[1.6,.86],[2.4,.965],[3.2,1]] },
  b787:  { t: [[0,-.22],[.06,-.06],[.22,.12],[.5,.3],[.85,.47],[1.2,.61],[1.7,.765],[2.35,.89],[3.05,.975],[3.6,1]], b: [[0,-.22],[.06,-.37],[.22,-.52],[.5,-.665],[1,-.82],[1.7,-.935],[2.6,-.99],[3.3,-1]], w: [[0,0],[.06,.17],[.22,.345],[.5,.515],[1,.71],[1.7,.875],[2.6,.975],[3.4,1]] },
  a350:  { t: [[0,-.25],[.06,-.085],[.22,.095],[.48,.27],[.8,.435],[1.12,.585],[1.55,.75],[2.1,.88],[2.8,.97],[3.4,1]], b: [[0,-.25],[.06,-.405],[.22,-.555],[.5,-.69],[1,-.84],[1.7,-.945],[2.6,-.99],[3.2,-1]], w: [[0,0],[.06,.19],[.22,.375],[.5,.55],[1,.745],[1.7,.9],[2.6,.98],[3.3,1]] },
  b747:  { t: [[0,-.36],[.07,-.2],[.25,-.02],[.5,.14],[.9,.33],[1.4,.53],[2,.72],[2.7,.87],[3.4,.96],[4.1,1]], b: [[0,-.36],[.07,-.51],[.25,-.655],[.5,-.77],[1,-.885],[1.7,-.96],[2.6,-1]], w: [[0,0],[.07,.18],[.25,.36],[.5,.51],[1,.7],[1.7,.86],[2.6,.965],[3.4,1]] },
  a380:  { t: [[0,-.42],[.05,-.31],[.17,-.18],[.36,-.03],[.6,.13],[.85,.3],[1.15,.52],[1.5,.715],[1.95,.87],[2.45,.96],[2.95,1]], b: [[0,-.42],[.05,-.54],[.17,-.655],[.36,-.76],[.75,-.88],[1.3,-.965],[2,-1]], w: [[0,0],[.05,.2],[.17,.38],[.36,.54],[.75,.75],[1.25,.9],[1.9,.98],[2.6,1]] },
  jet:   { t: [[0,-.33],[.08,-.19],[.3,-.02],[.6,.13],[.95,.29],[1.2,.43],[1.66,.72],[2.05,.85],[2.6,.945],[3.3,1]], b: [[0,-.33],[.08,-.47],[.3,-.605],[.65,-.735],[1.3,-.88],[2.1,-.965],[3,-1]], w: [[0,0],[.08,.17],[.3,.36],[.6,.51],[1.2,.72],[1.9,.89],[2.7,.98],[3.3,1]] },
  slim:  { t: [[0,-.4],[.1,-.27],[.4,-.09],[.9,.09],[1.5,.27],[1.95,.42],[2.5,.76],[3,.89],[3.7,.97],[4.4,1]], b: [[0,-.4],[.1,-.53],[.4,-.67],[1,-.82],[2,-.945],[3.2,-1]], w: [[0,0],[.1,.15],[.4,.32],[.9,.5],[1.6,.68],[2.5,.86],[3.4,.97],[4.2,1]] },
  prop:  { t: [[0,-.32],[.08,-.17],[.3,.01],[.6,.16],[.95,.31],[1.15,.42],[1.55,.78],[1.95,.9],[2.5,.97],[3,1]], b: [[0,-.32],[.08,-.47],[.3,-.63],[.65,-.78],[1.2,-.9],[2,-.985],[2.6,-1]], w: [[0,0],[.08,.2],[.3,.41],[.6,.58],[1.15,.79],[1.8,.93],[2.6,1]] }
};
/* cockpit windows: a band of the skin between two heights, cut by posts. lo and hi are heights in half-heights above the middle,
   hr is the top edge at the back, z where the band ends, posts are angles round from straight ahead */
const GLASS = {
  bus:  { lo: .285, hi: .615, hr: .50, z: 1.79, posts: [[1.6, 34], [37, 63], [66, 88]] },
  b737: { lo: .25, hi: .60, hr: .47, z: 1.98, posts: [[1.6, 31], [34, 60], [63, 87]] },
  b777: { lo: .335, hi: .63, hr: .53, z: 1.72, posts: [[1.6, 32], [35, 60], [63, 87]] },
  b787: { lo: .325, hi: .625, hr: .47, z: 1.98, posts: [[1.6, 40], [43, 88]] },
  a350: { lo: .33, hi: .60, hr: .47, z: 1.72, posts: [[1.6, 34], [36.5, 62], [64.5, 88]] },
  b747: { lo: 1.02, hi: 1.215, hr: 1.16, z: 2.62, posts: [[2, 34], [37, 62], [65, 87]] },
  a380: { lo: .06, hi: .275, hr: .22, z: 1.24, posts: [[1.6, 34], [37, 62], [65, 88]] },
  jet:  { lo: .28, hi: .655, hr: .49, z: 2.14, posts: [[1.6, 40], [43.5, 87]] },
  slim: { lo: .3, hi: .715, hr: .53, z: 3.0, posts: [[2, 36], [40, 84]] },
  prop: { lo: .33, hi: .79, hr: .66, z: 1.86, posts: [[2, 40], [44, 84]] }
};
const paper = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')] };
const tex = (c, aniso = 8, srgb = 1) => { const t = new T.CanvasTexture(c); if (srgb) t.encoding = T.sRGBEncoding; t.anisotropy = aniso; return t };

/* the body: half width, top line and bottom line at a distance z from the nose */
const body = o => {
  const N = NOSE[o.nose], s = v => curve(v.map(([a, b]) => [Math.sqrt(a), b])), ft = s(N.t), fb = s(N.b), fw = s(N.w), { L, r, h, lt } = o, end = o.end || .16;
  return z => {
    const u = Math.sqrt(Math.max(z, 0) / h); let w = r * fw(u), t = h * ft(u), b = h * fb(u);
    if (z > L - lt) { const q = clamp((z - L + lt) / lt); w = r * (1 - (1 - end) * Math.pow(q, 1.85) * (1.12 - .12 * q)); t = h * (1 - (o.drop || .3) * Math.pow(q, 2.2)); b = lerp(-h, h * (1 - (o.drop || .3)) - 2 * end * h * 1.15, Math.pow(q, o.lift || 1.35) * (1.18 - .18 * q)) }
    return [w, t, b];
  };
};
const HUMP = { top: curve([[1.2, .1], [2, 1.05], [3, 1.95], [4, 2.68], [5, 3.3], [6.2, 4.02], [7.4, 4.62], [8.8, 5.0], [10.6, 5.15], [19.5, 5.15], [23, 4.85], [27, 4.05], [31.5, 3.2]]), r: curve([[1.2, .3], [2, .8], [3, 1.25], [4, 1.6], [5, 1.85], [6.5, 2.08], [9, 2.25], [21, 2.25], [31, 2.05]]) };
/* a point of the skin at distance z and angle a from the top */
const skinAt = (o, f, z, a) => {
  const [w, t, b] = f(z), cy = (t + b) / 2, k = (t - b) / 2, sn = Math.sin(a), cs = Math.cos(a), p = o.square || 2;
  let q = 1 / Math.pow(Math.pow(Math.abs(sn) / Math.max(w, 1e-5), p) + Math.pow(Math.abs(cs) / Math.max(k, 1e-5), p), 1 / p);
  if (o.hump && z > 1.2) { /* the upper deck of a 747: a second, smaller tube blended into the first */
    const k = o.hump, y2 = HUMP.top(z < 19.5 ? z : 19.5 + (z - 19.5) * 12 / (k - 19.5)), r2 = HUMP.r(z), c2 = y2 - r2 - cy, e = r2 * r2 - (c2 * sn) ** 2;
    if (e > 0) { const m = c2 * cs + Math.sqrt(e), d = m - q, s = .55 * Math.min(1, (z - 1.2) / 2.5) + 1e-4; if (m > 0) q = d > s ? m : d < -s ? q : q + (d + s) ** 2 / (4 * s) }
  }
  return [q * sn, cy + q * cs];
};
const loft = (rings, flip) => {
  const n = rings[0].length, p = [], u = [], ix = [];
  rings.forEach((r, i) => r.forEach((q, j) => { p.push(q[0], q[1], q[2]); u.push(j / (n - 1), i / (rings.length - 1)) }));
  for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < n - 1; j++) { const a = i * n + j, b = a + n; flip ? ix.push(a, a + 1, b, b, a + 1, b + 1) : ix.push(a, b, a + 1, b, b + 1, a + 1) }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); g.setIndex(ix); g.computeVertexNormals(); return g;
};
const closeSeam = (g, n) => { const a = g.attributes.normal, v = new T.Vector3(), w = new T.Vector3(); for (let i = 0; i < a.count; i += n) { v.fromBufferAttribute(a, i).add(w.fromBufferAttribute(a, i + n - 1)).normalize(); a.setXYZ(i, v.x, v.y, v.z); a.setXYZ(i + n - 1, v.x, v.y, v.z) } return g };
/* wing section, from the back edge over the top to the front and back underneath */
const FOIL = (() => { const o = [], k = 16, t = x => 5 * (.2969 * Math.sqrt(x) - .126 * x - .3516 * x * x + .2843 * x ** 3 - .1036 * x ** 4); for (let i = 0; i <= k; i++) { const x = (1 + Math.cos(PI * i / k)) / 2; o.push([x, t(x) * .6 + .035 * Math.sin(PI * x)]) } for (let i = 1; i <= k; i++) { const x = (1 - Math.cos(PI * i / k)) / 2; o.push([x, -t(x) * .44 + .035 * Math.sin(PI * x)]) } return o })();
/* a wing, tail or fin from stations [x, y, z of the front edge, depth, thickness, lean] */
const spread = (secs, n = 4) => { /* rounds the corners between stations so a wingtip bends instead of folding */
  if (secs.length < 3) return secs; const F = secs[0].map((_, j) => curve(secs.map((s, i) => [i, s[j]]))), out = []; for (let i = 0; i <= (secs.length - 1) * n; i++) out.push(F.map(f => f(i / n))); return out };
const ringOf = ([x, y, z, c, t, a = 0], side) => FOIL.map(([u, v]) => [side * (x - Math.sin(a) * v * c * t), y + Math.cos(a) * v * c * t, z + u * c]);
const foil = (secs, side = 1) => { const S = secs.map(s => s.length < 6 ? [...s, 0] : s), last = S[S.length - 1], R = S.map(s => ringOf(s, side)); /* rounded end */ const [x, y, z, c, t, a = 0] = last; [[.35, .8], [.7, .5], [.9, .2]].forEach(([k, m]) => R.push(ringOf([x + Math.cos(a) * c * t * .5 * k, y + Math.sin(a) * c * t * .5 * k, z + c * (1 - m) * .35, c * lerp(.65, 1, m), t * m, a], side))); return loft(R, side < 0) };

/* ---- the shape of each part, worked out from the real sizes ---- */
const plan = o => {
  const s = o.span / 2, r = o.r, W = { sweep: 27, kink: .36, root: .185, tip: .045, dih: 5, thick: .135, ...o.wing }, up = o.high, y0 = up ? o.h * .82 : -o.h * (o.wy || .5), T1 = Math.tan(W.sweep * D), z0 = o.wz, reach = { fence: .0, none: 0, blend: .55, shark: .55, split: .62, max: .62, raked: 0, a350: 0, small: .35, neo330: .9, big747: .75 }[o.tip] || 0, xs = s - reach;
  const c0 = W.root * o.span, ck = (W.mid || .56) * c0, ct = W.tip * o.span, xk = W.kink * s, x0 = up ? .02 : r * .55, yAt = x => y0 + (x - x0) * Math.tan(W.dih * D) + (W.flex || 0) * ((x - x0) / (s - x0)) ** 2, zAt = x => z0 + (x - x0) * T1;
  const st = x => { const y = yAt(x), z = zAt(x), c = x < xk ? lerp(c0, ck, (x - x0) / (xk - x0)) : lerp(ck, ct, (x - xk) / (xs - xk)); return [x, y, z, c, lerp(W.thick, .095, (x - x0) / (xs - x0)), Math.atan(Math.tan(W.dih * D) + 2 * (W.flex || 0) * (x - x0) / (s - x0) ** 2)] };
  const wing = []; const N = 26; for (let i = 0; i <= N; i++) wing.push(st(lerp(x0, xs, i / N))); const e = wing[N], [ex, ey, ez, ec, et, ea] = e;
  /* wingtips. Each entry: how far out, up and back, how deep, how far it leans */
  const TIP = {
    blend: [[.16,.05,.12,.93,.35],[.3,.2,.34,.84,.8],[.4,.5,.68,.74,1.2],[.47,1.1,1.2,.6,1.32],[.54,1.75,1.72,.45,1.34],[.6,2.45,2.24,.3,1.35]],
    split: [[.16,.05,.12,.93,.35],[.3,.2,.34,.84,.8],[.4,.5,.68,.74,1.2],[.47,1.1,1.2,.6,1.32],[.54,1.75,1.72,.45,1.34],[.6,2.45,2.3,.24,1.35]],
    shark: [[.14,.04,.14,.94,.35],[.28,.17,.38,.86,.8],[.39,.46,.74,.76,1.18],[.47,1.05,1.26,.62,1.32],[.55,1.7,1.84,.48,1.34],[.62,2.4,2.5,.3,1.36]],
    small: [[.12,.04,.1,.93,.4],[.24,.2,.32,.82,.95],[.32,.6,.66,.66,1.3],[.38,1.15,1.1,.45,1.36]],
    max: [[.14,.05,.14,.92,.4],[.3,.26,.44,.82,.85],[.46,.7,.9,.68,1.05],[.62,1.3,1.44,.5,1.16],[.78,1.95,2.0,.3,1.2]],
    neo330: [[.5,.1,.5,.88,.3],[1.0,.42,1.1,.74,.7],[1.35,1.0,1.8,.6,1.05],[1.6,1.8,2.6,.44,1.25],[1.75,2.6,3.4,.26,1.32]],
    big747: [[.25,.12,.25,.86,.5],[.5,.5,.75,.72,1.05],[.7,1.15,1.35,.55,1.2],[.85,1.85,2.0,.38,1.24]],
    raked: [[0,0,0,1,ea]], a350: [[0,0,0,1,ea]], fence: [[.05,0,.02,.98,ea]], none: [[.04,0,.02,.97,ea]]
  }[o.tip || 'none'];
  let tip = [e.slice()];
  if (o.tip === 'raked') { const k = o.span * .042; tip = [e, ...[.25, .5, .75, 1].map(q => [ex + k * q, ey + (.12 * q + .1 * q * q) * k * .5, ez + k * (T1 * q + .55 * q * q), ec * (1 - .78 * q), et * .95, ea + .1 * q])] }
  else if (o.tip === 'a350') { const k = o.span * .036; tip = [e, ...[.15, .3, .45, .6, .75, .9, 1].map(q => [ex + k * Math.sin(q * 1.35), ey + k * (1 - Math.cos(q * 1.45)) * 1.05, ez + k * (T1 * q + .95 * q * q), ec * (1 - .74 * q), et * .95, ea + q * 1.2])] }
  else TIP.forEach(([a, b, c, d, l]) => tip.push([ex + a * (o.ts || 1), ey + b * (o.ts || 1), ez + c * (o.ts || 1), ec * d, et * (d > .9 ? 1 : .85), Math.max(l, ea)]));
  const extra = []; /* the lower half of split tips, and wingtip fences */
  if (o.tip === 'split') extra.push([[.25,.1,.62,.5,-.35],[.45,-.12,.95,.4,-.75],[.62,-.5,1.35,.27,-.9],[.74,-.85,1.7,.14,-.95]].map(([a, b, c, d, l]) => [ex + a, ey + b, ez + c, ec * d, .1, l]));
  if (o.tip === 'max') extra.push([[.2,.02,.35,.62,-.3],[.4,-.2,.7,.5,-.7],[.58,-.55,1.1,.36,-.9],[.72,-.95,1.55,.2,-.95]].map(([a, b, c, d, l]) => [ex + a, ey + b, ez + c, ec * d, .1, l]));
  if (o.tip === 'fence') extra.push([[.06,.02,.15,.85,PI / 2 - .12],[.1,.45,.45,.62,PI / 2 - .12],[.14,.85,.85,.34,PI / 2 - .12]].map(([a, b, c, d, l]) => [ex + a, ey + b, ez + c, ec * d, .08, l]), [[.06,-.02,.15,.85,-PI / 2 + .12],[.1,-.35,.45,.62,-PI / 2 + .12],[.12,-.65,.8,.36,-PI / 2 + .12]].map(([a, b, c, d, l]) => [ex + a, ey + b, ez + c, ec * d, .08, l]));
  /* fin and tailplane */
  const F = { h: o.H * .42, root: .165 * o.L ** .92, sweep: 40, tip: .36, ...o.fin }, ftop = F.top || o.h * .86, fz = o.L - (F.back || o.lt * .16) - F.root, fh = F.h; const fin = [];
  for (let i = 0; i <= 12; i++) { const q = i / 12; fin.push([0, ftop + fh * q, fz + fh * q * Math.tan(F.sweep * D), F.root * lerp(1, F.tip, q), .1, PI / 2]) }
  const dorsal = F.fillet ? [[0, ftop - .15, fz - F.fillet, F.fillet + F.root * .5, .035, PI / 2], [0, ftop + F.fillet * .12, fz - F.fillet * .42, F.fillet * .42 + F.root * .5, .035, PI / 2], [0, ftop + F.fillet * .36, fz + F.fillet * .36 * Math.tan(F.sweep * D) - .02, F.root * .5, .035, PI / 2]] : null;
  const E = { span: o.span * .36, root: .1 * o.L ** .92, sweep: 32, dih: 6, tip: .38, ...o.stab }, hs = E.span / 2, high = o.tee, sx = high ? .02 : r * .22, sy = high ? ftop + fh * .97 : E.y !== undefined ? E.y : o.h * .3, sz = high ? fz + fh * Math.tan(F.sweep * D) + F.root * F.tip * .05 : o.L - (E.back || o.lt * .13) - E.root, stab = [];
  for (let i = 0; i <= 8; i++) { const x = lerp(sx, hs, i / 8); stab.push([x, sy + (x - sx) * Math.tan((high ? -2 : E.dih) * D), sz + (x - sx) * Math.tan(E.sweep * D), E.root * lerp(1, E.tip, i / 8), .095, (high ? -2 : E.dih) * D]) }
  return { wing, tip, extra, fin, dorsal, stab, at: x => { const q = clamp((x - x0) / (xs - x0)) * N, i = Math.min(N - 1, Math.floor(q)); return wing[i].map((v, j) => lerp(v, wing[i + 1][j], q - i)) }, xs, x0, ftop, fz, F };
};

/* ---- paint ---- */
const paintBody = (o, f, P, W, H) => {
  const [c, x] = paper(W, H), X = z => z / o.L * W, Y = d => d / 360 * H, both = fn => { fn(Y); fn(d => Y(360 - d)) }, poly = q => { x.beginPath(); q.forEach(([a, b], i) => i ? x.lineTo(a, b) : x.moveTo(a, b)); x.closePath(); x.fill() };
  x.fillStyle = P.body; x.fillRect(0, 0, W, H); const bl = P.line || 118, edge = (a, rise) => { const q = []; for (let i = 0; i <= 160; i++) { const z = o.L * i / 160; q.push([X(z), a + rise * (1 - smooth(0, o.r * 3.4, z)) - (P.sweep || 0) * smooth(o.L - o.lt * 1.1, o.L - o.lt * .2, z)]) } return q };
  if (P.belly !== P.body) { x.fillStyle = P.belly; both(y => poly([...edge(bl, P.dip || 24).map(([a, d]) => [a, y(d)]), [W, y(180)], [0, y(180)]])) }
  if (P.trim) { x.fillStyle = P.trim; both(y => { const q = edge(bl, P.dip || 24), t = P.tw || 2.6; poly([...q.map(([a, d]) => [a, y(d - t)]), ...q.reverse().map(([a, d]) => [a, y(d)])]) }) }
  const wrap = (z0, z1, col, k = 0) => { x.fillStyle = col; both(y => { const q = []; for (let i = 0; i <= 40; i++) { const d = i / 40 * 180; q.push([X(lerp(z0, z1, (1 - Math.cos(d * D)) / 2) - k), y(d)]) } poly([...q, [W, y(180)], [W, y(0)]]) }) };
  if (P.wrap) { const z0 = o.L - o.lt * P.wrap[0], z1 = o.L - o.lt * P.wrap[1]; if (P.edge) wrap(z0, z1, P.edge, o.r * .42); wrap(z0, z1, P.tail) }
  if (P.nose) { x.fillStyle = P.nose; both(y => { const q = []; for (let i = 0; i <= 30; i++) { const d = i / 30 * 180; q.push([X(o.h * (P.nz || 1.1) * (1 + .5 * Math.cos(d * D))), y(d)]) } poly([[0, y(0)], ...q, [0, y(180)]]) }) }
  /* panel joints, doors, small fittings */
  x.strokeStyle = 'rgba(25,40,55,.13)'; x.lineWidth = Math.max(1, W / 3400); for (let z = o.h * 2.6; z < o.L - o.lt * .3; z += o.r > 2.5 ? 5.9 : 4.6) { x.beginPath(); x.moveTo(X(z), 0); x.lineTo(X(z), H); x.stroke() }
  [58, 122, 150].forEach(d => both(y => { x.beginPath(); x.moveTo(X(o.h * 3), y(d)); x.lineTo(X(o.L - o.lt), y(d)); x.stroke() }));
  x.strokeStyle = 'rgba(20,32,45,.55)'; x.lineWidth = Math.max(1.4, W / 2100); const deg = 180 / PI;
  o.doors.forEach(([z, w, h, y0, up]) => both(y => { const [hw, t, b] = f(z), cy = (t + b) / 2, k = (t - b) / 2, A = v => { let lo = 0, hi = PI; for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; skinAt(o, f, z, m)[1] > v ? lo = m : hi = m } return lo * deg }, a = y(A(y0 + h)), e = y(A(y0)), l = X(z - w / 2), R = w * W / o.L * .16, t0 = Math.min(a, e), h0 = Math.abs(e - a); x.beginPath(); x.moveTo(l + R, t0); x.arcTo(l + w * W / o.L, t0, l + w * W / o.L, t0 + h0, R); x.arcTo(l + w * W / o.L, t0 + h0, l, t0 + h0, R); x.arcTo(l, t0 + h0, l, t0, R); x.arcTo(l, t0, l + w * W / o.L, t0, R); x.stroke() }));
  /* a little weathering keeps big white areas from looking like plastic */
  let q = 7; const rnd = () => (q = (q * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 900; i++) { const a = rnd() * W, b = H * (.36 + rnd() * .28), l = (20 + rnd() * 140) * W / 4096; x.fillStyle = `rgba(35,45,55,${rnd() * .018})`; x.fillRect(a, b, l, 1 + rnd() * 3) }
  return c;
};
const paintFin = P => {
  const [c, x] = paper(1024, 1024), S = 1024, put = p => [0, 1].forEach(k => { x.beginPath(); p.forEach(([a, b], i) => { const X = k ? S - (1 - a) * S / 2 : (1 - a) * S / 2; i ? x.lineTo(X, S - b * S) : x.moveTo(X, S - b * S) }); x.closePath(); x.fill() });
  x.fillStyle = P.tail; x.fillRect(0, 0, S, S); (P.fin || []).forEach(([col, a, b, u, v]) => { x.fillStyle = col; put([[a, 0], [b, 0], [v, 1], [u, 1]]) });
  (P.dot ? [P.dot] : []).forEach(([col, a, b, r]) => [0, 1].forEach(k => { x.fillStyle = col; x.beginPath(); x.ellipse(k ? S - (1 - a) * S / 2 : (1 - a) * S / 2, S - b * S, r * S / 2, r * S * .8, 0, 0, 7); x.fill() }));
  x.strokeStyle = 'rgba(0,0,0,.22)'; x.lineWidth = 2.5; [.68].forEach(a => [(1 - a) * S / 2, S - (1 - a) * S / 2].forEach(X => { x.beginPath(); x.moveTo(X, 0); x.lineTo(X, S); x.stroke() })); x.strokeStyle = 'rgba(0,0,0,.1)'; [.32, .62, .9].forEach(b => { x.beginPath(); x.moveTo(0, S - b * S); x.lineTo(S, S - b * S); x.stroke() });
  return c;
};
let wingSheet; const paintWing = () => {
  if (wingSheet) return wingSheet; const W = 1024, H = 2048, [c, x] = paper(W, H), Y = v => H - v * H; x.fillStyle = '#c9d0d5'; x.fillRect(0, 0, W, H);
  [0, 1].forEach(k => {
    const X = a => k ? W - (1 - a) * W / 2 : (1 - a) * W / 2, box = (a, b, u, v, col) => { x.fillStyle = col; x.fillRect(Math.min(X(a), X(b)), Y(v), Math.abs(X(a) - X(b)), Y(u) - Y(v)) }, line = (a, b, e, d, w = 2) => { x.lineWidth = w; x.beginPath(); x.moveTo(X(a), Y(b)); x.lineTo(X(e), Y(d)); x.stroke() };
    box(0, .11, 0, 1, '#e4e8ea'); box(.11, .125, 0, 1, '#aab3b9'); box(.74, 1, 0, 1, '#bcc5cb'); x.strokeStyle = 'rgba(35,50,62,.55)'; line(.74, 0, .74, 1, 2.5); line(.115, 0, .115, 1, 1.5); [.31, .335, .7, .725, .95].forEach(v => line(.74, v, 1, v, 2.5)); [.14, .3, .46, .62, .78, .92].forEach(v => line(0, v, .115, v, 2));
    if (!k) { for (let i = 0; i < 6; i++) box(.6, .735, .2 + i * .085, .2 + i * .085 + .078, i % 2 ? '#c2cad0' : '#bfc8ce'); x.strokeStyle = 'rgba(35,50,62,.42)'; for (let i = 0; i <= 6; i++) line(.6, .2 + i * .085, .735, .2 + i * .085, 1.8); line(.6, .2, .6, .71, 1.8); x.strokeStyle = 'rgba(35,50,62,.6)'; line(.16, .02, .16, .3, 1.5); line(.55, .02, .55, .3, 1.5) }
    x.strokeStyle = 'rgba(35,50,62,.14)'; for (let i = 1; i < 26; i++) line(.125, i / 26, .74, i / 26, 1.2); [.27, .42, .56].forEach(a => line(a, 0, a, 1, 1.2));
  });
  return wingSheet = tex(c);
};
let glowT; const glow = () => { if (glowT) return glowT; const [c, x] = paper(128, 128), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);[[0, 1], [.06, .95], [.16, .4], [.4, .1], [1, 0]].forEach(([a, b]) => g.addColorStop(a, `rgba(255,255,255,${b})`)); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return glowT = tex(c) };

/* ---- soft contact shade, worked out once: how much sky each point of the skin can see ---- */
const contact = (geo, solids, reach, group) => {
  const p = geo.attributes.position, n = geo.attributes.normal, c = new Float32Array(p.count * 3), dirs = []; for (let i = 0; i < 22; i++) { const z = 1 - (i + .5) / 22 * 2, a = i * 2.39996, s = Math.sqrt(1 - z * z); dirs.push([s * Math.cos(a), z, s * Math.sin(a)]) }
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = n.getX(i), b = n.getY(i), e = n.getZ(i); let open = 0, all = 0;
    for (const d of dirs) { const k = d[0] * a + d[1] * b + d[2] * e; if (k <= .05) continue; all += k; let hit = 0; for (const s of solids) { if (s.skip === group) continue; hit = Math.max(hit, s.test(x + a * .05, y + b * .05, z + e * .05, d, reach)); if (hit >= 1) break } open += k * (1 - hit) }
    const v = all ? open / all : 1, q = .3 + .7 * v; c[i * 3] = c[i * 3 + 1] = c[i * 3 + 2] = q;
  }
  geo.setAttribute('color', new T.BufferAttribute(c, 3)); return geo;
};
const tube = (ax, ay, az0, az1, rx, ry, skip) => ({ skip, test: (x, y, z, d, reach) => { const px = (x - ax) / rx, py = (y - ay) / ry, dx = d[0] / rx, dy = d[1] / ry, a = dx * dx + dy * dy, b = px * dx + py * dy, c = px * px + py * py - 1, q = b * b - a * c; if (a < 1e-6 || q < 0) return 0; const t = (-b - Math.sqrt(q)) / a; if (t < .02 || t > reach) return 0; const zz = z + d[2] * t; return zz > az0 && zz < az1 ? 1 - t / reach : 0 } });
const slab = (st, side, skip) => { const T0 = []; for (let i = 0; i < st.length - 1; i += 4) { const a = st[i], b = st[Math.min(st.length - 1, i + 4)]; T0.push([a, b]) } return { skip, test: (x, y, z, d, reach) => { for (const [a, b] of T0) { const s = (b[1] - a[1]) / (b[0] - a[0]), den = d[1] - s * d[0] * side; if (Math.abs(den) < 1e-5) continue; const t = (a[1] + s * (x * side - a[0]) - y) / den; if (t < .02 || t > reach) continue; const X = (x + d[0] * t) * side; if (X < a[0] || X > b[0]) continue; const q = (X - a[0]) / (b[0] - a[0]), z0 = lerp(a[2], b[2], q), c = lerp(a[3], b[3], q), Z = z + d[2] * t; if (Z > z0 && Z < z0 + c) return 1 - t / reach } return 0 } } };

/* ---- put a plane together ---- */
const build = (o, P, q = {}) => {
  const g = new T.Group(), shine = [], f = body(o), A = plan(o), big = q.big ? 4096 : 2048, clipping = q.clip ? { clippingPlanes: [q.clip], clipShadows: true } : {};
  const paintMat = (col, x) => { const m = new T.MeshPhysicalMaterial({ color: lin(col).multiplyScalar(.84), shadowSide: T.BackSide, roughness: .36, metalness: 0, clearcoat: 1, clearcoatRoughness: .05, vertexColors: true, ...x }); shine.push(m); return m }, plain = (col, x) => { const m = new T.MeshStandardMaterial({ color: lin(col), shadowSide: T.BackSide, roughness: .5, metalness: 0, ...x }); shine.push(m); return m };
  const wingSide = new T.Group(); g.add(wingSide); let on = g; const add = (geo, m, p) => { const e = new T.Mesh(geo, m); e.castShadow = e.receiveShadow = true; (p || on).add(e); return e }, white = geo => { geo.setAttribute('color', new T.BufferAttribute(new Float32Array(geo.attributes.position.count * 3).fill(1), 3)); return geo };
  /* things that shade each other */
  const solids = [tube(0, 0, 0, o.L - o.lt * .5, o.r, o.h, 'body'), slab(A.wing, 1, 'wing'), slab(A.wing, -1, 'wing')]; o.eng.forEach(e => [1, -1].forEach(k => e.x && solids.push(tube(e.x * k, e.y, e.z, e.z + e.l, e.r, e.r, 'eng')))); solids.push(slab(A.stab, 1, 'tail'), slab(A.stab, -1, 'tail'));
  /* body */
  const NA = q.big ? 96 : 64, zs = [], nl = o.h * 3.6, a1 = q.big ? 60 : 40, a2 = q.big ? 90 : 56, a3 = q.big ? 44 : 30; for (let i = 0; i <= a1; i++) zs.push(nl * (i / a1) ** 2); for (let i = 1; i <= a2; i++) zs.push(lerp(nl, o.L - o.lt, i / a2)); for (let i = 1; i <= a3; i++) zs.push(lerp(o.L - o.lt, o.L, i / a3));
  const G = loft(zs.map(z => Array.from({ length: NA + 1 }, (_, j) => [...skinAt(o, f, Math.max(z, .0004), j / NA * 2 * PI), z]))); { const u = G.attributes.uv, p = G.attributes.position; for (let i = 0; i < u.count; i++) u.setXY(i, p.getZ(i) / o.L, 1 - (i % (NA + 1)) / NA) } closeSeam(G, NA + 1); contact(G, solids, o.r * 1.7, 'body');
  const skin = paintMat('#ffffff', { map: tex(paintBody(o, f, P, big, big / 2)), side: T.DoubleSide, ...clipping }); const hull = add(G, skin); hull.name = 'hull';
  const [ew, et, eb] = f(o.L); { const cap = new T.Mesh(new T.CircleGeometry(1, 24), new T.MeshStandardMaterial({ color: 0x14181b, roughness: .8, ...clipping })); cap.position.set(0, (et + eb) / 2, o.L + .004); cap.scale.set(ew, (et - eb) / 2, 1); g.add(cap) }
  /* the half width of the skin at a height, and a patch of the cockpit band laid on it */
  const wide = (z, y) => { let lo = 0, hi = PI; for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; skinAt(o, f, z, m)[1] > y ? lo = m : hi = m } return skinAt(o, f, z, lo)[0] }, K = GLASS[o.nose], zc = K.z * o.h;
  const round = (y, u) => { let lo = 0, hi = zc; for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; skinAt(o, f, m, 0)[1] < y ? lo = m : hi = m } const front = hi; lo = front; hi = zc; for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; Math.atan2(wide(m, y), zc - m) < u * D ? lo = m : hi = m } return [wide(hi, y), y, hi] };
  const pane = (a, b, grow, off, n = 8) => { const R = [], P0 = []; for (let i = 0; i <= n; i++) { const v = i / n, r = []; for (let j = 0; j <= n; j++) { const u = lerp(a - grow * 14, b + grow * 14, j / n), top = lerp(K.hi, K.hr, Math.pow(clamp(u / 88), 1.6)), y = lerp(K.lo - grow * .11, top + grow * .11, v) * o.h; r.push(round(y, Math.max(.05, u))) } P0.push(r) } for (let i = 0; i <= n; i++) R.push(P0[i].map((p, j) => { const q = P0[i][Math.min(n, j + 1)], q0 = P0[i][Math.max(0, j - 1)], s = P0[Math.min(n, i + 1)][j], s0 = P0[Math.max(0, i - 1)][j], u = q.map((x, c) => x - q0[c]), v = s.map((x, c) => x - s0[c]); let N = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...N) || 1; if (N[0] * p[0] + N[2] * (p[2] - zc) + N[1] * .3 < 0) l = -l; return p.map((x, c) => x + N[c] / l * off) })); return R };
  const glass = new T.MeshPhysicalMaterial({ color: lin('#0a1016'), roughness: .08, metalness: 0, clearcoat: .7, clearcoatRoughness: .02, envMapIntensity: .4, side: T.DoubleSide, ...clipping }), frame = plain('#2a3238', { roughness: .55, side: T.DoubleSide, ...clipping }); 
  glass.polygonOffset = frame.polygonOffset = true; glass.polygonOffsetFactor = glass.polygonOffsetUnits = -4; frame.polygonOffsetFactor = frame.polygonOffsetUnits = -2;
  const flipX = (R, k) => k > 0 ? R : R.map(r => r.map(([x, y, z]) => [-x, y, z])), black = new T.MeshPhysicalMaterial({ color: lin('#0d1216'), roughness: .28, clearcoat: 1, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1, ...clipping });
  [1, -1].forEach(k => { if (o.mask) add(loft(flipX(pane(0, 93, .55, .004, 14), k), k > 0), black).castShadow = false; K.posts.forEach(([a, b]) => { add(loft(flipX(pane(a, b, .14, .006), k), k > 0), o.mask ? black : frame).castShadow = false; add(loft(flipX(pane(a, b, 0, .012), k), k > 0), glass).castShadow = false }) });
  /* cabin windows */
  const W = [], side = (z, y) => { let lo = .02, hi = PI; for (let i = 0; i < 26; i++) { const m = (lo + hi) / 2; skinAt(o, f, z, m)[1] > y ? lo = m : hi = m } return [skinAt(o, f, z, lo), lo] }, put = (z, y) => { const [p, a] = side(z, y), e = skinAt(o, f, z, a + .01), n = [e[1] - p[1], p[0] - e[0]], l = Math.hypot(...n), b = side(z + .3, y)[0]; W.push({ x: p[0], y: p[1], z, nx: Math.abs(n[0] / l), ny: n[1] / l * Math.sign(n[0]), yaw: Math.atan2(p[0] - b[0], .3) }) };
  o.win.forEach(([z0, z1, y, step]) => { for (let z = z0; z <= z1 + .01; z += step) if (!o.doors.some(d => Math.abs(d[0] - z) < d[1] * .62 + o.pane[0] * .5 && Math.abs(d[3] + 1 - y) < 1.2)) put(z, y) });
  const [pw, ph] = o.pane, shape = (w, h, r) => { const s = new T.Shape(); s.moveTo(-w / 2 + r, -h / 2); s.lineTo(w / 2 - r, -h / 2); s.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r); s.lineTo(w / 2, h / 2 - r); s.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2); s.lineTo(-w / 2 + r, h / 2); s.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r); s.lineTo(-w / 2, -h / 2 + r); s.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2); return new T.ShapeGeometry(s, 5) };
  const place = (geo, m, off, list = W) => { const I = new T.InstancedMesh(geo, m, list.length * 2), M = new T.Matrix4(), X = new T.Vector3(), Y = new T.Vector3(), Z = new T.Vector3(); let i = 0; list.forEach(w => [1, -1].forEach(k => { Z.set(w.nx * k, w.ny, 0).normalize(); X.set(-w.yaw * k * 0, 0, -k).normalize(); X.set(0, 0, -k); Y.crossVectors(Z, X).normalize(); M.makeBasis(X, Y, Z); M.setPosition(w.x * k + Z.x * off, w.y + Z.y * off, w.z); I.setMatrixAt(i++, M) })); I.frustumCulled = false; g.add(I); return I };
  let lit = null; if (W.length) { const ring = plain('#aab4bb', { roughness: .45, metalness: .3, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, ...clipping }); place(shape(pw + .05, ph + .05, pw * .42), ring, .006).receiveShadow = true; place(shape(pw, ph, pw * .38), glass, .011); lit = place(shape(pw * .92, ph * .92, pw * .34), new T.MeshBasicMaterial({ color: lin('#ffc98a'), transparent: true, opacity: 0, ...clipping }), .014, W.filter((_, i) => Math.sin(i * 91.7) > -.45)) }
  /* wings */
  const wm = plain('#dfe2e4', { map: paintWing(), roughness: .68, vertexColors: true }), tipm = paintMat(P.let || P.tail, { side: T.DoubleSide }), uvWing = (geo, n) => geo;
  const cont = o.tip === 'raked' || o.tip === 'a350', span = cont ? [...A.wing, ...spread(A.tip, 3).slice(1)] : A.wing;
  on = o.high ? wingSide : g; /* a high wing would hide the cabin, so it can be switched off on its own */
  [1, -1].forEach(k => { add(contact(foil(span, k), solids, o.r * 1.5, 'wing'), wm); if (o.tip !== 'none' && !cont) add(white(foil(spread(A.tip, 4), k)), tipm); A.extra.forEach(e => add(white(foil(e, k)), tipm)) });
  /* flap fairings */
  const pod = new T.SphereGeometry(1, 14, 10); [1, -1].forEach(k => (o.pods || [.3, .48, .66]).forEach(u => { const [x, y, z, c] = A.at(lerp(A.x0, A.xs, u)), e = add(white(pod.clone()), wm.pod || (wm.pod = plain('#ccd3d8', { roughness: .45, vertexColors: true }))); e.scale.set(c * .034, c * .05, c * .27); e.position.set(x * k, y - c * .055, z + c * .83) }));
  /* tail */ on = g;
  const fm = paintMat('#ffffff', { map: tex(paintFin(P)), side: T.DoubleSide, ...clipping }), hm = plain('#d3dade', { roughness: .42, vertexColors: true, side: T.DoubleSide, ...(o.tee ? {} : clipping) }); const finMesh = add(white(foil(A.fin)), fm); if (A.dorsal) add(white(foil(A.dorsal)), paintMat(P.wrap || P.sweep > 20 ? P.tail : P.body, { side: T.DoubleSide, ...clipping }));
  [1, -1].forEach(k => add(contact(foil(A.stab, k), solids, o.r, 'tail'), hm));
  /* fairing where the wing meets the body */
  if (!o.high) { const w0 = A.wing[0], c = w0[3], z0 = w0[2] - c * .22, z1 = w0[2] + c * 1.2, R = []; for (let i = 0; i <= 44; i++) { const u = i / 44, e = Math.pow(Math.sin(PI * u), .6), z = lerp(z0, z1, u), [w, t, b] = f(z), y = (t + b) / 2, k = (t - b) / 2; R.push(Array.from({ length: 41 }, (_, j) => { const v = j / 40 * 2 - 1, a = PI + v * 1.13, q = 1 - Math.pow(Math.abs(v), 4), s = lerp(.94, 1 + .115 * e, q), sq = 1 + .05 * e * q * Math.pow(Math.abs(Math.sin(2 * a)), 2); return [Math.sin(a) * w * s * sq, y + Math.cos(a) * k * lerp(.94, 1 + .085 * e, q) * sq, z] })) } add(contact(loft(R), solids, o.r * 1.4, 'body'), paintMat(P.belly, { side: T.DoubleSide })) }
  else { const w0 = A.wing[0], c = w0[3], e = add(white(new T.SphereGeometry(1, 28, 18)), paintMat(P.body, {}), wingSide); e.scale.set(o.r * .78, o.h * .3, c * .78); e.position.set(0, o.h * .86, w0[2] + c * .5) }
  /* engines */
  const fans = [], cowl = paintMat(P.engine, { side: T.DoubleSide }), metal = plain('#d7dcdf', { metalness: .95, roughness: .2, side: T.DoubleSide }), hot = plain('#8b8278', { metalness: .8, roughness: .38, side: T.DoubleSide }), dark = plain('#101418', { roughness: .9, side: T.DoubleSide }), bladeM = plain('#5b6670', { metalness: .6, roughness: .32, side: T.DoubleSide }), pyl = plain('#d3dade', { roughness: .42 }), lathe = (pts, m, p, flat = 0) => { const e = new T.LatheGeometry(pts.map(([z, r]) => new T.Vector2(Math.max(r, .001), z)), 56); e.rotateX(PI / 2); if (flat) { const a = e.attributes.position; for (let i = 0; i < a.count; i++) { const y = a.getY(i), z = a.getZ(i); if (y < 0) a.setY(i, y * (1 - flat * (1 - smooth(0, pts[pts.length - 1][0], z)))) } e.computeVertexNormals() } return add(white(e), m, p) };
  o.eng.forEach(e => (e.x ? [1, -1] : [1]).forEach(k => {
    const G = new T.Group(), r = e.r, l = e.l, F = o.flat || 0; G.position.set((e.x || 0) * k, e.y, e.z); (o.high && e.x ? wingSide : g).add(G);
    if (e.prop) { /* turboprop: slim nacelle, spinner and blades */
      lathe([[0, .3 * r], [.12 * l, .72 * r], [.25 * l, .92 * r], [.45 * l, r], [.75 * l, .92 * r], [.95 * l, .55 * r], [l, .12 * r]], paintMat(P.engine, {}), G).scale.y = 1.12; const S = new T.Group(); S.position.z = -.02; G.add(S); lathe([[-.62 * r, .01], [-.5 * r, .15 * r], [-.25 * r, .27 * r], [.1 * r, .33 * r]], plain(P.spin || '#d9dfe3', { roughness: .3 }), S); const n = e.blades || 6; for (let i = 0; i < n; i++) { const h = e.prop / 2, B = loft([[.12, .12, .55], [.35, .19, .42], [.65, .19, .26], [.92, .15, .16], [1, .05, .12]].map(([u, w, t]) => { const y = h * u; return [[-w * 1 * h * .5, y, w * t], [0, y, .025], [w * h * .5, y, -w * t], [0, y, -.025], [-w * h * .5, y, w * t]] })), b = add(white(B), plain('#22282d', { roughness: .4, side: T.DoubleSide }), S); b.rotation.z = i / n * 2 * PI + .3; b.position.z = -.16 * r } fans.push(S);
      const [wx, wy, wz, wc] = A.at(e.x), st = add(white(new T.SphereGeometry(1, 18, 12)), paintMat(P.engine, {}), G); st.scale.set(r * .5, Math.max(.3, (wy - e.y) * .62), wc * .5); st.position.set(0, (wy - e.y) * .55, wz - e.z + wc * .4); return }
    lathe([[.1 * r, r * 1.0], [l * .1, r * 1.045], [l * .24, r * 1.07], [l * .42, r * 1.06], [l * .6, r * .99], [l * .76, r * .88], [l * .86, r * .79]], cowl, G, F);
    lathe([[.62 * r, r * .8], [.34 * r, r * .8], [.16 * r, r * .835], [.05 * r, r * .885], [0, r * .935], [.025 * r, r * .975], [.1 * r, r]], metal, G, F);
    lathe([[l * .86, r * .79], [l * .85, r * .765], [l * .7, r * .74]], dark, G); lathe([[l * .7, r * .6], [l * .84, r * .56], [l * .97, r * .44], [l * 1.04, r * .385]], hot, G); lathe([[l * 1.04, r * .385], [l * 1.0, r * .34], [l * .9, r * .33]], dark, G); lathe([[l * .92, r * .27], [l * 1.04, r * .24], [l * 1.16, r * .12], [l * 1.22, .01]], hot, G);
    /* fan */ const S = new T.Group(); S.position.z = .6 * r; G.add(S); const back = new T.Mesh(new T.CircleGeometry(r * .8, 40), dark); back.position.z = .22 * r; back.rotation.y = PI; G.add(back); back.position.z = .82 * r; const n = e.blades || 22, B = loft([[.26, .15, 1.0], [.45, .19, .78], [.65, .22, .52], [.85, .24, .34], [.99, .22, .26]].map(([u, w, t]) => { const y = r * .8 * u, a = r * w * .62; return [[-a * Math.cos(t), y, a * Math.sin(t)], [-a * .1, y, .03 * r], [a * Math.cos(t), y, -a * Math.sin(t)]] })); B.computeVertexNormals(); const I = new T.InstancedMesh(B, bladeM, n), M = new T.Matrix4(); for (let i = 0; i < n; i++) I.setMatrixAt(i, M.makeRotationZ(i / n * 2 * PI)); S.add(I); lathe([[-.2 * r, .01], [-.13 * r, .1 * r], [0, .2 * r], [.14 * r, .27 * r]], plain('#20272c', { roughness: .35 }), S); { const pts = []; for (let i = 0; i <= 26; i++) { const u = i / 26, a = u * 5.2, rr = r * lerp(.02, .24, u), zz = rr < .1 * r ? lerp(-.2, -.13, rr / (.1 * r)) : rr < .2 * r ? lerp(-.13, 0, (rr / r - .1) / .1) : lerp(0, .14, (rr / r - .2) / .07); pts.push(new T.Vector3(Math.cos(a) * rr, Math.sin(a) * rr, r * zz - .008)) } const c = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 30, r * .013, 5), new T.MeshBasicMaterial({ color: 0xf2f5f7 })); S.add(c) } fans.push(S);
    /* pylon */
    if (o.tailEng) { const w = Math.max(.2, e.x - o.r - r * .7), s = add(white(foil([[0, 0, 0, l * .62, .13], [w + r * .5, .05, .1, l * .55, .13]].map(a => [...a, 0]), -1)), pyl, G); s.position.set(k > 0 ? 0 : 0, 0, l * .22); if (k < 0) s.scale.x = -1; if (!e.x) s.visible = false; return }
    const [wx, wy, wz, wc] = A.at(e.x), dy = wy - e.y, dz = wz - e.z, w = r * .22, prof = [[l * .24, r * .86], [l * .4, r * 1.12], [dz * .75, lerp(r * 1.1, dy, .62)], [dz + .05, dy + .02], [dz + wc * .55, dy - wc * .045], [dz + wc * .62, dy - wc * .1], [l * 1.16, r * .42], [l * .86, r * .5], [l * .4, r * .7]], sh = new T.Shape(prof.map(([a, b]) => new T.Vector2(-a, b))), pg = new T.ExtrudeGeometry(sh, { depth: w, bevelEnabled: true, bevelSize: w * .2, bevelThickness: w * .35, bevelSegments: 3 }); pg.rotateY(PI / 2); pg.translate(-w / 2, 0, 0); add(white(pg), paintMat('#dfe4e7', {}), G);
    if (q.big) { const s = add(white(foil([[0, 0, 0, l * .17, .05], [.2 * r, .17 * r, l * .06, l * .07, .05]].map(a => [...a, .7]))), cowl, G); s.position.set(-k * r * .7, r * .78, l * .2); s.scale.x = k > 0 ? -1 : 1 }
  }));
  /* aerials and domes */
  const aer = (z, up, h) => { const y = up ? skinAt(o, f, z, 0)[1] : f(z)[2], s = up ? 1 : -1, e = add(white(foil([[0, y - .04 * s, z, h * 1.5, .1, PI / 2], [0, y + h * s, z + h * .7, h * .75, .1, PI / 2]])), plain('#e9edef', { roughness: .4, side: T.DoubleSide, ...(up ? clipping : {}) })); e.castShadow = false }; aer(o.L * (o.hump ? .3 : .24), 1, .34); aer(o.L * .52, 1, .3); aer(o.L * .3, 0, .32); aer(o.L * .62, 0, .28);
  if (o.dome) { const z = o.L * .66, e = add(white(new T.SphereGeometry(1, 28, 16, 0, 2 * PI, 0, PI / 2)), paintMat(P.body, { ...clipping })); e.scale.set(.62, .3, 1.35); e.position.set(0, f(z)[1] - .03, z) }
  /* lights */
  const lamps = [], lamp = (x, y, z, col, s, kind) => { const e = new T.Sprite(new T.SpriteMaterial({ map: glow(), color: col, blending: T.AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false })); e.position.set(x, y, z); e.scale.setScalar(s); e.userData = { kind, s }; g.add(e); lamps.push(e) }, tp = A.tip[Math.min(2, A.tip.length - 1)]; lamp(-tp[0] - .06, tp[1], tp[2] + .1, 0xff2a1f, 1.7, 'nav'); lamp(tp[0] + .06, tp[1], tp[2] + .1, 0x2dff7a, 1.7, 'nav'); lamp(0, (et + eb) / 2, o.L + .12, 0xffffff, 1.4, 'nav'); lamp(0, f(o.L * .5)[1] + .16, o.L * .5, 0xff3322, 1.5, 'beacon'); [-1, 1].forEach(k => lamp(k * tp[0], tp[1], tp[2] + tp[3] * .8, 0xffffff, 3.4, 'strobe'));
  return { g, o, f, A, wingSide, shine, skin, glass, fans, lamps, lit, hull, finMesh, windows: W, side, half: (z, y) => { const [w, t, b] = f(clamp(z, .01, o.L)), cy = (t + b) / 2, h = (t - b) / 2, k = clamp((y - cy) / h, -.995, .995); return w * Math.sqrt(1 - k * k) } };
};
/* the outline from the side, for the size chart and the small pictures: path data in metres, nose to the left, ground at the bottom */
const outline = o => {
  const f = body(o), A = plan(o), up = [], dn = []; for (let i = 0; i <= 70; i++) { const z = o.L * (i / 70) ** (i < 20 ? 1 : 1), p = Array.from({ length: 13 }, (_, j) => skinAt(o, f, Math.max(z, .01), j / 12 * PI)[1]); up.push([z, Math.max(...p)]); dn.push([z, Math.min(...p)]) }
  const P = a => 'M' + a.map(([x, y]) => x.toFixed(2) + ' ' + (-y).toFixed(2)).join('L') + 'Z', F = A.fin, a = F[0], b = F[F.length - 1];
  return { body: P([...up, ...dn.reverse()]), fin: P([[a[2], a[1] - o.h * .25], [b[2], b[1]], [b[2] + b[3], b[1]], [a[2] + a[3], a[1] - o.h * .25]]), eng: o.eng.map(e => ({ x: e.z, y: -(e.y + e.r), w: e.l, h: 2 * e.r, prop: e.prop || 0 })), wing: P(A.wing.concat(A.tip).filter((_, i) => i % 2 === 0).map(s => [s[2], s[1]]).concat(A.wing.concat(A.tip).filter((_, i) => i % 2 === 0).reverse().map(s => [s[2] + s[3], s[1]]))), win: o.win.map(w => w.slice()), top: b[1], stab: P([[A.stab[0][2], A.stab[0][1]], [A.stab[8][2], A.stab[8][1]], [A.stab[8][2] + A.stab[8][3], A.stab[8][1]], [A.stab[0][2] + A.stab[0][3], A.stab[0][1] - .15]]) };
};
return { build, body, plan, skinAt, outline, curve, lin, tex, paper, glow, clamp, lerp, smooth };
};
