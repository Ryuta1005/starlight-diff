# D2 図の差分表示のタスク

[仕様変更履歴](spec.md) · [設計変更履歴](plan.md) · [マスタ仕様 001-02](../../docs/src/content/docs/ja/developer/specs/001_content-page/02_diagram-diff.md)

対象パスの `src/` と `tests/` は `packages/starlight-diff/` からの相対。新規ファイル名は作業範囲を示す。仕様・設計は正本を参照し、解釈によって保証を変更する必要が生じた場合は、該当作業を止めて判断を求める。

## 実装前レビューと完了条件

- [x] T015 基本シーケンスの初期保証を確定し、[マスタ仕様の対応範囲](../../docs/src/content/docs/ja/developer/specs/001_content-page/02_diagram-diff.md#要素単位の対応範囲)と[変換設計](../../docs/src/content/docs/ja/developer/design/features/diagramDiff/processing.md#基本シーケンスの変換)に反映した。参加者・メッセージの増減、主ラベル、既定の順序判定を保証し、形状・矢印種別の変更は全体比較／見送りとする利用者合意を [設計変更履歴](plan.md#変更履歴) に記録した。T005・T007・T010・T011 に確認を割り当てた。実装前の独立設計レビュー T001 は引き続き必須。 <!-- depends: none -->

- [ ] T001 [全体アーキテクチャ](../../docs/src/content/docs/ja/developer/design/overall/architecture.md#暫定-図の差分表示)、[実行位置](../../docs/src/content/docs/ja/developer/design/overall/processing.md#暫定-図差分の実行位置)、[図差分 Feature](../../docs/src/content/docs/ja/developer/design/features/diagramDiff/architecture.md)、[ADR-0001](../../docs/src/content/docs/ja/developer/design/adr/0001-document-domain-model.md)・[ADR-0002](../../docs/src/content/docs/ja/developer/design/adr/0002-document-diagram-model.md)、本文合成・UI の下記参照先を現行コードと照合し、`speckit-review` の設計ラインで独立レビューする。公開 API と依存方向、原本・版・範囲の所有、通常描画との境界、本文の担当、失敗時と OFF 時の契約を確認し、`reviews/quality.md` に対象・根拠・結論を記録してから実装に着手する。 <!-- depends: none -->

T002〜T012 と T014 は、各行の受け入れ条件を対応するテストで観測し、[独立レビューの運用](../../docs/src/content/docs/ja/developer/rules/review.md)に従って完了する。実装ラインではテストを固定して規約・アーキテクチャを別々に確認し、テストラインでは実装を固定して要件とアサーションを照合する。指摘修正はレビューと分離し、親が最終差分の対象・結論・検証・残件を `reviews/quality.md` にまとめる。未実施の必須確認や未解決の P0/P1 を残したまま完了にしない。製品文書のみの編集には同ルールの文書検証を適用する。

テストは[テスト規約](../../docs/src/content/docs/ja/developer/rules/test-coding.md)に従い、Vitest の同名テストで判定・境界を、Playwright の Given／When／Then で利用者の観測結果を検証する。ケースごとに入力と期待値を固定し、アサーションで実証した要件だけに完全修飾 ID のタグを付ける。Git とサイトの変更は既存 fixture を利用して一時環境へ隔離する。

## 共通モデル、位置と依存境界

- [ ] T002 [P] `src/domain/document/{api/index.ts,internal/domain/diagram.ts}` で [共通ドメイン](../../docs/src/content/docs/ja/developer/design/overall/document-domain.mdx#diagram-の判別可能な型)と ADR-0002 の図モデルを実装する。`diagram.test.ts` の「Graph／Sequence の構築」で所属・版・範囲とメッセージ順を、「重複識別値／図外端点」で各 variant の拒否を確認する。既存の `Document` と Reader の比較契約は維持する。 <!-- depends: T001,T015 -->
- [ ] T003 [P] `src/integration/astro/plugin.ts` の [公開設定 `d2`](../../docs/src/content/docs/ja/developer/specs/004_plugin-configuration.md#fr-004d2図差分の設定)を検証し、同ディレクトリの Markdown 変換と `infrastructure/virtualModules/` に、[通常描画との境界](../../docs/src/content/docs/ja/developer/design/overall/architecture.md#通常描画との境界)で定める位置とサーバー用描画条件の引き継ぎを実装する。`src/index.test.ts` で「両設定あり」「`d2` 省略」「比較基準なし」「必須値欠落／不正値」を分け、公開入口からの受け渡し、非登録または設定エラーを確認する。`markdownPlugin.test.ts` の「複数フェンスの原本位置」「非 D2／連携無効の既存処理」で、位置と属性が通常出力に保たれ、対象外に図連携の出力がないことを確認する。設定共有と上書きの製品上の確認は T011。 <!-- depends: T001 -->
- [ ] T004 [P] `packages/starlight-diff/package.json`、ルート `package-lock.json` と `src/features/diagramDiff/internal/infrastructure/d2/loadD2.ts` に [依存関係と配信](../../docs/src/content/docs/ja/developer/design/overall/architecture.md#依存関係と配信)の optional peer と遅延ロード境界を実装する。`loadD2.test.ts` の「未使用」「初回の描画／同ページの再利用」「成功／失敗後の解放」「依存不足／確認できる非対応」「許容範囲内の未検証パッチ」で、未使用時は初期化せず、必要時に取得・解放し、原因を呼び出し側へ返すこと、未検証という理由だけで無効にしないことを確認する。実版・配信の確認は T011 と T012。 <!-- depends: T001 -->

## 図の照合、要素比較と描画

- [ ] T005 `src/features/diagramDiff/internal/` の application・domain と D2 変換境界で、[図の照合・分類](../../docs/src/content/docs/ja/developer/design/features/diagramDiff/domain.mdx#図の同一性と対応)と[公式出力の変換](../../docs/src/content/docs/ja/developer/design/features/diagramDiff/processing.md#d2-の公式出力から変更の根拠を得る)を実装する。`internal/domain/matchDiagrams.test.ts` の「二図の一方だけ変更」「全フェンス置換の一意な境界」「複数候補」「未解析／解析失敗と確認済みゼロ件」「旧原本にだけ図がある」で、対応・追加削除・照合不能を区別する。`internal/infrastructure/d2/convertDiagram.test.ts` の「基本グラフ」「基本シーケンス」「保証外構造」で、公式出力から分類・宣言範囲・順序を取り出せる場合と、要素比較に渡さない場合を区別する。「基本シーケンスの形状変更／矢印種別変更／関与を除外できない変更」では、対応する型を拡張せず、要素比較の材料が十分でないことを返す。 <!-- depends: T002,T004 -->
- [ ] T006 `src/features/diagramDiff/internal/domain/` に[要素の同一性と宣言位置](../../docs/src/content/docs/ja/developer/design/features/diagramDiff/domain.mdx#要素の同一性)に従う要素比較を実装する。`compareDiagrams.test.ts` の「同一行と別行」「変更なし／コメントのみ／同等性未確認の整形・記述順」「改名／接続先・向き」「通常図の形状／矢印種／ラベル」「direction 保持／変更」「異なる variant」「シーケンス同端点のメッセージ増減・順序・一意な主ラベルの置き換え・曖昧な重複／複数のラベル変更」で、変更種別と対象、現存要素の誤分類防止、全体比較への移行根拠を確認する。親移動を含むコンテナ変更は T005 の保証外構造と T010 の全体比較で確認する。 <!-- depends: T005 -->
- [ ] T007 `src/features/diagramDiff/{api/,internal/application/,internal/infrastructure/d2/}` に[表示方式とフォールバック](../../docs/src/content/docs/ja/developer/design/features/diagramDiff/processing.md#表示方式とフォールバック)を実装し、`.dependency-cruiser.cjs` と `scripts/test-dependency-rules.mjs` を設計の公開境界に合わせる。`internal/application/renderDiagramDiff.test.ts` の「安全な復元／端点・現要素の不整合」「元の通常図を変えない二図」「要素比較・装飾不能」「照合不能／旧図失敗」で、安全な一枚・要素強調した二図・図全体比較・差分見送りと診断を区別する。「基本シーケンスの保証外の変更と主ラベル変更が混在」では、両版を描ける場合に全体比較を選び、主ラベルだけを装飾しないことを確認する。失敗でも本文用の担当範囲が描画結果に依存しないことを確認する。依存検査で許可経路と内部への直接参照禁止を確認する。 <!-- depends: T003,T006 -->

## 本文への合成と切替

- [ ] T014 `tests/fixture-site.ts` の隔離方式を使い、D2 専用の `tests/fixtures/diagram-diff/` に [初期保証版](../../docs/src/content/docs/ja/developer/specs/001_content-page/02_diagram-diff.md#対応バージョンの保証)で動く最小サイトを準備する。通常・差分の両入口からの実解決版、公開 `d2` と通常描画への共有設定、比較元と作業ツリーの分離、通常図を含むビルドの成功を確認する。T009 以降のブラウザーテストに供給し、既存の D2 非利用 fixture に依存を加えない。 <!-- depends: T003,T004 -->

- [ ] T008 `src/features/bodyDiff/` の `findChangedBlocks.ts`、`renderBodyDiff.ts`、`MarkdownContent.astro` と関連する出力境界に、[本文の担当範囲](../../docs/src/content/docs/ja/developer/design/features/bodyDiff/domain.md#図と本文の担当範囲)と[構造投影・合成](../../docs/src/content/docs/ja/developer/design/features/bodyDiff/processing.md#図差分との合成)を接続する。既存の同名ユニットテストに「担当済みフェンスのみ除く」「親・兄弟・非 D2 コードを維持」「図だけの挿入失敗」を追加し、旧コードの二重出力がなく、旧・現の周辺本文を維持し、診断を返すことを確認する。 <!-- depends: T007 -->
- [ ] T009 `src/features/bodyDiff/internal/presentation/` と `src/integration/astro/` を[図差分 UI](../../docs/src/content/docs/ja/developer/design/features/diagramDiff/ui.md)と[実行位置](../../docs/src/content/docs/ja/developer/design/overall/processing.md#暫定-図差分の実行位置)に従って接続し、現行マーカーがゼロの修正文書でも旧原本を確認する。既存 `displayMode` で切り替え、通常図と余白、検索・目次・読み上げ・操作の境界を保つ。T014 のサイトを使う `tests/001-content-page/diagram-diff.spec.ts` の「初期 OFF → ON → OFF」で、比較の表示名・旧図・比較用余白が OFF で消え、現行通常図と周辺本文が戻り、再切替で重複しないことを確認する。「旧内容／混合図の隔離」で、旧内容は Pagefind・目次・アクセシビリティツリー・リンク／ツールチップ／Tab 操作に出ず、現在内容は維持されることを確認する。「ライト／ダーク・狭幅」で、二図が変更前→変更後の縦積みで、元の線種を保ち、大図だけが領域内でキーボードスクロールできることを確認する。 <!-- depends: T008,T014 -->

## マスタ仕様の受け入れ検証

- [ ] T010 `tests/001-content-page/diagram-diff.spec.ts` に次の図単位シナリオを追加する。同じ操作の構文違いは入力と期待結果を固定したケースに分け、描画成否だけでなく対象ごとの装飾または非装飾と配置を観測する。 <!-- depends: T009 -->

| 受け入れ条件 | ケースと観測結果 |
| --- | --- |
| [001-02-FR-001](../../docs/src/content/docs/ja/developer/specs/001_content-page/02_diagram-diff.md#fr-001図の変更判定) | 「複数図と全フェンス置換」では対象図だけが変わり、候補が曖昧なら任意の対を出さない。「変更なしと同一行」では無変更・描画条件が同じコメントのみ・変更行外を装飾せず、同じ変更行の一括装飾を許す。「全体比較」では方向のみの変更・同等性未確認の整形等・要素対応外・曖昧なシーケンスに版全体の装飾だけを出す。「方向保持と同一性」では `direction: right` を保持し、トップレベルの改名と接続先変更を削除と追加で示す。「親移動」では両版の図全体で所属の違いを読み、個別装飾はない。「ノード追加と `pad` 変更の混在」では安全に描ける旧・現の二図で余白と要素の違いが読め、個別装飾はない。 |
| [001-02-FR-002](../../docs/src/content/docs/ja/developer/specs/001_content-page/02_diagram-diff.md#fr-002ノードの追加削除置き換えの表示) | 「トップレベルのノード・暗黙ノードの増減」では安全な一枚で追加／削除対象を読め、存続する明示ノードを失わない。「コンテナ追加／配下のノード削除」では、両版を安全に描ける場合に、個別装飾なしの旧・現の図全体で増減を比較できる。「通常図の形状変更」では旧形状と新形状が二図に出る。「参加者の追加／削除」では二図に参加者と該当するメッセージの変更だけが出る。 |
| [001-02-FR-003](../../docs/src/content/docs/ja/developer/specs/001_content-page/02_diagram-diff.md#fr-003エッジの追加削除置き換えの表示) | 「エッジ追加／削除・矢印種・逆向き」では増減と置き換えを対応する線・矢印で確認する。「ノードと複数接続の削除・連鎖の短縮」では復元した端点と各接続の削除装飾を確認し、残存する線を重複させない。「メッセージ先頭追加／削除と順序交換」では版内番号のずれで残存要素を誤装飾せず、順序交換では追跡できる一方の対応を保ち、移動を推定できない他方を削除・追加で示すことを確認する。 |
| [001-02-FR-004](../../docs/src/content/docs/ja/developer/specs/001_content-page/02_diagram-diff.md#fr-004ラベルの追加削除置き換えの表示) | 「エッジ主ラベルの増減・ノード主ラベルの置換と既定表示への復帰」「参加者／一意なメッセージのラベル変更」では二図の値とラベルだけの強調を確認する。「ラベルと別要素の同時変更」ではラベルの変更と要素自体の増減を区別し、増減した要素の文字を別変更として重ねず、ラベルがない側に代替文字を足さない。 |
| [001-02-FR-001：基本シーケンス図の保証外の変更](../../docs/src/content/docs/ja/developer/specs/001_content-page/02_diagram-diff.md#fr-001図の変更判定) | 「参加者の形状だけ変更」「メッセージの矢印種別だけ変更」を別ケースにし、両版を安全に描ける場合、変更なし扱いではなく、旧・現の図全体が個別装飾なしで表示されることを確認する。 |
| [001-02-FR-005](../../docs/src/content/docs/ja/developer/specs/001_content-page/02_diagram-diff.md#fr-005図全体の追加削除の表示) | 「未追跡原本・フェンス追加・先頭フェンス削除」では本文内の位置と全体装飾を確認し、未追跡原本で図内部を重複装飾しない。残る通常図は変更せず、削除図は ON で参照専用、OFF で余白ごと消える。「最後の一図を削除」では現行マーカーがない残存ページで ON にすると前後の本文間に旧図が出て、OFF では旧図と専用の余白が消え、現行本文の構造が保たれる。 |

- [ ] T011 T014 のサイトを拡張し、`tests/001-content-page/diagram-diff.spec.ts` と `tests/build/diagram-diff-errors.spec.ts` で下記の合成・失敗・版の受け入れを確認する。失敗用の構成は既存 `tests/diff-fixture.ts`、`tests/document-fixture.ts` の隔離方式を使い、D2 非利用サイトの経路と分ける。 <!-- depends: T010 -->

| 受け入れ条件 | ケースと観測結果 |
| --- | --- |
| [004-FR-004](../../docs/src/content/docs/ja/developer/specs/004_plugin-configuration.md#fr-004d2図差分の設定) | 「公開設定による連携」では両側の設定とフェンス優先が描画に反映される。「`d2` 省略／`baseBranch` 省略」は別ケースとし、通常図を保ち、図差分が出ず、本文差分が比較基準の有無に従うことを確認する。「不正設定」はビルド出力で D2 の設定エラーを確認する。差分側の非ロードは T003・T004 で確認する。 |
| [004-FR-004](../../docs/src/content/docs/ja/developer/specs/004_plugin-configuration.md#fr-004d2図差分の設定)・[001-02-FR-006](../../docs/src/content/docs/ja/developer/specs/001_content-page/02_diagram-diff.md#fr-006差分を生成できない場合の継続) | 「確認可能なスケッチ指定の不一致」では、通常描画が成功し、フェンスの指定を受け取れる構成で、当該図の差分だけを見送り、通常図と独立した本文差分を維持し、理由を診断することを確認する。「サイトのカスタムフォントと `d2` 省略」では、通常描画のフォントと本文差分を保ち、図差分が出ないことを確認する。通常側の設定の自動検出は前提にしない。 |
| [001-02-FR-001](../../docs/src/content/docs/ja/developer/specs/001_content-page/02_diagram-diff.md#fr-001図の変更判定)・[001-02-FR-006](../../docs/src/content/docs/ja/developer/specs/001_content-page/02_diagram-diff.md#fr-006差分を生成できない場合の継続) | 「要素追加と `pad` 変更があり旧図を安全に描けない」では、要素だけの差分を出さず、通常図と位置付きの診断が残ることを確認する。両版を描ける混在ケースは T010。 |
| [001-02-FR-006](../../docs/src/content/docs/ja/developer/specs/001_content-page/02_diagram-diff.md#fr-006差分を生成できない場合の継続) | 「基本シーケンスの保証外の変更で旧図だけを安全に描けない」では、全体比較や要素強調を出さず、ビルドが継続し、現行通常図・独立した本文差分と、旧図の相対パス・版・位置・段階・理由の診断を確認できること。両版を描ける場合は T010。 |
| [001-02-FR-006](../../docs/src/content/docs/ja/developer/specs/001_content-page/02_diagram-diff.md#fr-006差分を生成できない場合の継続) | 「旧図構文エラー」「差分側だけの依存不足」「対応不能」「挿入位置不明」では当該図差分を出さず、原本相対パス・版・位置・段階・理由の診断、現行通常図、他図と本文差分、ビルド継続を観測する。「並行線／復元不能だが両版を描ける」は二図の全体比較とし、差分生成失敗と区別する。「現行通常描画の構文エラー」は連携の有無によらず、通常描画の失敗を隠さないことを終了状態・診断で確認する。 |
| [001-02-FR-006](../../docs/src/content/docs/ja/developer/specs/001_content-page/02_diagram-diff.md#fr-006差分を生成できない場合の継続)・[001-01-FR-003](../../docs/src/content/docs/ja/developer/specs/001_content-page/01_text-diff.md#fr-003原本との対応付けと本文への組み込み) | 「項目内で図と本文が変更」「入れ子の番号付きリスト・引用で図だけ失敗」「親の追加／削除／置換」「図だけが変更され失敗」では、当該ケースの旧・現本文と順序・番号・親子構造を保ち、旧 D2 コードを再表示せず、無変更本文に余計な差分を出さない。既存 `line-diff.spec.ts` の「旧段落と新段落」「Pagefind の現行／削除本文」も再実行する。 |
| [対応バージョン](../../docs/src/content/docs/ja/developer/specs/001_content-page/02_diagram-diff.md#対応バージョンの保証)・[001-02-FR-001](../../docs/src/content/docs/ja/developer/specs/001_content-page/02_diagram-diff.md#fr-001図の変更判定) | 「Markdown／MDX × インライン SVG／画像参照」で位置、共有設定とフェンス上書き、テーマ・属性、複数図の SVG ID／矢印、画像の URL／base、ON／OFF と基本シーケンスを確認する。「非対応構成」「連携無効」「D2 非利用／図なし」では通常描画と既存の本文差分を維持する。確認可能な非対応は必要な診断を出す。許容範囲内の未検証パッチの判定は T004、実解決先の検証は T012 とし、通常側の実行時自動検出を仮定しない。 |
| [開発時・静的ビルドの実行位置](../../docs/src/content/docs/ja/developer/design/overall/processing.md#暫定-図差分の実行位置) | 「開発時に比較基準だけが進む」で再読み込み後に通常図を維持し図差分が更新されることを確認する。既存 `tests/005-document-comparison/comparison.spec.ts` の比較基準変更ケースは本文の回帰確認に再利用する。静的ビルドはプレビューして同じ表示契約を確認する。 |

- [ ] T012 `.github/workflows/ci.yml` と D2 専用の `tests/` fixture で、[代表検証構成](research/d2-version-support-proposal.md#更新時確認と代表的な-ci-検証構成)に従って既存 CI を維持しつつ下限・参照環境で T011 の該当ケースを実行する。`npm ls astro-d2 @d2lang/d2 --all` と両入口からの標準モジュール解決で固定版の一致を観測し、参照環境で不一致構成も検出する。D2 非利用の最小サイトでは D2.js のインストールなしでビルド・本文差分を確認する。package 検査とビルド出力でクライアントに D2.js／WASM／Worker・原本・比較データが混入しないことを確認し、追加依存の配布サイズ・ライセンス通知・WASM 内の依存を確認する。 <!-- depends: T011 -->
- [ ] T013 `reviews/quality.md` に最終の確認根拠を記録する。`npm run check`、`npm run test`、`npm run test:dependencies`、`npm run lint:package`、`ASTRO_PREVIEW_BACKGROUND=0 npm run test:e2e` と T012 の製品統合結果を照合し、変更箇所の未実行分岐を確認する。[計測条件](research/d2-diff-architecture-poc.md#暫定設計時の実装規模と計測条件)で図ページ／図なしページを計測して [005-NFR-001](../../docs/src/content/docs/ja/developer/specs/005_document-comparison.md#nfr-001比較処理の性能) の既存保証を確認し、新しい性能基準は決めない。初期保証は統合確認の成功後に限り、PoC の結果で代用しない。導入・更新時の実解決先など利用者向け記載を製品文書に反映する場合は正本の範囲を広げず、リンク・階層・実際の表示を確認する。 <!-- depends: T012 -->
