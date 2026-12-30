# 設計変更履歴

[マスタ設計](../../docs/src/content/docs/ja/developer/design/line-diff-display.md#描画済み本文への適用)

- 開始番号の変更は既存のリスト編集に保持された変更前・現行ノードから描画層が判定し、既存のインラインマーカーへ変換する。ブラウザー層は既存の可逆切り替え処理を再利用する。
- [実装規約](../../docs/src/content/docs/ja/developer/rules/implementation-coding.md#要件より先に問題のモデルを定める)と[開発ルール](../../docs/src/content/docs/ja/developer/rules/development.md#タスクの実行委譲進捗管理)に、実装前の問題モデルと共通処理の確認基準を追加する。

