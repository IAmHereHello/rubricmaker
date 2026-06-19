# Project Context: RubricMaker

A **100% local, single-teacher** rubric authoring and grading web app optimised to run on a Raspberry Pi. Built with React + Vite + TypeScript + TailwindCSS (shadcn/ui) on the frontend, and a local Node.js + Express + SQLite (`better-sqlite3`) backend. No external cloud dependencies — Supabase remains only as a disabled auth stub.

---

## 1. Stack & Tooling

- **Frontend:** React 18.3, Vite 5.4 (SWC), TypeScript 5.8 (strict mode ON in `tsconfig.app.json`), TailwindCSS 3.4.
- **UI kit:** shadcn/ui built on Radix primitives; `lucide-react` icons; `sonner` toasts; `next-themes`; `vaul`, `embla-carousel-react`.
- **State:** Zustand 5 for client state; `@tanstack/react-query` for server cache (used sparingly).
- **Forms & validation:** `react-hook-form` + `zod` + `@hookform/resolvers`.
- **Drag-drop:** `@dnd-kit/core` + `@dnd-kit/sortable` (rubric row/column reordering).
- **Files & export:** `jspdf` + `jspdf-autotable` (rubric/results PDFs), `xlsx` (results export, grading session save/load), `pdfjs-dist` (question extraction in Step 4 of the wizard).
- **Other:** `crypto-js` (AES privacy key, legacy), `recharts` (results dashboards), `date-fns`, `react-router-dom` v6, `@vercel/speed-insights`.
- **Backend:** Node + Express on port **3001**, `better-sqlite3` (synchronous), CORS + `express.json`, CORS-ready.

### NPM scripts

| Script | Purpose |
|---|---|
| `npm run dev` | Vite dev server only (port 8080) — **does NOT start the backend**. |
| `npm run dev:all` | Runs Vite + Express concurrently. **Use this for development.** |
| `npm run server` | Express backend only. |
| `npm run build` / `build:dev` | Production build / development-mode build. |
| `npm run lint` | ESLint (flat config, `typescript-eslint`). |
| `npm run preview` | Vite preview of the production build. |

### Launchers

- `startapppc.bat` (Windows) and `startmac.sh` (macOS) — both `cd` into the script dir, run `npm install`, then `npm run dev:all`. Logs go to `start_log.txt` on Windows. The frontend is reachable at `http://localhost:8080`.

### Vite config

- Server port **8080**, host `::`.
- Proxy: `/api/*` → `http://localhost:3001`.
- Alias: `@` → `./src`.
- Dev-only plugin: `lovable-tagger` component-tagger.

---

## 2. Repository Layout

```
rubricmaker/
├── server/
│   ├── server.js         # Express app, all routes
│   ├── schema.sql        # SQLite schema (4 tables)
│   ├── database.js       # better-sqlite3 bootstrap
│   ├── database.sqlite   # SQLite file (gitignored at runtime)
│   └── package.json
├── src/
│   ├── App.tsx           # Router + providers
│   ├── main.tsx
│   ├── pages/            # Route components
│   ├── components/
│   │   ├── grading/      # Horizontal-grading sub-components
│   │   ├── wizard/       # Rubric builder wizard steps
│   │   └── ui/           # shadcn/ui primitives
│   ├── hooks/            # Zustand stores + custom hooks
│   ├── lib/              # Pure utilities (calculations, I/O, PDF, Excel, encryption)
│   ├── contexts/         # AuthContext (stub), LanguageContext
│   └── types/rubric.ts   # All domain types
├── public/
├── startapppc.bat / startmac.sh
├── vite.config.ts
├── tsconfig.app.json     # strict: true
└── package.json
```

---

## 3. Routes (src/App.tsx)

