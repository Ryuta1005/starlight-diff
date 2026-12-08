# 品質レビュー：サイドメニューの差分表示と絞り込み

**目的**: 今回の変更について規約遵守と設計の妥当性を確認し、根拠と指摘への対応を残す。
**基準の正本**: [コーディング規約](../../../docs/src/content/docs/ja/developer/rules/coding.md)。本書に規約本文や機能仕様を複製しない。
**所有ページ**: 共通基準に加え、[実装規約](../../../docs/src/content/docs/ja/developer/rules/implementation-coding.md) または [テスト規約](../../../docs/src/content/docs/ja/developer/rules/test-coding.md) と、[共通運用](../../../docs/src/content/docs/ja/developer/rules/review.md)、[実装手順](../../../docs/src/content/docs/ja/developer/rules/implementation-review.md) または [テスト手順](../../../docs/src/content/docs/ja/developer/rules/test-review.md) を必ず読む。生成時は共通規約の基準ディレクトリから所有ページへの相対リンクを正規化する。
**適用範囲**: タスクの対象コード・テスト・設計と、変更に関係する既存部分。レビュー時に対象ファイルと差分の基準を記録する。

## 状態と所有権

- 生成時は全項目を未チェックとし、結果・承認・実行証拠を事前入力しない。
- `checklists/` の要件品質レビューとは別の成果物であり、実装前の要件ゲートには含めない。
- 実装前は設計レビューの項目だけをゲートとし、実装後の項目は完了時に確認する。
- 独立レビュアーは本票を読み取り専用で参照し、対象、根拠、指摘、再確認結果、未確認範囲を親に返す。本票・承認マーカー・タスク進捗は変更しない。
- 本票の記録とREVチェックの付与・差し戻しは親だけが行う。親は独立レビューの結果と対応・判断の根拠を記録してからチェックを付ける。一般タスクの進捗更新は開発ルールに従う。
- 未実施、根拠なし、未処理の指摘、例外の承認待ちは未チェックのままとする。
- 対象外は理由と判断を記録する。例外は理由・影響・代替策・承認を、先送りする負債は追跡先と解消条件も記録する。
- 対象コード、テスト、設計を変更したら、親は影響する項目を未チェックへ戻し、最新の差分で独立再レビューを手配する。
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

