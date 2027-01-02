# 行単位の差分表示の調査

今回の設計にあたって確認した挙動と比較案の記録。

| 調査項目 | 判断 | 根拠と比較した案 |
| --- | --- | --- |
| 比較する Git データ | [比較基準の確定と作業ツリーの取得](../../docs/src/content/docs/ja/developer/design/features/comparison/processing.md#基準の確定と作業ツリーの取得) | 一時リポジトリで、ステージした削除の後に同じパスを作り直すと、`git diff <commit>` は削除、未追跡一覧は新規ファイルを別々に報告することを確認した。基準の blob とディスク上の内容を直接比較すれば一つの差分になる。コミット間比較では未コミットの内容を取得できない。 |
| ブランチ解決と Git の終了状態 | [比較基準の確定と作業ツリーの取得](../../docs/src/content/docs/ja/developer/design/features/comparison/processing.md#基準の確定と作業ツリーの取得) | `rev-parse` だけでは `main~1` のようなリビジョン式も解決できる。比較コマンドの終了コード `1` は差分ありと入力ファイルを開けない場合の両方で再現した。simple-git 4.1.0 では既定のエラー判定だけに任せると、標準エラーが空の非ゼロ終了を取りこぼす。 |
| ページと原本の対応 | [Astro と Starlight への組み込み](../../docs/src/content/docs/ja/developer/design/overall/architecture.md#astro-の接続とリソース) | Starlight のルートは、翻訳フォールバックでも実際に使うコレクションのエントリーを保持する。URL からパスを逆算する案は、カスタムスラッグや `index` で誤対応する。 |
| パッチの解析と表示 | [行データと表示](../../docs/src/content/docs/ja/developer/design/features/bodyDiff/processing.md#行番号と描画位置) | diff2html 3.4.61 の単独 CR による欠落と、保護処理での復元を下記で確認した。Chromium ではどちらのレイアウトでも置換前後の全文と空の追加行を取得できた。行内のマークアップは、全文を読めるという仕様に適合する。 |

- Git のコマンドと終了状態。[git-show-ref](https://git-scm.com/docs/git-show-ref)・[git-ls-files](https://git-scm.com/docs/git-ls-files)・[git-diff](https://git-scm.com/docs/git-diff)
- プラグインとビルドの接続点。[Starlight Route Data Reference](https://starlight.astro.build/reference/route-data/#entry)・[Astro Integration API](https://docs.astro.build/en/reference/integrations-reference/#astrobuildstart)
- 検証したライブラリ動作。[simple-git のエラー処理](https://github.com/steveukx/git-js/blob/main/docs/PLUGIN-ERRORS.md)・[diff2html のパーサー](https://github.com/rtfpessoa/diff2html/blob/master/src/diff-parser.ts)・[diff2html の1列レンダラー](https://github.com/rtfpessoa/diff2html/blob/master/src/line-by-line-renderer.ts)

## 単独 CR の再現

リポジトリルートで `node` に次のコードを渡す。入力の各行末は LF で、`old` と `value`、`new` と `value` の間だけに単独 CR がある。

```js
const { parse } = require('diff2html');
const patch = [
  'diff --git a/doc.md b/doc.md',
  '--- a/doc.md',
  '+++ b/doc.md',
  '@@ -1 +1 @@',
  '-old\rvalue',
  '+new\rvalue',
  '',
].join('\n');
const contents = files => files[0].blocks[0].lines.map(row => row.content);
console.log(JSON.stringify(contents(parse(patch))));
```

| 項目 | `JSON.stringify` の表記 |
| --- | --- |
| 期待結果 | `["-old\rvalue","+new\rvalue"]` |
| 実際の結果 | `["-old","+new"]` |

3.4.61 のパーサーは `\r\n?` を LF に置換してから行を分割する。分割後にできた `value` には Git の差分行の接頭辞がないため、行データに入らない。

上のコードに次を加えると期待結果を取得できる。保護用の文字として使う U+E000 自体も符号化するため、原本に同じ文字が含まれていても復元できる。

```js
const encode = text => text.replace(/[\uE000\r]/g, char => char === '\r' ? '\uE000r' : '\uE000e');
const decode = text => text.replace(/\uE000([er])/g, (_, code) => code === 'r' ? '\r' : '\uE000');
const files = parse(encode(patch));
for (const file of files) {
  for (const block of file.blocks) {
    block.header = decode(block.header);
    for (const row of block.lines) row.content = decode(row.content);
  }
}
console.log(JSON.stringify(contents(files)));
```

`html(files, { outputFormat })` の生成結果に `.replaceAll('\r', '&#13;')` を適用してからブラウザで検証した。`line-by-line` と `side-by-side` の両方で、行途中の CR と後続の `+` を含む文字列、原本に含まれる U+E000、空の追加行を保持した。`<em>` と `&#13;` を原本に書いた場合も、ブラウザ上では文字列のまま取得できた。HTML 解析時の CR の扱いは [HTML Living Standard](https://html.spec.whatwg.org/multipage/parsing.html#preprocessing-the-input-stream) を参照。

## 方式の再比較

| 案 | 左右比較への拡張と保守 |
| --- | --- |
| diff2html の解析と描画を使う | 同じ `DiffFile` を `html()` に渡し、`outputFormat` を切り替えて左右の行、行番号、空欄を生成できる。プロジェクト側で維持するのは CR の保護、Starlight の見た目と読み上げ用ラベル、バージョン更新時の回帰検証。 |
| diff2html で解析し、Astro で描画する | CR の保護に加え、左右の対応行、対応がない行の空欄、行番号とレイアウトを実装・保守する。マークアップの制御は直接行える。 |
| Git のパッチ解析と描画を実装する | 依存を減らせる。パッチの境界、行番号、空行、末尾改行なしの扱いと、左右比較の描画を保守する。 |

利用する API とレイアウト設定は [diff2html の公式 README](https://github.com/rtfpessoa/diff2html#diff2html-api) を参照。