| Path | Component | Purpose |
|---|---|---|
| `/` | `Index` | Landing / dashboard. |
| `/builder` | `Builder` | Rubric builder wizard. |
| `/rubric/:rubricId` | `RubricDashboard` | View/manage one rubric. |
| `/grade/:rubricId` | `Grade` | Traditional (one student) grading. |
| `/grade/:rubricId/horizontal` | `HorizontalGrade` | Horizontal "physical stack" grading. |
| `/results` | `Results` | Overall results dashboard. |
| `/lvs` | `LVSPage` | LVS (Leerling Volg Systeem) — class/student management + read-only tracking matrix. |
| `*` | `NotFound` | Catch-all. |

Additional pages exist but are currently stub cards or partially routed: `Login.tsx`, `StudentAssessmentPage.tsx`, `StudentSessionPage.tsx`.

Global providers (order): `QueryClientProvider` → `LanguageProvider` → `TooltipProvider` → `Toaster` + `Sonner` → `BrowserRouter`.

---

## 4. Backend (`server/server.js`)

### Database schema (`server/schema.sql`)

- **`classes`** — `id TEXT PK`, `name`, `created_at`.
- **`class_students`** — `id TEXT PK`, `class_id FK→classes(id) ON DELETE CASCADE`, `name`, `created_at`.
- **`rubrics`** — `id TEXT PK`, `title`, `grading_method`, `data_json TEXT` (full rubric), `created_at`, `updated_at`.
- **`student_results`** — `id TEXT PK`, `rubric_id FK→rubrics(id) ON DELETE CASCADE`, `student_name`, `class_name`, `score REAL`, `status`, `data_json TEXT` (full `GradedStudent` payload), `created_at`, `updated_at`. **No `student_id` column** — correlate to `class_students` by `name` if needed.

### Durability & indexes (`server/database.js`)

