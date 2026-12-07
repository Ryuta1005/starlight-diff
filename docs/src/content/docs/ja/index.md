---
title: Starlight Diff
description: Git 差分の表示に関する仕様、設計、現在の実装状況。
---

## プロダクトの目的

Starlight のドキュメント上で Git の差分を可視化し、ページの変更内容を把握できるようにする。

## 仕様と設計

- [プラグイン設定の仕様](/ja/specs/plugin-configuration/)
- [行単位の差分表示の仕様](/ja/specs/line-diff-display/)
- [表示モードの切り替えの仕様](/ja/specs/display-mode-switch/)
- [行単位の差分表示の設計](/ja/design/line-diff-display/)
- [表示モードの切り替えの設計](/ja/design/display-mode-switch/)

## 現在の実装状況

- `packages/starlight-diff` に Starlight プラグインのパッケージがある。
- プラグインは必須の `message` 設定を受け取り、仮想モジュールを通じて画面コンポーネントへ渡す。
- `PageTitle` と `Hero` を拡張し、それぞれ標準コンポーネントの後に設定されたメッセージを表示する。
- example と docs の Starlight 設定でプラグインにメッセージを渡している。
- ブランチの指定、Git 差分の取得、および差分の表示は未実装である。

## 今回の技術検証範囲

メッセージ表示を通じて、Starlight プラグイン API による登録、画面コンポーネントの拡張、設定値の受け渡しを確認する。Git 差分機能の実装は含まない。

## 未決事項

- 公開 API の安定性と互換性方針。

開発手順は[開発ガイド](/ja/rules/development/#開発ガイド)を参照する。
