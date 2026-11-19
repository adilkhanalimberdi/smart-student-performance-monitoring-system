# Implementation log

Append-only, newest at the bottom. 2-4 lines per entry: date, work package, PR, what the next session must
know. This is the hand-off between sessions; the status table in [README.md](README.md) is the overview.

---

**19.11.26: plan written.** Audit of master 610dd7e, user stories workbook and production. Nothing implemented
yet. Facts worth knowing: production backend runs with `-Xmx256m` on a 1.9 GB host shared with two other
apps; prod compose and `.env` exist only on the server (`~/projects/spms`); prod has `APP_DEMO_ENABLED=true`
and AI model `liquid/lfm-2.5-2.6b:free`; the host nginx config needs sudo to read.

**19.11.26: owner answers.** AI provider is Google Gemini free tier via the OpenAI-compatible endpoint, model
`gemini-4-hydrogen` (D3); demo simulator stays on prod (D12); dependency/schema/pom/package/application.yaml
changes allowed when safe (D20); merges only through the production release gate (PLAN §0.4). The old
`.env.bak.*` on the server was deleted. No SDU credentials are ever needed (WP-6.4).

**20.11.26: WP-1.1 (PR #36, #37).** Error contract with `code`/`details` (D21), username lockout and a global cap
that only stops usernames that already failed (D23, refines D13), anonymous `/actuator/health` gating the deploy
probe, security headers and a CSP. Production HTML carries a Cloudflare JavaScript Detections inline script: the
CSP has a per-response nonce (`$request_id`) that Cloudflare copies onto it, and `index.html` is `no-store`. In this
session SSH to the server was refused by the permission classifier, so the schema-only dump (§0.4.3) and the
backend log check need the owner to allow `ssh` to the host before the first WP with a migration (WP-1.2).
`git remote set-head origin master` was needed for the security-review skill.

**20.11.26: WP-1.2 (PR #38).** B1, B2 (`risk_computed_at`, V9; caption dates the data, not the calculation, D24),
B5 (demo credits null, also fixed for the existing demo row), B10 alert texts. Schema check: `pg_dump --schema-only`
plus the data of `flyway_schema_history` only (without it Flyway starts at V1), restored into a throwaway
Postgres; the new branch migrates and validates, and the previous release still starts on the migrated schema
(Flyway ignores future migrations). SSH works now (owner allowed it for read-only checks).

