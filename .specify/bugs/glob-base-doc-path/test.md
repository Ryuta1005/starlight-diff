# Bug Verification: 外部 glob 文書の差分と除外 Markdown の削除

- **Slug**: glob-base-doc-path
- **Tested**: 2026-11-29
- **Assessment**: ./assessment.md
- **Fix**: ./fix.md
- **Result**: partial

## Summary

`docsPattern` 修正後の正式検証では、全パッケージE2E 12件と追加の除外検証2件を再実行し、**10 passed / 4 failed**。元の除外不具合は独立した build / dev の再現テストで解消を確認したが、前回の `ERR_ABORTED` は全体・単独実行ともに再発し、transport / teardown の失敗も残ったため **partial** とする。単体53件は成功し、Biome 全体のフォーマット診断10件は継続している。

最新の実測と推奨は末尾の「今回の正式検証」を参照。以下の前回記録は経緯として保持しており、現在の修正後コードが README を公開したという意味ではない。

## 前回の検証記録（docsPattern 修正前、Result: failed）

正規の外部文書については、本文差分・追加ページ・削除ページの表示を build/preview と開発サーバーで確認した。さらに開発サーバー起動後の編集でも本文差分が出た。一方、`glob` の `!viewer/**/*.md` による除外が Git 差分収集には適用されず、削除した viewer README がサイドバーと削除ページに公開されたため、マージ条件を満たしていない。

これは前回の実行結果の転載ではなく、今回実行して確認した結果である。製品コード、既存テスト、assessment、fix レポートは変更していない。

## Checks Performed

検証用の [verification.config.ts](./verification.config.ts) と [verification.spec.ts](./verification.spec.ts) をこの不具合ディレクトリ内に追加した。既存の8件のブラウザーテストを読み込み、除外対象を削除する build/dev 各1件を追加した。既存 preview プロセスを停止・再利用せず、各 fixture のサーバーを使った。ES module として実行するため、このディレクトリに private の package.json を追加した（依存パッケージの追加なし）。

| Check                               | Command / Action                                                                                                           | Result                   | Notes                                                                                                                        |
| ----------------------------------- | -------------------------------------------------------------------------------------------------------------------------- | ------------------------ | ---------------------------------------------------------------------------------------------------------------------------- |
| 正規の外部文書の本文差分            | build/preview と dev の追加検証ケース                                                                                      | pass                     | Before → After の追加・削除マークを確認                                                                                      |
| 正規の追加ページ                    | build/preview と dev の追加検証ケース                                                                                      | pass                     | サイドバー追加リンクから `/new/` に移動、追加本文を確認                                                                      |
| 正規の削除ページ                    | build/preview と dev の追加検証ケース                                                                                      | pass                     | Retired page のサイドバー削除リンク、archive 本文を確認                                                                      |
| 起動後に外部文書を編集する dev 再現 | `npx playwright test -c .specify/bugs/glob-base-doc-path/verification.config.ts --grep 'exclusion verification: dev'`      | pass（本文差分確認部分） | baseline の未変更表示と collection を確認後、サーバーを再起動せず編集・追加・削除を実施。コマンド全体は下記除外確認で exit 1 |
| 除外 Markdown の削除（build）       | `npx playwright test -c .specify/bugs/glob-base-doc-path/verification.config.ts --grep 'exclusion verification: build'`    | fail                     | exit 1。期待0件、実測1件の削除リンク。archive の非文書本文も表示                                                             |
| 除外 Markdown の削除（dev）         | `npx playwright test -c .specify/bugs/glob-base-doc-path/verification.config.ts --grep 'exclusion verification: dev'`      | fail                     | exit 1。期待0件、実測1件の削除リンク。archive の非文書本文も表示                                                             |
| 既存の外部文書 E2E の単独再実行     | `npx playwright test -c .specify/bugs/glob-base-doc-path/verification.config.ts --grep 'matches external glob content'`    | pass                     | exit 0、1 passed。build/preview と dev の確認を含む                                                                          |
| ブラウザー回帰全体                  | `npx playwright test -c .specify/bugs/glob-base-doc-path/verification.config.ts`                                           | fail                     | exit 1、6 passed / 4 failed。詳細は下記                                                                                      |
| 既存 live-edit dev 回帰の単独再実行 | `npx playwright test -c .specify/bugs/glob-base-doc-path/verification.config.ts --grep 'shows current source differences'` | fail                     | exit 1、元の本文へ戻した後の reload で `net::ERR_ABORTED`。機能上の回帰かテストの navigation 競合かは未確定                  |
| 単体テスト                          | 既存の git/index/line-diff/body-diff テスト4ファイルを実行                                                                 | pass                     | 34 passed / 0 failed                                                                                                         |
| Lint/import check                   | `npx biome check --formatter-enabled=false` + 変更対象の TypeScript 7ファイル                                              | pass                     | exit 0、Checked 7 files                                                                                                      |
| Biome 全体                          | `npm run check`                                                                                                            | fail                     | exit 1、Checked 45 files / Found 10 errors。フォーマット診断が継続                                                           |

