---
title: 開発ルール
---

## 開発の進め方

原則として、GitHub Spec Kit を使って開発する。開発に関するルールは `rules` にまとめ、随時追加する。

## テスト

- E2E テストには Playwright を使う。
- ユニットテストには Vitest を使う。テスト対象と同じベース名に `.test.ts` を付ける（例 `index.ts` → `index.test.ts`）。

## ローカルでの動作確認

実際にローカルで起動し、Playwright MCP などを使って動作を確認する。原則として、確認には `docs/` 配下のドキュメントを使う。

## 開発ガイド

以下のコマンドはリポジトリルートで実行する。Node.js 24、npm、Git を用意する。

### 依存関係のインストール

```sh
npm ci
```

### フォーマットと lint

`npm run format` で整形する。`npm run check` でフォーマット、lint、import 順を一括で検査する。個別に検査する場合は `npm run format:check` または `npm run lint` を使う。

### 自動テストの実行

```sh
npx playwright install chromium
npm test
ASTRO_PREVIEW_BACKGROUND=0 npm run test:e2e
```

`ASTRO_PREVIEW_BACKGROUND=0` を指定すると、Playwright が起動する Astro プレビューをフォアグラウンドで実行できる。

### 開発サーバーで本文と差分を確認する

```sh
npm run doc
```

起動時に表示された URL を開く。原本を編集して再読み込みすると、設定した比較基準との差分を本文中で確認できる。

### ドキュメントのビルドとプレビュー

```sh
npm run build --workspace docs
ASTRO_PREVIEW_BACKGROUND=0 npm exec --workspace docs -- astro preview --host 127.0.0.1 --port 4321
```

ブラウザで `http://127.0.0.1:4321/ja/` を開く。プレビューを終了するには、コマンドを実行した端末で `Ctrl+C` を押す。
