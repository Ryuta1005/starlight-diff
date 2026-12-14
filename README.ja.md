# Starlight Diff

Starlight Diff は、Git のローカルブランチを基準に Markdown・MDX の差分を本文中に行単位で表示し、追加・変更・削除されたページをサイドバーに示す Starlight プラグインです。

[English](./README.md)

## 使い方

Git で管理している Starlight プロジェクトで、プラグインをインストールします。

```sh
npm install starlight-diff
```

`astro.config.mjs` にプラグインを追加します。`main` は比較の基準にするローカルブランチ名に置き換えてください。

```js
import starlight from '@astrojs/starlight';
import { defineConfig } from 'astro/config';
import starlightDiff from 'starlight-diff';

export default defineConfig({
  integrations: [
    starlight({
      title: 'My Docs',
      plugins: [starlightDiff({ baseBranch: 'main' })],
    }),
  ],
});
```

`src/content/docs/` のページを1行編集し、`npm run dev` で起動して編集したページを開くと、コミット前の差分を確認できます。

## ドキュメント

- [設定](./docs/src/content/docs/ja/user/configuration.md)
- [開発ガイド](./docs/src/content/docs/ja/developer/rules/development.md)

## ライセンス

[MIT](./LICENSE)
