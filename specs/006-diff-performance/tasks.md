# タスク：原本比較の性能改善

[仕様変更履歴](spec.md) · [設計変更履歴](plan.md) · [改善前の計測記録](research.md)

**正本**: [比較処理の性能要件・受け入れ条件](../../docs/src/content/docs/ja/developer/specs/005_document-comparison.md#nfr-001比較処理の性能)、[原本比較の高速化・検証設計（当時の設計）](https://github.com/Ryuta1005/starlight-diff/blob/60d9a762a0f26892f3379b0811caead92a5bbb14/docs/src/content/docs/ja/developer/design/line-diff-display.md#原本比較の高速化)。性能目標は代表条件に限り、比較タイミング、結果の正確性、ビルド時の互換性を維持する。
**依存関係**: 実行可能性は各タスク行末の依存メタデータを正とする。文書順・タスクID順で依存を補わない。

## 設計レビュー

- [x] T001 実装前の独立設計レビューを行い、blob ID の算出、必要時のみ行う基準 blob の読み取り、置換参照と未知形式の扱い、責務・比較タイミングの維持を確認する。P0・P1なし、計測手順へのP2対応と再確認済みであることを[品質記録](reviews/quality.md)で確認する。 <!-- depends: none -->

## Git 比較の回帰テストと実装

**確認する結果**: NFR-001 の性能要件と[性能受け入れ条件](../../docs/src/content/docs/ja/developer/specs/005_document-comparison.md#比較処理の性能-1)、および[高速化設計の検証項目（当時の設計）](https://github.com/Ryuta1005/starlight-diff/blob/60d9a762a0f26892f3379b0811caead92a5bbb14/docs/src/content/docs/ja/developer/design/line-diff-display.md#検証設計)。変更なしの原本は基準 blob を読まず、変更候補・削除原本は必要な基準 blob を読み、Git の比較結果を維持する。

- [x] T002 [Git比較テスト](../../packages/starlight-diff/src/git.test.ts)に隔離一時リポジトリの回帰ケースを追加する。SHA-1・SHA-256 と改行・NUL・非UTF-8を含む原本バイト列で blob ID の一致を確認し、同一内容では `cat-file` が起動されないこと、修正・削除では基準 blob が読まれること、置換参照・認識外ID形式では従来比較へフォールバックすること、置換一覧・必要なblobの読み取り失敗がエラーになることを検証する。既存の「compares each matching worktree file with its own baseline blob」「identifies a baseline blob that cannot be read」は重複する期待値を再利用・拡張し、新しいケースの名前とアサーションを一致させる。テストを実装前のコードで実行して回帰を検出する。追加レビュー対応として、ハッシュ計算例外の診断と cause、異なる内容の blob 置換、未知 ID の桁数・文字種と変更有無のテストを強化する。 <!-- depends: T001 -->
- [x] T003 [Git比較実装](../../packages/starlight-diff/src/git.ts)の `collectChangedSources()` に、現行原本のバイト列から Git 形式の blob ID を算出して同一内容を短絡する処理を実装する。置換参照がある場合とID形式を認識できない場合は従来比較を使い、修正・削除時に必要な基準 blob のみを読み取る。ハッシュ計算失敗には既存の処理エラーの文脈を付ける。T002のテストを固定し、実装差分の独立レビューと指摘箇所の検証を完了する。 <!-- depends: T002 -->

## 既存経路の回帰検証

- [x] T004 [準備差分のユニットテスト](../../packages/starlight-diff/src/prepare-diffs.test.ts)の「classifies added, modified, deleted and unchanged sources (filesOnly: %s)」と、[本文差分のE2E](../../packages/starlight-diff/tests/line-diff.spec.ts)の「reflects disk changes and honors Git exclusions for untracked sources」「opens an unchanged page and fails a build with a missing local branch」「shows current source differences without rebuilding in the dev server」「refreshes sidebar file changes while the dev server is running」を再利用して実行する。さらに、開発サーバー起動後に比較基準ブランチの先端を進めて同じページを再読み込みし、サーバー再起動なしで新しい基準との差分に更新されることを確認するE2Eケースを追加する。比較用コミットを起動前に作り、起動後は基準ブランチの参照だけを更新する。追加・修正・削除・変更なしの分類、作業ツリー更新の反映、未追跡除外、ビルド時の互換性、基準先端更新後の本文差分を確認し、該当するユニット・E2Eテストと `npm run check` を実行する。最終テスト差分を実装固定で独立レビューし、変更箇所のカバレッジと必要な限定再確認を品質記録に残す。 <!-- depends: T003 -->

## 代表条件の性能確認

- [x] T005 [改善前後の計測手順と結果](research.md)を更新し、500原本・8修正・2削除・2追加の同一隔離 fixture、依存、ブラウザー、環境でページ遷移5回の中央値を計測する。改善後が改善前中央値の25%以下であること、追加2・修正8・削除2の表示、差分ON時の本文差分とサイドメニュー絞り込みを確認し、再現手順・環境・実測値を記録する。完了時は現在の差分に必要な検証とレビューの結論、重大な残件の有無を[品質記録](reviews/quality.md)へ反映し、手順・実測値・リンクの整合と `git diff --check` で文書検証する。 <!-- depends: T004 -->

## 完了条件

- [x] NFR-001 の性能受け入れ条件と設計の検証項目を満たし、改善前後の計測結果が[改善前の記録](research.md)と同じ手順・環境条件で比較可能である。
- [x] 変更箇所を含むユニットテスト、関連E2Eテスト、`npm run check` が成功し、変更箇所のカバレッジと未実行箇所の扱いが記録されている。
- [x] 実装ラインとテストラインの独立レビュー、必要な修正・限定再確認が済み、重大な残件がない。
