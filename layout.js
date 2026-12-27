/* layout.js: every seat on the plane, where it is and how good it is.
   Works from an exact seat map (his flights) or builds a likely one from the plane and the airline's seat counts.
   Levels: 5 excellent, 4 good, 3 ok, 2 poor, 1 bad. */
window.Layout = (() => {
const LEVEL = { 5: ['Excellent', '★'], 4: ['Good', '✓'], 3: ['OK', '–'], 2: ['Poor', '!'], 1: ['Bad', '✕'] };
const span = t => (t || '').split(' ').filter(Boolean).flatMap(p => { const [a, b] = p.split('-').map(Number); return b ? Array.from({ length: b - a + 1 }, (_, i) => a + i) : [a] });
/* "18ACDF 16-17 11A" -> does it include this seat? */
const has = (t, s) => (t || '').split(' ').some(p => { const m = p.match(/^(\d+)(?:-(\d+))?([A-Z]*)$/); return m && s.row >= +m[1] && s.row <= +(m[2] || m[1]) && (!m[3] || m[3].includes(s.letter)) });
const WORD = { slim: 'Economy', prem: 'Premium', flat: 'Business', bed: 'Business', suite: 'First', recl: 'Business' };

/* ---- seats across, for each plane and class ---- */
const ACROSS = {
  y: { A388: 'ABC DEFG HJK', A38U: 'AC DEFG HK', B74: 'ABC DEFG HJK', B77: 'ABC DEFG HJK', A35: 'ABC DEF HJK', B78: 'ABC DEF HJK', IL96: 'ABC DEF HJK', A33: 'AC DEFG HK', A34: 'AC DEFG HK', A306: 'AC DEFG HK', B76: 'AB DEF HK', BCS: 'AC DEF', B71: 'AB DEF', MD: 'AB DEF', F70: 'AB DEF', F100: 'AB DEF', SU95: 'AC DEF', AJ27: 'AC DEF', A148: 'AC DEF', E1: 'AC DF', E2: 'AC DF', E7: 'AC DF', CRJ: 'AC DF', AT: 'AC DF', DH8: 'AC DF', F50: 'AC DF', AN24: 'AC DF', MA60: 'AC DF', E135: 'A BC', E145: 'A BC', SF34: 'A BC', SB20: 'A BC', E120: 'A BC', D328: 'A BC', JS41: 'A BC', B190: 'A C', D228: 'A C', L410: 'A BC', DHC6: 'A BC', C208: 'A BC', PC12: 'A C', BN2P: 'A C' },
  w: { B77: 'AC DEFG HK', A35: 'AC DEFG HK', B74: 'AC DEFG HK', B78: 'AC DEF HK', A33: 'AC DEF HK', A34: 'AC DEF HK', B76: 'AB DF HK', A38: 'AC DEFG HK' },
  j: { wide: 'A DG K', old: 'AC DG HK' }, f: { wide: 'A DG K' }
};
const pick = (o, code) => o[Object.keys(o).filter(k => code.startsWith(k)).sort((a, b) => b.length - a.length)[0]];
const isWide = c => /^(A3[345]|A388|A306|B7[4678]|IL96)/.test(c) && !/^B7[45]2$|^B753$/.test(c) || /^B74/.test(c);
/* a likely layout: counts are {f, j, w, y}. style: 'euro' keeps short-haul Business in ordinary seats, 'low' is a low-cost cabin */
const guess = (p, counts, o = {}) => {
  const g = p.geo, code = p.code, wide = isWide(code), decks = [], n = { f: 0, j: 0, w: 0, y: 0, ...counts }; if (!(n.f + n.j + n.w + n.y)) n.y = +(p.seats.match(/\d+(?=\D*$)/) || [150])[0];
  const yb = (pick(ACROSS.y, code) || 'ABC DEF').split(' '), front = g.win[0][0], back = g.win[0][1] + (g.tailEng ? .4 : 1.6), pitchY = o.pitch || (wide ? .79 : o.low ? .74 : .77), dbl = code === 'A388', list = [];
  const secs = []; if (n.f && !wide) { secs.push(['First', 'recl', n.f, yb.reduce((a, b) => a + b.length, 0) >= 5 ? ['AC', 'DF'] : ['A', 'DF'], .95, .53]) } else if (n.f) secs.push(['First', 'suite', n.f, ACROSS.f.wide.split(' '), 2.05, .62]);
  if (n.j) { if (wide || n.jbed) secs.push(['Business', n.jold ? 'bed' : 'flat', n.j, (n.jold ? ACROSS.j.old : ACROSS.j.wide).split(' '), n.jold ? 1.55 : 1.12, .58]); else if (o.euro) secs.push(['Business', 'slim', n.j, yb, pitchY + .01, .47, 1]); else secs.push(['Business', 'recl', n.j, yb.reduce((a, b) => a + b.length, 0) >= 5 ? ['AC', 'DF'] : ['A', 'DF'], .95, .53]) }
  if (n.w) secs.push(['Premium', wide ? 'prem' : 'slim', n.w, wide ? (pick(ACROSS.w, code) || 'AC DEF HK').split(' ') : yb, wide ? .97 : .86, wide ? .49 : .47]); if (n.y || !secs.length) secs.push(['Economy', 'slim', n.y, yb, pitchY, .46]); /* a plane sold as all Business has no Economy to show */
  let row = 1; const rowsOf = (k, b) => Math.ceil(k / b.reduce((a, x) => a + x.length, 0));
  /* upper deck of an A380 or 747 takes the front classes */
  const up = dbl ? ['First', 'Business', 'Premium'] : /^B74/.test(code) ? ['Business'] : [];
  secs.forEach(([sec, kind, k, blocks, pitch, w, euro]) => { let rows = rowsOf(k, blocks), where = 0; if (dbl && sec === 'Business') where = 1; if (dbl && sec === 'Economy' && k > 330) { const u = Math.min(12, rowsOf(k - 330, ['AC', 'DEFG', 'HK'])); const u0 = Math.max(70, row + rowsOf(330, blocks) + 1); decks.push({ name: 'Economy, upstairs', sec, kind, rows: [u0, u0 + u - 1], blocks: ['AC', 'DEFG', 'HK'], pitch, w, up: 1, last: k - 330 }); rows = rowsOf(330, blocks) }
    if (/^B74/.test(code) && sec === 'Business' && k > 26) { const u = Math.min(8, Math.floor(k * .32 / 4)); decks.push({ name: 'Business, upstairs', sec, kind, rows: [81, 80 + u], blocks: ['AC', 'HK'], pitch, w, up: 1 }); rows = rowsOf(k - u * 4, blocks) }
    decks.push({ name: where ? sec + ', upstairs' : sec, sec, kind, rows: [row, row + rows - 1], blocks, pitch, w, euro, up: where, want: k }); row += rows /* upstairs rows take numbers of their own, so no seat number is on both decks */ });
  /* fit the main deck between the doors */
  const main = decks.filter(d => !d.up), need = main.reduce((a, d) => a + (d.rows[1] - d.rows[0] + 1) * d.pitch, 0), room = back - front, gaps = wide ? 2.6 * Math.max(0, g.doors.filter(d => d[2] > 1.5).length - 2) : 0, squeeze = Math.min(1.06, Math.max(.86, (room - gaps) / need)); decks.forEach(d => { d.pitch = +(d.pitch * (d.up ? 1 : squeeze)).toFixed(3); d.rows = d.rows[0] + '-' + d.rows[1] });
  let gap, mon, exit, z, first, tight = 1; for (; ;) { gap = {}; mon = []; exit = []; z = 0; first = 1; g.doors.forEach(q => delete q.used); main.forEach(d => span(d.rows).forEach((r, i) => { if (!first) z += d.pitch; if (wide && i === 0 && !first) { gap[r] = (gap[r] || 0) + 1.2 * tight; z += 1.2 * tight } first = 0; const at = z + front; g.doors.forEach(q => { if (q[2] > 1.5 && !q.used && q[0] > front + 3 && at > q[0] - .2 && q[0] < back - 4) { q.used = 1; if (!wide) return; gap[r] = (gap[r] || 0) + 1.9 * tight; mon.push(['Toilets', 0, z - d.pitch + 1.35 * tight, 1.6 * tight, 1.0]); exit.push(z - d.pitch + 1.35 * tight); z += 1.9 * tight } }) })); /* too long for the cabin: first close up the spaces at the doors, as a full cabin does, then leave out the rows that would still sit behind it */ const last = main[main.length - 1], R = last ? span(last.rows) : []; if (!(z + front > back + .5) || R.length < 2) break; if (tight > .5) { tight -= .25; continue } last.rows = R[0] + '-' + R[R.length - 2]; last.want = Math.min(last.want || 1e9, (R.length - 1) * last.blocks.join('').length) }
  g.doors.forEach(q => delete q.used); const exits = []; if (!wide) { /* rows beside the over-wing exits */ let q = 0, f = 1; main.forEach(d => span(d.rows).forEach(r => { if (!f) q += d.pitch; f = 0; g.doors.forEach(x => { if (x[2] < 1.5 && x[1] < .7 && Math.abs(q + front - x[0]) < d.pitch / 2 && !exits.includes(r)) exits.push(r) }) })) }
  return { plane: p.name, code, decks, gap: wide ? gap : null, mon, exit, exits, nose: front, est: 1, low: o.low, euro: o.euro, counts: n, extra: n.x || 0 };
};

/* ---- one object per seat ---- */
const seats = (p, c) => {
  const L = [], wide = !!c.gap, g = p.geo; let z = 0, first = 1; const Z = {}, P = {};
  c.decks.forEach(d => span(d.rows).forEach((r, i) => { P[r] = d.pitch || .77; if (d.up) { const s = typeof d.up === 'number' && d.up > 1 ? d.up : 4.6; Z[r] = s + i * P[r]; return } if (!first) z += P[r]; first = 0; z += c.gap ? c.gap[r] || 0 : (c.exits || []).includes(r) ? .22 : 0; Z[r] = z })); c.end = z; c.Z = Z; c.P = P;
  const lastRow = Math.max(...c.decks.filter(d => !d.up).flatMap(d => span(d.rows)));
  c.decks.forEach((d, di) => { const R = span(d.rows); R.forEach((r, ri) => { let left = d.want && ri === R.length - 1 ? d.want - (R.length - 1) * d.blocks.join('').length : 99; d.blocks.forEach((b, bi) => [...b].forEach((ch, pi) => { const s = { id: r + ch, row: r, letter: ch, sec: d.sec, deck: d.name, di, bi, pi, n: b.length, nb: d.blocks.length, up: !!d.up, kind: d.kind || 'slim', z: Z[r] }; if (c.missing && has(c.missing, s)) return; if (c.est && left-- <= 0) return; s.win = (bi === 0 && pi === 0) || (bi === d.blocks.length - 1 && pi === b.length - 1); s.aisle = !(bi === 0 && pi === 0 && b.length > 1 || bi === d.blocks.length - 1 && pi === b.length - 1 && b.length > 1) && (pi === 0 && bi > 0 || pi === b.length - 1 && bi < d.blocks.length - 1); s.mid = !s.win && !s.aisle; s.side = bi === 0 ? -1 : bi === d.blocks.length - 1 ? 1 : 0; s.first = r === R[0]; s.last = r === R[R.length - 1]; s.tail = r === lastRow; s.pos = Z[r] + (c.nose || g.win[0][0]); L.push(s) })) }) });
  L.forEach(s => { const m = L.filter(q => q.row === s.row && q.bi === s.bi && q.di === s.di); s.left = m.length; s.solo = m.length === 1; s.pair = m.length === 2; if (s.solo) s.mid = false; if (s.pair && s.mid) { s.mid = false; s.aisle = true } });   /* short-haul Business in Europe: the seat beside each passenger is never sold (Lufthansa, Iberia and British Airways say so on their own pages; KLM says when possible). It is the middle seat of three, or the letters a section lists in `keep`, such as C and E on the SWISS A220. It is not a seat you can pick, and its neighbours have nobody beside them */   const free = L.filter(s => { const d = c.decks[s.di]; return d.euro && (d.keep ? d.keep.includes(s.letter) : s.n === 3 && s.pi === 1 && s.left === 3) }); free.forEach(f => { L.forEach(q => { if (q !== f && q.row === f.row && q.bi === f.bi && q.di === f.di) { q.beside = 1; q.pair = false } }); L.splice(L.indexOf(f), 1) }); c.free = free.map(s => s.id); c.ghosts = free;
  if (c.extra) { let k = c.extra; L.filter(s => s.sec === 'Economy' && !s.up).forEach(s => { if (k-- > 0) s.xl = 1 }) }
  L.forEach(s => rate(p, c, s)); L.forEach(s => { if (s.beside && !(s.why || []).some(t => /kept empty/.test(t))) (s.why = s.why || []).push('The seat beside you is kept empty.') }); return L;
};
/* ---- how good is it ---- */
const rate = (p, c, s) => {
  if (c.rules) { const r = c.rules.find(r => has(r[0], s)); if (r) { s.level = r[1]; s.why = [r[2]]; s.pick = !!r[3] } }
  const w = [], g = p.geo; let v = 3, eco = s.kind === 'slim'; const add = (n, t) => { v += n; t && w.push(t) };
  const ex = (c.exits || []).includes(s.row), before = (c.exits || []).includes(s.row + 1) && !ex;
  if (eco) {
    if (ex) { add(1.7, 'Exit row, so there is extra legroom. You must be able to open the door and move quickly.') } else if (before) add(-1.1, 'The exit row is behind, so this seat may not recline.');
    if (s.first && !ex && !s.euro) add(s.di ? .7 : 1, 'Front row of the cabin: nobody reclines into you, but the tray is in the armrest.');
    if (s.xl && !ex) add(1.2, 'One of the extra-legroom rows.');
    if (s.mid) add(-1, 'A middle seat, with someone on each side.'); else if (s.beside) add(1.2, 'The seat beside you is kept empty.'); else if (s.pair) add(1, 'Only one person beside you.'); else if (s.solo) add(1.3, 'Nobody beside you: a window and an aisle in one.');
    if (s.tail) add(-1.5, 'The last row: often no recline, with toilets or a galley close by.'); else if (!s.up && s.row >= maxRow(c) - 2) add(-.8, 'Close to the toilets at the back.');
    if (s.win && !s.pair && !s.solo) add(.5, 'A window, and a wall to lean on.'); if (s.aisle && !s.pair && !s.solo) add(.3, 'On the aisle, so you can get up when you like.');
    if (!ex && !s.first && s.di === (c.main || 0) && s.row - (span(c.decks[s.di].rows)[0]) < 5) add(.3, 'Near the front, so you are off sooner.');
  } else {
    if (s.solo) add(1.4, 'A seat on its own, with nobody to climb over.'); else if (s.pair && s.side) add(s.win ? .5 : .2, s.win ? 'A window seat, with one neighbour.' : 'Straight onto the aisle, with one neighbour.'); else add(.4, 'One of a pair in the middle: good for two people together.');
    if (s.first && !s.up) add(-.7, 'Next to the galley and the front door, so expect more noise and light.'); else if (s.last) add(-.8, 'The last row before the next cabin, so more people pass by.'); else add(.5, 'In the quiet part of the cabin.');
  }
  (c.mon || []).forEach(m => { const d = Math.abs(m[2] - s.z); if (!s.up && d < 1.5 && !s.first) add(-1.1, m[0] === 'Galley' ? 'Right by a galley, so more noise and light.' : 'Right by the toilets, so expect a queue.') });
  g.eng.forEach(e => { if (g.tailEng && s.pos > e.z - 1.5) { if (!w.some(t => /engine/.test(t))) add(-1.4, 'Beside the engines, so it is loud.') } else if (e.prop && e.x && Math.abs(s.pos - e.z) < 1.5) { if (!w.some(t => /propeller/.test(t))) add(-1, 'Level with the propellers, the loudest part of the cabin.') } });
  if (g.tailEng && s.pos < g.L * .3) add(.3, 'Far from the engines, so it is quiet.');
  if (!s.level) { s.level = Math.max(1, Math.min(5, Math.round(v))); s.why = w.length ? w : ['An ordinary seat, with nothing for or against it.'] }
  const W = window.Layout && g.wz; s.wing = s.win ? (s.pos > g.wz - .3 && s.pos < g.wz + g.wing.root * g.span * .95 ? 'over' : s.pos <= g.wz - .3 ? 'ahead' : 'behind') : '';
};
const maxRow = c => c._max || (c._max = Math.max(...c.decks.filter(d => !d.up).flatMap(d => span(d.rows))));
return { LEVEL, span, has, guess, seats, isWide, WORD };
})();
