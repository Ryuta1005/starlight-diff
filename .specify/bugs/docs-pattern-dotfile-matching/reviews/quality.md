# Quality Review: docs-pattern-dotfile-matching

**Current conclusion:** 最終 matcher の design／implementation／test 独立レビューは指摘なし。既定 matcher は loader 形状の glob 一つで表し、`npm run check`、全ユニット157件、全E2E53件が成功。

## Scope and baseline

- Baseline: `main` at `666b655`.
- Branch: `fix/docs-loader-dotfile-parity`.
- Design/spec: `docs/src/content/docs/ja/developer/design/git-comparison.md`, `docs/src/content/docs/ja/developer/specs/004_plugin-configuration.md`.
- Implementation: `packages/starlight-diff/src/comparison/infrastructure/git/git-source-adapter.ts`.
- Tests: `packages/starlight-diff/src/comparison/infrastructure/git/git-source-adapter.test.ts`, `packages/starlight-diff/tests/compatibility/default-docs-loader-pattern.spec.ts`.
- Commit `db82ca6` briefly added step-based E2E coverage across all FRs and fixture adjustments. Its effect was reverted in `27125ad` to keep this PR scoped; the original commit remains in history.

## Final lane reviews

| Lane | Conclusion | Evidence |
| --- | --- | --- |
| Design | No remaining findings. The spec names underscore-prefixed filename exclusion for add/edit/delete; diagram and documented default extensions now agree. | Independent `quality-reviewer` final review, 2026-12-29. |
| Implementation | No findings. Default matching uses the Standard loader-shaped glob and picomatch's default dot behavior for parent directories; explicit `docsPattern` remains on its prior path. | Independent `quality-reviewer` review and post-PR simplification reviews, 2026-12-29/30. |
| Tests | No remaining findings. Draft edits are observed in built pages; nested hidden MDX add/edit/delete are covered; dev page state is asserted without a racing manual reload. | Independent `quality-reviewer` final review and E2E adjustment follow-up, 2026-12-29/30. |

## Review history and resolutions

- Initial design review: no findings before implementation.
- Initial implementation review identified the additional Markdown loader extensions; the matcher and docs were expanded to include `.markdown`, `.mdown`, `.mkdn`, `.mkd`, and `.mdwn`. Conditional `.mdoc` remains outside the Markdown/MDX contract.
- Initial test review identified missing nested-draft edit integration, nested hidden MDX state coverage, and Given/When/Then structure. Added the build edit scenario, nested hidden MDX cases, and explicit steps.
- Final design review identified missing `_`-filename exclusion in the spec and a narrow extension label in the diagram. Both were corrected and independently rechecked with no remaining findings.
- Final test review found no remaining findings.
- Post-PR simplification replaced the hand-maintained extension set, filename check, and parent-directory scan with one Standard loader-shaped `picomatch` glob. Its default dot behavior excludes hidden parent segments while the basename character class keeps `.draft.md`; the independent implementation re-review found no findings.

## Verification

- `npm test`: 12 files, 157 tests passed.
- After the matcher simplification, the adapter unit suite passed 54/54 and compatibility E2E passed 3/3.
- Targeted compatibility E2E: 3 passed.
- `npm run build --workspace docs`: passed.
- Scoped `npx biome check` on all five changed implementation/test/spec/design files: passed.
- `npm run check`: passed (Biome 133 files and typecheck).
- Full `ASTRO_PREVIEW_BACKGROUND=0 npm run test:e2e`: 53 passed.
- `npm test`: 157 passed across 12 files.
- Targeted adapter unit: 54 passed; targeted default-loader E2E: 3 passed.
- `npm run build --workspace docs`: passed.
- The dev deletion E2E no longer calls `page.reload()` after file removal. Vite had already refreshed the page, so a second navigation could race and abort; locator assertions wait for the refreshed sidebar. Full E2E passed after this adjustment.

## Remaining action

No review finding or verification blocker remains for this fix's scope.
