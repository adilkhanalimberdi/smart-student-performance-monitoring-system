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
