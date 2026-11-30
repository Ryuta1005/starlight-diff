# 実装タスク：ヘッダーでの差分表示切り替え

**正本**：[機能仕様](../../docs/src/content/docs/ja/specs/line-diff-display.md#差分表示の切り替え)、[設定仕様](../../docs/src/content/docs/ja/specs/plugin-configuration.md)、[設計](../../docs/src/content/docs/ja/design/line-diff-display.md#本文内差分の切り替え)。
**検証**：Vitest／Playwrightと[開発ルール](../../docs/src/content/docs/ja/rules/development.md)。補助ガイドは[quickstart.md](quickstart.md)。
**作業ルール**：テストと実装は所有を分け、仕様・設計本文はタスクへ複製しない。テストは対応する実装より先に追加・実行し、失敗を確認してから実装する。既存のIDと完了状態を維持する。

## 第1段階：準備

- [x] T001 Node.js 24・依存関係・Chromium・既存作業ツリーとサーバーを確認する。
- [x] T002 正本とこの計画の参照を照合し、実装を妨げる矛盾だけを解決する。

## 第2段階：共通基盤

- [x] T003 `packages/starlight-diff/src/index.test.ts` に仮想設定とHeader保持、比較無効時の非登録を検証するテストを追加する。
- [x] T004 [P] `packages/starlight-diff/tests/diff-fixture.ts` に初期値・比較無効・言語・base・上書き・ClientRouterの検証設定を追加する。
- [x] T005 `packages/starlight-diff/src/index.ts` に内部設定と元Header／ThemeSelectの受け渡しを追加する。
- [x] T006 `packages/starlight-diff/src/virtual.d.ts` に必要な仮想モジュール型を定義する。

## 第3段階：US1 必要なときだけ差分を確認する（MVP）

### テスト

- [x] T007 [P] [US1] `packages/starlight-diff/src/toggle-state.test.ts` で保存値の優先・無効値・失敗・base分離を検証する。
- [x] T008 [P] [US1] `packages/starlight-diff/src/body-diff.test.ts` で可逆切り替え用メタデータと元属性の保持を検証する。
- [x] T009 [P] [US1] `packages/starlight-diff/tests/toggle-diff.spec.ts` で本文のON／OFF、差分なし・追加・削除、既存サイドバーを検証する。
- [x] T010 [P] [US1] `packages/starlight-diff/tests/toggle-header.spec.ts` で配置、キーボード・読み上げ、モバイル、カスタムUI併用を検証する。
- [x] T011 [P] [US1] `packages/starlight-diff/tests/toggle-storage.spec.ts` で保持・復元・保存不可・bfcache・ClientRouterを検証する。

### 実装

- [x] T012 [P] [US1] `packages/starlight-diff/src/toggle-state.ts` に保存値と初期値から状態を決める処理を実装する。
- [x] T013 [P] [US1] `packages/starlight-diff/src/body-diff.ts` に可逆切り替えで使う識別情報を追加する。
- [x] T014 [US1] `packages/starlight-diff/src/toggle-body.ts` に本文の退避・復元・破棄時の解放を実装する。
- [x] T015 [US1] `packages/starlight-diff/src/components/DiffToggle.astro` とCSS、公開exportを追加する.
- [x] T016 [US1] `packages/starlight-diff/src/components/ThemeSelect.astro` と `Header.astro` で既存UIを保持しながらボタンを組み込む。
- [x] T017 [US1] `packages/starlight-diff/src/components/MarkdownContent.astro` と本文CSSに差分表示の初期状態を反映する。
- [x] T018 [US1] `packages/starlight-diff/src/index.ts` から比較有効時だけ必要なUIと初期化を登録する。
- [x] T019 [US1] `packages/starlight-diff/src/toggle-controller.ts` に状態同期、保存、ページライフサイクル処理を実装する。
- [x] T020 [US1] `packages/starlight-diff/src/index.ts` と表示コンポーネントへコントローラーを接続する。

### 検証

- [x] T021 [US1] T007–T011と関連テストを実行し、設計の検証条件を満たす。
- [x] T022 [US1] `packages/starlight-diff/tests/line-diff.spec.ts`・`deleted-directory.spec.ts`・`site.spec.ts` を回帰実行する。

## 第4段階：US2 サイトに合った初期状態を指定する

### テスト

- [x] T023 [P] [US2] `packages/starlight-diff/src/index.test.ts` で `defaultVisible` のtrue／false／省略／不正型を検証する。
- [x] T024 [P] [US2] `packages/starlight-diff/tests/toggle-config.spec.ts` で設定の受け入れ条件とビルド失敗を検証する。
- [x] T025 [P] [US2] `packages/starlight-diff/tests/toggle-storage.spec.ts` に初期OFFと保存済み選択の優先を追加する。

### 実装と検証

- [x] T026 [US2] `packages/starlight-diff/src/index.ts` の公開設定に `defaultVisible` を追加し、仕様どおり検証・正規化する。
- [x] T027 [US2] T023–T025を実行し、初期値・保存値・不正設定の結果を確認する。
- [x] T028 [US2] `packages/starlight-diff/src/git.test.ts`・`index.test.ts`・`tests/toggle-config.spec.ts` で既存公開設定を回帰する。

## 第5段階：横断的な仕上げ

- [x] T029 [P] `packages/starlight-diff/README.ja.md` に設定例・切り替えと保証範囲を記載する。
- [x] T030 [P] `packages/starlight-diff/README.md` に日本語版と同じ利用情報を記載する。
- [x] T031 [quickstart.md](quickstart.md)を実装済みの確認方法に保つ。実測結果は事前記入しない。
- [x] T032 `npm run check`・`npm test`・`ASTRO_PREVIEW_BACKGROUND=0 npm run test:e2e`を実行する。
- [x] T033 隔離した `docs/astro.config.mjs` 構成でブラウザー確認し、自分で起動したサーバーを停止・確認する。
- [x] T034 完了した作業だけ進捗へ反映し、必要な仕様・設計変更だけを記録する。

## 独立レビューと完了ゲート

手順は[レビュー運用](../../docs/src/content/docs/ja/rules/review.md)と[speckit-review](../../.agents/skills/speckit-review/SKILL.md)を参照する。既存履歴・回数・判断を保ち、指摘ごとの重複タスクは作らない。実装とテストは別ラインで扱い、他方のファイルを固定する。

### 実装前の設計ゲート（完了済み）

- [x] T035 T001・T002後に対象・比較元・対象版と設計レビュー単位を確定し、レビュー記録へ残した。
- [x] T036 独立設計レビューを行い、REV001–REV003の根拠と指摘の処置・再確認を記録した。
- [x] T037 設計の未解決指摘とP2の人間判断を確認し、設計ゲートを完了した。

### US1・MVPの提供ゲート

- [x] T038 T021・T022後にUS1のカバレッジ範囲、結果、未実行経路を記録する。[レビュー記録](reviews/quality.md)
- [x] T039 T038後にMVP実装ラインを独立レビューし、REV004–REV008・REV014–REV015・REV019を確認する。[レビュー記録](reviews/quality.md)
- [x] T040 実装ラインのP0／P1を実装だけ修正し、テスト固定でユニット／E2E回帰を行い、再レビューする。[レビュー記録](reviews/quality.md)
- [x] T061 人間承認済みの追加1回枠で、残存IMP-001を実装だけ修正し、テスト固定の回帰と独立再レビューを行う。[レビュー記録](reviews/quality.md)
- [x] T041 実装ラインのP2を人間判断へ回し、選択された修正または先送りの処置を記録する。P2なし。[レビュー記録](reviews/quality.md)
- [x] T055 T041後にMVPテストラインを独立レビューし、REV009–REV013・REV020を確認する。
- [x] T050 テストラインのP0／P1をテストだけ修正し、実装固定で回帰・再レビューする。失敗時は人間判断まで停止する。[レビュー記録](reviews/quality.md)
- [x] T062 TST-001向けに順序付きリストの明示 `value` 属性をON／OFF往復で検証するE2Eを追加し、専用のwebServer無効化環境変数をPlaywright標準の既存サーバー再利用設定へ置き換える。実装固定で回帰・再レビューし、テスト失敗時は人間判断まで停止する。[レビュー記録](reviews/quality.md)
- [x] T063 TST-002〜004のテスト改善は利用者が不要と判断。TST-004のブラウザー履歴復帰は利用者が確認済み。[判断記録](reviews/quality.md)
- [x] T064 FR-010の更新をマスタ仕様・設計へ反映し、実装前の独立アーキテクチャレビューを行う。[レビュー記録](reviews/quality.md)
- [x] T065 差分アイコンを切り替えUIの左側に表示し、ON／OFF文字列を使わないトグルスイッチを実装する。実装ラインの固定テストで回帰し、独立再レビューする。
- [x] T066 [US1] Astro ClientRouterの `astro:before-swap` 時点で、保存状態が新ページのHTML・ボタン・本文へ反映されるPlaywright回帰テストを追加する。修正前に失敗、修正後の独立テストレビュー・再検証は[レビュー記録](reviews/quality.md)を参照。
- [x] T067 [US1] ClientRouterのページ交換前に保存済み状態を新ページへ同期し、ON／OFF双方の遷移テストと実装レビューを行う。[レビュー記録](reviews/quality.md)
- [x] T051 テストラインのP2と修正後の失敗を人間判断へ回し、判断を記録する。[判断記録](reviews/quality.md)
- [x] T042 両ラインの指摘処理・人間判断と現在版のユニット／E2E結果を確認する。完了までUS2へ進まない。

### 最終統合の完了ゲート

- [x] T043 T032・T033後にUS1・US2のカバレッジ範囲・結果・未実行経路を記録する。
- [x] T044 最終実装ラインを独立レビューし、REV004–REV008・REV014–REV015・REV019を確認する。
- [x] T045 実装ラインのP0／P1を実装だけ修正し、テスト固定で回帰・再レビューする。
- [x] T046 実装ラインのP2を人間判断へ回し、選択された修正または先送りの処置を記録する。
- [x] T052 T046後に最終テストラインを独立レビューし、REV009–REV013・REV020を確認する。
- [x] T053 テストラインのP0／P1をテストだけ修正し、実装固定で回帰・再レビューする。失敗時は人間判断まで停止する。
- [x] T054 テストラインのP2と修正後の失敗を人間判断へ回し、必要な引き渡し・再確認を完了する。
- [x] T047 全レビュー判断と現在の実装／テスト組み合わせのユニット／E2E成功を確認し、T034で進捗を確定する。
- [x] T068 最終実装レビューのIMP-FINAL-001を実装だけで修正し、テスト固定の回帰と独立再レビューで404の境界を確認する。

### 追加の設計レビュー履歴（完了）

- [x] T048 C1の配置保証を限定レビューした。詳細は[レビュー記録](reviews/quality.md)を参照。
- [x] T049 C1-L01の人間判断Aに従い、後続置換を保証対象外として仕様・設計・導入説明へ反映した。
- [x] T056 C1-R2-01に従い、他プラグインの先行・後続登録を併用検証へ反映した。
- [x] T057 003-D01：bfcache復帰とClientRouter交換で状態の寿命を分けた。
- [x] T058 003-D02：比較基準なしで公開コンポーネントのimportが解決し、動作を登録しない扱いを反映した。
- [x] T059 003-D03：ON／OFF往復の期待結果を区別した。
- [x] T060 003-D04：原本列挙に `docsDir`・`docsPattern` と省略時の既定値を反映した。

### 依存関係と実行順序

T035 → T036 → T037 → T003–T022 → T038 → T039 → T040 → T061 → T041 → T055 → T050 → T062 → T064 → T065 → T066 → T067 → T063 → T051 → T042 → T023–T033 → T043 → T044 → T045 → T046 → T052 → T053 → T054 → T047 → T034。T048・T049・T056–T060は完了済みの追加設計履歴。各ラインの再確認・停止条件は正本のレビュー運用に従う。