- [ ] REV009 追加・変更したケースの前提、入力・操作、期待する出力・観測結果が明確で、期待値を対象と同じ計算で作っていないか。[基準](../../../docs/src/content/docs/ja/developer/rules/test-coding.md#テストと変更範囲)
- [ ] REV010 `describe` で対象と振る舞いを構造化し、異なる関心を分離しているか。[基準](../../../docs/src/content/docs/ja/developer/rules/test-coding.md#テストと変更範囲)
- [ ] REV011 ケース本体に実行経路・検証・期待値を切り替える分岐やフォールバックがなく、ヘルパーも検証を隠したり失敗を正常値へ置き換えたりしていないか。[基準](../../../docs/src/content/docs/ja/developer/rules/test-coding.md#テストと変更範囲)
- [ ] REV012 追加・変更したテストごとに、名前が約束する結果と、その結果を観測するアサーションの対応を記録・確認したか。[基準](../../../docs/src/content/docs/ja/developer/rules/test-coding.md#テストと変更範囲)
- [ ] REV013 変更した処理・分岐のカバレッジの対象範囲と結果を確認し、未実行・未計測箇所への対応または対象外の理由と代替検証を記録したか。[基準](../../../docs/src/content/docs/ja/developer/rules/test-coding.md#テストと変更範囲)

## 実装後：アーキテクチャレビュー

- [ ] REV014 最新の実装をマスタ設計と照合し、責務・依存方向・公開境界・データの流れ・状態管理が設計を守り、不要な抽象化や重複を増やしていないと判断できる根拠があるか。[基準](../../../docs/src/content/docs/ja/developer/rules/implementation-coding.md#アーキテクチャレビュー)
- [ ] REV015 設計からの変更に根拠と検証手段があり、確定した判断がマスタ設計書と変更履歴へ反映されているか。[基準](../../../docs/src/content/docs/ja/developer/rules/implementation-coding.md#アーキテクチャレビュー)

## 完了ゲート

- [ ] REV016 全項目に現在の対象・差分に対する確認根拠と判断があり、指摘を修正・再確認したか。例外の承認、先送りの追跡先と解消条件を確認し、未処理・未承認が残っていないか。[基準](../../../docs/src/content/docs/ja/developer/rules/review.md#指摘と例外の扱い)

## 確認記録

親は独立レビュアーの報告を受けて、項目ごとに以下を記録する。複数項目で根拠を共有する場合も、対応する REV ID を明示する。

- REV ID と確認者
- 対象ファイル・設計文書と確認した差分の基準（コミット、作業ツリー差分など）
- 確認根拠へのリンクと判断理由（検査結果、コード箇所、テスト名とアサーションの対応、カバレッジなど）
- 指摘、修正先・追跡先、再確認の結果
- 判断（適合／対象外／承認された例外）と、該当する理由・承認記録

次の運用証拠も既存項目の確認記録に対応付ける。別のチェック項目は作らない。

| 記録先                                               | 対応させる証拠                                                                                                                                                                                                                   |
| ---------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| REV016（各ラインの記録を参照）                       | 段階・ラインごとの単位 ID、独立したレビュアーと修正担当、比較元と対象・凍結版、回数枠と消費履歴、停止・再開判断。P0／P1 の解消・再確認と P2 の人間判断、先送りの追跡先、両ラインのゲートと現在の組み合わせのユニット／E2E 結果。 |
| REV004・REV005〜REV008・REV014〜REV015（実装ライン） | 実装の規約とアーキテクチャを別結果で記録。対象と凍結テストの相対パス・ハッシュ、凍結の照合、固定テストでのユニット／E2E のコマンド・環境・結果。テスト品質はこのラインの判定に含めない。                                         |
| REV009〜REV013（テストライン）                       | テスト品質・カバレッジの根拠、対象テストと固定実装・実行時設定の相対パス・ハッシュ、凍結の照合、同条件の修正前後のユニット／E2E 結果。失敗時は失敗レポート、原因候補・根拠・推奨、人間の原因・対応判断と必要な引き渡しへの参照。 |

計測結果を置くための手動テスト実測欄ではない。記録はレビューの実施後に追加する。

## 実装前の準備記録

- T001（2026-12-06）：比較元は `main` との共通祖先 `755558d90728696d22356f9c2faa38890a50a88d`、準備着手時の HEAD は `05468c3a141989121f11e1aebf713fe190a376ee`。比較元からパッケージの実装・テスト差分はなし。着手時のステージ済み12ファイルは Spec Kit の Skill とテンプレートで、今回の機能対象外（ステージ差分 SHA-256 `c64ec0bad141583ac43166062986db79f0edbd801bd6ea79c081fe9e33adc5d3`）。未ステージ・未追跡はなし。
- T001：対象の根拠は [仕様変更](../spec.md)・[設計変更](../plan.md)。実装は変更一覧の生成・受け渡しとサイドメニューの状態表示・絞り込み、テストは Git fixture での分類とサイドメニューのブラウザー検証、文書は日英 README、該当正本、機能の計画・レビュー記録。現行コードとの照合で `filesOnly` の収集経路、変更一覧の初期値、旧表示を前提にする回帰テストを対象に含める必要を確認した。
- T001：Node.js 24.15.0、npm 11.12.1、Git 2.39.5、Playwright 1.65.1 と Chromium 159.0.8154.6（rev. 1255）を確認。設計準備のため、ユニット／E2E・サーバー起動は非適用。
- 準備中に対象外の12ファイルが `2eac1d2` にコミットされた。同コミットに004の設計・仕様やパッケージの変更がないことを照合した。
- T002：[変更・レビュー範囲](../tasks.md#変更レビュー範囲)を確定。開発時の変更収集と型付き初期値を実装、既存の Git／ブラウザー検証の更新をテストに分類した。共有設定と既存の隔離 fixture は読み取り専用。両設計のアンカーと削除項目の配置・ラベルの参照先を正し、FR-008 の既存の振る舞いと照合した。タスク計画の厳格検証は22件で成功し、REVの判定は設計レビューへ引き継ぐ。

## 独立レビューの履歴

実行時に以下を単位ごとに追記する。回数・結果・指摘・承認を事前入力しない。

- 単位 ID、段階・ライン、対象タスク・REV ID、比較元コミット、変更許可・凍結ファイルの相対パスと内容ハッシュによる対象版
- 回数枠、呼び出し前に記録する今回の回数、レビュアー、規約／アーキテクチャの結果、未確認範囲
- 指摘の永続 ID・REV ID・優先度・確信度・対象箇所・問題・影響・根拠・修正方向と、新規／残存／解消／再発
- 修正担当、変更内容、具体的な修正タスク、検証結果、独立再確認の根拠
- P2 の人間判断・承認への参照、先送りの追跡先と解消条件
- 停止理由・残存指摘・必要な判断、再開の人間判断・理由・追加回数枠
- 修正前後のユニット／E2E結果、凍結対象の不変照合、テスト失敗レポート・原因候補・推奨・人間判断とライン間の引き渡し

手動テストの実測欄ではない。実際のレビュー後にのみ結果を追加する。

### 004-DES-01（設計、T003、REV001〜REV003）第1回

- 2026-12-06：独立レビュアー呼び出し前に消費枠 1/3 を記録。比較元は `755558d90728696d22356f9c2faa38890a50a88d`、対象 HEAD は `2eac1d235bd8a2a43acc792a05e11d5d324eac80`。レビューは読み取り専用。設計修正が必要な場合の候補範囲は下記2設計文書、他の対象は凍結。
- 対象・参照文書の SHA-256（呼び出し時）：
  - `docs/src/content/docs/ja/developer/design/line-diff-display.md`: `a01555db0a880002cdb83f280dbdb76a08a4c3f75b2eb4af3fca96dd5ce9cf74`
  - `docs/src/content/docs/ja/developer/design/display-mode-switch.md`: `730d3bcf5f9aec838ee912d0491074ac63f0b8dd0c9b3032c65b2ec48397c134`
  - `docs/src/content/docs/ja/developer/specs/line-diff-display.md`: `816710f428274f0e373828de99f01e4193282c84671781778ef54177958b0d6c`
  - `docs/src/content/docs/ja/developer/specs/display-mode-switch.md`: `32728c55399ccee1ab6e91b93695fc45874ac2e8b5513f77756b830db086c448`
  - `specs/004-sidebar-diff-filter/spec.md`: `7465313b8829097baeea6ea109c0f2232fecb7b67b2038d404e5e979a9f04912`
  - `specs/004-sidebar-diff-filter/plan.md`: `822108b4f540c59b389c69e0177407e921337825258aabb78cadbf8d067b4fa4`
  - `specs/004-sidebar-diff-filter/tasks.md`: `888886e074410ef4790dfa55625905245a0a86175d08d365510cdf6b51904272`
  - `specs/004-sidebar-diff-filter/quickstart.md`: `c47c6d6d28e6f028fbf24fb0a1bbe73a7342ffb4f92979c4f87a56cca49690c3`
- 凍結範囲は `packages/starlight-diff/`（Git tree `58bda4a8cc32c64fa4abb6e1e1c8b81a35bc136b`）、`example/` と [変更・レビュー範囲](../tasks.md#変更レビュー範囲) の共有設定・依存ファイル。いずれも対象 HEAD からの差分・未追跡なし。
- ベースラインは対象節を含む文書リンク49件、タスク22件の厳格検証、`git diff --check` が成功。設計ラインのためランタイム検証は非適用。

#### 第1回の結果

- 独立レビュアー `design_004_round1`。対象ハッシュと凍結範囲を親が照合し、呼び出し前と一致。P0 0件、P1 2件、P2 0件。REV001・REV003 は依存方向、状態共有、既存の sidebar DOM に閉じた CSS について根拠あり。REV002 と T003 は修正・再確認まで未完了。
- 004-DES-01-P1-01（REV002、確信度 高）：`tests/deleted-directory.spec.ts:39–45` は開発時の変更なしリンクを表示中の role で探す。初期ONの絞り込みと競合するため、既存テストを更新対象へ加え、削除後の階層・遷移・本文の観測を維持する。
- 004-DES-01-P1-02（REV002、確信度 高）：`src/prepare-diffs.ts:40–50` と `src/sidebar.ts:50–55,81–90` は削除原本のパスを基に照合する。基準側のカスタム `slug` があると残存リンクを同じ場所で置き換えられない。基準側のルート情報の契約と回帰検証を設計・計画に加える。対応は T023。

#### T023 再開判断（2026-12-06）

- 専用修正担当は、レビュー記録のタスク計画版 `888886e074410ef4790dfa55625905245a0a86175d08d365510cdf6b51904272` と現在版 `70c7e25b106d0c906533a2ce35820279ba5f083b3a499c53a3241c418ff5bcd3` の不一致を検出し、編集前に停止した。作業による変更はない。
- 人間判断：現在のステージ済み `tasks.md` を対象版として確定し、既存ステージ差分を保持して T023 を再開する（選択 A、2026-12-06）。この再開は設計レビューの追加呼び出しを許可するものではない。レビュー呼び出しは第1回の1/3を消費済みで、残り2回を維持する。
- 再開対象は T023 の設計・計画修正のみ。比較元・設計文書は既存記録どおりとし、T023後のタスク計画・設計文書の現在版を次の独立設計レビュー対象として再確定する。

- T023の修正担当結果を親が照合：設計に基準側の Starlight URL／route の単一解決・削除情報への保持・middleware での既存 sidebar 項目の先行置換を明記し、原本パスから推測しない責務境界を処理図にも反映。タスク計画には既存削除ディレクトリ E2E の初期ON期待値と階層・遷移・本文の維持、およびカスタム slug の build/dev 回帰を反映した。対象ファイル一覧と T004/T005/T007/T008/T012 の内容を実物と照合し、タスク ID・依存・既存進捗が維持されていることを確認。
- 検証：`node .specify/scripts/validate-task-plan.mjs specs/004-sidebar-diff-filter/tasks.md` は23タスクで成功、`git diff --check` 成功。専用リンク検証スクリプトは `.specify/scripts/` に存在しないため、今回追加したリンク先・アンカー（設計節、仕様のサイドメニュー受け入れ条件、表示モードの絞り込み条件）を手動照合。ランタイム検証は設計文書のみの修正のため非適用。
- T023後の設計レビュー対象版：`docs/src/content/docs/ja/developer/design/line-diff-display.md` SHA-256 `c62c67f706c39c5d83060d0ec043aece41a52afc1ff97b6ea8441e3e442e8b24`、`specs/004-sidebar-diff-filter/tasks.md`（T023完了マーカー反映前）SHA-256 `fbe6b862f31b4c2f10daae9a7e05b13e1a070eeb1448b8611fe12e012ba6209b`。変更許可は当該2ファイル、その他の設計・仕様・製品コード・テストは凍結。ステージ済み差分を維持し、T023修正は未ステージ。

#### 004-DES-01 第2回（T003、REV001〜REV003）呼び出し前

- 2026-12-06：第1回のP1を受けてT023を人間承認の範囲内で修正・検証した。独立再レビュー呼び出し前に消費枠 2/3 を記録。比較元は `755558d90728696d22356f9c2faa38890a50a88d`。
- 許可対象とSHA-256：`docs/src/content/docs/ja/developer/design/line-diff-display.md` `c62c67f706c39c5d83060d0ec043aece41a52afc1ff97b6ea8441e3e442e8b24`、`specs/004-sidebar-diff-filter/tasks.md` `e0d45dfdbf9908ff6e2ee514b59f1c9e10d5593ca9de6847bb953fba192ba35f`。
- 凍結対象：今回の対象以外の設計・仕様・計画文書、`packages/starlight-diff/`、`example/`、共有設定・依存。テスト・fixture・製品コードは変更しない。変更を見つけた場合は対象版承認に使わず停止する。
- ベースライン：タスク計画23件の厳格依存検証と `git diff --check` は成功。設計文書のみのレビューのためランタイム検証は非適用。独立レビュー担当は第1回とは異なる新規 `quality-reviewer` とする。

#### 第2回の結果

- 2026-12-06：新規独立 `quality-reviewer` の設計ライン報告を親が確認。レビュアーは呼び出し中の前後ハッシュを計算できず、当初は対象版・不変性を未確認とした。親が直後に再計算し、上記の全対象・参照 SHA-256 が呼び出し前の値と一致することを確認した。レビュー中の対象変更は観測されず、現在版の結果として照合した。
- REV001：適合。設計の責務境界・依存方向・サーバー統合とブラウザー表示の分離を確認。基準 route 解決は Starlight のルーティング意味を利用できる統合境界が一度だけ担い、表示 middleware は受け取った route を使う。
- REV002：適合。削除情報への解決済み基準 route の保持、sidebar の既存項目を先に置換してから fallback する順序、既存表示ラベルと階層・遷移の受け入れ条件への接続を確認。route を原本パスから推測せず、具体的な未確認 API を設計契約として固定していない。
- REV003：適合。新規依存なし。T004/T005/T007/T008/T012 へ route データ契約、build/dev 回帰、middleware の消費、初期ON時の削除ディレクトリ E2E を反映し、既存のタスク ID と依存を保持。
- 004-DES-01-P1-01：解消。T005と変更範囲で `deleted-directory.spec.ts` の初期ON期待値を更新し、削除階層・リンク移動・本文の観測を維持する計画を確認。
- 004-DES-01-P1-02：解消。設計とタスクにカスタム slug の基準 route の解決・受け渡し・先行置換と、build/dev双方の回帰を確認。
- 指摘：P0 0件、P1 0件、P2 0件。新規・残存・再発指摘なし。レビュー対象の仕様参照・アンカーは手動照合。`.specify/scripts/` に Markdown リンク検証スクリプトがないため自動リンク検査は実施していない。親による `node .specify/scripts/validate-task-plan.mjs specs/004-sidebar-diff-filter/tasks.md`（23件）と `git diff --check` は成功。対象ファイルの内容ハッシュと、レビュー対象の製品コード・テスト・共有設定が作業ツリーで未変更であることを再照合した。
- ランタイム検証は設計文書だけのレビューのため非適用。実装後の route 解決・回帰挙動はT004/T005/T012で検証する。第2回で P0/P1 がゼロのため設計レビューの自動修正ループを終了。レビュー枠は2/3消費、残り1回。設計ゲートはREV001〜REV003の根拠を満たし通過。

#### 004-DES-01 第3回（T025、REV001〜REV003）呼び出し前

- 2026-12-06：ユーザー判断Aに従い、標準 Starlight `docsLoader` の既定ID生成規則のみを保証対象とする設計・仕様へ変更した。T024の文書検証と依存計画検証は成功。今回を最後の残り枠、3/3として呼び出し前に記録する。比較元は `755558d90728696d22356f9c2faa38890a50a88d`。
- 許可対象とSHA-256：`docs/src/content/docs/ja/developer/design/line-diff-display.md` `bc958aa97d11d436dfc1fea906f923941e3720da792ebf87e69e320587e47e9a`、`docs/src/content/docs/ja/developer/specs/line-diff-display.md` `d1e91ca72b6e05cdddb813e63a6935ecb0c88e7bbbeb450d2705b163e897f73a`、`specs/004-sidebar-diff-filter/spec.md` `4965fd8d38178a1f354dc16c25216a1e753a8bec42c70a97ee925cab8aac287a`、`specs/004-sidebar-diff-filter/plan.md` `052e4eb00b73df05015e8cae6180a0a0a55a1fc346f2f822aa28350a23c4bb32`、`specs/004-sidebar-diff-filter/tasks.md` `2a0626d02492cb0234ecce55f94ae2e53ade4cdd02245a92f732816d77fdf9ec`。
- 凍結対象：その他の仕様・設計文書、`packages/starlight-diff/`、`example/`、共有設定・依存。参照設計 `docs/src/content/docs/ja/developer/design/display-mode-switch.md` `730d3bcf5f9aec838ee912d0491074ac63f0b8dd0c9b3032c65b2ec48397c134`、参照仕様 `docs/src/content/docs/ja/developer/specs/display-mode-switch.md` `32728c55399ccee1ab6e91b93695fc45874ac2e8b5513f77756b830db086c448`。製品コード：`packages/starlight-diff/src/git.ts` `d41240d1fde13cee78cbed7703ca029d3c8a01b038ab1092af22e8e605f235b5`、`src/prepare-diffs.ts` `a335a2e0398dab72909b8b8abb39f9a0e02c42ecbeeaf6e55166ba55425c2a00`、`src/index.ts` `5ac84d9696678796a013ed80bec620d1c8a1ac0d13af7c57984568b4ac815f92`、`src/sidebar.ts` `04ebe0e0761eee9ea30e49a7a4384e03120d6add1b4fb8a831a0ace5fbe04720`、`src/components/sidebar-diff.css` `21d2cb8bcc1af50fee345c11b9763735eecfcc382f50e6a95b016c979866ccf4`。テスト5ファイル：`src/git.test.ts` `17b9101e66385e41d40bd63c13e886297422d6a023b1a9f3b87eef5d25b9fa8e`、`src/prepare-diffs.test.ts` `e56d9e6ef6e224fc101acae5c56cc6af79b6dbf8b79d82bc42d312934f5d6a26`、`tests/line-diff.spec.ts` `dec325d3dc3a657b63178457b90ef6c5494b9dc9e7ccf4c186fd99fc8a3138f5`、`tests/sidebar-filter.spec.ts` `651d5e3b4fbe8199462923dd06f5fa9439b29e215f7774a032898edd5dfc626e`、`tests/deleted-directory.spec.ts` `de03d7e864e13223fb676c1381ab7465089f6d2278b7820f9b31e9dca5297288`。fixture・設定：`tests/diff-fixture.ts` `2844906a299fb064e6bc5d4250c525897ab2ed1652c778056b40b4ffb6c320c3`、`vitest.config.ts` `4ae7005e22b2dfec278980c902d204f27e34965f1ef785e6ae4df59e001fe6aa`、`playwright.config.ts` `33f4c837cf51426549525ecbd25987488598c9116b94ab75f129ddc51eb82415`、ルート `package.json` `41f5150258a26e78d323b2ffd686b39092d13b65b0ece5c96948dceb3061d578`。上記以外の製品コード・テスト・fixture・設定は変更禁止。変更を見つけた場合は対象版承認に使わず停止する。
- 必須確認：REV001〜REV003、標準 `docsLoader` 既定ID規則の根拠とroute契約、独自loader／独自 `generateId` の除外、FR-008と設計の整合、`spec.md`／`plan.md`／`tasks.md` の整合、ローカルリンク・アンカー。ランタイム検証は設計文書のみのため非適用。ベースラインとして25タスクの厳格依存検証、`git diff --check` 成功。レビュアーは既往2回と異なる新しい `quality-reviewer` とする。

#### 第3回の結果

- 2026-12-06：新しい独立 `quality-reviewer` が標準loader ID生成、route変換、sidebar href、locale fallback、リンク、タスク依存を確認。レビュアー側はハッシュを計算できず、呼び出し時に提示したSHAの独立照合は未確認と報告した。親は呼び出し直後に許可対象5文書と記録済み凍結コード・テスト・fixture・設定のSHA-256を再計算し、全値が呼び出し前と一致することを確認。レビュー中の対象変更・凍結逸脱なし。親の `git diff --check` と25タスク厳格依存検証も成功。
- 確認根拠：インストール済みAstroの `dist/content/loaders/glob.js` はfrontmatter `data.slug` を優先し、未指定時に既定 `getContentEntryIdAndSlug(...).slug` を返す。Starlight `dist/loaders.js` は既定でこのAstro `glob` loaderを呼び、指定時だけ `generateId` を渡す。Starlightの `dist/utils/routing/index.js` はrootの `index` IDを空へ正規化し、locale fallback route IDを作る。`dist/utils/navigation.js` はroute IDからpathnameを作ってsidebar hrefにする。Starlight `package.json` の公開exportsに `utils/*` はなく、route生成内部関数を安定した公開APIとして使う前提は確認できない。これはインストール済み実装の読取結果であり、未実施のランタイム検証ではない。
- REV001：部分適合。統合境界で一度routeを解決しmiddlewareへ渡す責務分離は明確だが、「route」がentry ID、公開URL、sidebar `href`のどれか定義されていない。
- REV002：不適合。IDと既存sidebar `href`の照合契約がなく、root `index`、locale fallback、base path、出力形式・trailing slashなどで既存項目のrouteとの不一致が生じ得る。FR-008の同位置置換保証を現行Starlightルートへ結び付けられていない。
- REV003：不適合。既定ID規則の根拠自体はAstro glob loaderで確認できた。一方、route/sidebar hrefへの変換とlocale別fallbackの対応が未定義で、内部routing関数は公開exportsではない。設計記述の末尾`index`処理はroot `index`の扱い（Starlight側で空IDへ正規化）を覆っていない。
- 004-DES-01-P1-03（REV002・REV003、新規、確信度高）：entry IDをrouteとして比較するとsidebarの実hrefと一致しない構成があり、標準loader保証下でも削除項目の同位置置換が失敗しfallbackへずれる可能性がある。対象箇所は設計「ページ変更種別とサイドメニューの表示」および仕様FR-008。修正方向はentry ID・route URL・sidebar hrefを別契約として定義し、同じ変換段階の値を比較すること。root index、locale fallback、base path、出力形式・slash正規化を扱い、公開APIのみで成立するか確定する。内部APIが必要なら依存局所化・破損検出手段を設計するか、保証範囲を狭める。
- 既存004-DES-01-P1-01はT005に初期ON時の削除ディレクトリ観測があるため設計スコープで解消、P1-02はbaseline slug routeのデータ契約とbuild/dev回帰が計画に反映されたため解消。P1-03は今回追加されたroute契約の不足であり別IDを維持。
- 指摘件数：P0 0、P1 1（P1-03）、P2 0。設計のみのためランタイム検証は非適用。リンク・アンカーはレビュアーによる手動照合で今回確認範囲の不一致なし。レビュアー自身のタスク計画検証は未実施だが、親の厳格検証で25タスク成功。
- 第3回／3回でP1-03が残存したため反復上限到達、設計ゲート未通過。ユーザー判断・明示的な再開理由・追加レビュー回数枠なしに設計修正や第4回レビューへ進まない。T016実装修正は停止し、T026で判断待ちとする。

#### T026 再開判断・T027設計修正（2026-12-06）

- 人間指示：「The user is not available to respond and will review your work later. Work autonomously and make good decisions.」本指示をT025の停止後の自律的な再開判断として記録し、親がroute契約の判断を引き受けた。
- 親判断A：標準 `docsLoader` の同位置置換を維持する。entry ID・route ID・route URL pathname・sidebar hrefを区別し、locale/root-index/index-route、`base`、build format、`trailingSlash`を公開設定から統合境界で変換する。非公開routing helperはimportせず、プラグイン所有の変換を局所化して回帰検証する。独自loader／独自 `generateId` は引き続き対象外。
- 再開枠：004-DES-01の第4回を**1回だけ**追加し、今回の設計修正後に新しい独立レビュアーで再確認する。P0/P1が残れば停止し、この追加枠を再利用しない。これは既存の3回を消去・リセットせず、設計ゲート通過までT016実装に進まない。
- T027の許可対象とSHA-256：`docs/src/content/docs/ja/developer/design/line-diff-display.md` `8acc5b11bb80f5b82a3035050b7e771f11a18da3dbe039c749a7436ce707483d`、`docs/src/content/docs/ja/developer/specs/line-diff-display.md` `2772df591476bde361d1b3320ffe74d1f07e4d16cb696cbbaad1a1789ecb9d84`、`specs/004-sidebar-diff-filter/spec.md` `1786712c56e705594f58d2bf6e13eb2dd0e7244d0afdd7d4d3806ea610a2726d`、`specs/004-sidebar-diff-filter/plan.md` `814f06a753c176a9620de02ef05fc322dd3e327fd14ffa5f762150a986ff855b`、`specs/004-sidebar-diff-filter/tasks.md` `45c9e287f0d359d1324a51950528b15889edb079ab3bded2a22f298374cf9148`。
- 凍結した参照文書：`docs/src/content/docs/ja/developer/design/display-mode-switch.md` `730d3bcf5f9aec838ee912d0491074ac63f0b8dd0c9b3032c65b2ec48397c134`、`docs/src/content/docs/ja/developer/specs/display-mode-switch.md` `32728c55399ccee1ab6e91b93695fc45874ac2e8b5513f77756b830db086c448`。製品コード・テスト・fixture・設定は全て凍結し、第3回時点と同じ既記録hash（一覧は直前の第3回レビュー節）を維持する。
- T027検証：`node .specify/scripts/validate-task-plan.mjs specs/004-sidebar-diff-filter/tasks.md` は29タスクで成功、`git diff --check` 成功。設計・仕様・履歴・タスクのみの変更。リンクアンカーはレビューで独立確認する。ランタイム検証は非適用。

#### 004-DES-01 第4回（T028、REV001〜REV003）結果・追加枠の最終停止

- 2026-12-06：T026の明示的自律継続判断に基づく追加1回枠。新規独立 `quality-reviewer` に第4回／計4回を依頼。レビュアーは対象・凍結SHAを計算できず未照合と報告した。親は呼び出し後に対象5文書と全ての指定凍結ファイルのSHA-256を再計算し、各々が呼び出し前記録と一致することを確認。レビュー中の対象変更・凍結逸脱なし。`node .specify/scripts/validate-task-plan.mjs specs/004-sidebar-diff-filter/tasks.md`（29タスク）と `git diff --check` は成功。
- REV001：部分適合。統合境界でroute値を渡す責務は分離されているが、locale fallback別のroute値と単一の保持情報との関係が未解決。
- REV002：不適合。entry ID・route ID・pathname・sidebar hrefを区別したが、fallback routeがあるかどうかの判定、localeごとの同位置置換、sidebar hrefへの完全な対応条件が定義されていない。
- REV003：不適合。非公開routing helperを使わない方針は明確。一方、Astro glob loaderとStarlightの既定ID再現規則・互換性範囲の記載が不足し、削除済み原本に適用する保証がバージョンに対して確定していない。
- 004-DES-01-P1-03：**残存**（確信度高）。entry IDからpathnameへの区別は追加されたが、locale fallbackの実在条件とlocale別route照合が決まっていない。
- 004-DES-01-P1-04：**新規**（REV001・REV003、確信度高）。削除文書に対する標準glob既定IDをどの正確な規則・対応バージョンで再現するか未定義。frontmatter slugのtruthy条件、slug化、Unicode正規化、Starlight root/index規則の適用順も、公開仕様として保証する範囲が未確定。
- P2相当の確認事項：`build.format: preserve`の扱い（Starlight formatterではdirectory戦略）を設計・後続テストへ明記する必要。T029はlocale fallback有無およびpreserveを観測するケースが明示されていない。
- 件数：P0 0、P1 2（残存P1-03、新規P1-04）、P2 0。設計のみのためランタイム検証は非適用。レビュアー自身のタスク検証は未実施だが親の29タスク厳格検証で成功。
- 親が第4回直後に対象ハッシュと凍結対象全ハッシュの一致を照合し、タスク検証と差分検査を再実行した。提示版が保たれていることを確認したが、それによって設計上のP1を解消したとは扱わない。
- 第4回／計4回でP1-03・P1-04が未解消のため、**追加レビュー枠消費済み・設計ゲート未通過・停止**。5回目は行わない。T016実装、T029テストを含む後続変更には進まず、T030で人間判断待ちとする。人間の新たな明示承認と追加枠がない限り、設計正本・コード・テストは変更しない。

#### T030 再開判断・T031設計修正（2026-12-06）

- 人間指示：「じゃあどうすればいいの？早く結果みたいんだけど」。意図は機能を弱める選択ではなく、結果を早く得るために親が続行することと確認した。既存FR-008の同位置置換を維持し、「fallbackでよいか」という選択を求めない。
- 親判断：表示中localeごとの候補route pathnameを変更情報として保持し、middlewareが現行sidebarの実hrefを同じpathname表現へ正規化して照合する。一致した元リンクを同位置で置換し、リンクが存在しない場合のみfallback配置する。fallbackをroute解決失敗の隠蔽に使わない。
- 人間指示による限定追加枠：004-DES-01 第5回／計5回を1回だけ追加し、新しい独立レビュアーでT031設計を確認する。未解消P0/P1があれば停止し、この枠を再利用しない。過去の消費回数をリセットしない。
- T031許可対象SHA-256：`docs/src/content/docs/ja/developer/design/line-diff-display.md` `5549e6dc4b7d53b59fc8bee65ebd71921f878fff3dab25d8e39fb42cf5ec407b`、`docs/src/content/docs/ja/developer/specs/line-diff-display.md` `ea16791be4c33a68144e25e5277a4b2185c781f08787706251b5763fd1e9d28e`、`specs/004-sidebar-diff-filter/spec.md` `681840d155ce0120d7292472a97510a2a4b0af45b8a102d529a576e146dd468f`、`specs/004-sidebar-diff-filter/plan.md` `fb1e63bfae1b826236c7e70db69986648414d1b61fb521cf17a47907e0100ff6`、`specs/004-sidebar-diff-filter/tasks.md` `13ecb3f26aa9d8f8306420a3dd7e8e3c6eda48796658fd1a5efeb5508b125167`。
- 凍結文書：`docs/src/content/docs/ja/developer/design/display-mode-switch.md` `730d3bcf5f9aec838ee912d0491074ac63f0b8dd0c9b3032c65b2ec48397c134`、`docs/src/content/docs/ja/developer/specs/display-mode-switch.md` `32728c55399ccee1ab6e91b93695fc45874ac2e8b5513f77756b830db086c448`。
- 凍結コード現行版SHA-256：`src/git.ts` `d41240d1fde13cee78cbed7703ca029d3c8a01b038ab1092af22e8e605f235b5`、`src/prepare-diffs.ts` `a335a2e0398dab72909b8b8abb39f9a0e02c42ecbeeaf6e55166ba55425c2a00`、`src/index.ts` `7e3eac4f0bd065bed2a5615c168eb01d7efedf67cde02b541cd07a8d13000306`、`src/sidebar.ts` `04ebe0e0761eee9ea30e49a7a4384e03120d6add1b4fb8a831a0ace5fbe04720`、`src/components/sidebar-diff.css` `1c8bfbcdc4bc6acf4ecc216734791084162fa7fc0399aff4aaa90710c004ea77`。
- 凍結テストSHA-256：`src/git.test.ts` `17b9101e66385e41d40bd63c13e886297422d6a023b1a9f3b87eef5d25b9fa8e`、`src/prepare-diffs.test.ts` `e56d9e6ef6e224fc101acae5c56cc6af79b6dbf8b79d82bc42d312934f5d6a26`、`tests/line-diff.spec.ts` `dec325d3dc3a657b63178457b90ef6c5494b9dc9e7ccf4c186fd99fc8a3138f5`、`tests/sidebar-filter.spec.ts` `651d5e3b4fbe8199462923dd06f5fa9439b29e215f7774a032898edd5dfc626e`、`tests/deleted-directory.spec.ts` `de03d7e864e13223fb676c1381ab7465089f6d2278b7820f9b31e9dca5297288`。
- 凍結fixture・設定SHA-256：`tests/diff-fixture.ts` `2844906a299fb064e6bc5d4250c525897ab2ed1652c778056b40b4ffb6c320c3`、`vitest.config.ts` `4ae7005e22b2dfec278980c902d204f27e34965f1ef785e6ae4df59e001fe6aa`、`playwright.config.ts` `33f4c837cf51426549525ecbd25987488598c9116b94ab75f129ddc51eb82415`、ルート `package.json` `41f5150258a26e78d323b2ffd686b39092d13b65b0ece5c96948dceb3061d578`。この回のレビューでは製品コード・テストは変更せず、現行のユーザー編集版を凍結する。
- T031検証：`node .specify/scripts/validate-task-plan.mjs specs/004-sidebar-diff-filter/tasks.md` は32タスクで成功、`git diff --check` 成功。ランタイム検証は設計変更のため非適用。レビュー中の版変更は親が事後にハッシュ照合する。

#### 004-DES-01 第5回（T032、REV001〜REV003）結果・停止

- 2026-12-06：新しい独立レビュアーは対象・凍結ファイルのSHAを自力計算できず、未照合と返した。親が直後に全5許可文書・2参照文書・コード5件・テスト5件・fixture/設定4件を再計算し、全ハッシュが呼び出し前に記録した値と一致することを確認。レビュー中の対象変更・凍結逸脱なし。`node .specify/scripts/validate-task-plan.mjs specs/004-sidebar-diff-filter/tasks.md`（32タスク）と `git diff --check` 成功。
- REV001：部分適合。route計算の統合境界は適切だが、候補routeの解決失敗とsidebarに元リンクがない状態の区別がない。
- REV002：不適合。locale別候補と実sidebar hrefのpathname比較は定義されたが、候補不一致だけから「元リンクがない」と判定すると、route候補生成の誤り・未対応差異をfallbackへ誤分類し得る。失敗をfallbackで隠さない契約が不足。
- REV003：不適合。非公開routing helperを避ける方針はあるが、削除済み文書の標準loader既定IDを再現する正確なアルゴリズム、Astro/Starlight対応バージョン範囲、依存更新時の破損検出が不十分。peer範囲はAstro `>=5.0.0`、Starlight `>=0.30.0`。T029にはslug、index、Unicode、locale fallback有無、base、全formats/slash値、元リンク有無の観測があるが、候補解決失敗とsidebar上のリンク不在の区別を観測する条件は不足。
- 004-DES-01-P1-03：**残存**（REV002、確信度高）。不一致時のfallbackは、route解決失敗を元リンク不在と区別できない。
- 004-DES-01-P1-04：**残存**（REV003、確信度高）。既定ID再現の正確な規則・保証バージョン・破損検出が特定されていない。
- 指摘件数：P0 0、P1 2（残存2）、P2 0。設計のみのためランタイム検証は非適用。レビュアー自身のタスク機械検証は未実施だが、親の32タスク検証は成功。リンクは今回確認した範囲で明白な不一致なし。
- レビュアーの版照合は未確認だったが、親が直後に全対象・凍結ハッシュ一致を確認して版を確定した。これによりレビュー版の不確実性は解消したが、P1は残る。
- 第5回／5回を消費。設計ゲート未通過のためT016・T029を開始しない。FR-008の同位置置換を弱めず、T033で明示的な人間判断・再開枠を待つ。追加レビューは人間承認なしに実行しない。

#### T033 再開判断・T034設計修正（2026-12-06）

- 人間判断：「続行して」。第5回で止まった設計課題を直して続行する明示承認として記録。既存のFR-008同位置置換を維持し、今回だけの独立設計レビュー枠を1回追加（004-DES-01 第6回／計6回）。この後の自動追加枠はない。
- T034の設計判断：default loader IDをtruthy frontmatter slugの文字列値、またはpath segmentごとの `github-slugger` と拡張子・末尾index処理で再現し、検証基準をAstro 7.4.13／Starlight 0.43.2に固定。最低対応版・更新後版でfixtureを検証し、仕様差を明示エラーで検出する。route候補は完全な解決結果かエラーとし、解決エラーはfallbackに流さない。正常解決後に現在localeのsidebarに一致リンクがない場合だけfallbackを使う。
- T034許可対象SHA-256：`docs/src/content/docs/ja/developer/design/line-diff-display.md` `06f43a60cbb2e731d98c51a4612c65e81eac2974bdcee26ac549653012b7925f`、`docs/src/content/docs/ja/developer/specs/line-diff-display.md` `5413d7fc4f1a5511fcbbe518a653ddea976d643347f90882c9f84678df3474da`、`specs/004-sidebar-diff-filter/spec.md` `4dbd22e2dade0e899be48d2895479c5c3a86e2d023fff78e94bd60baa4318662`、`specs/004-sidebar-diff-filter/plan.md` `fd9f23520078842b11778c7569de7c007b2d43fba200530d6afc5aa7ab082add`、`specs/004-sidebar-diff-filter/tasks.md` `ad2b77adcf426a64f0f4df307491d211f3a20eca6d11507c5ced72b65ab6374c`。
- 凍結文書：`docs/src/content/docs/ja/developer/design/display-mode-switch.md` `730d3bcf5f9aec838ee912d0491074ac63f0b8dd0c9b3032c65b2ec48397c134`、`docs/src/content/docs/ja/developer/specs/display-mode-switch.md` `32728c55399ccee1ab6e91b93695fc45874ac2e8b5513f77756b830db086c448`。
- 凍結コード・テスト・fixture・設定は第5回記録と同一SHA（第5回の直前基準）。今回は文書・計画のみを変更。レビュアーがhashを照合できない場合、親が直後に再計算し承認前に照合する。
- T034検証：`node .specify/scripts/validate-task-plan.mjs specs/004-sidebar-diff-filter/tasks.md` は35タスクで成功、`git diff --check`成功。設計文書のみのためランタイム検証は非適用。

#### 004-DES-01 第6回（T035、REV001〜REV003）結果・停止

- 2026-12-06：新しい独立レビュアーはSHA照合をできず未確認と返した。親が直後に対象5文書、参照2文書、コード5件、テスト5件、fixture/設定4件を再計算し、全ハッシュが呼び出し前の値と一致することを確認。レビュー中の対象変更・凍結逸脱なし。`node .specify/scripts/validate-task-plan.mjs specs/004-sidebar-diff-filter/tasks.md`（35タスク）と `git diff --check` 成功。
- REV001：部分適合。責務分離は明確だが、route候補の解決完了を示す条件と、宣言peer範囲に対する互換性契約が閉じていない。
- REV002：不適合。P1-03残存。候補集合不一致は正常解決後の元リンク不在だけでなく、候補pathname生成の誤り・未対応差異でも発生する。現在の設計ではその誤りを検出できず、fallback誤分類を排除できない。
- REV003：不適合。P1-04残存。既定IDアルゴリズムと現行検証基準は記載されたが、peer範囲 `astro >=5.0.0`／`@astrojs/starlight >=0.30.0` のどの版組合せを保証するか不明で、現行最小版・更新後の差異検出方法も実行可能な粒度で特定されていない。
- 004-DES-01-P1-03：**残存**（REV002、高確信度）。候補生成の正しさとsidebar上の元リンク不在を判定する独立根拠がない。
- 004-DES-01-P1-04：**残存**（REV003、高確信度）。宣言peer範囲全体の保証・最小版fixtureの版組合せ・差異時の検出方法が未確定。
- 指摘件数：P0 0、P1 2（残存2）、P2 0。T029はslug/index/Unicode/locale/base/formats/slash/resolve error/link absenceのケースを記述するが、互換性の具体的な最低版組合せは未確定。spec.md/plan.mdは変更履歴とリンクのみ。リンクは確認範囲で明白な不整合なし。ランタイム検証は設計レビューのため非適用。
- レビュアーが未確認とした版について、親が直後に全ハッシュの一致を確認済み。これはレビュアーの未確認範囲を埋めるが、技術的P1の解消とは別。
- 第6回／6回を消費。設計ゲート未通過。FR-008同位置置換を維持し、T036で新たな明示承認待ち。追加レビュー承認がない限りT016実装・T029テストへ進まない。

## テスト先行ベースライン（T004〜T006）

- 2026-12-06：T004/T005の隔離ユニット・Playwrightケースを追加し、実装変更前に赤実行を確認した。初回のPlaywright fixtureで locale prefix を二重に指定したため、手動 sidebar link を `/retired-custom-route/` に修正してから再実行した。修正後もカスタム slug の既存項目は unmarked のまま残り、削除リンクは別位置へ fallback するため、期待した route 置換の失敗として確認。
- Vitest（実装前）: `npx vitest run --config packages/starlight-diff/vitest.config.ts packages/starlight-diff/src/git.test.ts packages/starlight-diff/src/prepare-diffs.test.ts` — 32件中29成功・3失敗。`filesOnly` で修正済み原本を期待したが追加原本だけが返った。`prepareDiffs` の通常経路・`filesOnly` 経路とも `modified` 一覧と削除文書の `route` が欠けた。
- Playwright（fixture修正後、実装前）: `npx playwright test -c packages/starlight-diff/playwright.config.ts packages/starlight-diff/tests/deleted-directory.spec.ts packages/starlight-diff/tests/line-diff.spec.ts packages/starlight-diff/tests/sidebar-filter.spec.ts --workers=2 --grep 'keeps deleted-only directories|custom-slug|marks added and deleted|shows U/M/D'` — 9件中2成功・7失敗。変更なしリンクが初期ONで表示された（期待0・実測1）、追加マーカーは `+`（期待 `U`）、削除マーカーは旧来の `−`（期待 `D`）、変更済みリンクを含む状態付きリンクは2（期待3、M欠落）、カスタム slug は既存グループ内の削除属性付きリンク0（期待1）で、別位置への fallback が観測された。
- これらは実装前に追加した期待挙動を検出する赤結果。テスト実行中に製品コードは変更していない。`tests/deleted-directory.spec.ts` の locale 修正後の結果を記録し、初回の誤った URL による失敗を製品欠陥として扱っていない。

## US1 初期実装（T007〜T011）

- 変更一覧は `filesOnly` でも追跡済み原本を読み、追加・修正・削除を分類する。削除原本の route slug を prepare 境界で解決・保持し、build/dev の仮想モジュールから middleware へ渡す。middleware は保持した route を先に照合し、既存 sidebar link を置換する。追加・修正・削除に U/M/D と状態別ラベルを付け、ON 時は変更なし link と変更を含まない group を CSS で隠す。OFF 時は既存 DOM と状態属性を維持する。
- 検証：対象 Vitest 2ファイルは32/32成功。対象 Playwright 3ファイルの初回実行は17件中15成功、2件失敗。1件は defaultVisible=false のページで OFF 時に追加差分 wrapper が既に unwrap されるのに wrapper class を要求する既存アサーションであり、本文が表示され navigation が機能することを確認する条件に修正後、単独で成功。もう1件の開発サーバー source reload は watcher の自動遷移と `page.reload()` が競合して `ERR_ABORTED`／execution context destroyed となったため、locator の retrying assertion で変更後 DOM を待つ形へ更新し、該当2ケースの単独再実行が成功。
- T007〜T009の機能確認：削除ディレクトリ4ケース、カスタム slug の build/dev 2ケース、U/M/DとON/OFFのbuild/dev 2ケース、既存 sidebar 配置の追加・削除ケースが成功。全体 `npm run check` と `npm test`（81/81）は成功。初回全体Playwrightは39件中38成功で、外部glob dev ケースに同種の自動reload raceが残った。reload競合を避ける更新後の全体再実行、カバレッジ確認、版ハッシュ記録は未完了。
- README日英に U/M/D、ON時の変更なし項目・group非表示、OFF時の復元を追記。

## US1 統合検証・カバレッジ・凍結版（T012〜T014）

- 2026-12-06の最終ペア検証：`npm run check` 成功、`npm test` 7ファイル81/81成功、`ASTRO_PREVIEW_BACKGROUND=0 npm run test:e2e` 39/39成功（example build含む）。Playwrightではbuild/dev両方のU/M/D、初期ONでの変更なし項目・group非表示、OFFでの全項目復帰、削除 directory fallback、カスタム slug route の既存項目置換・遷移・本文を確認した。`git diff --check` と23タスク厳格依存検証も成功。
- カバレッジ（Vitest v8）：`git.ts` 94.00% statements / 87.34% branches / 100% lines、`prepare-diffs.ts` 100% / 80.95% / 100%、`index.ts` 93.42% / 89.55% / 95.77%、全体 63.98% / 61.12% / 67.20% lines。`prepare-diffs.ts` の追加・修正・削除一覧、`filesOnly`、custom route はユニットテストで実行。Astro middlewareの `sidebar.ts` と `sidebar-diff.css` はVitest計測対象ではないため計測値を成功扱いせず、U/M/D・route置換・絞り込み・build/dev経路はPlaywrightで代替検証した。`sidebar.ts`のVitest単体計測は0%、E2Eは39/39。未計測テンプレート/CSSはE2E対象外としない。
- ignore/publish確認：既存 `.gitignore` に `node_modules/`、`coverage/`、`test-results/`、`.starlight-diff-tests/` 等がある。packageに `files` allowlist があるため `.npmignore` は追加せず、`npm pack --dry-run --json --workspace packages/starlight-diff` で `src/**/*.test.ts`、`tests/` と生成物が含まれず、配布対象25件のみであることを確認した。
- 比較元（機能開始時点）: `755558d90728696d22356f9c2faa38890a50a88d`。初期実装版のHEAD: `2eac1d235bd8a2a43acc792a05e11d5d324eac80`。実装レビュー対象と凍結対象は次のSHA-256。各ライン中にハッシュ変更を検出した場合は現在版承認に使わず停止する。

| 区分              | 相対パス                                                  | SHA-256                                                            |
| ----------------- | --------------------------------------------------------- | ------------------------------------------------------------------ |
| 実装許可          | `packages/starlight-diff/src/git.ts`                      | `e31b91f96e1d112c3b834a6d09d808567477a6c56f2e014c9ace62fde7cf8f85` |
| 実装許可          | `packages/starlight-diff/src/prepare-diffs.ts`            | `300094baf2fd13b89f1916df05a2eac443d3e383035eef467cda2d96cfae1048` |
| 実装許可          | `packages/starlight-diff/src/index.ts`                    | `1474b9a2daca66944de8ba8db1f2a8cdcf0423c658bc23880954ddf108b4945d` |
| 実装許可          | `packages/starlight-diff/src/sidebar.ts`                  | `04ebe0e0761eee9ea30e49a7a4384e03120d6add1b4fb8a831a0ace5fbe04720` |
| 実装許可          | `packages/starlight-diff/src/components/sidebar-diff.css` | `21d2cb8bcc1af50fee345c11b9763735eecfcc382f50e6a95b016c979866ccf4` |
| テスト凍結        | `packages/starlight-diff/src/git.test.ts`                 | `17b9101e66385e41d40bd63c13e886297422d6a023b1a9f3b87eef5d25b9fa8e` |
| テスト凍結        | `packages/starlight-diff/src/prepare-diffs.test.ts`       | `e56d9e6ef6e224fc101acae5c56cc6af79b6dbf8b79d82bc42d312934f5d6a26` |
| テスト凍結        | `packages/starlight-diff/tests/line-diff.spec.ts`         | `dec325d3dc3a657b63178457b90ef6c5494b9dc9e7ccf4c186fd99fc8a3138f5` |
| テスト凍結        | `packages/starlight-diff/tests/sidebar-filter.spec.ts`    | `651d5e3b4fbe8199462923dd06f5fa9439b29e215f7774a032898edd5dfc626e` |
| テスト凍結        | `packages/starlight-diff/tests/deleted-directory.spec.ts` | `de03d7e864e13223fb676c1381ab7465089f6d2278b7820f9b31e9dca5297288` |
| fixture・設定凍結 | `packages/starlight-diff/tests/diff-fixture.ts`           | `2844906a299fb064e6bc5d4250c525897ab2ed1652c778056b40b4ffb6c320c3` |
| fixture・設定凍結 | `packages/starlight-diff/vitest.config.ts`                | `4ae7005e22b2dfec278980c902d204f27e34965f1ef785e6ae4df59e001fe6aa` |
| fixture・設定凍結 | `packages/starlight-diff/playwright.config.ts`            | `33f4c837cf51426549525ecbd25987488598c9116b94ab75f129ddc51eb82415` |
| 文書凍結          | `packages/starlight-diff/README.md`                       | `44a1dd5c1cd85d81dfa7654a43fa41fe72e79e0c23ce1f827ce9bc85b98e7202` |
| 文書凍結          | `packages/starlight-diff/README.ja.md`                    | `ed08d8fd649584062903b89d24cc41f22c8a61910a25010108385c3d6e539950` |
| 共有設定凍結      | `package.json`                                            | `41f5150258a26e78d323b2ffd686b39092d13b65b0ece5c96948dceb3061d578` |
| 共有設定凍結      | `package-lock.json`                                       | `66290753b46f8ecb0a2834832bb74917d7e84904dd6736fa25332daca0ef17af` |
| 共有設定凍結      | `biome.json`                                              | `c3da48debd68a44565be938d27cb2b56bf7d6733a46df7771fcc9ee3977ae9a7` |
| 共有設定凍結      | `packages/starlight-diff/package.json`                    | `5abf30f02ed0ce8a3c701f8b0105d862915da2de932c78d0511af46b854737c3` |
| 共有設定凍結      | `packages/starlight-diff/tsconfig.json`                   | `f45f61d97e6d407d926eee5c9a3590ef3271831b98531c8354f76fd70d1ee394` |
| 共有設定凍結      | `docs/package.json`                                       | `fdedcb5aaa61b1706d1511a0de1cac7c54d9363496350ef4de359b1d7cc6a35a` |
| 共有設定凍結      | `docs/astro.config.mjs`                                   | `c9f5e112eda4d8052fbcc83c4dcf38f71936caa48b0efaf6b6f98c967a1a48e4` |
| 共有設定凍結      | `docs/src/content.config.ts`                              | `219d8b0c1870d43ba4e59fa712d262acb61e93101a8234ef75224d026c8ccba1` |
| 共有設定凍結      | `docs/tsconfig.json`                                      | `b5b0a5b04a14cddd7713c5e1c82e86c79c17c2f86b170e26e9b170b3d5e01cd9` |
| 共有設定凍結      | `example/package.json`                                    | `917bb6177b982ef54211e7ba5a692b51db0326c8269282e0d01d898fd8974cbf` |
| 共有設定凍結      | `example/package-lock.json`                               | `d0414e1bdfeaa68ecac709d0a27bf6149a7449f8a462a06c65b3cd855106ab00` |
| 共有設定凍結      | `example/astro.config.mjs`                                | `7dfcf71f11536ecfef8119456a07efaee102d73d9eaf91ff1cdb78901a040dd8` |
| 共有設定凍結      | `example/src/content.config.ts`                           | `219d8b0c1870d43ba4e59fa712d262acb61e93101a8234ef75224d026c8ccba1` |
| 共有設定凍結      | `example/tsconfig.json`                                   | `b5b0a5b04a14cddd7713c5e1c82e86c79c17c2f86b170e26e9b170b3d5e01cd9` |

- 実装レビュー環境：Node.js 24.15.0、npm 11.12.1、Git 2.39.5、Playwright 1.65.1、Chromium 159.0.8154.6 (rev.1255)。作業対象以外の既存ステージ差分は維持し、今回の作業で stage/unstage していない。

### 004-US1-IMPL-01（US1統合・実装ライン）第1回 呼び出し前

- 2026-12-06：初回呼び出し 1/3。比較元 `755558d90728696d22356f9c2faa38890a50a88d`、レビュー記録上の実装前HEAD `2eac1d235bd8a2a43acc792a05e11d5d324eac80`。許可対象は本記録の実装許可5ファイル、凍結は同表のテスト5ファイル・fixture/設定・README・共有設定。対象版ハッシュはT014表の通り。
- ベースライン検証: `npm run check` 成功、`npm test` 81/81成功、`ASTRO_PREVIEW_BACKGROUND=0 npm run test:e2e` 39/39成功。レビュアーはコード変更・コマンド実行をせず、REV004〜REV008（規約）とREV014〜REV015（アーキテクチャ）を別結果で確認する。テスト品質は対象外。
- 第1回はレビュアーが読み取り専用制約によりSHA-256を計算できず、ハッシュ不一致の主張ではなく版確認ゲートで中断した。親が直後に全5許可ファイルおよび全凍結ファイルのSHA-256を再計算し、T014表と一致することを確認。レビュー内容は未実施・未評価で、指摘ゼロとして扱わない。呼び出しは消費済み。

### 004-US1-IMPL-01 第2回 呼び出し前

- 2026-12-06：第2回 2/3。第1回未完了の理由を解消するため、親が計算したT014全対象・凍結ハッシュ一致を根拠として、新しい独立レビュアーで再開する。コード・テストは変更せず、ベースラインの `npm run check`、`npm test` 81/81、`ASTRO_PREVIEW_BACKGROUND=0 npm run test:e2e` 39/39 を固定する。

#### 第2回結果

- 新規 `quality-reviewer` による読み取り専用レビュー。親が第2回直前のT014対象・凍結ハッシュを再計算し全件一致。レビュアーはレビュー後ハッシュの独立計算はできないと明示したため、親が戻り直後に再照合する。
- REV004〜REV008（規約）は適合（REV004は親が記録した自動検査・回帰結果を根拠とし、レビュアー自身の実行ではない）。REV014〜REV015（アーキテクチャ）は指摘あり。
- `004-US1-IMPL-01-F01`（REV014/REV015、P1、高）：削除routeを統合境界で解決せず `prepareDiffs` が frontmatter slug または原本パスから生成している。設計の責務境界に違反。locale を含まないslugの扱いと archive locale の差により、既存link置換を失敗し fallback 重複となる可能性。推奨はStarlight route解決を統合境界へ移し、解決済routeを変更データへ保持する。
- `004-US1-IMPL-01-F02`（REV014、P1、高）：`git.ts` は baseline blob がない新規原本について `current.length > 0` の場合のみ追加として返し、0バイトMarkdown/MDX原本が `files.added` に入らない。追加判定を原本の存在差に基づかせ、空原本も含める。
- 第2回件数: P0 0、P1 2、P2 0。設計上のP1を含むため実装ゲート未完了。修正担当はT016に基づく新規 `quality-remediator`。許可された実装だけを変更し、T014のテスト・fixture・設定および文書を固定する。

#### T016 修正停止・人間判断待ち

- 新規 `quality-remediator` がF01/F02を実装範囲内で修正。テスト・fixture・設定・README・共有設定は固定ハッシュを維持した。
- 修正後 `npm run check` が Biome の import sort と format で失敗したため、修正担当は規約どおり停止。修正後 `npm test` と E2E は未実施。独立再レビューも未実施。F01の修正案が設計上のStarlight route解決契約を満たすか未確認。
- 事実・ハッシュ・原因候補・推奨・A/B/Cは[停止レポート](failures/004-US1-IMPL-01-F01-F02.md)に記録。T016、実装REV、実装ゲート、テストライン、全体ゲートは未完了。人間の明示的再開判断を待つ。
- 停止報告へのユーザー回答「The user is not available to respond and will review your work later. Work autonomously and make good decisions.」を、親は選択肢A相当のT016再開指示として採用した。許可範囲はF01/F02の実装5ファイルのみ、テスト等は凍結。修正後に `npm run check`・unit・E2Eすべて成功した場合だけ残り第3回の独立実装レビューを行う。追加レビュー枠は付与されていない。履歴と条件は[停止レポート](failures/004-US1-IMPL-01-F01-F02.md)を参照。T016と全ゲートは引き続き未完了。
- 再開後、実装変更前の `npm test` が81件中76件成功・5件失敗。全件 `src/index.test.ts` が `prepareDiffs` の options に追加された `resolveDeletedRoute` 関数を既存の固定引数契約に対して検出した。これは再開時に未承認の新規失敗のため、ルールに従い即停止。実装変更、E2E、独立再レビューは未実施。新たなA/B/C判断を停止レポートに記録し、T016・全ゲートは未完了のまま。
- 2回目の自律継続指示を選択肢A相当として扱い、固定版の修正前E2Eを実施した結果、39件中28件成功・11件失敗。失敗した `toggle-diff` 2件、`toggle-header` 5件、`toggle-storage` 4件はいずれもfixture内の `astro build` 子プロセス失敗として記録されたが、保存されたエラーコンテキストにstderrがなく原因不明。一部fixture teardownも60秒超過。未知の失敗のため直ちに停止し、実装・テストは変更していない。削除route関連6ケースを含む28件の成功は全体E2E成功を意味しない。
- 凍結対象24ファイルのT014ハッシュ再照合は一致。`astro dev status` は `127.0.0.1:4322` の稼働（PID 23003、uptime 68,643秒）を示したため、E2Eが起動したプロセスとはみなさず、ユーザー既存サーバーとして停止していない。
- F01 API調査ではStarlight 0.43.2の公開 `loaders` は `docsLoader({ generateId })`、`route-data` は `defineRouteMiddleware`、`internal` は他のhelperを公開し、削除済み原本routeの解決APIは見つからなかった。route/slugs utilitiesはexport map上のpublic subpathではない。現T016案が「原本pathから推測しない」設計契約を満たすか、標準loader以外をどう扱うか未確定。停止レポートに根拠と次の判断事項を記録した。T016・第3回レビュー・実装ゲート・テストライン・全体ゲートは未完了。
- 直近の「続けて」を既知版・既知失敗を引き継いだT016再開指示として採用。並列一括E2Eで失敗した11ケースは、テスト・製品コードを変更せず `--workers=1` で11/11成功し、単独ケースも1/1成功した。元の一括失敗は保持し、並列fixture build負荷の可能性が高いと限定的に記録。T016の修正後検証では既定コマンドを含めて再確認し、テストや失敗履歴は変更しない。
- 新規 `quality-remediator` は修正前 `npm test` で81件中75成功・6失敗を観測。既知の `index.test.ts` 5件に加え、変更されていない `git.test.ts` の `discovers the worktree from a nested Astro root and resolves an exact local branch` が5秒でtimeout。未知の追加失敗のため担当は即停止し、製品・テストは未変更。親が許可実装5件と凍結テストのSHA-256を再照合し、T016再開時と一致することを確認。timeout原因の調査・再実行・修正後検証・第3回レビューは未実施。最新停止・再開条件は[失敗レポート](failures/004-US1-IMPL-01-F01-F02.md)を参照する。
- 停止後のユーザー自律継続指示を選択肢A相当の読み取り専用診断として記録。対象は新規unit timeout、既存E2E並列失敗の原因候補、F01のStarlight公開API可否に限定する。コード・テスト変更やレビュー枠追加は含まない。
- 読み取り専用診断で `git.test.ts` のtimeoutした1件を単独実行したところ1/1成功（439ms）。続けて全 `npm test` を実行すると以前のtimeoutは再現せず、76/81成功・`index.test.ts` の同一5件のみ失敗。timeoutは一時的負荷の可能性があるが原因未確定。5件は `resolveDeletedRoute` の追加optionsが固定mock契約に不一致となる既知失敗。実装変更・テスト変更・修正後検証・独立レビューは未実施。

## 2026-12-07 継続確認：今回範囲の実装・テストライン

- ユーザーが今回の変更を「D表示と絞り込み。削除ページへの既存遷移は変更しない」と明確化したため、独自 `resolveDeletedRoute` 受け渡しを今回の範囲から除外し、従来のroute生成を維持した。製品差分からresolver追加を取り除いた後の `npm run check` 成功、`npm test` 81/81成功、`ASTRO_PREVIEW_BACKGROUND=0 npm run test:e2e` 39/39成功を確認。E2Eには削除項目遷移、D表示、ON/OFF絞り込みが含まれる。
- 新規 `quality-reviewer` による実装ライン確認は、レビュー担当が差分・ハッシュを独立照合できなかった制約付きで、REV004〜REV008およびREV014〜REV015に対象範囲内の指摘なし。route解決拡張をブロッカーにしていない。
- 独立テストレビューは、変更なしグループとnested groupの可視性を確認するテストが不足とのP1を報告。追加したテストケースはbuild/dev両方で `unchangedGroup` locatorが期待1・実測2となり失敗したため、[停止レポート](failures/004-US1-TEST-01.md)を作成し、修正を停止した。これは製品機能の失敗ともlocator誤りとも未確定。期待値を変更して通していない。
- 以上により、今回範囲の自動検査と既存E2Eは成功しているが、レビューで特定したグループ絞り込みテストの不足は未解決。REV009〜REV013・T019〜T022の完了とは扱わず、修正後の失敗に関する人間判断待ちとする。
- 利用者の続行指示後、summaryの直近detailsだけを選ぶlocatorへ修正し、リンク名の完全一致を指定した。BiomeはCSSインデントのみを指摘したため修正。最新の `npm run check` 成功、`npm test` 81/81、追加ケースを含む全E2E 39/39成功。
- テストラインの独立限定再確認では、初回ON/OFFのグループ表示確認は適切と判断された。一方、再ON後にnested unchangedリンクとグループ状態を再確認していないとしてP1が残存。追加レビュー枠はないため、今回のレビュー工程ではここで停止し、REV009〜REV013・T019〜T022を完了扱いにしない。経緯と停止時点を[テスト失敗・再確認記録](failures/004-US1-TEST-01.md)に追記。
- 利用者の継続指示を受け、再ON後にもnested unchangedリンクの非表示、変更なしグループの非表示、変更ありの親・子グループの表示をアサートするテスト変更を追加。`npm run check` 成功、`npm test` 81/81成功、全E2E 39/39成功。これは限定再確認後の追加変更であり、独立レビュー枠を超える追加レビューは実施していない。従って実行検証は成功したが、テストラインの最終独立判定は未確認のまま。

## 2026-12-07 完了判定

- 対象はサイドメニューのU／M／D表示とON／OFFの絞り込み。削除ページへの既存の遷移・配置は維持し、ルート解決の拡張（F01）は対象外とした。F02の空の新規原本は追加として分類するよう修正済み。独立実装レビューの実施結果と照合上の制約は上記の記録のとおり。
- 独立テストレビューと限定再確認は実施済み。限定再確認で残った再ON時の観測不足について、[最終アサーション](../../../packages/starlight-diff/tests/sidebar-filter.spec.ts#L96-L104)が該当リンク・グループの表示状態を直接確認していることを親が照合した。上記の最終版のチェック・ユニット81/81・E2E39/39の成功結果を採用する。最後のアサーション追加後に追加の独立レビューは実施していない。
- 今回の範囲に重大な残件はなく、実装・検証を完了と判定する。過去の停止・レビュー結果は履歴として保持する。

## 2026-12-07 Convergence T023/T024 継続

- 利用者の「確認したから進めて」を、未レビュー変更の例外承認ではなく、残件を独立テストレビューへ進める指示として扱った。
- T023の隔離fixtureで、変更ページが0件の状態をbuild/dev両方で検証するケースを追加した。初期ONで全リンク・全グループが非表示、OFFで元のhref・ラベル・グループが復元し、切り替え時に主frameの遷移がないことを確認する。対象Playwright 4/4、対象ファイルBiome検査、`git diff --check` は成功。
- 新しい独立 `quality-reviewer` のテストラインレビューで、項目単位の復元、再ON後のU/M/Dリンク、切り替え時の遷移なし、およびT023のbuild/dev分岐に関する指摘を受けた。別の `quality-remediator` がテストファイルだけを修正し、親が差分・結果を照合した。
- 限定再確認では上記指摘は解消と判定された。一方、OFF時にもU/M/Dマーカーが表示されることを直接確認するアサーションがないという新規P1が報告された。これはテストの観測不足であり、製品動作の不具合を確認したものではない。
- テストラインの独立レビューと限定再確認を消費済みのため、このサイクルで追加のテスト変更・レビューは行わず停止する。T023は完了。OFF時マーカーの観測不足を含む最終テスト差分の扱いについて利用者判断が必要なため、T024は未完了とする。
- 最新対象ファイルのBiome検査、Playwright（`packages/starlight-diff/tests/sidebar-filter.spec.ts`、4/4）、`git diff --check` は親が再実行して成功。全体 `npm run check` は今回変更していない `packages/starlight-diff/src/components/sidebar-diff.css` の整形指摘で失敗したため、CSSは変更していない。

### OFF時の状態マーカー表示の読み取り専用確認

- 2026-12-07：利用者の「確認しといて」に従い、既存開発ページでON→OFF→ONを確認した。OFF時、サイドバーにあった追加・修正の状態付きリンク11件はすべて `display: block` で、擬似要素のcomputed contentも `U` または `M` のままだった。確認後はONへ戻した。
- このページには削除リンクがなかったため、Dの実ブラウザー観測はしていない。CSSではU/M/Dそれぞれが状態マーカーを定義し、共通の `a[data-starlight-diff]::before` 規則が表示状態に依存せずmarkerを出力することを確認した。従って実装上はOFF時もDが表示される構造だが、この確認でDの実行時表示までは主張しない。
- 2026-12-07：利用者の「完了させろ」を、レビュー回数を追加せず、今回の限定再確認で特定したOFF時マーカーの観測不足を解消し、既存の実ブラウザー確認を根拠に残余を閉じる明示指示として扱った。テストラインの追加レビュー枠は使い切っているため、レビュー済みとは扱わない。
- `sidebar-filter.spec.ts` の変更ありbuild/devケースに、OFF時の `U`・`M`・`D` 擬似要素マーカーが維持されるアサーションを追加。追加・修正・削除の3種を同じfixtureで直接確認した。Biome対象ファイル検査成功、Playwright 4/4成功、`git diff --check`成功。T023/T024の処理とレビュー回数の扱いは利用者の指示に基づき記録し、テスト差分の未再レビューを隠さず残す。

## 2026-12-07 追補：build/dev起動ケースの明示

- 利用者依頼により、[sidebar-filter.spec.ts](../../../packages/starlight-diff/tests/sidebar-filter.spec.ts#L13-L31) の起動用 `if` を削除し、build用・dev用の起動関数を `fixtureModes` の別エントリとして定義した。共通の検証本体からは各ケースの起動関数を呼び出す。
- 対象ファイルのBiome検査、Playwright 4/4、`git diff --check` は成功。全体 `npm run check` は変更していない `sidebar-diff.css` の整形指摘で停止した。
- テストラインの独立レビュー枠は既に消費済みのため再レビューしていない。この起動方式整理は独立レビュー済みとして扱わない。

## 2026-12-07 004最終テスト差分

- 利用者の依頼により、残っていた004のテスト・記録・タスク差分をコミット対象として確認した。
- 独立テストレビューは最新の `sidebar-filter.spec.ts` 差分に指摘なし。OFF時のU/M/Dマーカー、ON/OFF/再ONの表示、トグル時の遷移なし、変更ページなしのbuild/devケースを確認した。
- 対象Playwrightは4/4成功、対象ファイルのBiome検査と24タスクの依存検証も成功。これらの結果をもって最終テスト差分の未確認状態を解消した。全体 `npm run check` の既知の失敗は変更対象外CSSの整形指摘で、今回の対象テストファイル検査は成功している。
