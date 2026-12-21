# Interactive Story Engine — Feature Plan & Architecture

> **Status:** Phase 0 Audit **Complete** · Revised Plan incorporating [`story-engine-review.txt`](./story-engine-review.txt) · Ready for **Phase 1 Contract & DAG Review** before broad implementation.

## Objective

Develop a reusable **Interactive Story Engine** inside the existing Game Creator Studio.

The first MVP story is **The Goat and the Wolf** — a short (5–7 min) interactive children's story with synchronized narration, animated scenes, characters, sound, and three simple gameplay interactions.

Initial locales (architected to add more without changing story logic or duplicating the runtime):

- English (`en`)
- Pakistani Urdu (`ur-PK`) — conversational Pakistani Urdu suitable for children
- Hindi (`hi-IN`) — distinct from Urdu, never treated as interchangeable

**Core separation principle:** Prove three milestones independently — **(1) the engine & event model**, **(2) multilingual text & sample narration**, and **(3) TTS automation, Studio workbench & finished story production** — rather than mixing them into one pass.

---

## Phase 0 — Verified Repository & Infrastructure Audit

> **Reuse note:** Roughly **55–60% of supporting platform infrastructure** already exists and should be reused/extended directly. This does **not** mean 55–60% of the Story Engine feature is complete — the 5-track event model, story schemas/validator, runtime, localization pipeline, and narration sync are substantial new work.

### 1. Existing Components to Reuse Directly
- **i18n & RTL foundation:** `apps/web/src/hooks/useTranslation.ts` + `apps/web/src/locales/{en,ur,hi}.json` (already switches `document.documentElement.dir = 'rtl'` for Urdu).
- **Art Bibles & Local GPU / Spiffy pipeline:** `packages/game-engine/src/studio-registries/visual-identity.ts` (`expression_strip`, `pose_strip`, `walk_directional_sheet`, `tileset_modular_platformer`, `world_backdrop`), `scripts/assets/generate-local-gpu.mjs` (GTX 1080 Ti `cu126` + SD 1.5 `dreamshaper_8.safetensors`), `scripts/assets/import-spiffy-pack.mjs` (`< 150 KB` budget), `E:\AI-Tools\GameAssetStudio`, and chroma-key + valley-aware sheet slicing from `apps/web/src/games/critterlink.ts`.
- **Studio Shell & Registries:** `apps/web/src/arcade-suite/components/StudioWorkspaceShell.tsx`, `StudioSpriteViewerModal.tsx`, and `packages/game-engine/src/studio-registries/` (`world`, `entity`, `fx`, `ui`, `project`).
- **AI Gateway & MCP:** `workers/api/src/studio-ai.ts` (multi-provider routing + host allowlist) and `workers/api/src/mcp.ts` (`36` creator / `40` admin tools).
- **HUD & Persistence:** HUD v2 (`StandardGameHud`), D1 (`crickiq-db`), `workers/api/src/ugc.ts`, and `workers/api/src/creator-studio.ts`.

### 2. Existing Components to Extend
- **Locale tags & typography:** Extend `useTranslation.ts` to BCP-47 region tags (`en`, `ur-PK`, `hi-IN`) with deterministic fallback (`ur-PK → ur → en`). Add `Noto Naskh Arabic` / `Noto Nastaliq Urdu` (tall line-height `2.0+` so Urdu ascenders/descenders never clip) and `Noto Sans Devanagari`.
- **`SoundEngine`:** Reuse existing audio mastering bus for ambient/SFX cues and extend with dedicated narration/dialogue playback channel (pause, resume, ducking, failure fallback).
- **Audio storage (`workers/api/wrangler.toml`):** Currently binds D1 + Durable Objects only (**no R2 bucket yet**). Use **static pre-generated files** for Phases 1–3 behind a storage resolver abstraction, and bind **Cloudflare R2** only in Phase 4 when Studio authoring uploads/regeneration are needed. Actual story audio byte size will be measured from generated samples (no hardcoded 15–25 MB assumption).
- **Studio Workbench & MCP:** Add a `stories` tab in `StudioWorkspaceShell` + story MCP tools in Phase 5 after contracts and runtime are proven.

### 3. New Components Genuinely Required
1. **Versioned Story Schemas, Audio Storage Abstraction & Validator** (`packages/game-engine/src/story-engine/`).
2. **5-Track Event-Driven Story Runtime** (`apps/web/src/games/story-runtime.ts`).
3. **Provider-Independent TTS Adapter & Per-Segment Cache** (`workers/api/src/tts-adapter.ts` + authoring CLI) — built in Phase 4 after benchmarking real `ur-PK` and `hi-IN` voices.

