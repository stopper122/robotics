/* Robotics Programming Final: the task versions and the result code.
   Shared by robot-field-sim.html?final=1 (robot-final/final.js) and programming-final-results.html.
   Exam versions are 1-6 (picked per student from name + start time); practice versions are 7-9.
   Keep the version tables stable once students have taken the final: the results page reads them to
   say which version each student got. */
(function (G) {
  'use strict';
  const LEVEL_NAMES = { 1: 'Drive the route', 2: 'Stop with a sensor', 3: 'Count with a variable', 4: 'Read the sign' };
  // Level 1: drive a route made of 3 straight parts. first = the first turn; the second turn is the other way.
  // Level 2: kind dist = stop D mm from a wall that moves, then turn; kind bump = drive until the Bumper hits, then back up R mm.
  // Level 3: kind nth = stop on black line N (the lines move); kind count = count the lines to the wall and print it.
  // Level 4: drive to a color sign, turn the way that color says, then stop D mm from the side wall.
  const V = {
    1: {
      1: { first: 'right', A: 600, B: 500, C: 400 }, 2: { first: 'left', A: 500, B: 600, C: 300 }, 3: { first: 'right', A: 700, B: 400, C: 300 },
      4: { first: 'left', A: 400, B: 500, C: 500 }, 5: { first: 'right', A: 500, B: 700, C: 400 }, 6: { first: 'left', A: 700, B: 300, C: 400 },
      7: { first: 'right', A: 400, B: 400, C: 400 }, 8: { first: 'left', A: 600, B: 400, C: 300 }, 9: { first: 'right', A: 300, B: 600, C: 600 },
    },
    2: {
      1: { kind: 'dist', D: 200, turn: 'right' }, 2: { kind: 'bump', R: 300 }, 3: { kind: 'dist', D: 300, turn: 'left' },
      4: { kind: 'bump', R: 200 }, 5: { kind: 'dist', D: 150, turn: 'left' }, 6: { kind: 'bump', R: 400 },
      7: { kind: 'dist', D: 250, turn: 'right' }, 8: { kind: 'bump', R: 250 }, 9: { kind: 'dist', D: 350, turn: 'left' },
    },
    3: {
      1: { kind: 'nth', N: 3 }, 2: { kind: 'count', stop: 'bump' }, 3: { kind: 'nth', N: 2 },
      4: { kind: 'count', stop: 'dist', D: 150 }, 5: { kind: 'nth', N: 4 }, 6: { kind: 'count', stop: 'dist', D: 250 },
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
    if (lv === 2) return p.kind === 'dist' ? `stop ${p.D} mm from the wall, turn ${p.turn}` : `drive till the Bumper hits, back up ${p.R} mm`;
    if (lv === 3) return p.kind === 'nth' ? `stop on line ${p.N}` : `count the lines, print it, stop ${p.stop === 'bump' ? 'at the wall (Bumper)' : p.D + ' mm from the wall'}`;
    return `${p.a} = ${p.aDir}, ${p.b} = ${other(p.aDir)}, stop ${p.D} mm from the wall`;
  }

  /* ---- result code: the same practical-code format as the Pre-Engineering final (final-exam/core.js there),
     kind 3, prefix RP. Items: one per Check, x = that check's score 0-4. ---- */
  const B32 = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
  function toB32(bytes) { let bits = 0, val = 0, out = ''; for (const b of bytes) { val = (val << 8) | b; bits += 8; while (bits >= 5) { out += B32[(val >>> (bits - 5)) & 31]; bits -= 5; } val &= 0xff; } if (bits > 0) out += B32[(val << (5 - bits)) & 31]; return out; }
  function fromB32(s) { let bits = 0, val = 0; const out = []; for (const ch of s) { const v = B32.indexOf(ch); if (v < 0) return null; val = (val << 5) | v; bits += 5; if (bits >= 8) { out.push((val >>> (bits - 8)) & 255); bits -= 8; } val &= 0xff; } return out; }
  function hash32(str) { let h = 0x811c9dc5; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193); } return h >>> 0; }
  const EPOCH = Date.UTC(2026, 0, 1) / 60000, SECRET = 'pe-practical-2026-q7', KIND = 3;
  // which of the 6 exam versions of a level a student gets (same rule as the Pre-Engineering CAD practical)
  function examVariant(name, start, lv) { return hash32(`${String(name).slice(0, 40)}|${Math.max(0, Math.round(+start / 60000 - EPOCH))}|P${lv}`) % 6 + 1; }
  // A check scored r (0-4) on level L shows: r 4 -> L, 3 -> L-0.5, 2 -> L-1, 1 -> L-2. The final score is the best shown.
  function demo(lv, r) { return Math.max(0, r >= 4 ? lv : r === 3 ? lv - 0.5 : r === 2 ? lv - 1 : r === 1 ? lv - 2 : 0); }
  function score(items) { return items.reduce((m, it) => Math.max(m, demo(it.lv, it.x)), 0); }
  // st: {name, period, start, end, leaves, attempt, items:[{lv, x}]}
  function encode(st) {
    const name = Array.from(new TextEncoder().encode(String(st.name).slice(0, 40)));
    const by = [1, KIND];
    const m = Math.max(0, Math.round(st.start / 60000 - EPOCH));
    by.push((m >>> 24) & 255, (m >>> 16) & 255, (m >>> 8) & 255, m & 255);
    by.push(Math.min(255, Math.round((st.end - st.start) / 60000)), st.period & 255, Math.min(255, st.leaves || 0), Math.min(255, st.attempt || 1));
    const items = st.items.slice(0, 60);
    by.push(Math.round(score(items) * 10), items.length);
    for (const it of items) by.push((it.lv & 7) | ((it.x & 15) << 3) | (it.x >= 4 ? 128 : 0));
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
    const n = g(); out.items = [];
    for (let k = 0; k < n; k++) { const b = g(); out.items.push({ lv: b & 7, x: (b >> 3) & 15 }); }
    const nl = g(); out.name = new TextDecoder().decode(new Uint8Array(by.slice(i, i + nl))); i += nl;
    const h = hash32(SECRET + by.slice(0, i).join(','));
    const chk = [(h >>> 16) & 255, (h >>> 8) & 255, h & 255];
    if (by.length < i + 3 || chk.some((c, k) => c !== by[i + k]) || out.version !== 1 || out.kind !== KIND) out.valid = false;
    if (Math.abs(score(out.items) - out.score) > 0.051) out.valid = false;
    return out;
  }
  G.RFINAL = { V, LEVEL_NAMES, describe, other, examVariant, demo, score, encode, decode, hash32 };
})(typeof window !== 'undefined' ? window : globalThis);
