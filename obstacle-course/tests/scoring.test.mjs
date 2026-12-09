// Run: node --test obstacle-course/tests/scoring.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../scoring.js';

const run = (id, entrantId, gate, c = {}, status = 'completed') =>
  ({ id, entrantId, status, gateMs: status === 'dnf' ? null : gate, ...S.emptyCounts(), ...c });
const ent = (id, alias, period = '1') => ({ id, alias, period });
const rowOf = (b, id) => b.rows.find(r => r.entrant.id === id);

test('parseTime: decimals and minutes:seconds', () => {
  assert.equal(S.parseTime('52.36').ms, 52360);
  assert.equal(S.parseTime(' 52 ').ms, 52000);
  assert.equal(S.parseTime('1:12.36').ms, 72360);
  assert.equal(S.parseTime('1:12').ms, 72000);
  assert.equal(S.parseTime('0:52.4').ms, 52400);
  assert.equal(S.parseTime('52,36').ms, 52360);
  assert.equal(S.parseTime('52.365').ms, 52365);
  for (const bad of ['', 'abc', '1:72', '1:5', '0', '0.00', '-5', '1:2:3', '60:00', '52.3651'])
    assert.ok(S.parseTime(bad).error, 'should reject ' + bad);
});

test('formatting', () => {
  assert.equal(S.fmtSec(52360), '52.36');
  assert.equal(S.fmtTime(72360), '72.36 s (1:12.36)');
  assert.equal(S.fmtClock(65050), '1:05.05');
  assert.equal(S.fmtGrade(8 / 3), '2.67');
});

test('penalty seconds and adjusted time', () => {
  const c = { bumped: 2, moved: 1, knocked: 1, resets: 1 };
  assert.equal(S.penaltySeconds(c), 2 * 3 + 5 + 7 + 15);
  assert.equal(S.adjustedMs(52360, c), 52360 + 33000);
});

test('one collision only counts its highest penalty (upgrade, no double count)', () => {
  let ev = S.addEvent([], 'bumped');
  const id = ev[0].id;
  ev = S.upgradeEvent(ev, id, 'moved');
  ev = S.upgradeEvent(ev, id, 'knocked');
  assert.deepEqual(S.countsFromEvents(ev), { bumped: 0, moved: 0, knocked: 1, resets: 0 });
  assert.equal(S.penaltySeconds(S.countsFromEvents(ev)), 7);
  // never downgrade
  ev = S.upgradeEvent(ev, id, 'bumped');
  assert.equal(ev[0].type, 'knocked');
  // separate hits count separately; resets are not upgradable
  ev = S.addEvent(ev, 'bumped'); ev = S.addEvent(ev, 'resets');
  assert.equal(S.lastUpgradable(ev).type, 'bumped');
  assert.equal(S.penaltySeconds(S.countsFromEvents(ev)), 7 + 3 + 15);
});

test('undo last and count corrections', () => {
  let ev = [];
  ev = S.addEvent(ev, 'bumped'); ev = S.addEvent(ev, 'moved'); ev = S.addEvent(ev, 'bumped');
  ev = S.undoLast(ev);
  assert.deepEqual(S.countsFromEvents(ev), { bumped: 1, moved: 1, knocked: 0, resets: 0 });
  ev = S.changeCount(ev, 'moved', -1);
  ev = S.changeCount(ev, 'moved', -1); // already 0: stays 0
  ev = S.changeCount(ev, 'resets', +1);
  assert.deepEqual(S.countsFromEvents(ev), { bumped: 1, moved: 0, knocked: 0, resets: 1 });
  assert.deepEqual(S.undoLast([]), []);
});

test('grade formula: the examples from the spec', () => {
  const ex = [[60, '4.00'], [75, '3.20'], [80, '3.00'], [90, '2.67'], [120, '2.00']];
  for (const [t, g] of ex) assert.equal(S.fmtGrade(S.gradeFor(t * 1000, 60000)), g);
  assert.equal(S.gradeFor(50000, 60000), 4); // capped
  assert.equal(S.gradeFor(60000, null), null); // no benchmark: no divide by zero
  // computed with unrounded values: 4*60/90 = 2.6666..
  assert.ok(Math.abs(S.gradeFor(90000, 60000) - 8 / 3) < 1e-12);
});

test('best completed run is used, not average or latest; all attempts kept', () => {
  const b = S.computeBoard([ent('a', 'Alpha')], [
    run('r1', 'a', 80000), run('r2', 'a', 60000, { bumped: 2 }), run('r3', 'a', 70000), run('r4', 'a', null, {}, 'dnf')
  ]);
  const r = rowOf(b, 'a');
  assert.equal(r.attempts, 4); assert.equal(r.completed, 3); assert.equal(r.dnf, 1);
  assert.equal(r.best.id, 'r2'); assert.equal(r.bestMs, 66000);
  assert.equal(r.grade, 4);
});

