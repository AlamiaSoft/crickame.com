New implementation guidance is available in:

`docs/rnd/features/PHASE-06-IMPLEMENTATION-GUIDELINES.md`

PR: https://github.com/AlamiaSoft/crickame.com/pull/7

Read this document together with the original `phase-06-pm-review-brief.md`.

Treat the implementation guidelines as the engineering execution authority. They clarify product defaults, architecture, data contracts, security, implementation sequencing, acceptance criteria, and testing requirements.

Do not start by implementing all five objectives together.

First perform the required discovery and schema/API baseline audit. Then implement in focused increments, with separate PRs and evidence for each.

Preserve the existing GAMEPAD.win work already in progress. Do not deploy, change DNS, perform production migrations, or merge without authorization.