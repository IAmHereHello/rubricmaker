# Open Tasks — RubricMaker

Remaining work, ordered roughly by priority. Each task is self-contained: read `project_context.md` first, then the task, then dispatch.

**Format:** every task has **Goal**, **Why**, **Files**, **Do**, **Verify**, **Out of scope**. An LLM reading this should be able to lift any single task into an agent prompt with minimal extra context — copy the task verbatim, prepend a pointer to `project_context.md`, and hand it to the agent.

---

## Priority order (TL;DR)

1. **B3** — Analytics in horizontal grading (inline "class so far" card).
2. **B4** — XLSX + PDF export of analytics.
3. **D4/D5/D6** — Backend logging, backup, health.
4. **E2/E3** — CI + component smoke tests.
5. **F3** — Manual chunks for cache longevity (small follow-on to F1/F2).
6. **G1–G4** — Accessibility pass.
7. **H1/H2/H4** — DX cleanup.
8. **C remainder** — Last `any` type + ESLint rule.

**Shipped:** B1 (analytics library at `src/lib/rubric-analytics.ts` + tests), B2 (`QuestionAnalyticsPanel.tsx` mounted in `/results` and `/rubric/:rubricId`, `analytics.*` i18n namespace in NL + EN), A5 (`completedCells` mode-branch fix in `useHorizontalScoring.ts`), F1 + F2 (route-level `React.lazy` in `App.tsx` + dynamic imports of xlsx/jspdf/jspdf-autotable/pdfjs-dist — initial JS 2,383 KB → 473 KB, ~80% reduction).

---

## B. Per-Question Analytics (the user's primary feature request)

Context: the user wants to see **percentages for questions answered correctly** and **average points scored per question**. All data already lives in `GradedStudent[]` — `selections`, `rowScores`, `calculationCorrect`, `metRequirements`. No schema change needed. Seed data exists (`npm run seed:reset`) with realistic variance across 3 rubric types.

B1 (analytics library) and B2 (Results + RubricDashboard panel) shipped. The remaining B tasks consume `src/lib/rubric-analytics.ts` and `src/components/QuestionAnalyticsPanel.tsx`.

---

### B3 — Inline analytics in horizontal grading

**Goal:** Tiny "class so far" card in `HorizontalGradingView` that updates live as the teacher grades — shows the current question's emerging average and flags if it's trending low.

**Why:** Highest-signal moment to surface this — the teacher is mid-stack and can catch an ambiguous question before filing the whole class.

**Files:**
- **Edit:** `src/components/HorizontalGradingView.tsx` or a new sibling component mounted there.
- **Edit:** `src/components/grading/HistoryPanel.tsx` — candidate host; currently shows the current student's prior grades.

**Do:**
- Consume `src/lib/rubric-analytics.ts` live from `studentsData` (not from the DB — use the in-memory map so it reflects grades not yet saved). `StudentGradingData` already carries `notMadeRows`, and the analytics module accepts a `GradedStudent`-compatible shape via its `AnalyticsStudent` intersection — construct adapter objects if needed rather than widening the session type.
- Show: current question, running average, % correct-so-far, n (students graded on this question).
- Subtle styling — this is a glance-level signal, not a dashboard.
- Hide until `n >= 3` to avoid noise.

**Verify:**
- Grade the seeded exam rubric manually: after ~3 students on question 1, the card should appear with plausible numbers matching what you entered.
- Card must not cause re-render storms — memo appropriately.

**Out of scope:** Anything that writes to the DB, any change to scoring logic.

---

### B4 — Export analytics

**Goal:** Analytics flow into XLSX export and into the rubric PDF report.

**Files:**
- **Edit:** `src/components/GradedStudentsTable.tsx` (XLSX export around lines 41–106) — add a second sheet `Question Stats`.
- **Edit:** `src/lib/pdf-generator.ts` — add a "Question statistics" section to the results PDF.

**Do:**
- XLSX: one row per question with the metrics from `src/lib/rubric-analytics.ts`. Headers in the active UI language (reuse the `analytics.*` i18n namespace added in B2).
- PDF: compact table plus the outlier-flagged questions highlighted.
- XLSX export path in `GradedStudentsTable.tsx` and PDF generation in `src/lib/pdf-generator.ts` already lazy-load their libs (F2 shipped). Add the new "Question Stats" sheet + "Question statistics" PDF section inside those same async handlers — do not reintroduce top-level `import` of `xlsx` / `jspdf` / `jspdf-autotable`.

