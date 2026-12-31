# 品質記録

## 現在の判定

- 最終検証は未完了。全 E2E は 94 件中 93 件成功・1 件失敗・0 件スキップが 2 回続いた。失敗は移行前版でも再現したため、今回の移行による回帰とは確認されていない。一方、比較回数が少なく、失敗率への影響も判断できないため、全件成功の完了条件は満たしていない。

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
- 全 E2E は 2 回とも 94 件中 93 件成功、1 件失敗、スキップ 0 件。`tests/compatibility/external-glob.spec.ts` のライブ変更後 `page.reload()` が `net::ERR_ABORTED` で中断された。移行前 commit `79afa12` の独立 worktree で同じテストを 5 回実行し、同じ箇所で 1 件失敗・4 件成功。移行後の単独 3 回は 1 件失敗・2 件成功。これらは移行回帰を確認する結果ではないが、実行条件・回数が限られ、失敗率が悪化・不変・改善のいずれかも判断できない。原因も確定していない。
- 移行前 E2E の基準は 93 件成功・失敗なしだったが、追加調査の同テスト反復で移行前にも失敗が観測された。基準時点の全件実行と少数回の対象テスト反復は同一の標本ではなく、失敗率の直接比較には使えない。
- 94 件目は `tests/003-display-mode/toggle-header.spec.ts` の「comparison disabled 時に手動配置された toggle を出力しない」テスト。既存の公開 `DiffToggle` の利用と比較無効時の互換性を確認するために追加され、今回の移行に伴う意図的なテスト追加である。
- `external-glob` のライブ更新不安定性と、同テストの移行前反復時に観測された fixture サーバー停止問題は別々の未解決課題として記録する。fixture 停止問題により10回反復の移行前比較は完遂できず、1件成功・2件失敗・1件中断の後に残りを実行できなかった。両課題とも今回の変更範囲外であり、今回の調査では修正していない。
- テストの期待値、失敗ケース、実行対象を成功扱いのために変更していない。全 E2E 成功とは記載せず、追加の反復テストも行わない。

## 責務分離の追補

- `ChangeKind` を `SourceChange.kind` から導出して comparison API で公開。`deleted-pages` は `DeletedSource[]` と所有するルーティング契約だけを受け、削除ページ情報と本文を提供する。現存原本の変更状態と Feature 結果の結合は Astro 統合層へ移した。関連設計を architecture.md に記録。
- 変更種別の横断調査では、ドメインの `added` / `modified` / `deleted` は `SourceChange` に集約済みで、重複定義は `RoutedFileChanges.changeFor` の返却型だけだった。`new-page` は本文差分描画用の `BodyDiff` 表現であり、同じドメイン概念ではない。
- `npm run check`、example build、関連ユニット 13 件、関連 E2E 38 件は成功。E2E はサイドバーの追加・修正・削除項目、比較表示、ビルド時・開発時を含む。
- 設計・実装・テストの独立レビューはすべて P0 / P1 指摘なし。重大な残件なし。全体 E2E の既知の阻害要因は上記のとおりで、この追補では再実行していない。
- `match-documents` とそのテストを `comparison/internal/domain/` に移し、Git adapter は domain の照合関数を利用する構成に変更。ロジック・選択結果は変更していない。設計判断は git-comparison.md に記録。
- `npm run check`、example build、matcher と Git adapter のユニット 47 件、比較 E2E 8 件が成功。設計・実装・テストの独立レビューは P0 / P1 指摘なし（テストラインは P2 もなし）。
- comparison の責務を再評価。実装後アーキテクチャレビューで、`read-changed-sources` が変更種別と再作成時の fallback 範囲まで決めているP1を検出。`classifySourceChange()` を既存の `source-change` domain に追加し、Git/FS I/O と Git形式の解析は adapter に残して判断を domain へ移した。`ranges: []`（範囲なし）と `ranges: undefined`（domainで原文比較）の違い、空文字の原文、再作成時の範囲をテストで確認。
- 最終検証: `npm run check`、全ユニット20 files / 214 tests、example build、docs build、比較 E2E 8件が成功。E2E 既知不安定性は今回の関連ケースでは発生しなかった。設計・実装・テストの最終独立レビューにP0/P1なし。実装・アーキテクチャレビューのP2として `ranges: undefined` がfallback範囲計算を指すことをコメントで説明する提案が残る。動作・完了を妨げない。
- `resolveDocsPath` と `normalizeDocumentSourcePath` を `comparison/internal/domain/document-source-path.ts` に移し、application同士の依存を除去。Feature外利用者は既存 `comparison/api` 経由で継続利用し、未使用だった `ComparisonProject` 再exportを削除。パス解決・source key正規化は比較Featureが所有する規則と設計書に記録。
- 最終検証: `npm run check`、全ユニット21 files / 217 tests、example/docs build、本文・サイドバー・比較 E2E 18件が成功。設計・実装・テストの独立レビューにP0/P1なし。テストのPOSIX固定パス期待値に関するP2はOS別期待値に修正して再確認済み。残るP2は `document-source-path.ts` の同一domain importを `./source-change` とする可読性提案のみ。
- PRレビューの追加指摘に対応し、`ranges` の `undefined` / `[]` の意味をコメントで説明。`virtual-modules.ts` 内の `changeFor` とFeature合成を型付き `integration/astro/create-file-changes.ts` に移し、移動先でadded/modified/未変更と削除ページ一覧の組み合わせを単体テストする。generated module の業務ロジックを除去。
- 最終検証: `npm run check`、全ユニット22 files / 219 tests、example/docs build、関連E2E18件が成功。設計・実装・テストレビューはP0/P1なし。組み合わせテストのP2は修正後の独立再確認で解消。
