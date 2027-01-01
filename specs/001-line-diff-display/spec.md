# 行単位の差分表示

## 変更履歴

- 2026-12-29 要件IDを仕様書ごとの番号に改め、[コンテンツページ](../../docs/src/content/docs/ja/developer/specs/001_content-page/01_text-diff.md#機能要件)の機能要件を本文の並び順に採番し直した。要件の内容は変更しない。これより前の記録のIDは当時の番号である。

- 2026-12-28 成功基準を廃止し、[コンテンツページ](../../docs/src/content/docs/ja/developer/specs/001_content-page/01_text-diff.md#機能要件)の各要件の直下に置いた受け入れ条件へ統合。

- 2026-11-29 [機能要件 FR-008](../../docs/src/content/docs/ja/developer/specs/002_sidebar.md#fr-001追加修正削除ページの識別と移動)を追加。既存のサイドメニューで追加ページを緑色の `+`、削除ページを赤色の `−` で示し、削除前の本文・目次を開ける。

- 2026-11-29 [機能要件と受け入れ条件](../../docs/src/content/docs/ja/developer/specs/001_content-page/01_text-diff.md#機能要件)を更新。開発サーバーで編集後に再読み込みして本文内差分を確認できる。

- 2026-11-29 [表示要件と受け入れ条件](../../docs/src/content/docs/ja/developer/specs/001_content-page/01_text-diff.md#機能要件)を更新。追加節・削除節・段落内の置き換えを通常の本文に組み込み、該当箇所を一度ずつ表示する。

- 2026-11-28 [機能要件 FR-006](../../docs/src/content/docs/ja/developer/specs/005_document-comparison.md#fr-004git-の除外設定)で Git の除外設定による差分の除外対象を明確化し、後から `.gitignore` のパターンに一致した追跡済み原本の編集が表示されることを[受け入れ条件](../../docs/src/content/docs/ja/developer/specs/001_content-page/01_text-diff.md#受け入れ条件)に追加。

- 2026-11-28 [対象範囲](../../docs/src/content/docs/ja/developer/specs/001_content-page/01_text-diff.md#対象範囲)を明確化。行内強調は初回の必須機能に含めず、削除行・追加行の全文が読める表示では許容する。

- 2026-11-28 [行単位の差分表示のマスタ仕様](../../docs/src/content/docs/ja/developer/specs/001_content-page/01_text-diff.md#機能要件)に、追加行・削除行・前後の変更なしの行を読み分けるための表示要件と受け入れ条件を追加。
- 2026-11-28 [行単位の差分表示のマスタ仕様](../../docs/src/content/docs/ja/developer/specs/001_content-page/01_text-diff.md#機能要件)を更新。設定した基準ブランチとのビルド時比較、原本ファイルとページの自動対応付け、行単位の1列表示と色分けを確定。

- 2026-11-28 [行単位の差分表示のマスタ仕様](../../docs/src/content/docs/ja/developer/specs/001_content-page/01_text-diff.md#機能要件)を更新。基準ブランチとビルド時の作業ツリーを比較し、未コミットの変更と未追跡の新規ドキュメントを含め、`.gitignore` の対象を除外することを確定。
- 2026-11-28 [行単位の差分表示のマスタ仕様](../../docs/src/content/docs/ja/developer/specs/001_content-page/01_text-diff.md#機能要件)を更新。基準ブランチが存在しない場合はブランチ名を含むエラーでビルドを失敗させ、比較に成功して変更がない場合と区別することを確定。