test('not attempted vs did not finish; no valid times = benchmark unavailable', () => {
  const b = S.computeBoard([ent('a', 'A'), ent('b', 'B')], [run('r1', 'a', null, {}, 'dnf')]);
  assert.equal(b.fastestAll, null);
  assert.equal(rowOf(b, 'a').status, 'dnf'); assert.equal(rowOf(b, 'a').grade, null);
  assert.equal(rowOf(b, 'b').status, 'none'); assert.equal(rowOf(b, 'b').grade, 0); assert.equal(S.fmtGrade(rowOf(b, 'b').grade), '0.00');
  assert.equal(rowOf(b, 'a').rank, null);
});

test('ranks: ties broken by fewer knocked-over in best run, else shared; equal times equal grades', () => {
  const b = S.computeBoard([ent('a', 'A'), ent('b', 'B'), ent('c', 'C'), ent('d', 'D')], [
    run('1', 'a', 53000, { knocked: 1 }),   // 60.00
    run('2', 'b', 60000),                   // 60.00, 0 knocked -> wins tie
    run('3', 'c', 45000, { resets: 1 }),    // 60.00, 0 knocked -> shares rank with b
    run('4', 'd', 75000)                    // 75.00
  ]);
  assert.equal(rowOf(b, 'b').rank, 1); assert.equal(rowOf(b, 'c').rank, 1);
  assert.ok(rowOf(b, 'b').tied && rowOf(b, 'c').tied);
  assert.equal(rowOf(b, 'a').rank, 3); assert.equal(rowOf(b, 'a').tied, false);
  assert.equal(rowOf(b, 'd').rank, 4);
  for (const id of ['a', 'b', 'c']) assert.equal(rowOf(b, id).grade, 4);
  assert.equal(S.fmtGrade(rowOf(b, 'd').grade), '3.20');
  assert.deepEqual(b.rows.map(r => r.entrant.id).slice(0, 3).sort(), ['a', 'b', 'c']);
  assert.equal(b.rows[2].entrant.id, 'a');
});

test('grades recalculate when the fastest run is edited or deleted', () => {
  const E = [ent('a', 'A'), ent('b', 'B')];
  let runs = [run('fast', 'a', 60000), run('b1', 'b', 90000)];
  assert.equal(S.fmtGrade(rowOf(S.computeBoard(E, runs), 'b').grade), '2.67');
  // edit fastest: was 60 s, gets a +15 s reset -> 75 s; b's 90 s now 3.33
  runs = [{ ...runs[0], resets: 1 }, runs[1]];
  let b = S.computeBoard(E, runs);
  assert.equal(b.fastestAll, 75000);
  assert.equal(S.fmtGrade(rowOf(b, 'b').grade), '3.33');
  // delete fastest: b becomes the benchmark, a has no runs -> not attempted
  b = S.computeBoard(E, runs.slice(1));
  assert.equal(b.fastestAll, 90000);
  assert.equal(rowOf(b, 'b').grade, 4);
  assert.equal(rowOf(b, 'a').status, 'none'); assert.equal(rowOf(b, 'a').grade, 0);
});

test('benchmark: whole competition by default; period mode compares within periods', () => {
  const E = [ent('a', 'A', '1'), ent('b', 'B', '1'), ent('c', 'C', '3')];
  const runs = [run('1', 'a', 60000), run('2', 'b', 80000), run('3', 'c', 75000)];
  const all = S.computeBoard(E, runs);
  assert.equal(S.fmtGrade(rowOf(all, 'c').grade), '3.20');
  assert.equal(rowOf(all, 'c').rank, 2);
  const per = S.computeBoard(E, runs, { benchmark: 'period' });
  assert.equal(rowOf(per, 'c').grade, 4); assert.equal(rowOf(per, 'c').rank, 1);
  assert.equal(S.fmtGrade(rowOf(per, 'b').grade), '3.00');
});

test('hidden entrants without runs are left out; runs for a missing entrant still show', () => {
  const b = S.computeBoard([{ id: 'h', alias: 'H', hidden: true }], [run('1', 'gone', 60000)]);
  assert.equal(b.rows.length, 1); assert.ok(b.rows[0].entrant.missing);
});

test('CSV escaping and formula guard', () => {
  assert.equal(S.toCSV(['a', 'b'], [['x,y', '=SUM(1)'], ['q"t', 3]]), 'a,b\r\n"x,y",\'=SUM(1)\r\n"q""t",3\r\n');
});