---

## Locked Architectural Decisions

| Decision | Locked Choice |
| :--- | :--- |
| Canonical story | One locale-independent definition (`StorySpecV1`) with stable IDs |
| Locale IDs | `en`, `ur-PK`, `hi-IN` (extensible to more locales without runtime changes) |
| Urdu style | Conversational Pakistani Urdu for children (distinct from `hi-IN`, native-reviewed) |
| Runtime model | Event-driven state machine coordinating **5 independent event tracks** |
| Narration playback | Pre-generated, segment-based audio (live TTS never required at runtime) |
| Audio storage | Storage resolver interface in **Phase 1**; static files in Phases 1–3, R2 added in Phase 4 |
| TTS provider | Provider-independent adapter + native voice benchmark **before** committing to Azure/OpenAI/ElevenLabs (`edge-tts` treated as experimental prototyping only, not guaranteed offline production) |
| Language switching | Segment-level switching preserving story node & interaction state; restarts matching segment from `0:00` (no cross-language word-level sync in MVP) |
| Art production | **Minimal art slice in Phase 2** (Goat, Wolf, 1 Forest backdrop, props, ≥1 state/character); full production in Phase 5 |
| Authoring workbench | Studio UI & MCP tools in **Phase 5**, after contracts & runtime are proven |
| `Woodland Trail` scope | Do **not** conflate with Story Engine MVP; keep Story Engine proven via *The Goat and the Wolf* first, then optionally use a *Woodland Trail* narrative episode as Story #2 to test reusability |

---

## Refined 5-Track Event Model & Contracts

The Story Runtime coordinates **five independent event tracks** rather than treating the experience as a linear narration sequence with animations attached:

1. **Story Progression Track** — current node, visited flags, choices, branching rules, scene transitions (can trigger from events, not solely audio completion).
2. **Narration & Dialogue Track** — narrator & character segment playback, optional cue markers (not required), choice-dependent lines, pause/resume/replay/skip, subtitle fallback on audio failure.
3. **Character Animation Track** — concurrent character poses, expressions, entrances/exits, and movement running alongside narration or interactions.
4. **Environment & Sound Effects Track** — backdrop swaps, ambient loops, one-shot SFX triggered during narration or player actions.
5. **Player Interaction Track** — taps, choices, simple minigame/puzzle triggers, pausing/resuming narration when needed, emitting language-independent gameplay events.

### Mid-Scene Language Switching Contract
- Preserve `currentNodeId`, completed interactions, choice history, and animation state.
- If a narration/dialogue segment is actively playing, stop it and load the matching `segmentId` in the newly selected locale from its **beginning**.
- Fall back deterministically (`ur-PK → ur → en` or subtitle-only if audio is missing) without breaking playback or losing progress.

### Phase 1 Audio Manifest & Storage Abstraction Contract
- Every audio reference in `StoryAudioManifestV1` uses a logical asset key + `storage: 'static' | 'r2'`, resolved through a single `StoryAudioResolver` interface.
- Moving from static assets (`apps/web/public/assets/stories/<storyId>/<locale>/...`) to R2-backed assets in Phase 4 requires **zero runtime changes**.
- Track content hash (`sha256(locale + voiceProfileId + text)`), provider/model metadata, version, and `manualUpload: boolean` per segment.

---

## Revised 6-Phase Dependency DAG

```mermaid
flowchart TD
    P0["P0: Studio Audit (Done)"] --> P1["P1: Story Contracts + 5-Track Event Model + Validator + Fixtures"]
    P1 --> P2A["P2A: 5-Track Runtime State Machine"]
    P1 --> P2B["P2B: Minimal Art Slice (Goat, Wolf, Forest, Props)"]
    P2A --> P2C["P2C: Audio/Anim Coordination + 3 Interactions"]
    P2B --> P2C
    P2C --> P3["P3: ur-PK & hi-IN Playback + Language Switch + Sample Audio QA"]
    P3 --> P4["P4: TTS Benchmark + Provider Adapter + Cache + R2 Binding"]
    P4 --> P5["P5: Studio Localization Workbench + MCP Tools + Final Story Assets"]
    P5 --> P6["P6: Full Multilingual QA & Release"]
```

---

## Gated Phase Definitions

