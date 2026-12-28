# PRD — GamePad AI Production Framework (Portable Game Agent Team)

> **Status:** Approved Architecture Direction (2026-12-28)  
> **Branch:** `feat/tiktok-feed-juicekit`  
> **Source Strategy:** `C:\Users\ali\Downloads\ChatGPT_GamePad-Strategy-Advice_20261228-1808.md`  
> **Companion Docs:** [GAMEPAD-ECOSYSTEM-MASTER-ROADMAP.md](./GAMEPAD-ECOSYSTEM-MASTER-ROADMAP.md) · [ADR-011](../../.ai/permanent/adr/ADR-011-ecosystem-contracts-and-portable-production-agents.md)

---

## 1. Objective & Core Principle

Build a **Game Production Agent System** — not a collection of disconnected prompt assistants — serving two consumers from **one reusable definition set**:

1. **Internal Development (`Google Antigravity` / `AI Studio`):** Eliminates repetitive manual prompting and quality policing across art, UX, gameplay, engineering, and QA.
2. **Creator Studio (User-Facing):** Lets non-developers describe a game in plain English and orchestrate a production team to deliver a verified, playable build.

> **Architectural Invariant:** **GamePad Game Production Intelligence** (specialist contracts, skills, workflows, quality gates, and engine expertise) is the durable Alamia asset. Execution hosts (`Antigravity`, `Creator Studio`) and orchestration frameworks (`LangGraph`, `Agno`, `CrewAI`, `OpenHands`) are **replaceable adapters**.

---

## 2. Three-Layer System Architecture

```text
┌──────────────────────────────────────────────────────────┐
│  Layer 1: GamePad Game Production Intelligence (Owned)   │
│  Portable YAML agent contracts · SKILL.md · Rules · Gates│
└───────────────────────────┬──────────────────────────────┘
                            │
┌───────────────────────────▼──────────────────────────────┐
│  Layer 2: Orchestration & Hybrid Model Routing           │
│  Antigravity Native (AP-1) │ LangGraph / Agno (AP-2+)    │
│  Model Gateway: Local Ollama + Cloud APIs + Cost Budgets │
└───────────────────────────┬──────────────────────────────┘
                            │
┌───────────────────────────▼──────────────────────────────┐
│  Layer 3: Host Tool Adapters (Security Boundary)         │
│  Antigravity (repo/CLI/browser) │ Studio (user workspace)│
└──────────────────────────────────────────────────────────┘
```

### Security Separation (Mandatory)
- **Internal Agents (Antigravity):** Repo read/write, terminal, tests, browser automation, deployment inspection.
- **Creator Studio Agents (Sandboxed):** Scoped strictly to the user's project workspace, approved engine tools, build pipeline, and isolated preview — **zero access** to platform repository, secrets, or infrastructure.

---

## 3. Agent Team Roster & Responsibility Contracts

Avoid vague overlapping personas. Every agent owns defined inputs, deliverables, permissions, quality gates, and escalation rules.

| Agent | Phase | Owns | Required Deliverable | Key Authority |
|---|---|---|---|---|
| **Game Director** | `AP-1` | Vision, scope, orchestration, milestone sign-off | Approved Game Brief & Production Plan | Final delivery call (cannot override failed safety/QA gates) |
| **Game Experience / UX Director** | `AP-1` | Full player journey (splash → first input → HUD → game-over → celebrations → replay) | Screen flows & UX specification | Reject confusing or high-friction player flows |
| **Art Director** | `AP-1` | Visual identity, palette, Luminous 3D consistency, asset specs | Art Direction specification | Enforce visual cohesion across screens/assets |
| **Game Engineer** | `AP-1` | Architecture, engine integration, performance, clean build | Playable, tested build | Select engine-appropriate implementation patterns |
| **QA & Playtesting Agent** | `AP-1` | Real runtime playtesting, screenshots, controls, edge cases, regression | Evidence-backed test & defect report | **Veto power:** may reject builds even if Engineer marks complete |
| **Gameplay Designer** | `AP-2` | Mechanics, difficulty curves, balance, progression loops | Mechanics & balancing specification | Tune challenge fairness before/after QA |
| **Audio Director** | `AP-2` | Music, SFX, ear-safe mixing, emotional feedback cues | Audio plan & integrated assets | Validate audio presence & loudness limits |
| **Release & Compliance Agent** | `AP-2` | Build verification, device matrix, accessibility, COPPA/portal compliance | Verified publishing artifact | Gate production & external portal submission |

### Portable Agent Contract Format (Example)
```yaml
agent:
  id: game-director
  name: Game Director
  version: 1.0
  mission: >
    Own the complete production vision and coordinate specialist
    agents to deliver a finished, verified game.
  responsibilities:
    - Interpret user brief and define production scope
    - Delegate specialist tasks in parallel where independent
    - Resolve specification conflicts against shared brief
    - Review milestones and coordinate defect fixes
  inputs: [user_brief, project_context, engine_capabilities, production_constraints]
  outputs: [game_brief, production_plan, acceptance_criteria, release_decision]
  permissions:
    project_read: true
    project_write: false
    delegate_agents: true
    approve_release: true
  quality_gates: [brief_approved, gameplay_verified, visual_review_passed, qa_passed, build_verified]
  escalation: [conflicting_requirements, budget_exceeded, safety_issue, unresolved_critical_defect]
```

