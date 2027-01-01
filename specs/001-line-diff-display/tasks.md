---
description: "行単位の差分表示の実装タスク"
---

# 行単位の差分表示のタスク

[仕様の変更履歴](spec.md)と[設計の変更履歴](plan.md)が参照するマスタ文書を実装の基準とする。マスタ仕様の受け入れ条件を、記載順に US1（P1）、US2（P2）、US3（P3）へ割り当てる。

各タスクは `T番号 [P] [US番号] 作業とファイルパス` の形式で記載する。`[P]` は前提作業の完了後に別ファイルのタスクと並行できることを示す。ファイルパスはリポジトリルートからの相対パスとする。

## フェーズ1 — 準備

- [x] T001 `packages/starlight-diff/package.json` に simple-git と diff2html を実行時依存として追加し、`package-lock.json` を更新する。採用バージョンの確認には [research.md](research.md) を使い、既存の peer dependency 宣言を維持する。

## フェーズ2 — 共通基盤

- [x] T002 [P] `packages/starlight-diff/src/git.test.ts` に一時 Git リポジトリを使う基盤テストを追加する。Astro ルートからの Git ルート検出、完全一致のローカルブランチ参照、比較中に参照を動かしても固定コミットを使うこと、Git の終了コードと標準エラーによる成否判定を確認する。
- [x] T003 [P] `packages/starlight-diff/tests/diff-fixture.ts` と `packages/starlight-diff/playwright.config.ts` に、`docs/` を一時 Git リポジトリへコピーして基準ブランチと作業ブランチを作り、フィクスチャごとにビルド結果または終了コードと診断を取得できる Playwright 用の準備を追加する。成功したビルドはプレビューで検証できるようにし、既存のサイト検証の起動方法を維持する。
- [x] T004 `packages/starlight-diff/src/git.ts` に Git ルート検出、ローカルブランチの完全一致解決、コミット検証と固定、および simple-git の終了状態判定を実装する。比較基準の `name` と `commitId` は [data-model.md](data-model.md) が参照するマスタ設計の「比較基準」の各フィールドに従う。

## フェーズ3 — US1 原本の変更をページで行単位に読む（P1）

**目標**　ブランチ設定だけで、対応する原本のテキスト差分をページに表示する。

**独立検証**　基準ブランチにある Markdown 原本を編集してビルドする。追加と削除の色と記号、追加空行と前後の文脈、置換前後の全文と順序を確認し、別ページへの混入がないことを確認する。マスタ仕様 FR-001〜FR-004 の基本ケース。

