# Starlight のルートと原本の対応付け

[仕様変更履歴](spec.md) · [設計変更履歴](plan.md) · [品質記録](reviews/quality.md)

## 実装と回帰検証

- [x] T001 マスタ仕様・設計と実装単位を確定し、独立設計レビューを完了する。 <!-- depends: none -->
- [x] T002 [P] [002-FR-001](../../docs/src/content/docs/ja/developer/specs/002_sidebar.md#fr-001追加修正削除ページの識別と移動) の削除リンクを `tests/002-sidebar/deleted-directory.spec.ts` で検証する。標準スラッグ、元の位置、Astro の i18n、削除ページへの遷移、フォールバックの現行リンク維持を観測する。 <!-- depends: T001 -->
- [x] T003 [P] `tests/002-sidebar/change-markers.spec.ts` と `tests/003-display-mode/toggle-header.spec.ts` で 002-FR-001、003-FR-004、003-FR-001 の本文・サイドバーとボタンの対象判定を検証する。 <!-- depends: T001 -->
- [x] T004 [P] `src/integration/astro/` と `src/comparison/` に Starlight のルート参照と基準側エントリー ID 復元を導入し、`sidebar.ts` と `DeletedPage.astro` で元のリンクと削除ページのロケールを揃える。旧ロケール取得と URL 組み立てを取り除く。 <!-- depends: T001 -->
- [x] T005 `sidebar.ts` と `MarkdownContent.astro` の原本パスを揃え、現行ルートが実際に使う原本で翻訳フォールバックの状態を判定する。 <!-- depends: T004 -->
- [x] T006 `DiffToggle.astro` と `DeletedPage.astro` で HTTP 404 とプラグイン生成ページの識別を使う。 <!-- depends: T004 -->
- [x] T007 影響する FR の E2E、全回帰テスト、実ブラウザーでの操作、比較元との差分量と性能を確認し、必要な実装・テストの独立レビューと指摘対応を品質記録に残す。 <!-- depends: T002,T003,T005,T006 -->
- [x] T008 設計・リファクタリング・バグ修正単位のコミットを揃え、ブランチをプッシュして [PR #25](https://github.com/Ryuta1005/starlight-diff/pull/25) を作成する。 <!-- depends: T007 -->

## 削除項目の配置の補足

- [x] T009 配置例と直下の単独リンクの扱いを [002-FR-001](../../docs/src/content/docs/ja/developer/specs/002_sidebar.md#削除ページの配置例) とマスタ設計に反映し、設計レビューを行う。 <!-- depends: T008 -->
- [x] T010 配置の処理を簡素化し、直下のショートカットと親グループが共存する場合に削除リンクから履歴を開けることを確認する。関連する配置の回帰検証と独立レビューを行う。 <!-- depends: T009 -->

## スラッグ生成の依存整理

- [x] T011 標準ローダーの既定 ID 生成を既存の Astro に委ねる設計を正本に反映し、独立設計レビューを行う。 <!-- depends: T010 -->
- [x] T012 直接依存を外し、開発・ビルドと Astro の対応下限で削除ページの元リンクを確認する。回帰検証と実装ラインの独立レビューを行う。 <!-- depends: T011 -->

## ルート処理と E2E のファイル整理

- [x] T013 [Starlight のルート解決](../../docs/src/content/docs/ja/developer/design/overall/architecture.md#starlight-のルート解決) の集約方針を確認し、独立設計レビューを行う。 <!-- depends: T012 -->
- [x] T014 ルートの取得と変換を集約し、削除項目・変更マーカー・ヘッダーの E2E を既存のファイルに移す。全ケースの維持と回帰を確認し、実装・テストの独立レビューを行う。 <!-- depends: T013 -->
