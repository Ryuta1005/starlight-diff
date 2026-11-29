# Bug Fix: `glob` の外部 base 配下の文書が差分対象にならない

- **Slug**: glob-base-doc-path
- **Fixed**: 2026-11-29
- **Assessment**: ./assessment.md
- **Status**: applied

## Summary

`starlightDiff()` に `docsDir` を追加し、Git の探索、差分キーの生成、削除ページ情報、開発時の差分取得に同じ文書ルートを渡すようにした。指定値の相対パスは Astro プロジェクトルート基準（絶対パスも可）とし、省略時は従来の `<srcDir>/content/docs` を維持する。

修正前に `docs/viewer/` と `glob({ base: '..' })` の一時 Git サイトで再現し、本文の追加・削除マークと追加・削除サイドバー項目が欠落することを確認した。修正後はビルド・開発サーバーの両方で表示され、削除ページへの遷移も確認した。

## Changes

| File                                              | Change   | Notes                                                                                                               |
| ------------------------------------------------- | -------- | ------------------------------------------------------------------------------------------------------------------- |
| `packages/starlight-diff/src/index.ts`            | modified | `docsDir` オプションを公開し、ビルド・開発時の差分処理へ伝播                                                        |
| `packages/starlight-diff/src/git.ts`              | modified | プロジェクトルート基準の文書ルートを解決し、repo path から `../example.md` のような Starlight `filePath` 形式を生成 |
| `packages/starlight-diff/src/prepare-diffs.ts`    | modified | 同じ文書ルートを削除ページの path / locale 計算に使用                                                               |
| `packages/starlight-diff/src/git.test.ts`         | modified | 外部ルートの変更・追加・削除と要求された `sourcePath` の対応を検証                                                  |
| `packages/starlight-diff/src/index.test.ts`       | modified | ビルドと開発時の本文・サイドバー virtual module に `docsDir` が渡ることを検証                                       |
| `packages/starlight-diff/tests/diff-fixture.ts`   | modified | Astro サイトを `docs/viewer/` に配置できる fixture オプションを追加                                                 |
| `packages/starlight-diff/tests/line-diff.spec.ts` | modified | 実際の glob loader を使い、ビルド・開発時の本文差分と追加・削除サイドバーを検証                                     |
| `packages/starlight-diff/README.md`               | modified | `docsDir` と相対パス基準を説明                                                                                      |
| `packages/starlight-diff/README.ja.md`            | modified | `docsDir` と相対パス基準を説明                                                                                      |

## Diff Highlights (optional)

- Git の `repoPath` は `docs/example.md`、Starlight の `filePath` と差分キーは `../example.md`、削除 route 用 path は `example.md` として、それぞれの基準に沿って扱う。
- `docsDir` 未指定時にはオプションを差分準備へ追加せず、既定の `<srcDir>/content/docs` を使用する。

## Tests Added or Updated

- `packages/starlight-diff/src/git.test.ts` — `docsDir: '..'` で `docs/example.md` を `../example.md` に対応付け、変更・追加・削除と source-specific lookup を確認。
- `packages/starlight-diff/src/index.test.ts` — `docsDir` のビルド時・開発時の受け渡しを確認。
- `packages/starlight-diff/tests/line-diff.spec.ts` — `docs/viewer/src/content.config.ts` の `glob({ base: '..', pattern: ['**/*.md', '!viewer/**/*.md'] })` を使い、本文差分、追加・削除サイドバー、削除ページ、開発サーバー表示を確認。

## Local Verification