- [x] T005 [P] [US1] `packages/starlight-diff/src/patch.test.ts` に、空の追加行と空のコンテキスト、置換前後の全文、複数ハンク、末尾改行なし、単独 CR、CRLF、保護文字、HTML および文字参照のエスケープを確認する Vitest テストを追加する。
- [x] T006 [P] [US1] `packages/starlight-diff/src/index.test.ts` に [プラグイン契約](contracts/starlight-plugin.md) のテストを追加する。設定の公開形、基準省略時に Git 比較を起動しないこと、ビルド開始時に原本別の結果を仮想モジュールへ渡すことを確認する。
- [x] T007 [P] [US1] `packages/starlight-diff/tests/line-diff.spec.ts` に追加・削除、追加空行、行の置換の Playwright ケースを追加する。通常ページとヒーロー付きページ、カスタムスラッグ、翻訳フォールバック、合成エントリーと404、明暗テーマと非色情報、他ページへの混入防止と表示位置を確認する。現行の検証環境に旧版相当の入力を渡すケースでは、`Astro.locals.starlightRoute.entry` がなく、`Astro.props.entry` に実在する `docs` エントリーがある状態で、別の原本の差分も用意し、照合した原本の差分だけが選ばれることを確認する。このケースは現行環境での互換分岐の検証として記録し、旧版 Starlight 環境での E2E 検証と区別する。
- [x] T008 [US1] `packages/starlight-diff/src/git.test.ts` に、基準の blob とディスク上の追跡済み Markdown 原本からパッチを取得するテストを追加する。同名ファイルの別ディレクトリ、空白や引用符を含むパス、同一内容、現行原本の欠落、バイナリ、一時ファイルの削除を確認する。
- [x] T009 [P] [US1] `packages/starlight-diff/src/patch.ts` に diff2html によるパッチ解析と1列 HTML 生成を実装する。CR と保護文字の可逆変換、復元後の HTML 内の CR の文字参照化、テキスト変更行の有無の判定、記号と読み上げ用ラベルを組み込む。ファイル差分の `blocks`、ハンクの `lines`・`oldStartLine`・`newStartLine`、差分行の `type`・`content` は [data-model.md](data-model.md) が参照するマスタ設計「行データと表示」の各フィールドに従う。
- [x] T010 [P] [US1] `packages/starlight-diff/src/git.ts` に、docs 配下の追跡済み原本を列挙し、固定コミットのツリーから同一パスの blob を求め、現行ファイルをディスクからバイト列で読み取る処理を実装する。マスタ設計「比較基準の確定と作業ツリーの取得」に従って、対象の絞り込み、同一内容の短絡、一時ディレクトリでの unified patch 生成と後片付けを行う。原本ファイルの `repoPath` と `sourcePath` は [data-model.md](data-model.md) が参照するマスタ設計「原本ファイル」の各フィールドに従う。
- [x] T011 [US1] `packages/starlight-diff/src/index.ts` と `packages/starlight-diff/src/virtual.d.ts` で [プラグイン契約](contracts/starlight-plugin.md) の設定型と Astro フックを実装する。最終設定からビルド時に T009 と T010 を呼び出し、サイト・ビルド単位で保持した HTML を仮想モジュールに直列化する。表示用 HTML のキー `sourcePath` は [data-model.md](data-model.md) が参照するマスタ設計「表示用 HTML」の定義に従う。
- [x] T012 [US1] `packages/starlight-diff/src/components/SourceDiff.astro` で実在するコレクション原本とルートデータの照合、原本パスによる HTML の取得、明暗テーマと空行・インデントを保つ共通の表示を実装する。現行・旧版のルートデータ、本文の確認と除外条件はマスタ設計「Astro と Starlight への組み込み」に従う。

**完了条件**　US1 の独立検証と関連する自動テストが通る。

## フェーズ4 — US2 作業ツリーの比較対象を反映する（P2）

**目標**　コミット済み・ステージ済み・未ステージの変更と未追跡の新規原本を確認できるようにする。Git が無視する新規原本は除外する。

**独立検証**　1つの追跡済み原本に3種類の変更を用意し、未追跡ファイルと無視対象の未追跡ファイルを別に作る。追跡済み原本には後から一致するパターンを `.gitignore` に追加し、その後に本文も編集する。追加のコミットやステージ操作を行わずにビルドし、追跡済み原本に全変更、無視対象外の未追跡原本に全行の追加、無視対象の未追跡原本には本文のみが表示されることを確認する。マスタ仕様 FR-001、FR-005、FR-006。

- [x] T014 [P] [US2] `packages/starlight-diff/src/git.test.ts` に、同一原本に混在する3種類の変更、ステージした削除後に同一パスで作り直した原本の重複排除、基準にない原本、新パスでの比較を確認するテストを追加する。Git の除外設定で無視される未追跡原本が除外されることと、追跡済みの原本に後から一致するパターンを `.gitignore` に追加して本文を編集しても、その編集の差分が生成されることを確認する。
- [x] T015 [P] [US2] `packages/starlight-diff/tests/line-diff.spec.ts` に、追跡済み原本での3種類の変更の同時表示、未追跡原本の全行追加（frontmatter と空行を含む）、無視対象の未追跡ページの本文表示と差分欄なしを確認するケースを追加する。追跡済みの原本に後から一致するパターンを `.gitignore` に追加して本文を編集し、そのページに編集の差分が表示されることも確認する。
- [x] T016 [US2] `packages/starlight-diff/src/git.ts` で原本の列挙を `git ls-files --cached --others --exclude-standard -z` に拡張し、パスを重複排除する。基準に原本がない現行ファイルには空の比較元を使い、現行原本1件につき結果を1件生成する。

**完了条件**　US2 の独立検証と関連する自動テストが通る。

## フェーズ5 — US3 変更なしと比較失敗を区別する（P3）

**目標**　変更なしのビルドは通常表示で成功し、比較できないビルドは原因を特定できる診断を返す。

**独立検証**　変更のない原本を正しいブランチでビルドして、ページが差分欄なしで開くことを確認する。欠落ブランチを指定して再ビルドし、非ゼロ終了と診断内のブランチ名を確認する。マスタ仕様 FR-007。

