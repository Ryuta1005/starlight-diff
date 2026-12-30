# タスク：番号付きリスト開始番号の差分

[仕様変更履歴](spec.md) · [設計変更履歴](plan.md) · [品質記録](reviews/quality.md)

- [x] T001 マスタ仕様・設計と実装単位を確定し、独立設計レビューを完了する。 <!-- depends: none -->
- [ ] T002 [本文差分テスト](../../packages/starlight-diff/src/presentation/starlight/render-body-diff.test.ts) と [ブラウザーテスト](../../packages/starlight-diff/tests/003-display-mode/ordered-list-browser.spec.ts)で、変更前後の開始番号と ON／OFF の切り替えを確認する。 <!-- depends: T001 -->
- [ ] T003 ドメイン差分、描画マーカー、表示切り替えに責務を分けて実装する。固定テストで回帰を確認し、実装・テストを独立レビューする。 <!-- depends: T002 -->
- [ ] T004 FR別E2E、全回帰、実ブラウザーと性能を確認し、レビュー・検証結果を記録する。 <!-- depends: T003 -->
- [ ] T005 意味のある単位でコミットし、ブランチを push して PR を作成する。 <!-- depends: T004 -->

