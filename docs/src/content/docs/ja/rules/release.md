---
title: リリースルール
---

## バージョン更新

- `packages/starlight-diff/package.json` と `package-lock.json` に対象バージョンを反映し、リリース対象の変更を `main` に取り込むこと。
- バージョン更新をコミットし、対象コミットを `origin/main` にpushすること。

## リリース前の確認

- リリース対象の変更に関係する検証結果を確認すること。
- 未通過の検証がある場合は、その内容とリリース可否の判断をPRに記録すること。
- リリース前に、リポジトリルートで次を実行し、すべて成功することを確認する。

```sh
npm whoami
npm run check
npm test
npm pack --workspace packages/starlight-diff --dry-run
git status --short --branch
```

- 対象バージョンの変更は、リリース対象コミットと直前のバージョンタグの比較で確認すること。

```sh
git diff <前バージョンのタグ>..HEAD
```

- タグ、GitHub Release、npm公開では、同じリリース対象コミットを使用すること。
- npm上に対象バージョンが既に存在しないことを確認すること。対象バージョンが取得できても、公開済みであるため新規公開を継続しない。

```sh
npm view starlight-diff@<対象バージョン> version
```

`<対象バージョン>` はパッケージのバージョンに置き換える。

## Gitタグ

リリース対象のコミットに、パッケージのバージョンと一致する `vX.Y.Z` 形式の注釈付きタグを作成し、`origin` にpushすること。

リリース対象のコミットをチェックアウトし、作業ツリーがクリーンな状態で、リポジトリのルートから以下を実行する。

```sh
release_version=$(git show HEAD:packages/starlight-diff/package.json |
  node -p 'JSON.parse(require("node:fs").readFileSync(0, "utf8")).version') &&
  git tag -a "v${release_version}" -m "starlight-diff ${release_version}" &&
  git push origin "refs/tags/v${release_version}"
```

作業終了後は元のブランチへ戻すこと。

## GitHub Release

- 作成したGitタグを選び、GitHub Releaseを公開すること。
- リリースノートに主な変更点と関連PRを記載すること。
- GitHub Releaseは、タグ作成後かつnpm公開前に公開すること。

## npm公開

- npmの公開操作は、GitタグとGitHub Releaseを作成した後に行うこと。
- 未ログインの場合は `npm login` を実行すること。事前に `npm whoami` で公開アカウントを確認できる。
- 梱包内容も確認したい場合は `npm pack --workspace packages/starlight-diff --dry-run` を使える。
- リリース対象のコミットをチェックアウトし、作業ツリーがクリーンな状態で、リポジトリのルートから公開すること。

```sh
npm publish --workspace packages/starlight-diff --access public
```

公開失敗時は、エラーの原因を確認してから再実行すること。タグやGitHub Releaseと異なるコミットを公開してはならない。

公開後、次のコマンドで対象バージョンを取得できることを確認すること。

```sh
npm view starlight-diff@<対象バージョン> version
```

`<対象バージョン>` はパッケージのバージョンに置き換える。
