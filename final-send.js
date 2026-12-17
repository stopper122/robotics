/* Sends a final's live progress and result to the teacher's score sheet (Finals tab), so the teacher can watch
   students work and see each grade arrive. Used by the Programming Final (robot-final/final.js) and the Gears Final.
   The sheet link comes from the student link (?sheet=...) or the one this computer already has from the Robot Field Sim.
   Every update waits in this browser until the sheet says it got it, so a dropped connection loses nothing.
   The turn-in code is still shown as a backup. Nothing about students is stored on the website itself.
   FSEND.update(row)  row: {id, exam, name, period, studentId, status: 'Working'|'Done', now, sofar, grade, exact, start, minutes, leaves, attempt, result}
   FSEND.watch(el, id)  shows "sent" / "sending" for a finished final in el
   FSEND.check(exam, name, studentId)  asks the sheet if this student already started this final (on any computer).
     Resolves {taken, status} or null when it can't tell (no sheet link, offline, or an older sheet script). */
(function (G) {
  'use strict';
  const QK = 'finals-send-queue', SK = 'finals-sent';
  const valid = u => typeof u === 'string' && /^https:\/\/script\.google\.com\/(a\/macros\/[\w.-]+|macros)\/s\/[\w-]+\/exec$/.test(u.trim());
  const ld = (k, d) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } };
  const sv = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  try { const u = new URLSearchParams(location.search).get('sheet'); if (valid(u)) sv('rfs.sheet', u.trim()); } catch (e) {}
  function fsUrl() {
    const a = ld('rfs.sheet', '');
    if (valid(a)) return a.trim();
    try { if (typeof sheetUrl === 'function') { const b = sheetUrl(); if (valid(b)) return b.trim(); } } catch (e) {}   // the sim's Teacher settings
    return '';
  }
  let flushing = null, timer = null;
  function flush() {
    const url = fsUrl();
    if (!url || flushing) return flushing || Promise.resolve();
    flushing = (async () => {
      const q = ld(QK, {});
      for (const id of Object.keys(q)) {
        const row = q[id];
        try {
          const r = await fetch(url, { method: 'POST', body: JSON.stringify(Object.assign({ action: 'final' }, row)) });   // plain text: no CORS preflight
          const j = await r.json();
          if (!j.ok) throw new Error(j.error || 'not saved');
          const now = ld(QK, {});
          if (now[id] && now[id].seq === row.seq) { delete now[id]; sv(QK, now); }   // a newer update waits its turn
          if (row.status === 'Done') sv(SK, ld(SK, []).concat(id).slice(-50));
        } catch (e) { /* stays in the queue */ }
      }
    })().finally(() => {
      flushing = null;
      clearTimeout(timer);
      if (Object.keys(ld(QK, {})).length) timer = setTimeout(flush, 15000);
    });
    return flushing;
  }
  function update(row) {
    if (!row || !row.id || !fsUrl()) return;
    const q = ld(QK, {}), old = q[row.id];
    if (old && old.status === 'Done' && row.status !== 'Done') return;
    q[row.id] = Object.assign({}, row, { seq: Date.now() + Math.random() });
    sv(QK, q);
    flush();
  }
  const sent = id => ld(SK, []).includes(id);
  // one try per student, not just per computer (Jason 2026-12-15): the sheet already has a row for every final started
  async function check(exam, name, studentId) {
    const url = fsUrl();
    if (!url) return null;
    try {
      const ctl = typeof AbortController === 'function' ? new AbortController() : null;
      const t = setTimeout(() => ctl && ctl.abort(), 8000);
      const r = await fetch(url, { method: 'POST', body: JSON.stringify({ action: 'final-check', exam, name, studentId }), signal: ctl ? ctl.signal : undefined });
      clearTimeout(t);
      const j = await r.json();
      return j && j.ok && typeof j.taken === 'boolean' ? { taken: j.taken, status: String(j.status || '') } : null;
    } catch (e) { return null; }
  }
  function watch(el, id) {
    if (!el) return;
    if (!fsUrl()) { el.hidden = true; return; }
    const show = () => {
      const ok = sent(id);
      el.hidden = false;
      el.textContent = ok ? '✓ Your score was sent to Mr. Brown. Keep the code below as a backup.' : 'Sending your score to Mr. Brown… If this does not change to ✓, turn in the code below.';
      el.style.color = ok ? 'var(--ok, #1d7a3e)' : '';
      el.style.fontWeight = '700';
      return ok;
    };
    if (show()) return;
    const tick = () => flush().then(() => { if (!show()) setTimeout(tick, 5000); });
    tick();
  }
  setTimeout(flush, 1500);   // anything left from before
  G.FSEND = { update, watch, sheetUrl: fsUrl, flush, sent, check };
})(typeof window !== 'undefined' ? window : globalThis);
