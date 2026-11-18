# GamePad Platform Revamp — Contribution & Task Governance Workflow

**Governing Standard:** [Project Constitution](file:///e:/Alamia/crickame.com/.specify/memory/constitution.md)  
**Program Working Branch:** `revamp/platform-foundation`  
**Preservation Baseline:** `archive/pre-platform-revamp-2026-11-18`  

---

## 1. Branch Strategy

- **`main`**: Historical production baseline (`e40e2ea`). Sealed against direct pushes.
- **`archive/pre-platform-revamp-2026-11-18`**: Immutable preservation branch of the pre-revamp code.
- **`revamp/platform-foundation`**: Primary integration branch for the revamp program.
- **Feature Branches**: For cohesive feature sets, branch from `revamp/platform-foundation` using the naming convention:
  - `feat/revamp-<feature-slug>`
  - `fix/revamp-<issue-slug>`
  - `spike/revamp-<topic-slug>`

---

## 2. Commit Message Standards

Follow Conventional Commits v1.0.0:
```text
<type>(<scope>): <short description in present tense>

[optional body explaining motivation, invariants, and tradeoffs]

[optional footer referencing task IDs or breaking changes]
```

### Allowed Types
- **`feat`**: A new user-facing or platform capability.
- **`fix`**: A bug fix or security patch.
- **`docs`**: Documentation, architecture decision records, or DAG updates.
- **`test`**: Adding, refactoring, or updating automated tests.
- **`refactor`**: Code changes that neither fix a bug nor add a feature.
- **`chore`**: Maintenance, build system, or dependency updates.

### Allowed Scopes
`engine`, `card`, `puzzle`, `kids`, `api`, `web`, `admin`, `auth`, `rooms`, `wallet`, `staging`, `skills`, `revamp`.

---

## 3. Pull Request & Review Gates

Every PR targeting `revamp/platform-foundation` must include:
1. Linked Spec Kit feature ID or DAG task ID.
2. Layer Manifest declaration (which layers are touched: D1, Shared Contracts, Hono Worker, Session Store, DO, R2).
3. Verification Evidence: Exact terminal output of `pnpm typecheck`, `pnpm test`, and `pnpm build`.
4. Staging validation notes if edge routes or frontend templates were changed.
5. Zero secrets, credentials, or sensitive player data in code or fixtures.

---

## 4. Task Sizing & DAG Notation Standards

### I. 1–3 Hour Granularity Rule
Each leaf task in `docs/platform-revamp/DAG.md` and feature `tasks.md` must be scoped to **1 to 3 hours of focused engineering work**.
- If an implementation task exceeds 3 hours, it must be subdivided into:
  - Contract / Interface definition task (1h)
  - Core domain logic & unit test task (2h)
  - Integration & E2E verification task (2h)

### II. Task Sizing Effort Codes
- **`XS`** (< 1 hour): Documentation updates, configuration tweaks, minor schema adjustments.
- **`S`** (1–3 hours): Standard leaf task; bounded component, adapter implementation, or endpoint with tests.
- **`M`** (3–6 hours): Split required into 2 atomic subtasks.
- **`L`** (> 6 hours): Major epic; requires a dedicated Spec Kit specification and DAG phase.

### III. Task Status Lifecycle
- **`TODO`**: Not yet started. Prerequisites may or may not be complete.
- **`BLOCKED`**: Prerequisites incomplete or awaiting external dependency/clarification.
- **`IN PROGRESS`**: Currently being executed in the active development batch.
- **`DONE`**: Implementation merged with green tests, commit reference, and verified artifact.
- **`CONSTRAINED`**: Deferred or constrained by explicit product owner policy.
