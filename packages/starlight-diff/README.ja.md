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

## 原本の設定を共有する

Starlight 標準の `docsLoader()` を使う場合は、`starlightDiff({ baseBranch: 'main' })` のまま利用できます。比較対象は標準の選択条件に合う `<srcDir>/content/docs` 配下の Markdown・MDX です。

原本の場所やパターンを変える場合は、同じオブジェクトを Astro の `glob()` と Diff に渡します。次の例では、Astro プロジェクトを `docs/viewer/` に置き、`docs/` 配下から `viewer/` と直下の README を除きます。

```js
// docs/viewer/docs-source.mjs
export const source = {
  base: '../',
  pattern: ['**/*.{md,mdx}', '!viewer/**', '!README.md'],
};
```

```ts
// docs/viewer/src/content.config.ts
import { docsSchema } from '@astrojs/starlight/schema';
import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { source } from '../docs-source.mjs';

export const collections = {
  docs: defineCollection({ loader: glob(source), schema: docsSchema() }),
};
```

```js
// docs/viewer/astro.config.mjs
import starlight from '@astrojs/starlight';
import { defineConfig } from 'astro/config';
import starlightDiff from 'starlight-diff';
import { source } from './docs-source.mjs';

export default defineConfig({
  integrations: [
    starlight({
      title: 'My Docs',
      plugins: [starlightDiff({ baseBranch: 'main', source })],
    }),
  ],
});
```

明示した `source` には、文字列または配列の `pattern` が必要です。`base` は Astro プロジェクトのルートからの相対パスか絶対ファイル URL で、省略時はルート自体になります。[Astro の glob()](https://docs.astro.build/en/reference/content-loader-reference/#glob-loader) の初回読み込みと同じ規則で、同じ Git リポジトリ内の基準側と作業ツリー側の Markdown・MDX を選びます。除外した原本の削除ページは生成されません。独自ローダーで公開していなかった原本でも、選択に含まれていれば削除ページになる場合があります。比較と公開の両方に含めてよい範囲を指定してください。

共有設定を変えたときは開発サーバーを再起動してください。通常の原本の編集・追加・削除は起動中に反映されます。

## docsDir と docsPattern からの移行

旧キーが残っていると設定エラーになります。従来の指定に合わせて移行してください。

| 以前の指定         | 移行方法                                                                                                                      |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------- |
| 両方を省略         | 標準ローダーの場合は `source` を省略したままにします。`_draft.md` や隠しディレクトリ内の原本などは標準条件で除外されます。    |
| 両方を指定         | `docsDir` を `source.base`、`docsPattern` を `source.pattern` に移します。                                                    |
| `docsDir` のみ     | `source.base` に移し、読み込む原本に合うパターンを指定します。                                                                |
| `docsPattern` のみ | `source.pattern` に移し、以前の `<srcDir>/content/docs` を `base` に明示します。既定の配置なら `'./src/content/docs/'` です。 |

以前のファイルシステムの絶対パスは `pathToFileURL()` で変換します。比較する両側で Astro の規則を使うため、公開前にディレクトリの除外、隠しファイルと大文字・小文字の扱いを確認してください。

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
