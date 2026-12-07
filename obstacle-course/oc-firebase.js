/* Connects to the shared Firebase project (pre-englabtrack, the same one LabTrack uses).
   This is the public web config that every Firebase web page carries; it is not a secret.
   Who can write is decided by the Firestore security rules, not by this file. */
export const FIREBASE_CONFIG = {
  apiKey: 'AIzaSyAjF4FbLRVAIFQUTKFx7z6oj8cNVj-PxEU',
  authDomain: 'pre-englabtrack.firebaseapp.com',
  projectId: 'pre-englabtrack',
  storageBucket: 'pre-englabtrack.firebasestorage.app',
  messagingSenderId: '317061817972',
  appId: '1:317061817972:web:60634a37ebcd70edccd321'
};
const SDK = 'https://www.gstatic.com/firebasejs/11.6.1/firebase-';

// Collections (all new, used only by the obstacle course pages)
export const COL = {
  comps: 'oc_competitions',   // public: competition name, course version, settings
  runs: 'runs',               // public: oc_competitions/{id}/runs/{runId}
  entrants: 'oc_entrants',    // public: alias + period only
  priv: 'oc_private'          // teacher only: real names, student IDs, notes
};

// Local testing only: ?emu=1 on localhost talks to the Firebase emulators instead of the real project.
function useEmulator() {
  return /^(localhost|127\.0\.0\.1)$/.test(location.hostname) && new URLSearchParams(location.search).has('emu');
}

export async function connect({ withAuth } = {}) {
  const mods = await Promise.all([
    import(SDK + 'app.js'), import(SDK + 'firestore.js'), withAuth ? import(SDK + 'auth.js') : Promise.resolve({})
  ]);
  const F = Object.assign({}, ...mods);
  const app = F.initializeApp(FIREBASE_CONFIG);
  const db = F.getFirestore(app);
  const auth = withAuth ? F.getAuth(app) : null;
  if (useEmulator()) {
    F.connectFirestoreEmulator(db, '127.0.0.1', 8080);
    if (auth) F.connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  }
  return { F, app, db, auth, emulator: useEmulator() };
}

// Firestore docs -> plain objects. Timestamps become JS Dates.
export function plain(snap) {
  const d = snap.data({ serverTimestamps: 'estimate' }) || {};
  const o = { id: snap.id };
  for (const [k, v] of Object.entries(d)) o[k] = v && typeof v.toDate === 'function' ? v.toDate() : v;
  return o;
}
