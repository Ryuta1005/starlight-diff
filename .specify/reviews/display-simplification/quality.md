# 表示簡素化の品質記録

T005 まで重大な残件なし。

## 変更前

2026-12-31、PR #29 の head は `94167ac`。作業ブランチ `refactor/git-source-positions` は文書のみ 2 コミット進んだ `7da9003`。作業ツリーは承認された計画関連の 4 文書のみ。Node 24.15.0、npm 11.12.1、Git 2.39.5、Astro 7.5.2、Starlight 0.43.4、Sätteri 0.10.5、Playwright 1.66.0 Chromium 1259。

- [計画](tasks.md)の全検査で check、publint、タスク検証器 13 件、UT 196 件、docs 42 ページ、example ビルド成功。V8 は文 98.95%、分岐 96.80%、関数・行 100%。
- E2E は 14 ファイル 78 件中 77 件成功。external-glob.spec.ts の開発中更新で page.reload が ERR_ABORTED。変更前に発生した事象として区別する。ケース一覧、タグと期待値は開始コミットの tests と Playwright --list を基準とする。
- A・B の製品・UT・E2E と依存を Git ツリーから再集計し、計画の数値と一致。
- external-glob の単独再実行（1 worker、2 回）は成功。開発サーバーの自動遷移と明示 reload が重なる可能性を調査対象に残す。

## T002–003　仕様と設計

7da9003 からの仕様・設計を独立確認。共通の旧内容変換で属性・外部参照の除去が曖昧だった P1 を修正し、削除ページからの参照を含め独立再確認で解消。日英ガイドと README 反映、docs 42 ページのビルドと内部リンク・アンカー確認成功。

## T004　比較と設定

f85115c から実装規約・アーキテクチャ・テストを独立確認。文字列パターンの正規化と削除原本のルート解決の観測不足（P1）を修正、独立再確認済み。check、UT 210 件、E2E 21 件（005-document、compatibility、build/configuration、toggle-config）成功。Git 取得・判定の文と分岐は 100%。

## T005　旧原本と削除ページ

12fabe9 からの規約・設計・テストを独立確認。未解決 YAML 参照で例外が伝播した P1 を再現し、取得不能時の処理と回帰 UT を独立再確認。ライブラリの例外名・メッセージに依存する。check、UT 214 件、E2E 36 件（line-diff、deleted-directory、toggle-header）成功。最小 Astro 7.4.14 と現行 7.5.2 で frontmatter API と YAML・TOML・BOM/CRLF 座標を確認。旧リストの開始値欠落も修正前に再現。検索・OFF 同等性は後続で確認。
