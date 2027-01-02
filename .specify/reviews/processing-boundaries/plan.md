# 差分処理の責務分離

## 設計の変更履歴

- [責務と依存方向](../../../docs/src/content/docs/ja/developer/design/overall/architecture.md#責務と依存方向) に、Astro の起動経路、共通の比較処理、ページ描画、ブラウザー操作の担当ファイルを反映した。
- [Git 比較の境界](../../../docs/src/content/docs/ja/developer/design/features/comparison/processing.md#内部レイヤー) に、変更原本の取得と Markdown の解析の契約を反映した。
- [本文差分の生成と描画](../../../docs/src/content/docs/ja/developer/design/features/bodyDiff/processing.md) に原本比較と描画後の照合の違いを明記し、[削除ページの生成](../../../docs/src/content/docs/ja/developer/design/features/deletedPages/processing.md#ページの生成) に削除原本の描画担当を反映した。
