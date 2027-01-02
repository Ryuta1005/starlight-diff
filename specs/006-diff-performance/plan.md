# 原本比較の性能改善の設計変更履歴

## 変更履歴

- 2026-12-21：[原本比較の高速化（当時の設計）](https://github.com/Ryuta1005/starlight-diff/blob/60d9a762a0f26892f3379b0811caead92a5bbb14/docs/src/content/docs/ja/developer/design/line-diff-display.md#原本比較の高速化)に、現行ファイルの blob ハッシュによる同一内容の判定と、必要な基準 blob だけを読む方式を追加。既存の原本比較の責務とビルド／開発時の呼び出し経路を利用する。
- 2026-12-21：[検証設計（当時の設計）](https://github.com/Ryuta1005/starlight-diff/blob/60d9a762a0f26892f3379b0811caead92a5bbb14/docs/src/content/docs/ja/developer/design/line-diff-display.md#検証設計)に、変更のない原本の基準 blob 読み取りを省略できること、既存要件の回帰、代表条件での遷移時間を確認する方針を追加。[改善前の計測記録と再現手順](research.md)を検証に使用する。
- 2026-12-21：[原本比較の高速化（当時の設計）](https://github.com/Ryuta1005/starlight-diff/blob/60d9a762a0f26892f3379b0811caead92a5bbb14/docs/src/content/docs/ja/developer/design/line-diff-display.md#原本比較の高速化)のハッシュ計算失敗時の診断情報と、[検証設計（当時の設計）](https://github.com/Ryuta1005/starlight-diff/blob/60d9a762a0f26892f3379b0811caead92a5bbb14/docs/src/content/docs/ja/developer/design/line-diff-display.md#検証設計)の置換・未知形式・基準更新の確認条件を具体化。