- 修正前のブラウザー再現: 本文の追加・削除マーク、追加リンク、削除リンクの4確認がすべて欠落し、報告を再現。
- 修正後の対象ブラウザーテスト: `STARLIGHT_DIFF_TEST_REUSE_SERVER=1 npm run test:e2e -- --grep "matches external glob content"` → 1 passed。ビルド、削除 archive、開発サーバーを確認。
- 既存を含む line-diff ブラウザーテスト: `STARLIGHT_DIFF_TEST_REUSE_SERVER=1 npm run test:e2e -- packages/starlight-diff/tests/line-diff.spec.ts` → 8 passed。
- 単体テスト: 対象4ファイルを実行 → 34 passed。
- `npx biome check --formatter-enabled=false`（変更した7つの TypeScript ファイル）→ lint/import check passed。
- `npm run check` → failed。45ファイル中10件のフォーマット診断。Biome の lint/import 部分は上記のとおり通過しており、フォーマット差分は未修正。
- 手動確認: Playwright の一時 Git リポジトリで修正前後を比較。実際のユーザー用 `docs/` は作成・変更していない。

## Deviations from Assessment

- 未確定だった選択は、明示設定 `docsDir` を採用し、相対パスの基準を Astro プロジェクトルートとした。絶対パスも受け付ける。
- 報告構成をそのまま再現するため、assessment の想定テストに fixture helper の `sitePath` オプションを追加した。製品コードの変更範囲は assessment の想定内。
- 再現時にテスト用 preview ポートが既存の Astro preview と競合したため、ローカル実行時のみ Playwright 設定で既存サーバー再利用を一時有効化してテストした。設定変更は作業ツリーから戻した。

## Follow-ups

- Biome のフォーマット診断を確認し、リポジトリの設定と現在のフォーマッター出力を整合させてから `npm run check` を再実行する。

---

## 追加修正: glob の除外対象を削除 archive に公開しない

- **Fixed**: 2026-11-29
- **Status**: applied
- **Assessment**: ./assessment.md（再評価後の契約に基づく）

### Summary

`docsPattern?: string | string[]` を追加し、文書ルート相対の POSIX パスで worktree / baseline 双方の候補を読み込み前に絞り込む。ローダーの対象外 README の削除リンク・archive を生成せず、正規の削除文書は維持する。`docsPattern` 省略時は既存の Markdown / MDX 全体を対象とする動作を変えない。

### Changes

| File                                                    | Change   | Notes                                                                                                                                                  |
| ------------------------------------------------------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `packages/starlight-diff/src/git.ts`                    | modified | `createDocsMatcher()` を一度コンパイルし、worktree 候補と baselineBlobs の格納前に適用。正・負パターンを分離し、ディレクトリ除外と `!(` extglob を区別 |
| `packages/starlight-diff/src/index.ts`                  | modified | `docsPattern` を公開し、build と dev の本文・filesOnly getter に同じ設定を伝播。省略値は追加しない                                                     |
| `packages/starlight-diff/package.json`                  | modified | `picomatch` を直接依存、`@types/picomatch` を開発依存として宣言                                                                                        |
| `package-lock.json`                                     | modified | 上記の依存宣言と型パッケージを反映                                                                                                                     |
| `packages/starlight-diff/src/git.test.ts`               | modified | パターンの意味、対象外の本文未読、正規の削除文書、filesOnly / source-specific、省略時互換性を検証                                                      |
| `packages/starlight-diff/src/index.test.ts`             | modified | build と dev の両 getter へのパターン伝播を検証                                                                                                        |
| `packages/starlight-diff/tests/line-diff.spec.ts`       | modified | 外部 glob ケースを build / dev に分離。共有パターン、除外リンク0、直接404、正規 archive 200、起動後編集を検証                                          |
| `packages/starlight-diff/README.md` / `README.ja.md`    | modified | ローダーとプラグインが同じ定義を import する設定例、相対パス基準、省略時の対象範囲と非自動同期を明記                                                   |
| `.specify/bugs/glob-base-doc-path/verification.spec.ts` | modified | 追加検証を修正後の共有パターン契約へ更新。リンクから得ない既知URLへの404と clean build の未生成を確認                                                  |

