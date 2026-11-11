# ADR-004: Automated Content Generation Pipeline & Exception-Only Oversight

## Status
**Accepted** (Amending D2C / D2D specifications per `docs/rnd/review-0.1.md`)

## Context
The initial design required an administrator to manually author, format, verify, and publish a daily quiz every single day. This creates an operational dependency, introduces human bottleneck failure modes (e.g., forgotten weekend publication, illness), and prevents scaling. 

Furthermore, generating daily trivia using external generative LLM APIs would violate ADR-001 (Zero Paid External APIs) and risk hallucinations of cricket statistics and facts.

## Decision
1. **Automated, Deterministic Generation Engine**:
   - Replace manual daily quiz creation with an automated, rule-based generation pipeline.
   - Generation is powered by structured, verified cricket entity datasets (players, matches, bowling figures, records) combined with parameterized **Puzzle Templates**.
   - No runtime LLM dependency: Facts, clues, and progressive hints are assembled deterministically from the verified knowledge base.
2. **Automated Validation & Uniqueness Verification**:
   - The generator asserts that generated clue combinations uniquely resolve to a single correct entity.
   - Checks for duplicate puzzles and enforces progressive hint difficulty ordering.
3. **30-Day Auto-Replenishing Queue**:
   - The scheduler maintains a rolling inventory of at least 30 verified puzzles scheduled in advance.
   - When inventory dips below threshold (e.g., < 14 days), an automated replenishment routine runs to generate and schedule the next batch.
   - A dedicated fallback queue of verified evergreen puzzles ensures the daily game never goes blank.
4. **Exception-Only Admin Dashboard**:
   - The admin UI transitions from a daily operational requirement to an **exception-handling and quality oversight interface** (inventory health monitor, swap/replace a scheduled puzzle, preview future batches).
5. **Domain-Neutral Architecture**:
   - The puzzle generation engine, template contracts, queue manager, and validation logic are built domain-agnostically in `packages/puzzle-engine`, enabling future expansion into FootballIQ, TennisIQ, etc.

## Consequences
- **Positive**: Eliminates daily administrative labor. The system can operate unattended for months with zero operational friction. Zero hallucinations and zero recurring AI API costs.
- **Trade-offs**: Requires building the template engine, entity knowledge schemas, and automated uniqueness validation up front.
