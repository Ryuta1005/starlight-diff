# Astro 連携の成立条件

2027-01-02。途中レビューで承認された[暫定アーキテクチャ](../../../docs/src/content/docs/ja/developer/design/features/diagramDiff/architecture.md)の四つの成立条件を確認した。Node.js 24.15.0、npm 11.12.1、Astro 7.5.2、Starlight 0.43.4、MDX 8.2.0、Vite 8.4.2、Sätteri 0.10.5 を使い、一時ディレクトリで開発サーバーと静的ビルドを実行した。通常図・差分図のチェックは Chromium。D2 の入力は全ケースで `a -> b` とし、構文ごとの対応は[既存の PoC](./d2-diff-final-review.md)を参照する。

## フェンス位置の引き継ぎ

`astro-d2@0.16.0` と `@d2lang/d2@0.5.2` で、Markdown と MDX の各 1 ページに、画像参照とインライン SVG を出力するフェンスを一つずつ置いた。どちらも frontmatter の後に空行を含む。Sätteri の公開 Markdown AST プラグインを `astro-d2` より前に登録し、`options.position` を有効にして `code` ノードの `position` から `data-poc-lines` をフェンスの既存 `meta` に追加した。Starlight の本文オーバーライドで `Astro.slots.render('default')` を受け取り、出力された通常図に属性が残るかを調べた。 [Sätteri の公開 API](https://docs.astro.build/en/reference/markdown-processors/satteri/) · [astro-d2 の属性定義](https://unpkg.com/astro-d2@0.16.0/libs/attributes.ts)

Starlight の `config:setup` で、Sätteri の `mdastPlugins` の先頭に次の定義を返すファクトリを追加した。

```ts
import type { MdastPluginDefinition } from 'satteri';

const sourcePosition = {
  name: 'poc-d2-source-position',
  options: { position: true },
  code(node) {
    if (node.lang !== 'd2' || !node.position) return;
    const { start, end } = node.position;
    const marker = `data-poc-lines="${start.line}-${end.line}"`;
    return { ...node, meta: [node.meta, marker].filter(Boolean).join(' ') };
  },
} satisfies MdastPluginDefinition;
```

| 原本 | 通常出力 | 通常図で取得した行 | 既存の補正値 | 原本で確認した行 |
| --- | --- | --- | --- | --- |
| Markdown | `<img>` | 3–5 | +4 | 7–9 |
| Markdown | インライン `<svg>` | 9–11 | +4 | 13–15 |
| MDX | `<img>` | 7–9 | 0 | 7–9 |
| MDX | インライン `<svg>` | 13–15 | 0 | 13–15 |

四通りとも開発サーバーと静的プレビューで一致した。既存の `lineOffset` を呼び、補正後の値を実ファイルの行と比較した。利用者指定に見立てた `data-poc-user="keep"` も全図に残り、Astro の `base` を `/probe` にした状態で画像の取得に成功した。現行サイトと同じ `astro-d2@0.15.0` でも静的プレビューの四通りで位置を引き継げた。 [既存の行補正](../../../packages/starlight-diff/src/shared/markup/internal/application/resolveSourcePosition.ts) · [astro-d2 の出力](https://unpkg.com/astro-d2@0.16.0/libs/markdown.ts)

**設計への反映。** 置換前の Markdown AST で範囲を記録し、通常図の属性として受け取る経路を採用する。範囲は既存の補正で原本の物理行にそろえる。今回の確認は位置の受け渡しまでで、図の増減・移動、入れ子、別の本文オーバーライドでの照合は後続の処理設計で扱う。

## 通常描画と差分描画の設定

サイトで定義した通常側の公開設定から、描画条件を差分側にも渡した。差分側はフェンスの設定を版ごとに優先し、公式 D2.js の `compile()` に描画オプションを設定し、戻り値の `renderOptions` を `render()` に渡した。PoC のフェンス属性は固定の試験データを両経路に渡している。任意のフェンス属性を抽出・検証する製品処理は後続の範囲とした。 [astro-d2 の設定型](https://unpkg.com/astro-d2@0.16.0/config.ts) · [D2.js の公開 API](https://d2lang.com/tour/d2js/#work-with-d2-source)

| 条件 | 比較結果 |
| --- | --- |
| 両方が D2.js 0.5.2。サイト設定 `layout=dagre`、`pad=18`、テーマ `1`、暗色テーマ `200` | 両方の `viewBox` が `-19 -19 77 226`。図形と経路の属性、ラベル本文、テーマ CSS が一致した。 |
| 両方が D2.js 0.5.2。フェンスで `layout=elk`、`pad=7`、テーマ `4`、暗色テーマ無効に上書き | 両方の `viewBox` が `4 4 55 174`。上と同じ比較項目が一致した。 |
| 両方が D2.js 0.5.2。差分側が公開設定を受け取らず D2.js の既定値を使用 | `viewBox` が通常側 `-19 -19 77 226`、差分側 `-101 -101 241 390`。図形の属性と CSS も異なった。 |
| 通常側が `astro-d2@0.15.0` の D2.js 0.1.34、差分側が 0.5.2。同じ設定値を入力 | サイト設定の例は `91×270` と `77×226`、フェンス上書きの例は `69×218` と `55×174`。図形の属性と CSS も異なった。 |

同版の比較は開発サーバーと静的プレビューの両方で行った。HTML への埋め込みで生じる `class` の先頭空白と、SVG のスコープ識別子を正規化して比べた。版違いは静的プレビューで比較した。

**設計への反映。** サイトが一つの描画設定を通常・差分の両方へ明示して渡す方式を選ぶ。両側で D2.js の検証済みの版をそろえ、初期の組合せを `astro-d2@0.16.0` と `@d2lang/d2@0.5.2` とする。公開された `astro-d2` の入口から受け取れるのは統合と設定型で、設定済みインスタンスの解決後オプションを取得する公開契約は確認できなかった。サイト設定とフェンス属性を扱う範囲を明示し、通常出力の SVG から設定を推測する必要がない構成にする。フォント、スケッチ、付録、複数ボード、CLI 描画、外部ソースを含む場合の一致は未検証。 [astro-d2 のパッケージ公開入口](https://unpkg.com/astro-d2@0.16.0/package.json) · [astro-d2 の統合入口](https://unpkg.com/astro-d2@0.16.0/index.ts)

## Feature の接続

PoC は `MarkdownContent.astro` から 図差分 Feature の公開入口を直接 import し、位置付き本文を取得する既存の経路で呼び出した。現行の `virtual:starlight-diff/markdown-content` に相当するモジュールには元の本文コンポーネントと、サイトで共有した描画設定値だけを公開した。開発サーバーと静的ビルドの両方で解決し、上記の差分側 SVG がページに出力された。 [現行の本文コンポーネント](../../../packages/starlight-diff/src/features/bodyDiff/internal/presentation/MarkdownContent.astro) · [既存の仮想モジュール生成](../../../packages/starlight-diff/src/integration/astro/infrastructure/virtualModules/createVirtualModules.ts)

| 接続候補 | 評価 |
| --- | --- |
| `bodyDiff → diagramDiff/api` を直接参照し、サイト設定は既存の本文用仮想モジュールから取得 | 採用。呼び出しと型を通常の依存として追える。設定を供給する既存の組み立て方式を使える。モジュール許可表には公開 API に向かう依存 1 本を追加する。 |
| 図差分関数専用の仮想モジュールを作成 | Feature 間の直接依存を抑えられるが、単一の呼び出し先に対して ID、生成コード、型宣言、解決を追加する。設定値の供給以外に必要な役割は PoC で見つからなかった。 |
| 既存の仮想モジュール経由で差分の関数まで注入 | 新しい ID は不要。呼び出し先の切り替えや統合層で管理する処理が必要な場合に適する。今回の単一の描画経路では設定値だけを渡す方が構成を追いやすい。 |

**設計への反映。** `diagramDiff/api` の入力は文書・位置・描画設定とし、Astro の型と仮想モジュールは統合側のデータ供給に閉じる。既存の Document Reader は比較結果の提供を続ける。製品での登録・許可表の変更は後続の設計を踏まえて行う。

## 省略可能な peer 依存

Astro/Vite の組合せが同じ別の最小サイトに、`peerDependenciesMeta` で `@d2lang/d2` を省略可能とした TypeScript パッケージを `npm pack` して導入した。パッケージの公開関数は無効時に直ちに戻り、有効時だけサーバー側で文字列リテラルの `await import('@d2lang/d2')` を実行する。未解決時の捕捉と `D2.dispose()` はその境界内で行った。 [npm の省略可能な peer 依存](https://docs.npmjs.com/cli/v11/configuring-npm/package-json/#peerdependenciesmeta) · [Vite の SSR モジュール解決](https://vite.dev/guide/ssr.html#ssr-externals)

| インストール状態 | 開発サーバー | 静的ビルド |
| --- | --- | --- |
| D2.js なし、差分無効 | ページを配信 | 成功 |
| D2.js なし、差分を要求 | import の未解決を捕捉し、ページを配信 | 同じ未解決を捕捉し、ビルド成功 |
| サイトが D2.js 0.5.2 を導入 | 差分用 SVG を生成 | 差分用 SVG を生成し、ビルド成功 |
| サイトが `astro-d2@0.16.0` だけを導入 | 未計測 | D2.js 0.5.2 に一版で解決し、差分用 SVG を生成 |

最後の二行はサーバー側で差分用 SVG を生成できたことを確認し、peer 検証ページでは結果文字列を出力した。D2.js を直接導入したケースの `dist` には二つの HTML だけが出力された。追加の Vite SSR 設定、Node.js 固有の解決処理、独自のローダーは不要だった。製品全体のクライアント配布物と Node.js のサポート下限については、組み込み時に確認する。

**設計への反映。** 省略可能な peer 依存と、サーバー側の公開 API 配下の遅延 import を採用する。差分が有効で依存を解決できない場合は、差分生成の診断に含める。直接依存に切り替える判断は、サポートする環境でこの単純な方式が成立しない場合に行う。

## 暫定設計時の実装規模と計測条件

以下は暫定処理設計での見積もりを移した記録。製品での実測値ではない。現行の責務と実行位置は [全体処理設計](../../../docs/src/content/docs/ja/developer/design/overall/processing.md#暫定-図差分の実行位置) を参照。

既存の Sätteri、行範囲、Document Reader、本文 HAST の挿入・表示切替、公式 D2.js を再利用する前提の物理行数の概算。追加・変更する TypeScript・Astro・CSS の合計で、PoC や製品テストの行数は含めない。独自処理の範囲は変換・照合・出力の組み立てに限定する。範囲は暫定で、安全な SVG 隔離方式と初期保証の合意に依存する。

| 追加・変更する責務                           | 概算            | 既存処理に加える内容                                             |
| -------------------------------------------- | --------------- | ---------------------------------------------------------------- |
| Astro のフェンス位置の記録と原本座標への変換 | 80〜130 行      | 予約属性、フェンスと入力行の照合、版ごとの属性の受渡し。         |
| 図の対応と本文位置の指示                     | 90〜150 行      | 未変更区間の対応、削除・追加・曖昧な候補の識別。                 |
| 公式出力と要素の照合・判定                   | 105〜170 行     | 有効な宣言の根拠、存在と値の比較、変更結果。                     |
| 削除の復元と結果の検証                       | 85〜140 行      | 旧入力からの復元用データ、対象の閉包、再コンパイル後の差分検証。 |
| 描画設定・D2 の寿命と診断                    | 65〜105 行      | 型付きの設定解決、遅延ロード、解放と失敗の伝達。                 |
| 差分描画の組み立て・本文との合成             | 110〜165 行     | 図ごとの分岐、D2 モデルの装飾、SVG の配置と安全性の確認。        |
| 竹の表示枠・両版の出力                       | 40〜90 行       | 比較する両版の表示と強調の受け渡し。                             |
| 竹を含む初期案の合計                         | **575〜950 行** | 松を採用する場合の固有分は別計上。                               |

位置対応は、複数図の追加・削除・入れ子、基準だけを変えた再要求、カスタム本文、通常図の属性保持までを確認する。描画は、共有矢印や同一ページ内の SVG ID の衝突、旧内容の操作・検索・目次・読み上げからの隔離、OFF 時の余白と通常図、通常描画のエラーと差分だけのエラーの分離を検証する。

性能計測では既存の [005-NFR-001](../../../docs/src/content/docs/ja/developer/specs/005_document-comparison.md#nfr-001比較処理の性能) を比較処理の基準にし、図数・宣言数・変更数を増やした場合の初回・再要求・基準だけ更新後の遷移時間、静的ビルド時間、コンパイル回数、最大メモリ、npm の取得・展開サイズと生成 HTML・SVG のサイズを測る。D2 を使わないサイト、Node.js のサポート下限、クライアント成果物への WASM の混入有無も確認する。図を含むページに独立した性能目標を設けるかは、結果を見て要件として判断する。
