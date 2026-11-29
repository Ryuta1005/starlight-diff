---
title: 開発ルール
---

## 開発の進め方

原則として、GitHub Spec Kit を使って開発する。開発に関するルールは `rules` にまとめ、随時追加する。

設計・実装・レビューでは [コーディング規約](./coding.md) に従う。
作業前に共通規約と、該当する [実装規約](./implementation-coding.md) または [テスト規約](./test-coding.md) を必ず読む。
レビューでは [共通運用](./review.md) に加え、[実装レビュー手順](./implementation-review.md) または [テストレビュー手順](./test-review.md) を必ず読む。設計の基準は実装規約のアーキテクチャ節とする。
自動検査に加え、実装後の規約レビューと、設計時・実装後のアーキテクチャレビューで変更の妥当性を確認する。

### Spec Kit のレビュー運用

- `speckit-checklist` と各機能の `checklists/` は要件品質の確認に使う。実装後のレビュー項目は混ぜない。
- `speckit-tasks` では、各機能の `reviews/quality.md` にレビュー用チェックリストを未チェックで作成する。既存の記録や承認状態は保持し、新しい変更を過去の根拠だけで承認しない。
- タスクには適用範囲の確認、実装前の設計レビュー、実装後の規約・アーキテクチャレビュー、カバレッジ確認、指摘修正・再確認、最終ゲートを含め、依存関係を明示する。
- `speckit-implement` では、設計レビューの指摘を処理してから実装する。実装後レビューの未チェック項目は実装開始を妨げず、実装完了を妨げるものとして扱う。
- チェックは実施の記憶ではなく、対象と確認根拠、指摘への対応、判断の記録に基づいて付ける。生成時にレビュー結果を事前入力しない。
- 実装完了や MVP の提供前に、レビュー用チェックリストの状態と根拠を確認する。欠落、未実施、未処理の指摘、未承認の例外があれば完了扱いにしない。
- 設計や実装を修正したら影響する項目を未チェックへ戻し、最新の差分で再確認する。対象外や例外、先送りの扱いは [コーディング規約](./coding.md#指摘と例外の扱い) に従う。
- 独立したレビュー・指摘修正・再レビューは `speckit-review` skill で実行する。設計、MVP、最終統合、不具合修正にも適用する。親による自己レビューで代替しない。
- 初回を含め最大 3 回、P0／P1 の解消まで反復する。P2 は人間判断に回し、判断待ちのまま最終完了にしない。役割、優先度、停止・再開、記録の詳細は [独立レビューの運用](./review.md) を正本とする。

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

### フォーマット・lint・型チェック

`npm run format` で整形する。`npm run check` でフォーマット、lint、import 順とプラグインの TypeScript 型を一括で検査する。個別に検査する場合は `npm run format:check`、`npm run lint` または `npm run check:types` を使う。

型チェックにはプラグインの TypeScript ソース、ユニットテスト、E2E テストとテスト設定を含める。事前に `example/` で `astro sync` を実行し、コンテンツの生成型を利用する。Astro コンポーネントのテンプレートと `docs/`・`example/` の型チェックは対象外とする。

### 自動テストの実行

```sh
npx playwright install chromium
npm run test
ASTRO_PREVIEW_BACKGROUND=0 npm run test:e2e
```

`ASTRO_PREVIEW_BACKGROUND=0` を指定すると、Playwright が起動する Astro プレビューをフォアグラウンドで実行できる。

`npm run test` はユニットテストの実行とカバレッジ計測を行う。端末に集計が表示され、`packages/starlight-diff/coverage/index.html` で未実行の行や分岐を確認できる。
対象はプラグインの実装用 TypeScript ファイルで、ユニットテストで読み込まれなかったファイルも含む。Astro コンポーネントのテンプレートやブラウザーでの振る舞いは E2E テストで確認する。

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
