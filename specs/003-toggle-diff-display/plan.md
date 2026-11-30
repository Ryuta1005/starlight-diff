# ヘッダーでの差分表示切り替えの設計変更履歴

## 変更履歴

- 2026-11-29：ヘッダーへの組み込み、ボタン、可逆な本文切り替え、状態保存、ページライフサイクル、検証方針をマスタ設計に追加。[マスタ設計](../../docs/src/content/docs/ja/design/line-diff-display.md#本文内差分の切り替え)
- 2026-11-30：既存ヘッダーとの併用・置換境界、bfcacheとClientRouterの状態寿命、比較無効時の公開import、原本列挙を明確化。[マスタ設計](../../docs/src/content/docs/ja/design/line-diff-display.md#ヘッダーへの組み込み)
- 2026-11-30：C1・003-D01〜D04のレビュー判断を反映。履歴と処理状況は[レビュー記録](reviews/quality.md)を参照。
- 2026-11-30：差分アイコンと状態トグルスイッチを使うボタン表示へ更新し、視覚的なON／OFF文字列をなくす。[マスタ設計](../../docs/src/content/docs/ja/design/line-diff-display.md#ボタンの-ui-契約)
- 2026-11-30：ClientRouterのページ交換前に保存状態を新Documentへ反映し、初回描画時の状態ちらつきを防ぐ。[マスタ設計](../../docs/src/content/docs/ja/design/line-diff-display.md#初期化とページのライフサイクル)／[機能仕様](../../docs/src/content/docs/ja/specs/line-diff-display.md#初期状態と読者の選択)
- 2026-11-30：通常遷移もテーマ表示と同様にheadの状態をスイッチへ反映する。[マスタ設計](../../docs/src/content/docs/ja/design/line-diff-display.md#初期化とページのライフサイクル)
