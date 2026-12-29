<div align="center">
  <h1>Starlight Diff</h1>
  <p>ドキュメント上で Git の差分を確認できる Starlight プラグインです。</p>
  <p>
    <a href="https://github.com/Ryuta1005/starlight-diff/blob/main/assets/starlight-diff-preview.png" title="Starlight Diff のスクリーンショット">
      <img alt="Starlight Diff で本文の追加・削除とサイドバーのページ変更マークを表示した例" src="https://raw.githubusercontent.com/Ryuta1005/starlight-diff/main/assets/starlight-diff-preview.png" width="760" />
    </a>
  </p>
  <p>
    <a href="https://www.npmjs.com/package/starlight-diff"><img alt="npm バージョン" src="https://img.shields.io/npm/v/starlight-diff.svg" /></a>
    <a href="https://www.npmjs.com/package/starlight-diff"><img alt="npm 週間ダウンロード数" src="https://img.shields.io/npm/dw/starlight-diff.svg" /></a>
    <a href="./LICENSE"><img alt="ライセンス" src="https://img.shields.io/github/license/Ryuta1005/starlight-diff.svg" /></a>
  </p>
  <p>
    <a href="https://ryuta1005.github.io/starlight-diff/ja/user/getting-started/">ドキュメント</a> ·
    <a href="https://ryuta1005.github.io/starlight-diff/ja/user/examples/menu/">デモ</a> ·
    <a href="./README.md">English</a>
  </p>
</div>

ベースブランチから現在の作業ツリーへ変更された Markdown / MDX の本文を行単位で表示し、サイドバーにも追加・変更・削除ページを反映します。

## インストール

```sh
npm install starlight-diff
```

Starlight と Astro がインストールされている必要があります。

```sh
npm install @astrojs/starlight astro starlight-diff
```

## 最小設定

比較対象はローカルブランチ名として指定します。次の例では `main` を基準にします。

```js
// astro.config.mjs
import starlight from "@astrojs/starlight";
import { defineConfig } from "astro/config";
import starlightDiff from "starlight-diff";

export default defineConfig({
  integrations: [
    starlight({
      title: "My Docs",
      plugins: [starlightDiff({ baseBranch: "main" })],
    }),
  ],
});
```

比較対象ブランチはリモートブランチではなく、ローカルブランチとして存在している必要があります。リモートのブランチだけを使う場合は、事前にローカルブランチまたは取得済みブランチを作成してください。

```sh
git switch -c main origin/main
```

現在のブランチまたは作業ツリーの内容と、指定したブランチのコミット時点の内容を比較します。比較対象はビルド時に固定されます。

## 文書ディレクトリの指定

docs コレクションが既定の `<srcDir>/content/docs` 外から Markdown / MDX を読み込む場合は、ソースディレクトリを `docsDir` に指定します。相対パスは Astro プロジェクトのルート基準で解決し、絶対パスも指定できます。たとえば Astro プロジェクトが `docs/viewer/` にあり、`glob({ base: '..' })` で `docs/` の文書を読み込む場合は、`docsDir: ".."` とします。

```js
plugins: [starlightDiff({ baseBranch: "main", docsDir: ".." })],
```

`docsDir` を省略した場合は、従来どおり `<srcDir>/content/docs` を使用します。

### ローダーと対象パターンを共有する

`docsDir` だけを指定すると、その配下の Git が列挙する Markdown / MDX 全体（削除済みファイルも含む）が対象です。ローダーの除外条件は自動取得しません。文書以外の README などを削除 archive として公開しないため、除外条件がある場合は **`docsPattern` も指定してください**。

`docsPattern` は `docsDir` からの相対パスを対象とする glob 文字列または配列で、`!` による除外を指定できます。比較元のパスにも適用するため、削除後も対象を判定できます。省略時は従来の Markdown / MDX 全体を維持します。明示パターンは大小文字を区別し、dotfile は暗黙には含めません。除外パターンは配列順序にかかわらず優先します。

Astro プロジェクトを `docs/viewer/` に置く場合、次のように同じ定義を共有すると設定のずれを防げます。

```js
// docs/viewer/docs-pattern.mjs
export const docsPattern = ["**/*.md", "!viewer/**/*.md"];
```

```ts
// docs/viewer/src/content.config.ts
import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { docsSchema } from "@astrojs/starlight/schema";
import { docsPattern } from "../docs-pattern.mjs";

export const collections = {
  docs: defineCollection({
    loader: glob({ base: "..", pattern: docsPattern }),
    schema: docsSchema(),
  }),
};
```

```js
// docs/viewer/astro.config.mjs
import starlight from "@astrojs/starlight";
import { defineConfig } from "astro/config";
import starlightDiff from "starlight-diff";
import { docsPattern } from "./docs-pattern.mjs";

export default defineConfig({
  integrations: [
    starlight({
      title: "My Docs",
      plugins: [starlightDiff({ baseBranch: "main", docsDir: "..", docsPattern })],
    }),
  ],
});
```

この条件では、削除した `docs/viewer/README.md` はサイドバーにも archive にも出ず、正規の `docs/retired.md` の削除ページは維持されます。カスタムローダーの独自条件は推定しません。デプロイ時は古いビルド出力を置き換え、以前生成した archive を残さないようにしてください。

## CI・ビルド環境の前提

- Git リポジトリ内で Astro ビルドを実行する
- `git` コマンドを実行できる
- 比較対象ブランチを含むローカルブランチ参照を用意する
- リモートブランチだけではなく、ローカルブランチとして解決できる必要がある
- `shallow clone` を使う場合は、ビルド前に比較対象を取得または作成する

完全な Git 履歴は必須ではありませんが、比較対象ブランチと現在のドキュメントソースが必要です。

## 表示される差分

- 変更された Markdown / MDX の本文を行単位で表示
- 追加ページをサイドバーで示す
- 削除ページを専用ページとして表示
- 変更ページをサイドバーで示す

`baseBranch` を省略した場合は差分処理を無効にします。

## サイドバーの変更表示と絞り込み

サイドバーでは追加を `U`、修正を `M`、削除を `D` で示します。差分表示が ON の間は変更のない項目とグループを隠し、OFF にするとすべての項目を再表示します。変更マークは ON／OFF のどちらでも残ります。

## 本文内差分の切り替え

比較が有効な場合、原本対応ページと削除ページに本文差分の切り替えボタンを追加します。初期表示は `defaultVisible` で指定でき、省略時は表示（ON）です。同じオリジンと Astro `base` で保存された読者の選択は、この初期値より優先されます。

```js
plugins: [starlightDiff({ baseBranch: "main", defaultVisible: false })],
```

設定値は boolean である必要があります。比較が無効な場合は切り替えボタンも初期化スクリプトも登録しません。独自ヘッダーが `ThemeSelect` 拡張ポイントを使わない場合は、ボタンを手動配置できます。

```astro
---
import DiffToggle from "starlight-diff/components/DiffToggle.astro";
---

<header><DiffToggle /></header>
```

OFFでは変更後の本文を通常表示し、削除内容と差分装飾を隠します。切り替えは生成済み本文を使い、比較やページ移動を再実行しません。保存できないブラウザーでも現在ページで操作できますが、次回の選択保持は保証しません。
