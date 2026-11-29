---
name: speckit-bug-fix
description: Apply the remediation from a bug assessment and record what was changed
compatibility: Requires spec-kit project structure with .specify/ directory
metadata:
  author: spec-kit-core
  source: bug:commands/speckit.bug.fix.md
  version: 1.0.2
---

# Fix Bug

Apply the remediation that was proposed by `$speckit-bug-assess` and record the changes in a fix report at `.specify/bugs/<slug>/fix.md`. This command is **only** valid after an assessment exists for the given slug.

## User Input

```text
$ARGUMENTS
```

The user input should identify the bug to fix. Accept any of:

- `slug=<bug-slug>` or `--slug <bug-slug>` or just a bare slug-like token.
- A path that contains the slug (e.g. `.specify/bugs/login-timeout/`).
- **Nothing** — fall back to context (see below).

## Slug Resolution

Resolve `BUG_SLUG` in this order, stopping at the first match:

1. **Explicit user input** — a slug passed in `$ARGUMENTS` (any of the forms above).
2. **Conversation context** — if the current session has just run `$speckit-bug-assess`, the slug it reported is the working slug. Reuse it without re-prompting. Confirm it by checking that `.specify/bugs/<slug>/assessment.md` exists; if it does not, fall through.
3. **Single candidate on disk** — list `.specify/bugs/*/assessment.md`. If exactly one matching `assessment.md` is found, use the slug from its parent directory.
4. **Disambiguate**:
   - **Interactive mode**: ask the user which bug to fix and list the candidates.
   - **Automated mode**: stop with an error listing the candidates. Do not guess.

Once resolved, set `BUG_SLUG` and `BUG_DIR = .specify/bugs/<BUG_SLUG>`, and briefly state in your reply which resolution path was used (explicit / from context / single candidate / asked).

## Prerequisites

- `BUG_DIR/assessment.md` MUST exist. If it does not, stop and instruct the user to run `$speckit-bug-assess` first.
- If `BUG_DIR/fix.md` already exists, ask the user whether to overwrite it before continuing (interactive mode) or refuse (automated mode).
- Read `BUG_DIR/assessment.md` in full. Treat its **Proposed Remediation**, **Files likely to change**, **Tests to add or update**, and **Risks & Considerations** sections as the contract for this command.

## Pre-Execution Checks

By this point `BUG_SLUG` and `BUG_DIR` have been resolved, so a hook command run in this session can reuse them from the conversation; nothing is passed to it automatically.

**Check for extension hooks (before bug fixing)**:

