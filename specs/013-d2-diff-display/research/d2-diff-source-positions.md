# Gitの変更行とD2要素の対応づけの検証

D2図の差分を本文に表示するため、Gitの変更行からクラスの付与先を特定できるかを実測した。 [D2図の差分表示の暫定仕様](../../../docs/src/content/docs/ja/developer/specs/001_content-page/02_d2-diagram-diff.md)

単一のコードフェンスに直接記述されたノード・接続線・ラベルについて、D2公式Goコンパイラが返す参照とGitの変更行から対象要素を特定できた。ソースの解釈にはD2公式のコンパイラを使った。

## 利用できる既存機能

- **D2公式Goライブラリ v0.12.2**。`d2compiler.Compile` はレイアウトを行わず、ノードと接続線に `References` を保持する。参照先の `MapKey.Range` にはファイルと開始・終了位置がある。接続線は `Edge` の範囲も参照できる。編集先にはノードの `AbsID()` と接続線の `SourceID()` を使い、`d2oracle.Set` と `d2format.Format` でクラスの指定を反映できた。 [ASTの位置情報](https://github.com/d2lang/d2/blob/v0.12.2/d2ast/d2ast.go)、[グラフの参照情報](https://github.com/d2lang/d2/blob/v0.12.2/d2graph/d2graph.go)、[D2 Oracle](https://d2lang.com/tour/api/)
- **公式D2.js（WASM）**。ドキュメントサイトは `astro-d2` のD2.js経路を使っており、ロックファイル上は `astro-d2@0.15.0` と `@d2lang/d2@0.1.34`。この版（D2 v0.9.0）と `0.5.2`（D2 v0.12.2）の両方で、`compile()` の `graph.ast` に宣言・値・接続線の範囲、`graph.objects[].references` にノードのキー参照が返った。一方、`graph.edges[].references` には `MapKey` と `Edge` の位置がシリアライズされず、接続線から宣言位置を直接たどれなかった。`0.5.2` で返る `diagram.connections[].sourceID` は編集先を指定するIDで、ソース位置を含まない。`validate()` は診断用で、この正常な入力では診断が0件だった。 [Astro設定](../../../docs/astro.config.mjs) · [依存の固定版](../../../package-lock.json) · [D2.js](https://d2lang.com/tour/d2js/)、[接続線の編集用ID](https://d2lang.com/releases/0.12.1/)

## 検証方法と結果

一時Gitリポジトリで、Markdownの6行目に開きフェンスを置いた。基準版をコミットして作業ツリーを変更し、製品と同じオプションで `git diff` を実行した。既存の `parsePatches` で現在側の変更行 `7, 11, 12, 13, 14` を取得した。各版のD2本文をGoでコンパイルし、今回の固定フェンスではMarkdownの行番号から6を引いて、D2本文内の1始まりの行番号に変換した。D2 ASTの行番号は0始まり。参照範囲で候補を拾い、旧版と現行版で同じ要素の有無とコンパイル後のラベルを照合した。 [Gitの比較処理](../../../packages/starlight-diff/src/features/comparison/internal/infrastructure/git/readChangedSources.ts) · [差分の読み取り処理](../../../packages/starlight-diff/src/features/comparison/internal/infrastructure/git/parsePatch.ts)

| Markdownの行 | 編集 | 特定した現在の要素 |
| --- | --- | --- |
| 7 | `a: 認証` → `a: 認可` | ノード `a` のラベル変更 |
| 11 | `(a -> b)[1].label: 旧` → `(a -> b)[1].label: 再試行` | 同じ端点を持つ2本目 `(a -> b)[1]` のラベル変更 |
| 12 | `# 元のコメント` → `# 新しいコメント` | 対象なし |
| 13 | `cache: キャッシュ` を追加 | ノード `cache` |
| 14 | `b -> cache` を追加 | 接続線 `(b -> cache)[0]` |

8〜10行目に `b`、`a -> b: 読み取り`、`a -> b` を置いた。特定した4要素に `d2oracle.Set` で `diff-probe` を付け、変更していない `b` と `(a -> b)[0]` にクラスが付いていないことをコンパイル後の属性で確認した。

## 独自処理が必要な箇所と制約

- Markdown・MDXのコードフェンスの原本位置を使い、Gitの行番号を図内の行番号へ変換し、D2の参照範囲と突き合わせる処理が要る。今回の実測は単一のトップレベルフェンス。複数図の対応、入れ子のフェンス、Markdown変換時の位置保持は未検証。
- ノードの参照には接続線の端点としての参照も含まれる。既存ノードと、接続線の記述によって暗黙に作られたノードを区別するには、参照の種類や前後の要素の有無を見る必要がある。また、`(a -> b)[1].label` の検証では有効なラベル値は更新されたが、`Label.MapKey` は元の接続線の宣言行を指した。属性の出所の判定には宣言・上書きの参照も使う。
- Gitの行範囲には列がない。1行に複数の宣言があれば、行と範囲の重なりだけでは変更対象を絞れない。`a -> b -> c` では同じ行に2本の接続線と暗黙ノード `c` の参照が返った。並行線を先頭に1本挿入すると、既存の線が `[0]` から `[1]` に移ることも実測した。編集用のIDだけで旧版と現行版を対応づけると誤判定する。
- Go版をNode.jsから呼ぶ場合は実行手段が別途要る。現行のD2.jsだけで対応する場合、接続線のASTとコンパイル後の接続線IDを結ぶ処理が残る。グロブ、変数、インポート、複数ボードへの適用と、Astroへの組み込み時の動作や処理時間は未検証。
