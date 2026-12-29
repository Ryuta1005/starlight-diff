# 差分処理の責務分離

## 設計の変更履歴

- [責務と依存方向](../../../docs/src/content/docs/ja/developer/design/architecture.md#責務と依存方向) に、Astro の起動経路、共通の比較処理、ページ描画、ブラウザー操作の担当ファイルを反映した。
- [Git 比較の境界](../../../docs/src/content/docs/ja/developer/design/git-comparison.md#比較処理と-git-入出力の境界) に、変更原本の取得と Markdown の解析の契約を反映した。
- [本文差分の生成と描画](../../../docs/src/content/docs/ja/developer/design/line-diff-display.md) に原本比較と描画後の照合の違いを明記し、[サイドバーと削除ページ](../../../docs/src/content/docs/ja/developer/design/sidebar-diff-display.md) に削除原本の描画担当を反映した。
