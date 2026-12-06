---
name: "speckit-tasks"
description: "Generate an actionable, dependency-ordered tasks.md for the feature based on available design artifacts."
compatibility: "Requires spec-kit project structure with .specify/ directory"
metadata:
  author: "github-spec-kit"
  source: "templates/commands/tasks.md"
  version: "1.4.5"
---

## User Input

```text
$ARGUMENTS
```

You **MUST** consider the user input before proceeding (if not empty).

## Pre-Execution Checks

**Check for extension hooks (before tasks generation)**:

- Check if `.specify/extensions.yml` exists in the project root.
- If it exists, read it and look for entries under the `hooks.before_tasks` key
- If the YAML cannot be parsed or is invalid, do not skip silently: tell the user that `.specify/extensions.yml` could not be read (include the parser error) and that no hooks were checked, including any mandatory (`optional: false`) hooks registered there, then continue normally
- Filter out hooks where `enabled` is explicitly `false`. Treat hooks without an `enabled` field as enabled by default.
- For each remaining hook, do **not** attempt to interpret or evaluate hook `condition` expressions:
  - If the hook has no `condition` field, or it is null/empty, treat the hook as executable
  - If the hook defines a non-empty `condition`, skip the hook and leave condition evaluation to the HookExecutor implementation
- When constructing command invocations from hook command names, replace dots (`.`) with hyphens (`-`). For example, `speckit.git.commit` → `$speckit-git-commit`.
- For each executable hook, output the following based on its `optional` flag:
  - **Optional hook** (`optional: true`):

    ```
    ## Extension Hooks

    **Optional Pre-Hook**: {extension}
    Command: `/{command}`
    Description: {description}

    Prompt: {prompt}
    To execute: `/{command}`
    ```

  - **Mandatory hook** (`optional: false`):

    ```
    ## Extension Hooks

    **Automatic Pre-Hook**: {extension}
    Executing: `/{command}`
    EXECUTE_COMMAND: {command}

    Wait for the result of the hook command before proceeding to the Outline.
    ```

    After emitting the block above you MUST actually invoke the hook and wait for it to finish before continuing. Run it the same way you would run the command yourself in this agent/session (the invocation may differ from the literal `{command}` id shown above, e.g. a skills-mode agent runs it as `/skill:speckit-...` or `$speckit-...`). Emitting the block alone does not run the hook.

- If no hooks are registered or `.specify/extensions.yml` does not exist, skip silently

## Outline

1. **Setup**: Run `.specify/scripts/bash/setup-tasks.sh --json` from repo root and parse FEATURE_DIR, TASKS_TEMPLATE_CONTENT, TASKS_TEMPLATE, and AVAILABLE_DOCS list. `FEATURE_DIR` and `TASKS_TEMPLATE` must be absolute paths when provided. `AVAILABLE_DOCS` is a list of document names/relative paths available under `FEATURE_DIR` (for example `research.md` or `contracts/`). For single quotes in args like "I'm Groot", use escape syntax: e.g 'I'\''m Groot' (or double-quote if possible: "I'm Groot").

