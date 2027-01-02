# 行単位の差分表示の実装計画

## 変更履歴

- 2026-12-30 [モジュール間の依存](../../docs/src/content/docs/ja/developer/design/overall/architecture.md#責務と依存方向)と[削除ページの生成](../../docs/src/content/docs/ja/developer/design/features/deletedPages/processing.md#ページの生成)を更新。Markdown の解釈を `markup/` に集約し、削除ページへ構文木を渡す。

- 2026-12-30 [本文差分の要素定義](../../docs/src/content/docs/ja/developer/design/features/bodyDiff/processing.md#変更ブロックの判定)を、UI の構造を定義する `presentation/ui/body-diff/` に移す。

- 2026-12-30 [本文差分の要素定義](../../docs/src/content/docs/ja/developer/design/features/bodyDiff/processing.md#変更ブロックの判定)を `presentation/body-diff/` にまとめ、ブラウザーのセレクターと DOM 操作を分離する。

- 2026-12-30 [本文差分の目印](../../docs/src/content/docs/ja/developer/design/features/bodyDiff/processing.md#変更ブロックの判定)を更新。本文レンダラーとブラウザーが使う目印の値を一か所で定義する。

- 2026-12-30 [全体アーキテクチャの依存図](../../docs/src/content/docs/ja/developer/design/overall/architecture.md#責務と依存方向)を更新。モジュール間の関係と、比較・描画の主要ファイルから契約型や `markup/` を使う関係を図にした。

- 2026-12-30 [描画済み本文への適用](../../docs/src/content/docs/ja/developer/design/features/bodyDiff/processing.md#変更ブロックの判定)を更新。追加ブロックと新規ページで、追加表示の囲みの要素定義を共有する。

- 2026-12-27 行単位の差分表示の設計を、[全体アーキテクチャ](../../docs/src/content/docs/ja/developer/design/overall/architecture.md)、[Git比較と変更データ](../../docs/src/content/docs/ja/developer/design/features/comparison/processing.md)、[本文差分の生成と描画](../../docs/src/content/docs/ja/developer/design/features/bodyDiff/processing.md)、[サイドバーの設計](../../docs/src/content/docs/ja/developer/design/features/sidebar/processing.md)と[削除ページの設計](../../docs/src/content/docs/ja/developer/design/features/deletedPages/processing.md)に分割し、図と表を中心に再構成。製品の動作は変更せず、旧アンカーは移転案内として維持する。

- 2026-11-29 [追加・削除ファイルのサイドメニュー](../../docs/src/content/docs/ja/developer/design/features/sidebar/processing.md#現在のページ)を追加。既存の比較結果と Markdown パーサーをサイドメニューと削除ページに使う。

- 2026-11-29 [技術構成](../../docs/src/content/docs/ja/developer/design/overall/architecture.md#技術構成)を更新。パッチ解析と段落内の置き換えを jsdiff にまとめる。

- 2026-11-29 [Astro と Starlight への組み込み](../../docs/src/content/docs/ja/developer/design/overall/processing.md#ビルド時と開発時の流れ)を更新。開発サーバーではページの原本だけを描画時に比較する。

- 2026-11-29 [本文への組み込みと表示](../../docs/src/content/docs/ja/developer/design/features/bodyDiff/processing.md#ページと原本の対応)を更新。Git の変更行範囲と原本ブロックを既存のレンダリング済み本文に対応づける方式に変更。

- 2026-11-28 [技術構成](../../docs/src/content/docs/ja/developer/design/overall/architecture.md#技術構成)と[プラグイン設定](../../docs/src/content/docs/ja/developer/design/overall/processing.md#プラグイン設定と登録)を追加。比較基準を指定する `baseBranch` とエラーの伝播を定義。
- 2026-11-28 [比較基準の確定と作業ツリーの取得](../../docs/src/content/docs/ja/developer/design/features/comparison/processing.md#基準の確定と作業ツリーの取得)を追加。基準ブランチのコミットを固定し、Git が除外しない現行の原本をディスクから読み取って比較する方式を選定。
- 2026-11-28 [Astro と Starlight への組み込み](../../docs/src/content/docs/ja/developer/design/overall/architecture.md#astro-の接続とリソース)、[行データと表示](../../docs/src/content/docs/ja/developer/design/features/bodyDiff/processing.md#行番号と描画位置)、[検証設計（当時の設計）](https://github.com/Ryuta1005/starlight-diff/blob/60d9a762a0f26892f3379b0811caead92a5bbb14/docs/src/content/docs/ja/developer/design/line-diff-display.md#検証設計)を追加。原本のパスによる対応付け、行の種類と順序を保つレンダリング、Vitest と Playwright の検証範囲を確定。
- 2026-11-28 [技術構成](../../docs/src/content/docs/ja/developer/design/overall/architecture.md#技術構成)に解析・描画方式の採用理由を追記し、[検証設計（当時の設計）](https://github.com/Ryuta1005/starlight-diff/blob/60d9a762a0f26892f3379b0811caead92a5bbb14/docs/src/content/docs/ja/developer/design/line-diff-display.md#検証設計)に自動テストでの継続検証を明記。
- 2026-11-28 [技術構成](../../docs/src/content/docs/ja/developer/design/overall/architecture.md#技術構成)と[行データと表示](../../docs/src/content/docs/ja/developer/design/features/bodyDiff/processing.md#行番号と描画位置)を更新。diff2html を採用し、CR の保護と復元、1列と左右比較で共通化する範囲を記録。
