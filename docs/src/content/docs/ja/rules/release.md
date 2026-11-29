---
title: リリースルール
---

## バージョン更新

- リリース対象の変更を `main` に取り込む。
- ローカルの `main` に切り替え、`origin/main` の変更を取り込む。作業ツリーに変更がないことを確認する。

```sh
git switch main
git pull --ff-only origin main
git status --short --branch
```

- リポジトリのルートで次を実行する。`<対象バージョン>` は公開するパッケージのバージョンに置き換える。以降のコマンドでも同様とする。

```sh
npm version <対象バージョン> --workspace packages/starlight-diff
```

- `packages/starlight-diff/package.json` と `package-lock.json` に対象バージョンが反映されていることを確認する。
- バージョン更新コミットと `v<対象バージョン>` タグが作成されていれば、そのまま使う。workspace指定でコミットとタグが作成されなかった場合は、次を実行する。

```sh
git add packages/starlight-diff/package.json package-lock.json
git commit -m "chore(release): prepare starlight-diff <対象バージョン>"
git tag -a "v<対象バージョン>" -m "starlight-diff <対象バージョン>"
```

- タグが指すバージョン更新コミットをリリース対象とする。

## リリース前の確認

- 前回公開したタグとリリース対象のタグを比較し、公開する変更内容を確認する。`<前バージョンのタグ>` は `v0.0.1` のようなタグ名に置き換える。初回リリースではこの比較を省略する。

```sh
git diff "<前バージョンのタグ>..v<対象バージョン>"
```

- 対象バージョンがnpmに存在しないことを確認する。バージョンが取得できた場合は公開を中止する。エラーが出た場合は、対象バージョンが未公開であることを確認してから進む。

```sh
npm view "starlight-diff@<対象バージョン>" version
```

- 確認が済んだら、コミットとタグをpushする。

```sh
git push origin main
git push origin "refs/tags/v<対象バージョン>"
```

## GitHub Release

- pushした `v<対象バージョン>` タグを選び、GitHub Releaseを公開する。
- リリースノートに主な変更点と関連PRを記載する。

## npm公開

- GitHub Releaseの公開後、npmの公開アカウントを確認する。未ログインの場合は `npm login` を実行し、`npm whoami` で公開に使うアカウントを確認する。
- Gitタグが指すコミットをチェックアウトし、作業ツリーがクリーンな状態で、リポジトリのルートから公開する。

```sh
npm publish --workspace packages/starlight-diff --access public
```

- 公開後、対象バージョンを取得できることを確認する。`npm publish` が失敗した場合も、再実行の前に同じコマンドで公開済みか確認する。

```sh
npm view "starlight-diff@<対象バージョン>" version
```
