# 品質記録

## 現在の判定

- 最終検証は未完了。全 E2E の 94 件中 93 件成功・1 件失敗が 2 回続いた。後述の移行前版でも同じ中断を再現したが、全件成功の完了条件は満たしていない。

- 対象: 全体アーキテクチャの Feature 境界設計と移行計画。設計ラインの独立レビューと指摘箇所の独立再確認を完了し、重大な残件はない。
- 指摘対応: virtual module の契約所有者と比較無効時の提供を明記した。
- 根拠: 型のみの Feature 間循環を dependency-cruiser のフォルダ単位検査で検出。文書差分の空白検査を実施。`.astro` 内の依存と TypeScript をまたぐ循環の自動検査は移行時に確認する。

## 準備作業

- `npm run check` 成功。2 ファイルの変更は import 順のみで、独立した実装レビューは P1 以上の指摘なし。タスク依存の検証成功。Feature 設定はローカルの除外対象 `.specify/feature.json` に保存。

## 移行前の基準

- Node.js v24.15.0、npm 11.12.1。ユニットテスト 206 件成功、失敗・スキップ 0 件。E2E テスト 93 件成功、失敗・スキップ 0 件。
- 型チェック、docs ビルド、パッケージ検査は成功。`npm run check` は失敗: 全体アーキテクチャ設計書の表の整形、および `comparison/prepare-diffs.ts` と `integration/astro/compare-documents.ts` の既存 import 順。
- 移行前のため、依存検査、移行後のテスト件数比較、各段階の実装・レビュー・コミットは未実施。

## 依存検査基盤

- dependency-cruiser 18.9.1 の TypeScript 検査は通常・型 import、再 export、静的文字列の動的 import、Feature とファイルの循環を対象とする。移行待ち Feature の公開入口制限は移行時に有効化する。
- 現行 comparison の `document-source-path.ts` と `prepare-diffs.ts` の循環に対して、移行まで両ファイルを起点とするファイル循環辺を除外する。これらを含む別の循環も見逃す可能性があり、comparison 移行時に例外を除去する。
- `.astro` の本文、virtual module の生成文字列、動的に組み立てるパスは dependency-cruiser の検査対象外。Astro 7 の既存 `@astrojs/compiler-rs` は frontmatter を解析できるが、`convertToTSX` は未実装であり、TypeScript と `.astro` をまたぐ循環の自動検出は確認できていない。生成 module と登録パスも独立レビューで確認する。

- 検証: `npm run check`、依存 fixture 20 件、既存ユニット 206 件、smoke E2E 3 件、パッケージ検査は成功。失敗・スキップなし。実装・テストの独立レビューと指摘箇所の再確認を完了し、P1 残件なし。

## markup 移行

- 公開 API と内部配置を整え、全呼び出し元を更新。`npm run check`、依存 fixture 20 件、既存ユニット 206 件、本文差分 E2E 5 件、パッケージ検査は成功。失敗・スキップなし。実装・テストの独立レビューに P1 以上の指摘なし。

## comparison 移行

- API が Git adapter を組み立て、内部実装への外部参照と既存のファイル間循環を解消。`npm run check`、依存 fixture 20 件、ユニット 208 件、文書比較 E2E 8 件、example ビルド、パッケージ検査は成功。失敗・スキップなし。移行前の 206 件から 2 件増加し、空の比較元で reader を呼ばない検証を Feature 内へ移した。実装・テストの独立レビューと修正箇所の再確認を完了し、P1 残件なし。

## deleted-pages 移行

- API から route entrypoint と公開型・操作を提供。`npm run check`、依存 fixture 20 件、ユニット 208 件、削除ページ E2E 25 件、example ビルド、パッケージ検査は成功。失敗・スキップなし。実装・テストの独立レビューに P1 以上の指摘なし。

## sidebar 移行

- API から middleware と CSS の登録パスを提供。`npm run check`、依存 fixture 20 件、ユニット 208 件、関連 E2E 34 件、example ビルド、パッケージ検査は成功。失敗・スキップなし。実装・テストの独立レビューに P1 以上の指摘なし。

## body-diff 移行

- domain・application・presentation と Feature 所有のルート契約へ整理。`npm run check`、依存 fixture 20 件、ユニット 208 件、本文差分 E2E 5 件、example ビルド、パッケージ検査は成功。失敗・スキップなし。旧登録パスを検査するテストを移行先の正確なパスへ更新し、実装・テストの独立レビューと修正箇所の再確認で P1 残件なし。

## display-mode 移行

- Feature API・内部配置・ルート契約と npm の既存公開パスを整備。`npm run check`、依存 fixture 20 件、ユニット 208 件、表示・設定 E2E 40 件および追加の比較無効時の手動配置 E2E 1 件、example ビルド、パッケージ検査は成功。失敗・スキップなし。生成ブラウザー JS に Git client や登録用コンポーネントパスが含まれないことを検索で確認。実装・テストの独立レビューと修正箇所の再確認で P1 残件なし。

## 最終検証の阻害要因

- `npm run check`（型・依存検査を含む）、依存 fixture 20 件、ユニット 208 件、example ビルド、docs ビルド、パッケージ検査は成功。最終の独立アーキテクチャ・テストレビューは P1 以上の指摘なし。ユニットの行カバレッジ 99.66%、分岐 98.81%。未実行の 2 行は virtual module の生成で、Astro ビルドと E2E で実行される。
- 全 E2E は 2 回とも 94 件中 93 件成功、1 件失敗、スキップ 0 件。`tests/compatibility/external-glob.spec.ts` のライブ変更後 `page.reload()` が `net::ERR_ABORTED` で中断された。移行前 commit `79afa12` の独立 worktree で同テストを 5 回実行し、同じ箇所で 1 件失敗・4 件成功。変更後の単独 3 回は 1 件失敗・2 件成功。ファイル変更によるライブリロードとの競合が疑われるが、原因は確定していない。
- テストの期待値、失敗ケース、実行対象を変更していない。全 E2E 成功と完了後の PR 更新は未実施。