### Mandatory Completion Honesty States
Agents must never collapse these four distinct states:
1. `implemented` — code/assets written
2. `tested` — automated checks executed
3. `verified` — actually launched, played, and visually inspected (screenshots/controls/progression)
4. `production-ready` — passes all QA, performance, compliance, and release gates

---

## 4. Production Workflow & Parallelism

1. **Interpret (`Game Director`):** Produce approved Game Brief, engine choice, target viewports, and acceptance criteria.
2. **Design in Parallel (`Art Director` + `UX/UI Director` + `Gameplay Designer` + `Audio Director`):** Operate concurrently against the shared brief to cut latency and token spend.
3. **Build (`Game Engineer`):** Implement strictly against approved specs and target engine adapter.
4. **Playtest & Challenge (`QA Agent`):** Launch the real game, inspect screenshots, verify controls, progression, and mobile layout; raise defects or veto.
5. **Review & Package (`Game Director` → `Release Agent`):** Resolve defects, confirm brief match, produce verified publishing artifacts.

> **Human-in-the-Loop Gate:** Require explicit owner/user approval before destructive changes, expensive generation jobs, external publishing, or production releases.

---

## 5. Hybrid Local + Cloud Model-Routing Policy

Assign models per **task complexity**, not permanently per agent name. Use automatic escalation and hard token/cost budgets.

| Agent / Task | Preferred Tier | Escalation Rule |
|---|---|---|
| **Game Director** | Strong cloud reasoning model | — |
| **Art Director** | Cloud reasoning + image generation | — |
| **Game Engineer** | Strong cloud coding model | — |
| **UX/UI Director** | Local LLM for routine copy/checklist; cloud for complex flows | Escalate on multi-screen conflict |
| **Gameplay Designer** | Local LLM for tuning tables/variants; cloud for core mechanics | Escalate on balance failure |
| **QA Agent** | Local LLM for routine test-log triage; cloud for difficult defects | Escalate on visual/gameplay failure |
| **Docs / Tagging / Metadata** | Local LLM | — |
| **Code Review** | Local first pass | Escalate to cloud on risk/regression |

> **Hardware Reality Constraint (GTX 1080 Ti · 11 GB VRAM · 32 GB RAM):** Quantized local models handle lightweight sequential tasks (docs, tagging, triage, first-pass checks). Do **not** run multiple heavy coding agents locally in parallel; optimize cost without degrading game quality.

---

## 6. Target Antigravity Plugin Layout (`AP-1`)

Package the MVP team directly as a Git-versioned Antigravity plugin (no custom orchestration server required to start):

```text
gamepad-production-team/
├── plugin.json
├── agents/
│   ├── game-director.md
│   ├── game-ux-director.md
│   ├── art-director.md
│   ├── game-engineer.md
│   └── qa-playtester.md
├── skills/
│   ├── game-production/SKILL.md
│   ├── juicekit-development/SKILL.md
│   ├── kaplay-development/SKILL.md
│   ├── game-experience-contract/SKILL.md
│   ├── visual-quality/SKILL.md
│   └── game-testing/SKILL.md
├── rules/
│   ├── gamepad-standards.md
│   └── production-quality.md
└── hooks/
    └── hooks.json
```

---

## 7. Phased Rollout & OSS Evaluation (`AP-1` → `AP-4`)

| Phase | Deliverable | Exit Criterion / Benchmark |
|---|---|---|
| **AP-1: Internal 5-Agent Plugin** | Native Antigravity plugin (`Game Director`, `UX Director`, `Art Director`, `Game Engineer`, `QA Agent`) + shared `SKILL.md` modules | Reliable invocation on one representative KAPLAY game; compared against single-agent baseline on time, correction cycles, cost, and quality |
| **AP-2: Orchestration & Routing Benchmark** | Evaluate **LangGraph** (durable stateful workflows), **Agno** (per-agent model routing), **CrewAI** (rapid crew prototyping), and **OpenHands** (coding backend) — pick **one** orchestration core (do not stack all four) + hybrid Ollama/cloud router | Lower cost per verified game with zero quality regression; resumable interrupted runs |
| **AP-3: Creator Studio Integration** | Natural-language prompt → orchestrated agent team → live interactive preview, presets (`Quick Prototype`, `Standard Production`, `Premium Production`), workspace-only sandbox | External creator builds & publishes a game from plain English |
| **AP-4: Agent Marketplace** | Third-party specialist agents, custom production presets, paid skills, community-shared workflows | Marketplace revenue contributing to `CM-4` |

### Key Failure Modes to Avoid
- **Premature multi-agent sprawl:** Do not launch 8 agents or custom orchestration before the 5-agent plugin beats single-agent output on 1 real game.
- **Unbounded token cost:** Only activate specialist agents when their domain is needed.
- **Context drift:** Never let Art, UX, and Engineering work from separate unversioned briefs.
- **Static-only QA:** Code inspection never substitutes for launching and playing the rendered game.
