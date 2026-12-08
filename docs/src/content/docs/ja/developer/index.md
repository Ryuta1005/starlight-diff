---
title: 開発者ガイド
description: Git 差分の表示に関する仕様、設計、開発ルール。
---

## プロダクトの目的

Starlight のドキュメント上で Git の差分を可視化し、ページの変更内容を把握できるようにする。

## 仕様と設計

- [プラグイン設定の仕様](/ja/developer/specs/plugin-configuration/)
- [行単位の差分表示の仕様](/ja/developer/specs/line-diff-display/)
- [表示モードの切り替えの仕様](/ja/developer/specs/display-mode-switch/)
- [行単位の差分表示の設計](/ja/developer/design/line-diff-display/)
- [表示モードの切り替えの設計](/ja/developer/design/display-mode-switch/)

開発手順と規約は[開発ルール一覧](/ja/developer/rules/)を参照する。

## 初期の技術検証記録

以下はメッセージ表示を検証した当時の記録。現在の動作は上記の仕様を参照する。

- `packages/starlight-diff` に Starlight プラグインのパッケージがある。
- プラグインは必須の `message` 設定を受け取り、仮想モジュールを通じて画面コンポーネントへ渡す。
- `PageTitle` と `Hero` を拡張し、それぞれ標準コンポーネントの後に設定されたメッセージを表示する。
- example と docs の Starlight 設定でプラグインにメッセージを渡している。
- ブランチの指定、Git 差分の取得、および差分の表示は未実装である。

### 当時の検証範囲

メッセージ表示を通じて、Starlight プラグイン API による登録、画面コンポーネントの拡張、設定値の受け渡しを確認する。Git 差分機能の実装は含まない。

### 当時の未決事項

- 公開 API の安定性と互換性方針。
