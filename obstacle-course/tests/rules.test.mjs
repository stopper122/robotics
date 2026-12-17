// Security rules test against the Firebase emulator.
// Run (from a folder with firebase-tools and @firebase/rules-unit-testing@4 installed, emulator on 127.0.0.1:8080):
//   RULES=path/to/full-firestore.rules node --test rules.test.mjs
import test from 'node:test';
import fs from 'node:fs';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { doc, getDoc, getDocs, setDoc, updateDoc, deleteDoc, collection, serverTimestamp, Timestamp } from 'firebase/firestore';

const env = await initializeTestEnvironment({
  projectId: 'pre-englabtrack',
  firestore: { rules: fs.readFileSync(process.env.RULES, 'utf8'), host: '127.0.0.1', port: 8080 }
});
await env.clearFirestore();
await env.withSecurityRulesDisabled(async ctx => {
  const db = ctx.firestore();
  await setDoc(doc(db, 'teachers/T1'), { enabled: true });
  await setDoc(doc(db, 'teachers/T2'), { enabled: false });
  await setDoc(doc(db, 'oc_competitions/c1'), { name: 'Comp', course: '', status: 'active', benchmark: 'all', featured: true, createdAt: Timestamp.now(), updatedAt: Timestamp.now() });
  await setDoc(doc(db, 'oc_entrants/e1'), { alias: 'Robo', period: '3', kind: 'team', hidden: false, createdAt: Timestamp.now(), updatedAt: Timestamp.now() });
  await setDoc(doc(db, 'oc_private/e1'), { names: 'Secret Name', studentIds: '12345', notes: '', updatedAt: Timestamp.now() });
  await setDoc(doc(db, 'oc_competitions/c1/runs/r1'), { entrantId: 'e1', status: 'completed', gateMs: 60000, bumped: 0, moved: 0, knocked: 0, resets: 0, penaltySec: 0, adjustedMs: 60000, recordedAt: Timestamp.now(), updatedAt: Timestamp.now() });
  await setDoc(doc(db, 'artifacts/brown-preengineering/public/data/inventory/x'), { name: 'drill' });
});

const anon = env.unauthenticatedContext().firestore();
const student = env.authenticatedContext('S1', { firebase: { sign_in_provider: 'anonymous' } }).firestore();
const notEnabled = env.authenticatedContext('T2').firestore();
const teacher = env.authenticatedContext('T1').firestore();
const run = (o = {}) => ({ entrantId: 'e1', status: 'completed', gateMs: 52360, bumped: 1, moved: 0, knocked: 1, resets: 0,
  penaltySec: 10, adjustedMs: 62360, recordedAt: serverTimestamp(), updatedAt: serverTimestamp(), ...o });

