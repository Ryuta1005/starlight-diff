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
