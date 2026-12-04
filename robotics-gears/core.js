/* Final exam engine shared by final-exam.html and final-exam-results.html.
   Adaptive scoring: each answer updates a probability curve over ability 0-4
   (a simple item-response model). The next question is one level harder after
   a right answer and one level easier after a wrong one (or stays put at the ends),
   picking the level closest to the current estimate. */
(function (G) {
  'use strict';
  const PARTS = [
    { key: 'g', name: 'Gears' },
    { key: 's', name: 'SolidWorks' },
    { key: 'e', name: 'Basic Electricity' }
  ];
  const LEVEL_B = [0, 0.5, 1.5, 2.5, 3.5]; // difficulty of level 1-4 questions on the 0-4 scale
  const A = 1.7, C = 0.22;               // discrimination, guessing floor (4 choices)
  const GRID = []; for (let t = -1; t <= 5.0001; t += 0.05) GRID.push(+t.toFixed(2));

  function pc(t, b, c = C) { return c + (1 - c) / (1 + Math.exp(-A * (t - b))); }
  function posterior(resp, c = C) {
    let w = GRID.map(() => 1);
    for (const r of resp) {
      const b = LEVEL_B[r.lv];
      w = w.map((x, i) => x * (r.ok ? pc(GRID[i], b, c) : 1 - pc(GRID[i], b, c)));
    }
    const s = w.reduce((a, b) => a + b, 0);
    return w.map(x => x / s);
  }
  function estimate(resp, c) {
    if (!resp.length) return 2;
    const p = posterior(resp, c); let m = 0;
    p.forEach((x, i) => { m += x * GRID[i]; });
    return m;
  }
  // How sure the estimate is: standard deviation of the ability curve (0-4 scale). Used to stop adaptive practicals.
  function spread(resp, c) {
    const p = posterior(resp, c); let m = 0, v = 0;
    p.forEach((x, i) => { m += x * GRID[i]; }); p.forEach((x, i) => { v += x * (GRID[i] - m) ** 2; });
    return Math.sqrt(v);
  }
  function score(resp, c) { return Math.max(0, Math.min(4, Math.round(estimate(resp, c) * 10) / 10)); }
  function nextLevel(resp, c) {
    if (!resp.length) return 2;
    const last = resp[resp.length - 1], est = estimate(resp, c);
    let lo, hi;
    if (last.ok) { lo = last.lv; hi = Math.min(4, last.lv + 1); } else { lo = Math.max(1, last.lv - 1); hi = last.lv; }
    let best = lo, bd = 1e9;
    for (let L = lo; L <= hi; L++) { const d = Math.abs(LEVEL_B[L] + 0.5 - est); if (d < bd - 1e-9) { bd = d; best = L; } }
    // after a right answer, prefer moving up; after a wrong one, prefer moving down, unless the estimate clearly says stay
    if (last.ok && best === lo && hi > lo && est > LEVEL_B[lo] + 0.5) best = hi;
    if (!last.ok && best === hi && lo < hi && est < LEVEL_B[hi] + 0.5) best = lo;
    return best;
  }

  /* ---------- seeded random ---------- */
  function rng(seed) {
    let a = seed >>> 0;
    const f = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    f.int = (lo, hi) => lo + Math.floor(f() * (hi - lo + 1));
    f.pick = arr => arr[Math.floor(f() * arr.length)];
    f.shuffle = arr => { const b = arr.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(f() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
    return f;
  }
  function hash32(str) { let h = 0x811c9dc5; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193); } return h >>> 0; }

  /* ---------- question bank (stored encoded in final-exam/bank.js) ---------- */
  let BANK = null;
  function loadBank() {
    if (BANK) return BANK;
    const KEY = 'bulldog-gears-volts';
    const bin = atob(G.__FXB);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i) ^ KEY.charCodeAt(i % KEY.length) ^ (i * 7 & 255);
    const src = new TextDecoder().decode(bytes);
    BANK = (new Function(src))();
    BANK.byId = {}; const cnt = {};
    BANK.items.forEach(it => { it.pidx = cnt[it.part] = (cnt[it.part] ?? -1) + 1; BANK.byId[it.id] = it; });
    return BANK;
  }
  // Build the question a student sees: item + seed -> text, svg, shuffled choices, correct index
  // seed for question k of part p, made from the attempt's seed (so a result code can rebuild it)
  function qseed(seed, p, k) { return (hash32(seed + '|' + p + '|' + k) % 2147483646) + 1; }
  function render(item, seed) {
    const r = rng(seed);
    const m = item.make(r);
    const choices = r.shuffle([m.ans].concat(m.wrong.slice(0, 3)));
    return { q: m.q, svg: m.svg || '', choices, correct: choices.indexOf(m.ans), csvg: m.csvg ? choices.map(c => m.csvg[c] || '') : null, why: m.why || '' };
  }
  function pickItem(part, lv, used, r) {
    const B = loadBank();
    const pool = B.items.filter(it => it.part === part);
    const usedSet = new Set(used);
    const tryLv = [lv, lv + 1, lv - 1, lv + 2, lv - 2, lv + 3, lv - 3].filter(L => L >= 1 && L <= 4);
    for (const L of tryLv) {
      const fresh = pool.filter(it => it.lv === L && !usedSet.has(it.id));
      if (fresh.length) return r.pick(fresh);
      if (L === lv) { // reuse a number-generator question with new numbers before changing level
        const gens = pool.filter(it => it.lv === L && it.gen);
        const counts = {}; used.forEach(id => { counts[id] = (counts[id] || 0) + 1; });
        const g2 = gens.filter(it => (counts[it.id] || 0) < 2);
        if (g2.length) return r.pick(g2);
      }
    }
    return r.pick(pool);
  }

  /* ---------- result code ---------- */
  const B32 = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
  function toB32(bytes) { let bits = 0, val = 0, out = ''; for (const b of bytes) { val = (val << 8) | b; bits += 8; while (bits >= 5) { out += B32[(val >>> (bits - 5)) & 31]; bits -= 5; } val &= 0xff; } if (bits > 0) out += B32[(val << (5 - bits)) & 31]; return out; }
  function fromB32(s) { let bits = 0, val = 0; const out = []; for (const ch of s) { const v = B32.indexOf(ch); if (v < 0) return null; val = (val << 5) | v; bits += 5; if (bits >= 8) { out.push((val >>> (bits - 8)) & 255); bits -= 8; } val &= 0xff; } return out; }
  const EPOCH = Date.UTC(2026, 0, 1) / 60000;
  // state.done: {parts:[{key, resp:[{id, lv, ok}]}], name, period, start, end, leaves, attempt}
  function encodeResult(st) {
    const B = loadBank();
    const enc = new TextEncoder();
    const name = Array.from(enc.encode(st.name.slice(0, 40)));
    const by = [B.version & 255];
    const put32 = v => by.push((v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255);
    put32(Math.max(0, Math.round(st.start / 60000 - EPOCH)));
    by.push(Math.min(255, Math.round((st.end - st.start) / 60000)));
    by.push(st.period & 255, Math.min(255, st.leaves), Math.min(255, st.attempt));
    if (B.version >= 2) put32(st.seed >>> 0); // lets the teacher page rebuild each exact question
    for (const p of st.parts) {
      by.push(Math.round(score(p.resp) * 10), p.resp.length);
      for (const r of p.resp) { by.push(B.byId[r.id].pidx & 127 | (r.ok ? 128 : 0)); if (B.version >= 2) by.push((r.a == null ? 255 : r.a) & 255); }
    }
    by.push(name.length, ...name);
    const h = hash32(B.secret + by.join(','));
    by.push((h >>> 16) & 255, (h >>> 8) & 255, h & 255);
    const s = toB32(by);
    return 'FX' + s.match(/.{1,5}/g).join('-');
  }
  function decodeResult(code) {
    const B = loadBank();
    const raw = code.toUpperCase().replace(/^FX/, '').replace(/[^0-9A-Z]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1');
    const by = fromB32(raw);
    if (!by || by.length < 20) return { ok: false, error: 'Code is incomplete' };
    let i = 0; const g = () => by[i++];
    const out = { valid: true };
    out.version = g();
    const mins = ((g() << 24) | (g() << 16) | (g() << 8) | g()) >>> 0;
    out.start = new Date((mins + EPOCH) * 60000);
    out.minutes = g(); out.period = g(); out.leaves = g(); out.attempt = g();
    const v2 = out.version >= 2;
    if (v2) out.seed = ((g() << 24) | (g() << 16) | (g() << 8) | g()) >>> 0;
    out.parts = [];
    PARTS.forEach((P, pi) => {
      const sc = g() / 10, n = g(), resp = [];
      for (let k = 0; k < n; k++) {
        const b = g(), a = v2 ? g() : null; const it = B.items.filter(x => x.part === P.key)[b & 127];
        const r = { ok: !!(b & 128), id: it ? it.id : '?', lv: it ? it.lv : 0, topic: it ? it.topic : '?' };
        if (v2) { r.a = a === 255 ? null : a; r.seed = qseed(out.seed, pi, k); }
        resp.push(r);
      }
      out.parts.push({ key: P.key, name: P.name, score: sc, resp });
    });
    const nl = g(); const nb = by.slice(i, i + nl); i += nl;
    out.name = new TextDecoder().decode(new Uint8Array(nb));
    const body = by.slice(0, i);
    const h = hash32(B.secret + body.join(','));
    const chk = [(h >>> 16) & 255, (h >>> 8) & 255, h & 255];
    if (by.length < i + 3 || chk.some((c, k) => c !== by[i + k])) out.valid = false;
    if (out.version > B.version || out.version < 1) out.valid = false;
    // re-check each part score from its answers
    out.parts.forEach(p => { if (Math.abs(score(p.resp) - p.score) > 0.051) out.valid = false; });
    out.ok = true;
    return out;
  }

  /* ---------- practical result codes (circuit lab, Classroom CAD) ----------
     Same format is produced by Classroom CAD (src/finalcode.js there): keep the two in sync. */
  const PRAC_SECRET = 'pe-practical-2026-q7';
  const PRAC_KINDS = { 1: 'Circuit practical', 2: 'SolidWorks practical' };
  const CIRCUIT_GUESS = 0.05;
  // Circuit practical: measuring tasks (x >= 8) and troubleshooting faults (x < 8) are each scored with the adaptive
  // estimate. Final circuit score = average of the two, or just the one that was given.
  function circuitScore(items) {
    const m = items.filter(it => it.x & 8), f = items.filter(it => !(it.x & 8));
    if (!m.length) return score(f, CIRCUIT_GUESS);
    if (!f.length) return score(m, CIRCUIT_GUESS);
    return Math.round((score(m, CIRCUIT_GUESS) + score(f, CIRCUIT_GUESS)) / 2 * 10) / 10;
  }
  function circuitParts(items) { const m = items.filter(it => it.x & 8), f = items.filter(it => !(it.x & 8)); return { meas: m.length ? score(m, CIRCUIT_GUESS) : null, nMeas: m.length, faults: f.length ? score(f, CIRCUIT_GUESS) : null }; }
  // st: {kind, name, period, start, end, leaves, attempt, score (0-4), items:[{lv, ok, x}]}  x = 0-15 extra (fault # or rubric)
  function encodePractical(st) {
    const name = Array.from(new TextEncoder().encode(String(st.name).slice(0, 40)));
    const by = [1, st.kind & 255];
    const m = Math.max(0, Math.round(st.start / 60000 - EPOCH));
    by.push((m >>> 24) & 255, (m >>> 16) & 255, (m >>> 8) & 255, m & 255);
    by.push(Math.min(255, Math.round((st.end - st.start) / 60000)), st.period & 255, Math.min(255, st.leaves || 0), Math.min(255, st.attempt || 1));
    by.push(Math.round(st.score * 10), st.items.length);
    for (const it of st.items) by.push((it.lv & 7) | ((it.x & 15) << 3) | (it.ok ? 128 : 0));
    by.push(name.length, ...name);
    const h = hash32(PRAC_SECRET + by.join(','));
    by.push((h >>> 16) & 255, (h >>> 8) & 255, h & 255);
    return (st.kind === 2 ? 'CD' : 'CK') + toB32(by).match(/.{1,5}/g).join('-');
  }
  function decodePractical(code) {
    const raw = code.toUpperCase().replace(/^(CK|CD)/, '').replace(/[^0-9A-Z]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1');
    const by = fromB32(raw);
    if (!by || by.length < 16) return { ok: false };
    let i = 0; const g = () => by[i++];
    const out = { ok: true, valid: true, practical: true };
    out.version = g(); out.kind = g(); out.kindName = PRAC_KINDS[out.kind] || '?';
    const mins = ((g() << 24) | (g() << 16) | (g() << 8) | g()) >>> 0;
    out.start = new Date((mins + EPOCH) * 60000);
    out.minutes = g(); out.period = g(); out.leaves = g(); out.attempt = g();
    out.score = g() / 10;
    const n = g(); out.items = [];
    for (let k = 0; k < n; k++) { const b = g(); out.items.push({ lv: b & 7, x: (b >> 3) & 15, ok: !!(b & 128) }); }
    const nl = g(); out.name = new TextDecoder().decode(new Uint8Array(by.slice(i, i + nl))); i += nl;
    const h = hash32(PRAC_SECRET + by.slice(0, i).join(','));
    const chk = [(h >>> 16) & 255, (h >>> 8) & 255, h & 255];
    if (by.length < i + 3 || chk.some((c, k) => c !== by[i + k]) || out.version !== 1) out.valid = false;
    if (out.kind === 1 && Math.abs(circuitScore(out.items) - out.score) > 0.051) out.valid = false;
    if (out.kind === 2 && Math.abs(cadScore(out.items) - out.score) > 0.051) out.valid = false;
    return out;
  }
  // CAD practical: each drawing shows a level (1-4) and its rubric score (x, 0-4).
  // Rubric 4 at level L demonstrates L; 3 -> L-0.5; 2 -> L-1; 1 -> L-2 (never below 0). Score = best shown.
  function cadDemo(lv, r) { return Math.max(0, r >= 4 ? lv : r === 3 ? lv - 0.5 : r === 2 ? lv - 1 : r === 1 ? lv - 2 : 0); }
  // SolidWorks practical (Classroom CAD): parts x = rubric, assemblies x = 8 + rubric. Average of best part and best
  // assembly level shown when there are assembly items; older codes are parts only. Keep in step with Classroom CAD.
  const bestShown = list => list.reduce((m, it) => Math.max(m, cadDemo(it.lv, it.x & 7)), 0);
  function cadScore(items) { const p = items.filter(it => !(it.x & 8)), a = items.filter(it => it.x & 8); return a.length ? Math.round((bestShown(p) + bestShown(a)) / 2 * 10) / 10 : bestShown(p); }
  function cadParts(items) { return { parts: bestShown(items.filter(it => !(it.x & 8))), asm: items.some(it => it.x & 8) ? bestShown(items.filter(it => it.x & 8)) : null }; }
  // Which of the 6 versions of a level (key 'F2', 'A3', ...) a student got. Same as examVariant in Classroom CAD.
  function examVariant(name, start, key) { return hash32(`${String(name).slice(0, 40)}|${Math.max(0, Math.round(+start / 60000 - EPOCH))}|${key}`) % 6 + 1; }
  // 4-digit start code for a given date (YYYY-MM-DD), changes daily
  function startCode(dateStr) { const B = loadBank(); return String(hash32(B.secret + '|start|' + dateStr) % 9000 + 1000); }
  function today(d = new Date()) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }

  /* ---------- send results to Mr. Brown's Google Sheet (Apps Script web app) ----------
     Each finished exam posts one row. Unsent rows wait in this browser and are retried, so a dropped
     connection loses nothing. The code is still shown as a backup. Same as sheet.js in Classroom CAD. */
  const SHEET_URL = ''; // paste the Apps Script web app address (ends in /exec); empty = don't send
  const SQ = 'fx-sheet-queue', SS = 'fx-sheet-sent';
  const lsGet = (k, d) => { try { return JSON.parse(localStorage.getItem(k) || 'null') || d; } catch (e) { return d; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  async function postRow(row) {
    const r = await fetch(SHEET_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(row) });
    const j = await r.json();
    if (!j.ok) throw new Error(j.error || 'not saved');
  }
  let flushing = null;
  function flushResults() {
    if (!SHEET_URL || flushing) return flushing || Promise.resolve();
    flushing = (async () => {
      for (const row of lsGet(SQ, [])) {
        try {
          await postRow(row);
          lsSet(SQ, lsGet(SQ, []).filter(x => x.code !== row.code));
          lsSet(SS, lsGet(SS, []).concat(row.code).slice(-50));
        } catch (e) { /* stays in the queue */ }
      }
    })().finally(() => { flushing = null; });
    return flushing;
  }
  // row: {exam, name, period, score, details, attempt, minutes, start, code}
  function queueResult(row) {
    if (!SHEET_URL || !row || !row.code || lsGet(SS, []).includes(row.code)) return;
    const q = lsGet(SQ, []).filter(x => x.code !== row.code);
    q.push(Object.assign({}, row, { start: row.start ? new Date(row.start).toISOString() : '', page: location.href.split('?')[0] }));
    lsSet(SQ, q);
  }
  // Show "sent" / "sending" in el for this code, retrying every 20 s until it is in the Sheet.
  function watchResult(code, el, msgs) {
    const M = Object.assign({ sent: '✓ Your result was sent to Mr. Brown. Keep the code below as a backup.', wait: 'Sending your result to Mr. Brown… If this does not change to ✓, turn in the code below.' }, msgs || {});
    if (!SHEET_URL || !el) { if (el) el.hidden = true; return; }
    const show = () => { const ok = lsGet(SS, []).includes(code); el.hidden = false; el.textContent = ok ? M.sent : M.wait; el.className = (el.className.replace(/\s*sheet-(ok|wait)/g, '') + (ok ? ' sheet-ok' : ' sheet-wait')).trim(); return ok; };
    if (show()) return;
    const tick = () => flushResults().then(() => { if (!show()) setTimeout(tick, 20000); });
    tick();
  }
  if (typeof window !== 'undefined' && window.localStorage) setTimeout(flushResults, 1500); // anything left from before

  G.FX = { qseed, PARTS, spread, circuitScore, circuitParts, LEVEL_B, estimate, score, nextLevel, encodePractical, decodePractical, cadScore, cadDemo, cadParts, examVariant, SHEET_URL, queueResult, flushResults, watchResult, CIRCUIT_GUESS, PRAC_KINDS, rng, hash32, loadBank, render, pickItem, encodeResult, decodeResult, startCode, today };
})(typeof window !== 'undefined' ? window : globalThis);