**Verify:** Export the seeded exam rubric, open in Excel, confirm the second sheet populated. Generate the PDF, confirm the statistics section renders.

**Out of scope:** Redesigning the existing export sheets or PDFs.

---

## C. Type safety

### C6 — Last `any` type + ESLint guard

**Goal:** Kill the last remaining `any` in `src/` and add an ESLint rule to prevent regression.

**Files:**
- `src/lib/excel-state.ts:137` — XLSX row typed as `any`.
- `eslint.config.js` — add `@typescript-eslint/no-explicit-any: "error"`.

**Do:** Type the XLSX row properly (probably `unknown[]` + a narrow validator). Add the ESLint rule. Fix anything the new rule surfaces — if count is large, scope to `src/` only and ignore `server/` (JS, not TS).

**Verify:** `npm run lint` clean. `npx tsc --noEmit` clean.

**Out of scope:** Refactoring excel-state's public API.

---

## D. Backend durability

### D4 — Request logging + structured errors

**Goal:** Replace silent 500s with a minimal logging middleware and structured error responses.

**Files:** `server/server.js`, optionally a new `server/logger.js`.

**Do:**
- Add a middleware that logs `method path status durationMs` for every request.
- Error handler returns `{ code: string, message: string }` instead of just `{ error }`. Define codes: `NOT_FOUND`, `VALIDATION`, `INTERNAL`, etc.
- Keep logs terminal-only (no file rotation — Raspberry Pi, single teacher).

**Verify:** Curl a bad rubric id, see `{ code: "NOT_FOUND", message: ... }` and a log line with `404`.

**Out of scope:** Winston, Pino, structured JSON logs, log rotation.

---

### D5 — Nightly SQLite backup

**Goal:** Automatic backup of `server/database.sqlite` so a corrupted OneDrive sync doesn't wipe a teacher's year.

**Files:** `server/database.js` (or new `server/backup.js`).

**Do:**
- On startup, schedule a daily `.backup` to `server/backups/database-YYYY-MM-DD.sqlite` using better-sqlite3's `db.backup()` API.
- Keep last 14 days, prune older.
- Add `/api/backup/now` endpoint that triggers an immediate backup and returns the filename.

**Verify:** Hit the endpoint, confirm file appears in `server/backups/`. Modify system date forward by a day and restart → a new dated backup appears; oldest beyond 14 days gets pruned.

**Out of scope:** Cloud upload, compression, encryption.

---

### D6 — `/api/health` endpoint

**Goal:** Simple probe endpoint for the launcher scripts and future monitoring.

**Files:** `server/server.js`.

**Do:** `GET /api/health` returns `{ status: "ok", db: "ok" \| "error", uptime: seconds, version: package.json.version }`. `db` check runs `SELECT 1`.

**Verify:** Curl it, get `{ status: "ok", db: "ok", ... }`.

**Out of scope:** Liveness vs readiness distinction, Prometheus metrics.

---

## E. Testing & CI

### E2 — GitHub Actions

**Goal:** PRs gate on install + lint + typecheck + test.

**Files:** `.github/workflows/ci.yml` (new).

**Do:** Node 20, `npm ci`, `npm run lint`, `npx tsc --noEmit`, `npm test`. Matrix on Ubuntu only (the app runs on Raspberry Pi — Linux is the realistic target).

**Verify:** Push a branch with a deliberate lint error, confirm CI fails. Fix, confirm it passes.

**Out of scope:** Deployment, build artifacts, release automation.

---

### E3 — Component smoke tests

**Goal:** One rendering test per grading mode that catches A1/A2-class regressions.

**Files:** `src/components/GradingView.test.tsx`, `src/components/HorizontalGradingView.test.tsx`.

**Do:** Render with a minimal fixture rubric, simulate Enter / column-click / mastery pass-fail, assert `saveResult` was called with the expected shape. Mock `useResultsStore` and `useSessionStore`.

**Verify:** `npm test` passes, tests genuinely exercise state transitions (remove a key line in the component and confirm the test fails).

**Out of scope:** Full E2E (Playwright), visual regression.

---

## F. Bundle size (Pi-relevant)

F1 (route-level `React.lazy` in `App.tsx`) and F2 (dynamic imports of `xlsx` / `jspdf` / `jspdf-autotable` / `pdfjs-dist`) shipped. Initial JS chunk dropped from ~2.38 MB to ~473 KB. F3 below is the remaining optimization.

