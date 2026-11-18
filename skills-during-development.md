## Reusable Skill Extraction & Continuous Reuse

Throughout the GamePad platform revamp and implementation, continuously identify opportunities to extract reusable capabilities from your execution into the Alamia Skills System.

The objective is to reduce repeated analysis, planning, prompting, context consumption, and token usage across this project and future projects.

### 1. Identify Skill Candidates

As you execute tasks, look for repeatable processes, technical procedures, decision frameworks, validation routines, and workflows that could be reused.

Potential candidates include:

- Repository discovery, architecture assessment, and baseline auditing.
- Specification-Driven Development (SDD) workflows.
- Architecture decision records and technology evaluation.
- Cloudflare Workers deployment and isolated staging setup.
- Durable Objects and real-time multiplayer architecture.
- Database migration and environment isolation.
- Game engine and category-engine development patterns.
- Testing, regression analysis, and deployment verification.
- Git branching, checkpointing, and incremental delivery.
- Documentation and DAG/task tracking.

These are examples, not a requirement to create a separate skill for each.

### 2. Apply a Strict Extraction Standard

Before creating a skill, establish that the procedure is:

- Reusable beyond the immediate task.
- Repeatable with reasonably predictable inputs and outputs.
- Supported by actual execution experience or validated technical evidence.
- Valuable enough to justify its maintenance.
- Clearly distinguishable from existing skills.

Do not extract speculative procedures, one-off fixes, project-specific decisions, or generic instructions that add no reusable capability.

### 3. Discover Before Creating

First inspect the existing Alamia Skills System and its current skill registry.

For each candidate:
1. Search for an existing skill that already covers the capability.
2. Reuse or improve an existing skill where appropriate.
3. Create a new skill only when there is a genuine capability gap.
4. Avoid duplicate or overlapping skills.

Follow the existing repository conventions and skill format. Do not invent a parallel skill architecture.

### 4. Build Skills from Actual Execution

A skill should capture practical knowledge, not merely a summary of what happened.

Where appropriate, include:

- Purpose and scope.
- When to invoke the skill.
- Required inputs and prerequisites.
- Step-by-step execution procedure.
- Decision rules and constraints.
- Tools and integrations.
- Validation and acceptance criteria.
- Common failure modes and recovery procedures.
- Expected outputs and handoff format.
- Relevant references and examples.

Keep reusable procedures separate from GamePad-specific configuration and decisions. Parameterize project-specific values instead of hardcoding them into generic skills.

### 5. Reuse Skills During This Project

Do not wait until the end of the revamp to start using extracted skills.

Once a skill is sufficiently validated:

1. Register it in the Alamia Skills System.
2. Invoke it for subsequent matching tasks.
3. Pass only the necessary project-specific context.
4. Record gaps or improvements discovered during reuse.
5. Update the skill when evidence justifies a change.

Avoid repeatedly rediscovering information already captured in a validated skill.

### 6. Measure Whether This Actually Saves Work

Track, at a practical level:

- Repeated work eliminated.
- Planning or analysis steps avoided.
- Token/context consumption reduced where measurable.
- Execution consistency improved.
- Remaining limitations or manual steps.

Do not claim token savings without evidence. Prefer concise skill references and structured outputs over copying entire skill contents into every task.

### 7. Maintain Skill Quality and Project Focus

Skill extraction must run alongside development, not become a distraction from it.

- Do not pause implementation to create unnecessary skills.
- Do not create a skill for every DAG task.
- Do not let skills override GamePad's approved architecture decisions, security requirements, or project-specific instructions.
- Keep skills versioned and maintainable.
- Record newly created or updated skills in a project skill register, including their purpose, location, validation status, and where they were reused.

### Expected Outcome

By the end of the GamePad revamp, we should have:

1. A working GamePad platform.
2. A documented and traceable implementation.
3. A curated collection of validated, reusable engineering skills.
4. Evidence that those skills were actually reused during development.
5. A foundation for incorporating these capabilities into the broader Alamia Skills System and future AI-assisted software projects.

**Core principle: Learn once, formalize when validated, reuse repeatedly, and improve through feedback.**