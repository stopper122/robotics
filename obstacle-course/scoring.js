/* Obstacle course scoring rules. Shared by the student leaderboard, the teacher page and the tests.
   Pure functions only: no Firebase, no page code. Times are whole milliseconds (integers) so that
   equal times are exactly equal. */

export const PENALTIES = [
  { key: 'bumped',  label: 'Bumped obstacle',      short: 'Bumped',       sec: 3 },
  { key: 'moved',   label: 'Moved obstacle',       short: 'Moved',        sec: 5 },
  { key: 'knocked', label: 'Knocked-over obstacle', short: 'Knocked over', sec: 7 },
  { key: 'resets',  label: 'Hand reset',           short: 'Hand reset',   sec: 15 }
];
export const PENALTY_SEC = Object.fromEntries(PENALTIES.map(p => [p.key, p.sec]));
// A collision can be upgraded along this chain. Its one event keeps only its highest penalty.
export const COLLISION_ORDER = ['bumped', 'moved', 'knocked'];
export const MAX_GRADE = 4;
export const MAX_COUNT = 99;
export const MAX_GATE_MS = 60 * 60 * 1000; // under 1 hour

/* ---------- time entry ---------- */
// Accepts 52.36, 52, 1:12.36, 1:12, 0:52.4 (and a comma for the decimal point).
// Returns { ms } or { error } with a short reason a teacher can act on.
export function parseTime(input) {
  const s = String(input == null ? '' : input).trim().replace(',', '.');
  if (!s) return { error: 'Type the time from the gates.' };
  let m = s.match(/^(\d{1,3})(?:\.(\d{1,3}))?$/);
  let ms;
  if (m) {
    ms = Number(m[1]) * 1000 + fracMs(m[2]);
  } else if ((m = s.match(/^(\d{1,2}):(\d{1,2})(?:\.(\d{1,3}))?$/))) {
    const sec = Number(m[2]);
    if (m[2].length !== 2) return { error: 'After the ":" use 2 digits for seconds, like 1:05.20.' };
    if (sec >= 60) return { error: 'Seconds after the ":" must be under 60.' };
    ms = Number(m[1]) * 60000 + sec * 1000 + fracMs(m[3]);
  } else {
    return { error: 'Use seconds like 52.36 or minutes:seconds like 1:12.36.' };
  }
  if (!(ms > 0)) return { error: 'The time must be more than 0.' };
  if (ms >= MAX_GATE_MS) return { error: 'The time must be under 60 minutes.' };
  return { ms };
}
function fracMs(f) { return f ? Math.round(Number('0.' + f) * 1000) : 0; }

// 52360 -> "52.36", 72360 -> "72.36". Shows 3 decimals only when the time has a thousandth.
export function fmtSec(ms) {
  if (ms == null || !isFinite(ms)) return '—';
  return (ms % 10 === 0) ? (ms / 1000).toFixed(2) : (ms / 1000).toFixed(3);
}
// 72360 -> "1:12.36"
export function fmtClock(ms) {
  if (ms == null || !isFinite(ms)) return '—';
  const min = Math.floor(ms / 60000), rest = ms - min * 60000;
  const sec = fmtSec(rest);
  return min + ':' + (rest < 10000 ? '0' : '') + sec;
}
// "52.36 s" or "72.36 s (1:12.36)"
export function fmtTime(ms) {
  if (ms == null || !isFinite(ms)) return '—';
  return fmtSec(ms) + ' s' + (ms >= 60000 ? ' (' + fmtClock(ms) + ')' : '');
}

/* ---------- penalties ---------- */
export function emptyCounts() { return { bumped: 0, moved: 0, knocked: 0, resets: 0 }; }
export function cleanCounts(c) {
  const o = emptyCounts();
  for (const k of Object.keys(o)) {
    const v = Math.floor(Number(c && c[k]) || 0);
    o[k] = Math.max(0, Math.min(MAX_COUNT, v));
  }
  return o;
}
export function penaltySeconds(c) {
  c = cleanCounts(c);
  return PENALTIES.reduce((t, p) => t + c[p.key] * p.sec, 0);
}
export function adjustedMs(gateMs, counts) { return gateMs + penaltySeconds(counts) * 1000; }

/* A live run keeps a list of penalty events, newest last: [{ id, type }]. One collision = one event,
   so upgrading a bump to "moved" or "knocked over" changes that event instead of adding a new one. */
let evSeq = 0;
export function newEvent(type) { return { id: 'e' + Date.now().toString(36) + (evSeq++).toString(36), type }; }
export function countsFromEvents(events) {
  const c = emptyCounts();
  for (const e of events || []) if (c[e.type] != null) c[e.type]++;
  return c;
}
export function addEvent(events, type) {
  if (PENALTY_SEC[type] == null) return events;
  if (countsFromEvents(events)[type] >= MAX_COUNT) return events;
  return [...events, newEvent(type)];
}
export function undoLast(events) { return events.slice(0, -1); }
// Upgrade one collision (by id) to a higher level. Never lowers it and never touches hand resets.
export function upgradeEvent(events, id, toType) {
  const to = COLLISION_ORDER.indexOf(toType);
  return events.map(e => {
    if (e.id !== id) return e;
    const from = COLLISION_ORDER.indexOf(e.type);
    if (from < 0 || to <= from) return e;
    return { ...e, type: toType };
  });
}
// The newest collision (not a hand reset) that can still go up, or null.
export function lastUpgradable(events) {
  for (let i = events.length - 1; i >= 0; i--) {
    const e = events[i];
    if (e.type === 'resets') continue;
    return e.type === 'knocked' ? null : e;
  }
  return null;
}
// Fix one count by +1 / -1. A minus removes the newest event of that type.
export function changeCount(events, type, delta) {
  if (delta > 0) return addEvent(events, type);
  for (let i = events.length - 1; i >= 0; i--) {
    if (events[i].type === type) return events.slice(0, i).concat(events.slice(i + 1));
  }
  return events;
}

