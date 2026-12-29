# Bug Fix: 標準 docsLoader のパス選択との不一致

- **Slug**: docs-pattern-dotfile-matching
- **Fixed**: 2026-12-29
- **Assessment**: ./assessment.md
- **Status**: applied

## Summary

`docsPattern` 省略時の比較対象を Starlight 標準 `docsLoader()` の Markdown／MDX選択に合わせた。ドット始まりの親ディレクトリと `_` 始まりのファイルを追加・変更・削除の候補から除外し、通常ディレクトリ内の `.draft.md` は比較対象に残す。

## Changes

| File | Change | Notes |
| --- | --- | --- |
| `packages/starlight-diff/src/comparison/infrastructure/git/git-source-adapter.ts` | modified | 既定 matcher に標準ローダーの拡張子・ファイル名・親ディレクトリ条件を適用。明示 `docsPattern` は維持。 |
| `packages/starlight-diff/src/comparison/infrastructure/git/git-source-adapter.test.ts` | modified | 拡張子、draft、隠しパス、underscore 名を確認。隠しディレクトリの Markdown／MDX追加・変更・削除が除外されることを実 Git fixture で検証。 |
| `packages/starlight-diff/tests/compatibility/default-docs-loader-pattern.spec.ts` | added | ビルド・dev の削除ページ確認と、ビルドでの draft 編集差分・隠し編集の除外を検証。 |
| `docs/src/content/docs/ja/developer/specs/004_plugin-configuration.md` | modified | 既定選択と `_` 始まりファイル除外を要件・受け入れ条件に追加。 |
| `docs/src/content/docs/ja/developer/design/git-comparison.md` | modified | 既定 matcher の選択条件と拡張子一覧を設計に反映。 |

## Tests Added or Updated

- `git-source-adapter.test.ts` — 標準 loader 拡張子、`.draft.md` と `nested/.draft.md` の採用、dot directory／underscore filename の除外を確認。
- `git-source-adapter.test.ts` — dot directory 内の `.md`／`.mdx` について追加・変更・削除を除外することを確認。
- `default-docs-loader-pattern.spec.ts` — build と dev で draft 削除ページを確認し、隠しディレクトリ削除ページが 404 になることを確認。
- `default-docs-loader-pattern.spec.ts` — build で root／nested draft の編集差分が表示され、隠しディレクトリの編集が modified sidebar 項目にならないことを確認。

## Local Verification

- `npm test` → 12 files、157 tests passed。
- `npx playwright test packages/starlight-diff/tests/compatibility/default-docs-loader-pattern.spec.ts` → 3 passed。
- `npm run build --workspace docs` → 成功。
- 変更対象 5 ファイルへの `npx biome check` → 成功。
- `npm run check` → 成功（Biome 133 files、型チェック）。
- `ASTRO_PREVIEW_BACKGROUND=0 npm run test:e2e` → 67 passed。
- `npm test` → 12 files、157 tests passed。
- 対象 adapter unit → 54 passed。対象 docsLoader compatibility E2E → 3 passed。
- `npm run build --workspace docs` → 成功。
- 変更対象への `npx biome check` → 成功。

## Independent Quality Review

- Evidence: ./reviews/quality.md
- Quality status and blockers: design、implementation、test の独立レビューはすべて最終差分に指摘なし。全体チェックも成功。

## Deviations from Assessment

- 実際の Starlight 0.43.4 `docsLoader()` の Markdown／MDX拡張子が `.md`／`.mdx` のみではないため、既定 matcher を `.markdown`、`.mdown`、`.mkdn`、`.mkd`、`.mdwn` にも揃えた。Markdoc integration 由来の `.mdoc` はプロジェクト仕様の Markdown／MDX対象外として除外した。
- 独立レビューで示された仕様の `_` 始まりファイル条件と、編集時・ネスト隠し MDX のテスト不足を修正に含めた。
- PRレビューを受け、既定判定を Standard loader と同じ形の `picomatch` glob 一つに整理した。picomatch の既定 dotfile 動作で親ディレクトリを除外するため、個別のディレクトリ走査や `standard...` 変数をなくした。独立実装レビューで選択条件を再確認した。

## Follow-ups

- 追加の追跡項目なし。