2. **Load design documents**: Read from FEATURE_DIR:
   - **Required**: plan.md (design change history and unresolved decisions; follow its links to the master design for authoritative architecture, stack, and structure), spec.md (user stories with priorities)
   - **Optional**: data-model.md (entities), contracts/ (interface contracts), research.md (decisions), quickstart.md (test scenarios)
   - **IF EXISTS**: Load `.specify/memory/constitution.md` for project principles and governance constraints
   - Note: Not all projects have all documents. Generate tasks based on what's available.

   **Project quality gates**: Read `docs/src/content/docs/ja/rules/coding.md` and the
   constitution's review requirements. Apply the project workflow below in addition to
   the generic task rules. Do not copy rule text into feature specifications.

   Check the [review scope](../../../docs/src/content/docs/ja/rules/review.md#目的と適用範囲)
   against the planned work. For document-only work with no applicable design review,
   generate document validation tasks instead of independent review tasks or a review
   checklist; preserve existing review artifacts. When review applies, read
   [the common review entry](../speckit-review/SKILL.md), the common coding/review
   rules and the applicable implementation-coding/implementation-review or
   test-coding/test-review pages under the same rules directory. Design uses the
   implementation architecture criteria. Generate separate lane tasks; do not execute
   reviews during generation.

3. **Execute task generation workflow**:
   - Load plan.md for its change history and unresolved decisions; extract technical decisions and project structure from linked master design documents, not from plan.md as a design source
   - Load spec.md and extract user stories with their priorities (P1, P2, P3, etc.)
   - If data-model.md exists: Extract entities and constrained fields, including constraints encoded in field types, and map to user stories
   - If contracts/ exists: Map interface contracts to user stories
   - If research.md exists: Extract decisions for setup tasks
   - Generate tasks organized by user story (see Task Generation Rules below)

- Generate a task-level dependency graph showing prerequisites between tasks and, where useful, a summary of story-level prerequisites
  - Add machine-readable dependency metadata to every task row: `<!-- depends: T001,T002 -->`; use `<!-- depends: none -->` for roots. This graph, not phase placement, line order, or numeric task-ID order, determines execution readiness. Assign unique increasing IDs without claiming they encode execution order.
- Create parallel execution examples per user story
- Validate task completeness (each user story has all needed tasks, independently testable)
- If data-model.md has constrained fields: Verify every constrained field has an explicit, resolving citation to `data-model.md` and its `Entity.field` in at least one implementing task; correct missing or unresolved citations before returning tasks.md
- Run `node .specify/scripts/validate-task-plan.mjs "$FEATURE_DIR/tasks.md"`; resolve duplicate IDs, missing task references, missing/invalid dependency metadata, unknown dependencies, and cycles before reporting success. The validator does not require document order or task IDs to be topological.

4. **Generate tasks.md**: Use TASKS_TEMPLATE_CONTENT (from the JSON output above) as the structure. For compatibility with older setup scripts that omit TASKS_TEMPLATE_CONTENT, read TASKS_TEMPLATE instead. Fill with:
   - Correct feature name from spec.md and the selected feature directory
   - Phase 1: Setup tasks (project initialization)

- Phase 2: Foundational work, with dependency edges only from tasks that actually require it
- Phase 3+: One phase per user story (in priority order from spec.md)
- Each phase includes: story goal, independent test criteria, tests (if requested), implementation tasks
- Final Phase: Polish & cross-cutting concerns
- All tasks must follow the strict checklist format (see Task Generation Rules below)
- Clear file paths for each task
- Dependencies section summarizing explicit task-level edges; phase and story-priority order are not execution constraints
- Parallel execution examples per story
- Implementation strategy section (MVP first, incremental delivery)

## Project Workflow: Mandatory Quality Reviews

When the independent review gate applies, generating tasks also generates a separate
implementation-quality checklist at `FEATURE_DIR/reviews/quality.md`. This is NOT a
requirements-quality checklist and MUST NOT be placed under `checklists/`. Skip this
workflow when independent review does not apply.

1. Load [the review template](assets/quality-review-template.md). Replace its feature
   name and `{{CODING_RULES}}` with a resolving relative link from the generated file to
   `docs/src/content/docs/ja/rules/coding.md`. Retain the rule section anchors. Resolve
   owner links expressed as `{{CODING_RULES}}/../<owner>.md` by resolving the owner
   filename against the directory of the resolved coding-rules path, then computing
   a normalized relative link from the generated file. This also resolves review.md;
   do not leave a file-as-directory URL or add unresolved placeholders.
   Validate that no template placeholders remain and that every link and section anchor resolves
   from the generated file before reporting successful generation.
2. If `reviews/quality.md` does not exist, create it with every item unchecked and no
   review findings or execution evidence prefilled. If it exists, preserve evidence and
   markers. Compare the current template's criteria by meaning, not just ID, against
   the existing checklist. Append only missing criteria, starting above the highest
   existing `REV###` ID; never renumber existing IDs or overwrite review evidence.
   If a criterion changed materially, record the new criterion and require re-review;
   an old marker does not approve a new criterion. Do not treat old approval as evidence
   for new changes; include re-review of changed scope in the task dependencies.
   For new checklists, keep REV001–REV016 unchanged. Use the template's confirmation
   records for lane evidence and overall-gate decisions; do not generate extra REV IDs
   for that evidence.
3. Include these tasks regardless of whether the feature explicitly requests reviews:
   - Establish the review scope and checklist before implementation.
   - Review the master design against the architecture criteria and resolve/review
     findings BEFORE source, test, or fixture implementation tasks may begin. Cite the
     design documents and `reviews/quality.md`; do not mark the review complete now.
   - After initial implementation, test creation, and relevant validation, classify
     files as implementation, test, or shared. For each lane, record the allowed and
     frozen paths and hashes, comparison baseline, and verification environment and
     results. If a change affects both lanes, stop for a human scope decision.
   - **Implementation lane first**: Review product code and runtime configuration for
     coding-rule compliance and architecture against the master design; record those
     outcomes separately. Review and remediate only implementation-owned files. Freeze
     tests, helpers, fixtures, snapshots, and test configuration. Use those unchanged
     tests for unit/E2E regression before passing the lane gate; do not review test quality.
   - **Test lane after the implementation gate**: Freeze product code and runtime
     configuration. Review and remediate only test-owned files, including case inputs
     and outputs, `describe` structure, branches/helpers, and each changed test's
     name-to-observing-assertion correspondence. Measure coverage of changed paths,
     recording scope, results, and uncovered paths or justified exclusions with
     alternative verification. Include measurement setup if needed; do not invent a
     threshold or result. Compare pre/post unit/E2E and confirm the frozen version.
   - **Within each lane**: Add concrete remediation tasks when findings are known and
     require independent re-review on the resulting version. Require P0/P1 resolution
     and human disposition of P2 and exceptions; keep affected tasks incomplete while
     those decisions are pending. A post-test-change failure blocks the lane: require
     a failure report with evidence, candidate causes, and a recommendation, then wait
     for a human decision before changing either side. An approved implementation fix
     is a separate linked implementation-lane task, not part of test remediation.
   - **Overall gate**: Require both applicable lane gates, unit/E2E success on the
     current implementation/test pair, and every review marker's current evidence,
     finding disposition, exception decision, and debt tracking before completion.
4. Use the regular task format, unique increasing task IDs, exact target/evidence paths,
   and explicit dependencies: design gate → initial implementation and validation →
   implementation review/remediation and gate → test review/remediation and gate →
   current-pair regression and overall gate. Encode every edge in per-task dependency
   metadata. Each lane gate depends on its re-review, verification, and human decisions
   where required. Do not label dependent tasks `[P]`. Group tasks for readability,
   but do not imply that group or line order overrides dependencies.
5. If a story is offered as an independently complete MVP, apply the post-implementation
   reviews to that scope before delivery as well as to the final integrated change.
   Identify the MVP's existing `[US#]` labels and exact task IDs in the dependency
   section; do not add a new task label format. Generate review and remediation gates
   before that delivery checkpoint. Evidence must identify the reviewed increment;
   review later increments and the final integrated change separately, without
   implying unimplemented stories have passed review.
6. Where criteria do not apply, require a documented reason and review decision rather
   than silently removing criteria. Applicable tests are required by the coding rules;
   the generic "Tests are OPTIONAL" guidance does not override the project constitution.

Generation MUST NOT execute reviews, mark their tasks complete, or approve requirements
checklists. The completion report must list the review checklist path, the mandatory
review task IDs, and their dependency gates.

## Mandatory Post-Execution Hooks

**You MUST complete this section before reporting completion to the user.**

Check if `.specify/extensions.yml` exists in the project root.

- If it does not exist, or no hooks are registered under `hooks.after_tasks`, skip to the Completion Report.
- If it exists, read it and look for entries under the `hooks.after_tasks` key.
- If the YAML cannot be parsed or is invalid, do not skip silently: tell the user that `.specify/extensions.yml` could not be read (include the parser error) and that no hooks were checked, including any mandatory (`optional: false`) hooks registered there, then continue to the Completion Report.
- Filter out hooks where `enabled` is explicitly `false`. Treat hooks without an `enabled` field as enabled by default.
- For each remaining hook, do **not** attempt to interpret or evaluate hook `condition` expressions:
  - If the hook has no `condition` field, or it is null/empty, treat the hook as executable
  - If the hook defines a non-empty `condition`, skip the hook and leave condition evaluation to the HookExecutor implementation
- When constructing command invocations from hook command names, replace dots (`.`) with hyphens (`-`). For example, `speckit.git.commit` → `$speckit-git-commit`.
- For each executable hook, output the following based on its `optional` flag:
  - **Mandatory hook** (`optional: false`) — **You MUST emit `EXECUTE_COMMAND:` for each mandatory hook**:

    ```
    ## Extension Hooks

    **Automatic Hook**: {extension}
    Executing: `/{command}`
    EXECUTE_COMMAND: {command}
    ```

    After emitting the block above you MUST actually invoke the hook and wait for it to finish before continuing. Run it the same way you would run the command yourself in this agent/session (the invocation may differ from the literal `{command}` id shown above, e.g. a skills-mode agent runs it as `/skill:speckit-...` or `$speckit-...`). Emitting the block alone does not run the hook.

  - **Optional hook** (`optional: true`):

    ```
    ## Extension Hooks

    **Optional Hook**: {extension}
    Command: `/{command}`
    Description: {description}

    Prompt: {prompt}
    To execute: `/{command}`
    ```

## Completion Report

Output path to generated tasks.md and summary:

- Total task count
- Task count per user story
- Parallel opportunities identified
- Independent test criteria for each story
- Suggested MVP scope (typically just User Story 1)
- Format validation: Confirm ALL tasks follow the checklist format (checkbox, ID, labels, file paths)

Context for task generation: $ARGUMENTS

The tasks.md should be immediately executable - each task must be specific enough that an LLM can complete it without context beyond the feature's design documents. This does not require copying those documents into task descriptions.

## Task Generation Rules

**CRITICAL**: Tasks MUST be organized by user story to enable independent implementation and testing.

**Tests are OPTIONAL**: Only generate test tasks if explicitly requested in the feature specification or if user requests TDD approach.

### Checklist Format (REQUIRED)

Every task MUST strictly follow this format:

```text
- [ ] [TaskID] [P?] [Story?] Description with file path <!-- depends: T001,T002 -->
```

**Format Components**:

1. **Checkbox**: ALWAYS start with `- [ ]` (markdown checkbox)
2. **Task ID**: Unique, monotonically increasing identifier (T001, T002, T003...). IDs are not execution order; declared dependencies determine readiness.
3. **[P] marker**: Include ONLY if task is parallelizable (different files, no dependencies on incomplete tasks)
4. **[Story] label**: REQUIRED for user story phase tasks only
   - Format: [US1], [US2], [US3], etc. (maps to user stories from spec.md)
   - Setup phase: NO story label
   - Foundational phase: NO story label
   - User Story phases: MUST have story label
   - Polish phase: NO story label
5. **Description**: Clear action with exact file path

**Examples**:

- ✅ CORRECT: `- [ ] T001 Create project structure per implementation plan <!-- depends: none -->`
- ✅ CORRECT: `- [ ] T005 [P] Implement authentication middleware in src/middleware/auth.py <!-- depends: T003 -->`
- ✅ CORRECT: `- [ ] T012 [P] [US1] Create User model in src/models/user.py <!-- depends: T004,T006 -->`
- ✅ CORRECT: `- [ ] T014 [US1] Implement UserService in src/services/user_service.py <!-- depends: T012 -->`
- ❌ WRONG: `- [ ] Create User model` (missing ID and Story label)
- ❌ WRONG: `T001 [US1] Create model` (missing checkbox)
- ❌ WRONG: `- [ ] [US1] Create User model` (missing Task ID)
- ❌ WRONG: `- [ ] T001 [US1] Create model` (missing file path)
- ❌ WRONG: `- [ ] T001 Create model` (missing explicit dependency metadata)

### Task Organization

1. **From User Stories (spec.md)** - PRIMARY ORGANIZATION:
   - Each user story (P1, P2, P3...) gets its own phase
   - Map all related components to their story:
     - Models needed for that story
     - Services needed for that story
     - Interfaces/UI needed for that story
     - If tests requested: Tests specific to that story
   - Mark story dependencies (most stories should be independent)

2. **From Contracts**:
   - Map each interface contract → to the user story it serves
   - If tests requested: Each interface contract → contract test task [P] before implementation in that story's phase

3. **From Data Model**:
   - Map each entity to the user story(ies) that need it
   - If entity serves multiple stories: Put in earliest story or Setup phase
   - Relationships → service layer tasks in appropriate story phase
   - data-model.md is the canonical source for field constraints (max/min length, nullable/required, enum values, validation rules), including constraints encoded in field types
   - Cite each constrained field explicitly using `data-model.md` and its exact `Entity.field` in the implementing task description; plain text or links are acceptable when both are unambiguous. A shared implementing task may cite multiple fields
   - Associate each cited field explicitly with its canonical definition. A field mention elsewhere in the task is not a citation merely because other fields in that task cite data-model.md
   - Use citations instead of duplicated constraint prose. Do not require verbatim copies of constraints in tasks.md. Do not restate unchanged constraints; state a constraint only when the task adds to or narrows the canonical rule, and identify that task-specific addition or narrowing. Task-specific constraints MUST NOT contradict the canonical field definition

4. **From Setup/Infrastructure**:
   - Shared infrastructure → Setup phase (Phase 1)
   - Foundational/blocking tasks → Foundational phase (Phase 2)
   - Story-specific setup → within that story's phase

### Phase Structure

- **Phase 1**: Setup (project initialization)
- **Phase 2**: Foundational (blocking prerequisites - MUST complete before user stories)
- **Phase 3+**: User Stories in priority order (P1, P2, P3...)
  - Within each story: Tests (if requested) → Models → Services → Endpoints → Integration
  - Each phase should be a complete, independently testable increment
- **Final Phase**: Polish & Cross-Cutting Concerns

## Done When

- [ ] tasks.md generated with all phases, task IDs, and file paths
- [ ] Extension hooks dispatched or skipped according to the rules in Mandatory Post-Execution Hooks above
- [ ] Completion reported to user with task count, story breakdown, and MVP scope
