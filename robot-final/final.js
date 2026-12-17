/* Robotics Programming Final, inside the Robot Field Sim.
   robot-field-sim.html?final=1         the graded final: adaptive, gives an RP- code
   robot-field-sim.html?final=practice  practice: "Like the final" (same adaptive run, no grade, tips and a how-to)
                                        or "Pick a level" (choose a level, 3 practice versions each)
   Adaptive like the written final (Jason 2026-12-04): one task at a time from Level 2; a task the robot does
   (a check scores 4) moves up a level, one it doesn't moves down, until the 0-4 level is clear (RFINAL.finished).
   Each check runs the student's program on test fields that change (walls move, colors switch places, the sign changes).
   Only basic movement/control, the Bumper and the Color sensor (Jason 2026-12-04).
   Needs robot-final/tasks.js first. Uses the sim's own globals (LEVELS, testRun, WALLS, FLOOR ...). */
(function () {
  'use strict';
  const Q = new URLSearchParams(location.search);
  if (!Q.has('final') || !window.RFINAL) return;
  const PRACTICE = Q.get('final') === 'practice' || Q.has('practice');
  const R = window.RFINAL;
  const XLOCK = true;       // graded final: one attempt per computer, and (with the score sheet) one per student. Only the teacher settings PIN starts it over (2026-12-12, 2026-12-15).
  const XCHECKS = 3;        // checks per task in the graded final. Practice: unlimited.
  const KEY = PRACTICE ? 'rfs-final-practice-v2' : 'rfs-final-v2', ATT = 'rfs-final-attempts', OKK = 'rfs-final-teacher-ok';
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
  // Level 3: four color tiles in a row; the order changes each test run (each color sits in a new spot every run)
  const ORDERS = [['red', 'green', 'blue', 'yellow'], ['yellow', 'blue', 'red', 'green'], ['blue', 'yellow', 'green', 'red']];
  const TILE_Y = [-250, 50, 350, 650];   // room behind the first square to back up 400 mm
  function tileFloor(order) { return order.map((c, i) => ({ rect: [-100, TILE_Y[i] - 100, 200, 200], color: c })); }
  function l2Walls(y) { return [{ x1: -500, y1: y, x2: 500, y2: y }]; }
  const L4RUNS = [['a', 600, 850], ['b', 850, 550], ['b', 650, 900], ['a', 900, 650]];   // sign color, left wall x, right wall x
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
        guides: [], task: 'Stop with the Bumper.' };
    }
    if (lv === 3) return { ...base, start: [0, -850, 0], walls: [], floor: tileFloor(ORDERS[0]), guides: [], task: 'Find a color.' };
    return { ...base, start: [0, -800, 0], walls: l4Walls(700, 700), floor: l4Floor(p.a), sign: p.a, guides: [], task: 'Read the sign.' };
  }
  function stepsFor(lv, p) {
    const T = d => d === 'left' ? 'left' : 'right';
    if (lv === 1) return { goal: 'Drive the dashed route. Stop on the green square.',
      steps: [`Drive forward ${p.A} mm.`, `Turn ${T(p.first)} 90 degrees.`, `Drive forward ${p.B} mm.`, `Turn ${T(other(p.first))} 90 degrees.`, `Drive forward ${p.C} mm.`, 'The robot must end on the green square.'] };
    if (lv === 2) return { goal: `Drive until {B1} hits the wall. Then back up ${p.R} mm${p.turn ? ` and turn ${p.turn} 90 degrees` : ' and stop'}.`,
      steps: ['The wall moves! The test puts it in 3 different places, so let {B1} tell you when you get there.', 'Drive forward until {B1} is pressed.', 'Stop driving right away (don\'t keep pushing the wall).', `Back up (drive reverse) ${p.R} mm.`, ...(p.turn ? [`Turn ${p.turn} 90 degrees.`] : [])] };
    if (lv === 3) return { goal: `Drive forward until {COLOR} sees ${p.target}. Stop on the ${p.target} square. Then ${p.turn ? `turn ${p.turn} 90 degrees` : `back up ${p.R} mm`}.`,
      steps: ['The colors switch places! The test runs 3 times, with the squares in a different order each time.', `Drive forward until {COLOR} detects ${p.target}.`, `Stop driving on the ${p.target} square.`, p.turn ? `Turn ${p.turn} 90 degrees.` : `Back up (drive reverse) ${p.R} mm.`] };
    return { goal: `Read the color sign. Turn the way it says. Drive until {B1} hits the wall, then back up ${p.D} mm.`,
      steps: ['Drive forward until {COLOR} sees the sign (the colored square).', `${cap(p.a)} sign: turn ${p.aDir} 90 degrees. ${cap(p.b)} sign: turn ${other(p.aDir)} 90 degrees.`,
        'Drive toward the wall until {B1} is pressed. Stop right away.', `Back up (drive reverse) ${p.D} mm.`, 'The test runs 4 times. It changes the sign color and moves the side walls.'] };
  }
  const cap = s => s[0].toUpperCase() + s.slice(1);
  const SETUP = (lv, p) => lv === 1 ? ['DT'] : lv === 2 ? ['DT', 'B1'] : lv === 3 ? ['DT', 'COLOR'] : ['DT', 'COLOR', 'B1'];

  // put a level into the sim's level list under this id
  function install(id, lv, v, name) {
    const L = { ...makeLevel(lv, v), id, name }, p = R.V[lv][v];
    const i = LEVELS.findIndex(l => l.id === id);
    if (i >= 0) LEVELS[i] = L; else LEVELS.push(L);
    TASK_STEPS[id] = stepsFor(lv, p); LEVEL_SETUP[id] = SETUP(lv, p);
    return L;
  }
  const TASK_ID = PFX + 't';   // the adaptive task (one at a time); pick-a-level practice uses pfin1..pfin4
  // pick-a-level practice: the 4 levels with this student's practice versions
  function installPick() { for (let lv = 1; lv <= 4; lv++) install(PFX + lv, lv, (X.pv && X.pv[lv]) || 7, `Level ${lv}: ${R.LEVEL_NAMES[lv]}`); }
  const cur = () => lvl().finalLv ? lvl() : null;
  // put the shown field back (after a test or a replay changed it)
  function restoreField() {
    const l = cur(); if (!l) return;
    WALLS = copyWalls(l.walls); FLOOR = copyFloor(l.floor); FLOOR_VER++; START = l.start.slice(); CUBES = [];
    if (!RUN) newWorld(); draw();
  }

  /* ---------------- checks ---------------- */
  const res = (score, said, hint) => ({ score, said, hint: score < 4 ? hint || '' : '' });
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
    if (!bumperFront()) return res(0, 'There is no Bumper on the front of the robot.', 'Open Devices. Add a Bumper. Set Mounted on to Front.');
    let ok = 0, backRight = 0, touchedAll = 0, moved = 0, lastSaid = '';
    const where = y => y === 400 ? 'where you see it' : y < 400 ? 'closer' : 'farther';
    for (const y of [400, 150, 750]) {
      let touched = false, push = 0;
      const st = await run(`Wall ${where(y)}`, 25, [l2Walls(y), [], L.start],
        () => { if (y - 20 - W.y - hl() <= 6) touched = true; if (W.blocked && Math.abs(W.lastWL) + Math.abs(W.lastWR) > 0.01) push += DT; });
      if (st.noProgram) return nothing(st);
      moved = Math.max(moved, st.moved);
      const gap = y - 20 - W.y - hl(), h = norm(W.rot);
      const hit = touched && push <= 0.6, back = hit && Math.abs(gap - p.R) <= 40 && st.still, turnOk = Math.abs(h - (p.turn ? want(p.turn) : 0)) <= 12;
      const good = back && turnOk;
      mark(st, good, !touched ? 'never touched the wall' : push > 0.6 ? `kept pushing the wall for ${push.toFixed(1)} s` : `hit the wall, then ended ${Math.round(gap)} mm from it${back && !turnOk ? (p.turn ? ', but did not turn ' + p.turn : ', but turned') : ''}`);
      if (!touched) lastSaid = `With the wall ${where(y)}, the robot never touched it.`;
      else if (push > 0.6) lastSaid = `With the wall ${where(y)}, the robot kept pushing the wall for ${push.toFixed(1)} seconds instead of stopping when the Bumper was pressed.`;
      else if (!back) lastSaid = `After the Bumper hit, the robot ended ${Math.round(gap)} mm from the wall instead of ${p.R} mm.`;
      else if (!turnOk) lastSaid = p.turn ? `After backing up, the robot did not turn ${p.turn} 90 degrees.` : 'After backing up, the robot turned. It should just stop.';
      if (good) ok++; if (back) backRight++; if (hit) touchedAll++;
    }
    restoreField();
    if (moved < 20) return res(0, 'The robot did not move.', 'Check Devices. Then check that your blocks are under "when started".');
    const said = `The test moved the wall 3 times. The robot did the whole task ${ok} of 3 times.`;
    if (ok === 3) return res(4, said);
    if (ok === 2 || backRight === 3) return res(3, said + ' ' + lastSaid, backRight === 3 ? (p.turn ? `After you back up, turn ${p.turn} 90 degrees.` : 'After you back up, stop.') : 'Wait until the Bumper is pressed, then stop and back up.');
    if (ok || touchedAll === 3) return res(2, said + ' ' + lastSaid, touchedAll === 3 ? `After the Bumper is pressed, stop, then drive reverse ${p.R} mm.` : 'A fixed "drive forward for ___ mm" only works for one wall. Drive, then "wait until" the Bumper is pressed.');
    return res(1, said + ' ' + lastSaid, 'Drive forward. Wait until the Bumper is pressed. Stop.');
  }

  async function check3(L, p) {
    if (!downColor()) return res(0, 'There is no Color sensor pointing down.', 'Open Devices. Add a Color sensor. Set it to point Down.');
    let ok = 0, stopOk = 0, moved = 0, notes = [];
    for (let k = 0; k < ORDERS.length; k++) {
      const order = ORDERS[k];
      // the first time the robot stops driving forward: which color is the sensor on (or just reaching)?
      let stopY = null, wrongStop = null, px = null, py = null, was = false, first = true;
      const st = await run(`Color order ${k + 1}`, 30, [[], tileFloor(order), L.start], () => {
        const a = W.rot * DEG, fwd = px === null ? 0 : (W.x - px) * Math.sin(a) + (W.y - py) * Math.cos(a); px = W.x; py = W.y;
        const moving = fwd > 0.3;
        if (was && !moving && first) {
          first = false;
          const s2 = mountWorld(downColor()), cs = [0, 8, 16].map(d => floorAt(s2.x + Math.sin(a) * d, s2.y + Math.cos(a) * d));
          if (cs.includes(p.target) && Math.abs(norm(W.rot)) <= 5) stopY = W.y; else wrongStop = cs.find(c => c !== 'white') || 'white';
        }
        was = moving;
      });
      if (st.noProgram) return nothing(st);
      moved = Math.max(moved, st.moved);
      const h = norm(W.rot), stopped = stopY !== null;
      const after = p.turn ? Math.abs(h - want(p.turn)) <= 12 && st.still : stopped && Math.abs((stopY - W.y) - p.R) <= 40 && Math.abs(h) <= 12 && st.still;
      const good = stopped && after;
      mark(st, good, !stopped ? (wrongStop ? (wrongStop === 'white' ? 'stopped before reaching a color' : `stopped on ${wrongStop}`) : `never stopped`) : after ? `stopped on ${p.target}, then ${p.turn ? 'turned ' + p.turn : 'backed up ' + Math.round(stopY - W.y) + ' mm'}` : `stopped on ${p.target}, but then ${p.turn ? 'did not turn ' + p.turn : 'backed up ' + Math.round(stopY - W.y) + ' mm'}`);
      if (good) ok++; if (stopped) stopOk++;
      if (!good) notes.push(!stopped ? `With order ${k + 1} the robot ${wrongStop ? (wrongStop === 'white' ? 'stopped before it reached a color' : 'stopped on ' + wrongStop) : 'never stopped'}.` : p.turn ? `With order ${k + 1} the robot stopped on ${p.target} but did not turn ${p.turn} 90 degrees.` : `With order ${k + 1} the robot stopped on ${p.target} but backed up ${Math.round(stopY - W.y)} mm instead of ${p.R} mm.`);
    }
    restoreField();
    if (moved < 20) return res(0, 'The robot did not move.', 'Check Devices. Then check that your blocks are under "when started".');
    const said = `The test ran 3 times with the colors in different places. The robot did the whole task ${ok} of 3 times.` + (notes.length ? ' ' + notes[0] : '');
    if (ok === 3) return res(4, said);
    if (ok === 2 || stopOk === 3) return res(3, said, stopOk === 3 ? (p.turn ? `After you stop, turn ${p.turn} 90 degrees.` : `After you stop, drive reverse ${p.R} mm.`) : 'Watch the test that failed and compare it with the others.');
    if (ok || stopOk) return res(2, said, `A fixed "drive forward for ___ mm" only works for one order. Drive, then "wait until Color detects ${p.target}?", then stop.`);
    return res(1, said, `Drive forward. Wait until the Color sensor detects ${p.target}. Stop driving.`);
  }
  async function check4(L, p) {
    if (!downColor()) return res(0, 'There is no Color sensor pointing down.', 'Open Devices. Add a Color sensor. Set it to point Down.');
    if (!bumperFront()) return res(0, 'There is no Bumper on the front of the robot.', 'Open Devices. Add a Bumper on the front.');
    let ok = 0, dirOk = 0, hitOk = 0, moved = 0, notes = [];
    for (const [which, lx, rx] of L4RUNS) {
      const color = signColor(p, which), dir = dirFor(p, color), wx = dir === 'left' ? -lx + 20 : rx - 20;
      let touched = false, push = 0;
      const st = await run(`${cap(color)} sign`, 40, [l4Walls(lx, rx), l4Floor(color), L.start], () => {
        if (Math.abs(norm(W.rot) - want(dir)) <= 15 && Math.abs(wx - W.x) - hl() <= 6) touched = true;
        if (W.blocked && Math.abs(W.lastWL) + Math.abs(W.lastWR) > 0.01) push += DT; });
      if (st.noProgram) return nothing(st);
      moved = Math.max(moved, st.moved);
      const h = norm(W.rot), dOk = Math.abs(h - want(dir)) <= 15, gap = Math.abs(wx - W.x) - hl();
      const hit = dOk && touched && push <= 0.6, gOk = hit && Math.abs(gap - p.D) <= 40 && st.still;
      const turned = Math.abs(h - 90) <= 15 ? 'right' : Math.abs(h + 90) <= 15 ? 'left' : null;
      mark(st, gOk, `${turned ? 'turned ' + turned : 'did not turn 90 degrees'}${!dOk ? '' : !touched ? ', never touched the wall' : push > 0.6 ? ', kept pushing the wall' : `, hit the wall, ended ${Math.round(gap)} mm from it`}`);
      if (gOk) ok++; if (dOk) dirOk++; if (hit) hitOk++;
      if (!gOk) notes.push(!dOk ? `With the ${color} sign the robot ${turned ? 'turned ' + turned : 'did not turn 90 degrees'}. It should turn ${dir}.`
        : !touched ? `With the ${color} sign the robot turned the right way but never touched the wall.`
        : push > 0.6 ? `With the ${color} sign the robot kept pushing the wall instead of stopping when the Bumper was pressed.`
        : `With the ${color} sign the robot turned the right way but ended ${Math.round(gap)} mm from the wall instead of ${p.D} mm.`);
    }
    restoreField();
    if (moved < 20) return res(0, 'The robot did not move.', 'Check Devices. Then check that your blocks are under "when started".');
    const said = `The test ran 4 times with different signs and walls. The robot did the whole task ${ok} of 4 times.` + (notes.length ? ' ' + notes[0] : '');
    if (ok === 4) return res(4, said);
    if (ok === 3 || dirOk === 4) return res(3, said, dirOk === 4 ? `After you turn: drive, wait until the Bumper is pressed, stop, then drive reverse ${p.D} mm.` : 'Watch the test that failed and compare it with the others.');
    if (dirOk >= 2) return res(2, said, `Use an if / else: if the Color sensor detects ${p.a}, turn ${p.aDir}. Else turn ${other(p.aDir)}.`);
    return res(1, said, 'Drive forward until the Color sensor sees the sign. Stop. Then check which color it is.');
  }
  const CHECK = { 1: check1, 2: check2, 3: check3, 4: check4 };


  /* ---------------- the adaptive run ----------------
     Graded final and "like the final" practice: one task at a time. A task ends when a check scores 4 (right),
     when the checks run out (graded final: XCHECKS), or when the student moves on (not right). The next task's
     level comes from RFINAL.nextLevel; the run ends when RFINAL.finished says the 0-4 level is clear. */
  let busy = false, lastRes = null, sureMove = false, sureStop = false;
  const adaptive = () => !PRACTICE || X.mode !== 'pick';
  const doneTasks = () => (X.tasks || []).filter(t => t.done);
  const curTask = () => { const t = X.tasks && X.tasks[X.tasks.length - 1]; return t && !t.done ? t : null; };
  const resKey = () => adaptive() ? 't' + (X.tasks || []).length : 'l' + (cur() ? cur().finalLv : 0);
  function showTask() {
    const t = X.tasks[X.tasks.length - 1];
    install(TASK_ID, t.lv, t.v, `Task ${X.tasks.length}: Level ${t.lv}, ${R.LEVEL_NAMES[t.lv]}`);
    setLevel(TASK_ID, true);
  }
  // live progress and the result go to the teacher's score sheet (Finals tab), graded final only (final-send.js)
  function report() {
    if (PRACTICE || !window.FSEND || !X || !X.name) return;
    if (!X.sid) { X.sid = 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8); save(); }
    const dt = doneTasks(), t = curTask(), done = !!X.done;
    FSEND.update({ id: X.sid, exam: 'Programming', name: X.name, period: X.period, studentId: X.studentId || '', status: done ? 'Done' : 'Working',
      now: done ? (R.finished(dt) ? 'Finished' : `Ended early after ${dt.length} task${dt.length === 1 ? '' : 's'} (grade is less sure)`) : t ? `Task ${X.tasks.length}: Level ${t.lv} (${R.LEVEL_NAMES[t.lv]}), ${t.checks.length} of ${XCHECKS} checks used` : 'Starting',
      sofar: dt.map(x => `L${x.lv}${x.ok ? '✓' : '✗'}`).join(' '), grade: done ? Math.round(R.score(dt)) : '', exact: done ? R.score(dt) : '',
      start: X.start, minutes: Math.round(((X.end || Date.now()) - X.start) / 60000), leaves: X.leaves || 0, attempt: X.attempt || 1, result: done ? X.code : '' });
  }
  function startTask() {
    const lv = R.nextLevel(doneTasks()), k = X.tasks.length;
    const v = R.pickVersion(lv, X.tasks.map(t => t.lv * 10 + t.v), X.seed, k, PRACTICE);
    X.tasks.push({ lv, v, checks: [], best: 0, done: false });
    X.next = false; sureMove = false; save(); lastRes = null;
    showTask(); render();
    log(`Task ${k + 1} is a Level ${lv} task. Read it, then change your program to do it.`);
    report();
  }
  function endTask(t, early) {
    t.done = true; t.ok = t.best >= 4; t.early = !!early; sureMove = false;
    if (R.finished(doneTasks())) { if (!PRACTICE) return finishExam(); X.adone = true; }
    X.next = true; save(); render();
  }
  function finishExam() {
    const t = curTask();
    if (t) { if (t.checks.length) { t.done = true; t.ok = t.best >= 4; t.early = true; } else X.tasks.pop(); }
    X.done = true; X.end = Date.now(); X.code = R.encode(X); save(); render(); doneScreen();
  }

  async function doCheck() {
    const L = cur(); if (!L || busy || CHECKING) return;
    const t = adaptive() ? curTask() : null;
    if (adaptive() && (!t || X.next)) return;
    if (!PRACTICE && t.checks.length >= XCHECKS) return;
    if (EDIT.on) setEdit(false);
    undoReplay(); stopProgram(false); clearLog();
    const key = resKey();
    busy = true; CHECKING = true; CHECK_RUNS = []; REAL_FORCE = false; sureMove = false; lastRes = { key, checking: true }; render();
    let r;
    try { r = await CHECK[L.finalLv](L, R.V[L.finalLv][L.finalV]); }
    catch (e) { console.error(e); r = res(0, 'The check could not finish: ' + e.message, 'Run your program first and look for errors.'); }
    finally { CHECKING = false; REAL_FORCE = null; busy = false; }
    restoreField();
    r.score = Math.max(0, Math.min(4, Math.round(r.score)));
    if (t) { t.checks.push(r.score); t.best = Math.max(t.best, r.score); }
    else { const rec = X.lv[L.finalLv] = X.lv[L.finalLv] || { checks: [] }; rec.checks.push(r.score); }
    lastRes = { key, ...r, runs: CHECK_RUNS.filter(x => !x.hidden) };
    save();
    if (t && (r.score >= 4 || (!PRACTICE && t.checks.length >= XCHECKS))) endTask(t, false); else { render(); report(); }
    draw();
  }

  /* ---------------- the final's panel and screens ---------------- */
  const css = document.createElement('style');
  css.textContent = `
  .fin { background: #fff8e6; border: 2px solid #f0c15a; border-radius: 8px; padding: 8px 10px; display: flex; flex-direction: column; gap: 6px; font-size: 14px; }
  .fin .fhead { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; } .fin .fhead b { font-family: var(--display); font-size: 19px; }
  .fin .who { color: var(--muted); font-size: 12.5px; }
  .fin .tabs { display: flex; gap: 6px; flex-wrap: wrap; }
  .fin .tabs button { font: 600 13px var(--body); border: 1px solid var(--line); background: #fff; border-radius: 6px; padding: 6px 9px; cursor: pointer; }
  .fin .tabs button[aria-pressed="true"] { background: #1c2230; color: #fff; border-color: #1c2230; }
  .fin .tabs .badge { display: inline-block; min-width: 18px; margin-left: 4px; padding: 0 4px; border-radius: 9px; background: #e6e9ef; color: #1c2230; font-size: 11.5px; text-align: center; }
  .fin .b4 { background: #c8ecd4 !important; } .fin .b3 { background: #eef3c4 !important; } .fin .b0, .fin .b1, .fin .b2 { background: #fbdcc8 !important; }
  .fin .row { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; }
  .fin .left { color: var(--muted); font-size: 12.5px; }
  .fin .trail { display: flex; gap: 4px; flex-wrap: wrap; font-size: 12px; } .fin .trail span { padding: 1px 7px; border-radius: 9px; background: #e6e9ef; }
  .fin .trail .ok { background: #c8ecd4; } .fin .trail .no { background: #fbdcc8; } .fin .trail .now { background: #1c2230; color: #fff; }
  .fin .runs { margin: 2px 0 0; padding-left: 18px; font-size: 12.5px; } .fin .runs li { margin: 2px 0; }
  .fin .runs button { font: 600 11.5px var(--body); padding: 2px 7px; margin-left: 4px; border-radius: 5px; border: 1px solid var(--line); background: #fff; cursor: pointer; }
  .fin .how { background: #fff; border: 1px solid #c4dbf7; border-radius: 6px; padding: 6px 8px; font-size: 13px; } .fin .how ol { margin: 4px 0 0; padding-left: 20px; }
  .fin .linkish { background: none; border: 0; padding: 0; color: var(--muted); text-decoration: underline; font: 12.5px var(--body); cursor: pointer; }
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

  const bestPick = lv => { const c = X.lv && X.lv[lv] && X.lv[lv].checks; return c && c.length ? Math.max(...c) : null; };
  function resultHTML(r, hints) {
    if (!r) return '';
    if (r.checking) return '<div class="score checking">Running your program on the test fields…</div>';
    let h = `<div class="score s${r.score}"><b>Check score: ${r.score} out of 4</b><span>${esc(r.said)}</span>`;
    if (hints && r.hint) h += `<span class="hint2">💡 Try this: ${esc(r.hint)}</span>`;
    if (r.runs && r.runs.length) h += `<ol class="runs">${r.runs.map((x, i) => `<li>${x.ok === true ? '✓' : x.ok === false ? '✗' : '•'} ${esc(x.label)}${x.note ? ': ' + esc(x.note) : ''}<button type="button" data-watch="${i}">Watch</button></li>`).join('')}</ol>`;
    return h + '</div>';
  }
  const howHTML = (lv, v, open) => `<details class="how" ${open ? 'open' : ''}><summary><b>How a working program does it</b></summary><ol>${R.howTo(lv, R.V[lv][v]).map(x => `<li>${esc(x)}</li>`).join('')}</ol></details>`;
  const trailHTML = () => `<div class="trail" aria-label="Tasks so far">${X.tasks.map((t, i) => `<span class="${!t.done ? 'now' : t.ok ? 'ok' : 'no'}" title="Task ${i + 1}">${i + 1}: L${t.lv} ${!t.done ? '…' : t.ok ? '✓' : '✗'}</span>`).join('')}</div>`;

  function render() {
    const L = cur(); box.hidden = !L || !X || X.done; if (box.hidden) { box.innerHTML = ''; return; }
    let h = `<div class="fhead"><b>${PRACTICE ? 'Final practice' : 'Programming final'}</b>${PRACTICE ? '' : `<span class="who">${esc(X.name)} · Period ${X.period}</span>`}</div>`;
    if (PRACTICE) h += `<div class="tabs" role="group" aria-label="Practice mode"><button type="button" data-mode="adaptive" aria-pressed="${adaptive()}">Like the final</button><button type="button" data-mode="pick" aria-pressed="${!adaptive()}">Pick a level</button></div>`;
    const r = lastRes && lastRes.key === resKey() ? lastRes : null;
    if (adaptive()) {
      const t = X.tasks[X.tasks.length - 1], n = X.tasks.length;
      h += trailHTML();
      if (X.next) {
        h += `<div class="left"><b>Task ${n} is over:</b> ${t.ok ? 'your robot did it! ✓' : t.early ? 'you moved on. It counts as not done.' : 'not this time. ✗'}</div>`;
        h += resultHTML(r, PRACTICE);
        if (PRACTICE) h += howHTML(t.lv, t.v, !t.ok);
        if (PRACTICE && X.adone) {
          const est = Math.round(R.score(doneTasks()));
          h += `<div class="score s${est}"><b>Practice level: ${est} out of 4</b><span>That is about where the real final would put you today.${est < 4 ? ` To move up, practice Level ${est + 1} with "Pick a level".` : ''}</span></div><div class="row"><button class="btn go" type="button" id="finAgain">Start a new practice run</button></div>`;
        } else h += `<div class="row"><button class="btn go" type="button" id="finNext">Next task →</button></div>`;
      } else {
        const left = XCHECKS - t.checks.length;
        h += `<div class="left">${PRACTICE ? 'Check as many times as you want. You get a tip after each check.' : `${left} of ${XCHECKS} checks left on this task.`} A check that scores 4 finishes the task. Run your program as many times as you want first.</div>`;
        h += `<div class="row"><button class="btn go" type="button" id="finCheck" ${busy ? 'disabled' : ''}>${busy ? 'Checking…' : PRACTICE ? '✔ Check my program' : `✔ Check my program (uses 1 of ${left})`}</button>${t.lv > 1 ? '<button class="btn" type="button" id="finShuffle" title="Move the walls, lines or sign so you can test your program">🔀 Change the field</button>' : ''}</div>`;
        h += resultHTML(r, PRACTICE);
        h += `<div class="row"><button class="linkish" type="button" id="finMove">${sureMove ? 'Click again to move on. This task will count as not done.' : "I'm stuck: move on to the next task"}</button></div>`;
      }
      if (!PRACTICE) h += `<div class="row"><button class="linkish" type="button" id="finStop">${sureStop ? 'Click again to end the final now and get your code.' : 'Out of time? End the final now'}</button></div>`;
    } else {
      const lv = L.finalLv;
      h += `<div class="tabs" role="group" aria-label="Levels">${[1, 2, 3, 4].map(k => { const b = bestPick(k); return `<button type="button" data-lv="${k}" aria-pressed="${k === lv}">Level ${k}${b === null ? '' : `<span class="badge b${b}">${b}</span>`}</button>`; }).join('')}</div>`;
      h += `<div class="left">Version ${L.finalV - 6} of 3 for this level. Check as many times as you want.</div>`;
      h += `<div class="row"><button class="btn go" type="button" id="finCheck" ${busy ? 'disabled' : ''}>${busy ? 'Checking…' : '✔ Check my program'}</button>${lv > 1 ? '<button class="btn" type="button" id="finShuffle" title="Move the walls, lines or sign so you can test your program">🔀 Change the field</button>' : ''}<button class="btn" type="button" id="finNewVer">New version</button></div>`;
      h += resultHTML(r, true) + howHTML(lv, L.finalV, false);
    }
    box.innerHTML = h;
    const on = (id, f) => { const e = $(id); if (e) e.onclick = f; };
    box.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => setMode(b.dataset.mode));
    box.querySelectorAll('[data-lv]').forEach(b => b.onclick = () => goLevel(+b.dataset.lv));
    box.querySelectorAll('[data-watch]').forEach(b => b.onclick = () => watch(r.runs[+b.dataset.watch]));
    on('finCheck', doCheck); on('finShuffle', shuffleField);
    on('finNext', () => { if (!busy) { undoReplay(); startTask(); } });
    on('finAgain', () => { X.tasks = []; X.adone = false; X.next = false; X.seed = String(Math.random()); save(); startTask(); });
    on('finMove', () => { if (busy) return; if (!sureMove) { sureMove = true; return render(); } endTask(curTask(), true); });
    on('finStop', () => { if (busy) return; if (!sureStop) { sureStop = true; return render(); } finishExam(); });
    on('finNewVer', () => { const lv = L.finalLv; X.pv[lv] = X.pv[lv] >= 9 ? 7 : X.pv[lv] + 1; save(); installPick(); lastRes = null; setLevel(PFX + lv, true); render(); log('New version: the numbers changed. Read the task again.'); });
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
    X.plv = lv; save(); render();
  }
  function setMode(m) {
    if (busy || m === X.mode) return;
    undoReplay(); X.mode = m; save(); lastRes = null;
    if (m === 'pick') { installPick(); switchLevel(PFX + (X.plv || 1)); }
    else if (!X.tasks.length) { saveLevelProg(); startTask(); }
    else { const t = X.tasks[X.tasks.length - 1]; install(TASK_ID, t.lv, t.v, `Task ${X.tasks.length}: Level ${t.lv}, ${R.LEVEL_NAMES[t.lv]}`); switchLevel(TASK_ID); }
    render();
  }
  // practice the program on other fields (never the exact test fields)
  function shuffleField() {
    const L = cur(); if (!L || busy) return;
    undoReplay(); stopProgram(false);
    const p = R.V[L.finalLv][L.finalV], rnd = (a, b, s) => a + s * Math.floor(Math.random() * ((b - a) / s + 1));
    if (L.finalLv === 2) { const y = rnd(200, 750, 25); L.walls = l2Walls(y); L.wallY = y; }
    else if (L.finalLv === 3) {
      const o = ['red', 'green', 'blue', 'yellow'].sort(() => Math.random() - 0.5); L.floor = tileFloor(o);
    } else if (L.finalLv === 4) {
      const color = Math.random() < 0.5 ? p.a : p.b; L.floor = l4Floor(color); L.walls = l4Walls(rnd(450, 950, 50), rnd(450, 950, 50)); L.sign = color;
    }
    restoreField(); newWorld(); draw();
    log(L.finalLv === 2 ? 'The wall moved. Run your program again.' : L.finalLv === 3 ? 'The colors switched places. Run your program again.' : `New field: ${L.sign} sign. Run your program again.`);
  }
  // put the robot back on the field the student sees before each run
  $('btnRun').addEventListener('click', () => { if (!busy) undoReplay(); }, true);
  $('btnReset').addEventListener('click', () => { if (!busy) undoReplay(); }, true);

  function sensorBot() {
    const b = ROBOT_BUILDS.find(x => x.name === 'Sensor bot'); if (!b) return;
    DEVICES = b.devices(); setRobotModel(null); devicesChanged();
  }
  // open the current task or level without saving whatever program the page opened with over a regular level's program
  function enter() {
    if (adaptive()) { if (!X.tasks.length) return startTask(); showTask(); restoreLevelProg(TASK_ID); }
    else { installPick(); const id = PFX + (X.plv || 1); setLevel(id, true); restoreLevelProg(id); }
    render();
  }

  /* ---------------- start, finish, and the code ---------------- */
  function startScreen() {
    render();
    overlay(`<h2 style="font-family:var(--display);font-size:28px;margin:0">Robotics Programming Final</h2>
      <p>You will program the robot to do tasks, one at a time. The final changes to fit you: when your robot does a task, the next one is a level harder. When it doesn't, the next one is a level easier. It ends when it knows your level (0 to 4), usually after 4 to 8 tasks.</p>
      <ul style="margin:0;padding-left:20px;line-height:1.5"><li>Run your program as many times as you want.</li><li>When it works, press <b>Check my program</b>. The check runs it on test fields that change (walls move, colors switch places, signs change). A check that scores <b>4</b> finishes the task. You get <b>${XCHECKS} checks per task</b>.</li><li>Stuck? You can move on to the next task. It counts as not done.</li><li>At the end you get a code. Turn it in.</li></ul>
      <div class="two"><label>Last name<input id="fLast" autocomplete="off"></label><label>First name<input id="fFirst" autocomplete="off"></label></div>
      <label>Class period<select id="fPer"><option value="">Choose…</option>${[1, 2, 3, 4, 5, 6, 7, 8].map(p => `<option value="${p}">Period ${p}</option>`).join('')}</select></label>
      <label>Student ID<input id="fSid" inputmode="numeric" autocomplete="off" maxlength="20" placeholder="the number on your school ID"></label>
      <p class="err" id="fErr"></p>
      <div><button class="btn go" type="button" id="fStart" style="font-size:16px;padding:10px 18px">Start the final</button></div>
      <p style="font-size:12.5px;color:var(--muted)">Want to warm up first? Use the <a href="?final=practice">practice version</a>.</p>`);
    $('fStart').onclick = async () => {
      const last = $('fLast').value.trim(), first = $('fFirst').value.trim(), per = +$('fPer').value;
      if (!last || !first) return $('fErr').textContent = 'Type your last and first name.';
      if (!per) return $('fErr').textContent = 'Choose your class period.';
      const studentId = $('fSid').value.replace(/\s+/g, '').slice(0, 20);
      if (!studentId) return $('fErr').textContent = 'Type your student ID.';
      const name = `${last}, ${first}`.slice(0, 40);
      // one try per student on any computer (Jason 2026-12-15): ask the score sheet first, unless the teacher PIN just allowed it
      if (!teacherOk() && window.FSEND && FSEND.check) {
        $('fStart').disabled = true; $('fStart').textContent = 'Checking…'; $('fErr').textContent = '';
        const c = await FSEND.check('Programming', name, studentId);
        if (c && c.taken) return blockedScreen();
      }
      begin(name, per, studentId);
    };
  }
  function begin(name, per, studentId) {
    try { localStorage.removeItem(OKK); } catch (e) {}
    const att = (ld(ATT, 0) || 0) + 1; sv(ATT, att);
    const start = Date.now();
    X = { name, period: per, studentId, start, attempt: att, leaves: 0, seed: name + '|' + start, tasks: [], done: false, sid: 'p' + start.toString(36) + Math.random().toString(36).slice(2, 8) };
    save();
    // a fresh robot and a fresh program for the final, even if someone used this computer before
    delete LEVEL_PROGS[TASK_ID]; LS.set('rfs.levelprogs', LEVEL_PROGS);
    overlay('');
    loadXml(STARTER); sensorBot(); startTask();
    log('The final has started. Your robot is the Sensor bot (Devices shows its parts). Good luck!');
  }
  const teacherOk = () => Date.now() - (+ld(OKK, 0) || 0) < 30 * 60000;   // the PIN lets one student start in the next 30 minutes
  // the Teacher box: a PIN field and one button. Only the Teacher settings PIN works (only its hash is in the page).
  const teacherBox = label => `<details><summary style="font-size:12.5px;color:var(--muted);cursor:pointer">Teacher</summary><div class="row" style="margin-top:8px"><input id="fPin" type="password" inputmode="numeric" autocomplete="off" placeholder="Teacher PIN" style="width:130px"><button class="btn" type="button" id="fReset">${label}</button><span class="err" id="fPinErr"></span></div></details>`;
  async function pinOk() {
    let good = false; try { good = (await pinHash($('fPin').value.trim())) === TEACHER_PIN_HASH; } catch (e) { good = false; }
    if (!good) $('fPinErr').textContent = "That PIN isn't right.";
    return good;
  }
  // this student already has a final in the score sheet (another computer, another browser, or cleared data)
  function blockedScreen() {
    overlay(`<h2 style="font-family:var(--display);font-size:26px;margin:0">You already started this final</h2>
      <p>You can only take the final one time.</p>
      <p><b>Raise your hand.</b> Mr. Brown will help you.</p>
      ${teacherBox('Let this student start')}`);
    $('fReset').onclick = async () => { if (!(await pinOk())) return; sv(OKK, Date.now()); X = null; startScreen(); };
  }
  function doneScreen() {
    const sc = Math.round(R.score(doneTasks()));   // whole number for students; the teacher page shows the exact estimate too
    const rows = doneTasks().map((t, i) => `<tr><td>Task ${i + 1}</td><td>Level ${t.lv}: ${esc(R.LEVEL_NAMES[t.lv])}</td><td>${t.ok ? '✓ done' : t.early ? '✗ moved on' : '✗ not done'}</td><td>best check ${t.best}/4</td></tr>`).join('');
    overlay(`<h2 style="font-family:var(--display);font-size:26px;margin:0">You're done, ${esc(X.name.split(', ')[1] || X.name)}!</h2>
      <p>Your level: <span class="big">${sc}</span> out of 4</p><table>${rows}</table>
      <p><b>Turn in this code</b> the way Mr. Brown tells you. Copy it exactly.</p>
      <p id="fSent" hidden></p>
      <div class="code" id="fCode">${X.code}</div>
      <div><button class="btn primary" type="button" id="fCopy">Copy the code</button></div>
      ${XLOCK ? teacherBox('Start over on this computer') : '<div class="row"><button class="btn" type="button" id="fReset">Start a new attempt (testing mode)</button></div>'}`);
    if (window.FSEND) { if (!FSEND.sent(X.sid)) report(); FSEND.watch($('fSent'), X.sid); }
    $('fCopy').onclick = () => { navigator.clipboard && navigator.clipboard.writeText(X.code).then(() => { $('fCopy').textContent = '✓ Copied'; }, () => {}); };
    $('fReset').onclick = async () => {
      if (XLOCK && !(await pinOk())) return;
      try { localStorage.removeItem(KEY); } catch (e) {} sv(OKK, Date.now()); X = null; startScreen();   // the PIN also lets this student past the one-try check
    };
  }
  document.addEventListener('visibilitychange', () => { if (!PRACTICE && X && !X.done && document.hidden) { X.leaves = (X.leaves || 0) + 1; save(); } });

  if (PRACTICE) {
    const fresh = !X || !Array.isArray(X.tasks);
    if (fresh) { X = { mode: 'adaptive', tasks: [], seed: String(Math.random()), pv: { 1: 7, 2: 7, 3: 7, 4: 7 }, lv: {}, plv: 1 }; save(); }
    enter();
    if (fresh) { sensorBot(); log('Practice: your robot is the Sensor bot. "Like the final" moves you up and down levels. "Pick a level" lets you choose.'); }
  } else if (!X || !Array.isArray(X.tasks)) { X = null; startScreen(); }
  else if (X.done) { enter(); doneScreen(); }
  else enter();
})();
