# タスク：サイドメニューの差分表示と絞り込み

**入力**: [機能仕様](spec.md)、[設計変更履歴](plan.md)、[調査](research.md)、[検証ガイド](quickstart.md)。
**正本**: [行単位の差分表示仕様](../../docs/src/content/docs/ja/specs/line-diff-display.md#サイドメニューの追加修正削除表示)、[表示モードの切り替え仕様](../../docs/src/content/docs/ja/specs/display-mode-switch.md#サイドメニューの絞り込み)、[行単位の差分表示設計](../../docs/src/content/docs/ja/design/line-diff-display.md#ページ変更種別とサイドメニューの表示)、[表示モード設計](../../docs/src/content/docs/ja/design/display-mode-switch.md#責務境界とサイドメニューの絞り込み)。詳細な要件・制約は重複して記載せず、タスクから正本を参照する。
**優先度**: 仕様にユーザーストーリーの優先度指定がないため、優先度を新設しない。機能仕様の利用シナリオ「差分のあるページだけを探す」を一つの独立したストーリーとして扱う。変更状態の表示と絞り込みは相互に必要なため、分割したMVPは設けない。
**テスト**: プロジェクト規約により変更に対応するVitest・Playwrightテストを含める。テストの入力と期待結果を明示し、テストは隔離fixtureで実行する。
**依存関係**: 各タスク行末の依存メタデータが実行可能性を定義する。見出し・文書順・タスクID順は依存の代わりにならない。

## Phase 1: 準備とレビュー範囲

**目的**: 作業対象・既存変更との境界を明確にし、実装前レビューの準備を完了する。

- [ ] T001 今回の機能対象を [spec.md](spec.md)、[plan.md](plan.md)、[設計正本](../../docs/src/content/docs/ja/design/line-diff-display.md#ページ変更種別とサイドメニューの表示)および[表示モード設計](../../docs/src/content/docs/ja/design/display-mode-switch.md#責務境界とサイドメニューの絞り込み)から確認し、比較元、作業ツリーの既存変更、対象となる実装・テスト・文書、Node.js／npm／Chromiumの検証環境を記録する。対象外の差分・ユーザー既存サーバー・作業ツリーを変更しない。 <!-- depends: none -->
- [ ] T002 T001で確定した対象について [reviews/quality.md](reviews/quality.md) を使う実装前レビュー範囲と、実装／テスト／共有ファイルの分類方針を記録する。レビュー票は全項目未チェック・実行証拠なしを維持し、[checklists/](checklists/) の要件品質記録を変更しない。 <!-- depends: T001 -->
- [ ] T003 T002後に [speckit-review](../../.agents/skills/speckit-review/SKILL.md) の設計ラインを実行し、[行単位の差分表示設計](../../docs/src/content/docs/ja/design/line-diff-display.md#ページ変更種別とサイドメニューの表示)と[表示モード設計](../../docs/src/content/docs/ja/design/display-mode-switch.md#責務境界とサイドメニューの絞り込み)を新しい独立レビュアーで確認する。設計レビューと文書リンク・アンカー検証を記録し、P0／P1の指摘を別の修正担当で解消・再確認し、P2と例外は人間判断を得る。REV001〜REV003の現在版の根拠が揃うまでテスト・fixture・製品コードの変更を開始しない。 <!-- depends: T002 -->

---

## Phase 2: User Story 1 — 差分のあるページだけを探す

**Goal**: 読者が差分表示ONで追加・修正・削除ページを識別し、変更のない項目を除いたサイドメニューから対象へ移動できる。OFFでは元の全項目へ戻る。

**Independent Test**: 隔離したGit fixtureに追加・修正・削除・変更なしのページを用意し、ビルド済みサイトと開発サーバーで確認する。ONではU／M／Dと色が正しく表示され、変更リンクとそれらを含む階層だけが表示される。OFFでは全項目・グループが再表示され、状態表示は残る。クリックによる切り替えで遷移・再読み込みが発生せず、削除ページへ移動できる。

### テスト作成

- [ ] T004 [P] [US1] `packages/starlight-diff/src/prepare-diffs.test.ts` を作成し、隔離Gitリポジトリを使って、[ページ変更種別の設計](../../docs/src/content/docs/ja/design/line-diff-display.md#ページ変更種別とサイドメニューの表示)に定める変更一覧の分類と `filesOnly` 経路の結果を検証する。 <!-- depends: T003 -->
- [ ] T005 [P] [US1] `packages/starlight-diff/tests/sidebar-filter.spec.ts` を作成し、両マスタ仕様の関連する受け入れ条件に対応するPlaywrightテストを追加する。ビルド済みサイトと開発サーバーを対象とし、隔離Git fixtureを使う。ON／OFFの両状態で変更状態マークが維持されることも確認する。 <!-- depends: T003 -->
- [ ] T006 [US1] T004・T005の新規テストを [packages/starlight-diff/vitest.config.ts](../../packages/starlight-diff/vitest.config.ts) と [packages/starlight-diff/playwright.config.ts](../../packages/starlight-diff/playwright.config.ts) の既存設定で実行し、期待どおり未実装機能を検出して失敗することを確認する。テストを緩和せず、失敗したケース名・期待値・実測をレビュー範囲の記録に残す。 <!-- depends: T004,T005 -->

### 実装と利用者向け説明

- [ ] T007 [US1] [packages/starlight-diff/src/prepare-diffs.ts](../../packages/starlight-diff/src/prepare-diffs.ts)を変更し、[ページ変更種別の設計](../../docs/src/content/docs/ja/design/line-diff-display.md#ページ変更種別とサイドメニューの表示)に沿って修正ページを変更一覧へ含める。既存の追加・削除分類、本文差分生成、`filesOnly` 経路を維持する。 <!-- depends: T006 -->
- [ ] T008 [US1] [packages/starlight-diff/src/sidebar.ts](../../packages/starlight-diff/src/sidebar.ts)を変更し、[ページ変更種別の設計](../../docs/src/content/docs/ja/design/line-diff-display.md#ページ変更種別とサイドメニューの表示)に従って修正ページを既存のサイドメニューリンクと状態属性へ対応づける。既存リンクの動作を維持し、表示処理に比較やMarkdown解析を追加しない。 <!-- depends: T007 -->
- [ ] T009 [US1] [packages/starlight-diff/src/components/sidebar-diff.css](../../packages/starlight-diff/src/components/sidebar-diff.css)を変更し、[サイドメニュー仕様](../../docs/src/content/docs/ja/specs/line-diff-display.md#サイドメニューの追加修正削除表示)と[絞り込み設計](../../docs/src/content/docs/ja/design/display-mode-switch.md#責務境界とサイドメニューの絞り込み)に従って状態表示と表示モードによる絞り込みを実装する。OFFでは既定の表示に戻し、DOM、開閉状態、状態マークは変更しない。 <!-- depends: T008 -->
- [ ] T010 [P] [US1] [packages/starlight-diff/README.ja.md](../../packages/starlight-diff/README.ja.md)にサイドメニューのU／M／D表示と差分表示ON／OFFによる絞り込みを、[line-diff-display.md](../../docs/src/content/docs/ja/specs/line-diff-display.md#サイドメニューの追加修正削除表示)と[display-mode-switch.md](../../docs/src/content/docs/ja/specs/display-mode-switch.md#サイドメニューの絞り込み)に従って説明する。既存の比較設定や本文切り替えの説明を変更しない。 <!-- depends: T003 -->
- [ ] T011 [P] [US1] [packages/starlight-diff/README.md](../../packages/starlight-diff/README.md)にT010と同じ利用者向け挙動を英語で追加し、日本語版とU／M／Dの意味、ON／OFFの絞り込み、既存機能の維持を一致させる。 <!-- depends: T003 -->

### Story 検証とレビュー対象版の確定

- [ ] T012 [US1] T007〜T011の実装後、 `packages/starlight-diff/src/prepare-diffs.test.ts`、`packages/starlight-diff/tests/sidebar-filter.spec.ts`、既存の[行差分E2E](../../packages/starlight-diff/tests/line-diff.spec.ts)を含め、リポジトリルートで `npm run check`、`npm test`、`ASTRO_PREVIEW_BACKGROUND=0 npm run test:e2e` を実行する。失敗を記録し、対象機能のユニット・E2E、ビルド／開発の独立テスト基準を確認する。 <!-- depends: T007,T008,T009,T010,T011 -->
- [ ] T013 [US1] T012の成功したテスト実行で [packages/starlight-diff/coverage/](../../packages/starlight-diff/coverage/) の変更箇所カバレッジを確認し、対象ファイル・変更行／分岐・結果・未実行／未計測箇所と代替検証または対象外理由を [reviews/quality.md](reviews/quality.md) に記録する。閾値や未確認の結果を作らない。 <!-- depends: T012 -->
- [ ] T014 [US1] [reviews/quality.md](reviews/quality.md) とレビュー履歴に、今回の比較元、実装／テスト／共有の相対パス分類、各許可・凍結ファイルのSHA-256、Node.js／npm／Chromium環境、T012の修正前後のユニット／E2E結果を記録する。実装ラインとテストラインの範囲が交差する共有変更が判明したらラインを混ぜず、人間へ範囲判断を求める。 <!-- depends: T012,T013 -->

---

## Phase 3: 独立レビューと品質ゲート

**目的**: 設計・実装・テストを分離して確認し、現在の実装／テスト版で最終検証する。

- [ ] T015 T014後に [speckit-review](../../.agents/skills/speckit-review/SKILL.md) の実装ラインを実行し、 [packages/starlight-diff/src/prepare-diffs.ts](../../packages/starlight-diff/src/prepare-diffs.ts)、[packages/starlight-diff/src/sidebar.ts](../../packages/starlight-diff/src/sidebar.ts)、[packages/starlight-diff/src/components/sidebar-diff.css](../../packages/starlight-diff/src/components/sidebar-diff.css) および実装に関わる実行時設定だけを独立レビューする。REV004〜REV008・REV014〜REV015と規約／アーキテクチャの別結果を [reviews/quality.md](reviews/quality.md) に記録し、テスト・fixture・READMEは固定して扱う。 <!-- depends: T014 -->
- [ ] T016 T015で特定された実装P0／P1の指摘だけを、別の新しい修正担当が [packages/starlight-diff/src/prepare-diffs.ts](../../packages/starlight-diff/src/prepare-diffs.ts)、[packages/starlight-diff/src/sidebar.ts](../../packages/starlight-diff/src/sidebar.ts)、[packages/starlight-diff/src/components/sidebar-diff.css](../../packages/starlight-diff/src/components/sidebar-diff.css) のうち指摘対象だけで修正し、固定したテスト・fixture・テスト設定で `npm test` と `ASTRO_PREVIEW_BACKGROUND=0 npm run test:e2e` を回帰実行して凍結ハッシュを照合する。指摘がない場合は実施不要の根拠を [reviews/quality.md](reviews/quality.md) に記録し、指摘がある場合は具体的な修正タスクを追加して独立再レビューする。 <!-- depends: T015 -->
- [ ] T017 T015・T016後に、実装ラインのP2・例外・先送りを人間へ提示し、修正／先送り／不採用の判断と根拠を [reviews/quality.md](reviews/quality.md) に記録する。判断待ち、未解消P0／P1、反復上限停止がある場合は実装ゲートを未完了とする。 <!-- depends: T015,T016 -->
- [ ] T018 実装ラインの独立再レビュー、規約・アーキテクチャ根拠、実装修正後の固定ユニット／E2E成功、テスト所有ファイル不変、必要な人間判断を [reviews/quality.md](reviews/quality.md) とT014の対象版で確認し、実装ラインゲートを判定する。 <!-- depends: T017 -->
- [ ] T019 T018の実装ゲート後に [speckit-review](../../.agents/skills/speckit-review/SKILL.md) のテストラインを実行し、`packages/starlight-diff/src/prepare-diffs.test.ts`、`packages/starlight-diff/tests/sidebar-filter.spec.ts`、[packages/starlight-diff/tests/diff-fixture.ts](../../packages/starlight-diff/tests/diff-fixture.ts) のテスト専用部分だけを独立レビューする。REV009〜REV013、変更箇所カバレッジ、名前と観測アサーションの対応を [reviews/quality.md](reviews/quality.md) に記録し、実装・実行時設定は凍結する。 <!-- depends: T018 -->
- [ ] T020 T019で特定されたテストP0／P1の指摘だけを、別の新しい修正担当が `packages/starlight-diff/src/prepare-diffs.test.ts`、`packages/starlight-diff/tests/sidebar-filter.spec.ts`、`packages/starlight-diff/tests/diff-fixture.ts` のうち指摘対象だけで修正し、固定実装でユニット／E2Eとカバレッジを再確認して凍結ハッシュを照合する。修正後に失敗・実行不能となった場合は `specs/004-sidebar-diff-filter/reviews/failures/<判断ID>.md` に証拠・原因候補・推奨を記録し、実装もテストも変更せず人間判断を待つ。指摘がなければ非適用根拠を記録する。 <!-- depends: T019 -->
- [ ] T021 T019・T020後に、テストラインのP2・例外・失敗レポートを人間へ提示し、修正／先送り／不採用と必要な再開判断を記録する。承認されたテスト修正は固定実装のまま独立再レビューし、実装修正が選ばれた場合は承認済みテスト版を固定して別の実装ラインへ引き渡す。REV009〜REV013の根拠・カバレッジ・凍結照合・判断が揃うまでテストゲートを未完了にする。 <!-- depends: T019,T020 -->
- [ ] T022 両ラインゲート後に、[reviews/quality.md](reviews/quality.md) のREV001〜REV016、全指摘・人間判断・例外／負債、現在の実装／テスト版の固定と、現在ペアでの `npm run check`、`npm test`、`ASTRO_PREVIEW_BACKGROUND=0 npm run test:e2e` の成功を照合する。両ラインの根拠・回帰・全体ゲートがそろうまで機能完了と報告しない。 <!-- depends: T018,T021 -->

---

## 依存関係と並行実行

実行可能性は各タスクの依存メタデータが正本。主要経路は次のとおり。

- 準備・設計: T001 → T002 → T003。
- US1テスト先行: T003 → T004・T005 → T006 → T007 → T008 → T009。
- 説明文書はT003後、実装と別ファイルでT010・T011を並行できる。実装タスクT007〜T009は依存がそろった後に順次実施する。
- Story統合と品質基準: T007〜T011 → T012 → T013 → T014。
- レビューゲート: T014 → T015 → T016・T017 → T018 → T019 → T020・T021 → T022。
- T016・T020の修正は独立レビューで指摘がある場合だけ実施する。テスト修正後の失敗は人間判断まで停止し、成功扱いにしない。

### 並行実行例

- **US1 テスト作成**: T004（Vitestの変更一覧分類）とT005（Playwrightのサイドメニュー表示・絞り込み）は別ファイルで、T003完了後に並行可能。
- **US1 文書**: T010（日本語README）とT011（英語README）は別ファイルで、T003完了後に並行可能。
- T007〜T009は同一のデータ契約を順に接続するため、独立して並行実行しない。レビュー中は凍結範囲へ書き込まない。

## 実装戦略とMVP

- 独立MVPは設けない。U／M／D識別、変更のない項目を除く絞り込み、OFFで全件へ戻す挙動が一体で初めて利用シナリオを満たす。
- T003の設計ゲート通過後にテストを追加し、失敗を確認してから一覧生成、middleware、CSSを段階的に実装する。
- Storyの独立検証を経て、カバレッジ確認、実装ライン、テストライン、現在ペアの最終ゲートの順に進む。

## 完了条件

- U／M／Dの状態表示とON／OFFの絞り込みが、ビルド済みサイトと開発サーバーで仕様どおりである。
- `npm run check`、`npm test`、`ASTRO_PREVIEW_BACKGROUND=0 npm run test:e2e` が現在の実装／テスト版で成功する。
- [reviews/quality.md](reviews/quality.md) に設計・実装・テストの現在版根拠、指摘処理、人間判断、必要な凍結・カバレッジ・全体ゲートが記録されている。
- タスク進捗は実施と確認の根拠がそろった項目だけ更新する。
