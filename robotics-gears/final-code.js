/* Robotics Gears Final: adaptive rules and the turn-in code. Shared by gears-final.html and gears-final-results.html.
   Needs robotics-gears/bank.js and robotics-gears/core.js first (RGEARS, FX).
   Code: prefix RG, same style as the programming final's RP codes. Keep the bank's item order stable once students
   have taken the final: the code stores each question as its place in the bank. */
(function (G) {
  'use strict';
  const FX = G.FX, ITEMS = G.RGEARS.items;
  // Keep asking until the 0-4 level is clear (Jason 2026-12-12). Simulated: 6-13 questions, right level ~97% of the time.
  const MIN_Q = 6, MAX_Q = 20, SURE = 0.5;
  const finished = resp => resp.length >= MAX_Q || (resp.length >= MIN_Q && FX.spread(resp) <= SURE);
  const idx = id => ITEMS.findIndex(it => it.id === id);
  const B32 = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
  function toB32(bytes) { let bits = 0, val = 0, out = ''; for (const b of bytes) { val = (val << 8) | b; bits += 8; while (bits >= 5) { out += B32[(val >>> (bits - 5)) & 31]; bits -= 5; } val &= 0xff; } if (bits > 0) out += B32[(val << (5 - bits)) & 31]; return out; }
  function fromB32(s) { let bits = 0, val = 0; const out = []; for (const ch of s) { const v = B32.indexOf(ch); if (v < 0) return null; val = (val << 5) | v; bits += 5; if (bits >= 8) { out.push((val >>> (bits - 8)) & 255); bits -= 8; } val &= 0xff; } return out; }
  const EPOCH = Date.UTC(2026, 0, 1) / 60000, SECRET = 'robotics-gears-final-2026', FORMAT = 1, KIND = 4;
  // st: {name, period, start, end, leaves, attempt, resp:[{id, lv, ok}]}
  function encode(st) {
    const name = Array.from(new TextEncoder().encode(String(st.name).slice(0, 40)));
    const by = [FORMAT, KIND];
    const m = Math.max(0, Math.round(st.start / 60000 - EPOCH));
    by.push((m >>> 24) & 255, (m >>> 16) & 255, (m >>> 8) & 255, m & 255);
    by.push(Math.min(255, Math.round((st.end - st.start) / 60000)), st.period & 255, Math.min(255, st.leaves || 0), Math.min(255, st.attempt || 1));
    const resp = st.resp.slice(0, 30);
    by.push(Math.round(FX.score(resp) * 10), resp.length);
    for (const r of resp) by.push((idx(r.id) & 127) | (r.ok ? 128 : 0));
    by.push(name.length, ...name);
    const h = FX.hash32(SECRET + by.join(','));
    by.push((h >>> 16) & 255, (h >>> 8) & 255, h & 255);
    return 'RG' + toB32(by).match(/.{1,5}/g).join('-');
  }
  function decode(code) {
    const raw = String(code).toUpperCase().replace(/^\s*RG/, '').replace(/[^0-9A-Z]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1');
    const by = fromB32(raw);
    if (!by || by.length < 16) return { ok: false };
    let i = 0; const g = () => by[i++];
    const out = { ok: true, valid: true };
    out.version = g(); out.kind = g();
    const mins = ((g() << 24) | (g() << 16) | (g() << 8) | g()) >>> 0;
    out.start = new Date((mins + EPOCH) * 60000);
    out.minutes = g(); out.period = g(); out.leaves = g(); out.attempt = g();
    out.score = g() / 10;
    const n = g(); out.resp = [];
    for (let k = 0; k < n; k++) { const b = g(), it = ITEMS[b & 127]; out.resp.push({ ok: !!(b & 128), id: it ? it.id : '?', lv: it ? it.lv : 0, topic: it ? it.topic : '?' }); }
    const nl = g(); out.name = new TextDecoder().decode(new Uint8Array(by.slice(i, i + nl))); i += nl;
    const h = FX.hash32(SECRET + by.slice(0, i).join(','));
    const chk = [(h >>> 16) & 255, (h >>> 8) & 255, h & 255];
    if (by.length < i + 3 || chk.some((c, k) => c !== by[i + k]) || out.version !== FORMAT || out.kind !== KIND) out.valid = false;
    if (out.resp.some(r => r.lv === 0) || Math.abs(FX.score(out.resp) - out.score) > 0.051) out.valid = false;
    return out;
  }
  G.GFINAL = { MIN_Q, MAX_Q, SURE, finished, encode, decode };
})(typeof window !== 'undefined' ? window : globalThis);
