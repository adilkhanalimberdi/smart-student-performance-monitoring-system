# Demonstration student

This opt-in mode creates a real local STUDENT account and three simulated courses in the existing database. It never contacts SDU. The student's display name and course names explicitly identify simulated data. The mode is disabled by default and needs no database migration.

## Run

Before starting the backend, set these environment variables in its process:

```powershell
$env:APP_DEMO_ENABLED = 'true'
$env:APP_DEMO_PASSWORD = '<choose a private password>'
$env:APP_DEMO_INTERVAL_MS = '43200000'
```

Start the backend normally. After about five seconds, sign in through **Sign in with username and password**, using **demo.student** and the password you supplied. OAuth is unnecessary.

For Docker, put `APP_DEMO_ENABLED=true`, `APP_DEMO_PASSWORD=<your private password>` and
`APP_DEMO_INTERVAL_MS=43200000` in the root `.env` for two runs per day. The development Compose file explicitly forwards
these three variables to the backend. Apply changes with
`docker compose -f docker-compose.dev.yaml up -d --build backend`, then restart the frontend
with `docker compose -f docker-compose.dev.yaml restart frontend` to refresh nginx's backend address.
A plain container restart does not reload environment variables from `.env`; Compose must recreate it.
Do not delete database volumes. Spring maps process environment variables through `app.demo` in
`application.yaml`; it does not automatically read the root `.env` when run outside Compose.

Every twelve hours the simulator cycles through grades/absence percentages of 95/0, 70/15, 40/30, 70/15 and 95/0. Under default risk settings this demonstrates LOW → MEDIUM → HIGH → MEDIUM → LOW over multiple days. Custom risk settings may produce different levels. These are illustrative changes, not a realistic chronological attendance record. The normal risk service computes scores and creates alerts on worsening levels. Assign an advisor through the existing Admin UI to demonstrate advisor alerts too. The first run occurs about five seconds after backend startup; subsequent runs wait twelve hours after the prior run finishes. Repeated restarts can cause additional runs.

The dashboard reads saved data every 15 seconds while visible. Polling does not sync SDU or write snapshots. Consecutive identical score/level results do not add a point. Existing historical duplicate points are retained. The SDU status remains disconnected, accurately reflecting this local account.

Restarting reuses the account and course rows and restarts the scenario. The supplied password is used only on initial creation; use the existing Admin password reset action to change it. Username collisions with other accounts cause the simulator to refuse updates. Deactivating this account pauses its updates.

To stop the simulator, unset APP_DEMO_ENABLED (or set it to false) and restart the backend. Saved data remains; deactivate the account in Admin if access should also stop. Use one backend instance for this demonstration, since each enabled instance runs its own timer.
