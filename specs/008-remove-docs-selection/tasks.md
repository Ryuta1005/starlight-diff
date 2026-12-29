# 原本選択条件の共有のタスク

[仕様変更履歴](spec.md) · [設計変更履歴](plan.md) · [調査記録](research.md)

実装前の設計レビューは [品質記録](reviews/quality.md) の現行判定で完了している。各実装タスクは初期テストを含めて進め、該当する実装ラインとテストラインを `speckit-review` で独立レビューし、指摘の修正・再確認と対象の検証を完了条件とする。レビュー時は各ラインの固定範囲を守り、結論を品質記録に残す。

## 設定と選択条件

[004-FR-005](../../docs/src/content/docs/ja/developer/specs/004_plugin-configuration.md#fr-005廃止済み設定の検出と移行案内) と [004-FR-006](../../docs/src/content/docs/ja/developer/specs/004_plugin-configuration.md#fr-006原本選択条件の共有) を確認する。`src/index.test.ts` では旧キーの各組み合わせ、未定義値、比較無効、`source` 併用でエラーになること、標準省略と `base` 省略の区別、URL・無効値、ビルドと開発の両取得経路を確認する。`tests/build/configuration-errors.spec.ts` にはビルド・開発起動の移行エラーを追加し、名前と案内を観測する。

- [ ] T001 `packages/starlight-diff/src/index.ts` と `packages/starlight-diff/src/index.test.ts`、`packages/starlight-diff/tests/build/configuration-errors.spec.ts` を更新し、旧キーの検出と移行エラー、`source` の公開型・入力検証、解決済み条件のビルド・開発への受け渡しを実装する。[設計](../../docs/src/content/docs/ja/developer/design/architecture.md#原本選択条件の受け渡し) の公開境界、旧設定テストの移行、型検査と上記ケースを確認する。 <!-- depends: none -->

## Git の両側の選択と削除ページ

[005-FR-002〜005](../../docs/src/content/docs/ja/developer/specs/005_document-comparison.md#fr-002比較対象) と [002-FR-002](../../docs/src/content/docs/ja/developer/specs/002_sidebar.md#fr-002削除ページの公開範囲) に従う。`src/git.test.ts` の `filters both baseline and worktree before reading excluded sources` を共有設定用に更新し、標準の `_draft.md`・隠しディレクトリ、`!viewer/`、否定文字クラス、空配列、除外のみ、全削除、未追跡と Git 除外、対象外の実在ファイル、リポジトリ境界と本文1件を確認する。実ファイル探索と Git 候補の選択結果を照合し、旧判定との差を再現する。

- [ ] T002 `packages/starlight-diff/src/source-selection.ts`・同名のテスト、`packages/starlight-diff/src/git.ts`・`git.test.ts`、`packages/starlight-diff/package.json`・`package-lock.json` に [対象原本の絞り込み](../../docs/src/content/docs/ja/developer/design/git-comparison.md#対象原本の絞り込み) を実装する。tinyglobby の公開 API で両側に同じ条件を適用し、旧直接依存の置換、候補外を読み込まないことと上記回帰を検証する。 <!-- depends: T001 -->
- [ ] T003 `packages/starlight-diff/src/prepare-diffs.ts`・`prepare-diffs.test.ts` を更新し、解決済み原本ディレクトリを削除原本の相対パス、ID・ルート情報に使う。[削除ページの生成範囲](../../docs/src/content/docs/ja/developer/design/sidebar-diff-display.md#削除ページの生成範囲) に従って対象内の削除を保持し、除外した原本が変更一覧に入らないことを確認する。 <!-- depends: T002 -->

## サイトでの動作と更新

[005-FR-002](../../docs/src/content/docs/ja/developer/specs/005_document-comparison.md#fr-002比較対象)、[005-FR-006](../../docs/src/content/docs/ja/developer/specs/005_document-comparison.md#fr-006比較結果の更新)、[002-FR-002](../../docs/src/content/docs/ja/developer/specs/002_sidebar.md#fr-002削除ページの公開範囲) をビルドと開発の両方で観測する。標準・サブディレクトリ・外部原本、`srcDir`、`source.base` 省略、絶対ファイル URL、`slug`・`generateId` を含める。

- [ ] T004 `packages/starlight-diff/tests/compatibility/external-glob.spec.ts` と必要な `packages/starlight-diff/tests/fixture-site.ts`・`diff-fixture.ts` を更新する。既存のビルド・ライブ編集ケースを共通 `source` に移行し、追加・修正・削除、`README.md` と `viewer/` 除外時の削除項目なし・直接 URL 404、設定変更後の手動再起動を確認する。Astro 7.4.14 と固定版の両方で実施する。 <!-- depends: T003 -->
- [ ] T005 `packages/starlight-diff/tests/005-document-comparison/comparison.spec.ts` と `packages/starlight-diff/tests/002-sidebar/deleted-directory.spec.ts` に標準構成の選択、異なる `srcDir`、原本ディレクトリ全削除、現存ページの `slug`・`generateId` と追加・修正・削除・変更なしの確認を追加する。既存の未追跡、Git 除外、基準更新のケースを再利用する。 <!-- depends: T004 -->

## 移行案内と最終確認

[旧設定からの移行](../../docs/src/content/docs/ja/developer/specs/004_plugin-configuration.md#旧設定からの移行) と [005-NFR-001](../../docs/src/content/docs/ja/developer/specs/005_document-comparison.md#比較処理の性能-1) を確認する。選択処理単体の試作値はサイト全体の性能検証の代わりにしない。

- [ ] T006 `docs/src/content/docs/ja/user/configuration.md`、`docs/src/content/docs/en/user/configuration.md`、`packages/starlight-diff/README.md` を更新し、標準構成、共通オブジェクト例、旧設定の各組み合わせ、パスとパターンの解釈差、削除ページの範囲、再起動を案内する。実際のエラーから案内先をたどり、リンクと日英の内容を検証する。 <!-- depends: T005 -->
- [ ] T007 `specs/008-remove-docs-selection/reviews/quality.md` に最終確認を記録する。`npm run check`、`npm run test`、`npm run test:e2e`、ドキュメントビルドとローカル表示を実施し、変更箇所のカバレッジと未計測理由を確認する。[性能条件](../../docs/src/content/docs/ja/developer/specs/005_document-comparison.md#比較処理の性能-1) の基準版と検証対象版を同条件で計測し、実装・テスト各ラインの独立レビュー、指摘修正と再確認、残件の有無を記録する。 <!-- depends: T006 -->
