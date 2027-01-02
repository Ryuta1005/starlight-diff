# 明示サイドバー項目の `slug` が参照する原本を削除するとビルドが失敗する

- **Slug** `deleted-sidebar-slug-build`
- **Created** 2026-12-29
- **Source** 設計ラインの独立レビュー
- **Verdict** invalid（仕様対象外）
- **Severity** high
- **確認** `6ebd2c5` の日本語の隔離サイト（Astro 7.5.2、Starlight 0.43.4）で、削除前のビルド成功と削除後の終了コード `1` を確認

## 概要

Starlight の明示サイドバー項目に残った `slug` が削除済みの原本を参照すると、ルートデータの組み立てで例外が発生し、サイト全体のビルドが失敗する。

## 再現手順

1. Git 管理下の Starlight サイトで日本語ロケール `ja` を設定し、プラグインの `baseBranch` に基準ブランチを指定する。
2. `src/content/docs/ja/guides/old.md` と別の日本語ページを用意し、Starlight のサイドバーに `{ slug: 'guides/old' }` を追加する。原本と設定を基準ブランチにコミットする。
3. 基準と同じ状態で `astro build` を実行し、成功を確認する。
4. サイドバー設定を維持したまま、作業ツリーの `src/content/docs/ja/guides/old.md` を削除して再び `astro build` を実行する。

## 実際の結果

Starlight が次のエラーを出し、プラグインの middleware に到達する前にビルドが終了コード `1` で失敗する。

```text
The slug `"guides/old"` specified in the Starlight sidebar config does not exist.
```

## 期待値

ビルドが成功し、サイドバーの元の位置に `D` が付いた削除項目が表示される。その項目から、基準ブランチの本文と目次を表示する削除ページを開ける。 [002-FR-001](../../../docs/src/content/docs/ja/developer/specs/002_sidebar.md#fr-001追加修正削除ページの識別と移動)

## 関連箇所

Starlight は `node_modules/@astrojs/starlight/dist/utils/navigation.js` の 34–37 行と 78–85 行で設定の `slug` をルートに解決し、ルートが見つからなければ例外を送出する。`utils/routing/middleware.js` の 9–11 行で実行される middleware は、組み立て済みのルートデータを受け取る。 [プラグインの middleware](../../../packages/starlight-diff/src/presentation/starlight/sidebar.ts#L33) · [サイドバー設計](../../../docs/src/content/docs/ja/developer/design/features/sidebar/processing.md#現在のページ)

## 判定更新

この事象は再現するが、sidebar の `slug` はビルド時点で `docs` コレクションに存在する文書を参照することを仕様上の前提とする。削除済み文書を指す `slug` の救済は対象外であり、文書の削除時に sidebar 設定を更新する。Starlight の検証前に設定を書き換える実装は追加しない。

明示 `link` の URL を削除原本と照合する際のスラッグ正規化については、別の記録に再現手順がある。 [削除原本の元のリンクを置き換えられない](../deleted-page-original-slug/assessment.md)

## 現行実装の再現確認（2026-12-31）

- **分類**: 現行仕様では対象外
- **根拠**: [002_sidebar 仕様](../../../docs/src/content/docs/ja/developer/specs/002_sidebar.md) は sidebar の `slug` がビルド時点で存在する docs 文書を指すことを前提とし、削除時は管理者が項目を更新するよう定めている。Starlight の設定契約外の救済は対象外として扱う。

## リファクタリング後の最終確認（2026-12-31）

- **分類**: 現行仕様では対象外
- **仕様照合**: [002_sidebar の前提](../../../docs/src/content/docs/ja/developer/specs/002_sidebar.md#前提・制約) は削除時に明示 `slug` の削除・更新をサイト管理者に求める。Starlight が collection を検証する前に削除済み slug を救済する期待は現行仕様にないため、再現 E2E は実行しない。
