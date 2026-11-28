# starlight-diff

Git ブランチ間の差分を Starlight サイトで表示する Astro インテグレーションです。ベースブランチから現在の作業ツリーへ変更された Markdown / MDX の本文を行単位で表示し、サイドバーにも追加・変更・削除ページを反映します。

[English README](./README.md)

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
