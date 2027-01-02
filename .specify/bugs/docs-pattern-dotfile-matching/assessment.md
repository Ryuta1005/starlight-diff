# 標準ローダーが読み込まないドットディレクトリ内の原本が削除ページになる

- **Slug** `docs-pattern-dotfile-matching`
- **Created** 2026-12-29
- **Source** 標準 `docsLoader()` に準拠する方針での再評価
- **Verdict** valid
- **Severity** high
- **確認** `6ebd2c5`、Starlight 0.43.4、Astro 7.5.2 の隔離サイトで、ビルドと開発サーバーの両方を実行し、コレクション、サイドバー、削除ページのHTTP応答を確認

## 概要

標準の `docsLoader()` が読み込まないドットディレクトリ配下の Markdown を削除すると、`docsPattern` を省略した Starlight Diff は削除ページを生成し、基準ブランチの本文を表示する。

## 再現手順

1. 標準の `docsLoader()` を使う Starlight サイトを Git 管理し、基準ブランチへ `src/content/docs/guide.md`、`.draft.md`、`nested/.draft.md`、`.hidden/page.md`、`nested/.hidden/page.md` をコミットする。
2. Diff に `baseBranch` を指定し、`docsPattern` は省略する。ビルドと開発サーバーで `getCollection('docs')` の `filePath` を確認する。
3. 作業ツリーで `guide.md` 以外の4件を削除する。開発サーバーと再ビルド後のサイトで `guide.md` のページのサイドバーを確認し、各原本の `/diff/deleted/<id>/` を開く。ID はプロジェクト相対の原本パスの base64url。

## 実際の結果

| 原本のパス（`docsDir` 相対） | 削除前に標準ローダーが登録 | 削除後のサイドバー | 削除ページ（ビルド・開発） |
| ---------------------------- | ------------------------- | ------------------ | -------------------------- |
| `.draft.md`                  | する                      | `D` 項目あり      | HTTP 200、基準本文あり     |
| `nested/.draft.md`           | する                      | `D` 項目あり      | HTTP 200、基準本文あり     |
| `.hidden/page.md`            | しない                    | `D` 項目あり      | HTTP 200、基準本文あり     |
| `nested/.hidden/page.md`     | しない                    | `D` 項目あり      | HTTP 200、基準本文あり     |

## 期待値

標準ローダーが基準側で登録する `.draft.md` と `nested/.draft.md` は、削除後に基準本文を開ける。登録しないドットディレクトリ配下の原本は削除項目に出ず、削除ページのURLに直接アクセスしても HTTP 404 になる。 [004-FR-002](../../../docs/src/content/docs/ja/developer/specs/004_plugin-configuration.md#原本のディレクトリと対象パターン)

## 関連箇所と修正の観点

Starlight の `docsLoader()` は `**/[^_]*.{…}` を Astro の `glob()` に渡す。現行の `createDocsMatcher(undefined)` は拡張子だけで判定し、Git が列挙した基準側の原本もその結果で絞る。修正時は基準側の原本にも標準ローダーと同じパス選択を適用し、ドットファイルの取得とドットディレクトリの除外を同じサイトで確認する。 [対象パターンの実装](../../../packages/starlight-diff/src/git.ts#L113-L127) · [基準側の原本の選択](../../../packages/starlight-diff/src/git.ts#L144-L177) · [標準ローダーとの対応](../../../docs/src/content/docs/ja/developer/design/features/comparison/processing.md#対象原本の絞り込み)

## 前回判定の見直し

明示パターンの `*.md`、`!(private).md`、`.draft.md`、`**/*.md`、`.hidden/page.md`、`['!(private).md', '!*draft.md']` は、同じパターンを設定した Astro の `glob()` と現行の差分判定で一致した。以前の「通常のワイルドカードでドットファイルが漏れる」「ワイルドカードの除外でドットファイルが残る」という判定は撤回し、標準ローダーを使用したときの上記の不一致を対象とする。

## 現行実装の再現確認（2026-12-31）

- **分類**: 解消済み
- **根拠**: Chromium で `compatibility/default-docs-loader-pattern.spec.ts` の build 削除、dev 削除、編集の3ケースが通過。通常階層の `.draft.md` は archive/差分対象に残り、ドットディレクトリの原本は sidebar と直接 URL の双方から除外された。

## リファクタリング後の最終確認（2026-12-31）

- **分類**: 解消済み
- **仕様照合**: [004_plugin-configuration FR-002](../../../docs/src/content/docs/ja/developer/specs/004_plugin-configuration.md#fr-002原本のディレクトリと対象パターンの指定) は標準 `docsLoader()` と同じドットパス規則を要求する。
- **検証とアサーション**: `default-docs-loader-pattern.spec.ts` の build 削除、dev 削除、編集の3 E2E が成功。登録対象の root/nested `.draft.md` は HTTP 200 と基準本文、非登録の hidden-directory は sidebar 0 件・直接 URL 404 を検証しており、現行受け入れ結果を直接確認している。
