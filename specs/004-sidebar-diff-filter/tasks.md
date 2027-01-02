# タスク：サイドメニューの差分表示と絞り込み

削除ページへの既存の遷移・配置は維持し、ルート解決の拡張は対象外とする。検討経緯は[品質記録](reviews/quality.md)に残す。

**入力**: [機能仕様](spec.md)、[設計変更履歴](plan.md)、[調査](research.md)、[検証ガイド](quickstart.md)。
**正本**: [行単位の差分表示仕様](../../docs/src/content/docs/ja/developer/specs/001_content-page.md#サイドメニューの追加修正削除表示)、[表示モードの切り替え仕様](../../docs/src/content/docs/ja/developer/specs/003_display-mode-switch.md#サイドメニューの絞り込み)、[行単位の差分表示設計](../../docs/src/content/docs/ja/developer/design/features/sidebar/processing.md#現在のページ)、[表示モード設計](../../docs/src/content/docs/ja/developer/design/features/displayMode/processing.md#責務境界とサイドメニューの絞り込み)。詳細な要件・制約は重複して記載せず、タスクから正本を参照する。
**優先度**: 仕様にユーザーストーリーの優先度指定がないため、優先度を新設しない。機能仕様の利用シナリオ「差分のあるページだけを探す」を一つの独立したストーリーとして扱う。変更状態の表示と絞り込みは相互に必要なため、分割したMVPは設けない。
**テスト**: プロジェクト規約により変更に対応するVitest・Playwrightテストを含める。テストの入力と期待結果を明示し、テストは隔離fixtureで実行する。
**依存関係**: 各タスク行末の依存メタデータが実行可能性を定義する。見出し・文書順・タスクID順は依存の代わりにならない。

## Phase 1: 準備とレビュー範囲

**目的**: 作業対象・既存変更との境界を明確にし、実装前レビューの準備を完了する。

- [x] T001 今回の機能対象を [spec.md](spec.md)、[plan.md](plan.md)、[設計正本](../../docs/src/content/docs/ja/developer/design/features/sidebar/processing.md#現在のページ)および[表示モード設計](../../docs/src/content/docs/ja/developer/design/features/displayMode/processing.md#責務境界とサイドメニューの絞り込み)から確認し、比較元、作業ツリーの既存変更、対象となる実装・テスト・文書、Node.js／npm／Chromiumの検証環境を [準備記録](reviews/quality.md#実装前の準備記録) に記録する。 <!-- depends: none -->
- [x] T002 T001で確定した対象から[変更・レビュー範囲](#変更レビュー範囲)を定め、[準備記録](reviews/quality.md#実装前の準備記録)に残す。レビュー結果とREVの判定はT003以降に記録する。[checklists/](checklists/) の要件品質記録は読み取り専用とする。 <!-- depends: T001 -->
- [x] T003 U／M／D表示と絞り込みの設計レビューを実施し、結果を[品質記録](reviews/quality.md)に残す。 <!-- depends: T002 -->

### 変更・レビュー範囲

- 設計レビューはT003の両設計正本と、それらが参照する仕様・設計の関連箇所を対象とする。
- 実装の変更対象は `packages/starlight-diff/src/git.ts`、`packages/starlight-diff/src/prepare-diffs.ts`、`packages/starlight-diff/src/index.ts`、`packages/starlight-diff/src/sidebar.ts`、`packages/starlight-diff/src/components/sidebar-diff.css`。
- テストの変更対象は `packages/starlight-diff/src/git.test.ts`、`packages/starlight-diff/src/prepare-diffs.test.ts`、`packages/starlight-diff/tests/line-diff.spec.ts`、`packages/starlight-diff/tests/sidebar-filter.spec.ts`、既存の `packages/starlight-diff/tests/deleted-directory.spec.ts`。削除項目の階層・遷移・本文の確認は維持する。既存の fixture・テスト設定は両ラインで読み取り専用とする。
- 共有設定・依存関係はルートの `package.json`・`package-lock.json`・`biome.json`、`packages/starlight-diff/package.json`・`packages/starlight-diff/tsconfig.json`、`docs/` と `example/` の各 `package.json`・`astro.config.mjs`・`src/content.config.ts`・`tsconfig.json`、および `example/package-lock.json`。両ラインで読み取り専用とする。
- 実装・テストの各ラインでは同ラインの変更対象のみ修正を許可する。対象外の実装・テスト・fixture・設定とREADMEを含む文書を凍結する。進捗・レビュー記録の更新は親が担当する。

---

## Phase 2: User Story 1 — 差分のあるページだけを探す

**Goal**: 読者が差分表示ONで追加・修正・削除ページを識別し、変更のない項目を除いたサイドメニューから対象へ移動できる。OFFでは元の全項目へ戻る。

**独立検証**: T005のブラウザー検証を[検証ガイド](quickstart.md#自動検証)に従って実行する。

### テスト作成

- [x] T004 [P] [US1] 隔離Gitリポジトリで変更一覧を通常・`filesOnly` の両経路で検証する。既存の [src/git.test.ts](../../packages/starlight-diff/src/git.test.ts#L308) でも `filesOnly` が修正済み原本を返すことを確認する。 <!-- depends: T003 -->
- [x] T005 [P] [US1] [差分状態の表示](../../docs/src/content/docs/ja/developer/specs/001_content-page.md#サイドメニューの追加修正削除表示-1)と[絞り込みの受け入れ条件](../../docs/src/content/docs/ja/developer/specs/003_display-mode-switch.md#差分表示状態による絞り込み)を隔離 fixture のビルド済みサイト・開発サーバーで検証する。既存の削除項目の階層・遷移・本文の検証を維持する。 <!-- depends: T003 -->
- [x] T006 [US1] T004とT005の変更対象ユニット・E2Eファイルを既存のVitest・Playwright設定で実行する。実装前の版で、追加・変更したケースが未実装の振る舞いを検出することを確認し、実行コマンド、失敗したケース名、期待値、実測を [reviews/quality.md](reviews/quality.md) に記録する。 <!-- depends: T004,T005 -->

### 実装と利用者向け説明

- [x] T007 [US1] [ページ変更種別の設計](../../docs/src/content/docs/ja/developer/design/features/sidebar/processing.md#現在のページ)に従い、通常・`filesOnly` の変更一覧に修正原本を含める。本文差分の生成は通常経路で行う。 <!-- depends: T006 -->
- [x] T008 [US1] [サイドメニュー](../../packages/starlight-diff/src/sidebar.ts)で修正ページを既存リンクと状態属性へ対応づけ、削除項目の配置・遷移を維持する。 <!-- depends: T007 -->
- [x] T009 [US1] [packages/starlight-diff/src/components/sidebar-diff.css](../../packages/starlight-diff/src/components/sidebar-diff.css)を変更し、[サイドメニュー仕様](../../docs/src/content/docs/ja/developer/specs/001_content-page.md#サイドメニューの追加修正削除表示)と[絞り込み設計](../../docs/src/content/docs/ja/developer/design/features/displayMode/processing.md#責務境界とサイドメニューの絞り込み)に従って状態表示と表示モードによる絞り込みを実装する。OFFでは既定の表示に戻し、DOM、開閉状態、状態マークは変更しない。 <!-- depends: T008 -->
- [x] T010 [P] [US1] [packages/starlight-diff/README.ja.md](../../packages/starlight-diff/README.ja.md)にサイドメニューのU／M／D表示と差分表示ON／OFFによる絞り込みを、[line-diff-display.md](../../docs/src/content/docs/ja/developer/specs/001_content-page.md#サイドメニューの追加修正削除表示)と[display-mode-switch.md](../../docs/src/content/docs/ja/developer/specs/003_display-mode-switch.md#サイドメニューの絞り込み)に従って説明する。既存の比較設定や本文切り替えの説明を変更しない。 <!-- depends: T003 -->
- [x] T011 [P] [US1] [packages/starlight-diff/README.md](../../packages/starlight-diff/README.md)にT010と同じ利用者向け挙動を英語で追加し、日本語版とU／M／Dの意味、ON／OFFの絞り込み、既存機能の維持を一致させる。 <!-- depends: T003 -->

### Story 検証とレビュー対象版の確定

- [x] T012 [US1] `npm run check`、`npm test`、`ASTRO_PREVIEW_BACKGROUND=0 npm run test:e2e` を実行し、ユニットとビルド済みサイト・開発サーバーのE2E結果を記録する。 <!-- depends: T007,T008,T009,T010,T011 -->
- [x] T013 [US1] T012の成功したテスト実行で [packages/starlight-diff/coverage/](../../packages/starlight-diff/coverage/) の変更箇所カバレッジを確認し、対象ファイル・変更行／分岐・結果・未実行／未計測箇所と代替検証または対象外理由を [reviews/quality.md](reviews/quality.md) に記録する。閾値や未確認の結果を作らない。 <!-- depends: T012 -->
- [x] T014 [US1] [reviews/quality.md](reviews/quality.md) に、今回の比較元、[変更・レビュー範囲](#変更レビュー範囲)に従った各許可・凍結ファイルの相対パスとSHA-256、Node.js／npm／Chromium環境、T012のユニット／E2E結果を記録する。共有ファイルに両ラインへ影響する変更が必要になった場合は、人間へ範囲判断を求める。 <!-- depends: T012,T013 -->

---

## Phase 3: 独立レビューと品質ゲート

**目的**: [共通レビュー運用](../../docs/src/content/docs/ja/developer/rules/review.md)に従い、実装とテストを分離して確認する。現在の対象・条件に合う検証結果は再利用する。

- [x] T015 対象の実装差分を独立レビューし、既存の検証証拠と結論を品質記録に残す。 <!-- depends: T014 -->
- [x] T016 今回の範囲の重大な実装指摘があればテストを固定して修正し、必要な検証と限定再確認を行う。 <!-- depends: T015 -->
- [x] T017 実装の残件と影響を記録する。軽微な提案への承認は不要。 <!-- depends: T016 -->
- [x] T018 実装ラインの結論と必要な検証を確認する。 <!-- depends: T017 -->
- [x] T019 実装を固定し、対象テスト差分を独立レビューして結論を記録する。 <!-- depends: T018 -->
- [x] T020 今回の範囲の重大なテスト指摘があれば実装を固定して修正し、必要な検証と限定再確認を行う。修正後の新規失敗はテストレビュー手順に従う。 <!-- depends: T019 -->
- [x] T021 テストラインの結論と必要な検証を確認する。 <!-- depends: T020 -->
- [x] T022 現在の変更範囲で必要な検証とレビューの結果を照合し、重大な残件の有無を確認する。[完了判定](reviews/quality.md#2026-12-07-完了判定)を参照。 <!-- depends: T018,T021 -->

---

## 依存関係と並行実行

実行可能性は各タスクの依存メタデータが正本。主要経路は次のとおり。

- 準備・設計: T001 → T002 → T003。
- US1テスト先行: T003 → T004・T005 → T006 → T007 → T008 → T009。
- 説明文書はT003後、実装と別ファイルでT010・T011を並行できる。実装タスクT007〜T009は依存がそろった後に順次実施する。
- Story統合と品質基準: T007〜T011 → T012 → T013 → T014。
- レビューゲート: T014 → T015 → T016 → T017 → T018 → T019 → T020 → T021 → T022。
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
- [品質記録](reviews/quality.md)に該当するレビューの結論、重大な残件、検証結果が記録されている。
- タスク進捗は実施と確認の根拠がそろった項目だけ更新する。

## Phase 4: Convergence — 受け入れ検証とレビュー状態

- [x] T023 [US1] 変更ページが0件のfixtureを使い、ビルド済みサイトと開発サーバーの両方で、ONでは全ページ項目・グループが隠れ、OFFでは元の全項目・グループが戻ることを確認するE2Eケースを追加・実行する。 per FR-015 (partial) <!-- depends: T009,T012 -->
- [x] T024 [US1] T023までの最終テスト差分と、限定再確認後に追加され独立確認されていないテスト変更の扱いについて人間の明示判断を得て、次の対応と追跡先を品質記録に残す。判断が得られるまではテストラインを完了扱いにせず、レビュー枠を自動で追加・再利用しない。 per 憲章 VI (partial) <!-- depends: T023 -->
