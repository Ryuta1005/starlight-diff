---
title: 初回のプラグイン検証の設計
description: Starlight プラグインの登録、設定値の受け渡し、コンポーネントの上書き。
---

[初回のプラグイン検証の仕様](/ja/specs/)に対応する設計。プラグイン本体は `packages/starlight-diff` に置き、`docs` と `example` の Astro 設定から同じパッケージを読み込む。

## プラグインの登録

`packages/starlight-diff/src/index.ts` の `starlightDiff({ message })` は、必須の文字列 `message` を受け取り、Starlight プラグインを返す。
Starlight の `config:setup` フックで、設定値を渡す Astro インテグレーションを登録し、表示コンポーネントの設定を更新する。

## 設定値の受け渡し

Astro インテグレーションは `astro:config:setup` フックで Vite プラグインを登録する。Vite プラグインは `virtual:starlight-diff/config` を仮想モジュールの内部 ID に解決し、`JSON.stringify(message)` で直列化した文字列をデフォルトエクスポートするモジュールを生成する。
表示コンポーネントはこのモジュールから設定値を読み込む。モジュールの型は `src/virtual.d.ts` で宣言する。

## 表示コンポーネント

Starlight のコンポーネント設定にある `PageTitle` と `Hero` を、プラグインの `src/components/` 配下にある同名の Astro コンポーネントで上書きする。ほかのコンポーネント設定は引き継ぐ。
`PageTitle.astro` と `Hero.astro` は、それぞれ Starlight 標準の同名コンポーネントを描画し、その直後の段落に設定値を表示する。サイト側が設定済みの `PageTitle` と `Hero` も、この上書きの対象になる。

## テスト

- Vitest で、`PageTitle` の上書きと他のコンポーネント設定の保持、仮想モジュールの解決と生成、初期化ログを確認する。
- Playwright で、`example` のトップページ、ガイドページ、リファレンスページに標準の見出しと設定したメッセージが表示されることを確認する。
