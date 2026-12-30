# 削除ページの生成が必須の拡張 frontmatter で失敗する

- **Slug** `deleted-page-required-frontmatter`
- **Created** 2026-12-29
- **Source** マスタ仕様・設計・実装の照合
- **Verdict** invalid（仕様対象外）
- **Severity** high
- **確認** `6ebd2c5` の隔離サイトで、削除前のビルド成功と削除後の失敗を確認

## 概要

`docs` コレクションのスキーマに必須項目を追加したサイトで、文書を1件削除すると、その削除ページの生成時にサイト全体のビルドが失敗する。

## 再現手順

1. Git 管理下の Starlight サイトでプラグインを有効にし、`baseBranch` にローカルの基準ブランチを指定する。
2. `docsSchema({ extend: z.object({ product: z.string() }) })` を設定し、全原本に `product: example` を付けて基準ブランチにコミットする。
3. 基準と同じ状態でビルドした後、作業ツリーから原本を1件削除して再びビルドする。

## 実際の結果

削除ページの描画中に `Invalid frontmatter props passed to the <StarlightPage/> component.` と `product: Required` が出て、ビルドが失敗する。

## 期待値

有効な frontmatter を持つ原本を削除してもビルドが成功し、削除項目から基準ブランチの本文と目次を開ける。 [002-FR-001](../../../docs/src/content/docs/ja/developer/specs/002_sidebar.md#fr-001追加修正削除ページの識別と移動)

## 関連箇所と修正の観点

削除ページは `StarlightPage` に `title` と `pagefind` だけを渡す。拡張スキーマの必須項目を満たすことは保証対象外とする。 [削除ページ実装](../../../packages/starlight-diff/src/presentation/starlight/components/DeletedPage.astro#L25-L33) · [削除ページの設計](../../../docs/src/content/docs/ja/developer/design/sidebar-diff-display.md#削除ページの生成)

## 判定更新

この事象は再現するが、削除ページ生成では基準側の追加 frontmatter を保持・転送せず、拡張 schema の必須項目を満たすことも保証しない。対象外の制約として仕様と設計に明記し、必須拡張項目がある場合に生成ページの検証でビルドが失敗することを許容する。
