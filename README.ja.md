<div align="center">
  <h1>Starlight Diff</h1>
  <p>ドキュメントや仕様書の Git 差分を、Starlight 上で確認できるプラグインです。</p>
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

- Git のローカルブランチを基準に、Markdown・MDX の変更を段落内の語やブロック単位で確認できます。
- サイドバーを追加（`U`）・修正（`M`）・削除（`D`）されたページに絞り込めます。
- 削除されたページを開いて、削除前の内容を読めます。
- ヘッダーの「差分表示」をオフにすると、変更記号が消え、現在の本文と通常のサイドバー全体を閲覧できます。

## AI駆動開発での活用

仕様駆動開発（SDD）や AI-DLC など、仕様書や設計書を活用する AI駆動開発にも利用できます。

- AI が生成・更新した仕様書や設計書のレビュー
- 機能追加や改修に伴う仕様変更の確認
- チーム内での仕様変更内容の共有・合意形成

## 使い方

Git で管理している Starlight プロジェクトで、プラグインをインストールします。

```sh
npm install starlight-diff
```

`astro.config.mjs` にプラグインを追加します。`main` は比較の基準にするローカルブランチ名に置き換えてください。

```js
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

`src/content/docs/` のページを1行編集し、`npm run dev` で起動して編集したページを開くと、コミット前の差分を確認できます。

## ドキュメント

- [ユーザーガイド](./docs/src/content/docs/ja/user/index.mdx)
- [設定](./docs/src/content/docs/ja/user/configuration.md)
- [開発ガイド](./docs/src/content/docs/ja/developer/rules/development.md)

## ライセンス

[MIT](./LICENSE)
