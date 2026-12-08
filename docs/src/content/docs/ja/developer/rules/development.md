---
title: 開発ルール
---

## 開発の進め方

原則として、GitHub Spec Kit を使って開発する。開発に関するルールは `rules` にまとめ、随時追加する。

設計・実装・レビューでは [コーディング規約](/ja/developer/rules/coding/) に従う。
作業前に共通規約と、該当する [実装規約](/ja/developer/rules/implementation-coding/) または [テスト規約](/ja/developer/rules/test-coding/) を必ず読む。
レビューでは [共通運用](/ja/developer/rules/review/) に加え、[実装レビュー手順](/ja/developer/rules/implementation-review/) または [テストレビュー手順](/ja/developer/rules/test-review/) を必ず読む。設計の基準は実装規約のアーキテクチャ節とする。
自動検査に加え、実装後の規約レビューと、設計時・実装後のアーキテクチャレビューで変更の妥当性を確認する。

## タスクの実行・委譲・進捗管理

タスク実行の順序は、`tasks.md` の明示的な依存関係を正とする。見出し・文書上の並び・タスクIDの大小は実行順の根拠にしない。不一致だけでは停止せず、依存タスクが未完了、根拠不足、または依存関係が不明な場合はそのタスクを開始しない。

親は小さな作業を直接進め、独立して進められる作業は対象ID・範囲・完了条件を伝えて委譲する。独立レビューとその指摘修正の担当は[共通運用](/ja/developer/rules/review/#役割とコンテキストの分離)に従う。返却された差分と検証結果を照合し、依存する作業へ進む前に対応するタスクを更新する。

修正依頼には、その振る舞いを証明するテスト、検証、該当するレビューを含む。利用者やレビュー担当から範囲内の漏れを指摘されたら、親は根拠を確認して同じ依頼で解消する。計画に抜けがあれば該当タスクを補う。指摘が当てはまらない場合は、確認した箇所と理由を返す。

タスクのID・参照先・依存グラフのように機械判定できる整合性は、共通検証器を使う。タスク行末に `<!-- depends: T001,T002 -->` の形式で依存IDを記録し、依存なしは `<!-- depends: none -->` とする。Skillから同じ検証器 `.specify/scripts/validate-task-plan.mjs` を呼び出す。検証は重複ID、未解決のタスク参照、依存の未解決ID、循環、依存情報の欠落を報告する。文書順やID順は検査対象にせず、依存グラフの整合を検査する。既存の未移行タスクを扱う場合、参照整合だけを検査する互換モードを使い、依存検証を通過したと報告しない。

## Spec Kit のレビュー運用

- まず [独立レビューの適用範囲](/ja/developer/rules/review/#目的と適用範囲) を確認する。文書のみで対象外の作業には文書検証を行い、以下の独立レビュー工程は適用しない。
- `speckit-checklist` と各機能の `checklists/` は要件品質の確認に使う。実装後のレビュー項目は混ぜない。
- `speckit-tasks` は必要なレビューと検証を関連作業の完了条件に含める。指摘・再確認ごとのタスクや、規約を複製したチェックリストは作らない。
- 設計、実装、テストの該当ラインを [speckit-review](https://github.com/Ryuta1005/starlight-diff/blob/main/.agents/skills/speckit-review/SKILL.md) で進める。既存計画を再開するときも、回数・停止・記録には[現行の共通運用](/ja/developer/rules/review/#回数と停止条件)を適用し、過去の判定は履歴として保つ。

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
