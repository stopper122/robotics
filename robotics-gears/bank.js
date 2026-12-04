/* Robotics final: GEARS practice question bank (robot kit gears: 12T, 24T, 36T, 48T, 60T).
   Used by robotics-gears-practice.html with the shared exam engine (final-exam/core.js: FX.render, FX.nextLevel, FX.score).
   Each item: {id, part:'r', lv 1-4, topic, gen?, make(r) -> {q, ans, wrong[3], svg, csvg?, why}}.
   Pictures never show the answer; only the driver gear spins. Built 2026-12-04. */
(function (G) {
'use strict';
const fmt = (x, d = 2) => { const s = (+x).toFixed(d); return s.indexOf('.') >= 0 ? s.replace(/0+$/, '').replace(/\.$/, '') : s; };
const BLUE = '#2f74e0', RED = '#e0453a', GREEN = '#2e9d57';
const esc = s => String(s).replace(/&(?!#?\w+;)/g, '&amp;');
function tx(x, y, s, o = {}) {
  return `<text x="${(+x).toFixed(1)}" y="${(+y).toFixed(1)}" text-anchor="${o.a || 'middle'}" font-size="${o.size || 13}"${o.b ? ' font-weight="700"' : ''}${o.i ? ' font-style="italic"' : ''} fill="${o.fill || 'currentColor'}">${esc(s)}</text>`;
}
function svgBox(W, H, body, label, maxw) {
  return `<svg viewBox="0 0 ${Math.round(W)} ${Math.round(H)}" role="img" aria-label="${esc(label || 'diagram')}" style="max-width:${Math.round(maxw || Math.min(620, W * 1.15))}px">${body}</svg>`;
}
const line = (x1, y1, x2, y2, o = {}) => `<path d="M${x1} ${y1}L${x2} ${y2}" stroke="${o.c || 'currentColor'}" stroke-width="${o.w || 2}"${o.dash ? ` stroke-dasharray="${o.dash}"` : ''} fill="none"/>`;
const arrowHead = (x, y, ang, c = 'currentColor', sz = 8) => {
  x = +x; y = +y;
  const a1 = ang + 2.6, a2 = ang - 2.6;
  return `<path d="M${x} ${y}L${(x + sz * Math.cos(a1)).toFixed(1)} ${(y + sz * Math.sin(a1)).toFixed(1)}L${(x + sz * Math.cos(a2)).toFixed(1)} ${(y + sz * Math.sin(a2)).toFixed(1)}Z" fill="${c}"/>`;
};
function arrow(x1, y1, x2, y2, o = {}) {
  const ang = Math.atan2(y2 - y1, x2 - x1);
  return line(x1, y1, x2, y2, o) + arrowHead(x2, y2, ang, o.c, o.sz) + (o.both ? arrowHead(x1, y1, ang + Math.PI, o.c, o.sz) : '');
}
// dimension line with text in the middle (horizontal or vertical)
function dim(x1, y1, x2, y2, label, o = {}) {
  const mx = (x1 + x2) / 2, my = (y1 + y2) / 2, vert = Math.abs(x1 - x2) < 1;
  return arrow(x1, y1, x2, y2, { both: true, w: 1.3, sz: 7, c: o.c }) +
    (vert ? tx(mx + (o.left ? -8 : 8), my + 5, label, { a: o.left ? 'end' : 'start', size: 13, b: true, fill: o.c }) :
      `<rect x="${mx - label.length * 4 - 4}" y="${my - 10}" width="${label.length * 8 + 8}" height="18" fill="var(--paper)"/>` + tx(mx, my + 5, label, { size: 13, b: true, fill: o.c }));
}
// stack finished <svg> strings top to bottom at a common width
function stack(list, W = 560) {
  let y = 0, body = '';
  for (const p of list) {
    const m = p.svg.match(/viewBox="[-\d.]+ [-\d.]+ ([\d.]+) ([\d.]+)"/), w = +m[1], h = +m[2];
    const ww = Math.min(W, p.w || w), hh = h * ww / w, x = (W - ww) / 2;
    body += p.svg.replace('<svg ', `<svg x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${ww.toFixed(1)}" height="${hh.toFixed(1)}" `).replace(/ style="[^"]*"/, '');
    y += hh;
    if (p.label) { body += tx(W / 2, y + 16, p.label, { b: true, size: 15 }); y += 24; }
    y += 6;
  }
  return svgBox(W, y, body, 'diagram', 520);
}
// put several finished <svg> strings side by side in one picture
function panels(list, o = {}) {
  const gap = o.gap || 26, Ht = o.h || 190;
  let x = 0, body = '';
  const dims = list.map(p => { const m = p.svg.match(/viewBox="[-\d.]+ [-\d.]+ ([\d.]+) ([\d.]+)"/); return [+m[1], +m[2]]; });
  const scs = dims.map(([w, h]) => Math.min(Ht / h, (o.maxw || 330) / w));
  const one = Math.min(...scs);
  const sized = list.map((p, i) => { const sc = o.same ? one : scs[i]; return { ...p, w: dims[i][0] * sc, h: dims[i][1] * sc }; });
  const H = Math.max(...sized.map(p => p.h)) + (list.some(p => p.label) ? 26 : 0) + 6;
  sized.forEach((p, i) => {
    if (i && o.arrows) { body += arrow(x - gap + 4, H / 2 - 6, x - 6, H / 2 - 6, { w: 3, sz: 11 }); }
    body += p.svg.replace('<svg ', `<svg x="${x.toFixed(1)}" y="${(H - 26 - p.h + (list.some(q => q.label) ? 0 : 26)).toFixed(1)}" width="${p.w.toFixed(1)}" height="${p.h.toFixed(1)}" `).replace(/ style="[^"]*"/, '');
    if (p.label) body += tx(x + p.w / 2, H - 6, p.label, { b: true, size: 14 });
    x += p.w + gap;
  });
  return svgBox(x - gap, H, body, o.label || 'diagram', o.max);
}

/* ---------- gears ---------- */
const gR = (t, s) => (10 + t * 1.35) * s;
// spin: 'cw' | 'ccw' (CSS classes in final-exam.html); speed: seconds per turn
function gearS(cx, cy, t, s, o = {}) {
  const r = gR(t, s), circ = 2 * Math.PI * r, dash = circ / (2 * t), sw = Math.max(4, 7 * s);
  const inner = `<circle cx="${cx}" cy="${cy}" r="${r.toFixed(1)}" fill="none" stroke="currentColor" stroke-width="${sw.toFixed(1)}" stroke-dasharray="${dash.toFixed(2)} ${dash.toFixed(2)}"/>` +
    `<circle cx="${cx}" cy="${cy}" r="${(r - sw / 2).toFixed(1)}" fill="${o.fill || 'var(--gear)'}" stroke="currentColor" stroke-width="1.5"/>` +
    (o.spin ? `<circle cx="${cx}" cy="${(cy - r + sw + 4).toFixed(1)}" r="${Math.max(2.5, 4 * s).toFixed(1)}" fill="${BLUE}"/>` : '');
  const g = o.spin ? `<g class="fx${o.spin}" style="transform-origin:${cx}px ${cy}px;animation-duration:${o.speed || 3}s">${inner}</g>` : inner;
  const lab = o.label === undefined ? t + 'T' : o.label;
  const fs = Math.max(10, Math.min(15, (r - sw) * 0.75));
  return `<g${o.faded ? ' opacity=".45"' : ''}>${g}${lab ? tx(cx, cy + fs * 0.36, lab, { b: true, size: fs.toFixed(1) }) : `<circle cx="${cx}" cy="${cy}" r="${Math.max(3, 4 * s).toFixed(1)}" fill="currentColor"/>`}</g>`;
}
// curved arrow above a gear showing a turning direction ('cw','ccw') or a question mark ('?')
function turnMark(cx, cy, r, dir) {
  const R = r + 14;
  if (dir === '?') return `<circle cx="${cx}" cy="${cy - R - 2}" r="11" fill="var(--paper)" stroke="currentColor" stroke-width="2"/>` + tx(cx, cy - R + 3, '?', { b: true, size: 15 });
  const a0 = -2.4, a1 = -0.75; // radians, upper arc
  const p = a => [cx + R * Math.cos(a), cy + R * Math.sin(a)];
  const [x0, y0] = p(a0), [x1, y1] = p(a1);
  const end = dir === 'cw' ? [x1, y1, a1 + Math.PI / 2] : [x0, y0, a0 - Math.PI / 2];
  return `<path d="M${x0.toFixed(1)} ${y0.toFixed(1)}A${R} ${R} 0 0 1 ${x1.toFixed(1)} ${y1.toFixed(1)}" fill="none" stroke="${BLUE}" stroke-width="3"/>` + arrowHead(end[0].toFixed(1), end[1].toFixed(1), end[2], BLUE, 11);
}
// A row of meshed gears. gears: [{t, label, top, bottom, dir, spin, faded, fill}]
function gearRow(gears, o = {}) {
  const raw = gears.map(g => 10 + g.t * 1.35 + 3.5);
  let tot = raw[0] + raw[raw.length - 1] + 40;
  for (let i = 1; i < raw.length; i++) tot += raw[i - 1] + raw[i] - 3;
  const s = o.s || Math.min(o.maxScale || 1.15, (o.width || 560) / tot);
  const R = raw.map(x => x * s);
  const maxR = Math.max(...R);
  const topPad = gears.some(g => g.top) ? 30 : 6, markPad = gears.some(g => g.dir) ? 30 : 0;
  const cy = maxR + topPad + markPad + 10;
  let x = R[0] + 20, body = '';
  const xs = gears.map((g, i) => { if (i) x += R[i - 1] + R[i] - 3 * s; return x; });
  const tw = str => Math.max(0, ...String(str || '').split('\n').map(l => l.length * 8));
  // spread label x-positions apart when neighboring labels would collide
  const spread = key => { const lx = xs.slice(), w = gears.map(g => tw(g[key]) / 2);
    for (let pass = 0; pass < 3; pass++) for (let i = 1; i < gears.length; i++) {
      if (!gears[i][key] || !gears[i - 1][key]) continue;
      const ov = lx[i - 1] + w[i - 1] + 10 - (lx[i] - w[i]); if (ov > 0) { lx[i - 1] -= ov / 2; lx[i] += ov / 2; } }
    return { lx, w }; };
  const TP = spread('top'), BT = spread('bottom');
  gears.forEach((g, i) => {
    body += gearS(xs[i], cy, g.t, s, { label: g.label, spin: g.spin, speed: g.speed, faded: g.faded, fill: g.fill });
    if (g.dir) body += turnMark(xs[i], cy, R[i], g.dir);
    if (g.top) body += tx(TP.lx[i], cy - maxR - markPad - 12, g.top, { b: true, size: 14 });
    if (g.bottom) String(g.bottom).split('\n').forEach((ln, k) => { body += tx(BT.lx[i], cy + maxR + 20 + k * 17, ln, { size: 14, b: k === 0 }); });
  });
  const lines = Math.max(0, ...gears.map(g => g.bottom ? String(g.bottom).split('\n').length : 0));
  let H = cy + maxR + 12 + lines * 17 + (o.caption ? 22 : 0);
  // keep wide labels and the caption inside the picture
  let left = 0, right = x + R[R.length - 1] + 20;
  gears.forEach((g, i) => { for (const L of [TP, BT]) { if (!L.w[i]) continue; left = Math.min(left, L.lx[i] - L.w[i] - 4); right = Math.max(right, L.lx[i] + L.w[i] + 4); } });
  let W = right - left;
  const cw = o.caption ? o.caption.length * 7 + 20 : 0;
  if (cw > W) { left -= (cw - W) / 2; W = cw; }
  if (o.caption) body += tx(left + W / 2, H - 6, o.caption, { size: 13, i: true });
  return `<svg viewBox="${left.toFixed(1)} 0 ${W.toFixed(1)} ${H.toFixed(1)}" role="img" aria-label="${o.aria || 'gear diagram'}" style="max-width:${Math.round(o.max || Math.min(620, W * 1.15))}px">${body}</svg>`;
}

/* ---------- robotics-specific pictures ---------- */
const NAME = { cw: 'clockwise', ccw: 'counterclockwise' }, CAP = { cw: 'Clockwise', ccw: 'Counterclockwise' };
const OPP = d => d === 'cw' ? 'ccw' : 'cw';
const OUTS = ['wheel', 'arm', 'intake', 'lift', 'claw']; // simple names for the driven/output gear's job
// Compound train, one axle per entry. Entries with two gears are locked on one axle: [driven by the previous axle, drives the next axle].
// o.dirs: {index: 'cw'|'ccw'|'?'} curved arrows above axles. Only the first axle spins.
function compound2(axles, o = {}) {
  const s = o.s || 0.7, rad = t => gR(t, s) + 3.5 * s, spin = o.spin || 'cw';
  let x = rad(Math.max(...axles[0])) + 24; const xs = [x];
  for (let k = 1; k < axles.length; k++) { const prev = axles[k - 1]; x += rad(prev[prev.length - 1]) + rad(axles[k][0]) - 3 * s; xs.push(x); }
  const maxR = Math.max(...axles.flat().map(rad)), dirs = o.dirs || {}, top = Object.keys(dirs).length ? 34 : 0;
  const cy = maxR + 30 + top;
  let body = '', nb = 0;
  axles.forEach((ax, k) => {
    // the bigger gear of a locked pair is drawn behind (faded) so the smaller one stays readable in front
    if (ax.length > 1) { const bk = Math.max(...ax); body += gearS(xs[k], cy, bk, s, { faded: true, fill: 'var(--gear2)', label: '' }) + tx(xs[k], cy + rad(bk) + 16 + (nb++ % 2) * 15, bk + 'T behind', { size: 12 }); }
  });
  axles.forEach((ax, k) => {
    const t = ax.length > 1 ? Math.min(...ax) : ax[0];
    body += gearS(xs[k], cy, t, s, { spin: k === 0 ? spin : '', label: t + 'T', speed: 2 });
    if (dirs[k]) body += turnMark(xs[k], cy, rad(Math.max(...ax)), dirs[k]);
  });
  body += tx(6, 16, 'MOTOR (driver)', { a: 'start', b: true });
  const W = x + rad(Math.max(...axles[axles.length - 1])) + 24;
  body += tx(xs[xs.length - 1], 16, o.outLabel || (o.job ? o.job.toUpperCase() + ' (output)' : 'OUTPUT'), { b: true });
  const H = cy + maxR + 30 + (nb > 1 ? 15 : 0) + (o.caption ? 18 : 0);
  const cw = o.caption ? o.caption.length * 7 + 20 : 0, left = cw > W ? (W - cw) / 2 : 0, WW = Math.max(W, cw);
  if (o.caption) body += tx(W / 2, H - 6, o.caption, { size: 13, i: true });
  return `<svg viewBox="${left.toFixed(1)} 0 ${WW.toFixed(1)} ${H.toFixed(1)}" role="img" aria-label="compound gear train" style="max-width:${Math.round(Math.min(620, WW * 1.15))}px">${body}</svg>`;
}
// two meshed gears: driver spins (and shows its direction), driven may show '?'
function pairRow(a, b, o = {}) {
  return gearRow([{ t: a, top: o.aTop || 'motor gear (driver)', spin: o.spin || 'cw', speed: o.speed || 2, dir: o.dir || '' }, { t: b, top: o.bTop || (o.job || 'output') + ' gear (driven)', dir: o.q ? '?' : '' }], { caption: o.caption });
}
// small drive picture for answer choices: same scale every time so sizes can be compared
function pairMini(a, b) { // fixed 260-wide canvas so every choice picture is drawn at the same scale
  const s = 0.55, ra = gR(a, s) + 2, rb = gR(b, s) + 2, cy = 58;
  const ax = 130 - rb + 0.5, bx = ax + ra + rb - 1;
  let g = gearS(ax, cy, a, s, { label: a === '?' ? '?' : undefined }) + gearS(bx, cy, b, s, {});
  g += tx(ax, 132, 'motor', { b: true, size: 13 }) + tx(bx, 132, 'output', { b: true, size: 13 });
  return svgBox(260, 140, g, `motor gear ${a} teeth driving output gear ${b} teeth`, 260);
}
// robot arm: motor gear driving the arm gear on a tower, arm bar with a load
function armPic(a, b, o = {}) {
  const s = 0.75, ra = gR(a, s), rb = gR(b, s), cy = 150;
  const ax = 100 + ra, bx = ax + ra + rb + 2;
  let body = line(10, 262, bx + 210, 262, { w: 2 });
  body += `<rect x="${bx - 14}" y="${cy}" width="28" height="112" fill="var(--gear2)" stroke="currentColor" stroke-width="2"/>`;
  body += `<rect x="${ax - ra - 70}" y="${cy - 24}" width="58" height="48" rx="7" fill="var(--gear2)" stroke="currentColor" stroke-width="2"/>` + tx(ax - ra - 41, cy + 5, 'MOTOR', { b: true, size: 12 }) + line(ax - ra - 12, cy, ax, cy, { w: 5 });
  body += gearS(bx, cy, b, s, { label: o.bLabel === undefined ? b + 'T' : o.bLabel });
  const ex = bx + 170, ey = cy - 100;
  body += `<path d="M${bx} ${cy}L${ex} ${ey}" stroke="currentColor" stroke-width="12" stroke-linecap="round"/><path d="M${bx} ${cy}L${ex} ${ey}" stroke="var(--gear2)" stroke-width="7" stroke-linecap="round"/>`;
  body += `<rect x="${ex - 4}" y="${ey + 4}" width="44" height="34" rx="4" fill="var(--gear)" stroke="currentColor" stroke-width="2"/>` + tx(ex + 18, ey + 26, 'load', { size: 12, b: true });
  body += gearS(ax, cy, a, s, { label: o.aLabel === undefined ? a + 'T' : o.aLabel, spin: 'cw', speed: 1.5 });
  if (o.caption) body += tx((bx + 120) / 2 + 40, 284, o.caption, { size: 13, i: true });
  return svgBox(bx + 230, o.caption ? 294 : 272, body, 'robot arm gear drive', 480);
}
// two gears locked on one axle, seen from the side
function axlePic(lab1, lab2, note) {
  let b = `<rect x="40" y="96" width="320" height="10" rx="4" fill="var(--gear2)" stroke="currentColor" stroke-width="1.5"/>` + tx(380, 105, 'axle', { a: 'start', size: 13 });
  b += `<rect x="120" y="36" width="22" height="130" rx="4" fill="var(--gear)" stroke="currentColor" stroke-width="2"/><rect x="250" y="66" width="22" height="70" rx="4" fill="var(--gear)" stroke="currentColor" stroke-width="2"/>`;
  b += tx(131, 26, lab1, { b: true }) + tx(261, 56, lab2, { b: true }) + tx(200, 196, note, { size: 13, i: true });
  return svgBox(440, 208, b, 'two gears on one axle', 440);
}
// the class gear kit, side by side (not meshed)
function kitPic(list) {
  const s = 0.6; let x = 10, body = '';
  const H = gR(60, s) * 2 + 40;
  list.forEach(t => { const r = gR(t, s) + 4; x += r; body += gearS(x, H / 2 - 6, t, s, {}); x += r + 12; });
  return svgBox(x, H, body, 'gear kit', 560);
}
// a gear with a twisting arrow
function torquePic() {
  let b = gearS(110, 110, 36, 1, { spin: 'cw', speed: 3 });
  b += `<path d="M40 70A82 82 0 0 1 180 70" fill="none" stroke="${BLUE}" stroke-width="4"/>` + arrowHead(180, 70, 0.95, BLUE, 13);
  b += tx(110, 18, 'a twist on the axle', { b: true, size: 14 });
  return svgBox(220, 200, b, 'gear being twisted', 240);
}
// two robots pushing against each other
function pushPic(la, lb) {
  const bot = (x, lab) => `<rect x="${x}" y="40" width="120" height="70" rx="10" fill="var(--gear2)" stroke="currentColor" stroke-width="2"/>` +
    `<circle cx="${x + 28}" cy="114" r="16" fill="var(--paper)" stroke="currentColor" stroke-width="4"/><circle cx="${x + 92}" cy="114" r="16" fill="var(--paper)" stroke="currentColor" stroke-width="4"/>` + tx(x + 60, 70, lab.split('|')[0], { b: true, size: 14 }) + tx(x + 60, 90, lab.split('|')[1], { size: 12 });
  let b = line(0, 130, 360, 130) + bot(40, la) + bot(170, lb);
  b += arrow(70, 24, 150, 24, { c: BLUE, w: 3 }) + arrow(290, 24, 210, 24, { c: RED, w: 3 });
  return svgBox(360, 140, b, 'two robots pushing', 420);
}

/* ---------- gear math ---------- */
const KIT = [12, 24, 36, 48, 60];
const gcd = (a, b) => b ? gcd(b, a % b) : a;
const rat = (n, d) => { const g = gcd(n, d); return `${n / g}:${d / g}`; };
const PAIRS = []; for (const a of KIT) for (const b of KIT) if (a !== b) PAIRS.push([a, b]);
const INT_RED = [[12, 24], [12, 36], [12, 48], [12, 60], [24, 48]];
const FRAC_RED = [[24, 36], [36, 48], [36, 60], [48, 60], [24, 60]];
const KITLIST = 'the 12T, 24T, 36T, 48T, and 60T gears';
// choose n distinct wrong answers from candidates (strings), skipping anything equal to ans
function W(ans, cands, n = 3) {
  const out = [];
  for (const c of cands) { const s = String(c); if (s !== ans && out.indexOf(s) < 0 && !/NaN|Infinity|undefined|^-|:0\b|^0:/.test(s)) out.push(s); }
  return out.slice(0, n);
}
const TN = n => `${n} turn${n == 1 ? '' : 's'}`;
const items = [];
function S(id, lv, topic, q, ans, wrong, svg, why) {
  items.push({ id, part: 'r', lv, topic, make: () => ({ q, ans, wrong, svg: typeof svg === 'function' ? svg() : (svg || ''), why }) });
}
function Gn(id, lv, topic, fn) { items.push({ id, part: 'r', lv, topic, gen: true, make: fn }); }
const JOBS = [['arm', 'lifts the arm'], ['wheel', 'turns a drive wheel'], ['flywheel', 'spins the flywheel'], ['claw', 'opens and closes the claw'], ['intake', 'spins the intake roller']];

/* =====================================================================
   LEVEL 1: vocabulary and basic behavior
   ===================================================================== */
Gn('r101', 1, 'Find the driver gear', r => {
  let [a, b] = r.pick(PAIRS); const [job, does] = r.pick(JOBS);
  return { q: `On your robot, a motor turns a <b>${a}T</b> gear. That gear turns a <b>${b}T</b> gear that ${does}. Which gear is the <b>driver</b>?`,
    ans: `The ${a}T gear on the motor`, wrong: [`The ${b}T gear on the ${job}`, 'Whichever gear has more teeth', 'Both gears are drivers'],
    svg: gearRow([{ t: a, top: 'on the motor', spin: 'cw', speed: 2 }, { t: b, top: 'on the ' + job }]),
    why: 'The driver is the gear that gets turned first, by the motor. It does not matter how big it is.' };
});
Gn('r102', 1, 'Direction of two meshed gears', r => {
  const [a, b] = r.pick(PAIRS), d = r.pick(['cw', 'ccw']), job = r.pick(OUTS);
  return { q: `Two gears are meshed. The <b>${a}T</b> motor gear (the driver) turns <b>${NAME[d]}</b>. Which way does the <b>${b}T</b> ${job} gear (the driven gear) turn?`,
    ans: CAP[OPP(d)], wrong: [CAP[d], 'It depends on how many teeth it has', 'It does not turn'],
    svg: gearRow([{ t: a, top: 'motor gear (driver)', spin: d, dir: d, speed: 2 }, { t: b, top: job + ' gear (driven)', dir: '?' }]),
    why: `Meshed gears always turn in opposite directions. The driver turns ${NAME[d]}, so the driven gear turns ${NAME[OPP(d)]}.` };
});
Gn('r103', 1, 'Faster or slower', r => {
  const [a, b] = r.pick(PAIRS), big = b > a, job = r.pick(OUTS);
  return { q: `A <b>${a}T</b> motor gear (the driver) turns a <b>${b}T</b> ${job} gear (the driven gear). Compared with the motor gear, the ${job} gear turns…`,
    ans: big ? 'Slower' : 'Faster', wrong: [big ? 'Faster' : 'Slower', 'At exactly the same speed', 'It does not turn at all'],
    svg: pairRow(a, b, { job }),
    why: big ? `The driven gear is bigger (${b}T). Each turn of the ${a}T driver only moves the ${b}T part of the way around, so it turns slower.`
      : `The driven gear is smaller (${b}T). Each turn of the ${a}T driver spins the ${b}T more than one full turn, so it turns faster.` };
});
S('r104', 1, 'Gears on one axle', 'A <b>12T</b> gear and a <b>60T</b> gear are locked on the <b>same axle</b>. When the axle turns, the two gears…',
  'Turn the same direction at the same speed', ['Turn in opposite directions', 'Turn at different speeds because they are different sizes', 'Do not turn'],
  () => axlePic('60T', '12T', 'Both gears are locked on one axle.'),
  'Gears locked on one axle are like one part. They turn together: same direction, same rpm.');
S('r105', 1, 'Idler gear', 'Three gears are in a row. The middle gear only passes the motion from the motor gear (driver) to the wheel gear (driven). What is the middle gear called?',
  'An idler gear', ['A driver gear', 'A compound gear', 'A crown gear'],
  () => gearRow([{ t: 12, top: 'motor gear', spin: 'cw', speed: 1.5 }, { t: 36, top: 'middle gear' }, { t: 24, top: 'wheel gear' }]),
  'An idler sits between the driver and the driven gear. It changes the direction but not the overall gear ratio.');
S('r106', 1, 'Finding a ratio', 'To find a gear ratio, what do you count on each gear?',
  'The number of teeth', ['The number of holes', 'How many axles it touches', 'How many spokes it has'],
  () => kitPic([12, 36]),
  'Gear ratio = driven teeth ÷ driver teeth, so you count the teeth.');
S('r107', 1, 'What a reduction does', 'A gear <b>reduction</b> (a small motor gear turning a big wheel gear) gives the wheel…',
  'More torque and less speed', ['More speed and less torque', 'More speed and more torque', 'Less speed and less torque'],
  () => pairRow(12, 60, { job: 'wheel' }),
  'Speed and torque trade off. A small gear driving a big gear slows the output down and multiplies the torque.');
Gn('r108', 1, 'Equal gears', r => {
  const t = r.pick(KIT), job = r.pick(OUTS);
  return { q: `A <b>${t}T</b> motor gear (driver) turns a <b>${t}T</b> ${job} gear (driven). Compared with the motor gear, the ${job} gear turns…`,
    ans: 'At the same speed, in the opposite direction', wrong: ['At the same speed, in the same direction', 'Twice as fast', 'Half as fast'],
    svg: pairRow(t, t, { job }),
    why: 'Same number of teeth means a 1:1 ratio, so the speed is the same. Meshed gears always turn opposite ways.' };
});
Gn('r109', 1, 'Which gear turns more', r => {
  const [a, b] = r.pick(PAIRS), lo = Math.min(a, b), hi = Math.max(a, b);
  return { q: `A <b>${a}T</b> gear drives a <b>${b}T</b> gear. Which gear makes more turns?`,
    ans: `The ${lo}T gear`, wrong: [`The ${hi}T gear`, 'They make the same number of turns', 'Neither gear turns'],
    svg: pairRow(a, b),
    why: `Every tooth that passes on one gear passes on the other. The ${lo}T gear has fewer teeth, so it has to turn more times to keep up.` };
});
S('r110', 1, 'Torque definition', 'Torque is best described as…',
  'A twisting (turning) force', ['A straight-line push', 'How fast something spins', 'The number of teeth on a gear'],
  () => torquePic(),
  'Torque is a twisting force, like the twist a motor puts on an axle or you put on a wrench.');
S('r111', 1, 'Most torque from the kit', 'A <b>12T</b> gear is on the motor. Which gear from our kit, used as the arm gear (driven), gives the arm the <b>most torque</b>?',
  '60T', ['24T', '36T', '48T'],
  () => kitPic(KIT),
  'The bigger the driven gear compared with the driver, the bigger the reduction and the more torque. 60T is the biggest: 60 ÷ 12 = 5 times the torque.');
Gn('r112', 1, 'Find the driven gear', r => {
  const [a, b] = r.pick(PAIRS); const [job, does] = r.pick(JOBS);
  return { q: `A motor turns a <b>${a}T</b> gear, which turns a <b>${b}T</b> gear that ${does}. Which gear is the <b>driven</b> gear?`,
    ans: `The ${b}T gear on the ${job}`, wrong: [`The ${a}T gear on the motor`, 'Whichever gear has more teeth', 'Both gears are driven gears'],
    svg: gearRow([{ t: a, top: 'on the motor', spin: 'cw', speed: 2 }, { t: b, top: 'on the ' + job }]),
    why: 'The driven gear is the one that gets turned by the driver. Here the motor turns the driver, and the driver turns the gear on the ' + job + '.' };
});

/* =====================================================================
   LEVEL 2: one-step ratios and choices
   ===================================================================== */
Gn('r201', 2, 'Calculate a gear ratio', r => {
  const [a, b] = r.pick(PAIRS), ans = rat(b, a), job = r.pick(OUTS);
  return { q: `A <b>${a}T</b> motor gear (driver) meshes with a <b>${b}T</b> ${job} gear (driven). What is the gear ratio (driven : driver), in simplest form?`,
    ans, wrong: W(ans, [rat(a, b), `${Math.abs(b - a) / gcd(a, b)}:1`, rat(b * 2, a), rat(b, a * 2), `${(a + b) / gcd(a, b)}:1`]),
    svg: pairRow(a, b, { job }),
    why: `Ratio = driven teeth : driver teeth = ${b}:${a}. Divide both by ${gcd(a, b)} to get ${ans}. ${b > a ? 'Bigger driven gear = reduction (more torque, less speed).' : 'Smaller driven gear = speed-up (more speed, less torque).'}` };
});
Gn('r202', 2, 'Output speed, one pair', r => {
  const [a, b] = r.pick(PAIRS), R = r.pick([60, 120, 120, 180, 240]), out = R * a / b, job = r.pick(OUTS);
  const ans = `${fmt(out)} rpm`;
  return { q: `The motor spins a <b>${a}T</b> gear at <b>${R} rpm</b>. That motor gear (driver) drives a <b>${b}T</b> ${job} gear (driven). How fast does the ${job} gear turn?`,
    ans, wrong: W(ans, [`${fmt(R * b / a)} rpm`, `${R} rpm`, `${fmt(out / 2)} rpm`, `${fmt(out * 2)} rpm`, `${fmt(R + b - a)} rpm`]),
    svg: pairRow(a, b, { aTop: `motor gear, ${R} rpm`, bTop: `${job} gear, ? rpm` }),
    why: `Output rpm = input rpm × driver teeth ÷ driven teeth = ${R} × ${a} ÷ ${b} = ${fmt(out)} rpm.` };
});
Gn('r203', 2, 'Direction in a row of gears', r => {
  const n = r.int(3, 5), d = r.pick(['cw', 'ccw']), job = r.pick(OUTS), ts = []; for (let i = 0; i < n; i++) ts.push(r.pick(KIT));
  const same = (n - 1) % 2 === 0, out = same ? d : OPP(d);
  return { q: `<b>${n} gears</b> are meshed in a row. The motor gear (driver, on the left) turns <b>${NAME[d]}</b>. Which way does the ${job} gear (output, on the right) turn?`,
    ans: CAP[out], wrong: [CAP[OPP(out)], 'It depends on the gear sizes', 'It cannot turn'],
    svg: gearRow(ts.map((t, i) => ({ t, top: i === 0 ? 'motor gear' : i === n - 1 ? job + ' gear' : 'idler', spin: i === 0 ? d : '', dir: i === 0 ? d : i === n - 1 ? '?' : '', speed: 2 })), { width: 600 }),
    why: `Each mesh flips the direction. ${n} gears in a row have ${n - 1} meshes. ${same ? 'An even number of flips brings it back to' : 'An odd number of flips ends on'} ${NAME[out]}. Shortcut: gears 1, 3, 5 turn like the driver; gears 2, 4 turn the other way.` };
});
S('r204', 2, 'What an idler changes', 'You put an idler gear between the motor gear (driver) and the wheel gear (driven). This changes…',
  'Only the direction the wheel gear turns', ['The gear ratio', 'Both the gear ratio and the direction', 'Nothing at all'],
  () => gearRow([{ t: 12, top: 'motor gear', spin: 'cw', speed: 1.5 }, { t: 60, top: 'idler' }, { t: 36, top: 'wheel gear' }]),
  'The idler\'s teeth cancel out (it is driven, then it drives). The ratio is still driven ÷ driver; only the direction flips.');
S('r205', 2, 'Fix a weak robot arm', 'Your robot arm uses a <b>36T</b> motor gear driving a <b>36T</b> arm gear. The arm cannot lift the game piece. Which change will help most?',
  'Use a 12T motor gear driving a 60T arm gear', ['Use a 60T motor gear driving a 12T arm gear', 'Add an idler gear between the two gears', 'Use a 24T motor gear driving a 24T arm gear'],
  () => armPic(36, 36),
  '12T driving 60T is a 5:1 reduction, so the arm gets 5 times the motor\'s torque (it lifts slower but much stronger). The others give the same or less torque.');
Gn('r206', 2, 'Speed-up or reduction', r => {
  const [a, b] = r.pick(PAIRS), red = b > a, job = r.pick(OUTS);
  const A = 'More torque and less speed', B = 'More speed and less torque';
  return { q: `A <b>${a}T</b> motor gear (driver) turns a <b>${b}T</b> ${job} gear (driven). Compared with the motor, the ${job} gear has…`,
    ans: red ? A : B, wrong: [red ? B : A, 'More speed and more torque', 'The same speed and the same torque'],
    svg: pairRow(a, b, { job }),
    why: red ? `Small driving big (${a}T → ${b}T) is a reduction: the output turns slower with more torque.` : `Big driving small (${a}T → ${b}T) is a speed-up: the output turns faster with less torque.` };
});
Gn('r207', 2, 'Ratio from speeds', r => {
  const [a, b] = r.pick(PAIRS), R = r.pick([60, 120, 180, 240]), out = R * a / b, ans = rat(b, a);
  return { q: `A motor gear turns at <b>${R} rpm</b>. The wheel gear it drives turns at <b>${fmt(out)} rpm</b>. What is the gear ratio (driven : driver), in simplest form?`,
    ans, wrong: W(ans, [rat(a, b), rat(R - out > 0 ? R - out : out - R, out), rat(b * 2, a), rat(b, a * 2)]),
    svg: gearRow([{ t: a, label: '?', top: `motor gear, ${R} rpm`, spin: 'cw', speed: 2 }, { t: b, label: '?', top: `wheel gear, ${fmt(out)} rpm` }]),
    why: `The ratio is input speed : output speed = ${R}:${fmt(out)}, which simplifies to ${ans}. (It is the same as driven teeth : driver teeth.)` };
});
function pickFour(r) {
  for (;;) { const c = r.shuffle(PAIRS).slice(0, 4), v = c.map(([a, b]) => b / a); if (new Set(v.map(x => x.toFixed(4))).size === 4) return c; }
}
Gn('r208', 2, 'Pick the fastest drive', r => {
  const c = pickFour(r), best = c.reduce((m, p) => p[1] / p[0] < m[1] / m[0] ? p : m), str = ([a, b]) => `${a}T → ${b}T`;
  const csvg = {}; c.forEach(p => { csvg[str(p)] = pairMini(p[0], p[1]); });
  return { q: 'Same motor every time. Which gear pair makes the output turn the <b>fastest</b>? (motor gear → output gear)',
    ans: str(best), wrong: c.filter(p => p !== best).map(str), csvg, svg: pairMini(36, 36).replace(/36T/g, '?'),
    why: `Fastest = smallest driven gear compared with the driver. ${str(best)} has ratio ${rat(best[1], best[0])}, the most speed-up (or least reduction) of the four.` };
});
Gn('r209', 2, 'Pick the most torque', r => {
  const c = pickFour(r), best = c.reduce((m, p) => p[1] / p[0] > m[1] / m[0] ? p : m), str = ([a, b]) => `${a}T → ${b}T`;
  const csvg = {}; c.forEach(p => { csvg[str(p)] = pairMini(p[0], p[1]); });
  return { q: 'Same motor every time. Which gear pair gives the output the <b>most torque</b>? (motor gear → output gear)',
    ans: str(best), wrong: c.filter(p => p !== best).map(str), csvg, svg: pairMini(36, 36).replace(/36T/g, '?'),
    why: `Most torque = biggest driven gear compared with the driver. ${str(best)} has ratio ${rat(best[1], best[0])}, the biggest reduction of the four.` };
});
Gn('r210', 2, 'Meaning of a ratio', r => {
  const k = r.int(2, 5);
  return { q: `A gear ratio of <b>${k}:1</b> means…`,
    ans: `The motor gear (driver) turns ${k} times for each 1 turn of the wheel gear (driven)`, wrong: [`The wheel gear (driven) turns ${k} times for each 1 turn of the motor gear (driver)`, `There are ${k} gears and 1 axle`, `The wheel gear has ${k} teeth`],
    svg: pairRow(12, 12 * k, { job: 'wheel' }),
    why: `${k}:1 is driven : driver. The driven gear is ${k} times bigger, so the driver must turn ${k} times to turn it once.` };
});
Gn('r211', 2, 'Torque through one pair', r => {
  const [a, b] = r.pick(INT_RED), k = b / a, ans = `${k} times as much`;
  return { q: `A <b>${a}T</b> motor gear (driver) turns a <b>${b}T</b> arm gear (driven). Ignoring friction, how much torque does the arm get compared with the motor?`,
    ans, wrong: [`1/${k} as much`, 'The same torque', `${k * 2} times as much`],
    svg: pairRow(a, b, { job: 'arm' }),
    why: `The ratio is ${b} ÷ ${a} = ${k}:1. A ${k}:1 reduction multiplies torque by ${k} (and divides speed by ${k}).` };
});

/* =====================================================================
   LEVEL 3: multi-step
   ===================================================================== */
Gn('r301', 3, 'Compound gear ratio', r => {
  const [a1, b1] = r.pick(INT_RED), [a2, b2] = r.pick(INT_RED), k1 = b1 / a1, k2 = b2 / a2, k = k1 * k2, ans = `${k}:1`;
  return { q: `A <b>${a1}T</b> gear drives a <b>${b1}T</b> gear. A <b>${a2}T</b> gear is on the <i>same axle</i> as the ${b1}T gear, and it drives a <b>${b2}T</b> gear. What is the overall gear ratio?`,
    ans, wrong: W(ans, [`${k1 + k2}:1`, `${Math.max(k1, k2)}:1`, `1:${k}`, `${k * 2}:1`, `${k + 1}:1`]),
    svg: compound2([[a1], [b1, a2], [b2]], { caption: 'Middle axle: two gears locked together' }),
    why: `Multiply the stages: (${b1} ÷ ${a1}) × (${b2} ÷ ${a2}) = ${k1} × ${k2} = ${k}:1. Do not add them.` };
});
Gn('r302', 3, 'Idler in a train', r => {
  let a, i, b; do { a = r.pick(KIT); i = r.pick(KIT); b = r.pick(KIT); } while (b === a || i === a || i === b);
  const R = r.pick([60, 120, 180, 240]), out = R * a / b, ans = `${fmt(out)} rpm`, job = r.pick(OUTS);
  return { q: `A <b>${a}T</b> motor gear at <b>${R} rpm</b> turns a <b>${i}T</b> idler, which turns a <b>${b}T</b> ${job} gear (output). How fast does the ${job} gear turn?`,
    ans, wrong: W(ans, [`${fmt(R * a / i)} rpm`, `${fmt(R * i / b)} rpm`, `${fmt(R * b / a)} rpm`, `${R} rpm`, `${fmt(R * a * i / b / 12)} rpm`]),
    svg: gearRow([{ t: a, top: `motor gear, ${R} rpm`, spin: 'cw', speed: 2 }, { t: i, top: 'idler' }, { t: b, top: job + ' gear' }]),
    why: `The idler does not change the ratio. Output = ${R} × ${a} ÷ ${b} = ${fmt(out)} rpm (the ${i}T idler only changes direction).` };
});
Gn('r303', 3, 'Compound output speed', r => {
  let s1, s2, R, k; do { s1 = r.pick(INT_RED); s2 = r.pick(INT_RED); k = s1[1] / s1[0] * s2[1] / s2[0]; R = r.pick([60, 120]); } while (R % k);
  const out = R / k, ans = `${out} rpm`, k1 = s1[1] / s1[0], job = r.pick(OUTS);
  return { q: `The motor spins at <b>${R} rpm</b>. It turns a <b>${s1[0]}T → ${s1[1]}T</b> stage, then a <b>${s2[0]}T → ${s2[1]}T</b> stage (the ${s1[1]}T and ${s2[0]}T share an axle). How fast does the ${job} (the output) turn?`,
    ans, wrong: W(ans, [`${fmt(R / k1)} rpm`, `${fmt(R / (s2[1] / s2[0]))} rpm`, `${fmt(R / (k1 + s2[1] / s2[0]))} rpm`, `${fmt(R * k)} rpm`, `${R} rpm`, `${out * 2} rpm`, `${fmt(out / 2)} rpm`]),
    svg: compound2([[s1[0]], [s1[1], s2[0]], [s2[1]]], { job }),
    why: `Overall ratio = ${k1} × ${s2[1] / s2[0]} = ${k}:1. Output = ${R} ÷ ${k} = ${out} rpm.` };
});
Gn('r304', 3, 'Direction in a compound train', r => {
  const n = r.int(2, 3), d = r.pick(['cw', 'ccw']), st = []; for (let i = 0; i < n; i++) st.push(r.pick(PAIRS));
  const axles = [[st[0][0]]]; st.forEach(([a, b], i) => axles.push(i < n - 1 ? [b, st[i + 1][0]] : [b]));
  const out = n % 2 ? OPP(d) : d, dirs = { 0: d }, job = r.pick(OUTS); dirs[n] = '?';
  return { q: `This compound train has <b>${n} stages</b>. Gears on the same axle are locked together. The motor turns <b>${NAME[d]}</b>. Which way does the ${job} (the output) turn?`,
    ans: CAP[out], wrong: [CAP[OPP(out)], 'It depends on the gear sizes', 'It cannot turn'],
    svg: compound2(axles, { dirs, spin: d, job }),
    why: `Only meshes flip the direction; gears locked on one axle keep it. There ${n === 1 ? 'is 1 mesh' : `are ${n} meshes`}, so the output turns ${NAME[out]}.` };
});
Gn('r305', 3, 'Choose gears for a ratio', r => {
  const red = PAIRS.filter(([a, b]) => b > a), [a, b] = r.pick(red), v = b / a, target = rat(b, a);
  const others = r.shuffle(red.filter(([x, y]) => Math.abs(y / x - v) > 1e-9));
  const str = ([x, y]) => `${x}T motor gear → ${y}T wheel gear`, ans = str([a, b]);
  return { q: `Using ${KITLIST}, which pair makes a <b>${target}</b> reduction?`,
    ans, wrong: W(ans, [str([b, a]), ...others.map(str)]), svg: kitPic(KIT),
    why: `Ratio = driven ÷ driver = ${b} ÷ ${a}, which simplifies to ${target}. Watch the order: the bigger gear must be the wheel gear (driven) for a reduction.` };
});
Gn('r306', 3, 'Size the driven gear', r => {
  let a, b, R, out; do { a = r.pick([12, 24, 36]); b = r.pick(KIT); R = r.pick([60, 120]); out = R * a / b; } while (b === a || out % 1);
  const ans = `${b}T`;
  return { q: `The motor spins a <b>${a}T</b> gear at <b>${R} rpm</b>. You need the wheel to turn at <b>${out} rpm</b>. Which wheel gear (driven) do you need?`,
    ans, wrong: r.shuffle(KIT.filter(x => x !== b)).slice(0, 3).map(x => x + 'T'),
    svg: gearRow([{ t: a, top: `motor gear, ${R} rpm`, spin: 'cw', speed: 2 }, { t: 36, label: '?', top: `wheel gear, need ${out} rpm` }]),
    why: `You need ratio ${R} ÷ ${out} = ${fmt(R / out)}. Driven teeth = driver teeth × ratio = ${a} × ${fmt(R / out)} = ${b}T.` };
});
Gn('r307', 3, 'Simple train ratio', r => {
  let g; do { const n = r.int(3, 4); g = []; for (let i = 0; i < n; i++) g.push(r.pick(KIT)); } while (g[0] === g[g.length - 1] || g.some((t, i) => i && t === g[i - 1]));
  const n = g.length, first = g[0], last = g[n - 1], ans = rat(last, first);
  const sum = g.slice(1).reduce((x, y) => x + y, 0);
  return { q: `${n} gears are meshed in a row: <b>${g.map(t => t + 'T').join(' → ')}</b> (the ${first}T is the motor gear, the driver; the ${last}T is the wheel gear, the output). What is the overall gear ratio (wheel : motor gear), in simplest form?`,
    ans, wrong: W(ans, [rat(first, last), rat(g[1], g[0]), rat(last, g[n - 2]), rat(sum, first), rat(g.slice(1, -1).reduce((x, y) => x * y, last), first), rat(last * 2, first), rat(last, first * 2), rat(last * 3, first)]),
    svg: gearRow(g.map((t, i) => ({ t, top: i === 0 ? 'motor gear' : i === n - 1 ? 'wheel gear' : 'idler', spin: i === 0 ? 'cw' : '', speed: 2 })), { width: 600 }),
    why: `In a simple train the middle gears are idlers, so only the first and last gears matter: ${last}:${first} = ${ans}.` };
});
S('r308', 3, 'Why compound trains', 'Why do robot builders use a compound gear train instead of one huge gear to get a big reduction?',
  'It gets a big ratio while fitting in a small space', ['A compound train spins faster than the motor', 'It removes the need for a driver gear', 'It always makes the output turn the same direction'],
  () => compound2([[12], [60, 12], [60]], { caption: 'Two 5:1 stages = 25:1 in a small space' }),
  'A 25:1 reduction from one pair would need a 300T gear. Two 12T → 60T stages give the same 25:1 and fit on the robot.');
S('r309', 3, 'Compare two ratios', 'Robot A uses a <b>12T → 24T</b> pair. Robot B uses a <b>24T → 48T</b> pair. Same motors. How do their gear ratios compare?',
  'Both are 2:1', ['Robot B has more reduction because its gears are bigger', 'Robot A is 12:1 and Robot B is 24:1', 'Robot A has more reduction because its gears are smaller'],
  () => panels([{ svg: pairMini(12, 24), label: 'Robot A' }, { svg: pairMini(24, 48), label: 'Robot B' }], { h: 150, same: true }),
  '24 ÷ 12 = 2 and 48 ÷ 24 = 2. The ratio depends on how many times bigger the driven gear is, not on the size of the gears.');
Gn('r310', 3, 'Output turns from motor turns', r => {
  const [a, b] = r.pick(PAIRS), g = gcd(a, b); let m = r.int(1, 6); if (m * b / g < 2) m += 2;
  const N = m * b / g, out = m * a / g, ans = TN(out);
  return { q: `The motor gear (<b>${a}T</b>) makes <b>${N} turns</b>. It drives a <b>${b}T</b> gear. How many turns does the ${b}T gear make?`,
    ans, wrong: W(ans, [TN(fmt(N * b / a, 1)), TN(N), TN(out * 2), TN(fmt(out / 2, 1)), TN(out + 1)]),
    svg: pairRow(a, b, { aTop: `motor gear, ${N} turns`, bTop: '? turns' }),
    why: `Teeth that pass must match: ${N} turns × ${a} teeth = ${N * a} teeth. ${N * a} ÷ ${b} teeth = ${TN(out)}.` };
});
S('r311', 3, 'Doubling the reduction', 'You double the gear reduction on your drivetrain (same motors, same wheels). Ignoring friction, the robot will have about…',
  'Half the top speed and twice the pushing torque', ['Twice the top speed and half the torque', 'Twice the speed and twice the torque', 'The same speed and the same torque'],
  () => panels([{ svg: pairMini(12, 24), label: 'before: 2:1' }, { svg: pairMini(12, 48), label: 'after: 4:1' }], { h: 150, same: true }),
  'Speed and torque trade off. Twice the reduction = half the speed and twice the torque.');
S('r312', 3, 'Idler for torque?', 'Your teammate adds a big <b>60T idler</b> between a 12T motor gear and a 36T wheel gear "to get more torque." What actually happens?',
  'The torque stays the same; only the wheel\'s direction changes', ['The torque goes up 5 times', 'The torque goes up 60 times', 'The wheel stops turning'],
  () => gearRow([{ t: 12, top: 'motor gear', spin: 'cw', speed: 1.5 }, { t: 60, top: 'idler' }, { t: 36, top: 'wheel gear' }]),
  'An idler does not change the ratio. It is still 36 ÷ 12 = 3:1, the same torque as without the idler. The wheel just turns the other way.');

/* =====================================================================
   LEVEL 4: apply, analyze, design
   ===================================================================== */
Gn('r401', 4, 'Multi-stage speed + direction', r => {
  const n = r.pick([2, 3]); const st = []; for (let i = 0; i < n; i++) st.push(r.pick(INT_RED));
  const ks = st.map(([a, b]) => b / a), k = ks.reduce((x, y) => x * y, 1), base = r.pick([1, 2, 3, 4, 5, 6, 10]), R = base * k;
  const d = r.pick(['cw', 'ccw']), out = n % 2 ? OPP(d) : d, job = r.pick(OUTS);
  const axles = [[st[0][0]]]; st.forEach(([a, b], i) => axles.push(i < n - 1 ? [b, st[i + 1][0]] : [b]));
  const dirs = { 0: d }; dirs[n] = '?';
  const ans = `${base} rpm, ${NAME[out]}`;
  return { q: `A compound train has ${n} stages (${st.map(([a, b], i) => `stage ${i + 1}: ${a}T drives ${b}T`).join('; ')}). Each driven gear shares an axle with the next stage's driver. The motor turns <b>${R} rpm ${NAME[d]}</b>. What are the speed and direction of the ${job} (the output)?`,
    ans, wrong: W(ans, [`${base} rpm, ${NAME[OPP(out)]}`, `${fmt(R / ks[0])} rpm, ${NAME[out]}`, `${fmt(R / ks[0])} rpm, ${NAME[OPP(out)]}`, `${R * k} rpm, ${NAME[out]}`]),
    svg: compound2(axles, { dirs, spin: d, job }),
    why: `Ratio = ${ks.join(' × ')} = ${k}:1, so ${R} ÷ ${k} = ${base} rpm. ${n} meshes flip the direction ${n} times, so it turns ${NAME[out]}.` };
});
Gn('r402', 4, 'Find the missing gear', r => {
  const [a1, b1] = r.pick(INT_RED), k1 = b1 / a1, [a2, b2] = r.pick(INT_RED), k2 = b2 / a2, K = k1 * k2;
  return { q: `Stage 1 of a compound train is <b>${a1}T → ${b1}T</b>. The overall ratio must be <b>${K}:1</b>. The stage 2 driver is <b>${a2}T</b>. Which gear from the kit must be the stage 2 driven gear?`,
    ans: `${b2}T`, wrong: r.shuffle(KIT.filter(x => x !== b2 && x !== a2)).slice(0, 3).map(x => x + 'T'),
    svg: compound2([[a1], [b1, a2], [36]], { caption: 'Stage 2 driven gear: ?T' }).replace(/>36T</, '>?<'),
    why: `Stage 1 gives ${k1}:1. You still need ${K} ÷ ${k1} = ${k2}:1. ${a2}T × ${k2} = ${b2}T.` };
});
Gn('r403', 4, 'Smallest reduction that works', r => {
  const T = r.pick([2, 3, 4, 5]), kc = r.pick([3, 4, 5]), Wt = T * (kc - 1) + r.int(1, T);
  return { q: `Your arm needs at least <b>${Wt} N·cm</b> of torque to lift a game piece. The motor makes <b>${T} N·cm</b>. Ignoring friction, what is the <b>smallest</b> whole-number reduction that will still lift it?`,
    ans: `${kc}:1`, wrong: [`${kc - 1}:1`, `${kc + 1}:1`, `${kc + 2}:1`], svg: armPic(12, 36, { aLabel: '?', bLabel: '?' }),
    why: `Needed ÷ motor = ${Wt} ÷ ${T} = ${fmt(Wt / T)}. ${kc - 1}:1 only gives ${T * (kc - 1)} N·cm, too little. Round up to ${kc}:1 (${T * kc} N·cm).` };
});
S('r404', 4, 'Explain a pushing match', 'Robot A drives with <b>36T → 36T</b>. Robot B drives with <b>12T → 36T</b>. Same motors and wheels. Robot B wins the pushing match, but Robot A crosses the field faster. Why?',
  'Robot B has 3 times the wheel torque but one third the speed; Robot A has more speed but less torque',
  ['Robot B\'s motors spin faster because its gears are smaller', 'Robot A has an idler gear that slows it down when pushing', 'Bigger gears weigh more, so Robot B is heavier'],
  () => pushPic('Robot A|36T → 36T', 'Robot B|12T → 36T'),
  'Robot A is 1:1. Robot B is 36 ÷ 12 = 3:1: three times the torque (wins pushing) and one third the speed (slower across the field).');
Gn('r405', 4, 'Turns through two stages', r => {
  const [a1, b1] = r.pick(INT_RED), [a2, b2] = r.pick(INT_RED), k1 = b1 / a1, k2 = b2 / a2, out = r.pick([1, 2, 3, 4, 5, 10]), N = out * k1 * k2, ans = TN(out);
  return { q: `The motor gear (<b>${a1}T</b>) makes <b>${N} turns</b>. It drives a <b>${b1}T</b> gear. A <b>${a2}T</b> gear on the same axle as the ${b1}T drives a <b>${b2}T</b> gear. How many turns does the <b>wheel gear</b> (the ${b2}T at the end of the train, the output) make?`,
    ans, wrong: W(ans, [TN(fmt(N / k1)), TN(fmt(N / k2)), TN(fmt(N / (k1 + k2), 1)), TN(N * k1 * k2), TN(out * 2), TN(out + 1), TN(N)]),
    svg: compound2([[a1], [b1, a2], [b2]], { job: 'wheel' }),
    why: `Overall ratio = ${k1} × ${k2} = ${k1 * k2}:1. ${N} ÷ ${k1 * k2} = ${TN(out)}.` };
});
Gn('r406', 4, 'Speed-up for a flywheel', r => {
  const s1 = r.pick(INT_RED), s2 = r.pick(INT_RED), k1 = s1[1] / s1[0], k2 = s2[1] / s2[0], R = r.pick([60, 120]), out = R * k1 * k2, ans = `${out} rpm`;
  return { q: `A flywheel needs speed. The motor spins at <b>${R} rpm</b> and turns a <b>${s1[1]}T → ${s1[0]}T</b> stage, then a <b>${s2[1]}T → ${s2[0]}T</b> stage (the ${s1[0]}T and ${s2[1]}T share an axle). How fast does the flywheel turn?`,
    ans, wrong: W(ans, [`${R * k1} rpm`, `${R * (k1 + k2)} rpm`, `${fmt(R / (k1 * k2), 1)} rpm`, `${R * k2} rpm`, `${out * 2} rpm`]),
    svg: compound2([[s1[1]], [s1[0], s2[1]], [s2[0]]], { outLabel: 'FLYWHEEL' }),
    why: `Big driving small speeds up. Stage 1: ×${k1}. Stage 2: ×${k2}. ${R} × ${k1} × ${k2} = ${out} rpm (with only 1/${k1 * k2} of the torque).` };
});
S('r407', 4, 'Plan a gearing test', 'Your arm with <b>12T → 24T</b> is too weak to lift the piece. With two <b>12T → 60T</b> stages (25:1) it lifts but is far too slow. What is the best plan?',
  'Test ratios in between (like 3:1, 5:1, 9:1), change only the gears, and run several lifts of each', ['Pick 12T → 36T and skip testing', 'Change the gears, motor, and arm length all at once to save time', 'Lift once with each ratio and keep whichever looked best'],
  () => panels([{ svg: armPic(12, 24, {}), label: '2:1: too weak' }, { svg: compound2([[12], [60, 12], [60]]), label: '25:1: too slow' }], { h: 170 }),
  'A fair test changes one thing (the gears), tries ratios between the two that failed, and repeats trials so one lucky lift does not decide.');
Gn('r408', 4, 'Removing a stage', r => {
  const [a, b] = r.pick(INT_RED), k = b / a, m = r.pick([2, 3]);
  const ans = `${k} times faster, with 1/${k} of the torque`;
  return { q: `A compound train uses <b>${m} stages</b> of <b>${a}T → ${b}T</b>. You remove one stage, leaving ${m - 1}. Same motor. Compared with before, the output (the wheel) now turns…`,
    ans, wrong: [`${k * k} times faster, with 1/${k * k} of the torque`, `${k} times slower, with ${k} times the torque`, `${k ** m} times faster, with the same torque`],
    svg: compound2(m === 2 ? [[a], [b, a], [b]] : [[a], [b, a], [b, a], [b]]),
    why: `Each ${a}T → ${b}T stage is ${k}:1. Removing one takes away a ×${k} reduction: ${k} times the speed, 1/${k} of the torque.` };
});
Gn('r409', 4, 'Pick a train for a target speed', r => {
  const trains = []; for (const s1 of INT_RED) for (const s2 of INT_RED) trains.push([s1, s2]);
  const kOf = t => t[0][1] / t[0][0] * t[1][1] / t[1][0], R = 120;
  const ok = trains.filter(t => R % kOf(t) === 0), pick = r.pick(ok), k = kOf(pick), out = R / k;
  const str = t => `${t[0][0]}T → ${t[0][1]}T, then ${t[1][0]}T → ${t[1][1]}T`;
  const others = r.shuffle(trains.filter(t => kOf(t) !== k)), used = new Set([k]), wr = [];
  for (const t of others) if (!used.has(kOf(t)) && wr.length < 3) { used.add(kOf(t)); wr.push(str(t)); }
  return { q: `The motor spins at <b>${R} rpm</b>. Your arm should turn at <b>${out} rpm</b>. Which two-stage compound train does that?`,
    ans: str(pick), wrong: wr, svg: compound2([[12], [36, 12], [36]]).replace(/>(12|36)T</g, '>?<').replace(/>\d+T behind</g, '>? behind<'),
    why: `You need ${R} ÷ ${out} = ${k}:1. ${str(pick)} gives ${pick[0][1] / pick[0][0]} × ${pick[1][1] / pick[1][0]} = ${k}:1.` };
});
Gn('r410', 4, 'Ratio with a non-whole stage', r => {
  const [a1, b1] = r.pick(FRAC_RED), [a2, b2] = r.pick(INT_RED), ans = rat(b1 * b2, a1 * a2);
  return { q: `A <b>${a1}T</b> motor gear drives a <b>${b1}T</b> gear. A <b>${a2}T</b> gear on the same axle as the ${b1}T drives a <b>${b2}T</b> gear. What is the overall ratio, in simplest form?`,
    ans, wrong: W(ans, [rat(a1 * a2, b1 * b2), rat(b2, a2), rat(b1, a1), rat(b1 + b2, a1 + a2), rat(b1 * b2 * 2, a1 * a2)]),
    svg: compound2([[a1], [b1, a2], [b2]]),
    why: `Stage 1 is ${b1} ÷ ${a1} = ${rat(b1, a1).replace(':', '/')}. Stage 2 is ${b2} ÷ ${a2} = ${b2 / a2}. Multiply: ${rat(b1, a1).replace(':', '/')} × ${b2 / a2} = ${rat(b1 * b2, a1 * a2).replace(':', '/')}, so the ratio is ${ans}.` };
});
S('r411', 4, 'Biggest reduction from the kit', 'Using only gears from the kit, what is the <b>biggest</b> reduction you can build with <b>two</b> compound stages?',
  '25:1', ['10:1', '5:1', '120:1'],
  () => kitPic(KIT),
  'The biggest single stage is 12T → 60T = 5:1. Two of them: 5 × 5 = 25:1.');

/* ---------- WHY is set on every item above. ---------- */
G.RGEARS = { version: 1, items };
})(typeof window !== 'undefined' ? window : globalThis);