- [x] T017 [P] [US3] `packages/starlight-diff/src/git.test.ts` に、リポジトリ未検出、ローカル参照の欠落、対象原本・blob の読み取り失敗、比較コマンドの起動失敗および比較診断を伝播するテストを追加する。
- [x] T018 [P] [US3] `packages/starlight-diff/src/index.test.ts` に、空または空白のみの基準名、比較・パッチ解析例外、成功した空の比較結果を区別するビルドフックのテストを追加する。
- [x] T019 [P] [US3] `packages/starlight-diff/tests/line-diff.spec.ts` に、変更なしのページが差分欄なしで開くことと、欠落ブランチでのビルドの非ゼロ終了および指定名を含む診断を確認するケースを追加する。
- [x] T020 [P] [US3] `packages/starlight-diff/src/git.ts` で Git の解決、読み取り、比較のエラーにブランチ名と失敗した処理を付け、ファイル単位の失敗には対象パスを付けて伝播する。
- [x] T021 [P] [US3] `packages/starlight-diff/src/index.ts` で [プラグイン契約](contracts/starlight-plugin.md) に従ってブランチ設定をビルド時に検証し、差分の解析・HTML 生成の失敗にブランチ名、処理、対象パスを付ける。例外を伝播し、成功した空の比較結果は空のマッピングとして扱う。

**完了条件**　US3 の独立検証と関連する自動テストが通る。

## フェーズ6 — 全体検証

- [x] T022 `package.json` に定義された `npm test` と `ASTRO_PREVIEW_BACKGROUND=0 npm run test:e2e` を開発ガイドに従って実行し、機能追加と既存表示の回帰を確認する。
- [x] T023 `specs/001-line-diff-display/quickstart.md` に従い、一時リポジトリで `docs/astro.config.mjs` を使ったビルドとブラウザでの確認を行う。3ストーリーの受け入れ条件を確認する。

## 依存関係と実行順

```text
準備 → 共通基盤 → US1 → US2 ─┐
                     └─→ US3 ─┴→ 全体検証
```

US2 と US3 は US1 のビルド経路を使い、それぞれ独立したフィクスチャで検証する。両ストーリーで更新する `git.ts`、`git.test.ts`、`line-diff.spec.ts` の作業は順番に行う。

## ストーリーごとの並行作業例

- **US1**　T005、T006、T007 は別ファイルで並行作業できる。T005 と T008 のテストの失敗確認後、T009 は `patch.ts` で unified patch の解析と描画を、T010 は `git.ts` で unified patch の生成を並行して実装する。両方が完了した後に T011 でつなぐ。
- **US2**　T014 と T015 を並行作業し、失敗を確認してから T016 を実装する。
- **US3**　T017〜T019 を並行作業し、失敗を確認してから T020 と T021 を並行実装する。T020 は T016 と順番に行う。

## 実装方針

まず準備と共通基盤を整え、US1 の独立検証までを MVP とする。次に US2 で比較範囲を拡張し、US3 で失敗時の診断を完成させる。最後に3ストーリーを通した自動テストとブラウザ確認を行う。

## フェーズ7 — 本文内での差分表示（2026-11-29）

- [x] T024 マスタ仕様書・マスタ設計書と Spec Kit の変更履歴を本文内差分に更新する。
- [x] T025 Git パッチの変更行範囲から、追加・削除・置き換えを原本の Markdown ブロックに対応づける。
- [x] T026 Starlight の `MarkdownContent` で標準のレンダリング済み本文に差分を組み込み、ページ上部のパッチを撤去する。
- [x] T027 開発ルール相当のプレビューで、追加節、削除節、段落内の置き換え、重複の有無、変更なしの表示をブラウザで確認する。

## フェーズ8 — 追加・削除ファイルのサイドメニュー（2026-11-29）

- [x] T028 [マスタ仕様の FR-008](../../docs/src/content/docs/ja/developer/specs/001_content-page/01_text-diff.md#機能要件)に従い、既存のサイドメニュー内で追加・削除を色と記号で表示する。
- [x] T029 [マスタ設計](../../docs/src/content/docs/ja/developer/design/line-diff-display.md#ページ変更種別とサイドメニューの表示)に従い、基準ブランチの本文と目次を削除ページに表示する。
- [x] T030 ビルド済みサイトでサイドメニューと目次を操作し、開発サーバーでファイルの追加・削除と復元を確認する。
