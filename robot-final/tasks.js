/* Robotics Programming Final: the task versions and the result code.
   Shared by robot-field-sim.html?final=1 (robot-final/final.js) and programming-final-results.html.
   Exam versions are 1-6 (picked per student from name + start time); practice versions are 7-9.
   Keep the version tables stable once students have taken the final: the results page reads them to
   say which version each student got. */
(function (G) {
  'use strict';
  const LEVEL_NAMES = { 1: 'Drive the route', 2: 'Stop with the Bumper', 3: 'Count with a variable', 4: 'Read the sign' };
  // Level 1: drive a route made of 3 straight parts. first = the first turn; the second turn is the other way.
  // Jason 2026-12-04: only basic movement/control, the Bumper (touch) and the Color sensor. No Distance sensor.
  // Level 2: drive until the Bumper hits a wall that moves, back up R mm, then (some versions) turn.
  // Level 3: kind nth = stop on black line N (the lines move); kind count = count the lines until the Bumper hits the wall, print it.
  // Level 4: drive to a color sign, turn the way that color says, drive until the Bumper hits the side wall, back up D mm.
  const V = {
    1: {
      1: { first: 'right', A: 600, B: 500, C: 400 }, 2: { first: 'left', A: 500, B: 600, C: 300 }, 3: { first: 'right', A: 700, B: 400, C: 300 },
      4: { first: 'left', A: 400, B: 500, C: 500 }, 5: { first: 'right', A: 500, B: 700, C: 400 }, 6: { first: 'left', A: 700, B: 300, C: 400 },
      7: { first: 'right', A: 400, B: 400, C: 400 }, 8: { first: 'left', A: 600, B: 400, C: 300 }, 9: { first: 'right', A: 300, B: 600, C: 600 },
    },
    2: {
      1: { kind: 'bump', R: 200, turn: 'right' }, 2: { kind: 'bump', R: 300 }, 3: { kind: 'bump', R: 300, turn: 'left' },
      4: { kind: 'bump', R: 200 }, 5: { kind: 'bump', R: 250, turn: 'left' }, 6: { kind: 'bump', R: 400 },
      7: { kind: 'bump', R: 250, turn: 'right' }, 8: { kind: 'bump', R: 350 }, 9: { kind: 'bump', R: 350, turn: 'left' },
    },
    3: {
      1: { kind: 'nth', N: 3 }, 2: { kind: 'count', stop: 'bump' }, 3: { kind: 'nth', N: 2 },
      4: { kind: 'count', stop: 'bump' }, 5: { kind: 'nth', N: 4 }, 6: { kind: 'count', stop: 'bump' },
      7: { kind: 'nth', N: 3 }, 8: { kind: 'count', stop: 'bump' }, 9: { kind: 'nth', N: 2 },
    },
    4: {
      1: { a: 'green', b: 'blue', aDir: 'left', D: 200 }, 2: { a: 'green', b: 'blue', aDir: 'right', D: 250 }, 3: { a: 'red', b: 'yellow', aDir: 'left', D: 150 },
      4: { a: 'red', b: 'yellow', aDir: 'right', D: 300 }, 5: { a: 'blue', b: 'red', aDir: 'left', D: 200 }, 6: { a: 'yellow', b: 'green', aDir: 'left', D: 250 },
      7: { a: 'green', b: 'red', aDir: 'left', D: 200 }, 8: { a: 'blue', b: 'yellow', aDir: 'right', D: 250 }, 9: { a: 'red', b: 'green', aDir: 'left', D: 300 },
    },
  };
  const other = d => d === 'left' ? 'right' : 'left';
  // one line that says what a version asks for (results page and teacher notes)
  function describe(lv, v) {
    const p = V[lv] && V[lv][v]; if (!p) return '?';
    if (lv === 1) return `forward ${p.A}, turn ${p.first}, forward ${p.B}, turn ${other(p.first)}, forward ${p.C} mm`;
    if (lv === 2) return `drive till the Bumper hits, back up ${p.R} mm${p.turn ? ', turn ' + p.turn : ''}`;
    if (lv === 3) return p.kind === 'nth' ? `stop on line ${p.N}` : 'count the lines until the Bumper hits the wall, print it';
    return `${p.a} = ${p.aDir}, ${p.b} = ${other(p.aDir)}, bump the wall, back up ${p.D} mm`;
  }

  /* ---- adaptive scoring: the same item-response model as the Pre-Engineering final (final-exam/core.js there).
     Each task is right (best check 4) or not. Start at Level 2; one level up after a right task, one down after a
     wrong one (stays put at the ends). Stop once the ability curve is narrow (MIN to MAX tasks). ---- */
  const LEVEL_B = [0, 0.5, 1.5, 2.5, 3.5], A = 1.7, GUESS = 0.05;
  const GRID = []; for (let t = -1; t <= 5.0001; t += 0.05) GRID.push(+t.toFixed(2));
  const pc = (t, b) => GUESS + (1 - GUESS) / (1 + Math.exp(-A * (t - b)));
  function posterior(resp) {
    let w = GRID.map(() => 1);
    for (const r of resp) { const b = LEVEL_B[r.lv]; w = w.map((x, i) => x * (r.ok ? pc(GRID[i], b) : 1 - pc(GRID[i], b))); }
    const s = w.reduce((a, b) => a + b, 0); return w.map(x => x / s);
  }
  function estimate(resp) { if (!resp.length) return 2; let m = 0; posterior(resp).forEach((x, i) => { m += x * GRID[i]; }); return m; }
  function spread(resp) { const p = posterior(resp); let m = 0, v = 0; p.forEach((x, i) => { m += x * GRID[i]; }); p.forEach((x, i) => { v += x * (GRID[i] - m) ** 2; }); return Math.sqrt(v); }
  function score(resp) { return resp.length ? Math.max(0, Math.min(4, Math.round(estimate(resp) * 10) / 10)) : 0; }
  function nextLevel(resp) {
    if (!resp.length) return 2;
    const last = resp[resp.length - 1], est = estimate(resp);
    let lo, hi;
    if (last.ok) { lo = last.lv; hi = Math.min(4, last.lv + 1); } else { lo = Math.max(1, last.lv - 1); hi = last.lv; }
    let best = lo, bd = 1e9;
    for (let L = lo; L <= hi; L++) { const d = Math.abs(LEVEL_B[L] + 0.5 - est); if (d < bd - 1e-9) { bd = d; best = L; } }
    if (last.ok && best === lo && hi > lo && est > LEVEL_B[lo] + 0.5) best = hi;
    if (!last.ok && best === hi && lo < hi && est < LEVEL_B[hi] + 0.5) best = lo;
    return best;
  }
  const MIN_TASKS = 4, MAX_TASKS = 8, SURE = 0.6;
  const finished = resp => resp.length >= MAX_TASKS || (resp.length >= MIN_TASKS && spread(resp) <= SURE);
  // the version for a new task: one this student hasn't had yet at that level, picked from the seed
  function pickVersion(lv, used, seed, k, practice) {
    const pool = practice ? [7, 8, 9] : [1, 2, 3, 4, 5, 6], fresh = pool.filter(v => !used.includes(lv * 10 + v));
    const list = fresh.length ? fresh : pool;
    return list[hash32(seed + '|' + k + '|' + lv) % list.length];
  }
  // how a working program does each task (shown in practice after a task ends)
  function howTo(lv, p) {
    if (lv === 1) return ['Use "drive forward for ___ mm" and "turn ___ for 90 degrees" blocks, one for each part of the route.', `Forward ${p.A}, turn ${p.first}, forward ${p.B}, turn ${other(p.first)}, forward ${p.C}.`, 'Why: the robot follows the steps in order, exactly. One wrong number or turn direction and it ends somewhere else.'];
    if (lv === 2) return ['"drive forward" (with no distance), then "wait until Bumper pressed?", then "stop driving".', `Then "drive reverse for ${p.R} mm"${p.turn ? ` and "turn ${p.turn} for 90 degrees"` : ''}.`, 'Why: the wall moves, so a fixed distance only works once. Waiting for the Bumper works wherever the wall is.'];
    if (lv === 3) return p.kind === 'nth'
      ? ['Make a variable called count. Set it to 0. Then "drive forward".', 'Repeat until count = ' + p.N + ': wait until the Color sensor sees a dark line (or brightness is low), change count by 1, and if count is still less than ' + p.N + ', wait until it sees white again.', '"stop driving".', 'Why: the lines move, so you have to count them. Waiting for white again stops one line from being counted twice.']
      : ['Make a variable called count. Set it to 0. Then "drive forward".', 'Repeat until Bumper pressed: if the Color sensor sees a dark line, change count by 1, then wait until it sees white (or the Bumper is pressed).', '"stop driving", then "print count".', 'Why: every pattern has a different number of lines, so the program must count while it drives.'];
    return ['"drive forward", "wait until Color detects ' + p.a + '? or Color detects ' + p.b + '?", then "stop driving".', `if Color detects ${p.a}? then turn ${p.aDir} 90 degrees, else turn ${other(p.aDir)} 90 degrees.`, `"drive forward", "wait until Bumper pressed?", "stop driving", "drive reverse for ${p.D} mm".`, 'Why: the sign changes, so the robot has to decide with an if / else. The walls move, so it waits for the Bumper.'];
  }

  /* ---- result code: same layout as the Pre-Engineering practical codes, kind 3, prefix RP, format 2.
     Each task is 2 bytes: level + version + right?, then best check score + checks used + moved on early. ---- */
  const B32 = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
  function toB32(bytes) { let bits = 0, val = 0, out = ''; for (const b of bytes) { val = (val << 8) | b; bits += 8; while (bits >= 5) { out += B32[(val >>> (bits - 5)) & 31]; bits -= 5; } val &= 0xff; } if (bits > 0) out += B32[(val << (5 - bits)) & 31]; return out; }
  function fromB32(s) { let bits = 0, val = 0; const out = []; for (const ch of s) { const v = B32.indexOf(ch); if (v < 0) return null; val = (val << 5) | v; bits += 5; if (bits >= 8) { out.push((val >>> (bits - 8)) & 255); bits -= 8; } val &= 0xff; } return out; }
  function hash32(str) { let h = 0x811c9dc5; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193); } return h >>> 0; }
  const EPOCH = Date.UTC(2026, 0, 1) / 60000, SECRET = 'pe-practical-2026-q7', KIND = 3, FORMAT = 2;
  // st: {name, period, start, end, leaves, attempt, tasks:[{lv, v, best, checks:[...], ok, early}]}
  function encode(st) {
    const name = Array.from(new TextEncoder().encode(String(st.name).slice(0, 40)));
    const by = [FORMAT, KIND];
    const m = Math.max(0, Math.round(st.start / 60000 - EPOCH));
    by.push((m >>> 24) & 255, (m >>> 16) & 255, (m >>> 8) & 255, m & 255);
    by.push(Math.min(255, Math.round((st.end - st.start) / 60000)), st.period & 255, Math.min(255, st.leaves || 0), Math.min(255, st.attempt || 1));
    const tasks = st.tasks.filter(t => t.done).slice(0, 20);
    by.push(Math.round(score(tasks) * 10), tasks.length);
    for (const t of tasks) by.push((t.lv & 7) | ((t.v & 15) << 3) | (t.ok ? 128 : 0), (t.best & 7) | ((t.checks.length & 7) << 3) | (t.early ? 64 : 0));
    by.push(name.length, ...name);
    const h = hash32(SECRET + by.join(','));
    by.push((h >>> 16) & 255, (h >>> 8) & 255, h & 255);
    return 'RP' + toB32(by).match(/.{1,5}/g).join('-');
  }
  function decode(code) {
    const raw = String(code).toUpperCase().replace(/^\s*RP/, '').replace(/[^0-9A-Z]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1');
    const by = fromB32(raw);
    if (!by || by.length < 16) return { ok: false };
    let i = 0; const g = () => by[i++];
    const out = { ok: true, valid: true };
    out.version = g(); out.kind = g();
    const mins = ((g() << 24) | (g() << 16) | (g() << 8) | g()) >>> 0;
    out.start = new Date((mins + EPOCH) * 60000);
    out.minutes = g(); out.period = g(); out.leaves = g(); out.attempt = g();
    out.score = g() / 10;
    const n = g(); out.tasks = [];
    for (let k = 0; k < n; k++) { const a = g(), b = g(); out.tasks.push({ lv: a & 7, v: (a >> 3) & 15, ok: !!(a & 128), best: b & 7, nChecks: (b >> 3) & 7, early: !!(b & 64) }); }
    const nl = g(); out.name = new TextDecoder().decode(new Uint8Array(by.slice(i, i + nl))); i += nl;
    const h = hash32(SECRET + by.slice(0, i).join(','));
    const chk = [(h >>> 16) & 255, (h >>> 8) & 255, h & 255];
    if (by.length < i + 3 || chk.some((c, k) => c !== by[i + k]) || out.version !== FORMAT || out.kind !== KIND) out.valid = false;
    if (Math.abs(score(out.tasks) - out.score) > 0.051) out.valid = false;
    return out;
  }
  G.RFINAL = { V, LEVEL_NAMES, describe, other, howTo, estimate, spread, score, nextLevel, finished, pickVersion, MIN_TASKS, MAX_TASKS, encode, decode, hash32 };
})(typeof window !== 'undefined' ? window : globalThis);
