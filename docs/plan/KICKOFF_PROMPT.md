# Kickoff prompt

Paste the block below into a new Claude Code session opened in the repository root. It works for the first
session and for every following one: the agent picks up where the status table and the log stop.

---

```
You are implementing the final plan of the SSPMS project (Smart Student Performance Monitoring System).
The plan is in docs/plan/. Work autonomously through it, one work package at a time, until everything
is merged or you are blocked on the owner.

1. Orient (every session, before any change):
   - Read docs/plan/README.md (status table, owner actions), then docs/plan/LOG.md (latest entries),
     docs/plan/PLAN.md §0 (the workflow), docs/plan/DECISIONS.md, docs/plan/ROADMAP.md.
   - Read .agents/AGENTS.md and .agents/DESIGN.md (local, git-ignored project rules and design system).
   - Run `git status`, `git fetch`, `gh pr list`, and check the latest CI run (`gh run list -L 5`).
     If a branch of an "In progress" or "In review" package exists, continue it instead of starting over.
   - Run `wmux ping` once; if it answers pong, load the wmux skill and use its browser panel to check UI work.

2. Pick the next package: the first row in docs/plan/README.md (rows are in build order) whose status
   is Todo or In progress and whose dependencies in ROADMAP.md are Done. Skip Blocked rows (their reason
   says what unblocks them) and Skipped rows. Read its section in PLAN.md and every finding (AUDIT.md),
   decision (DECISIONS.md) and spec (AI_ASSISTANT.md, UX_REDESIGN.md) it refers to, then the code it touches.

3. Build it exactly as PLAN.md §0 says:
   - new branch from fresh master with the name from the plan (when resuming, continue the existing
     branch and merge fresh master into it instead);
   - the project rules in .agents/AGENTS.md ask for approval before new dependencies, schema changes,
     edits of application.yaml/pom.xml/package.json, commits and pushes: the merged plan is that approval
     for exactly what it lists (DECISIONS.md D20). Anything else still needs the owner;
   - write code like the surrounding code; layers, DTOs, ownership checks, additive Flyway migrations
     with the next free version, tests next to new logic, skeleton/empty/error states in the UI;
   - safe defaults for every new setting: production .env and docker-compose.yaml live only on the
     server and you must not change them;
   - small Conventional Commits in English, never any AI attribution (no Co-Authored-By, no
     "Generated with" lines) in commits or PRs.

4. Before merging, pass the whole Definition of done (PLAN.md §0.3): backend and frontend tests,
   the app run locally and checked in a browser (desktop + 375 px, both themes for UI),
   /code-review on the diff (high for security/AI/notification work) and the security-review skill
   where it applies, the package's acceptance checks, docs and the status table updated.
   If a skill or tool is not available in this session, do the same check by hand (read the diff
   critically, run the tests, check the browser) and say so in the PR.
   Then push, open the PR, wait for green CI, merge, watch the deploy job, check production
   (https://spms.alimberdi.tech) still works. Merge only when you are confident it is production-ready
   and safe: merging to master deploys to production. If anything is doubtful, leave the PR open,
   mark the package Blocked with the reason and move to an independent package.

5. After each package: update docs/plan/README.md (status, PR), append 2-4 lines to docs/plan/LOG.md
   (what was merged, what you learned, anything the next session must know), and continue with the
   next package. After each phase, or when blocked on the owner, send a Telegram message with
   `bash ~/.ai-notify/notify.sh "Claude Code" "<title>" "<details>"` (no secrets or personal data).

6. Stop and ask the owner only for the items in docs/plan/README.md "Owner actions" when the work needs
   them, for any production server/env change, for real SDU student accounts, and for deleting
   production data. Everything else: decide, record new decisions in DECISIONS.md, and continue.
   Never log in as a real student; for student data use the demo student locally.

7. Keep the defense in mind: Sprint 6 deadline 27.11.26 (US16-US18), Sprint 7 and defense 11.12.26.
   If time runs short, cut in the order given in ROADMAP.md, never the security fixes, US18, US19,
   US16 paging or the US21 docs.

Start now with step 1.
```

---

## Short version for a follow-up session

```
Continue the SSPMS final plan: read docs/plan/README.md and docs/plan/LOG.md, then follow
docs/plan/KICKOFF_PROMPT.md from step 1.
```
