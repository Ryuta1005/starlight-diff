# 設計変更履歴

[マスタ設計](../../docs/src/content/docs/ja/developer/design/features/bodyDiff/processing.md#変更ブロックの判定)

- 比較ドメインが既存のリストの照合キーと開始番号を比較し、`list-start` を変更計画に記録する。描画時は対応する現行リストの直前に注釈を表示し、OFF では既存のインラインマーカーの処理で注釈を外す。
- [実装規約](../../docs/src/content/docs/ja/developer/rules/implementation-coding.md#要件より先に問題のモデルを定める)と[開発ルール](../../docs/src/content/docs/ja/developer/rules/development.md#タスクの実行委譲進捗管理)に、実装前の問題モデルと共通処理の確認基準を追加する。

- [マスタ設計](../../docs/src/content/docs/ja/developer/design/features/bodyDiff/processing.md#変更ブロックの判定)で、開始番号の注釈を `inline-removed` の流用から専用のトグル種別 `list-start-change` に変更した。判断や出力の意味は変えない。
