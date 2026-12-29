# 改善前後のページ遷移の計測記録

## 計測条件

- 対象コードは `49492a1ceee66d1f1ce57b06cc24a6703beb325b`。
- 2026-12-21、macOS 26.5.2（Apple M2）、Git 2.39.5、Node.js 24.15.0。実際にインストールされている Astro 7.5.2、Starlight 0.43.3、Playwright 1.65.1 を使用した。改善後の計測でも同じ依存バージョンを使う。
- [性能の受け入れ条件](../../docs/src/content/docs/ja/developer/specs/005_document-comparison.md#比較処理の性能-1)の代表条件を、既存の E2E fixture 用コードで一時サイトとして作成した。

## 再現手順

1. ワークスペースの `.starlight-diff-tests/` に隔離した一時 Git リポジトリを作り、`packages/starlight-diff/tests/fixture-site.ts` の `createFixtureSite()` と同じ構成で `docs/` サイトを生成する。言語 `en`、`defaultVisible: false`、サイドバー `{ label: 'Performance', items: [{ autogenerate: { directory: 'performance' } }] }` を使い、Astro のコンテンツローダーは Starlight の `docsLoader()` とする。ワークスペースにインストール済みの依存を使う。
2. `src/content/docs/en/performance/` に `page-000.md` から `page-499.md` までを作成する。タイトルは `Page 000` から `Page 499`、本文は見出し `## Details` の後に `baseline. ` と `Example documentation text. ` を34回繰り返した段落を持つ。ファイルはいずれも Markdown 形式で、UTF-8・LF 改行とする。
3. 基準ブランチ `diff-base` に全原本をコミットし、作業ブランチで `page-000.md` から `page-007.md` の `baseline` を `updated` に置き換える。`page-498.md` と `page-499.md` を削除し、`page-500.md` と `page-501.md` を追加する。変更は未コミットのままとする。
4. Node.js の `node:child_process` の `fork()` で `packages/starlight-diff/tests/fixture-server.mjs` の絶対パスを指定し、引数 `['dev']`、`cwd` を一時サイトの `docs/`、`execArgv: []` として起動する。環境変数 `GIT_CONFIG_GLOBAL` に `node:os` の `devNull`、`GIT_CONFIG_NOSYSTEM=1`、`ASTRO_TELEMETRY_DISABLED=1` を設定する。IPC の `message` イベントで受け取ったポートで `http://127.0.0.1:<port>` に接続する。Playwright のヘッドレス Chromium で `/en/performance/page-000/` と `/en/performance/page-001/` に各1回アクセスして初回の準備を終える。サイドバーの追加・修正・削除の件数を確認する。手順5の計測終了後、子プロセスを `disconnect()` して `exit` を待つ（既存の `packages/starlight-diff/tests/diff-fixture.ts` と同じサーバー管理経路）。
5. 同じブラウザーのページで `page.goto(url, { waitUntil: 'load' })` を `000, 001, 000, 001, 000` の順に実行する。各呼び出しの前後を `performance.now()` で計測し、HTTP 200 を確認する。5回の中央値を求める。改善後も同じ手順で計測する。

## 改善前の結果

| 遷移   | ミリ秒 |
| ------ | -----: |
| 1      |   6365 |
| 2      |   6061 |
| 3      |   5414 |
| 4      |   6213 |
| 5      |   6134 |
| 中央値 |   6134 |

サイドバーの変更表示は追加2、修正8、削除2であることを確認した。この計測値で受け入れ条件の計算を行うと、改善後の中央値の目標は約1534ミリ秒になる。改善前後の比較では同一環境での再計測値を使用する。

## 改善後の結果

改善後も2026-12-21に同じ macOS 26.5.2（Apple M2）、Git 2.39.5、Node.js 24.15.0、Astro 7.5.2、Starlight 0.43.3、Playwright 1.65.1で計測した。500原本・8修正・2削除・2追加の同じ fixture を使い、開発サーバー起動後に同じ2ページを各1回開いて準備し、`page.goto(..., { waitUntil: 'load' })` の5回を同一ブラウザーで測定した。

| 遷移   | ミリ秒 |
| ------ | -----: |
| 1      |  488.5 |
| 2      |  497.3 |
| 3      |  521.5 |
| 4      |  501.1 |
| 5      |  484.9 |
| 中央値 |  497.3 |

改善前中央値6,134ミリ秒の8.11%であり、受け入れ基準の25%以下（約1,534ミリ秒）を満たした。サイドメニューは追加2・修正8・削除2を示し、差分表示をONにした後は対象ページの本文に `baseline` の削除と `updated` の追加が表示され、サイドメニューでは変更12項目が可視であることを確認した。

## ハッシュエラーの診断改善後の再計測

2026-12-21、同じ500原本の fixture、依存、ブラウザー、計測条件で5回の遷移を再計測した。468.3、493.8、472.1、473.7、459.3ミリ秒で中央値は472.1ミリ秒（改善前の7.70%）。性能の受け入れ目標を満たし、追加2・修正8・削除2、差分ON時の本文差分（`baseline` → `updated`）とサイドメニューの変更12項目を確認した。

## blob ID 計算の確認

SHA-1 と SHA-256 形式の一時 Git リポジトリで、`git hash-object --stdin --no-filters` の結果と Node.js の `createHash()` による blob ID を照合した。入力は CRLF、NUL、非UTF-8のバイトを含む5バイト（`61 0d 0a 00 ff`）で、両形式とも一致した。
