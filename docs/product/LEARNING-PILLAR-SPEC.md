# GAMEPAD.win — Learning Pillar Product & Engineering Specification

**Status:** Incremental product direction and implementation contract  
**Related work:** Phase 06 engineering playbook; Play & Learn matching vertical slice (PR #8)  
**Scope:** Learning experiences across ages; no change to daily-game scoring or Phase 06 competition systems

## 1. Product intent

Learning is a platform pillar, not a kids-only section and not a quiz skin applied to every game. GAMEPAD.win should make room for enjoyable learning experiences in which users discover, practise, reason, experiment and receive useful feedback.

The product promise is **Play. Think. Learn.** Activities must remain engaging as games. Educational value should come from the interaction and progression, not merely from attaching points to trivia questions.

## 2. Learning paths

| Path | Audience / scope | Activity direction | Delivery |
|---|---|---|---|
| Play & Learn | Early learners; age bands should be activity-specific | Matching, picture associations, letters, numbers, shapes, colours, vocabulary and foundational reasoning | Existing first vertical slice in PR #8 |
| Brain Gym | Children, teens and adults | Logic, patterns, memory, mental maths, problem-solving and spatial reasoning | Planned |
| Knowledge Quests | Broad audience with difficulty tiers | Themed science, geography, history and general knowledge exploration | Planned |
| Language Lab | Beginner through advanced | Vocabulary, spelling, grammar, sentence construction and language practice | Planned |
| Daily Learning | All ages, selected by level | Short, repeatable learning challenge with a clear daily completion state | Planned |

Do not launch empty categories as if they were finished products. The hub deliberately labels future paths as planned. Add a path to active navigation only when it has a real, tested activity.

## 3. Experience and pedagogy principles

- **Play before assessment:** favour discovery, manipulation, matching, construction and experimentation over question-after-question quizzes.
- **Appropriate challenge:** use age bands and difficulty levels as guidance, not as a substitute for observing real users. Difficulty must be configurable per activity.
- **Useful feedback:** explain or demonstrate why an answer works. Avoid shaming, harsh failure states or speed pressure for early learners.
- **Progression:** introduce concepts in small steps; vary examples; revisit skills without making repetition feel punitive.
- **Accessible interaction:** large touch targets, readable type, clear contrast, keyboard support where relevant, reduced-motion support and no audio-only instructions.
- **Honest claims:** do not claim measured learning outcomes until an activity has been evaluated with an appropriate methodology.

## 4. Shared activity model

Build reusable activity engines and content packs rather than one bespoke application per subject.

A content pack should declare, at minimum:

- stable pack and activity identifiers;
- path/category and subject;
- intended age band and difficulty;
- locale and language;
- learning objectives expressed as observable skills;
- content items and accepted answers;
- activity-engine type and validated configuration;
- version, attribution/licensing and review status.

The activity runtime owns interaction and validation. Content packs supply data. Keep content separate from presentation so the same engine can support multiple subjects and languages.

Avoid introducing a generic authoring CMS, AI-generated curriculum pipeline or complex taxonomy before there are enough high-quality packs to justify them.

## 5. Progress, identity and privacy

- Start local-first for low-risk personal progress where appropriate. Make clear when progress is stored only on the current device.
- Do not require a child profile, real name, date of birth, location, school, photo, microphone or account to play an early-learning activity.
- Do not put child-mode activity on public leaderboards, social challenges, public profiles, chat or friend discovery.
- Do not reuse competitive daily-game metrics as a proxy for learning.
- If cross-device progress or accounts are later proposed, define parental consent, retention, deletion, access control and jurisdictional compliance before implementation.
- Store only the minimum progress signal needed for the feature. Prefer local aggregate/completion state over detailed behavioural tracking.
- Keep adult competitive systems and child-oriented experiences clearly separated in navigation, data collection and social affordances.

## 6. Progression and measurement

Separate these concepts; do not collapse them into a single score:

- **Participation:** an activity was started.
- **Completion:** the activity reached its intended end state.
- **Demonstrated skill:** the user completed a defined task correctly.
- **Mastery/proficiency:** only use when there is a defensible repeated-evidence model and sufficient sample size.

Initially, show understandable feedback such as activities tried, packs completed and skills practised. Avoid public rankings and unsupported mastery percentages. A streak may encourage a habit but must never be represented as proof of learning.

## 7. Architecture and Phase 06 compatibility

This pillar should reuse the existing Vite multi-page web application and shared TypeScript packages where appropriate. It must not fork the platform or introduce a second identity/game runtime.

Phase 06 alignment requirements:

1. Preserve existing game IDs, player IDs, challenge codes, historical results, API response fields and UTC daily-game semantics.
2. Keep learning activities outside the four-game Daily Grand Slam score, leaderboard, streak, duel and trophy calculations unless a future product decision explicitly defines an eligible activity and server-authoritative rules.
3. Do not send learning activity scores into the daily-game result/challenge endpoints.
4. Do not add D1 tables or Worker endpoints for the initial local-first vertical slice. Any later persistence proposal needs a schema review, migration tests, indexes, data-retention rationale and rollback plan consistent with the Phase 06 playbook.
5. Keep learning-specific content and progress types separate from competitive daily-game result DTOs.
6. The browser may own local activity interaction, but any future server-recognised achievement or competitive result must be validated server-side. Never trust client-authored scores for competition.
7. Reuse the existing build, test, lint and typecheck pipelines. No new paid services, external AI runtime or production configuration changes.
8. Ship in small PRs with acceptance criteria, tests and a rollback story. Do not deploy or change DNS/domain configuration as part of this work.

## 8. Initial implementation sequence

1. **Play & Learn:** complete and validate the existing matching-game vertical slice on real touch devices; refine content after observing children use it.
2. **Learning hub:** provide a single entry point that explains the pillar and exposes only genuinely playable experiences. The hub in this branch links to the Play & Learn route supplied by PR #8.
3. **Brain Gym:** add one strong reusable activity (for example, pattern completion or spatial reasoning) and a small reviewed content pack.
4. **Knowledge Quests or Language Lab:** choose based on observed demand and content quality; do not build both empty shells.
5. **Daily Learning:** only after there are enough activities to rotate without shallow repetition. Keep its completion/progression model separate from the four daily competitive games.

## 9. Acceptance criteria for this increment

- A dedicated learning hub page is reachable at `/learning.html`.
- The hub communicates the all-ages learning direction and clearly distinguishes available from planned paths.
- The only active path links to the Play & Learn page (`/learn.html`), which is delivered independently in PR #8.
- Future paths are descriptive but not falsely presented as playable.
- No daily-game score, streak, leaderboard, duel, trophy, API or D1 contract is changed.
- No new personal data collection, account requirement, third-party analytics or paid service is introduced by the hub.
- Existing build/typecheck/test workflows remain the validation mechanism.

## 10. Explicit non-goals

- Rewriting Phase 06 or combining its implementation branch with learning work.
- Changing CrickIQ, GridLock, Minefield or CodeBreak scoring.
- Creating a public leaderboard for children.
- Launching all five paths at once.
- AI tutoring, generated curricula, voice capture or parental dashboards in this increment.
- Production deployment, DNS changes, schema migrations or paid infrastructure.
