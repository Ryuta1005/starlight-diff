# Feature 境界の設計変更履歴

## 変更履歴

- [全体アーキテクチャ](../../docs/src/content/docs/ja/developer/design/architecture.md#feature-の公開境界と内部構造)に Feature API、レイヤー、Astro 接続と依存検査の方針を追加。実施手順は [移行計画](migration.md) に記す。
- [全体アーキテクチャ](../../docs/src/content/docs/ja/developer/design/architecture.md#feature-間の依存)に比較結果と削除ページ生成の責務を分け、Astro 統合が両者を結合する方針を追加。
- [Git 比較の設計](../../docs/src/content/docs/ja/developer/design/git-comparison.md#対象原本の絞り込み)で文書選択ルールを comparison domain が所有し、Git adapter が照合関数を使う依存方向を明記。
- [Git 比較の設計](../../docs/src/content/docs/ja/developer/design/git-comparison.md#comparison-の内部レイヤー)に patch 解析、Git/ファイルシステムadapter、比較ユースケースの責務と依存方向を明記。
- [Git 比較の設計](../../docs/src/content/docs/ja/developer/design/git-comparison.md#comparison-の内部レイヤー)に変更種別と再作成時のfallback範囲をdomainが決め、Git adapterが正規化済みの値を渡す設計を追加。

## 未決事項

- `.astro` 内の依存を既存ツールで検査する方法と、TypeScript をまたぐ循環の検出範囲は移行時の PoC で決める。
