# D2図の差分表示の設計作業記録

## 変更履歴

- 2027-01-02 公式D2.js、Gitの行差分、独自パーサーを設けない技術方針を記録した。[D2の処理](../../docs/src/content/docs/ja/developer/design/features/diagramDiff/processing.md#d2-の公式出力から変更の根拠を得る) · [調査・PoCの最終確認](./research/d2-diff-final-review.md)
- 2027-01-02 位置の引き継ぎ、同版のD2.jsへの設定共有、公開APIでの直接接続、省略可能なpeer依存を暫定設計に反映した。[全体の接続](../../docs/src/content/docs/ja/developer/design/overall/architecture.md#暫定-図の差分表示) · [Astro連携のPoC](./research/d2-diff-architecture-poc.md)
- 2027-01-02 図・要素の同一性と変更判定、復元、差分描画と本文への合成をマスタ設計書に記録した。[ドメイン](../../docs/src/content/docs/ja/developer/design/features/diagramDiff/domain.mdx) · [処理](../../docs/src/content/docs/ja/developer/design/features/diagramDiff/processing.md)
- 2027-01-02 Feature名を `d2Diff` から `diagramDiff` へ変更した。D2固有の処理を `internal/infrastructure/d2` に閉じ、描画方式の選択をドメイン判定から分けた。Feature間の接続、通常描画との境界と依存管理、Astroでの実行位置を全体設計へ移した。[Featureの構成](../../docs/src/content/docs/ja/developer/design/features/diagramDiff/architecture.md) · [全体アーキテクチャ](../../docs/src/content/docs/ja/developer/design/overall/architecture.md#暫定-図の差分表示) · [全体処理設計](../../docs/src/content/docs/ja/developer/design/overall/processing.md#暫定-図差分の実行位置)
- 2027-01-02 `api/`での関数の組み立てと、親ブロックと図差分が競合した場合の合成の優先順位・フォールバックを明記した。[レイヤー間の依存](../../docs/src/content/docs/ja/developer/design/features/diagramDiff/architecture.md#レイヤー間の依存) · [親ブロックとの競合](../../docs/src/content/docs/ja/developer/design/features/bodyDiff/processing.md#親ブロックの本文差分と競合する場合)
- 2027-01-02 図の対応時に分類し、要素比較を対応が確定した修正図に限定した。元のコンパイル結果を再利用する代替経路と、図・要素・原本の概念図を整えた。[処理の流れ](../../docs/src/content/docs/ja/developer/design/features/diagramDiff/processing.md#処理の流れ) · [概念と関係](../../docs/src/content/docs/ja/developer/design/features/diagramDiff/domain.mdx#概念と関係)
- 2027-01-02 `Document` との所属関係、図内の端点を保証する方法、ページ描画時に図を生成する案をレビュー用に整理した。[文書に属する図](../../docs/src/content/docs/ja/developer/design/overall/document-domain.mdx#暫定-文書と図) · [図の生成時点](../../docs/src/content/docs/ja/developer/design/features/diagramDiff/processing.md#図の生成時点)

- 2027-01-02 共通ドメインによる図の所有とページ描画時の生成を採用し、原本図と合成図を区別した。[ドメインモデル](../../docs/src/content/docs/ja/developer/design/overall/document-domain.mdx#暫定-文書と図) · [ADR-0002](../../docs/src/content/docs/ja/developer/design/adr/0002-document-diagram-model.md)

## 未決事項

- 図と要素の同一性、照合不能時の表示、初期の要素対応範囲、旧・現の置き換え表示、原本外の情報と削除ページ内の図の扱いを合意する。[要件交渉](../../docs/src/content/docs/ja/developer/design/features/diagramDiff/domain.mdx#要件交渉が必要な事項)
- 竹でFR-004を代替できるかを交渉し、松と竹の採否を決める。[暫定の表示案](../../docs/src/content/docs/ja/developer/design/features/diagramDiff/processing.md#表示方式と要件交渉) · [松の採用条件と見積もり](./research/d2-diff-label-presentation.md#松を初期実装に採用する条件)
- 図を含む親ブロックの旧コードと周辺の旧本文を安全に分離できない場合に、競合箇所の旧本文の省略を許容するかを決める。[親ブロックとの競合](../../docs/src/content/docs/ja/developer/design/features/bodyDiff/processing.md#親ブロックの本文差分と競合する場合)
- 旧内容の参照専用化は現行要件を維持し、表示・読み上げの実現方法はUI設計で扱う。変更種別の読み上げを追加で必須にするか、図差分専用の性能要件を設けるかは後続の確認で判断する。[計測条件](./research/d2-diff-architecture-poc.md#暫定設計時の実装規模と計測条件)
- Astroの位置保持、描画条件の対応範囲、旧内容の隔離、D2を使わない場合の影響、配布・性能は組み込み時に検証する。[見積もりと計測条件](./research/d2-diff-architecture-poc.md#暫定設計時の実装規模と計測条件)
