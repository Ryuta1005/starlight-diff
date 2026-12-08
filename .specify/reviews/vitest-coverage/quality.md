# 品質レビュー：Vitest のカバレッジ計測

**目的**: 今回の変更について規約遵守と設計の妥当性を確認し、根拠と指摘への対応を残す。
**基準の正本**: [コーディング規約](../../../docs/src/content/docs/ja/developer/rules/coding.md)。本書に規約本文や機能仕様を複製しない。
**所有ページ**: 共通基準に加え、[実装規約](../../../docs/src/content/docs/ja/developer/rules/implementation-coding.md) または [テスト規約](../../../docs/src/content/docs/ja/developer/rules/test-coding.md) と、[共通運用](../../../docs/src/content/docs/ja/developer/rules/review.md)、[実装手順](../../../docs/src/content/docs/ja/developer/rules/implementation-review.md) または [テスト手順](../../../docs/src/content/docs/ja/developer/rules/test-review.md) を必ず読む。生成時は共通規約の基準ディレクトリから所有ページへの相対リンクを正規化する。
**適用範囲**: タスクの対象コード・テスト・設計と、変更に関係する既存部分。レビュー時に対象ファイルと差分の基準を記録する。

## 状態と所有権

- 生成時は全項目を未チェックとし、結果・承認・実行証拠を事前入力しない。
- `checklists/` の要件品質レビューとは別の成果物であり、実装前の要件ゲートには含めない。
- 実装前は設計レビューの項目だけをゲートとし、実装後の項目は完了時に確認する。
- 明示されたレビュータスクの実施者が評価し、対象、根拠、指摘と対応、再確認、判断を記録してからチェックを付ける。
- 未実施、根拠なし、未処理の指摘、例外の承認待ちは未チェックのままとする。
- 対象外は理由と判断を記録する。例外は理由・影響・代替策・承認を、先送りする負債は追跡先と解消条件も記録する。
- 対象コードや設計を変更したら、影響する項目を未チェックへ戻して最新の差分を再確認する。
- MVP を独立して提供する場合は対象のストーリー・タスク ID を明示し、その範囲でレビューする。後続の増分と最終統合は改めて確認し、過去のチェックを未実装の範囲への承認として扱わない。

## 実装前：設計のアーキテクチャレビュー

