---
title: 設定
description: 比較するブランチ、対象ファイル、差分の初期表示を指定する。
---

`astro.config.mjs` で `starlightDiff({ ... })` に次の項目を指定できます。

| 項目             | 省略時                       | 用途                                                                                                          |
| ---------------- | ---------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `baseBranch`     | 比較しない                   | 作業中の文書と比較するローカルブランチ名。CI でビルドするときも、その環境に同名のローカルブランチが必要です。 |
| `source`         | Starlight 標準の原本選択条件 | 原本のディレクトリと glob パターン。                                                                          |
| `defaultVisible` | `true`                       | `false` にすると最初は差分を隠します。読者が表示を切り替えると、次回からその選択を優先します。                |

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