## Output Excerpts

### 除外 Markdown が公開された証拠

最小構成の Astro プロジェクトは `docs/viewer/`、文書ルートは `docs/`。ローダーは以下の設定で、プラグインは `baseBranch: 'develop', docsDir: '..'` とした。

```ts
loader: glob({ base: "..", pattern: ["**/*.md", "!viewer/**/*.md"] });
```

baseline に `docs/example.md`、`docs/retired.md`、`docs/viewer/README.md`（title: Excluded viewer README）をコミットした。dev 起動後、診断用 endpoint で `getCollection('docs')` を確認すると次の2件のみであり、README は登録されていない。

```json
[
  { "id": "example", "filePath": "../example.md" },
  { "id": "retired", "filePath": "../retired.md" }
]
```

example を変更、new を追加、retired と viewer README を削除した後の build/dev 各独立実行では、いずれも以下を確認した。

```text
EXCLUDED DELETED LINKS: 1 /diff/deleted/UkVBRE1FLm1k/
EXCLUDED ARCHIVE: .../diff/deleted/UkVBRE1FLm1k/ This is not a Starlight document.
Expected: 0
Received: 1
POSITIVE CHECKS: external body diff, added page, deleted page passed
```

### 回帰実行の状況

全10件をまとめた初回実行は6 pass / 4 failだった。除外 build ケースは先行 dev fixture の data-store 書き込みに関する ENOENT によって終了したため、独立再実行して上記の機能不具合を確認した。既存外部文書 E2E は初回に `transport was disconnected` / `ERR_EMPTY_RESPONSE` で失敗したが、単独再実行では1 passedとなった。既存 live-edit の `ERR_ABORTED` は単独実行でも発生しており、未解決として残す。これらの実行不安定性と、独立した build/dev 双方で確認した除外不具合は分けて扱う。

## Residual Risks

- Git の探索範囲と collection loader の対象条件が一致していない。`docsDir` はルートだけを指定し、glob の include/exclude を受け取らない。
- [collectChangedSources](../../../packages/starlight-diff/src/git.ts) はルート全体の Markdown/MDX baseline を列挙し、[prepareDiffs](../../../packages/starlight-diff/src/prepare-diffs.ts) は取得した削除ソースをすべて削除文書にする。[sidebar](../../../packages/starlight-diff/src/sidebar.ts) は collection との照合で拾われない削除文書も末尾の追加処理でリンク化する。
- 非文書の README も baseline の本文が archive として公開される。サイドバーだけで除外する修正では、専用 URL の生成・取得に残存するおそれがある。
- 現在の collection の `filePath` だけでフィルタすると、正規の削除文書も collection から消えているため除外してしまう。baseline ソースにも適用できる include/exclude 条件などが必要。
- 実行環境は workspace にインストール済みの Astro/Starlight。報告された正確なバージョンでの再実行や本番環境確認は行っていない。
- 自動テストによるブラウザー検証であり、人間による手動実施とは記録していない。

## Recommendation

**マージ保留。** 元の外部文書差分は表示できるが、除外 Markdown の削除を非文書の公開につなげる不具合が確認された。新証拠を添えて `$speckit-bug-assess` を再実行し、loader の対象条件と Git の探索条件を一致させ、削除 archive の生成・dev 取得も含めて除外する修正を計画する。修正後はこの検証ケースを再実行し、正規の削除ページを維持しつつ README のリンクと archive が公開されないことを確認する。navigation/teardown に関する既存ブラウザーテストの失敗とフォーマット診断も、別途確認が必要。

---

## 今回の正式検証（docsPattern 修正後）

