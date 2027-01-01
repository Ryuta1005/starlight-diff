# D2図の差分表示の仕様変更履歴

## 変更履歴

- 2027-01-01：[001_コンテンツページ](../../docs/src/content/docs/ja/developer/specs/001_content-page.md#要求)の要求を満たす追加要件として、本文中のD2図の差分表示を[新しいマスタ仕様](../../docs/src/content/docs/ja/developer/specs/006_d2-diagram-diff.md)に暫定で定義した。新たな要求は加えていない。差分判定・装飾の暫定範囲は、ラベル・ノード・エッジの追加・削除・置き換えとし、各要件に交渉可能バッジを付けた。[要件一覧](../../docs/src/content/docs/ja/developer/specs/requirements.mdx)と[仕様書の一覧](../../docs/src/content/docs/ja/developer/specs/index.md)へ反映した。
- 2027-01-01：D2のその他の描画要素を[対応範囲の検討事項](../../docs/src/content/docs/ja/developer/specs/006_d2-diagram-diff.md#appendix対応範囲の検討事項について)に整理した。予備調査の経過は[research.md](./research.md)に記録した。Mermaidなど、D2以外の図表記法は対象外とした。

## 未決事項

- 削除された要素の表示方法（配置を保つか、旧図と現在の図を合成するか、旧図を別に示すか）。PoCで検証する。
- 差分の装飾を、描画済みSVGに重ねるか、差分用の図を生成し直すか。PoCで検証する。
- 図の描画を行う仕組みが図をどの形式で本文に出力するか（画像参照か埋め込みか）と、装飾を付けられるか。
- 同一性の判定（ノードのキーのパス、エッジの出現順、複数図の出現順）と、置き換えの範囲の妥当性。
- 複数ボード、シーケンス図、SQLテーブル、インポートなど、暫定の範囲外の描画要素の扱い。
- D2の実行環境の要否と、比較処理の性能目標（[005-NFR-001](../../docs/src/content/docs/ja/developer/specs/005_document-comparison.md#nfr-001比較処理の性能)）への影響。
