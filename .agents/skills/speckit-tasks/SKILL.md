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

    Wait for the result of the hook command before generating tasks.
    ```

    After emitting the block above you MUST actually invoke the hook and wait for it to finish before continuing. Run it the same way you would run the command yourself in this agent/session (the invocation may differ from the literal `{command}` id shown above, e.g. a skills-mode agent runs it as `/skill:speckit-...` or `$speckit-...`). Emitting the block alone does not run the hook.

- If no hooks are registered or `.specify/extensions.yml` does not exist, skip silently

## Task generation

1. Run `.specify/scripts/bash/setup-tasks.sh --json` from the repository root. Use `FEATURE_DIR` and `TASKS_TEMPLATE_CONTENT` (or `TASKS_TEMPLATE` with an older setup script). Read the [constitution](../../../.specify/memory/constitution.md), `spec.md` and `plan.md`, then follow the links to the master specification and design sections in scope. Read supplemental material when linked and relevant to the work.
2. Derive the work from those sections. Include the implementation and test work needed to cover the change under the [test rules](../../../docs/src/content/docs/ja/rules/test-coding.md#テストと変更範囲). Give each task an action and target file path. Link to the section defining the applicable requirement, acceptance condition or constraint from the task or its clearly scoped group. A reference that identifies the applicable content is sufficient. Specify task-specific setup, inputs or verification methods where needed to execute the work.
3. Use the task rows in the resolved template as the format. Keep existing task IDs and applicable progress evidence when revising a plan. Group by story or work when helpful and keep existing story labels where they apply. Mark `[P]` only for work that can run alongside other ready tasks with disjoint file scopes.
4. Check that each in-scope obligation requiring work is covered by the planned implementation and applicable verification. Existing tests count where the plan identifies the relevant coverage and how it will be verified. Use the [review scope](../../../docs/src/content/docs/ja/rules/review.md#目的と適用範囲) to decide which review tasks apply. Plan document validation for document-only work outside that scope.
5. Validate the finished `tasks.md`, including any review tasks, with `node .specify/scripts/validate-task-plan.mjs <tasks.md>` as directed by the [development rules](../../../docs/src/content/docs/ja/rules/development.md#タスクの実行委譲進捗管理).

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
3. Derive the applicable review tasks from the [development rules](../../../docs/src/content/docs/ja/rules/development.md#spec-kit-のレビュー運用) and [review rules](../../../docs/src/content/docs/ja/rules/review.md). Use the single [review entry](../speckit-review/SKILL.md) for execution. Encode the required order in task dependencies: review scope and design gate → initial code and test work and validation → implementation lane with tests frozen → test lane with implementation frozen → current-pair regression and overall gate. Each lane gate depends on its applicable verification, remediation, re-review and decisions. Plan coverage verification under the test lane. Apply the gates to any independently delivered MVP and final integration.

Generate review tasks and checklist entries without recording decisions or results. Preserve existing requirements approvals.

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

Report the task path, validation result and, when applicable, the review checklist and gate task IDs.
