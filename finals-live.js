/* Live tracker for the finals results pages (programming-final-results.html, gears-final-results.html).
   Reads the Finals tab of the teacher's score sheet every 10 seconds (GET ?action=finals&key=<teacher key>),
   and shows each student's progress question by question. The sheet link comes from the page's "Student links"
   box (#sheetIn); the teacher key (score sheet Settings tab, cell B3) is kept only in this browser (rfs.tkey).
   LIVE.init({exam, mount})  exam: 'Programming' | 'Gears'
   LIVE.find(name)            the newest live row for a student name (for the backup codes)
   LIVE.saveCode(row)         puts a backup code in the sheet as Done (replaces that student's Working row) */
(function (G) {
  'use strict';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const valid = u => /^https:\/\/script\.google\.com\/(a\/macros\/[\w.-]+|macros)\/s\/[\w-]+\/exec$/.test(String(u).trim());
  const ld = (k, d) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } };
  const sv = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  let EXAM = '', ROWS = [], timer = null, last = 0, mount = null, onChange = () => {};
  const url = () => { const el = document.getElementById('sheetIn'); const u = el ? el.value.trim() : ''; return valid(u) ? u : ''; };
  const sameDay = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
  const norm = s => String(s || '').toLowerCase().replace(/[^a-z]/g, '');
  function ago(iso) {
    const s = Math.max(0, Math.round((Date.now() - new Date(iso)) / 1000));
    return s < 60 ? `${s} s ago` : s < 3600 ? `${Math.round(s / 60)} min ago` : new Date(iso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  }
  function chips(sofar) {
    return String(sofar || '').split(/\s+/).filter(Boolean).map((t, i) => {
      const ok = t.includes('✓');
      return `<span title="${i + 1}: ${ok ? 'right' : 'not right'}" style="display:inline-block;padding:1px 6px;margin:1px;border-radius:9px;font-size:.78rem;font-weight:700;background:${ok ? '#c8ecd4' : '#fbdcc8'};color:#15192a">${i + 1}·${esc(t)}</span>`;
    }).join('');
  }
  // names can be "First Last" or "Last, First"
  function nameParts(n) {
    n = String(n || '').trim();
    if (n.includes(',')) { const [l, f] = n.split(','); return { first: f.trim(), last: l.trim() }; }
    const w = n.split(/\s+/); return { first: w[0] || '', last: w.length > 1 ? w[w.length - 1] : '' };
  }
  // how far along: done = all the way, then by number of answers so far
  const answered = r => String(r.sofar || '').split(/\s+/).filter(Boolean).length;
  const cmpTxt = (x, y) => String(x).localeCompare(String(y), undefined, { sensitivity: 'base' });
  const byFirst = (a, b) => { const x = nameParts(a.name), y = nameParts(b.name); return cmpTxt(x.first, y.first) || cmpTxt(x.last, y.last); };
  const byLast = (a, b) => { const x = nameParts(a.name), y = nameParts(b.name); return cmpTxt(x.last, y.last) || cmpTxt(x.first, y.first); };
  const progress = (a, b) => (a.status === 'Done') - (b.status === 'Done') || answered(a) - answered(b);
  const SORTS = {
    working: (a, b) => (a.status === 'Done') - (b.status === 'Done') || cmpTxt(a.period, b.period) || cmpTxt(a.name, b.name),
    first: byFirst,
    last: byLast,
    least: (a, b) => progress(a, b) || byLast(a, b),
    most: (a, b) => progress(b, a) || byLast(a, b),
  };
  function render() {
    if (!mount) return;
    const key = ld('rfs.tkey', '');
    const per = (document.getElementById('livePer') || {}).value || '', today = (document.getElementById('liveToday') || { checked: true }).checked;
    let rows = ROWS.filter(r => r.exam === EXAM && (!per || String(r.period) === per) && (!today || (r.start || r.updated) && sameDay(new Date(r.start || r.updated), new Date())));
    const by = (document.getElementById('liveSort') || {}).value || 'working';
    sv('rfs.livesort', by);
    rows.sort(SORTS[by] || SORTS.working);
    const working = rows.filter(r => r.status !== 'Done').length;
    const periods = [...new Set(ROWS.filter(r => r.exam === EXAM).map(r => String(r.period)).filter(Boolean))].sort();
    const head = document.getElementById('liveHead');
    if (head) head.innerHTML = !url() ? '<span class="bad">Paste your score sheet link in the Student links box below first.</span>'
      : !key ? '<span class="bad">Type your teacher key to start.</span>'
      : `<b>${working}</b> working · <b>${rows.length - working}</b> done · updated ${last ? ago(new Date(last).toISOString()) : 'never'}`;
    const ps = document.getElementById('livePer');
    if (ps && ps.options.length !== periods.length + 1) ps.innerHTML = '<option value="">All periods</option>' + periods.map(p => `<option value="${esc(p)}">Period ${esc(p)}</option>`).join('');
    if (ps) ps.value = per;
    document.getElementById('liveRows').innerHTML = rows.length ? rows.map(r => {
      const done = r.status === 'Done';
      return `<tr style="background:${done ? 'color-mix(in srgb,#2f9d57 12%,transparent)' : 'color-mix(in srgb,#e0a400 12%,transparent)'}">
        <td><b>${esc(r.name)}</b>${r.attempt > 1 ? `<br><span class="muted small">attempt ${esc(r.attempt)}</span>` : ''}</td><td>${esc(r.period)}</td>
        <td><b>${done ? '✓ Done' : 'Working'}</b><br><span class="small">${esc(r.now)}</span></td>
        <td>${chips(r.sofar) || '<span class="muted small">no answers yet</span>'}</td>
        <td>${done ? `<span class="score">${esc(r.grade)}</span><br><span class="muted small">exact ${esc(r.exact)} · code ${r.check === 'OK' ? '<span class="good">OK</span>' : `<span class="bad">${esc(r.check || '?')}</span>`}</span>` : ''}</td>
        <td class="small">${r.minutes !== '' ? esc(r.minutes) + ' min' : ''}${r.leaves ? `<br>left the page ${esc(r.leaves)}×` : ''}<br><span class="muted">${esc(ago(r.updated))}</span></td></tr>`;
    }).join('') : `<tr><td colspan="6" class="muted">No ${EXAM.toLowerCase()} final rows${today ? ' today' : ''} yet.</td></tr>`;
    onChange();
  }
  async function poll() {
    clearTimeout(timer);
    const u = url(), key = ld('rfs.tkey', ''), err = document.getElementById('liveErr');
    if (u && key) {
      try {
        const j = await (await fetch(`${u}?action=finals&key=${encodeURIComponent(key)}`)).json();
        if (!j.ok) throw new Error(j.error || 'The score sheet said no.');
        ROWS = j.rows || []; last = Date.now(); err.textContent = '';
      } catch (e) {
        err.textContent = /teacher key/i.test(e.message) ? e.message
          : 'Could not read the score sheet: ' + e.message + '. Did you paste the new script and deploy a New version? It keeps trying.';
      }
    }
    render();
    timer = setTimeout(poll, 10000);
  }
  function init(opts) {
    EXAM = opts.exam; mount = opts.mount; onChange = opts.onChange || onChange;
    mount.innerHTML = `
    <h2>Live tracker</h2>
    <p class="muted small">Each student's row updates after every ${EXAM === 'Gears' ? 'question' : 'task and check'} (it reads your score sheet's Finals tab every 10 seconds). Green = done, with the grade. Each colored bubble is one ${EXAM === 'Gears' ? 'question' : 'task'}: its level and ✓ right or ✗ not right.</p>
    <div class="btns"><label class="small" style="display:flex;gap:6px;align-items:center">Teacher key <input id="liveKey" type="password" autocomplete="off" placeholder="Settings tab, cell B3" style="font:inherit;padding:6px 8px;border:2px solid var(--line);border-radius:8px;background:var(--bg);color:var(--ink);width:180px"></label>
      <select id="livePer" style="font:inherit;padding:6px 8px;border:2px solid var(--line);border-radius:8px;background:var(--bg);color:var(--ink)"><option value="">All periods</option></select>
      <label class="small" style="display:flex;gap:6px;align-items:center">Sort by <select id="liveSort" style="font:inherit;padding:6px 8px;border:2px solid var(--line);border-radius:8px;background:var(--bg);color:var(--ink)">
        <option value="working">Still working first</option><option value="first">First name</option><option value="last">Last name</option>
        <option value="least">Progress: least first</option><option value="most">Progress: most first</option></select></label>
      <label class="small" style="display:flex;gap:6px;align-items:center"><input id="liveToday" type="checkbox" checked> Today only</label>
      <button type="button" class="secondary" id="liveNow">Refresh now</button></div>
    <p class="small" id="liveHead"></p><p class="small bad" id="liveErr"></p>
    <div class="tablewrap"><table><thead><tr><th>Name</th><th>Period</th><th>Status</th><th>Progress</th><th>Grade</th><th>Time</th></tr></thead><tbody id="liveRows"></tbody></table></div>`;
    const k = document.getElementById('liveKey'); k.value = ld('rfs.tkey', '');
    k.addEventListener('change', () => { sv('rfs.tkey', k.value.trim()); poll(); });
    const so = document.getElementById('liveSort'); so.value = SORTS[ld('rfs.livesort', 'working')] ? ld('rfs.livesort', 'working') : 'working';
    so.addEventListener('change', render);
    document.getElementById('livePer').addEventListener('change', render);
    document.getElementById('liveToday').addEventListener('change', render);
    document.getElementById('liveNow').onclick = poll;
    const si = document.getElementById('sheetIn'); if (si) si.addEventListener('change', () => { if (valid(si.value)) sv('rfs.sheet', si.value.trim()); poll(); });
    poll();
  }
  // the newest row for this student in this exam (names match without spaces, commas or case)
  function find(name) { const n = norm(name); return ROWS.filter(r => r.exam === EXAM && norm(r.name) === n).sort((a, b) => new Date(b.updated) - new Date(a.updated))[0] || null; }
  async function saveCode(row) {
    const u = url(); if (!u) throw new Error('Paste your score sheet link first.');
    const cur = find(row.name), id = cur && cur.status !== 'Done' ? cur.id : 'code-' + Date.now().toString(36);
    const j = await (await fetch(u, { method: 'POST', body: JSON.stringify(Object.assign({ action: 'final', id, exam: EXAM, status: 'Done', now: 'Finished (entered from the backup code)' }, row)) })).json();
    if (!j.ok) throw new Error(j.error || 'The score sheet said no.');
    await poll();
  }
  G.LIVE = { init, find, saveCode, poll };
})(typeof window !== 'undefined' ? window : globalThis);
