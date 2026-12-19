<div align="center">
  <h1>Starlight Diff</h1>
  <p>ドキュメント上で Git の差分を確認できる Starlight プラグインです。</p>
  <p>
    <a href="./assets/starlight-diff-preview.png" title="Starlight Diff のスクリーンショット">
      <img alt="Starlight Diff で本文の追加・削除とサイドバーのページ変更マークを表示した例" src="./assets/starlight-diff-preview.png" width="760" />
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

## 特徴

- Git のローカルブランチを基準に Markdown・MDX の差分を本文中に行単位で表示。
- 追加・変更・削除されたページをサイドバーに表示。
- Starlight のヘッダーから差分表示を切り替え。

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