- WAL journal mode + `synchronous = NORMAL` are set at startup before schema init.
- `foreign_keys = ON` pragma is enforced at startup (SQLite defaults OFF).
- Indexes exist on `student_results(rubric_id)`, `student_results(student_name)`, and `class_students(class_id)` (SQLite does not auto-index FK columns).
- A startup migration adds `ON DELETE CASCADE` to `student_results.rubric_id` via a table-swap (SQLite can't `ALTER TABLE ADD CONSTRAINT`). It first deletes orphaned rows so the new FK is immediately consistent, then runs a `foreign_key_check`. Idempotent: no-op once the cascade is present.

### API endpoints (all JSON, UPSERT where applicable)

| Method | Path | Purpose |
|---|---|---|
| `GET` | `/api/classes` | List classes. |
| `POST` | `/api/classes` | Create class. |
| `DELETE` | `/api/classes/:id` | Delete class (cascades to students). |
| `GET` | `/api/classes/:classId/students` | Students in a class. |
| `POST` | `/api/students` | Add student. |
| `DELETE` | `/api/students/:id` | Remove student. |
| `GET` | `/api/rubrics` | List rubrics (`data_json` parsed into `data`). |
| `GET` | `/api/rubrics/:id` | Single rubric. |
| `POST` | `/api/rubrics` | Upsert rubric. |
| `DELETE` | `/api/rubrics/:id` | Delete rubric. |
| `GET` | `/api/results` | All results. |
| `GET` | `/api/results/rubric/:rubricId` | Results for a rubric. |
| `GET` | `/api/results/student/:studentName` | Results for a student. |
| `POST` | `/api/results` | Upsert result (keyed by `id` — usually `sessionStudentId` or `${studentName}-${rubricId}`). |

The entire rubric / graded-student object is stringified into `data_json`. Parsing failures or ID mismatches on UPSERT are the usual suspects when saves appear to succeed but nothing shows up later.

---

## 5. Domain Types (`src/types/rubric.ts`)

Key interfaces (field lists condensed):

- **`Rubric`** — `id`, `name`, `title?`, `description?`, `type: RubricType`, `gradingMethod?`, `learningGoalRules?`, `columns`, `rows`, `criteria`, `thresholds`, `gradingScales?`, `masteryThresholds?`, `totalPossiblePoints`, `scoringMode`, `gradedStudents`, `createdAt`, `updatedAt`.
- **`RubricType`** = `'assignment' | 'exam'`. `ScoringMode` = `'discrete' | 'cumulative'`.
- **`Column`** — `id`, `name`, `points`.
- **`Row`** — `id`, `name`, `isBonus?`, `calculationPoints?`, `maxPoints?`, `learningGoal?`, `description?`, `routes?`, `position?`, `requirements?`, `minRequirements?`.
- **`CriteriaCell`** — `rowId`, `columnId`, `description`, `versions?`.
- **`Threshold`** — `min`, `max`, `status`, `label`, `requiresNoLowest?`.
- **`GradedStudent`** — `id`, `studentName`, `selections`, `calculationCorrect?`, `cellFeedback`, `generalFeedback`, `totalScore`, `status`, `statusLabel`, `gradedAt`, `className?`, `rowScores?`, `extraConditionsMet?`, `metRequirements?`, `selectedRoute?`, `rubricVersion?`, `is_self_assessment?`, `sessionStudentId?`.
- **`StudentGradingData`** — in-progress horizontal-grading payload (superset of `GradedStudent` fields used during a session, plus `notMadeRows?`).
- **`HorizontalGradingSessionState`** — `rubricId`, `className`, `studentOrder`, `currentRowIndex`, `currentStudentIndex`, `studentsData`, `startTime`, `rowCompletionTimes`, `studentCompletionTimes`, `savedAt`.
- **`LearningGoalRule`**, **`Class`**, **`ClassStudent`**, **`ClassSession`**, **`SessionStudent`**, **`WizardStep = 1..6`**.

---

## 6. State Management (Zustand stores)

All three stores surface `sonner` toast feedback on async failures/successes.

- **`useRubricStore`** (`src/hooks/useRubricStore.ts`) — Rubric CRUD + in-memory editing.
  - `rubrics[]`, `currentRubric`, column/row/criteria/threshold mutators, `fetchRubrics`, `saveRubric`, `deleteRubric`, `importRubric`, `duplicateRubric`, scoring-mode + learning-goal-rule management.
- **`useResultsStore`** (`src/hooks/useResultsStore.ts`) — Results per rubric.
  - `results: Record<rubricId, GradedStudent[]>`, `fetchResults(rubricId)`, `saveResult(rubricId, student)`, `getResultsByRubric`. Matches existing students by lowercase `studentName`.
- **`useSessionStore`** (`src/hooks/useSessionStore.ts`) — In-progress horizontal grading session.
  - Stored in `localStorage` under `grading_session_${rubricId}`. Supports autosave, hydration on mount, and explicit clear on finalisation.

---

## 7. Rubric Management

- **Rubric Dashboard** (`RubricDashboard.tsx`, `RubricList.tsx`) — browse, create, import/export.
- **Rubric Builder Wizard** (`components/wizard/`) — steps vary by grading methodology:
  - **Standard:** Setup → Columns → Rows → Goals → Criteria → Thresholds.
  - **Mastery:** Setup → Columns → Rows → Mastery Rules.
  - **Exam / Mastery Exam:** question-based point entry with thresholds.
- **Import/Export** (`ImportExportSection.tsx`, `ImportPreviewDialog.tsx`, `lib/rubric-io.ts`) — base64-encoded partial rubric payloads for sharing templates; IDs are stripped on export and regenerated on import.

---

## 8. Grading Interfaces

### Traditional grading — `GradingView.tsx`
One student, full rubric. Orchestrator (~290 lines) delegates to mode-specific panels:
- `StandardGradingPanel.tsx` — column selection + criteria cells + feedback popovers.
- `MasteryGradingPanel.tsx` — pass/fail + requirements checklist.
- `ExamGradingPanel.tsx` — manual point entry + feedback.

Score computation lives in `calculateGradingScore()` in `lib/rubric-calculations.ts`.

### Horizontal grading — `HorizontalGradingView.tsx`
Designed for the "physical stack" workflow: grade one question across all students, then the next question, etc.

- **Hook architecture** (`src/hooks/`):
  - `useHorizontalGrading.ts` (~608 lines) — orchestrator, composes three sub-hooks.
  - `useHorizontalStudents.ts` (~94 lines) — names, LVS class fetching, combobox state.
  - `useHorizontalScoring.ts` (~357 lines) — `studentsData` Map, scoring, mastery helpers, history editing.
  - `useHorizontalSession.ts` (~179 lines) — localStorage autosave + DB hydration on mount.
- **View** (~140 lines) composes sub-components in `src/components/grading/`:
  - `GradingHeader.tsx` — sticky class selector + save status + autosave toggle.
  - `StudentPicker.tsx` — combobox for building the student stack during question 1.
  - `GradingPanel.tsx` — main card with unit info, input, nav buttons.
  - `HistoryPanel.tsx` — current student's prior grades with inline edit.
- **Behaviours:**
  - **Stack building & following:** students added during Q1, then strict stack order for all subsequent questions.
  - **Live validation via `isNextDisabled`:** checks `rowScores` (mastery), `currentManualScore` (exam), or `selectedColumn`/`currentManualScore` (standard).
  - **Autosave:** interval-based to `localStorage`; immediate `saveResult` call on each student completion.
  - **"Not Made / N.v.t." toggle** — bypasses all grading checks and auto-advances.
  - **Calculation points** alongside regular criteria points for exams.
  - **Custom points override** in non-exam rubrics via `GradingInput` to override column defaults.

### Review & mastery
- `ReviewSessionView.tsx` — fetches existing data via `fetchResults`, lets the teacher edit grades; `handleSaveCurrent()` recalculates and posts via `saveResult`.
- **Mastery UI** — pass/fail feedback with requirement checklists; auto-calculates score from `metRequirements.length >= minRequirements`.

---

## 9. Keyboard Shortcuts

Only horizontal grading has keyboard handling, wired directly in `useHorizontalGrading.ts:498-512` as a `window` `keydown` listener (no dedicated hook). Global listener — fires regardless of focus, no modifier guard.

| Key | Action |
|---|---|
| `Enter` | `handleNextStudent()`, guarded by `if (isNextDisabled) return;` |
| `Shift+Enter` | `handlePreviousStudent()` |

No other shortcuts, no auto-advance countdown, no number-key scoring.

---

## 10. LVS, Classes & Sessions

- **`LVSPage.tsx`** — read-only tracking matrix. Uses raw `fetch` against `/api/classes`, `/api/classes/:id/students`, and `/api/results` (does **not** go through Zustand). Correlates results to students by `student_name` (no `student_id` column exists).
- **`CreateClassDialog.tsx`** — add/rename classes + roster.
- Teachers pick a class from the LVS inside the grading view to start a session.

---

## 11. Results & Reporting

- `Results.tsx` — aggregated dashboards.
- `GradedStudentsTable.tsx` — consolidated table with XLSX export.
- `lib/pdf-generator.ts` — rubric PDFs (structure + criteria + thresholds) and results PDFs (grades + feedback) via `jspdf` + `jspdf-autotable`.
- Persistence is always the SQLite `student_results` table; no browser-only storage in the final path.

---

## 12. Utilities (`src/lib/`)

- **`rubric-calculations.ts`** — score aggregation, threshold matching, mastery/exam scoring. `calculateGradingScore()` is the single source of truth for scoring; `calculateStudentScore()` is the horizontal-mode equivalent that accepts a freshly-constructed data object (see quirks §15).
- **`rubric-io.ts`** — `exportRubric()` base64-encodes a partial rubric (IDs stripped); `parseImportString()` decodes + validates + sanitises for reimport as a fresh copy.
- **`excel-state.ts`** — `exportGradingSession()` writes a multi-sheet XLSX (metadata + stringified state + progress); `importGradingSession()` parses it back to `GradingSessionState` for resume.
- **`pdf-generator.ts`** — rubric and results PDFs.
- **`encryption.ts`** — AES (crypto-js) helpers with localStorage key `RUBRIC_PRIVACY_KEY`. Legacy; current local-only architecture does not depend on it, but it still exists for optional privacy-key flows.
- **`supabase.ts`** — stub client kept only to satisfy imports in the disabled auth path.

---

## 13. Internationalisation

- `contexts/LanguageContext.tsx` + `components/LanguageSwitcher.tsx` — React context, localStorage-backed, dot-notation translation lookup.
- Locales live under `src/lib/locales/` (Dutch + English). UI is Dutch-first.

---

## 14. Data-Flow Reference (storage)

### Horizontal grading (`useHorizontalGrading.ts`)
- **In-progress saves:** `useSessionStore` snapshots `studentsData`, routes, indices, and order to `localStorage` every 60 s and on key actions.
- **Immediate API saves:** on "Next Student", compute score/status from a freshly-constructed object and call `saveResult(rubric.id, payload)` directly.
- **Finalisation:** `handleFinishGrading` / `saveAllToCloud` loop over `studentOrder`, post every student via `saveResult`, then `clearSession`.

### Traditional grading (`GradingView.tsx`)
- No `localStorage` session tracking. "Save & Next" / "Save & Exit" calls `saveGradedStudent()` which rebuilds the payload, recalculates, and calls `saveResult`.

### Review mode (`ReviewSessionView.tsx`)
- `fetchResults` on mount; `handleSaveCurrent()` on navigation recalculates bounds and calls `saveResult`.

### LVS (`LVSPage.tsx`)
- Read-only; raw `fetch` only; correlates `student_results.student_name` to `class_students.name`.

### Rubric deletion
- `DELETE /api/rubrics/:id` cascades to `student_results` via the FK `ON DELETE CASCADE`; no orphaned results accumulate.

---

## 15. Known Quirks & Gotchas

1. **Decimal inputs.** Float-bound inputs (exam points, overrides) use local string state or a `number | string` type to prevent `parseFloat()` from stripping intermediate decimals (`"1."` → `"1"`). Empty string is allowed so users can clear values.
2. **React state lag during grading.** `setStudentsData` is async, so `handleNextStudent` must pass the freshly-constructed student object into `calculateStudentScore()` rather than reading it from `studentsData`, which lags one render.
3. **Backend does not hot-reload.** `npm run dev:all` only reloads Vite. After schema or server.js changes, kill the Node process (sometimes via PID) and restart — otherwise you'll see stale 500s.
4. **OneDrive + `better-sqlite3`.** The repo lives in OneDrive; `server/node_modules/better-sqlite3` synced from another OS will ship the wrong native binding (`ERR_DLOPEN_FAILED`). Fix: delete `server/node_modules/better-sqlite3` and run `npm install` inside `server/` to fetch the platform-correct prebuilt.
5. **Launchers must use `dev:all`.** Running `npm run dev` alone means the Express backend never starts → `ECONNREFUSED` on every `/api/*` call. Both launcher scripts are already fixed; don't regress this.
6. **Rubric `type` must come from `data_json`.** Do not read `row.type` from the rubrics table — it's not a column. Reading it overwrites the real type with `undefined` and breaks exam detection.
7. **Threshold totals for exams.** Exam rubrics have no columns; `totalPossiblePoints` must sum `row.maxPoints + row.calculationPoints` per question (see `Step6Thresholds.tsx`).
8. **Dead references silently break handlers.** Scrub removed concepts (`isGuest`, Supabase privacy-key checks) from `onClick` handlers; unbound references that don't throw a visible error will silently no-op the whole interaction.

---

## 16. Known Open Bugs

1. **Progress bar double-counts with standard-mode custom points** [FIXED] — `src/hooks/useHorizontalScoring.ts` `completedCells` memo now branches on grading mode: exam/mastery count `rowScores` keys only; standard mode uses a `Set` union of `selections` and `rowScores` keys (dedupes same-row writes when both column selection and custom-points override are present on the same row).
2. **Remaining `any` type** [LOW] — `src/lib/excel-state.ts:137` still declares `stateMap: Record<string, any>` for reconstructing session state from XLSX rows. Compiles cleanly but bypasses strict safety.
