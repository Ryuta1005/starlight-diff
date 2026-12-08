---
name: "speckit-implement"
description: "Execute the implementation plan by processing and executing all tasks defined in tasks.md"
compatibility: "Requires spec-kit project structure with .specify/ directory"
metadata:
  author: "github-spec-kit"
  source: "templates/commands/implement.md"
  version: "1.4.5"
---

## User Input

```text
$ARGUMENTS
```

You **MUST** consider the user input before proceeding (if not empty).

## Pre-Execution Checks

**Check for extension hooks (before implementation)**:

- Check if `.specify/extensions.yml` exists in the project root.
- If it exists, read it and look for entries under the `hooks.before_implement` key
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

1. Resolve `FEATURE_DIR` and `AVAILABLE_DOCS` with `.specify/scripts/bash/check-prerequisites.sh --json --require-tasks --include-tasks`. Run `node .specify/scripts/validate-task-plan.mjs <tasks.md>` before execution and after plan edits. For legacy plans with missing dependency tags, use `--allow-legacy-dependencies` and report that full dependency validation is unavailable. Resolve reported plan errors before execution. Use the declared dependencies and ask if a prerequisite remains ambiguous.

2. Read the approval markers in `FEATURE_DIR/checklists/`. Report the checked and unchecked counts per file. If items are unchecked, obtain the user's decision to proceed unless already given for those items. Preserve the markers and their ownership. The quality review record is separate from this requirements gate.

3. Read the [constitution](../../../.specify/memory/constitution.md), [development rules](../../../docs/src/content/docs/ja/developer/rules/development.md), and master specification and design sections linked by the selected tasks, `spec.md` and `plan.md`. For work within the [review scope](../../../docs/src/content/docs/ja/developer/rules/review.md#目的と適用範囲), complete the applicable design review before implementation. For ordinary documentation changes, verify the documents.

4. Execute ready tasks in declared dependency order. Parallel tasks need `[P]` and disjoint file scopes. Honor declared test-first dependencies. Check ignore and package inclusion rules when the change affects generated or published files.

5. For each changed behavior, identify the case and assertion that observe its acceptance condition. Add missing tests, including a regression case for a bug fix, and exercise the affected paths. If the plan omitted work needed for an agreed condition, update the relevant task, validate the plan and finish the work in this request. Diagnose failures, apply in-scope corrections and verify the result. During review follow the [review policy](../../../docs/src/content/docs/ja/developer/rules/review.md) for line ownership, rechecks and decisions.

6. Compare the resulting diff and test evidence with the requested conditions. Use [the parent review entry](../speckit-review/SKILL.md) for applicable lines, resolve blocking findings and reconcile task progress with the current quality record under the development rules. Continue independent ready work if a specific task is blocked.

## Mandatory Post-Execution Hooks

**You MUST complete this section before reporting completion to the user.**

Check if `.specify/extensions.yml` exists in the project root.

- If it does not exist, or no hooks are registered under `hooks.after_implement`, skip to the Completion Report.
- If it exists, read it and look for entries under the `hooks.after_implement` key.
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

Report the outcome for the requested scope, the behavior covered by new or existing tests and the verification results. For reviewed changes, link the current quality decision. If blocked, name the unmet condition, the evidence and the specific decision or external action needed.