- **Tested**: 2026-11-29
- **Result**: partial
- **対象**: 現在の作業ツリー。ステージ済みの古い版だけを検証したものではない。
- **実施方法**: macOS / workspace にインストール済みの Astro・Starlight・Playwright。人間による手動実測ではなく、自動ブラウザーテスト。

### Checks Performed

| Check                                 | Command / Action                                                                                                                                                                                  | Result | Notes                                                                                                    |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ | -------------------------------------------------------------------------------------------------------- |
| example build                         | `npm run build:example`                                                                                                                                                                           | pass   | exit 0。最新出力を既存 preview が配信                                                                    |
| 全E2E + 除外再現                      | `npx playwright test --config .specify/bugs/glob-base-doc-path/full-verification.config.ts`                                                                                                       | fail   | exit 1、**10 passed / 4 failed**。site 3件、line-diff 9件、追加除外2件をすべて実行                       |
| 除外再現 build・独立実行              | 同 config、`--grep 'exclusion verification: build' --output .specify/bugs/glob-base-doc-path/formal-build-results`                                                                                | pass   | exit 0、1 passed。リンク0、独立URL404、正規 archive 200、本文・追加表示、除外静的 archive 未生成         |
| 除外再現 dev・全体configで単独        | 同 config、`--grep 'exclusion verification: dev' --output .specify/bugs/glob-base-doc-path/formal-dev-results`                                                                                    | fail   | exit 1。本文差分を待つ reload で `ERR_ABORTED`。除外リンク確認まで到達せず、README 公開の証拠ではない    |
| 除外再現 dev・元の独立config          | `npx playwright test --config .specify/bugs/glob-base-doc-path/verification.config.ts --grep 'exclusion verification: dev' --output .specify/bugs/glob-base-doc-path/formal-dev-isolated-results` | pass   | `.last-run.json`: passed。起動後編集・追加・削除を含む                                                   |
| dev 受け入れ条件の確認再実行          | 同独立config、`--grep 'exclusion verification: dev' --output .specify/bugs/glob-base-doc-path/formal-dev-confirmation-results`                                                                    | pass   | exit 0、1 passed。除外リンク0、直接404、正規削除リンク1・200・本文、外部本文差分と追加表示               |
| パッケージ側外部 build/dev 回帰・独立 | 同独立config、`--grep 'matches external glob content' --output .specify/bugs/glob-base-doc-path/formal-external-results`                                                                          | pass   | `.last-run.json`: passed、failedTests 空。build / dev 2件を実行                                          |
| 既存 live-edit 単独再実行             | full config、`--grep 'shows current source differences' --output .specify/bugs/glob-base-doc-path/formal-live-edit-results`                                                                       | fail   | exit 1、1 failed。本文を元に戻した後の reload で前回と同じ `ERR_ABORTED`                                 |
| 単体テスト                            | git/index/body-diff/line-diff の4ファイル                                                                                                                                                         | pass   | **53 passed / 0 failed**                                                                                 |
| Lint/import check                     | `npx biome check --formatter-enabled=false` + git/index/git.test/index.test/prepare-diffs/diff-fixture/line-diff.spec の7ファイル                                                                 | pass   | exit 0、Checked 7 files                                                                                  |
| Biome 全体                            | `npm run check`                                                                                                                                                                                   | fail   | exit 1、Checked 45 files、**Found 10 errors**。既存フォーマット診断                                      |
| source / index 保全                   | 開始前後の SHA-256 と index tree ID 比較                                                                                                                                                          | pass   | git.ts、index.ts、line-diff.spec.ts の値が一致。index tree も完全一致。今回コード編集・stage・commitなし |
| ステージ済み生成結果                  | index 内容と作業ツリーを読み取り比較                                                                                                                                                              | 注意   | 下記参照。変更・削除・unstage は行っていない                                                             |

検証用 [full-verification.config.ts](./full-verification.config.ts) と [full-verification.spec.ts](./full-verification.spec.ts) は、この bug ディレクトリ内に追加した。全パッケージE2Eを import し、既存設定の baseURL を維持する。既に稼働中の preview（127.0.0.1:43210）は停止せず再利用した。fixture の干渉を抑えるため **workers: 1 / fullyParallel: false / timeout: 90秒** で実行したため、パッケージ既定の並列実行と同条件ではない。全テストの実行は省略していないが、並列耐性の保証ではない。

