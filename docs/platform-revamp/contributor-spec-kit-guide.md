# Contributor Agent and Spec Kit Workflow Guide (P4-10)

**Version:** 1.0.0  
**Phase:** P4 — Repository, development tooling, CI, and deployment foundation  
**Status:** RATIFIED  
**Governing Standard:** [`.specify/memory/constitution.md`](../../.specify/memory/constitution.md), [`skills-during-development.md`](../../skills-during-development.md)  

---

## 1. Contributor Agent Operating Sequence

All AI agents and human contributors entering this repository must strictly adhere to the following sequence:

1. **Bootstrap Sequence (AGENTS.md):**
   - Read `.ai/README.md`
   - Read `.ai/transient/sprint/00-current-state.md`
   - Read `.ai/permanent/architecture/01-system-architecture.md`
   - Read `docs/platform-revamp/DAG.md`
2. **Atomic Task Boundaries (1–3 Hours):**
   - Break every feature into verifiable leaf tasks taking no more than 1–3 hours of effort.
   - Do not perform monolithic changes across multiple domains simultaneously.
3. **Layer Manifest Protocol:**
   - Before editing source files, declare which layers are being touched (`skills/gamepad-platform-feature`).
   - If writing a new game, use `skills/gamepad-game-authoring`.
4. **Governed Skill Learning:**
   - After completing non-trivial operational workflows, record or update capabilities in `skills/` and log in `docs/platform-revamp/skill-register.md`.
5. **Continuous Verification:**
   - Run `pnpm typecheck` (zero errors).
   - Run `pnpm test` (100% passing tests).
   - Verify staging isolation before deployment.

---

## 2. GitHub Spec Kit Tooling

The repository has integrated `specify-cli` (Spec Kit) in `.specify/`.
- **Project Constitution:** Located at `.specify/memory/constitution.md`.
- **System Specs:** Authored under `specs/` (001 to 005).
- **Execution DAG:** Tracked at `docs/platform-revamp/DAG.md`.
