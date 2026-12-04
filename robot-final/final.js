/* Robotics Programming Final, inside the Robot Field Sim.
   robot-field-sim.html?final=1         the graded final (one try per student, gives an RP- code)
   robot-field-sim.html?final=practice  practice: other numbers, unlimited checks, hints after each check
   Four levels, one task each. Students program the robot, then press Check: the sim runs their program on
   test fields it changes (walls move, lines move, the sign changes color), and scores the run 0-4.
   Final score = the best level shown (RFINAL.score in tasks.js), like the SolidWorks practical.
   Needs robot-final/tasks.js first. Uses the sim's own globals (LEVELS, testRun, WALLS, FLOOR ...). */
(function () {
  'use strict';
  const Q = new URLSearchParams(location.search);
  if (!Q.has('final') || !window.RFINAL) return;
  const PRACTICE = Q.get('final') === 'practice' || Q.has('practice');
  const R = window.RFINAL;
  const XLOCK = false;      // testing mode while false: anyone can start a new attempt. (No start code or PIN yet: Jason 2026-12-02.)
  const XCHECKS = 3;        // checks per level in the graded final (the best one counts). Practice: unlimited.
  const KEY = PRACTICE ? 'rfs-final-practice-v1' : 'rfs-final-v1', ATT = 'rfs-final-attempts';
  const PFX = PRACTICE ? 'pfin' : 'fin';
  const $ = id => document.getElementById(id);
  const ld = (k, d) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } };
  const sv = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  let X = ld(KEY, null);
  const save = () => sv(KEY, X);
  const other = R.other;
  const hl = () => RS('robotL') / 2;
  const norm = a => ((a % 360) + 540) % 360 - 180;     // heading as -180..180 (0 = the way the robot started)
  const want = d => d === 'left' ? -90 : 90;

  /* ---------------- fields for each level ---------------- */
  const FIELD = [2000, 2000];
  const SIGN = [-100, -400, 200, 200];   // the color sign on level 4
  const LINESETS = [[-450, -200, 50, 300, 550], [-550, -380, -100, 250], [-500, -350, -150, 50, 250, 450]];   // level 3 test patterns
  const L4RUNS = [['a', 600, 850], ['b', 850, 550], ['b', 650, 900], ['a', 900, 650]];   // sign color, left wall x, right wall x
  function lineFloor(ys) { return ys.map(y => ({ line: [[-350, y], [350, y]], width: 50, color: 'black' })); }
  function l2Walls(y) { return [{ x1: -500, y1: y, x2: 500, y2: y }]; }
  const L3WALL = 920;   // the wall at the end of the count versions (its face is 20 mm closer)
  function l3Walls(p) { return p.kind === 'count' ? [{ x1: -980, y1: L3WALL, x2: 980, y2: L3WALL }] : []; }
  function l4Walls(L, Rx) { return [{ x1: -L, y1: -700, x2: -L, y2: 250 }, { x1: Rx, y1: -700, x2: Rx, y2: 250 }]; }
  function l4Floor(color) { return [{ rect: SIGN.slice(), color }]; }
  const signColor = (p, which) => which === 'a' ? p.a : p.b;
  const dirFor = (p, color) => color === p.a ? p.aDir : other(p.aDir);

  // the level object the sim shows (start, walls, floor, guides) for level lv, version v
  function makeLevel(lv, v) {
    const p = R.V[lv][v], id = PFX + lv, base = { id, name: `Level ${lv}: ${R.LEVEL_NAMES[lv]}`, field: FIELD, sub: true, finalLv: lv, finalV: v };
    if (lv === 1) {
      const sx = p.first === 'right' ? -400 : 400, sy = -800, s = p.first === 'right' ? 1 : -1;
      const c1 = [sx, sy + p.A], c2 = [sx + s * p.B, sy + p.A], end = [c2[0], c2[1] + p.C];
      return { ...base, start: [sx, sy, 0], walls: [],
        floor: [{ rect: [end[0] - 100, end[1] - 100, 200, 200], color: 'green' }],
        guides: [{ pts: [[sx, sy], c1, c2, end] }, ...[[[sx, sy], c1, p.A], [c1, c2, p.B], [c2, end, p.C]].map(([a, b, n]) => { const m = [(a[0] + b[0]) / 2 + (a[0] === b[0] ? 12 : -40), (a[1] + b[1]) / 2 + (a[1] === b[1] ? 25 : 0)]; return { pts: [m, m], label: n + ' mm' }; })],
        route: { c1, c2, end }, task: 'Drive the route.' };
    }
    if (lv === 2) {
      const y = 400;
      return { ...base, start: [0, -700, 0], walls: l2Walls(y), floor: [], wallY: y,
        guides: p.kind === 'dist' ? [{ y: y - 20 - p.D, x1: -500, x2: 500, label: p.D + ' mm from the wall' }] : [], task: 'Stop with a sensor.' };
    }
    if (lv === 3) return { ...base, start: [0, -850, 0], walls: l3Walls(p), floor: lineFloor(LINESETS[0]), lines: LINESETS[0].slice(), guides: [], task: 'Count.' };
    return { ...base, start: [0, -800, 0], walls: l4Walls(700, 700), floor: l4Floor(p.a), sign: p.a, guides: [], task: 'Read the sign.' };
  }
  function stepsFor(lv, p) {
    const T = d => d === 'left' ? 'left' : 'right';
    if (lv === 1) return { goal: 'Drive the dashed route. Stop on the green square.',
      steps: [`Drive forward ${p.A} mm.`, `Turn ${T(p.first)} 90 degrees.`, `Drive forward ${p.B} mm.`, `Turn ${T(other(p.first))} 90 degrees.`, `Drive forward ${p.C} mm.`, 'The robot must end on the green square.'] };
    if (lv === 2) return p.kind === 'dist'
      ? { goal: `Drive toward the wall. Stop ${p.D} mm away from it. Then turn ${p.turn} 90 degrees.`,
        steps: ['The wall moves! The test puts it in 3 different places, so measure with the sensor, not a ruler.', `Drive forward until {DIST} (the Distance sensor) reads ${p.D} mm.`, 'Stop driving.', `Turn ${p.turn} 90 degrees.`] }
      : { goal: `Drive until {B1} (the Bumper) hits the wall. Then back up ${p.R} mm and stop.`,
        steps: ['The wall moves! The test puts it in 3 different places, so let the Bumper tell you when you get there.', 'Drive forward until {B1} is pressed.', 'Stop driving.', `Back up (drive reverse) ${p.R} mm.`] };
    if (lv === 3) return p.kind === 'nth'
      ? { goal: `Drive forward and stop on black line number ${p.N}.`,
        steps: ['The lines move! The test uses 3 different line patterns.', 'Count each black line {COLOR} (the Color sensor) drives over. Use a variable.', `Stop when {COLOR} is on line ${p.N}.`] }
      : { goal: 'Count the black lines on the way to the wall. Print how many there were.',
        steps: ['The test uses 3 different line patterns. Each one has a different number of lines.', 'Drive forward. Add 1 to a variable each time {COLOR} (the Color sensor) drives over a black line.',
          p.stop === 'bump' ? 'Stop when {B1} (the Bumper) hits the wall.' : `Stop ${p.D} mm from the wall (use {DIST}, the Distance sensor).`, 'Print the number of lines you counted.'] };
    return { goal: `Read the color sign. Turn the way it says. Then stop ${p.D} mm from the wall.`,
      steps: ['Drive forward until {COLOR} (the Color sensor) sees the sign (the colored square).', `${cap(p.a)} sign: turn ${p.aDir} 90 degrees. ${cap(p.b)} sign: turn ${other(p.aDir)} 90 degrees.`,
        `Drive toward the wall. Stop ${p.D} mm from it (use {DIST}, the Distance sensor).`, 'The test runs 4 times. It changes the sign color and moves the side walls.'] };
  }
  const cap = s => s[0].toUpperCase() + s.slice(1);
  const SETUP = (lv, p) => lv === 1 ? ['DT'] : lv === 2 ? (p.kind === 'dist' ? ['DT', 'DIST'] : ['DT', 'B1'])
    : lv === 3 ? (p.kind === 'nth' ? ['DT', 'COLOR'] : p.stop === 'bump' ? ['DT', 'COLOR', 'B1'] : ['DT', 'COLOR', 'DIST']) : ['DT', 'COLOR', 'DIST'];

  // put the 4 levels (for this student's versions) into the sim's level list
  function installLevels() {
    for (let lv = 1; lv <= 4; lv++) {
      const v = verOf(lv), L = makeLevel(lv, v), p = R.V[lv][v];
      const i = LEVELS.findIndex(l => l.id === L.id);
      if (i >= 0) LEVELS[i] = L; else LEVELS.push(L);
      TASK_STEPS[L.id] = stepsFor(lv, p);
      LEVEL_SETUP[L.id] = SETUP(lv, p);
    }
  }
  const verOf = lv => PRACTICE ? (X.pv && X.pv[lv]) || 7 : R.examVariant(X.name, X.start, lv);
  const cur = () => lvl().finalLv ? lvl() : null;
  // put the shown field back (after a test or a replay changed it)
  function restoreField() {
    const l = cur(); if (!l) return;
    WALLS = copyWalls(l.walls); FLOOR = copyFloor(l.floor); FLOOR_VER++; START = l.start.slice(); CUBES = [];
    if (!RUN) newWorld(); draw();
  }

  /* ---------------- checks ---------------- */
  const res = (score, said, hint) => ({ score, said, hint: score < 4 ? hint || '' : '' });
  const front = () => devOf('distance').find(d => (d.mount || 'front') === 'front' && plugged(d, 'distance'));
  const bumperFront = () => devOf('bumper').find(b => (b.mount || 'front') === 'front');
  function setField(walls, floor, start) { return () => { WALLS = copyWalls(walls); FLOOR = copyFloor(floor); FLOOR_VER++; START = start.slice(); CUBES = []; }; }
  function mark(st, ok, note) { if (st.rec) { st.rec.ok = ok; st.rec.note = note; } }
  // a fresh world for the test, with this field
  async function run(label, secs, field, each, extra = {}) {
    const setup = setField(...field);
    setup();   // so newWorld() inside testRun starts on this field
    return testRun({ label, secs, setup, each, settle: 0.6, ...extra });
  }

  async function check1(L, p) {
    const { c1, c2, end } = L.route; let d1 = 1e9, d2 = 1e9;
    const st = await run('The route', 45, [L.walls, L.floor, L.start], () => { d1 = Math.min(d1, Math.hypot(W.x - c1[0], W.y - c1[1])); d2 = Math.min(d2, Math.hypot(W.x - c2[0], W.y - c2[1])); });
    if (st.noProgram || st.moved < 20) return nothing(st);
    const dx = W.x - end[0], dy = W.y - end[1], off = Math.hypot(dx, dy), on = Math.abs(dx) <= 100 && Math.abs(dy) <= 100;
    mark(st, on && st.still, on ? 'on the green square' : `${off.toFixed(0)} mm from the green square`);
    if (on && st.still) return res(4, 'The robot drove the route and stopped on the green square.');
    if (on) return res(3, 'The robot reached the green square but did not stop there.', 'Use "drive forward for ___ mm" blocks, so the robot stops by itself.');
    if (off <= 175) return res(3, `The robot ended ${off.toFixed(0)} mm from the middle of the green square, close but not on it.`, 'Check each number and each turn direction against the dashed route.');
    if (d2 <= 80) return res(2, 'The first two parts of the route were right. The last part was not.', `After the second turn, drive forward ${p.C} mm.`);
    if (d1 <= 80) return res(1, 'The first part of the route was right. Then the robot went the wrong way or the wrong distance.', `Turn ${p.first} 90 degrees after the first part, then drive ${p.B} mm.`);
    return res(1, 'The robot moved, but not along the route.', `Start with "drive forward for ${p.A} mm".`);
  }

  async function check2(L, p) {
    const dist = p.kind === 'dist';
    if (dist && !front()) return res(0, 'There is no Distance sensor on the front of the robot.', 'Open Devices. Add a Distance sensor. Set Mounted on to Front.');
    if (!dist && !bumperFront()) return res(0, 'There is no Bumper on the front of the robot.', 'Open Devices. Add a Bumper. Set Mounted on to Front.');
    let ok = 0, stopRight = 0, moved = 0, lastSaid = '';
    const ys = [400, 150, 750];
    for (const y of ys) {
      let touched = false, push = 0;
      const st = await run(`Wall ${y === 400 ? 'where you see it' : y < 400 ? 'closer' : 'farther'}`, 25, [l2Walls(y), [], L.start],
        () => { if (y - 20 - W.y - hl() <= 6) touched = true; if (W.blocked && Math.abs(W.lastWL) + Math.abs(W.lastWR) > 0.01) push += DT; });
      if (st.noProgram) return nothing(st);
      moved = Math.max(moved, st.moved);
      const gap = y - 20 - W.y - hl(), h = norm(W.rot);
      let good, near;
      if (dist) {
        near = Math.abs(gap - p.D) <= 40 && st.still;
        good = near && Math.abs(h - want(p.turn)) <= 12;
        mark(st, good, `stopped ${Math.round(gap)} mm from the wall${near && !good ? ', but did not turn ' + p.turn : ''}`);
        if (!near) lastSaid = `With the wall ${y < 400 ? 'closer' : y > 400 ? 'farther' : 'where you see it'}, the robot stopped ${Math.round(gap)} mm from it instead of ${p.D} mm.`;
      } else {
        near = touched && push <= 0.6;
        good = near && Math.abs(gap - p.R) <= 40 && Math.abs(h) <= 12 && st.still;
        mark(st, good, !touched ? 'never touched the wall' : push > 0.6 ? `kept pushing the wall for ${push.toFixed(1)} s` : `hit the wall, then ended ${Math.round(gap)} mm from it`);
        if (!touched) lastSaid = `With the wall ${y < 400 ? 'closer' : y > 400 ? 'farther' : 'where you see it'}, the robot never touched it.`;
        else if (push > 0.6) lastSaid = `With the wall ${y < 400 ? 'closer' : y > 400 ? 'farther' : 'where you see it'}, the robot kept pushing the wall for ${push.toFixed(1)} seconds instead of stopping when the Bumper was pressed.`;
        else if (!good) lastSaid = `After the Bumper hit, the robot ended ${Math.round(gap)} mm from the wall instead of ${p.R} mm.`;
      }
      if (good) ok++; if (near) stopRight++;
    }
    restoreField();
    if (moved < 20) return res(0, 'The robot did not move.', 'Check Devices. Then check that your blocks are under "when started".');
    const said = `The test moved the wall 3 times. The robot did the whole task ${ok} of 3 times.`;
    if (ok === 3) return res(4, said);
    if (ok === 2) return res(3, said + ' ' + lastSaid, dist ? 'Use "wait until" with the distance, so the robot stops wherever the wall is.' : 'Wait until the Bumper is pressed, then back up.');
    if (stopRight === 3) return res(3, said + (dist ? ` It stopped at the right distance every time, but did not turn ${p.turn} 90 degrees.` : ` It hit the wall every time, but did not back up ${p.R} mm.`), dist ? `After you stop, turn ${p.turn} 90 degrees.` : `After the Bumper is pressed, drive reverse ${p.R} mm.`);
    if (ok || stopRight) return res(2, said + ' ' + lastSaid, dist ? 'A fixed "drive forward for ___ mm" only works for one wall. Drive, then "wait until" the Distance sensor reads less than your number.' : 'Drive forward, then "wait until" the Bumper is pressed.');
    return res(1, said + ' ' + lastSaid, dist ? 'Drive forward. Wait until the Distance sensor reads less than ' + p.D + ' mm. Stop.' : 'Drive forward. Wait until the Bumper is pressed. Stop.');
  }

  async function check3(L, p) {
    if (!downColor()) return res(0, 'There is no Color sensor pointing down.', 'Open Devices. Add a Color sensor. Set it to point Down.');
    if (p.kind === 'count' && p.stop === 'bump' && !bumperFront()) return res(0, 'There is no Bumper on the front of the robot.', 'Open Devices. Add a Bumper on the front.');
    if (p.kind === 'count' && p.stop === 'dist' && !front()) return res(0, 'There is no Distance sensor on the front of the robot.', 'Open Devices. Add a Distance sensor on the front.');
    let ok = 0, near = 0, printRight = 0, stopRight = 0, moved = 0, notes = [];
    for (let k = 0; k < LINESETS.length; k++) {
      const ys = LINESETS[k];
      let touched = false;
      const st = await run(`Line pattern ${k + 1} (${ys.length} lines)`, 40, [l3Walls(p), lineFloor(ys), L.start],
        () => { if (p.kind === 'count' && L3WALL - 20 - W.y - hl() <= 6) touched = true; });
      if (st.noProgram) return nothing(st);
      moved = Math.max(moved, st.moved);
      if (p.kind === 'nth') {
        const s = mountWorld(downColor()), target = ys[p.N - 1], idx = ys.findIndex(y => Math.abs(s.y - y) <= 40);
        const good = idx === p.N - 1 && st.still, close = Math.abs(s.y - target) <= 110 && st.still;
        mark(st, good, idx >= 0 ? `stopped on line ${idx + 1}` : st.still ? 'stopped between lines' : 'never stopped');
        if (good) ok++; if (close) near++;
        if (!good) notes.push(idx >= 0 ? `On pattern ${k + 1} it stopped on line ${idx + 1}.` : st.still ? `On pattern ${k + 1} it stopped between lines.` : `On pattern ${k + 1} it never stopped.`);
      } else {
        const gap = L3WALL - 20 - W.y - hl();
        const stopOk = st.still && (p.stop === 'bump' ? touched && gap <= 40 : Math.abs(gap - p.D) <= 40);
        const nums = st.prints.map(t => parseFloat(t)).filter(n => isFinite(n));
        const last = nums.length ? nums[nums.length - 1] : null, pr = last === ys.length;
        mark(st, pr && stopOk, `${last === null ? 'printed no number' : 'printed ' + last}, ${ys.length} lines${stopOk ? '' : ', did not stop right'}`);
        if (pr && stopOk) ok++; if (pr) printRight++; if (stopOk) stopRight++;
        if (!pr) notes.push(`Pattern ${k + 1} has ${ys.length} lines. The robot ${last === null ? 'printed no number' : 'printed ' + last}.`);
        else if (!stopOk) notes.push(`On pattern ${k + 1} the robot did not stop ${p.stop === 'bump' ? 'at the wall' : p.D + ' mm from the wall'}.`);
      }
    }
    restoreField();
    if (moved < 20) return res(0, 'The robot did not move.', 'Check Devices. Then check that your blocks are under "when started".');
    const said = `The test used 3 line patterns. The robot did the whole task ${ok} of 3 times.` + (notes.length ? ' ' + notes[0] : '');
    if (ok === 3) return res(4, said);
    if (p.kind === 'nth') {
      if (ok === 2 || near === 3) return res(3, said, `Stop as soon as the count reaches ${p.N}.`);
      if (ok === 1) return res(2, said, 'A fixed distance only works for one pattern. Count the lines with a variable instead.');
      return res(1, said, 'Each time the sensor sees black, add 1. Then wait until it sees white again before you count the next line.');
    }
    if (ok === 2 || printRight === 3) return res(3, said, p.stop === 'bump' ? 'Stop when the Bumper is pressed.' : `Stop when the Distance sensor reads ${p.D} mm.`);
    if (printRight || stopRight === 3) return res(2, said, 'Add 1 each time the sensor sees black. Wait until it sees white again before counting the next line. Print the variable at the end.');
    return res(1, said, 'Make a variable. Set it to 0. Add 1 for each black line. Print it at the end.');
  }

  async function check4(L, p) {
    if (!downColor()) return res(0, 'There is no Color sensor pointing down.', 'Open Devices. Add a Color sensor. Set it to point Down.');
    if (!front()) return res(0, 'There is no Distance sensor on the front of the robot.', 'Open Devices. Add a Distance sensor on the front.');
    let ok = 0, dirOk = 0, moved = 0, notes = [];
    const seen = { a: 0, b: 0 };
    for (const [which, lx, rx] of L4RUNS) {
      const color = signColor(p, which), dir = dirFor(p, color);
      const st = await run(`${cap(color)} sign`, 40, [l4Walls(lx, rx), l4Floor(color), L.start]);
      if (st.noProgram) return nothing(st);
      moved = Math.max(moved, st.moved);
      const h = norm(W.rot), dOk = Math.abs(h - want(dir)) <= 15, gap = frontAhead(), gOk = dOk && Math.abs(gap - p.D) <= 40 && st.still;
      const turned = Math.abs(h - 90) <= 15 ? 'right' : Math.abs(h + 90) <= 15 ? 'left' : null;
      mark(st, gOk, `${turned ? 'turned ' + turned : 'did not turn 90 degrees'}${dOk ? `, stopped ${Math.round(gap)} mm from the wall` : ''}`);
      if (gOk) { ok++; seen[which]++; } if (dOk) dirOk++;
      if (!gOk) notes.push(!dOk ? `With the ${color} sign the robot ${turned ? 'turned ' + turned : 'did not turn 90 degrees'}. It should turn ${dir}.` : `With the ${color} sign the robot turned the right way but stopped ${Math.round(gap)} mm from the wall instead of ${p.D} mm.`);
    }
    restoreField();
    if (moved < 20) return res(0, 'The robot did not move.', 'Check Devices. Then check that your blocks are under "when started".');
    const said = `The test ran 4 times with different signs and walls. The robot did the whole task ${ok} of 4 times.` + (notes.length ? ' ' + notes[0] : '');
    if (ok === 4) return res(4, said);
    if (ok === 3 || dirOk === 4) return res(3, said, dirOk === 4 ? `Drive, then wait until the Distance sensor reads ${p.D} mm, then stop.` : 'Watch the test that failed and compare it with the others.');
    if (dirOk >= 2) return res(2, said, `Use an if / else: if the Color sensor detects ${p.a}, turn ${p.aDir}. Else turn ${other(p.aDir)}.`);
    return res(1, said, 'Drive forward until the Color sensor sees the sign. Stop. Then check which color it is.');
  }
  const CHECK = { 1: check1, 2: check2, 3: check3, 4: check4 };

  let busy = false, lastRes = null;
  async function doCheck() {
    const L = cur(); if (!L || busy || CHECKING) return;
    const lv = L.finalLv, rec = X.lv[lv] = X.lv[lv] || { checks: [] };
    if (!PRACTICE && rec.checks.length >= XCHECKS) return;
    if (EDIT.on) setEdit(false);
    undoReplay(); stopProgram(false); clearLog();
    busy = true; CHECKING = true; CHECK_RUNS = []; REAL_FORCE = false; lastRes = { lv, checking: true }; render();
    let r;
    try { r = await CHECK[lv](L, R.V[lv][L.finalV]); }
    catch (e) { console.error(e); r = res(0, 'The check could not finish: ' + e.message, 'Run your program first and look for errors.'); }
    finally { CHECKING = false; REAL_FORCE = null; busy = false; }
    restoreField();
    r.score = Math.max(0, Math.min(4, Math.round(r.score)));
    rec.checks.push(r.score);
    if (!PRACTICE) X.items.push({ lv, x: r.score });
    save();
    lastRes = { lv, ...r, runs: CHECK_RUNS.filter(x => !x.hidden) };
    render(); draw();
  }

  /* ---------------- the final's panel and screens ---------------- */
  const css = document.createElement('style');
  css.textContent = `
  .fin { background: #fff8e6; border: 2px solid #f0c15a; border-radius: 8px; padding: 8px 10px; display: flex; flex-direction: column; gap: 6px; font-size: 14px; }
  .fin .fhead { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; } .fin .fhead b { font-family: var(--display); font-size: 19px; }
  .fin .fhead .who { color: var(--muted); font-size: 12.5px; }
  .fin .tabs { display: flex; gap: 6px; flex-wrap: wrap; }
  .fin .tabs button { font: 600 13px var(--body); border: 1px solid var(--line); background: #fff; border-radius: 6px; padding: 6px 9px; cursor: pointer; }
  .fin .tabs button[aria-pressed="true"] { background: #1c2230; color: #fff; border-color: #1c2230; }
  .fin .tabs .badge { display: inline-block; min-width: 18px; margin-left: 4px; padding: 0 4px; border-radius: 9px; background: #e6e9ef; color: #1c2230; font-size: 11.5px; text-align: center; }
  .fin .tabs .b4 { background: #c8ecd4; } .fin .tabs .b3 { background: #eef3c4; } .fin .tabs .b0, .fin .tabs .b1, .fin .tabs .b2 { background: #fbdcc8; }
  .fin .row { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; }
  .fin .left { color: var(--muted); font-size: 12.5px; }
  .fin .runs { margin: 2px 0 0; padding-left: 18px; font-size: 12.5px; } .fin .runs li { margin: 2px 0; }
  .fin .runs button { font: 600 11.5px var(--body); padding: 2px 7px; margin-left: 4px; border-radius: 5px; border: 1px solid var(--line); background: #fff; cursor: pointer; }
  .finov .dlg { max-width: 600px; } .finov .body p { margin: 0; line-height: 1.5; } .finov .err { color: var(--stop); font-weight: 600; min-height: 1em; }
  .finov label { display: flex; flex-direction: column; gap: 4px; font-weight: 600; } .finov input, .finov select { font: 15px var(--body); padding: 8px; border: 1px solid var(--line); border-radius: 6px; }
  .finov .two { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
  .finov .code { font: 600 20px var(--mono); letter-spacing: .04em; background: #f1f3f7; border: 2px dashed #8a94a6; border-radius: 8px; padding: 12px; word-break: break-all; user-select: all; }
  .finov table { border-collapse: collapse; width: 100%; font-size: 14px; } .finov td, .finov th { border-bottom: 1px solid var(--line); padding: 6px; text-align: left; }
  .finov .big { font: 700 40px var(--display); }
  body.final-mode label.lvl, body.final-mode #btnTeacher, body.final-mode #btnSign, body.final-mode #btnOpen, body.final-mode #btnNote, body.final-mode #btnWalls { display: none !important; }`;
  document.head.appendChild(css);
  document.body.classList.add('final-mode');
  document.querySelector('.bar h1').innerHTML = PRACTICE ? 'Programming <b>Final</b> Practice' : 'Programming <b>Final</b>';
  document.title = PRACTICE ? 'Programming Final Practice' : 'Programming Final';
  const box = document.createElement('div'); box.className = 'fin'; box.id = 'finBox'; box.hidden = true;
  $('task').parentNode.insertBefore(box, $('task'));
  const ov = document.createElement('div'); ov.className = 'modal finov'; ov.hidden = true;
  ov.innerHTML = '<div class="dlg" role="dialog" aria-modal="true"><div class="body" id="finOvBody"></div></div>';
  document.body.appendChild(ov);
  const overlay = html => { $('finOvBody').innerHTML = html; ov.hidden = !html; };

  const best = lv => { const c = X.lv && X.lv[lv] && X.lv[lv].checks; return c && c.length ? Math.max(...c) : null; };
  const esc2 = s => esc(fillNames(s));
  function render() {
    const L = cur(); box.hidden = !L || !X; if (!L || !X) { box.innerHTML = ''; return; }
    const lv = L.finalLv, rec = X.lv[lv] || { checks: [] }, left = XCHECKS - rec.checks.length;
    let h = `<div class="fhead"><b>${PRACTICE ? 'Final practice' : 'Programming final'}</b>${PRACTICE ? `<span class="who">Version ${L.finalV - 6} of 3 for this level</span>` : `<span class="who">${esc(X.name)} · Period ${X.period}</span>`}</div>`;
    h += `<div class="tabs" role="group" aria-label="Final levels">${[1, 2, 3, 4].map(k => { const b = best(k); return `<button type="button" data-lv="${k}" aria-pressed="${k === lv}">Level ${k}${b === null ? '' : `<span class="badge b${b}">${b}</span>`}</button>`; }).join('')}</div>`;
    h += `<div class="left">${PRACTICE ? 'Practice: check as many times as you want. You get a tip after each check.' : `Level ${lv}: ${left > 0 ? `${left} of ${XCHECKS} checks left. Your best check counts.` : 'no checks left. Your best check counts.'} Run your program as many times as you want first.`}</div>`;
    h += `<div class="row"><button class="btn go" type="button" id="finCheck" ${busy || (!PRACTICE && left <= 0) ? 'disabled' : ''}>${busy ? 'Checking…' : PRACTICE ? '✔ Check my program' : `✔ Check my program (uses 1 of ${left > 0 ? left : 0})`}</button>${lv > 1 ? '<button class="btn" type="button" id="finShuffle" title="Move the walls, lines or sign so you can test your program">🔀 Change the field</button>' : ''}${PRACTICE ? '<button class="btn" type="button" id="finNewVer">New practice version</button>' : ''}</div>`;
    const r = lastRes && lastRes.lv === lv ? lastRes : null;
    if (r && r.checking) h += '<div class="score checking">Running your program on the test fields…</div>';
    else if (r) {
      h += `<div class="score s${r.score}"><b>Check score: ${r.score} out of 4</b><span>${esc(r.said)}</span>`;
      if (PRACTICE && r.hint) h += `<span class="hint2">💡 Try this: ${esc(r.hint)}</span>`;
      if (r.runs && r.runs.length) h += `<ol class="runs">${r.runs.map((x, i) => `<li>${x.ok === true ? '✓' : x.ok === false ? '✗' : '•'} ${esc(x.label)}${x.note ? ': ' + esc(x.note) : ''}<button type="button" data-watch="${i}">Watch</button></li>`).join('')}</ol>`;
      h += '</div>';
    }
    if (!PRACTICE) h += `<div class="row"><button class="btn" type="button" id="finDone">I'm finished: get my code</button></div>`;
    else h += `<div class="left">Ready for the real final? Mr. Brown will give you the link.</div>`;
    box.innerHTML = h;
    box.querySelectorAll('[data-lv]').forEach(b => b.onclick = () => goLevel(+b.dataset.lv));
    const c = $('finCheck'); if (c) c.onclick = doCheck;
    const sh = $('finShuffle'); if (sh) sh.onclick = shuffleField;
    const nv = $('finNewVer'); if (nv) nv.onclick = () => { X.pv[lv] = X.pv[lv] >= 9 ? 7 : X.pv[lv] + 1; save(); installLevels(); lastRes = null; setLevel(PFX + lv, true); render(); log('New practice version: the numbers changed. Read the task again.'); };
    box.querySelectorAll('[data-watch]').forEach(b => b.onclick = () => watch(r.runs[+b.dataset.watch]));
    const d = $('finDone'); if (d) d.onclick = askFinish;
  }
  function watch(rec) {
    if (!rec || busy) return;
    undoReplay(); stopProgram(false);
    replayRun(rec);
    const u = REPLAY_UNDO;
    REPLAY_UNDO = () => { if (u) u(); restoreField(); };
  }
  function goLevel(lv) {
    if (busy) return;
    undoReplay();
    if (lvl().id !== PFX + lv) switchLevel(PFX + lv);
    X.cur = lv; save(); render();
  }
  // practice the program on other fields (never the exact test fields)
  function shuffleField() {
    const L = cur(); if (!L || busy) return;
    undoReplay(); stopProgram(false);
    const p = R.V[L.finalLv][L.finalV], rnd = (a, b, s) => a + s * Math.floor(Math.random() * ((b - a) / s + 1));
    if (L.finalLv === 2) {
      const y = rnd(200, 750, 25); L.walls = l2Walls(y); L.wallY = y;
      L.guides = p.kind === 'dist' ? [{ y: y - 20 - p.D, x1: -500, x2: 500, label: p.D + ' mm from the wall' }] : [];
    } else if (L.finalLv === 3) {
      const n = rnd(3, 6, 1), ys = []; let y = -600 + rnd(0, 100, 25);
      for (let i = 0; i < n; i++) { ys.push(y); y += rnd(150, 300, 25); }
      L.floor = lineFloor(ys.filter(v => v <= 600));
    } else if (L.finalLv === 4) {
      const color = Math.random() < 0.5 ? p.a : p.b; L.floor = l4Floor(color); L.walls = l4Walls(rnd(450, 950, 50), rnd(450, 950, 50)); L.sign = color;
    }
    restoreField(); newWorld(); draw();
    log(L.finalLv === 2 ? 'The wall moved. Run your program again.' : L.finalLv === 3 ? 'New line pattern. Run your program again.' : `New field: ${L.sign} sign. Run your program again.`);
  }
  // put the robot back on the field the student sees before each run
  $('btnRun').addEventListener('click', () => { if (!busy) undoReplay(); }, true);
  $('btnReset').addEventListener('click', () => { if (!busy) undoReplay(); }, true);

  function sensorBot() {
    const b = ROBOT_BUILDS.find(x => x.name === 'Sensor bot'); if (!b) return;
    DEVICES = b.devices(); setRobotModel(null); devicesChanged();
  }
  function enter() {
    installLevels();
    const lv = X.cur || 1;
    // open the level without saving whatever program the page opened with over a regular level's program
    setLevel(PFX + lv, true); restoreLevelProg(PFX + lv);
    render();
  }

  /* ---------------- start, finish, and the code ---------------- */
  function startScreen() {
    render();
    overlay(`<h2 style="font-family:var(--display);font-size:28px;margin:0">Robotics Programming Final</h2>
      <p>You will program the robot to do 4 tasks, Level 1 to Level 4. Each level is harder than the one before.</p>
      <ul style="margin:0;padding-left:20px;line-height:1.5"><li>Run your program as many times as you want.</li><li>When it works, press <b>Check my program</b>. The check runs it on test fields that change (walls move, lines move). You get <b>${XCHECKS} checks per level</b>. Your best check counts.</li><li>You can do the levels in any order. Your score is the highest level your robot can do.</li><li>When you are done, press <b>I'm finished</b> and turn in your code.</li></ul>
      <div class="two"><label>Last name<input id="fLast" autocomplete="off"></label><label>First name<input id="fFirst" autocomplete="off"></label></div>
      <label>Class period<select id="fPer"><option value="">Choose…</option>${[1, 2, 3, 4, 5, 6, 7, 8].map(p => `<option value="${p}">Period ${p}</option>`).join('')}</select></label>
      <p class="err" id="fErr"></p>
      <div><button class="btn go" type="button" id="fStart" style="font-size:16px;padding:10px 18px">Start the final</button></div>
      <p style="font-size:12.5px;color:var(--muted)">Want to warm up first? Use the <a href="?final=practice">practice version</a>.</p>`);
    $('fStart').onclick = () => {
      const last = $('fLast').value.trim(), first = $('fFirst').value.trim(), per = +$('fPer').value;
      if (!last || !first) return $('fErr').textContent = 'Type your last and first name.';
      if (!per) return $('fErr').textContent = 'Choose your class period.';
      const att = (ld(ATT, 0) || 0) + 1; sv(ATT, att);
      X = { name: `${last}, ${first}`.slice(0, 40), period: per, start: Date.now(), attempt: att, leaves: 0, lv: {}, items: [], cur: 1, done: false };
      save();
      // a fresh robot and fresh programs for the final, even if someone used this computer before
      for (let lv = 1; lv <= 4; lv++) delete LEVEL_PROGS[PFX + lv];
      LS.set('rfs.levelprogs', LEVEL_PROGS);
      overlay('');
      enter(); loadXml(STARTER); sensorBot();
      log('The final has started. Your robot is the Sensor bot (Devices shows its parts). Good luck!');
    };
  }
  function askFinish() {
    const rows = [1, 2, 3, 4].map(k => { const b = best(k); return `<tr><td>Level ${k}: ${esc(R.LEVEL_NAMES[k])}</td><td>${b === null ? 'not checked' : b + ' out of 4'}</td></tr>`; }).join('');
    overlay(`<h2 style="font-family:var(--display);font-size:26px;margin:0">Finish the final?</h2><table>${rows}</table>
      <p>After you finish you can't check any more programs.</p>
      <div class="row" style="display:flex;gap:8px"><button class="btn" type="button" id="fBack">Keep working</button><button class="btn primary" type="button" id="fFin">Yes, I'm finished</button></div>`);
    $('fBack').onclick = () => overlay('');
    $('fFin').onclick = () => { X.done = true; X.end = Date.now(); X.code = R.encode(X); save(); doneScreen(); };
  }
  function doneScreen() {
    const sc = R.score(X.items);
    const rows = [1, 2, 3, 4].map(k => { const b = best(k); return `<tr><td>Level ${k}: ${esc(R.LEVEL_NAMES[k])}</td><td>${b === null ? 'not checked' : b + ' out of 4'}</td></tr>`; }).join('');
    overlay(`<h2 style="font-family:var(--display);font-size:26px;margin:0">You're done, ${esc(X.name.split(', ')[1] || X.name)}!</h2>
      <p>Your score: <span class="big">${sc.toFixed(1)}</span> out of 4</p><table>${rows}</table>
      <p><b>Turn in this code</b> the way Mr. Brown tells you. Copy it exactly.</p>
      <div class="code" id="fCode">${X.code}</div>
      <div><button class="btn primary" type="button" id="fCopy">Copy the code</button></div>
      <details><summary style="font-size:12.5px;color:var(--muted);cursor:pointer">${XLOCK ? 'Teacher: reset this computer' : 'Start a new attempt (testing mode)'}</summary><div style="margin-top:8px"><button class="btn" type="button" id="fReset">Start over</button></div></details>`);
    $('fCopy').onclick = () => { navigator.clipboard && navigator.clipboard.writeText(X.code).then(() => { $('fCopy').textContent = '✓ Copied'; }, () => {}); };
    $('fReset').onclick = () => { if (XLOCK) return; try { localStorage.removeItem(KEY); } catch (e) {} X = null; startScreen(); };
  }
  document.addEventListener('visibilitychange', () => { if (!PRACTICE && X && !X.done && document.hidden) { X.leaves = (X.leaves || 0) + 1; save(); } });

  if (PRACTICE) {
    if (!X || !X.pv) { X = { pv: { 1: 7, 2: 7, 3: 7, 4: 7 }, lv: {}, cur: 1 }; save(); enter(); sensorBot(); log('Practice: your robot is the Sensor bot. Pick a level above.'); }
    else enter();
  } else if (!X) startScreen();
  else if (X.done) { enter(); doneScreen(); }
  else enter();
})();