- Check if `.specify/extensions.yml` exists in the project root.
- If it exists, read it and look for entries under the `hooks.before_bug_fix` key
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

    Wait for the result of the hook command before proceeding to Execution.
    ```

    After emitting the block above you MUST actually invoke the hook and wait for it to finish before continuing. Run it the same way you would run the command yourself in this agent/session (the invocation may differ from the literal `{command}` id shown above, e.g. a skills-mode agent runs it as `/skill:speckit-...` or `$speckit-...`). Emitting the block alone does not run the hook.

- If no hooks are registered or `.specify/extensions.yml` does not exist, skip silently

## Execution

1. **Confirm the plan**
   - Restate, in 3–6 bullets, what you are about to change and where, based on the assessment.
   - If the assessment's verdict is `invalid`, stop — there is nothing to fix. Tell the user and exit.
   - If the verdict is `likely valid, needs reproduction` and there are unresolved `[NEEDS CLARIFICATION]` items, flag them and ask the user whether to proceed in interactive mode, or stop in automated mode.

2. **Apply the remediation**
   - Make the code changes described by the preferred remediation. Stay within the files listed by the assessment unless newly discovered evidence requires expanding scope (in which case, log the expansion explicitly in the report).
   - Add or update the tests called out in the assessment so the bug cannot regress silently.
   - Keep the change minimal — do not refactor unrelated code, do not introduce dependencies that the assessment did not call for.
   - If you discover the assessment was wrong (the proposed fix does not work, the root cause is elsewhere), STOP modifying code, document the new finding in the fix report under **Deviations from Assessment**, and recommend re-running `$speckit-bug-assess`.

3. **Run local checks**
   - Classify the actual in-scope diff under the [review scope](../../../docs/src/content/docs/ja/rules/review.md#目的と適用範囲).
     For a documentation-only fix with no applicable design review, run document validation
     instead of code regression checks.
   - If the project has obvious test commands (e.g., `pytest`, `npm test`, `cargo test`), run the tests that exercise the changed paths. Capture pass/fail and key output.
   - Do not run destructive or network-dependent suites without the user's consent.

4. **Mandatory independent quality review**
   - If step 3 confirmed independent review is not applicable, proceed to the fix report
     without running this step or updating review records.
   - Read the common coding/review rules and the applicable implementation-coding/
     implementation-review or test-coding/test-review owner pages under
     `docs/src/content/docs/ja/rules/`. The single parent entry below must read the
     selected lane reference; references are not independent skills or counters.
   - Read `.agents/skills/speckit-review/SKILL.md` and execute `$speckit-review` as the
     parent for the bug-fix stage in separate implementation and test lanes, using `BUG_DIR/reviews/quality.md` and
     `BUG_DIR/reviews/tasks.md`. Provide the assessment, related master specification
     and design, comparison base, actual changed files, and local verification evidence.
   - Preserve existing review records/counts; fresh `quality-reviewer` and separate
     `quality-remediator` subagents are mandatory. Follow the three-call budget and
     P0/P1 stop conditions; P2 needs human disposition, not automatic bulk fixing.
   - The initial bug fix may add the assessment's regression tests before review.
     During implementation review/refactoring, freeze all test-owned files and run
     unit/E2E unchanged. During test review/refactoring, freeze implementation/runtime
     configuration. Record versions, baselines, counters, and gates separately.
   - If test changes cause failures, stop; write `BUG_DIR/reviews/failures/<decision-id>.md`
     with pre/post evidence, competing causes, recommendation/confidence, and ask the
     human which side to fix or whether to clarify/investigate. Do not change either
     side or revert tests to pass before that choice. An approved implementation fix
     moves to a separate linked implementation lane, preserving consumed counts.
   - Remediation agents must not recursively invoke this command or rewrite the
     assessment. If review requires changing the assessment contract, stop and record
     the deviation instead of expanding scope silently.
   - Distinguish the normal initial baseline (failure or inability to execute stops)
     from a human-authorized restart to fix a reported failure. Follow the review
     rules' [restart baseline](../../../docs/src/content/docs/ja/rules/test-review.md#再開時のベースライン):
     record the failure ID, permitted known failures, approved scope, starting/frozen
     versions, and human restart/budget decision. Only those known pre-fix failures
     permit remediation to start; unknown additional failures, version mismatches,
     or inability to execute stop it. Post-fix and final unit/E2E gates must succeed,
     including the known failures; preserve consumed calls and stop history.
   - If the review stops or P2 awaits a decision, record the applied/partial code state
     and the blocked quality gate separately. Do not claim the bug fix is complete.

5. **Write the fix report**

   Write to `BUG_DIR/fix.md` using this structure. If independent review does not apply,
   give the scope reason under **Independent Quality Review** instead of listing lane gates
   or linking to review evidence.

   ```markdown
   # Bug Fix: <short title>

   - **Slug**: <BUG_SLUG>
   - **Fixed**: <ISO 8601 date>
   - **Assessment**: ./assessment.md
   - **Status**: applied | partial | not-applied

   ## Summary

   <One or two sentences describing what was changed and why.>

   ## Changes

   | File                   | Change                       | Notes        |
   | ---------------------- | ---------------------------- | ------------ |
   | `path/to/file.py`      | <added / modified / removed> | <short note> |
   | `path/to/test_file.py` | added test                   | <short note> |

   ## Diff Highlights (optional)

   <Short, illustrative snippets of the most important hunks — not a full diff dump.>

   ## Tests Added or Updated

   - `path/to/test_file.py::test_name` — <what it pins down>

   ## Local Verification

   - Commands run: `<command>` → <result, brief>
   - Manual checks: <what was verified by hand, if anything>

   ## Independent Quality Review

   - Evidence: ./reviews/quality.md
   - Implementation lane gate: complete | blocked | awaiting-human
   - Test lane gate: complete | blocked | awaiting-human
   - Overall gate: complete | blocked | awaiting-human
   - Review units, frozen versions and consumed calls: <per-lane records>
   - Remaining P0/P1/P2 and human decisions: <actual results; do not prefill>
   - Test-failure report, recommendation and human cause/response decision: <actual record or non-applicability reason>

   ## Deviations from Assessment

   <Empty if none. Otherwise, list any places where the actual fix departed from the proposed remediation and why.>

   ## Follow-ups

   - <suggested cleanup, monitoring, doc update, etc.>
   ```

## Mandatory Post-Execution Hooks

**You MUST complete this section before reporting completion to the user.**

By this point `BUG_SLUG` and `BUG_DIR` have been resolved and the written report is available, so a hook command run in this session can reuse them from the conversation; nothing is passed to it automatically.

Check if `.specify/extensions.yml` exists in the project root.

- If it does not exist, or no hooks are registered under `hooks.after_bug_fix`, skip to the Completion Report.
- If it exists, read it and look for entries under the `hooks.after_bug_fix` key.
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

**Report back** with:

- The slug and `BUG_DIR/fix.md` path.
- The status (`applied`, `partial`, `not-applied`).
- The independent quality-review gate and evidence, consumed calls, pending findings,
  and stop reason for each lane, plus the failure report/recommendation/human decision
  when applicable. Code applied does not mean both quality lanes are complete.
- The next suggested step: `$speckit-bug-test slug=<BUG_SLUG>`.

## Guardrails

- Never modify files outside the project workspace.
- Never edit `assessment.md` — it is the contract you are working against. Record disagreements in `fix.md` under **Deviations from Assessment**.
- Never delete files unless the assessment explicitly required it.
- Never overwrite an existing `fix.md` without confirmation.
