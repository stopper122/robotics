# Obstacle course scoring

- `index.html` — student leaderboard (read-only, live). Linked from the Robotics home page.
- `teacher.html` — teacher scoring page. Not linked anywhere. Sign in with a LabTrack instructor account.
- `scoring.js` — grade, penalty, rank and CSV rules (shared by both pages and the tests).
- `oc-firebase.js` — connects to the `pre-englabtrack` Firebase project (public web config only).
- `firestore-full.rules` — LabTrack's own rules plus the obstacle-course block. Publish this in the Firebase console.
- `firestore-obstacle-course.rules` — just the obstacle-course block.
- `tests/` — `node --test tests/scoring.test.mjs`; `rules.test.mjs` runs against the Firestore emulator.

Data (Firestore): `oc_competitions/{id}` and `oc_competitions/{id}/runs/{id}` and `oc_entrants/{id}` are public
(aliases, periods, times). `oc_private/{entrantId}` (real names, student IDs, notes) is teacher-only.
Only accounts with `teachers/{uid}.enabled == true` can write.
