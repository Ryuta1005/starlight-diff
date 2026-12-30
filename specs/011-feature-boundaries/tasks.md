# Feature 境界の移行タスク

[仕様変更履歴](spec.md) · [設計変更履歴](plan.md) · [移行計画と段階別検証](migration.md)

各タスクは該当する設計・実装・テストの独立レビュー、検証、品質記録の更新と独立コミットを完了条件とする。既存テストの件数と期待値を維持する。移行前の基準は [品質記録](reviews/quality.md) を参照する。

## 準備

- [x] T001 `specs/011-feature-boundaries/` の計画と Feature 設定を整え、既存の整形・import 順の違反を処理を変えずに修正し、`npm run check` とタスク依存を検証する。 <!-- depends: none -->

## 検査基盤と Feature 移行

- [x] T002 検査基盤の依存ルールと正常・違反 fixture を実装し、型・循環・Astro の検出範囲と段階的な例外を検証する。 <!-- depends: T001 -->
- [x] T003 `packages/starlight-diff/src/markup/` を API と内部へ移し、全利用側と関連テストを更新し行位置・旧内容の変換を検証する。 <!-- depends: T002 -->
- [x] T004 `packages/starlight-diff/src/comparison/` の API で Git を組み立て、内部・利用側・テストを移行し比較と開発時・ビルド時の経路を検証する。 <!-- depends: T003 -->
- [x] T005 `packages/starlight-diff/src/deleted-pages/` の API、内部、Astro 登録と利用側・テストを移行し削除ページの URL・本文・目次を検証する。 <!-- depends: T004 -->
- [x] T006 `packages/starlight-diff/src/sidebar/` の API、内部、登録と利用側・テストを移行し印・削除リンク・絞り込みを検証する。 <!-- depends: T005 -->
- [x] T007 `packages/starlight-diff/src/body-diff/` の API、内部、ルート契約と利用側・テストを移行し本文差分と route 不在時の動作を検証する。 <!-- depends: T006 -->
- [x] T008 `packages/starlight-diff/src/display-mode/` の API、内部、ルート契約・公開 exports と利用側・テストを移行し比較無効時を含む表示切り替えを検証する。 <!-- depends: T007 -->

## 最終確認

- [ ] T009 全依存検査、型チェック、全ユニット・E2E テスト、ビルド、パッケージ検査と独立レビューを完了し、基準の件数・成功・失敗・スキップを比較して品質記録に残す。 <!-- depends: T008 -->
- [ ] T010 既存 PR #29 の変更内容・互換性・検証結果を保ち、ブランチ全体に合わせた英語の Conventional Commits タイトルと本文へ更新する。 <!-- depends: T009 -->