- [ ] REV001 今回の対象範囲と設計の参照先・版を明確にし、責務と依存方向、入出力と計算、サーバーとブラウザの境界を確認した根拠があるか。[基準](../../../docs/src/content/docs/ja/developer/rules/implementation-coding.md#アーキテクチャレビュー)
- [ ] REV002 公開 API・設定・データ契約と互換性、責務間のデータの流れ、状態の所有者と更新・破棄のタイミングを確認した根拠があるか。[基準](../../../docs/src/content/docs/ja/developer/rules/implementation-coding.md#アーキテクチャレビュー)
- [ ] REV003 新しい依存、外部の内部構造への依存、不要な抽象化・重複を確認し、設計の指摘を解消・再確認したか。確定した判断はマスタ設計書に反映されているか。[基準](../../../docs/src/content/docs/ja/developer/rules/implementation-coding.md#レビューの確認基準)

## 実装後：コーディング規約レビュー

- [ ] REV004 自動検査の結果と対象範囲、検査対象外の確認方法と結果を記録したか。[基準](../../../docs/src/content/docs/ja/developer/rules/coding.md#自動検査)
- [ ] REV005 変更したファイルの責務と変更理由を確認し、独立した判断の混在や機械的な分割がないと判断できる根拠があるか。[基準](../../../docs/src/content/docs/ja/developer/rules/implementation-coding.md#責務と依存関係)
- [ ] REV006 命名が値の意味を表しているか。不自然な変数名について、名前だけでなく中間表現・変換・変数の必要性を確認したか。[基準](../../../docs/src/content/docs/ja/developer/rules/coding.md#命名と可読性)
- [ ] REV007 型がドメインの関心と意味の所有者に沿って分離され、技術固有の型が境界に置かれているか。[基準](../../../docs/src/content/docs/ja/developer/rules/implementation-coding.md#型とモジュール)
- [ ] REV008 エラーと正常状態の区別、副作用と後始末、不要な抽象化・検査抑制・無関係な変更を確認した根拠があるか。[基準](../../../docs/src/content/docs/ja/developer/rules/implementation-coding.md#レビューの確認基準)

## 実装後：テスト品質とカバレッジ

- [x] REV009 追加・変更したケースの前提、入力・操作、期待する出力・観測結果が明確で、期待値を対象と同じ計算で作っていないか。[基準](../../../docs/src/content/docs/ja/developer/rules/test-coding.md#テストと変更範囲)
- [x] REV010 `describe` で対象と振る舞いを構造化し、異なる関心を分離しているか。[基準](../../../docs/src/content/docs/ja/developer/rules/test-coding.md#テストと変更範囲)
- [x] REV011 ケース本体に実行経路・検証・期待値を切り替える分岐やフォールバックがなく、ヘルパーも検証を隠したり失敗を正常値へ置き換えたりしていないか。[基準](../../../docs/src/content/docs/ja/developer/rules/test-coding.md#テストと変更範囲)
- [x] REV012 追加・変更したテストごとに、名前が約束する結果と、その結果を観測するアサーションの対応を記録・確認したか。[基準](../../../docs/src/content/docs/ja/developer/rules/test-coding.md#テストと変更範囲)
- [ ] REV013 変更した処理・分岐のカバレッジの対象範囲と結果を確認し、未実行・未計測箇所への対応または対象外の理由と代替検証を記録したか。[基準](../../../docs/src/content/docs/ja/developer/rules/test-coding.md#テストと変更範囲)

## 実装後：アーキテクチャレビュー

- [ ] REV014 最新の実装をマスタ設計と照合し、責務・依存方向・公開境界・データの流れ・状態管理が設計を守り、不要な抽象化や重複を増やしていないと判断できる根拠があるか。[基準](../../../docs/src/content/docs/ja/developer/rules/implementation-coding.md#アーキテクチャレビュー)
- [ ] REV015 設計からの変更に根拠と検証手段があり、確定した判断がマスタ設計書と変更履歴へ反映されているか。[基準](../../../docs/src/content/docs/ja/developer/rules/implementation-coding.md#アーキテクチャレビュー)

## 完了ゲート

- [ ] REV016 全項目に現在の対象・差分に対する確認根拠と判断があり、指摘を修正・再確認したか。例外の承認、先送りの追跡先と解消条件を確認し、未処理・未承認が残っていないか。[基準](../../../docs/src/content/docs/ja/developer/rules/review.md#指摘と例外の扱い)

## 確認記録

レビュー時に項目ごとに以下を記録する。複数項目で根拠を共有する場合も、対応する REV ID を明示する。

- REV ID と確認者
- 対象ファイル・設計文書と確認した差分の基準（コミット、作業ツリー差分など）
- 確認根拠へのリンクと判断理由（検査結果、コード箇所、テスト名とアサーションの対応、カバレッジなど）
- 指摘、修正先・追跡先、再確認の結果
- 判断（適合／対象外／承認された例外）と、該当する理由・承認記録

計測結果を置くための手動テスト実測欄ではない。記録はレビューの実施後に追加する。

## テストラインの対象と検証記録

- 単位 `VITEST-COVERAGE-TEST`、段階は最終統合、対象タスクは R001–R004。比較元は `0b61558caec3899de0f064b6ed61590dfb17c793`。対象 REV は REV009–REV013、全体ゲートは REV016。
- 確認要件は[テスト規約の変更箇所のカバレッジ](../../../docs/src/content/docs/ja/developer/rules/test-coding.md#変更箇所のカバレッジを確認する)。通常のユニットテストから任意で計測し、実装用 TypeScript の未実行行・分岐を確認できるようにする。数値の合否閾値は設けない。
- 許可範囲は Vitest の計測設定、ルートのユニットテスト専用スクリプト・開発依存とそのロック項目、開発ルールの実行案内。既存のロック項目と各ワークスペースの実行時設定は固定する。既存の別作業の差分はレビュー対象外。
- `docs/`、`example/`、`packages/starlight-diff/`、`.gitignore`、`biome.json` の Git 管理・非無視ファイルから許可範囲を除外して固定した。相対パス順の JSON オブジェクト（パスから各内容 SHA-256 への対応）の SHA-256 は、前後とも63ファイルで `eabfbf880cf905eab3108ac83131b008fc8de9dfc39c11481ae4aaba93bb3fa6`。

| 対象 | 変更前 SHA-256 | レビュー対象 SHA-256 |
| --- | --- | --- |
| `package.json` | `a98286ccc4ca455bb98b2cd3ecc6eadbd3717e0138f760f6ccd0122275ae4052` | `4bf2870a2534deca15196b00a5dc4e8f467a3fe1c253951b463c21a4c4fac08e` |
| `package-lock.json` | `b3ea038f818691e292e5f7f8c1b89560c30bf43b75c9714a53f64318adaffe4d` | `3d739c10f2bd08ea71ba8b1e388c6c2ae12516c2ea565085ce887f9b5e83529f` |
| `packages/starlight-diff/vitest.config.ts` | `5b2c18e78517c5c5a70e1092a900916cf9fe048421c61e9b94297b4b996e39ba` | `369076427a0f0021d3c58421d649e444e0a592750da7d72e30c5fc1b88fc4089` |
| `docs/src/content/docs/ja/developer/rules/development.md` | `82a296a3a427ce3d1511f132d169e7395aefb1afa319545acbbc51400bfcf0aa` | `25b27c1f9b781de36b8985b02303dbecf6c59c8e416e18fa4a7baf7b3a9e4ddf` |

- Node.js 24.15.0、npm 11.12.1、Vitest 5.1.2。`npm test` は前後とも64件、`npm run check` は前後とも成功。
- E2E の既定ポート 43210 は既存の Astro プレビューが使用していた。前後とも同じ一時 Playwright 設定を使い、`ASTRO_PREVIEW_BACKGROUND=0 npm run test:e2e -- -c <一時設定>` で各16件成功。一時設定は既存設定を継承し、プレビュー起動を Astro のプログラム API と空きポート 61855 に差し替えた。テスト本体と既存サーバーは固定した。
- `npm run test:coverage` は64件成功。行79.14%、分岐69.24%。HTML の目次と個別ページを照合し、実装用 `.ts` 全8ファイルを確認した。未読み込みの `sidebar.ts` も0%で掲載され、テストファイル、型宣言、Astro テンプレートは計測対象外。テンプレートとブラウザー動作は E2E の観測結果を参照する。
- Vitest と V8 プロバイダーのロック値はともに5.1.2。追加されたロックエントリ7件はすべて開発用で、既存の依存解決は同一。隔離したコピーで `npm ci --ignore-scripts --no-audit --no-fund` 成功。レポートは既存の Git 除外パターンに一致する。

### 独立レビュー呼び出し

- `VITEST-COVERAGE-TEST` 1/3。新規 `quality-reviewer` に上記対象版・凍結版・比較元・検証記録を渡した。
- 呼び出し後の版照合で、E2E の入力に含まれる `docs/src/content/docs/ja/developer/design/line-diff-display.md` が別作業で更新されていた。固定集合の SHA-256 は `08f797b2c05a6d05fe390b5ded4054158dcecfe60d5d224766510c32d61145d7`。照合時にその1ファイルの比較元の内容を代入すると記録済みの集合ハッシュと一致し、計測設定の4ファイル・実装コード・Git インデックスに追加変更がないことを確認した。
- 書き戻しはせず、固定版不一致によりレビューを停止した。1回を消費、残り2回。ユニット、E2E、カバレッジの成功記録は検証時点の版に対応する。現在の文書版での再検証とテストライン再開について人間判断待ち。REV016 と全体ゲートは未完了。
- 停止時点の独立レビュアーの所見は P0 0件、P1 0件、P2 0件。REV009–REV012 は既存のケース・構成・アサーションを変更していないため対象外の見込み。REV013 は設定差分、HTML 全8ファイルと未読み込みの `sidebar.ts` の0%表示、実行案内と既存 E2E の観測方法を確認した。現行の固定版での回帰確認と判断は未確認のため、REV009–REV013 は未チェックのままとする。テスト修正後の失敗に対する原因判断の引き渡しは非適用。

### `npm run test` への統合と対象版の更新

- 人間からの追加指示「npm run testでcoverageもデフォルトでやるようにして」を R005 として反映した。前回の任意計測の要件は、この指示で標準実行時の計測に置き換わった。前回の停止履歴と消費1回を保持し、現行の文書版を基準に、追加枠なしで同じ単位の残り枠を使う。
- 比較元コミット、テストラインの対象と凍結範囲は上記のとおり。R005 の変更前と実施後の固定63ファイルの集合 SHA-256 はともに `08f797b2c05a6d05fe390b5ded4054158dcecfe60d5d224766510c32d61145d7`。

| 対象 | R005 変更前 SHA-256 | R005 実施後 SHA-256 |
| --- | --- | --- |
| `package.json` | `4bf2870a2534deca15196b00a5dc4e8f467a3fe1c253951b463c21a4c4fac08e` | `11e3de1ab83d8301ff774f011a91cff88ca750a5f32b3a4b321a64dac2c74a18` |
| `package-lock.json` | `3d739c10f2bd08ea71ba8b1e388c6c2ae12516c2ea565085ce887f9b5e83529f` | `3d739c10f2bd08ea71ba8b1e388c6c2ae12516c2ea565085ce887f9b5e83529f` |
| `packages/starlight-diff/vitest.config.ts` | `369076427a0f0021d3c58421d649e444e0a592750da7d72e30c5fc1b88fc4089` | `369076427a0f0021d3c58421d649e444e0a592750da7d72e30c5fc1b88fc4089` |
| `docs/src/content/docs/ja/developer/rules/development.md` | `25b27c1f9b781de36b8985b02303dbecf6c59c8e416e18fa4a7baf7b3a9e4ddf` | `32b86ed9fef601379ee13cc79ad2d45b70191e817d71c7d6da50e83ae2735c29` |

- `npm run test` は前後とも64件成功。実施後は追加引数なしで V8 レポートが出力され、行79.14%、分岐69.24%だった。HTML の更新時刻と全8ファイルの一覧、`sidebar.ts` が0%で掲載されることを確認した。R005 後の `npm run check` も成功。
- 現在の固定文書版で、前回と同じ空きポート用一時設定を使用した E2E は R005 の前後とも16件成功。検証用プレビューの停止と、既存プレビューが稼働を続けていることを確認した。
- `VITEST-COVERAGE-TEST` 2/3。現行版の対象・比較元・固定範囲・検証結果を、新規 `quality-reviewer` に渡す。
- 独立レビュー結果は P0 0件、P1 0件、P2 0件。REV009–REV012 は既存ケースの前提・操作・期待値、構造、ヘルパー、観測とアサーションに変更がなく対象外。REV013 は追加引数なしの `npm run test`、端末と HTML の集計、未実行行・分岐の個別表示、実装用 TypeScript 全8ファイルと `sidebar.ts` の0%表示、Astro テンプレートとブラウザー動作の E2E 検証を確認し適合。
- 前回の停止理由となった固定文書の差分は、今回の前後検証で同じ文書版を使用して解消した。レビュー後に対象4ファイル、固定63ファイル、Git インデックスのハッシュが呼び出し前と一致した。専用の修正・再確認や人間による指摘処理は非適用。
- テスト設定・開発依存と実行案内に範囲を限定したため、製品の設計・実装ラインの REV001–REV008、REV014–REV015 は対象外。実装とテストの現行組み合わせでユニット64件と E2E 16件が通過し、テストラインと全体ゲート（REV016）を完了とする。

### 出力先を Vitest の既定値に統一

- 人間からの追加指示「gitignoreも直せばシンプルになるんじゃね？」を R006 として反映した。`coverage.reportsDirectory` の上書きを外し、`.gitignore` の Vitest 出力除外と開発ルールを既定の `coverage/` に合わせた。
- 同じ比較元・テストラインの対象に `.gitignore` の Vitest 出力除外を加える。R006 の変更前に R005 完了時の変更・固定範囲のハッシュと一致することを確認したため、ユニット64件、空きポートでの E2E 16件、`npm run check` の成功記録をベースラインとして使用した。`.gitignore` を許可範囲に移した後の固定集合 SHA-256 は、変更前後とも62ファイルで `5d970932bb2af14e616c1e5fd6f01e51b9a62399a7cdaece0b2e5e2b01a91e5c`。

| 対象 | R006 変更前 SHA-256 | R006 実施後 SHA-256 |
| --- | --- | --- |
| `.gitignore` | `f78589c485820c2ec00288b76659f9c499eb26451962b5bdf6ba17399337c224` | `f81299f2b3591ae3f382ea4dc2651a9e5eadcfe94bd8e2db04d2a87691a76870` |
| `packages/starlight-diff/vitest.config.ts` | `369076427a0f0021d3c58421d649e444e0a592750da7d72e30c5fc1b88fc4089` | `4ae7005e22b2dfec278980c902d204f27e34965f1ef785e6ae4df59e001fe6aa` |
| `docs/src/content/docs/ja/developer/rules/development.md` | `32b86ed9fef601379ee13cc79ad2d45b70191e817d71c7d6da50e83ae2735c29` | `2704d44d779524388c2270a1a78242d461079dda26282a15c5e7b84d9867da00` |

- `package.json` と `package-lock.json` は R005 実施後の SHA-256 と一致した。前の出力先にあった生成済みのレポートは一時ディレクトリへ移動した。
- `npm run test` は64件成功。新規生成した `packages/starlight-diff/coverage/index.html` には実装用 TypeScript 全8件が掲載され、`sidebar.ts` は0%、全体は行79.14%、分岐69.24%だった。`git check-ignore -v` は `.gitignore` の `coverage/` に一致した。`npm run check` と `git diff --check` は成功。
- 同じ一時ポート設定での R006 後の E2E 初回は15件成功・1件失敗。外部 glob の `dev` ケースが本文 `After` を待つ `page.reload()` で `net::ERR_ABORTED` となり、期待値の評価前に終了した（`packages/starlight-diff/tests/line-diff.spec.ts:436`）。テスト・設定を変更せず再現有無を確認する。E2E fixture は独自の Git 除外設定を作る。既存の別の live-edit ケースでは、[過去の検証記録](../../bugs/glob-base-doc-path/test.md)に同じ再読み込みエラーの断続的な発生がある。
- 変更なしの同じコマンドと一時ポート設定で再実行し、全16件が成功した。初回はブラウザーの再読み込み段階で中断しており、同一版で結果が分かれた。今回の Vitest 出力設定は E2E で参照されず、期待値・テスト・製品コードはそのまま。エラーの原因は未特定。検証用プレビューの停止を確認した。
- `VITEST-COVERAGE-TEST` 3/3。R006 反映後の対象版、固定版、前後の検証、初回 E2E の失敗と同条件での再実行結果を、新規 `quality-reviewer` に渡す。
- 独立レビュアーは出力・Git 除外・案内の一致を確認し、観測した版について P0／P1／P2 各0件と回答した。初回 E2E の再読み込み失敗は、開発サーバーの更新と明示的な再読み込みの競合が原因候補。別の開発モードケースの先行記録があるが、このケースの R006 前の同エラーと初回トレースは未確認。
- レビュー呼び出し後の版照合で、E2E 入力の `docs/src/content/docs/ja/developer/design/line-diff-display.md` に別作業の更新を検出した。固定集合の SHA-256 は `ffecb13cde1d3ddb85e7fd7cd7c46420d306c934f621bcdf7d183598df3c3169` に変わった。変更対象のハッシュと Git インデックスは一致。検証結果とレビュアーの所見は観測時点の版の記録とし、現行版の承認には使わない。
- 固定版の不一致で停止。消費3回、残り0回。再開判断と追加枠の承認を待つ。REV013、REV016 および全体ゲートは未完了。