/* ---------- leaderboard and grades ---------- */
/* runs: [{ id, entrantId, status: 'completed'|'dnf', gateMs, bumped, moved, knocked, resets, recordedAt }]
   entrants: [{ id, alias, period, hidden }]
   opts.benchmark: 'all' (fastest in the whole competition, default) or 'period' (fastest in the same period).
   Returns { rows, fastestAll, fastestByPeriod }. Each row:
     { entrant, attempts, completed, dnf, status: 'ranked'|'dnf'|'none', best, bestMs, bestKnocked,
       benchmarkMs, grade (unrounded number; 0 when not attempted; null for DNF only), rank (or null), tied (bool) } */
export function isValidCompleted(r) {
  return r && r.status === 'completed' && Number.isInteger(r.gateMs) && r.gateMs > 0 && r.gateMs < MAX_GATE_MS;
}
export function runAdjustedMs(r) { return adjustedMs(r.gateMs, r); }

// Is run a better than run b? Lower adjusted time first, then fewer knocked-over objects.
function better(a, b) {
  const da = runAdjustedMs(a), db = runAdjustedMs(b);
  if (da !== db) return da < db;
  return (a.knocked || 0) < (b.knocked || 0);
}

export function gradeFor(bestMs, benchmarkMs) {
  if (!(bestMs > 0) || !(benchmarkMs > 0)) return null;
  return Math.min(MAX_GRADE, MAX_GRADE * benchmarkMs / bestMs);
}
export function fmtGrade(g) { return g == null ? '—' : g.toFixed(2); }

export function periodKey(p) { return String(p == null ? '' : p).trim(); }

export function computeBoard(entrants, runs, opts) {
  const mode = opts && opts.benchmark === 'period' ? 'period' : 'all';
  const byId = new Map();
  for (const e of entrants || []) byId.set(e.id, { entrant: e, runs: [] });
  for (const r of runs || []) {
    if (!r || !r.entrantId) continue;
    if (!byId.has(r.entrantId)) byId.set(r.entrantId, { entrant: { id: r.entrantId, alias: '(removed team)', period: '', missing: true }, runs: [] });
    byId.get(r.entrantId).runs.push(r);
  }
  const rows = [];
  for (const { entrant, runs: rs } of byId.values()) {
    if (entrant.hidden && !rs.length) continue;
    let best = null, completed = 0, dnf = 0;
    for (const r of rs) {
      if (isValidCompleted(r)) { completed++; if (!best || better(r, best)) best = r; }
      else if (r.status === 'dnf') dnf++;
    }
    rows.push({
      entrant, attempts: rs.length, completed, dnf,
      status: best ? 'ranked' : (rs.length ? 'dnf' : 'none'),
      best, bestMs: best ? runAdjustedMs(best) : null, bestKnocked: best ? (best.knocked || 0) : null,
      benchmarkMs: null, grade: null, rank: null, tied: false
    });
  }
  // Benchmarks
  let fastestAll = null; const fastestByPeriod = {};
  for (const row of rows) {
    if (row.bestMs == null) continue;
    if (fastestAll == null || row.bestMs < fastestAll) fastestAll = row.bestMs;
    const p = periodKey(row.entrant.period);
    if (fastestByPeriod[p] == null || row.bestMs < fastestByPeriod[p]) fastestByPeriod[p] = row.bestMs;
  }
  // Grades and ranks (ranks are inside the same group the benchmark uses)
  const groupOf = row => mode === 'period' ? periodKey(row.entrant.period) : '*';
  const ranked = rows.filter(r => r.bestMs != null);
  for (const row of ranked) {
    row.benchmarkMs = mode === 'period' ? fastestByPeriod[periodKey(row.entrant.period)] : fastestAll;
    row.grade = gradeFor(row.bestMs, row.benchmarkMs);
    const g = groupOf(row);
    let ahead = 0, same = 0;
    for (const o of ranked) {
      if (o === row || groupOf(o) !== g) continue;
      if (o.bestMs < row.bestMs || (o.bestMs === row.bestMs && o.bestKnocked < row.bestKnocked)) ahead++;
      else if (o.bestMs === row.bestMs && o.bestKnocked === row.bestKnocked) same++;
    }
    row.rank = ahead + 1; row.tied = same > 0;
  }
  // Jason's rule (2026-12-09): a student/team with no runs at all gets a 0. A DNF-only team has no grade yet.
  for (const row of rows) if (row.status === 'none') row.grade = 0;
  const order = { ranked: 0, dnf: 1, none: 2 };
  rows.sort((a, b) =>
    order[a.status] - order[b.status] ||
    (a.status === 'ranked' ? (a.bestMs - b.bestMs || a.bestKnocked - b.bestKnocked) : 0) ||
    String(a.entrant.alias || '').localeCompare(String(b.entrant.alias || ''), undefined, { numeric: true, sensitivity: 'base' }));
  return { rows, mode, fastestAll, fastestByPeriod };
}

/* ---------- CSV ---------- */
export function csvCell(v) {
  let s = v == null ? '' : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; // keep spreadsheets from running a cell as a formula
  return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}
export function toCSV(header, rows) {
  return [header, ...rows].map(r => r.map(csvCell).join(',')).join('\r\n') + '\r\n';
}
