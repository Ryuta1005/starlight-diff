---
name: "speckit-analyze"
description: "Check a task plan against the linked master specification and design for implementation, verification, and dependency gaps. Read-only."
compatibility: "Requires spec-kit project structure with .specify/ directory"
metadata:
  author: "github-spec-kit"
  source: "templates/commands/analyze.md"
  version: "1.4.5"
---

## User Input

```text
$ARGUMENTS
```

You **MUST** consider the user input before proceeding (if not empty).

## Pre-Execution Checks

**Check for extension hooks (before analysis)**:

- Apply the hook steps only to read-only hooks. Report an incompatible writing hook and stop if it is mandatory.
- Check if `.specify/extensions.yml` exists in the project root.
- If it exists, read it and look for entries under the `hooks.before_analyze` key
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

    Wait for the result of the hook command before starting the analysis.
    ```

    After emitting the block above you MUST actually invoke the hook and wait for it to finish before continuing. Run it the same way you would run the command yourself in this agent/session (the invocation may differ from the literal `{command}` id shown above, e.g. a skills-mode agent runs it as `/skill:speckit-...` or `$speckit-...`). Emitting the block alone does not run the hook.

- If no hooks are registered or `.specify/extensions.yml` does not exist, skip silently

## Analysis

After `$speckit-tasks`, check whether the current change can be implemented and verified from its plan. This is a read-only analysis governed by the [constitution](../../../.specify/memory/constitution.md).

1. Run `SPECIFY_FEATURE_NO_PERSIST=1 .specify/scripts/bash/check-prerequisites.sh --json --require-spec --require-tasks --include-tasks` from the repository root. Report any missing prerequisite and stop if it prevents analysis. Use `spec.md` and `plan.md` to identify the change scope and open decisions. Follow the master specification and design links, including the acceptance criteria associated with the in-scope requirements. Read relevant supplemental evidence when referenced.
2. Run `node .specify/scripts/validate-task-plan.mjs <tasks.md>` under the [development rules](../../../docs/src/content/docs/ja/developer/rules/development.md#タスクの実行委譲進捗管理). Use legacy compatibility mode only for a legacy plan with missing dependency metadata and state its limits. Use the validator's structural findings and check whether the declared edges miss an actual prerequisite.
3. For each in-scope requirement, acceptance condition and technical constraint that requires work, look for the corresponding implementation work and applicable verification work separately. A task or clearly scoped task group with a resolvable reference counts when the work covers the condition or constraint. Use existing applicable tests if the plan identifies how they cover the change. A broad reference without corresponding work leaves a gap. Use the [test rules](../../../docs/src/content/docs/ja/developer/rules/test-coding.md#テストと変更範囲) to judge which test work is needed. Check model details only for models introduced or changed by this work, using the relevant master design. Existing section references and IDs are sufficient when they identify the applicable content.
4. Report substantive gaps, conflicts, unresolved decisions, and duplication that could drift. Cite the affected source section and task IDs (or the missing task), including for work outside the requested scope. Check recommendations together so they keep the information in its owning document and avoid conflicting edits. Combine findings with the same cause.
5. Use the following severity levels and state which findings prevent safe implementation.

| Severity | Impact |
| --- | --- |
| CRITICAL | A material contradiction between authoritative sources, a serious constitution violation, or missing information or dependencies that make the planned work impossible to implement or verify safely. |
| HIGH | Required implementation or verification work is missing, or the task plan materially disagrees with the authoritative design. |
| MEDIUM | Ambiguous interpretation or duplicated statements likely to drift. |
| LOW | Wording, formatting or minor redundancy with no effect on execution or verification. |

Report a compact list of findings and any limits on coverage. A working reference, lack of a supplemental document or purely editorial issue is not an implementation blocker. If a reference is insufficient, identify the actual information or work that cannot be traced. Keep remediation suggestions read-only.

## Post-Execution Hooks

After reporting, check if `.specify/extensions.yml` exists in the project root. Apply the same read-only hook rule as above.

- If it exists, read it and look for entries under the `hooks.after_analyze` key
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

    **Optional Hook**: {extension}
    Command: `/{command}`
    Description: {description}

    Prompt: {prompt}
    To execute: `/{command}`
    ```

  - **Mandatory hook** (`optional: false`):

    ```
    ## Extension Hooks

    **Automatic Hook**: {extension}
    Executing: `/{command}`
    EXECUTE_COMMAND: {command}
    ```

    After emitting the block above you MUST actually invoke the hook and wait for it to finish before continuing. Run it the same way you would run the command yourself in this agent/session (the invocation may differ from the literal `{command}` id shown above, e.g. a skills-mode agent runs it as `/skill:speckit-...` or `$speckit-...`). Emitting the block alone does not run the hook.

- If no hooks are registered or `.specify/extensions.yml` does not exist, skip silently

## Context

$ARGUMENTS
