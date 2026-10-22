QUL-6 UI checks use the fixed QUL-1 contract. No SDU credentials or real student records are required.

Run from `frontend` with Node 22.14 or later:

```sh
npm ci --no-audit --no-fund
npm run build
npm run lint
npm test
npm run test:ui
```

`test:ui` opens an isolated headless Chrome, serves the production build on a random local port and intercepts API responses. It closes the browser and server before exiting. Set `CHROME_PATH` if Chrome is installed somewhere other than the default Windows location. Screenshots go to ignored `frontend/qa.local/`.

| QUL-1 scenario | Verified UI behavior |
| --- | --- |
| 5: EXPIRED | Sign-in action, no sync or retry action |
| 6: RECONNECT_REQUIRED | Same clear sign-in state |
| 11: Expiring access | Expiry date and sign-in action, including 390px viewport |
| 12: Missing data | Pending and failed first sync have no invented zero risk or empty courses; grades, transcript and schedule distinguish missing from confirmed empty data; previous risk is labelled with its date; advisor list and detail hide uncalculated risk |
| 13: Admin | Partial badge, success time, failure count, six dataset rows and readable errors; Sync now sends one POST and follows backend syncing state; expired connection disables it with a reason; permission-denied response is displayed |

The resulting screenshots were visually inspected for student partial sync, expiry warning on mobile and admin dataset detail, and are attached to QUL-6. All test data is synthetic.

Unit checks cover dataset readiness, first failure vs pending, unusable connections and every supported error code. No test dependencies were added.

Limitations: this verifies frontend behavior against stubbed responses, not real SDU authentication or server synchronization. The backend additions from QUL-2 and QUL-5 must be present for integration. The advisor list API does not expose risk freshness, so zero scores are verified through its existing student-detail endpoint; that adds one request for each zero-score student. The existing Vite bundle size warning remains.