生成先は `formal-*` の別ディレクトリに分離し、先行実行の結果やステージ済みの旧 error-context を消さないようにした。全体実行の失敗証拠は [formal-verification-results/.last-run.json](./formal-verification-results/.last-run.json)、単独 live-edit の失敗は [formal-live-edit-results/.last-run.json](./formal-live-edit-results/.last-run.json) に残る。

### Output Excerpts / 失敗の切り分け

```text
Running 14 tests using 1 worker
4 failed
10 passed (36.9s)

build 独立: 1 passed (3.6s), BUILD_EXIT=0
dev 独立確認: 1 passed (5.7s)
dev EXCLUDED DELETED LINKS: 0
dev POSITIVE CHECKS: external body diff, added page, deleted page passed

live-edit 単独: 1 failed, LIVE_EDIT_EXIT=1
Error: page.reload: net::ERR_ABORTED; maybe frame was detached?

Checked 45 files. Found 10 errors. CHECK_EXIT=1
Checked 7 files. LINT_EXIT=0
```

全体実行の4失敗は以下。失敗した run を成功した独立 run で置き換えて集計してはいない。

1. 外部 glob **dev**: baseline への最初の navigation で `transport was disconnected, cannot call "fetchModule"` と `net::ERR_EMPTY_RESPONSE`。本文や除外条件を検証する前に終了。
2. 既存 **live-edit**: 本文 22 → 24 の差分確認後、22へ戻した後の reload で `ERR_ABORTED`。[失敗箇所](../../../packages/starlight-diff/tests/line-diff.spec.ts#L408-L413)。単独実行でも同じ箇所で再発。
3. 除外 **build**: `MutableDataStore.writeToDisk` の timer が、先行 fixture の削除済み `docs/.astro/data-store.json.tmp` に書き込もうとして `ENOENT`。独立 build 実行は受け入れ条件をすべて通過。
4. 除外 **dev**: Before → After を待つ reload で `ERR_ABORTED`。[検証側の箇所](./verification.spec.ts#L80-L85)。full config の単独でも再発したが、元の独立 config では成功し、その後の確認再実行も成功。再現性の差は記録するが、設定だけが原因とは断定しない。

**受け入れ条件の実測**: 共有 `docsPattern` を指定した独立 build / dev では、除外 README の削除リンク0件。リンクから取得せず `Buffer.from('README.md').toString('base64url')` から計算した `/diff/deleted/UkVBRE1FLm1k/` へ直接 navigation してHTTP404。正規 retired のリンク1件、リンク遷移HTTP200、比較元本文を確認。外部 example の本文差分、new の追加本文も確認。build の除外 HTML 未生成、dev の起動後編集・削除も通過した。`docsPattern` 省略時の互換性は再実行した単体テストで確認した。

### ステージ済み Playwright 生成結果の確認

- [verification-results/.last-run.json](./verification-results/.last-run.json): **index は failed、作業ツリーは passed**。index に古い failedTests ID が1件残り、作業ツリーは空。開始時からの差で、今回の実行はこの出力先を使っていない。
- [過去の error-context](./verification-results/verification-shows-current-128c4-ebuilding-in-the-dev-server/error-context.md): index と作業ツリーは一致、10,682 bytes。前回の live-edit 失敗本文と古いテスト行番号を含む履歴。
- index tree ID は開始前後とも `7cf6a5c0e345df5d192e99438bd13d142d38198c`。ステージ済み生成結果は保持し、今回の結果を stage していない。
- 依存宣言・docsPattern 実装・今回のレポートにも unstaged 差分があるため、現在の index だけをコミットすると検証済みの作業ツリーと異なる。コミット前に `git diff --cached` と `git diff` を分けて確認し、生成結果を含める方針を決めること。AI は勝手に stage / unstage / commit しない。

### Residual Risks

- 前回の `ERR_ABORTED` は残っており、正式回帰は green ではない。プラグインの機能回帰、Astro HMR と reload の navigation 競合、fixture cleanup の問題のどれかは、この検証だけでは断定しない。
- transport 切断と、削除済み fixture への非同期 data-store 書き込みも残る。単独成功は全体実行の安定性を保証しない。
- フォーマット診断10件は既存の未解決事項。検証コマンドでは source の自動修正を行っていない。
- 実行はローカルインストール環境・直列E2E。報告された正確な依存バージョン、本番配信環境、既定の並列実行の保証はしていない。
- `docsPattern` はローダーと明示共有が必要で、自動抽出ではない。古い静的 archive を残すデプロイには別途注意する。

### Recommendation

**全体のマージ判断は保留（partial）。** 対象の外部文書差分・除外 README 非公開は build / dev の独立再現で確認できたが、全E2Eと既存 live-edit はまだ失敗する。`ERR_ABORTED`、transport、data-store cleanup を別の調査対象として切り分け、修正後に全E2Eを再実行すること。今回の除外不具合が再発したとは報告しない。コミット前には古い生成結果と unstaged の実装修正の双方をレビューする。

---

## 追加検証: ベースと修正後の同条件 live-edit 比較

- **Tested**: 2026-11-29
- **PR全体の Result**: partial（変更なし）
- **目的**: 既存 `shows current source differences without rebuilding in the dev server` の `ERR_ABORTED` が今回の修正前にも再現するか確認する。

### 比較対象と条件

- PRのリモートメタデータは未確認。暫定ベースはローカル `origin/main` の **`c9e4a4ad8351829f8a00a50addda79163354ccc2`**。現ブランチ `fix/glob-base-doc-path` とローカル `main` の HEAD は **`1b900c6ca69becc4d5d0212bcc30cb06e7e66655`**。`origin/main` とローカル `main` の間で、packages / docs / package.json / package-lock.json の差分はない。実際のPRベースが別コミットならそのSHAで再検証が必要。
- 修正後は HEAD だけでなく、**未コミット・未ステージ差分を含む現在の作業ツリー**をコピーした snapshot。ベースは `git archive` の snapshot。元の source と index は変更していない。
- macOS、Node **v24.15.0**、Astro **7.4.13**、Starlight **0.43.2**、Playwright **1.65.1**。両側で同じインストール済み依存を共有し、`starlight-diff` パッケージのリンクだけは各 snapshot の製品コードへ向けた。ベースの lockfile から別依存セットを再インストールした検証ではない。
- 同じ [comparison.config.ts](./comparison.config.ts)：対象テストのみ、**1 worker / 直列 / retries 0 / timeout 90秒 / webServerなし**。各回は新しい Playwright プロセスと fixture / dev サーバー。ベース→修正後を3組、交互に実行した。失敗時に navigation を catch して再試行する変更は入れていない。
- 既存テスト本文は両側で使用し、空白・引用符・末尾カンマの正規化後に一致することを実行前に確認。fixture は各版のものをそのまま使用（修正後には外部サイト配置用オプションなどの変更がある）。したがって製品コード1変数だけを変えた実験ではない。
- 実行: `node .specify/bugs/glob-base-doc-path/compare-live-edit.mjs`。runner は各テストの exit code を捕捉して全6回を完遂。runner 自体の exit 0 は全テスト成功を意味しない。

### Checks Performed / 実測

| 回   | ベース                        | 修正後                        |
| ---- | ----------------------------- | ----------------------------- |
| 1    | fail / exit 1 / `ERR_ABORTED` | pass / exit 0                 |
| 2    | fail / exit 1 / `ERR_ABORTED` | pass / exit 0                 |
| 3    | pass / exit 0                 | fail / exit 1 / `ERR_ABORTED` |
| 合計 | **1 passed / 2 failed**       | **2 passed / 1 failed**       |

両側の3失敗はすべて、初期本文22の表示と22→24の差分確認を通過した後、24→22へ戻す際の `await page.reload()` で `net::ERR_ABORTED; maybe frame was detached?`。ベース側は snapshot 内テストの376行、修正後は410行で、意味的に同じ reload。transport切断・`ERR_EMPTY_RESPONSE` はこの比較6回には出ていない。

証拠: [comparison-results/summary.json](./comparison-results/summary.json)、[ベース1回目](./comparison-results/base-1.log)、[ベース2回目](./comparison-results/base-2.log)、[修正後3回目](./comparison-results/fixed-3.log)。summary に個別 exit code、依存バージョン、テスト一致、source hash、index 保全を記録した。snapshot は破棄可能なコピーと依存リンクのため、bug-local [.gitignore](./.gitignore) でコミット対象から除外した。比較ログは自動削除・stage していない。

### 判断・残る制約

#### プラグイン解決先の再確認

各 snapshot の docs 設定を基準とした `createRequire(...).resolve('starlight-diff')` と `realpathSync()` を再実行し、次の異なるファイルへ解決されることを確認した。解決先と realpath は両側とも一致し、共有 node_modules 経由で元の作業ツリーのプラグインを参照していない。

- base: [comparison-snapshots/base/packages/starlight-diff/src/index.ts](./comparison-snapshots/base/packages/starlight-diff/src/index.ts)。SHA-256 `77060def5934d7bbcc8ac3cb2daa987be5beac10bede2f05626dc9fedc1fb2c9`、`docsPattern` なし。
- fixed: [comparison-snapshots/fixed/packages/starlight-diff/src/index.ts](./comparison-snapshots/fixed/packages/starlight-diff/src/index.ts)。SHA-256 `da386ff56ee4979ec3cc9323b09de03df0b25bccfcf06f1ce05edf0cd30ddd4b`、`docsPattern` あり。

解決先の出力は、公開用にワークスペース相対パスへ正規化して [comparison-results/plugin-resolution.json](./comparison-results/plugin-resolution.json) に記録した。ホームディレクトリやローカルのユーザー名は記録に含めない。ハッシュと snapshot 内判定は実測値を維持する。これは比較実行後の解決先確認であり、実行時の module-load tracing ではない。比較 runner は実行前に各 snapshot 固有の plugin symlink を構成しており、この確認で解決先の誤共有は見つからなかったため、誤共有を理由とした再実行は不要。

PR向けの記載: **「`docsPattern` の受け入れ条件は build・dev ともに通過。既存 live-edit の失敗は暫定ベース `c9e4a4a` でも再現。全E2Eは未通過」**。`partial` は全E2Eを含む検証全体の判定として維持する。各3回の比較で発生頻度の変化は判断しない。

**この環境と依存セットでは、今回の修正前のベースコードでも同じ箇所の `ERR_ABORTED` が再現する証拠が得られた。** 修正後だけの新規失敗とは扱わない。両側に成功と失敗があるため、少なくとも今回の単独比較は不安定な挙動を示す。

ただし3回ずつの試行で失敗率の改善・悪化や、今回の差分が一切影響しないことを証明したものではない。fixture 差分、HMR / navigation の競合、環境要因を含む因果の確定は別調査が必要。全E2Eの transport / cleanup 問題はこの比較では検証していない。前段の全E2E 10成功・4失敗という記録を変更せず、PR全体は **partial** のままとする。

### コミット前の確認

比較 runner の確認では、開始前後で全対象 source の SHA-256 と `git ls-files --stage -z` が一致。元の製品コード・既存テスト・index を編集していない。

前段同様、ステージ済みの旧 Playwright `.last-run.json` と作業ツリーの結果が異なり、旧 error-context も stage されたまま。`docsPattern` の製品コード・README・依存宣言には未ステージ差分がある。検証済み作業ツリーと現在の index は同一ではないため、コミット前に生成物の採否と全実装差分を確認する。今回も自動 stage / unstage / commit は行わない。既存フォーマット診断10件も別の未解決事項として保持する。

## コミット準備の整理（2026-11-29、ユーザーの明示指示による）

上記の index 保全・未ステージに関する説明は検証実行時点の履歴。今回はユーザーの指示により、最終実装・依存宣言と lockfile・README・回帰テスト、および assessment / fix / test の最新版を明示的にステージする。

- `verification-results/`、`formal-*-results/`、比較の生ログと Playwright 出力はステージから除外し、ローカルファイルとして保持する。今後の混入防止は bug-local `.gitignore` に設定する。
- 比較証拠は確認済みの `comparison-results/summary.json` と `plugin-resolution.json` のみを残す。過去の本文にある生ログ・生成物・snapshot へのリンクはローカル調査用で、コミットには含めない。
- パッケージ側 `playwright.config.ts` はインデント・引用符だけの変更のため、ステージから外す。ユーザーの作業ツリーの整形は戻さない。
- 検証用 config / spec / runner は再現手順として保持する。生成物を含む `git add -A` は使用せず、ファイルを明示して追加する。コミット自体は実施しない。
- 判定は **partial** のまま。ステージ整理はテスト再実行・全E2E成功を意味しない。受け入れ条件の成功、ベースでも再現する live-edit の `ERR_ABORTED`、全E2E 10成功・4失敗、前回のフォーマット診断10件という実測を変更しない。
