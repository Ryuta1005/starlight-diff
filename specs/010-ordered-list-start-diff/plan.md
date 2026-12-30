# 設計変更履歴

[マスタ設計](../../docs/src/content/docs/ja/developer/design/line-diff-display.md#描画済み本文への適用)

- 開始番号の変更をリスト項目のドメイン差分に含め、描画層で既存の追加・削除インラインマーカーへ変換する。ブラウザー層は既存の可逆切り替え処理を再利用する。
- [実装規約](../../docs/src/content/docs/ja/developer/rules/implementation-coding.md#境界と依存方向を保つ)に、層ごとのデータ変換と開発・ビルドで共有する判断の配置基準を追加する。

