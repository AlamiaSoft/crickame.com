# GamePad Expert Agent Creator — Product & Technical Specification

**Working name:** Coach-to-Agent / Expert Agent Studio  
**Status:** Proposed; dependent on the AI Arena architecture and revamp prerequisite gate.

## 1. Product goal

Allow a skilled player to teach GamePad their personal game knowledge and strategic style, then create, test, version and publish an AI agent representing that expertise—without requiring programming or machine-learning knowledge.

The expert is a creator and rights-holder, not merely a source of anonymous training data.

## 2. Teaching modes

### A. Explain
The expert describes a strategy in natural language or voice:
- What situation triggers the strategy?
- What information is considered?
- What action is preferred?
- Why is that action preferred?
- What exceptions or counterexamples exist?

The system converts this into structured candidate rules for review. It must not silently publish unverified model interpretations as expert truth.

### B. Demonstrate
The expert plays normal matches. GamePad records:
- Authoritative public observation for the expert's seat.
- The expert's own private observation.
- Legal actions available at decision time.
- Chosen action and timestamp.
- Ruleset/engine version.
- Optional strategy annotation.

Never record or expose opponents' hidden information in the expert's training dataset.

### C. Explain + demonstrate
Associate a voice/text explanation with a specific recorded decision. This is the highest-value training data because the action is paired with the expert's intent.

### D. Review and correct
Show a replay with:
- The observed situation.
- Legal options.
- Expert action.
- Candidate agent action.
- Difference and explanation.
- Expert feedback: accept, reject, edit rule or add exception.

## 3. Creation workflow

1. Choose a supported game and start a private teaching workspace.
2. Select an existing agent baseline or start a new agent.
3. Explain strategies, demonstrate matches or import permitted GamePad match replays.
4. Review extracted strategy rules and training examples.
5. Generate a private draft agent version.
6. Run an offline evaluation against baseline agents and held-out expert matches.
7. Review decisions and provide corrections.
8. Repeat until quality thresholds are met.
9. Publish a versioned agent profile with creator attribution, strategy description and visibility/license settings.
10. Monitor usage, ratings, feedback and revenue eligibility.

## 4. Training pipeline

Initial release:
- Structured strategy extraction from text/voice.
- Human-reviewed rule representation.
- Curated observation/action demonstrations.
- Retrieval of relevant demonstrations at decision time where appropriate.
- Rule-based or hybrid execution.
- Offline benchmark and regression tests.

Later options:
- Behavior cloning / imitation learning.
- Supervised policy training.
- Reinforcement learning or self-play refinement.
- Model fine-tuning where cost, data volume, licensing and quality justify it.

Do not make GPU model training a prerequisite for the first release. A structured, inspectable strategy package plus existing heuristic/runtime adapters can deliver the first useful product.

## 5. Strategy package schema (conceptual)

A published skill/strategy package should include:
- Skill ID, version and creator ID.
- Game/ruleset compatibility.
- Strategy name and description.
- Situation/precondition.
- Permitted observation fields.
- Priority and decision guidance.
- Preferred action pattern or demonstration references.
- Exceptions and counter-strategies.
- Provenance and consent.
- Evaluation metrics, confidence and limitations.
- License/reuse/monetization policy.

The package must be machine-readable, versioned, reviewable and portable across compatible agent runtimes.

## 6. Quality and evaluation

- Split demonstrations into training, validation and held-out evaluation sets.
- Avoid testing only against the expert's own matches.
- Balance seats and deal seeds.
- Compare with novice/intermediate/expert baseline agents.
- Measure legal action rate, win/clear rate, match outcomes, decision latency, cost and consistency.
- Show uncertainty and sample size; do not claim an agent is "expert-level" based on a handful of matches.
- Detect overfitting, leakage and duplicate examples.
- Expert approves publication and can withdraw/deprecate a version.

## 7. Creator rights and attribution

- The creator retains ownership of their original explanations and strategy content, subject to the platform's published terms.
- GamePad receives only the explicit license needed to process, host, evaluate and distribute the content under the creator's selected visibility.
- Do not train shared foundation models on private creator data without separate explicit consent.
- Attribute creator and skill versions in agent profiles and match records.
- Define royalty/usage-share terms before paid distribution.
- Provide takedown, deletion and version deprecation workflows.

## 8. User experience

The studio should feel like teaching a player, not configuring an ML pipeline:
- "Show me how you play" onboarding.
- Voice-first and text-supported explanation.
- Replay with decision annotations.
- Side-by-side expert and agent choices.
- Plain-language improvement suggestions.
- One-click private testing.
- Publish preview and creator profile.

## 9. Initial Bhaabi example

An expert may teach:
- How to preserve a high card when leading.
- How to identify a short suit and create a future void.
- When to shed a dangerous high card through Thoka.
- How to infer played cards from public trick history.
- How to avoid becoming the last player holding cards.
- How to adapt strategy to remaining players and endgame state.

The studio must capture why the expert chose a move, not merely imitate card IDs. Strategy must be evaluated against canonical Bhaabi rules and the exact ruleset version.

## 10. Acceptance criteria

- A non-programmer can create a private draft agent using voice/text and/or demonstrations.
- Each demonstration stores only seat-authorized observations and legal actions.
- The expert can annotate and correct a decision.
- Strategy extraction produces a reviewable versioned package.
- Draft agent can be evaluated against a fixed benchmark suite.
- Agent performance is compared against baselines with sample counts and uncertainty.
- Creator explicitly approves publication and license.
- Published agent versions are immutable; new edits create a new version.
- Creator can unpublish/deprecate and request deletion subject to audit/legal retention requirements.
