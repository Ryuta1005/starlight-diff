# D2図の差分表示の仕様変更履歴

## 変更履歴

- 2027-01-01：[001_コンテンツページ](../../docs/src/content/docs/ja/developer/specs/001_content-page/index.md#要求)の要求を満たす追加要件として、本文中のD2図の差分表示を[001_コンテンツページ配下の仕様書](../../docs/src/content/docs/ja/developer/specs/001_content-page/d2-diagram-diff.md)に暫定で定義した。新たな要求は加えていない。差分判定・装飾の暫定範囲は、ラベル・ノード・エッジの追加・削除・置き換えとし、各要件に交渉可能バッジを付けた。[要件一覧](../../docs/src/content/docs/ja/developer/specs/requirements.mdx)と[仕様書の一覧](../../docs/src/content/docs/ja/developer/specs/index.md)へ反映した。
- 2027-01-01：D2のその他の描画要素を[対応範囲の検討事項](../../docs/src/content/docs/ja/developer/specs/001_content-page/d2-diagram-diff.md#appendix対応範囲の検討事項について)に整理した。予備調査の経過は[research.md](./research.md)に記録した。Mermaidなど、D2以外の図表記法は対象外とした。
- 2027-01-01：先回りして加えた要件を整理した。[FR-008](../../docs/src/content/docs/ja/developer/specs/001_content-page/d2-diagram-diff.md#fr-008d2図の変更判定)を「変更前後のD2図でノード・エッジ・ラベルの追加・削除・置き換えを判定する」に絞り、判定基準・要素の同一性・描画結果に影響しない変更の扱いをPoC後の決定とした。旧FR-006（代替表示）は削除し、欠番のIDは再利用しない。旧NFR-001から読み上げの要件を外し、要調査とした。
- 2027-01-01：[FR-013](../../docs/src/content/docs/ja/developer/specs/001_content-page/d2-diagram-diff.md#fr-013差分を生成できない場合の継続)で、Starlight Diff による差分生成の失敗と、既存のD2描画処理自体の失敗を区別した。前者はビルドを継続して現在の図を通常表示し、後者は既存の描画処理の挙動に従い、Starlight Diff はビルドの成功を保証しない。他の要件は変更していない。
- 2027-01-01：D2図の差分表示を独立した仕様番号006から、[001_コンテンツページ](../../docs/src/content/docs/ja/developer/specs/001_content-page/index.md)の下位の仕様書へ再編した。001を[index.md](../../docs/src/content/docs/ja/developer/specs/001_content-page/index.md)（要求と共通の前提・制約）、[text-diff.md](../../docs/src/content/docs/ja/developer/specs/001_content-page/text-diff.md)（本文差分）、[d2-diagram-diff.md](../../docs/src/content/docs/ja/developer/specs/001_content-page/d2-diagram-diff.md)（D2図の差分）に分け、006を廃止した。001の既存の要件ID（FR-004〜006）は維持し、D2の要件IDを001の採番に合わせて再採番した（旧FR-001〜005、007→FR-007〜012、旧NFR-001、002は変更なし）。要件・受け入れ条件・交渉可能バッジ・要調査事項の内容は変更していない。
- 2027-01-01：001の親子の責務を整理した。[index.md](../../docs/src/content/docs/ja/developer/specs/001_content-page/index.md)の要求からD2固有の要求を外し、本文差分とD2図の両方に適用される[FR-004](../../docs/src/content/docs/ja/developer/specs/001_content-page/index.md#fr-004原本との対応付けと本文への組み込み)を親へ移した。本文差分固有の前提とサポート対象外の構成は[text-diff.md](../../docs/src/content/docs/ja/developer/specs/001_content-page/text-diff.md)へ移し、D2図の仕様書から親と重複する前提を外した。過去に001で使われたFR-001〜003、FR-007、NFR-001の旧見出しIDを再利用しないよう、D2の要件IDをFR-008〜013、NFR-002〜003に再採番した（旧FR-007〜012、旧NFR-001〜002）。要件の内容・受け入れ条件・交渉可能バッジ・要調査事項は変更していない。

## 未決事項

- 差分の判定方式（ソース差分ベースか構造差分ベースか）。[判定方式の候補](../../docs/src/content/docs/ja/developer/specs/001_content-page/d2-diagram-diff.md#判定方式の候補)を残し、PoCで決める。
- 三つの要素以外の変更が同じ図にあるときの表示と、読み上げの要否。
- 削除された要素の表示方法（配置を保つか、旧図と現在の図を合成するか、旧図を別に示すか）。PoCで検証する。
- 差分の装飾を、描画済みSVGに重ねるか、差分用の図を生成し直すか。PoCで検証する。
- 図の描画を行う仕組みが図をどの形式で本文に出力するか（画像参照か埋め込みか）と、装飾を付けられるか。
- 同一性の判定（ノードのキーのパス、エッジの出現順、複数図の出現順）と、置き換えの範囲の妥当性。
- 複数ボード、シーケンス図、SQLテーブル、インポートなど、暫定の範囲外の描画要素の扱い。
- D2の実行環境の要否と、比較処理の性能目標（[005-NFR-001](../../docs/src/content/docs/ja/developer/specs/005_document-comparison.md#nfr-001比較処理の性能)）への影響。