### Phase 1 — Data Model, Contracts & Fixtures
- Define versioned schemas in `packages/game-engine/src/story-engine/`: `StorySpecV1`, `StoryMetadata`, `SceneGraph`, `CharacterRef`, `EnvironmentRef`, `NarrationSegment`, `DialogueLine`, `StoryLocalePackageV1`, `VoiceProfileSpec`, `StoryAudioManifestV1` (with `static | r2` storage resolver interface), `StoryEventTrack` types, `ChoiceBranch`, and `StoryProgressState`.
- Implement validator catching missing locale keys, broken branch targets, missing narration refs, and duplicate IDs.
- Author canonical **The Goat and the Wolf** 6-scene fixture + `en`, `ur-PK`, and `hi-IN` locale fixtures.
- Add automated unit tests. **Gate:** Review contracts and DAG before broad implementation.

### Phase 2 — 5-Track Runtime + Minimal Art Slice (Playable English Vertical Slice)
- Build the event-driven 5-track Story Runtime (`apps/web/src/games/story-runtime.ts`) with pause, resume, replay, skip, progress save/restore, and subtitle fallback.
- Produce a **minimal art slice** alongside runtime development using existing ComfyUI/Spiffy/Nano Banana pipelines: Goat, Wolf, 1 Forest backdrop, essential props, and ≥1 expression/animation state per character.
- Wire 6 short scenes and **3 meaningful player interactions** (e.g., guide the goat along a fork, tap to hide/seek help, trigger the clever trick to outsmart the wolf).
- **Gate:** Playable end-to-end English vertical slice verified in desktop & mobile browsers.

### Phase 3 — Multilingual Playback & Sample Narration QA
- Wire `en`, `ur-PK`, and `hi-IN` locale packages with segment-level mid-scene language switching.
- Verify RTL shaping & tall line-height (`Noto Nastaliq Urdu` / `Noto Naskh Arabic`), Devanagari rendering (`Noto Sans Devanagari`), mixed-script text, and long-line wrapping.
- Test with manually prepared sample narration audio clips across all three locales (static storage resolver).
- **Gate:** Verified RTL/Devanagari/language-switch QA with zero progress loss.

### Phase 4 — TTS Benchmark, Provider Adapter, Cache & R2 Storage
- Run a small side-by-side **Pakistani Urdu (`ur-PK`) & Hindi (`hi-IN`) voice benchmark** (naturalness, pronunciation, child-friendliness, narrator vs character contrast) across candidate providers (e.g., Azure Neural, OpenAI, ElevenLabs; `edge-tts` evaluated strictly as experimental prototyping). Evaluate `ur-PK` with native speakers.
- Build provider-independent TTS adapter (`workers/api/src/tts-adapter.ts`) with per-segment regeneration, content-hash caching, retry handling, manual audio upload override, and provider/model metadata versioning.
- Bind **Cloudflare R2** bucket for creator uploads & independent audio updates behind the existing Phase 1 `StoryAudioResolver`. Measure actual codec/bitrate sizes from generated samples.

### Phase 5 — Studio Localization Workbench, MCP Tools & Final Production
- Add a `stories` workbench tab in `StudioWorkspaceShell` (text extraction, translation review/approval, voice profile picker, per-segment preview/regenerate/manual upload).
- Add MCP authoring tools (`studio_create_story`, `studio_validate_story`, `studio_translate_story_locale`, `studio_synthesize_narration_segment`).
- Produce complete narration packs and final artwork for all 6 scenes of **The Goat and the Wolf**.

### Phase 6 — Full Multilingual QA & Release
- Full QA pass across `en`, `ur-PK`, `hi-IN`: RTL layout, Devanagari shaping, mixed scripts, narration/animation coordination, language switching, pause/resume/replay, choices/branches, audio load failures, progress persistence, and mobile performance.
- Document how to author **Story #2** (e.g., a *Woodland Trail* narrative episode to validate engine reusability).

---

## Execution Protocol & Required Phase Deliverables

Work strictly **one gated phase at a time** — do not proceed through multiple phases in one pass. For every phase report:

1. Existing components reused.
2. New components created.
3. Files changed.
4. Architecture and contract decisions.
5. Automated test results.
6. Actual playable verification (where applicable).
7. Outstanding issues and risks.
8. Recommended next phase.

**Engineering principles:** Reuse existing Studio infrastructure · Keep story definition locale-independent · Keep gameplay logic independent of narration · Keep media generation outside gameplay runtime · Make individual assets regenerable · Prioritize a working vertical slice over speculative abstractions.
