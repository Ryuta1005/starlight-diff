# ヘッダーでの差分表示切り替えの設計変更履歴

## 変更履歴

- 2026-11-29 [プラグイン設定](../../docs/src/content/docs/ja/design/line-diff-display.md#プラグイン設定)に `defaultVisible?: boolean` を追加。設定名から冗長なDiffを省き、省略時ONとし、OFFでも比較・失敗時の処理を維持する。
- 2026-11-29 [技術条件と変更範囲](../../docs/src/content/docs/ja/design/line-diff-display.md#技術条件と変更範囲)に技術構成、制約、変更対象を記録。既存の比較・サイドバー・削除ページの経路を維持する。
- 2026-11-29 [ヘッダーへの組み込み](../../docs/src/content/docs/ja/design/line-diff-display.md#ヘッダーへの組み込み)と[ボタンの UI 契約](../../docs/src/content/docs/ja/design/line-diff-display.md#ボタンの-ui-契約)を追加。元コンポーネントを保持し、テーマ選択の直左と狭い画面の代替ボタン、状態識別・キーボード操作を設計する。
- 2026-11-29 [表示状態のモデルと保存](../../docs/src/content/docs/ja/design/line-diff-display.md#表示状態のモデルと保存)と[初期化とページのライフサイクル](../../docs/src/content/docs/ja/design/line-diff-display.md#初期化とページのライフサイクル)を追加。保存した選択を優先し、保存不可時はページ内操作と初期値への復帰を維持する。
- 2026-11-29 [一つの本文を可逆に切り替える](../../docs/src/content/docs/ja/design/line-diff-display.md#一つの本文を可逆に切り替える)を追加。現在本文のノードを再利用し、OFFで旧内容・差分ラッパーを外し、ONへ復元する。削除ページは切り替え対象外とする。
- 2026-11-29 [切り替えの検証設計](../../docs/src/content/docs/ja/design/line-diff-display.md#切り替えの検証設計)を追加。通常本文との照合、保存失敗・画面幅・既存機能を検証する。
- 2026-11-29 [表示状態のモデルと保存](../../docs/src/content/docs/ja/design/line-diff-display.md#表示状態のモデルと保存)をlocalStorageへ変更。Starlightのテーマ設定と保存方式を揃え、別タブ・次回閲覧でも復元する。保存削除時は初期値へ戻し、既存タブへの即時同期は追加しない。[検証設計](../../docs/src/content/docs/ja/design/line-diff-display.md#切り替えの検証設計)を受け入れ条件17件に更新した。
- 2026-11-29 [プラグイン設定の設計](../../docs/src/content/docs/ja/design/line-diff-display.md#プラグイン設定)から公開設定の定義を[設定マスタ仕様](../../docs/src/content/docs/ja/specs/plugin-configuration.md#設定項目)へ参照する形に整理。設計書は検証・正規化・内部登録の説明に限定した。
