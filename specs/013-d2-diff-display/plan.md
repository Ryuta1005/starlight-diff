# D2図の差分表示の設計作業記録

## 変更履歴

- 2027-01-02 公式D2.js、Gitの行差分、独自パーサーを設けない技術方針を記録した。[D2の処理](../../docs/src/content/docs/ja/developer/design/features/diagramDiff/processing.md#d2-の公式出力から変更の根拠を得る) · [調査・PoCの最終確認](./research/d2-diff-final-review.md)
- 2027-01-02 位置の引き継ぎ、同版のD2.jsへの設定共有、公開APIでの直接接続、省略可能なpeer依存を暫定設計に反映した。[全体の接続](../../docs/src/content/docs/ja/developer/design/overall/architecture.md#暫定-図の差分表示) · [Astro連携のPoC](./research/d2-diff-architecture-poc.md)
- 2027-01-02 図・要素の同一性と変更判定、復元、差分描画と本文への合成をマスタ設計書に記録した。[ドメイン](../../docs/src/content/docs/ja/developer/design/features/diagramDiff/domain.mdx) · [処理](../../docs/src/content/docs/ja/developer/design/features/diagramDiff/processing.md)
- 2027-01-02 Feature名を `d2Diff` から `diagramDiff` へ変更した。D2固有の処理を `internal/infrastructure/d2` に閉じ、描画方式の選択をドメイン判定から分けた。Feature間の接続、通常描画との境界と依存管理、Astroでの実行位置を全体設計へ移した。[Featureの構成](../../docs/src/content/docs/ja/developer/design/features/diagramDiff/architecture.md) · [全体アーキテクチャ](../../docs/src/content/docs/ja/developer/design/overall/architecture.md#暫定-図の差分表示) · [全体処理設計](../../docs/src/content/docs/ja/developer/design/overall/processing.md#暫定-図差分の実行位置)
- 2027-01-02 `api/`での関数の組み立てと、親ブロックと図差分が競合した場合の合成の優先順位・フォールバックを明記した。[レイヤー間の依存](../../docs/src/content/docs/ja/developer/design/features/diagramDiff/architecture.md#レイヤー間の依存) · [親ブロックとの競合](../../docs/src/content/docs/ja/developer/design/features/bodyDiff/processing.md#親ブロックの本文差分と競合する場合)
- 2027-01-02 図の対応時に分類し、要素比較を対応が確定した修正図に限定した。元のコンパイル結果を再利用する代替経路と、図・要素・原本の概念図を整えた。[処理の流れ](../../docs/src/content/docs/ja/developer/design/features/diagramDiff/processing.md#処理の流れ) · [概念と関係](../../docs/src/content/docs/ja/developer/design/features/diagramDiff/domain.mdx#概念と関係)
- 2027-01-02 `Document` との所属関係、図内の端点を保証する方法、ページ描画時に図を生成する案をレビュー用に整理した。[文書に属する図](../../docs/src/content/docs/ja/developer/design/overall/document-domain.mdx#diagram-の判別可能な型) · [図の生成時点](../../docs/src/content/docs/ja/developer/design/features/diagramDiff/processing.md#図の生成時点)

- 2027-01-02 共通ドメインによる図の所有とページ描画時の生成を採用し、原本図と合成図を区別した。[ドメインモデル](../../docs/src/content/docs/ja/developer/design/overall/document-domain.mdx#diagram-の判別可能な型) · [ADR-0002](../../docs/src/content/docs/ja/developer/design/adr/0002-document-diagram-model.md)
- 2027-01-02 要件合意を[図・要素の対応と変更判定](../../docs/src/content/docs/ja/developer/design/features/diagramDiff/domain.mdx)および[表示方式とフォールバック](../../docs/src/content/docs/ja/developer/design/features/diagramDiff/processing.md#表示方式とフォールバック)へ反映した。ADR-0001／0002、モデルの所有と生成時点、Feature境界は維持した。
- 2027-01-02 竹を初期採用し、ラベル・形状等の置換は旧・現の二図、安全に表せるノード・エッジの追加・削除は一枚とした。松は限定PoCでは成立したが、固有実装規模の採用条件達成は未確認で、生成SVGの構造へのCSS依存も残るため初期採用しない。候補比較は[調査記録](./research/d2-diff-label-presentation.md#松を初期実装に採用する条件)へ残し、マスタ設計から除いた。
- 2027-01-02 初期対応の公式出力・ASTと描画条件から確認できる範囲で変更なしとし、コメント・整形用に汎用的な描画結果の等価性判定や独自パーサーを追加しないことを[分類規則](../../docs/src/content/docs/ja/developer/design/features/diagramDiff/domain.mdx#図の変更の分類)へ反映した。基本構文・初期対応外の扱いは[変換処理](../../docs/src/content/docs/ja/developer/design/features/diagramDiff/processing.md#d2-の公式出力から変更の根拠を得る)へ反映した。
- 2027-01-02 旧コードと旧本文を安全に分離できない範囲だけ旧本文を見送る合成規則と診断を[本文処理](../../docs/src/content/docs/ja/developer/design/features/bodyDiff/processing.md#親ブロックの本文差分と競合する場合)へ反映した。

- 2027-01-02 [追加確認](./research/d2-diff-follow-up.md)で、公式シーケンス出力の射影と宣言位置によるメッセージ照合、本文ドメインの担当範囲判定と旧内容の構造投影を検証した。ADR・共通モデル・Feature依存方向は維持し、設計への反映は結果のレビュー後とする。

- 2027-01-02 ③⑤の合意を[宣言位置の対応規則](../../docs/src/content/docs/ja/developer/design/features/diagramDiff/domain.mdx#宣言位置による対応)、[基本シーケンスの変換](../../docs/src/content/docs/ja/developer/design/features/diagramDiff/processing.md#基本シーケンスの変換)、[本文の担当判定](../../docs/src/content/docs/ja/developer/design/features/bodyDiff/domain.md#図と本文の担当範囲)と[構造投影・合成](../../docs/src/content/docs/ja/developer/design/features/bodyDiff/processing.md#暫定-図差分との合成)へ反映した。旧本文省略の経路を取り除き、ADR・共通モデル・Feature依存方向は維持した。
- 2027-01-02 第6項目の[対応バージョン保証案](./research/d2-version-support-proposal.md)を作成した。既存PoC、公式固定版宣言、現行package・lock・CIを照合し、具体的な保証版の採用は未決とした。製品コード・テスト・依存・CIは変更していない。

- 2027-01-02 第6項目の対応バージョンを合意し、[全体アーキテクチャ](../../docs/src/content/docs/ja/developer/design/overall/architecture.md#依存関係と配信)と[図差分の処理設計](../../docs/src/content/docs/ja/developer/design/features/diagramDiff/processing.md#d2-の公式出力から変更の根拠を得る)へ反映した。具体的な代表検証環境とCI案は[設計・検証記録](./research/d2-version-support-proposal.md)に整理した。製品コード・テスト・package.json・lockfile・CIは変更していない。

- 2027-01-02 [通常図とシーケンス図のモデル比較](./research/sequence-domain-model-comparison.md)で順序の意味と不変条件を確認し、GraphDiagram／SequenceDiagram の判別可能な union を採用した。採用判断と反映先は後続の変更履歴に記録した。

- 2027-01-02 GraphDiagram と SequenceDiagram の判別可能な union を採用した。共通ドメイン、共通クラス図、diagramDiff の型別照合・順序規則・D2 変換境界、ADR-0002 に反映した。既存の DocumentChange 型と同様に判別可能な union とし、継承・汎用グラフモデル・Feature依存方向は追加変更していない。製品コード・テストは変更していない。
- 2027-01-02 図差分のUI設計を承認済みとして確定し、表示見本のシーケンス入力を参加者と関連メッセージが削除される形に更新した。製品共通の変更色を[マスタ仕様書の入口](../../docs/src/content/docs/ja/developer/specs/#スタイルについて)に集約し、サイドバー・本文差分・図差分から参照する。各Feature固有の表現は維持した。

- 2027-01-02 最終独立レビューを受け、[通常描画との境界](../../docs/src/content/docs/ja/developer/design/overall/architecture.md#通常描画との境界)に公開設定からの受け渡しを、[実行位置](../../docs/src/content/docs/ja/developer/design/overall/processing.md#暫定-図差分の実行位置)に現行マーカーがゼロの場合の旧原本確認を追記した。[表示方式](../../docs/src/content/docs/ja/developer/design/features/diagramDiff/processing.md#表示方式とフォールバック)には要素差分だけで全体を示せない場合の分岐を明記した。

- 2027-01-02 [基本シーケンスの変換](../../docs/src/content/docs/ja/developer/design/features/diagramDiff/processing.md#基本シーケンスの変換)に、合意済みの初期保証と形状・矢印種別の変更時の全体比較／見送りを反映した。判別可能な union、Feature 境界と二図表示を維持した。

## 未決事項

- 図差分専用の性能目標は組み込み後の計測で判断する。位置保持、描画条件、旧内容の隔離、D2非利用時の影響と配布物は組み込み時の検証事項であり、要件合意やPoCの成功だけで検証済みとはしない。[計測・検証条件](./research/d2-diff-architecture-poc.md#暫定設計時の実装規模と計測条件)
