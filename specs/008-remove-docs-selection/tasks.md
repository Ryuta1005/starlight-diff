# 原本選択条件の共有のタスク

[仕様変更履歴](spec.md) · [設計変更履歴](plan.md) · [調査記録](research.md)

実装前の設計レビューは [品質記録](reviews/quality.md) の現行判定で完了している。各実装タスクは初期テストを含めて進め、該当する実装ラインとテストラインを `speckit-review` で独立レビューし、指摘の修正・再確認と対象の検証を完了条件とする。レビュー時は各ラインの固定範囲を守り、結論を品質記録に残す。

## 設定と選択条件

[004-FR-005](../../docs/src/content/docs/ja/developer/specs/004_plugin-configuration.md#fr-005廃止済み設定の検出と移行案内) と [004-FR-006](../../docs/src/content/docs/ja/developer/specs/004_plugin-configuration.md#fr-006原本選択条件の共有) を確認する。`src/index.test.ts` では旧キーの各組み合わせ、未定義値、比較無効、`source` 併用でエラーになること、標準省略と `base` 省略の区別、URL・無効値、ビルドと開発の両取得経路を確認する。`tests/build/configuration-errors.spec.ts` では旧設定の移行エラーに加え、`source: null`、`pattern` の未指定・数値・非文字列を含む配列・`../guide.md`・`/guide.md`、ファイル以外の `base` URL をそれぞれビルドと開発起動で試し、該当項目を示すエラーで停止し別範囲の比較結果を生成しないことを確認する。

- [x] T001 `packages/starlight-diff/src/index.ts`・`source-selection.ts`・`git.ts`・`prepare-diffs.ts` と各同名テスト、`packages/starlight-diff/tests/build/configuration-errors.spec.ts` と起動用の `packages/starlight-diff/tests/diff-fixture.ts`、`packages/starlight-diff/package.json`・`package-lock.json` を一つの実装範囲として更新する。旧キーの検出と移行エラー、`source` の公開型・入力検証、最終設定での条件の解決、ビルド・開発への受け渡し、両側の選択と削除原本の相対パス計算を実装する。[受け渡し設計](../../docs/src/content/docs/ja/developer/design/architecture.md#原本選択条件の受け渡し) と [選択設計](../../docs/src/content/docs/ja/developer/design/git-comparison.md#対象原本の絞り込み) に従い、tinyglobby の直接依存への置換、旧設定テストの移行、型検査、上記の起動時エラーとビルド・開発の両取得経路を確認する。 <!-- depends: none -->

## Git の両側の選択と削除ページ

[005-FR-002〜005](../../docs/src/content/docs/ja/developer/specs/005_document-comparison.md#fr-002比較対象) と [002-FR-002](../../docs/src/content/docs/ja/developer/specs/002_sidebar.md#fr-002削除ページの公開範囲) に従う。`src/git.test.ts` の `filters both baseline and worktree before reading excluded sources` を共有設定用に更新し、標準の `_draft.md`・隠しディレクトリ、`!viewer/`、否定文字クラス、空配列、除外のみ、全削除、未追跡と Git 除外、対象外の実在ファイル、リポジトリ境界と本文1件を確認する。実ファイル探索と Git 候補の選択結果を照合し、旧判定との差を再現する。

- [x] T002 `packages/starlight-diff/src/source-selection.test.ts`・`git.test.ts` の上記ケースを実行し、両側に同じ条件が適用され、候補外の内容を読み込まないことを確認する。追跡済みのファイルとディレクトリを相互に置き換えた場合も確認する。ケースが不足すれば同ファイルを補い、テストラインの独立レビューと必要な修正・再確認を行う。 <!-- depends: T001 -->
- [x] T003 `packages/starlight-diff/src/prepare-diffs.test.ts` で解決済み原本ディレクトリを使う削除原本の相対パス、ID・ルート情報を確認する。[削除ページの生成範囲](../../docs/src/content/docs/ja/developer/design/sidebar-diff-display.md#削除ページの生成範囲) に従って対象内の削除を保持し、除外した原本が変更一覧に入らないことを検証する。ケースが不足すれば同ファイルを補い、テストラインの独立レビューと必要な修正・再確認を行う。 <!-- depends: T002 -->

## サイトでの動作と更新

[005-FR-002](../../docs/src/content/docs/ja/developer/specs/005_document-comparison.md#fr-002比較対象)、[005-FR-006](../../docs/src/content/docs/ja/developer/specs/005_document-comparison.md#fr-006比較結果の更新)、[002-FR-002](../../docs/src/content/docs/ja/developer/specs/002_sidebar.md#fr-002削除ページの公開範囲) をビルドと開発の両方で観測する。標準・サブディレクトリ・外部原本、`srcDir`、`source.base` 省略、絶対ファイル URL、`slug`・`generateId` を含める。

`!viewer/`、`**/[!_]*.md`、空配列と除外だけの配列は、各ファイルを用意した状態でビルドと開発サーバーの初回読み込みを行い、コレクションと変更・削除の比較対象を照合する。通常の原本追加・修正・削除の自動更新は外部原本の設定例 `!viewer/**` を使い、起動後の操作として別ケースで確認する。特殊パターンの監視イベントは [調査記録](research.md#パターンの照合) に示す Astro の初回読み込みとの差を区別して記録し、初回読み込みの選択結果と混同しない。

- [x] T004 `packages/starlight-diff/tests/compatibility/external-glob.spec.ts` と必要な `packages/starlight-diff/tests/fixture-site.ts`・`diff-fixture.ts` を更新する。既存のビルド・ライブ編集ケースを共通 `source` に移行し、追加・修正・削除、`README.md` と `viewer/` 除外時の削除項目なし・直接 URL 404、設定変更後の手動再起動を確認する。特殊パターンの初回読み込みと通常例のライブ編集は上記の別ケースで確認し、Astro 7.4.14 と固定版の両方で実施する。 <!-- depends: T003 -->
- [x] T005 `packages/starlight-diff/tests/005-document-comparison/comparison.spec.ts` と `packages/starlight-diff/tests/002-sidebar/deleted-directory.spec.ts` に標準構成の選択、異なる `srcDir`、原本ディレクトリ全削除、現存ページの `slug`・`generateId` と追加・修正・削除・変更なしの確認を追加する。既存の未追跡、Git 除外、基準更新のケースを再利用する。 <!-- depends: T004 -->

## 移行案内と最終確認

[旧設定からの移行](../../docs/src/content/docs/ja/developer/specs/004_plugin-configuration.md#旧設定からの移行) と [005-NFR-001](../../docs/src/content/docs/ja/developer/specs/005_document-comparison.md#比較処理の性能-1) を確認する。選択処理単体の試作値はサイト全体の性能検証の代わりにしない。

- [x] T006 `docs/src/content/docs/ja/user/configuration.md`、`docs/src/content/docs/en/user/configuration.md`、`packages/starlight-diff/README.md`・`README.ja.md` と日英の `getting-started.mdx` を更新し、標準構成、共通オブジェクト例、旧設定の各組み合わせ、パスとパターンの解釈差、削除ページの範囲、再起動を案内する。実際のエラーから案内先をたどり、リンクと日英の内容を検証する。 <!-- depends: T005 -->
- [x] T007 `specs/008-remove-docs-selection/reviews/quality.md` に最終確認を記録する。`npm run check`、`npm run test`、`npm run test:e2e`、ドキュメントビルドとローカル表示を実施し、変更箇所のカバレッジと未計測理由を確認する。[性能条件](../../docs/src/content/docs/ja/developer/specs/005_document-comparison.md#比較処理の性能-1) の基準版と検証対象版を同条件で計測し、実装・テスト各ラインの独立レビュー、指摘修正と再確認、残件の有無を記録する。 <!-- depends: T006 -->

## 実装との照合で残った作業

- [ ] T008 [005-FR-002](../../docs/src/content/docs/ja/developer/specs/005_document-comparison.md#fr-002比較対象) と [002-FR-002](../../docs/src/content/docs/ja/developer/specs/002_sidebar.md#fr-002削除ページの公開範囲) に従い、明示した glob に一致するファイル名 `.md`・`.mdx` を Astro と同様に Markdown・MDX として扱う（partial）。`packages/starlight-diff/src/source-selection.ts` の形式判定を修正し、`source-selection.test.ts` で両側の候補への適用と Markdown・MDX 以外の除外を確認する。`packages/starlight-diff/tests/compatibility/external-glob.spec.ts` で異なる slug を付けた両原本を用意し、ビルドと開発の両方で現存原本の本文差分と基準側だけに残る原本の削除ページを観測する。実装・テスト各ラインの独立レビューと対象の検証結果を [品質記録](reviews/quality.md) に残す。 <!-- depends: T007 -->