---

### F3 — Manual chunks for cache longevity

**Goal:** `vite.config.ts` `manualChunks` so `react`, `react-router`, `@radix-ui/*` end up in stable chunks that survive app-code updates.

**Files:** `vite.config.ts`.

**Do:** Add a `build.rollupOptions.output.manualChunks` grouping vendor deps.

**Verify:** Build twice with a trivial app-code change between — vendor chunk hash stays the same.

**Out of scope:** Aggressive sub-chunking.

---

## G. Accessibility

### G1 — Keyboard navigation for grading cells

**Goal:** Click-only grading cells get keyboard equivalents.

**Files:** `src/components/StandardGradingPanel.tsx`, `src/components/GradingView.tsx`, any cell component.

**Do:** Add `role="button"`, `tabIndex={0}`, and `onKeyDown` (Enter / Space) mirroring the `onClick`. Ensure visible focus styles.

**Verify:** Tab through a rubric, Enter/Space selects cells, no mouse required.

**Out of scope:** Full axe audit.

---

### G2 — `aria-live` for saves and advances

**Files:** `src/components/HorizontalGradingView.tsx`, any save-status component.

**Do:** Add a `role="status" aria-live="polite"` region announcing "Student X saved" / "Advanced to question Y". Don't over-announce.

**Verify:** Screen reader (or axe) detects the live region.

---

### G3 — Focus rings

**Files:** grading cell components, shadcn `Button` usage.

**Do:** Ensure Tailwind `focus-visible:ring-2 focus-visible:ring-ring` is applied to interactive surfaces that currently suppress it.

**Verify:** Tab through every interactive element, every one shows a visible ring.

---

### G4 — Shortcut help overlay

**Goal:** `?` key opens a dialog listing the keyboard shortcuts that exist today.

**Files:** new `src/components/ShortcutsDialog.tsx`; mount in `App.tsx`.

**Do:** Per `project_context.md` §9, current shortcuts are minimal (Enter, Shift+Enter in horizontal grading). List them. Make the dialog itself keyboard-accessible.

**Verify:** Press `?` anywhere, dialog opens. Escape closes.

**Out of scope:** Adding new shortcuts (separate feature).

---

## H. DX cleanup

### H1 — Server logging abstraction

**Goal:** `server/` still uses bare `console.*`. Small logger with levels, gated by env var.

**Files:** `server/logger.js` (new), migrate callers in `server/server.js` and `server/database.js`.

**Do:** `logger.info/warn/error/debug` — `debug` silent unless `DEBUG=true`. Coordinate with D4 so they share the same logger.

**Verify:** Restart with and without `DEBUG=true`, confirm output differs.

**Out of scope:** External logging libs.

---

### H2 — README documents the OneDrive + `better-sqlite3` gotcha

**Goal:** The #1 setup footgun lives only in `project_context.md`. New devs hit it, waste an hour.

**Files:** `README.md`.

**Do:** Short "Troubleshooting" section: if `ERR_DLOPEN_FAILED` on first run, `rm -rf server/node_modules/better-sqlite3 && cd server && npm install`. Also document `npm run dev:all` vs `dev`, the 8080/3001 split, and how to `npm run seed:reset`.

**Verify:** Section renders on GitHub, fresh clone → readme → app running in under 5 minutes.

**Out of scope:** Rewriting the whole README.

---

### H4 — Pick one package manager

**Goal:** Both `bun.lockb` and `package-lock.json` exist. Lockfile drift.

**Files:** root.

**Do:** Decide npm (status quo, matches launchers) and delete `bun.lockb`. Or commit to bun and update launchers to `bun install`. Document the choice in README.

**Verify:** Fresh clone → single `install` command → working app.

**Out of scope:** Migration to pnpm/yarn.

---

## Task recipe for LLMs

When you want to hand a task to an agent, use this template:

> **Context:** RubricMaker is a local-only rubric grading app. Read `project_context.md` at the repo root for architecture, routes, schema, and conventions. The backend is Express + `better-sqlite3` on port 3001; the frontend is Vite on 8080. Tests run via `npm test` (vitest). Seed data via `npm run seed:reset`.
>
> **Task:** *(paste the task block from this file verbatim — Goal, Why, Files, Do, Verify, Out of scope)*
>
> **Report back:** a factual diff summary, the verification output (commands + their results), and any scope question that came up.

Don't skip the "Out of scope" line — that's what keeps the PR small.