`prepare-diffs.ts` は既存の `SourceOptions` の受け渡しをそのまま利用する。`DeletedPage.astro` と sidebar は、上流で正規の削除集合だけを返すことで対応できるため、この追加修正では変更不要。collection の現在 membership による削除候補の除外は実施していない。

### Tests Added or Updated

- matcher: 単一パターン、正負配列と順序、Markdown / MDX、ネスト、dotfile、大小文字、ディレクトリ除外、否定 extglob、空配列、負パターンのみ、非Markdown拡張子を固定。
- Git: baseline の正規 retired と除外 README を同時削除し、正規だけを返す。除外された更新済み本文は readFile されず、除外 blob を読むと失敗する Git stub により baseline 本文未読も検証（stub は Windows 以外）。
- オプション互換性: `docsDir` のみを指定した README 削除は従来どおり対象。`docsPattern` 指定時は本文・filesOnly・source-specific のすべてで除外する。
- build / dev 統合: 文書ルートとパターンを共有し、dev は baseline 表示後に本文編集・追加・削除を行い、再起動なしで確認する。

### Local Verification

- 対象4ファイルの単体テスト → **53 passed**（追加前は34件）。変更した TS ファイルの editor diagnostics → errors なし。
- `npx playwright test --config .specify/bugs/glob-base-doc-path/verification.config.ts --grep 'exclusion verification: build'` → **1 passed**。
- 同設定で `--grep 'exclusion verification: dev'` → **1 passed**。
- 同設定で `--grep 'matches external glob content'` → **2 passed**（パッケージ側の build / dev 回帰テスト）。
- 両モードの実測: 除外 README のリンク **0件**、`Buffer.from('README.md').toString('base64url')` から独立に求めた `/diff/deleted/UkVBRE1FLm1k/` の直接アクセス **HTTP 404**、正規 retired のリンク **1件**・リンク遷移 **HTTP 200**・比較元本文表示。本文 Before → After、追加 new の表示も成功。
- build: clean fixture の `dist/diff/deleted/UkVBRE1FLm1k/index.html` が存在しないことを確認。
- dev: 起動時 collection は example / retired のみ。起動後の README / retired 削除と外部本文変更を検証。
- `npx biome check --formatter-enabled=false`（今回変更したパッケージ側 TypeScript 5ファイル）→ **passed**。
- `npm run check` → **failed: 45ファイル中10件の既存フォーマット診断**。前段階と同じ件数。今回無関係な一括フォーマットは実施しない。
- `git diff --check` → 再評価の assessment の既存 Markdown 改行用空白1件を指摘。assessment は契約のため編集していない。
- 初回の追加 build 検証は、存在しないリンクの `getAttribute()` 待ちで90秒 timeout。不要な属性取得を除去して再実行し成功。
- パッケージ側 dev 回帰の初回は Astro の非同期ローダー更新より先にページを開いたため本文差分が未表示。既存の成功済み追加検証と同じ reload/poll を採用し、build / dev 双方の再実行が成功。
- 全 E2E は今回再実行していない。前回の `test.md` に記録済みの live-edit navigation / teardown の診断は今回の成功証拠に置き換えていない。
- 手動テストの実測欄は記入していない。上記はすべて自動テストの結果。

### Deviations from Assessment

- 製品コードは想定範囲内。既存の bug-local `verification.spec.ts` も今回の条件に更新して検証を独立実行した（共有 preview に依存しないため）。初回 `fix.md` の履歴と前回 `test.md` は保持。
- Playwright が自動削除した、既にステージされた過去の error-context は index と完全一致する内容に復元した。Git index は変更していない。

### Follow-ups

- 次の正式な検証: `$speckit-bug-test slug=glob-base-doc-path`。
- 既存のフォーマット診断と別件の navigation / teardown 問題は個別に確認する。
- ローダーの除外を自動取得する API ではない。共有 `docsPattern` を指定し、デプロイでは古い archive 出力を残さないこと。