test('anyone can read the public leaderboard data', async () => {
  for (const db of [anon, student]) {
    await assertSucceeds(getDocs(collection(db, 'oc_competitions')));
    await assertSucceeds(getDocs(collection(db, 'oc_entrants')));
    await assertSucceeds(getDocs(collection(db, 'oc_competitions/c1/runs')));
  }
});
test('students cannot read private roster info', async () => {
  for (const db of [anon, student, notEnabled]) {
    await assertFails(getDoc(doc(db, 'oc_private/e1')));
    await assertFails(getDocs(collection(db, 'oc_private')));
  }
});
test('students (signed out, anonymous, or not-enabled accounts) cannot write anything', async () => {
  for (const db of [anon, student, notEnabled]) {
    await assertFails(setDoc(doc(db, 'oc_competitions/c1/runs/x'), run()));
    await assertFails(updateDoc(doc(db, 'oc_competitions/c1/runs/r1'), { gateMs: 1000, adjustedMs: 1000, updatedAt: serverTimestamp() }));
    await assertFails(deleteDoc(doc(db, 'oc_competitions/c1/runs/r1')));
    await assertFails(setDoc(doc(db, 'oc_entrants/e2'), { alias: 'x', period: '', kind: 'team', hidden: false, createdAt: serverTimestamp(), updatedAt: serverTimestamp() }));
    await assertFails(updateDoc(doc(db, 'oc_entrants/e1'), { alias: 'hacked', updatedAt: serverTimestamp() }));
    await assertFails(setDoc(doc(db, 'oc_private/e1'), { names: '', studentIds: '', notes: '', updatedAt: serverTimestamp() }));
    await assertFails(updateDoc(doc(db, 'oc_competitions/c1'), { status: 'archived', updatedAt: serverTimestamp() }));
    await assertFails(setDoc(doc(db, 'teachers/S1'), { enabled: true }));
  }
});
test('enabled teacher can manage roster, competitions and runs', async () => {
  await assertSucceeds(setDoc(doc(teacher, 'oc_competitions/c2'), { name: 'v2', course: 'layout 2', status: 'active', benchmark: 'period', featured: false, createdAt: serverTimestamp(), updatedAt: serverTimestamp() }));
  await assertSucceeds(updateDoc(doc(teacher, 'oc_competitions/c2'), { status: 'archived', updatedAt: serverTimestamp() }));
  await assertSucceeds(setDoc(doc(teacher, 'oc_entrants/e2'), { alias: 'Bolt', period: '1', kind: 'student', hidden: false, createdAt: serverTimestamp(), updatedAt: serverTimestamp() }));
  await assertSucceeds(setDoc(doc(teacher, 'oc_private/e2'), { names: 'A B', studentIds: '9', notes: 'n', updatedAt: serverTimestamp() }));
  await assertSucceeds(getDoc(doc(teacher, 'oc_private/e2')));
  await assertSucceeds(setDoc(doc(teacher, 'oc_competitions/c1/runs/r2'), run()));
  await assertSucceeds(setDoc(doc(teacher, 'oc_competitions/c1/runs/r3'), run({ status: 'dnf', gateMs: null, adjustedMs: null })));
  await assertSucceeds(updateDoc(doc(teacher, 'oc_competitions/c1/runs/r2'), { knocked: 0, penaltySec: 3, adjustedMs: 55360, updatedAt: serverTimestamp() }));
  await assertSucceeds(deleteDoc(doc(teacher, 'oc_competitions/c1/runs/r3')));
});
test('teacher writes must be consistent (no bad math, extra fields or unknown teams)', async () => {
  await assertFails(setDoc(doc(teacher, 'oc_competitions/c1/runs/b1'), run({ penaltySec: 3 })));          // wrong penalty total
  await assertFails(setDoc(doc(teacher, 'oc_competitions/c1/runs/b2'), run({ adjustedMs: 52360 })));      // adjusted != gate + penalties
  await assertFails(setDoc(doc(teacher, 'oc_competitions/c1/runs/b3'), run({ entrantId: 'nobody' })));   // unknown team
  await assertFails(setDoc(doc(teacher, 'oc_competitions/c1/runs/b4'), run({ realName: 'x' })));         // extra field (private data)
  await assertFails(setDoc(doc(teacher, 'oc_competitions/c1/runs/b5'), run({ gateMs: 52.36 })));         // not whole ms
  await assertFails(setDoc(doc(teacher, 'oc_competitions/c1/runs/b6'), run({ bumped: -1, penaltySec: 4 })));
  await assertFails(setDoc(doc(teacher, 'oc_competitions/c1/runs/b7'), run({ status: 'dnf' })));         // DNF with a time
  await assertFails(updateDoc(doc(teacher, 'oc_competitions/c1/runs/r1'), { recordedAt: Timestamp.fromMillis(0), updatedAt: serverTimestamp() }));
  await assertFails(setDoc(doc(teacher, 'oc_entrants/e3'), { alias: 'x', period: '1', kind: 'team', hidden: false, names: 'Real Name', createdAt: serverTimestamp(), updatedAt: serverTimestamp() }));
  await assertFails(deleteDoc(doc(teacher, 'oc_competitions/c1')));                                       // archive, don't erase
});
test('existing LabTrack rules still work the same', async () => {
  await assertSucceeds(getDoc(doc(student, 'artifacts/brown-preengineering/public/data/inventory/x')));
  await assertFails(getDoc(doc(anon, 'artifacts/brown-preengineering/public/data/inventory/x')));
  await assertFails(setDoc(doc(student, 'artifacts/brown-preengineering/public/data/inventory/x'), { name: 'y' }));
  await assertSucceeds(setDoc(doc(teacher, 'artifacts/brown-preengineering/public/data/inventory/x'), { name: 'y' }));
  await assertFails(getDoc(doc(student, 'teachers/T1')));
});
test('finals live progress rules still work', async () => {
  const p = { uid: 'S1', course: 'pe', exam: 'written', name: 'A', period: '3', start: 1, day: 'd', attempt: 1, status: 's', step: 'x', done: 0, total: 1, right: 0, est: 0, score: 0, code: '', leaves: 0, detail: '', page: 'p', updatedAt: 1, seq: 1 };
  await assertSucceeds(setDoc(doc(student, 'artifacts/brown-preengineering/public/data/examprogress/S1_written_1'), p));
  await assertFails(getDoc(doc(student, 'artifacts/brown-preengineering/public/data/examprogress/S1_written_1')));
  await assertSucceeds(getDoc(doc(teacher, 'artifacts/brown-preengineering/public/data/examprogress/S1_written_1')));
});
test.after(async () => { await env.cleanup(); });
