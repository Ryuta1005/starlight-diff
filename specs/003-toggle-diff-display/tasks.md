# 実装タスク：ヘッダーでの差分表示切り替え

**入力**: [仕様変更履歴](spec.md)、[設計変更履歴](plan.md)、[調査](research.md)、[データモデル参照](data-model.md)、[契約参照](contracts/toggle-display.md)、[検証ガイド](quickstart.md)。
**正本**: [機能仕様](../../docs/src/content/docs/ja/developer/specs/003_display-mode-switch.md#差分表示の切り替え)、[設定仕様](../../docs/src/content/docs/ja/developer/specs/004_plugin-configuration.md)、[マスタ設計](../../docs/src/content/docs/ja/developer/design/features/displayMode/processing.md)。詳細な要件・制約はここへ複製せず、各タスクから参照する。
**テスト**: 仕様の受け入れ条件と検証ガイド、設計のVitest・Playwright方針に従い、テスト作成・実行を含める。テストを先に追加し、対象機能が未実装のため失敗することを確認してから実装する。
**表記**: `T###` は実行順のID、`[P]` は指定した先行タスク完了後に別ファイルで並行作業できるタスク、`[US#]` はユーザーストーリー。ファイルパスはリポジトリルート相対。未存在のパスは作成予定。

## 対象範囲とユーザーストーリー

- **US1（P1・MVP）必要なときだけ差分を確認する**: 読者がヘッダーで切り替え、通常本文と差分本文を往復し、選択を保持する。[利用シナリオ](../../docs/src/content/docs/ja/developer/specs/001_content-page.md#必要なときだけ差分を確認する)、FR-009〜FR-011・FR-013・FR-014・NFR-002〜NFR-005に対応する。
- **US2（P2）サイトに合った初期状態を指定する**: サイトの利用者が `defaultVisible` を指定し、保存済み選択がなければ設定値から開始する。[設定の利用シナリオ](../../docs/src/content/docs/ja/developer/specs/004_plugin-configuration.md#利用シナリオ)、FR-012と関連するFR-013・FR-014・NFR-005に対応する。
- P1・P2はこの実装計画で付けた順序であり、マスタ仕様の優先度ではない。
- `baseBranch`・`docsDir`・`docsPattern` は既存公開契約として維持し、新設しない。設定仕様全体の回帰確認は含めるが、未定義の入力条件を推測して新仕様にしない。
- [toggle-config.md](checklists/toggle-config.md)の未チェック状態は未承認を意味する。実装着手時には所定のチェックリストゲートを適用し、タスク生成や実装のために承認マーカーを変更しない。指摘が確定した場合は正本へ反映してから対象タスクを進める。

## 第1段階：準備

**目的**: 既存プロジェクトと依存関係を再利用し、今回の変更範囲と検証環境を確定する。新しいプロジェクトやUI・保存ライブラリーは追加しない。

- [x] T001 [package.json](../../package.json)、[プラグイン設定](../../packages/starlight-diff/package.json)、[開発ルール](../../docs/src/content/docs/ja/developer/rules/development.md)に従ってNode.js 24・依存関係・Chromiumと既存検査コマンドの実行環境を確認し、自分の変更と既存作業ツリー・起動済みサーバーを識別する。
- [x] T002 [spec.md](spec.md)・[plan.md](plan.md)の参照先と[検証ガイド](quickstart.md)を照合し、[checklists/toggle-config.md](checklists/toggle-config.md)の状態を変更せず、未決事項や仕様と設計の保証範囲の相違が実装を妨げる場合は正本で判断を得る。

## 第2段階：共通基盤

**目的**: 両ストーリーが使う設定の受け渡し、元コンポーネントの保持、隔離検証環境を用意する。この段階完了までストーリーの実装を開始しない。

- [x] T003 [packages/starlight-diff/src/index.test.ts](../../packages/starlight-diff/src/index.test.ts)に、両状態の内部設定仮想モジュール・元Header／ThemeSelectの保持・比較基準未設定時に自動UI、比較用integration、切り替えスクリプトを登録しないことの契約テストを追加する。[契約参照](contracts/toggle-display.md)と[ヘッダー設計](../../docs/src/content/docs/ja/developer/design/features/displayMode/architecture.md#表示対象と配置)に従い、相対指定・既存props／スロット・自己参照回避も対象にする。
- [x] T004 [P] [packages/starlight-diff/tests/diff-fixture.ts](../../packages/starlight-diff/tests/diff-fixture.ts)を拡張し、検証コピーだけで初期設定・比較無効・Astro base・言語・コンポーネント上書き・ClientRouterを指定できるようにする。[配置の補助条件](../../docs/src/content/docs/ja/developer/specs/003_display-mode-switch.md#カスタムヘッダーと併用の補助条件)用に、拡張ポイントを使うヘッダー、独自テーマ操作と手動組み込みのヘッダー、テーマ操作の周辺にUIを追加する検証用プラグインを用意する。併用の補助1件には[検証設計（当時の設計）](https://github.com/Ryuta1005/starlight-diff/blob/796635c5a5eaa65dc75d38fc8835164c68ea39eb/docs/src/content/docs/ja/developer/design/display-mode-switch.md#切り替えの検証設計)に従い、差分プラグインが登録時点の上書きを保持する先行登録構成と、検証用プラグインが差分ボタンを含む組み込みを保持する後続登録構成の両方を用意する。通常本文照合用の比較無効コピーと差分コピーを同じ現行原本から用意し、ビルド／開発サーバーと確実な後片付けを維持する。
- [x] T005 [packages/starlight-diff/src/index.ts](../../packages/starlight-diff/src/index.ts)に比較有効時の元Header／ThemeSelectの再エクスポートと、比較処理から独立した `virtual:starlight-diff/config` の内部設定受け渡しを追加する。[プラグイン設計](../../docs/src/content/docs/ja/developer/design/overall/processing.md#プラグイン設定と登録)に従い、比較無効時は判別値のみ、有効時は初期値と正規化したbaseも供給し、この段階では初期ONを維持する。両状態の内部設定はこの段階で揃え、公開 `defaultVisible` の追加はT026で行う。比較処理の登録判定は変更しない。
- [x] T006 [packages/starlight-diff/src/virtual.d.ts](../../packages/starlight-diff/src/virtual.d.ts)に設定・Header・ThemeSelectの仮想モジュール型を追加し、T003のテストと型検査で共通基盤を確認する。設定型は[マスタモデルの表示設定](../../docs/src/content/docs/ja/developer/design/features/displayMode/processing.md#表示状態のモデルと保存)に従い、有効／無効を判別し、初期値とbaseは有効時に限って利用できるようにする。

**チェックポイント**: 元コンポーネントと既存比較経路を保ったまま、内部初期値・baseを受け渡せる。

## 第3段階：US1 必要なときだけ差分を確認する（P1・MVP）

**目標**: 初期ONから切り替え・状態保持・復元を利用でき、既存のサイドメニューと削除ページを維持する。
**独立検証**: 有効な比較基準と初期ONの隔離サイトで、追加・削除・置き換えの3往復、差分なし／追加／削除ページ、広い画面・320px相当、キーボード、ページ移動・再読み込み・別タブ・次回閲覧・保存削除・保存不可を確認する。本文構造・読み上げ対象・重複0件・既存機能が仕様どおりであることを判定する。T009〜T011で比較無効時の手動 import、実 bfcache 復帰、ClientRouter の交換も検証し、US2の公開設定に依存しない。初期falseの組み合わせはUS2で補完する。

### テストの追加

- [x] T007 [P] [US1] packages/starlight-diff/src/toggle-state.test.tsを作成し、[モデル参照](data-model.md)が指す[状態決定・保存の設計](../../docs/src/content/docs/ja/developer/design/features/displayMode/processing.md#表示状態のモデルと保存)に対して、保存値の優先・欠損・不正値・アクセス／読み出し／書き込み例外・baseの分離・初期化時に保存しない契約を検証する。ストレージを注入可能にして追加のDOM依存を不要にする。
- [x] T008 [P] [US1] [packages/starlight-diff/src/body-diff.test.ts](../../packages/starlight-diff/src/body-diff.test.ts)に可逆制御用メタデータと元属性のテストを追加する。[本文の可逆操作設計（当時の設計）](https://github.com/Ryuta1005/starlight-diff/blob/796635c5a5eaa65dc75d38fc8835164c68ea39eb/docs/src/content/docs/ja/developer/design/display-mode-switch.md#一つの本文を可逆に切り替える)に従い、追加節／ページ、削除ブロック／項目、置き換え、入れ子リスト、`start`・`reversed`・明示 `value`、通常の `ins`／`del` との識別を含める。
- [x] T009 [P] [US1] packages/starlight-diff/tests/toggle-diff.spec.tsを作成し、[機能仕様の受け入れ条件](../../docs/src/content/docs/ja/developer/specs/003_display-mode-switch.md#差分表示の切り替え-1)に対応する本文の往復・追加ページ・変更なし・比較基準なし・サイドメニュー／削除ページの検証をビルド／開発モードで定義する。3往復の各OFFで旧内容の非表示・読み上げ除外と比較無効の通常本文との照合、各ONで削除・置き換え前の差分復元を判定する。両状態とも重複0件と既存要素の動作維持を[検証設計（当時の設計）](https://github.com/Ryuta1005/starlight-diff/blob/796635c5a5eaa65dc75d38fc8835164c68ea39eb/docs/src/content/docs/ja/developer/design/display-mode-switch.md#切り替えの検証設計)に従って確認する。
- [x] T010 [P] [US1] packages/starlight-diff/tests/toggle-header.spec.tsを作成し、[ヘッダー設計](../../docs/src/content/docs/ja/developer/design/features/displayMode/architecture.md#表示対象と配置)と[UI契約](../../docs/src/content/docs/ja/developer/design/features/displayMode/architecture.md#ボタンの-ui-契約)に対応する自動配置・Enter／Space・フォーカス・視覚／読み上げ状態・日英ラベルと他言語フォールバック・長いタイトル・モバイルメニューを両モードで検証する。[配置の基本4件と補助3件](../../docs/src/content/docs/ja/developer/specs/003_display-mode-switch.md#ヘッダーの配置と操作-1)に従い、追加UIのない標準構成だけで直左を判定する。カスタムヘッダーへの自動配置、他プラグインとの併用、独自テーマ直埋込み向けの手動組み込みと代替ボタンの重複なしを別ケースで確認する。併用の補助1件では、T004の先行・後続登録の両構成で既存UIの維持と差分ボタンの自動配置・操作を両モードで検証する。後続置換の保証除外は[NFR-002](../../docs/src/content/docs/ja/developer/specs/003_display-mode-switch.md#互換性)に従い、狭い画面の操作はNFR-004で確認する。ボタン欠落を許容する成功ケースは追加しない。
  - 比較基準なしの手動 import は、T004の独自テーマ操作のヘッダーに手動組み込みを残し、プラグイン設定を維持した比較無効構成で別途検証する。[検証設計（当時の設計）](https://github.com/Ryuta1005/starlight-diff/blob/796635c5a5eaa65dc75d38fc8835164c68ea39eb/docs/src/content/docs/ja/developer/design/display-mode-switch.md#切り替えの検証設計)に従い、ビルド成功・開発時のページ表示、ボタン描画とクライアント動作がないことを確認する。配置の条件件数には加えない。
- [x] T011 [P] [US1] packages/starlight-diff/tests/toggle-storage.spec.tsを作成し、[FR-013・NFR-005](../../docs/src/content/docs/ja/developer/specs/003_display-mode-switch.md#初期状態と読者の選択)の初期ONに関する保持・復元・保存削除・保存不可と、設計の不正値・読み出しのみ可能・base分離・テーマキー独立を両モードで検証する。[検証設計（当時の設計）](https://github.com/Ryuta1005/starlight-diff/blob/796635c5a5eaa65dc75d38fc8835164c68ea39eb/docs/src/content/docs/ja/developer/design/display-mode-switch.md#切り替えの検証設計)に従い、OFF離脱→保存値ON→実bfcache復帰と、ClientRouterの旧DOM解放・新DOM登録を別経路で確認する。保存データを含む新しいブラウザーコンテキストで次回閲覧を評価し、既存タブの即時同期は要求しない。

### 実装

- [x] T012 [P] [US1] packages/starlight-diff/src/toggle-state.tsを作成し、[data-model.mdの表示設定・保存された選択・ページの表示状態](data-model.md)の参照先に従って状態決定・保存キー・例外保護・初期値への復帰を実装する。制約の正本は[表示状態のモデルと保存](../../docs/src/content/docs/ja/developer/design/features/displayMode/processing.md#表示状態のモデルと保存)とし、保存APIや保存値の制約をここで再定義しない。
- [x] T013 [P] [US1] [packages/starlight-diff/src/body-diff.ts](../../packages/starlight-diff/src/body-diff.ts)で、[data-model.mdの本文の可逆操作](data-model.md)の参照先に従い専用ラッパー／項目の種別・元属性の有無と値を出力する。変更行の比較アルゴリズムと旧内容の安全な静的描画は維持する。
- [x] T014 [P] [US1] packages/starlight-diff/src/toggle-body.tsを作成し、T013の出力を使って[本文の可逆操作設計（当時の設計）](https://github.com/Ryuta1005/starlight-diff/blob/796635c5a5eaa65dc75d38fc8835164c68ea39eb/docs/src/content/docs/ja/developer/design/display-mode-switch.md#一つの本文を可逆に切り替える)の登録・退避・展開・復元・冪等適用・本文廃棄時の解放を実装する。同一DOM凍結時は記録を保持する。[ライフサイクル設計](../../docs/src/content/docs/ja/developer/design/features/displayMode/processing.md#初期化とページのライフサイクル)に従い、DOM全体の置換や本文の複製を行わない。
- [x] T015 [P] [US1] packages/starlight-diff/src/components/DiffToggle.astroとpackages/starlight-diff/src/components/diff-toggle.cssを作成し、[ボタンのUI契約](../../docs/src/content/docs/ja/developer/design/features/displayMode/architecture.md#ボタンの-ui-契約)に従うラベル・ネイティブ操作・初期化前だけ非操作の状態を用意する。[手動組み込みの設計](../../docs/src/content/docs/ja/developer/design/features/displayMode/architecture.md#表示対象と配置)に従い[packages/starlight-diff/package.json](../../packages/starlight-diff/package.json)の `exports` に公開コンポーネントのエントリーを追加し、T010で公開importによる組み込みを確認する。共通基盤の内部設定をサーバー側で判定し、比較無効時は描画せず、コンポーネントから切り替えスクリプトを登録しない。状態の更新と操作可能化はT019の制御に委ねる。
- [x] T016 [US1] packages/starlight-diff/src/components/ThemeSelect.astroとpackages/starlight-diff/src/components/Header.astroを作成し、[ヘッダーへの組み込み](../../docs/src/content/docs/ja/developer/design/features/displayMode/architecture.md#表示対象と配置)に従ってT015のボタンと登録時点の元コンポーネントを組み合わせる。標準構成と拡張ポイントを使うカスタムヘッダーへ自動配置し、狭い画面の代替領域を確保する。既存props・スロット・検索・テーマ・言語選択・ソーシャルリンクと他プラグインのUIを保持し、厳密な隣接のために内部UIを並べ替えない。後続プラグインとの併用の対応範囲は[NFR-002](../../docs/src/content/docs/ja/developer/specs/003_display-mode-switch.md#互換性)、狭い画面での操作はNFR-004に従い、保証外の置換への強制再配置や新たな手動対応を追加しない。
- [x] T017 [US1] [packages/starlight-diff/src/components/MarkdownContent.astro](../../packages/starlight-diff/src/components/MarkdownContent.astro)と[packages/starlight-diff/src/components/body-diff.css](../../packages/starlight-diff/src/components/body-diff.css)で専用本文スコープとON／OFFの初期装飾を追加する。[初期化設計](../../docs/src/content/docs/ja/developer/design/features/displayMode/processing.md#初期化とページのライフサイクル)に従い初期OFFでも旧内容を読み上げ対象から除外し、差分なし・削除ページ・通常の `ins`／`del` ・サイドバーには作用させない。
- [x] T018 [US1] [packages/starlight-diff/src/index.ts](../../packages/starlight-diff/src/index.ts)で、比較有効時に限りT016のラッパーとhead-inline初期化を登録する。[初期化設計](../../docs/src/content/docs/ja/developer/design/features/displayMode/processing.md#初期化とページのライフサイクル)に従い設定を安全にシリアライズし、クライアントへ原本パス・Git処理を渡さず、既存Headを置き換えない。
- [x] T019 [US1] packages/starlight-diff/src/toggle-controller.tsを作成し、T012・T014・T015を統合して全ボタンと本文の同期、ヘッダー内の専用ボタンの可視性による代替ボタン判定、画面幅変更、保存とページライフサイクルを実装する。[ヘッダー設計](../../docs/src/content/docs/ja/developer/design/features/displayMode/architecture.md#表示対象と配置)に従い手動組み込みのボタンも同じ制御に登録し、代替ボタンを重複表示しない。独自テーマ操作の位置は推測しない。[モデル参照](data-model.md)のページ状態と[初期化設計](../../docs/src/content/docs/ja/developer/design/features/displayMode/processing.md#初期化とページのライフサイクル)に従い、bfcache・ClientRouter・多重登録防止・旧ノード参照の解放を含める。
- [x] T020 [US1] T019の制御スクリプトを比較有効の組み込みでのみ登録し、[packages/starlight-diff/src/components/MarkdownContent.astro](../../packages/starlight-diff/src/components/MarkdownContent.astro)とpackages/starlight-diff/src/components/Header.astroの表示に接続する。差分なしページや削除ページから始めても全ボタンの状態を初期化できるようにし、本文操作の完了とボタン状態の同期後に操作可能とする。

### ストーリーの検証

- [x] T021 [US1] [packages/starlight-diff/vitest.config.ts](../../packages/starlight-diff/vitest.config.ts)の既存構成でT007・T008と関連する既存ユニットテストを実行し、T009〜T011を[packages/starlight-diff/playwright.config.ts](../../packages/starlight-diff/playwright.config.ts)でビルド／開発モードそれぞれ実行する。失敗は該当実装・テストファイルで修正し、US1の独立検証基準を満たすことを確認する。
- [x] T022 [US1] [packages/starlight-diff/tests/line-diff.spec.ts](../../packages/starlight-diff/tests/line-diff.spec.ts)・[packages/starlight-diff/tests/deleted-directory.spec.ts](../../packages/starlight-diff/tests/deleted-directory.spec.ts)・[packages/starlight-diff/tests/site.spec.ts](../../packages/starlight-diff/tests/site.spec.ts)を回帰実行し、ONでの既存表示とOFFでのサイドメニュー／削除ページの維持を確認する。

**チェックポイント**: US1は初期ONのまま独立して提供・検証できるが、提供には実装T038〜T041・テストT055 → T050 → T051とT042の全体品質ゲート通過を要する。本文初期falseの公開設定はまだ追加していない。

## 第4段階：US2 サイトに合った初期状態を指定する（P2）

**目標**: 公開設定を追加し、サイトの初期値と保存済み選択を矛盾なく適用する。
**独立検証**: 同一原本の隔離サイトでtrue・false・省略・不正型を比較し、保存なしでは指定した初期状態、保存ありでは選択優先となることを確認する。初期falseでも比較基準不在はビルド失敗、比較基準省略は機能未提供となることを確認する。

### テストの追加

- [x] T023 [P] [US2] [packages/starlight-diff/src/index.test.ts](../../packages/starlight-diff/src/index.test.ts)に[設定仕様のFR-012と無効な設定](../../docs/src/content/docs/ja/developer/specs/004_plugin-configuration.md#本文内差分の初期表示)に対するtrue・false・省略・不正型のテストを追加する。初期falseでも比較処理が登録され、比較基準省略時はT003のとおり内部設定による無効判別だけを供給して比較処理・自動UI・切り替えスクリプトを登録しないことを検証する。
- [x] T024 [P] [US2] packages/starlight-diff/tests/004-plugin-config/toggle-config.spec.tsを作成し、[設定仕様の初期表示3件](../../docs/src/content/docs/ja/developer/specs/004_plugin-configuration.md#本文内差分の初期表示-1)を両モードで検証する。不正型と初期falseでの基準ブランチ不在はビルド失敗として検証し、比較基準省略と初期falseの違いも確認する。
- [x] T025 [P] [US2] packages/starlight-diff/tests/toggle-storage.spec.tsに、[選択保持の受け入れ条件](../../docs/src/content/docs/ja/developer/specs/003_display-mode-switch.md#初期状態と読者の選択-1)の初期false・読者ON・差分なしページ経由・次回閲覧を追加する。T011の初期ON側と合わせて5件の保持／復元および1件の保存不可条件を網羅する。

### 実装と検証

- [x] T026 [US2] [packages/starlight-diff/src/index.ts](../../packages/starlight-diff/src/index.ts)の公開 `StarlightDiffConfig` に `defaultVisible` を追加し、[設定仕様](../../docs/src/content/docs/ja/developer/specs/004_plugin-configuration.md#本文内差分の初期表示)に従って検証・正規化し、T005の内部設定の比較有効側に渡す。比較無効側は[マスタモデル](../../docs/src/content/docs/ja/developer/design/features/displayMode/processing.md#表示状態のモデルと保存)の判別値のみのままとし、既存3設定の意味や比較処理を変更しない。
- [x] T027 [US2] T023〜T025を[packages/starlight-diff/vitest.config.ts](../../packages/starlight-diff/vitest.config.ts)・[packages/starlight-diff/playwright.config.ts](../../packages/starlight-diff/playwright.config.ts)で実行し、最初に操作可能な時点のボタンと本文の一致、保存済み選択の優先、不正型、初期OFFでの比較失敗を確認する。
- [x] T028 [US2] [packages/starlight-diff/src/git.test.ts](../../packages/starlight-diff/src/git.test.ts)・[packages/starlight-diff/src/index.test.ts](../../packages/starlight-diff/src/index.test.ts)とpackages/starlight-diff/tests/004-plugin-config/toggle-config.spec.tsで、[設定仕様全体の既存契約](../../docs/src/content/docs/ja/developer/specs/004_plugin-configuration.md#比較基準と対象原本)の回帰範囲を照合し、不足する検証だけ追加する。基準省略／空値／ブランチ種別、既定・相対・絶対ディレクトリ、包含／除外・配列順・大小文字・dotfile・拡張子、削除原本にも適用する条件を対象とし、未定義の入力挙動を新設しない。

**チェックポイント**: 設定仕様の初期3件と機能仕様の14件を合わせた基本17件、および配置の補助3件が揃い、US1・US2の要件を満たす。

## 第5段階：横断的な仕上げ

- [x] T029 [P] [packages/starlight-diff/README.ja.md](../../packages/starlight-diff/README.ja.md)に `defaultVisible` の利用例・切り替え・保存の前提と制限を追加する。[FR-009の標準配置](../../docs/src/content/docs/ja/developer/specs/003_display-mode-switch.md#ヘッダーの配置と操作)と[NFR-002の互換性保証](../../docs/src/content/docs/ja/developer/specs/003_display-mode-switch.md#互換性)に従い、通常の自動配置、独自テーマ直埋込み向けの例外的な手動組み込み、保持する他プラグイン併用の対応範囲、破棄する後続置換の保証除外、カスタムUI・他プラグイン併用時の並び順の制限を分けて説明する。破棄するプラグイン向けの手動対応や特定の登録順序を必須にせず、公開設定の説明を[設定マスタ仕様](../../docs/src/content/docs/ja/developer/specs/004_plugin-configuration.md)と整合させる。
- [x] T030 [P] [packages/starlight-diff/README.md](../../packages/starlight-diff/README.md)にT029と同じ利用契約・併用の対応範囲と保証除外を英語で反映し、[NFR-002](../../docs/src/content/docs/ja/developer/specs/003_display-mode-switch.md#互換性)と[UI契約とヘッダー設計](../../docs/src/content/docs/ja/developer/design/features/displayMode/architecture.md#表示対象と配置)に対応した例と制限を示す。
- [x] T031 [quickstart.md](quickstart.md)の「次の工程で確定」の案内を実装済みのテストファイルへの参照へ更新し、初期3件・機能14件・配置の補助3件とその他の補助検証の実行範囲を対応付ける。仕様・設計の本文は複製せず、手動テストの実測欄は作成・事前入力しない。
- [x] T032 [package.json](../../package.json)の `check`・`test`・`test:e2e` を実行し、型・整形・lint・ユニット・E2Eの全体回帰を確認する。修正は今回の変更範囲に限定し、T009〜T011・T024でビルド／開発の両方と異常系が評価されたことを再確認する。
- [x] T033 [docs/astro.config.mjs](../../docs/astro.config.mjs)を使う隔離コピーで[quickstart.md](quickstart.md)のブラウザー確認を実施し、受け入れ条件の基本17件・配置の補助3件とその他の補助検証の根拠を記録する。自分で起動したサーバーを停止して停止状態を確認し、ユーザー既存サーバー・ステージ・原本を変更しない。公開する証拠は相対パスを使い、ホームパス・ユーザー名・エディター内部パスを除外する。
- [x] T034 [tasks.md](tasks.md)の実施済みタスクだけに進捗を反映し、要件や設計に判断変更が生じた場合に限り正本と[spec.md](spec.md)・[plan.md](plan.md)の変更履歴を更新する。レビュー所有の[checklists/toggle-config.md](checklists/toggle-config.md)の承認状態を実装完了の代用として変更しない。

## 独立レビューと完了ゲート

既存のT001〜T034は採番・進捗を維持する。追加IDは数値順ではなく、以下の明示的な依存関係で実行する。
運用の詳細は [独立レビューの運用](../../docs/src/content/docs/ja/developer/rules/review.md)、進行は [speckit-review](../../.agents/skills/speckit-review/SKILL.md) を参照する。
すべてのレビュー票は [reviews/quality.md](reviews/quality.md)。生成しただけでチェックや結果を付けない。
実装とテストは別ラインで実施する。実装ラインはテスト品質をレビューせず、テスト・ヘルパー・fixture・スナップショット・テスト設定を固定して回帰実行する。テストラインは実装・実行時設定を固定する。回数・指摘・ゲートは段階とライン別に記録し、テスト修正後の失敗はレポート・推奨を提示して人間判断まで停止する。

### 実装前の設計ゲート

- [x] T035 T001・T002後に[reviews/quality.md](reviews/quality.md)の対象を確定する。[spec.md](spec.md)・[plan.md](plan.md)の正本参照、比較元、対象ファイル・版、レビュー単位、既存変更との境界を記録し、設計・MVP・最終統合の依存関係を確認する。
- [x] T036 T035後に[speckit-review](../../.agents/skills/speckit-review/SKILL.md)を設計段階で実行し、[マスタ設計](../../docs/src/content/docs/ja/developer/design/features/displayMode/processing.md)を新しい `quality-reviewer` で独立レビューする。P0／P1は別の `quality-remediator` で修正・検証し、初回込み最大3回で再確認する。具体的な修正タスクは追加IDで記録し、REV001〜REV003と履歴の根拠を[reviews/quality.md](reviews/quality.md)へ残す。上限・振動・判断不足・検証失敗では停止する。
- [x] T037 T036の自動修正終了後、[reviews/quality.md](reviews/quality.md)の設計P2を全件人間判断へ回す。修正を選んだものだけを独立再確認し、先送りは承認・追跡先・解消条件を記録する。P2がない場合も実際のレビュー根拠で判断タスクを終える。REV001〜REV003が現在版の根拠と全指摘の処理を伴ってチェック済みになるまでT003〜T033の実装・テスト・fixture変更を開始しない。

### US1・MVPの提供ゲート

- [x] T038 T021・T022後にUS1・T003〜T022の変更実装のカバレッジを計測し、対象・結果・未実行／未計測経路の情報を[reviews/quality.md](reviews/quality.md)へ記録する。品質判断とテスト改善はT055 → T050 → T051のテストラインで行う。[Vitest設定](../../packages/starlight-diff/vitest.config.ts)で計測準備が必要ならレビュー凍結前の準備タスクとして追加し、ユニット／E2Eを再実行して基準版を確定する。閾値を捏造しない。
- [x] T039 T038後に[speckit-review](../../.agents/skills/speckit-review/SKILL.md)をUS1・T003〜T022のMVP・実装ラインで実行する。実装のみを新しいレビュアーで規約・アーキテクチャの別結果として確認し、REV004〜REV008・REV014〜REV015・REV019と対象／凍結版・回数・指摘を[reviews/quality.md](reviews/quality.md)へ記録する。テスト品質レビューは行わない。
- [x] T040 T039の実装P0／P1を別の修正担当で実装だけ修正する。テスト・ヘルパー・fixture・スナップショット・テスト設定は変更せず、`npm test` と `ASTRO_PREVIEW_BACKGROUND=0 npm run test:e2e` を回帰ゲートとして実行し、不変を照合する。[reviews/quality.md](reviews/quality.md)のMVP・実装単位で初回込み最大3回の独立再レビューを行い、3回目に残存・検証失敗なら停止する。テストを変えて通さない。
- [x] T041 T040の自動修正終了後、[reviews/quality.md](reviews/quality.md)のMVP・実装P2を人間判断へ回し、選択された実装修正だけを固定テストで検証・独立再確認する。先送りは承認・追跡先・解消条件を記録する。実装ラインのゲート確認後にT055へ進み、テスト品質やテスト修正をこのラインに混ぜない。
- [x] T042 T051後に[reviews/quality.md](reviews/quality.md)のREV001〜REV020をMVP現在版の根拠、実装・テスト両ラインの指摘処理と人間判断、現在の組み合わせのユニット／E2E回帰成功と照合する。失敗の原因判断待ちも未完了。通過までUS1提供・T023〜T028開始を行わず、MVP履歴を後続変更への承認として流用しない。

### 最終統合の完了ゲート

- [x] T043 T032・T033後にUS1・US2・T003〜T033の統合変更のカバレッジを計測し、MVP後の追加・変更経路、未実行・未計測の情報を[reviews/quality.md](reviews/quality.md)へ記録する。品質判断とテスト改善はT052〜T054で行う。計測準備でテスト設定を変える場合は凍結前に検証して基準版を確定し、MVPの割合だけで最終対象を承認しない。
- [x] T044 T043後に[speckit-review](../../.agents/skills/speckit-review/SKILL.md)を最終統合・実装ラインで実行し、T003〜T033の実装・文書・実行時設定を新しいレビュアーで規約・アーキテクチャの別結果として確認する。テスト品質は扱わず、現在版に対応するREV004〜REV008・REV014〜REV015・REV019と凍結版・指摘・回数を[reviews/quality.md](reviews/quality.md)へ記録する。
- [x] T045 T044の実装P0／P1を別の修正担当で実装だけ修正し、テストコード・ヘルパー・fixture・スナップショット・テスト設定を固定してユニット／E2Eを回帰実行する。最終統合・実装単位の初回込み最大3回で独立再レビューし、[reviews/quality.md](reviews/quality.md)に履歴を残す。MVPの残存指摘の付け替えやテスト変更による回避をせず、失敗・上限では停止する。
- [x] T046 T045の自動修正終了後、[reviews/quality.md](reviews/quality.md)の最終統合・実装P2を人間判断へ回す。選択された実装修正だけを固定テストで検証・再レビューし、先送りは承認・追跡先・解消条件を確認する。実装ラインのゲート確認後にT052へ進み、判断を推測しない。
- [x] T047 T054後に[reviews/quality.md](reviews/quality.md)の全REV、実装・テスト両ラインの現在版根拠・全指摘・人間判断・停止／再開履歴、最新の組み合わせのユニット／E2E成功を照合する。テスト失敗の原因判断待ちを完了扱いにせず、通過後だけT034で最終進捗を確定する。後続修正の影響項目は回数を保持して再確認する。

- [x] T061 最終統合レビューのIMP-FINAL-001を修正し、テスト固定の回帰と実装・テスト両ラインの独立レビューで404境界と統合結果を確認する。[レビュー記録](reviews/quality.md)

### テスト専用ライン（既存IDを維持した追加工程）

- [x] T055 T041の実装ゲート後に[speckit-review](../../.agents/skills/speckit-review/SKILL.md)をMVP・テストラインで実行する。US1・T003〜T022のテストと専用ヘルパー・fixture・設定だけをレビューし、REV009〜REV013・REV020、固定した実装／実行時設定版、修正前ユニット／E2E結果、指摘・回数を[reviews/quality.md](reviews/quality.md)に記録する。実装品質レビューや実装修正は行わない。
- [x] T050 T055のテストP0／P1を別の修正担当でテスト専用部分だけ修正し、固定実装でユニット／E2Eを実行する。MVP・テスト単位の初回込み最大3回で独立再レビューする。失敗が出たら[失敗レポートのテンプレート](../../.agents/skills/speckit-review/assets/test-failure-report-template.md)でreviews/failures/配下に前後の差分・結果・原因候補・根拠・推奨を記録して人間へ質問し、実装・テストを勝手に変えて通さず停止する。[reviews/quality.md](reviews/quality.md)に判断ID・履歴を関連付ける。
- [x] T051 T050の自動修正終了後、[reviews/quality.md](reviews/quality.md)のMVP・テストP2と失敗の原因／対応を人間判断に回す。選択されたテスト修正は実装を固定して再確認し、実装修正の判断なら承認テスト版を固定して別の実装ラインへ引き渡す。消費回数と停止履歴を保持し、影響する両ラインの再確認・最新ユニット／E2E成功まで未完了とする。失敗がなければ実際の検証根拠を記録する。
- [x] T052 T046の実装ゲート後に[speckit-review](../../.agents/skills/speckit-review/SKILL.md)を最終統合・テストラインで実行する。US1・US2・T003〜T033のテスト専用部分を対象にREV009〜REV013・REV020を確認し、固定実装／実行時設定版、修正前ユニット／E2E結果、テスト品質・カバレッジの判断を[reviews/quality.md](reviews/quality.md)へ記録する。実装品質レビューや実装修正を混ぜない。
- [x] T053 T052のテストP0／P1を別の修正担当でテスト専用部分だけ修正し、固定実装でユニット／E2Eを実行する。最終統合・テスト単位の初回込み最大3回で独立再レビューする。失敗が出たら[失敗レポートのテンプレート](../../.agents/skills/speckit-review/assets/test-failure-report-template.md)でreviews/failures/配下に前後の差分・結果・原因候補・根拠・推奨をまとめて人間へ質問し、判断前の追加修正・自動巻き戻しをせず停止する。[reviews/quality.md](reviews/quality.md)に判断ID・履歴を関連付ける。
- [x] T054 T053の自動修正終了後、[reviews/quality.md](reviews/quality.md)の最終統合・テストP2と失敗の原因／対応の人間判断を確認する。テスト修正なら実装固定、実装修正なら承認テスト版を固定した別ラインへの引き渡しと必要な再確認を行う。回数・停止履歴・先送りの追跡先を保持し、原因判断待ちや検証失敗を完了にしない。両ラインの現在版の根拠と最新ユニット／E2E成功を揃えてT047へ進む。

## 依存関係と実行順序

```mermaid
flowchart TD
  Setup[第1段階 T001-T002] --> Design[設計ゲート T035-T037]
  Design --> Foundation[第2段階 T003-T006]
  Foundation --> US1[US1 T007-T022 初期ONのMVP]
  US1 --> MVPImpl[MVP実装ライン T038-T041]
  MVPImpl --> MVPTests[MVPテストライン T055, T050, T051]
  MVPTests --> MVP[MVP全体ゲート T042]
  MVP --> US2[US2 T023-T028 公開初期設定]
  US2 --> Polish[第5段階 T029-T033]
  Polish --> FinalImpl[最終実装ライン T043-T046]
  FinalImpl --> FinalTests[最終テストライン T052-T054]
  FinalTests --> Final[最終全体ゲート T047]
  Final --> Progress[最終進捗 T034]
```

- 共通基盤: T003とT004はT037の設計ゲート通過後に並行可能。T005はT003後、T006はT005後に行い、T004とT006が完了してからUS1へ進む。
- US1テスト: T007〜T011は共通基盤完了後に別ファイルで並行作成可能。実装前に関連テストの失敗理由を確認する。
- US1実装: T012はT007後、T013はT008後、T015はT010後に並行可能。T014はT013後。T016はT015後、T017はT013後。T018はT016後。T019はT012・T014〜T018後。T020はT019後、T021・T022は統合完了後に実行する。
- US2: T042のMVP品質ゲートを通過したUS1に依存する。T023・T024・T025は別ファイルで並行作成可能。T026はそれらのテスト追加後、T027・T028はT026後に行う。US1／US2は実装ファイルと統合経路を共有するため、ストーリー全体の並行実装は推奨しない。
- 仕上げ: T029・T030はUS2完了後に並行可能。T031の更新後にT032・T033で最終検証し、T043〜T046 → T052〜T054 → T047の全体品質ゲート通過後にT034で進捗を確定する。サーバーや同じ検証コピーを共有する検証は直列化する。
- レビュー: T035 → T036 → T037は全実装の前、T038 → T039 → T040 → T041 → T055 → T050 → T051 → T042はMVP提供・US2開始の前、T043 → T044 → T045 → T046 → T052 → T053 → T054 → T047は最終完了の前に直列実行する。実装とテストは別ライン・別回数で進め、凍結対象への並行書き込みは禁止。修正タスク追加時も既存ID・進捗・回数履歴を維持する。失敗判断で実装側へ戻る場合は判断IDと履歴を関連付けて必要な両ラインを再確認する。

## ストーリー別の並行実行例

### US1

- テスト作成レーンA: T007（状態）、レーンB: T008（本文メタデータ）、レーンC: T009（本文E2E）、レーンD: T010（ヘッダー）、レーンE: T011（保存）。
- 対応テスト追加後の実装レーンA: T012（状態）、レーンB: T013 → T014（本文）、レーンC: T015 → T016（UI）。
- T017・T018を終えてからT019・T020で統合し、T021・T022で合流点を検証する。同一ファイルを変更するタスクは並行しない。

### US2

- テスト作成レーンA: T023（設定ユニット）、レーンB: T024（設定E2E）、レーンC: T025（保存と設定の組み合わせ）。
- テスト作成後はT026 → T027 → T028を順に行う。公開設定と統合検証の変更を競合させない。

## 実装戦略と追跡

1. 準備・設計ゲート・共通基盤の後、US1を初期ONのMVPとして実装し、MVP品質ゲートを経て完成させる。本文の可逆性・操作・保存・既存機能を一つの独立した検証単位にする。
2. US2で公開初期設定を追加し、false・省略・保存済み選択・不正設定を補完する。
3. 既存設定全体はT028で回帰を評価し、文書・全体検査・docsのブラウザー確認と最終品質ゲートを経て完了とする。
4. FR-009／FR-010: T003・T010・T015・T016・T018〜T020。FR-011: T008・T009・T013・T014・T017。FR-013: T007・T011・T012・T019・T025。FR-014: T005・T009・T022・T024・T026。NFR-002: T004・T010・T016・T029・T030。NFR-003: T010・T015。NFR-004: T010・T016・T029・T030。NFR-005: T007・T011・T012・T019・T025。FR-012: T023〜T027。受け入れ条件全体の検証: T021・T022・T027・T032・T033。
5. [data-model.md](data-model.md)は独自の `Entity.field` 定義を持たない参照文書であり、制約の正本は[マスタ設計のモデル](../../docs/src/content/docs/ja/developer/design/features/displayMode/processing.md#表示状態のモデルと保存)である。表示設定はT005・T006・T026、保存された選択／ページ状態はT012・T019、本文の可逆操作はT013・T014から対応する正本へ明示的に参照する。補助文書に架空のフィールドIDや制約本文を追加しない。

## 003全体の設計指摘への対応

- [x] T057 003-D01を設計ラインで修正する。同一文書のbfcache凍結・復帰では退避記録を維持し、本文交換では古い記録を解放する設計と、OFF離脱後に保存値がONへ変わる場合の検証を正本と実行計画へ反映し、T036と同じ単位で再確認する。
- [x] T058 003-D02を設計ラインで修正する。比較基準なしでも手動ボタンの公開importを残した構成がビルドでき、ボタン・切り替え動作なしとなる設計と検証を正本・実行計画へ反映し、T036と同じ単位で再確認する。比較処理や自動UIは登録しない。
- [x] T059 003-D03を設計ラインで修正する。ONとOFFの期待結果を区別して本文3往復を検証するよう設計正本と実行計画を整合させ、T036と同じ単位で再確認する。
- [x] T060 003-D04を設計ラインで修正する。原本列挙は `docsDir` と `docsPattern` の設定仕様に従い、省略時に既定値を使うと設計正本で明記する。製品の動作を変えず、設計変更履歴とT036の再確認に含める。

## C1の配置保証の修正確認

- [x] T048 [spec.md](spec.md)・[plan.md](plan.md)が示す2026-11-30の配置保証の変更とT004・T010・T015・T016・T019・T029〜T033への反映を、[speckit-review](../../.agents/skills/speckit-review/SKILL.md)で限定レビューする。[reviews/quality.md](reviews/quality.md)の `C1-header-placement` 単位に対象版・回数・指摘処理・検証を記録する。この限定確認はT035〜T037の機能全体の設計ゲートや、未実装部分の承認を代替しない。A1・E1は今回の修正範囲に含めない。
- [x] T049 C1-L01を設計ラインの別の `quality-remediator` で修正する。2026-11-30の人間判断Aに従い、後続プラグインが差分ボタンを含むHeader／ThemeSelectの組み込みを保持せず置き換える構成を自動配置の保証対象外として[仕様正本](../../docs/src/content/docs/ja/developer/specs/003_display-mode-switch.md#ヘッダーの配置と操作)へ明記し、保持する併用の保証を維持する。[設計正本](../../docs/src/content/docs/ja/developer/design/features/displayMode/architecture.md#表示対象と配置)・補助条件・導入説明と検証の計画・[spec.md](spec.md)・[plan.md](plan.md)の履歴を整合させ、文書検証後にT048の同じ単位で独立再確認する。実装・テスト・設定・既存承認状態は変更しない。
- [x] T056 C1-R2-01を設計ラインの別の `quality-remediator` で修正する。保持する併用の補助1件で差分プラグインより先行・後続する両構成を検証すると[設計正本（当時の設計）](https://github.com/Ryuta1005/starlight-diff/blob/796635c5a5eaa65dc75d38fc8835164c68ea39eb/docs/src/content/docs/ja/developer/design/display-mode-switch.md#切り替えの検証設計)、T004・T010、[検証ガイド](quickstart.md)に明記し、[plan.md](plan.md)に変更を記録する。基本17件＋補助3件、製品の登録順の非制約、保証範囲を維持し、T048と同じ単位で再確認する。

## 履歴から復元した完了済みタスク

コミット `3bd573f` で失われた行を、直前の版（`498eea0`）から復元した。当時の実施記録は `498eea0` の `reviews/quality.md` にあり、照合結果は[現在の判定](reviews/quality.md#現在の判定2026-12-28)にまとめた。T068は現行のT061と同じ指摘（IMP-FINAL-001）を扱う。`498eea0` のT061は別の指摘（IMP-001）の修正を指す。

- [x] T062 TST-001向けに順序付きリストの明示 `value` 属性をON／OFF往復で検証するE2Eを追加し、専用のwebServer無効化環境変数をPlaywright標準の既存サーバー再利用設定へ置き換える。実装固定で回帰・再レビューし、テスト失敗時は人間判断まで停止する。[レビュー記録](reviews/quality.md)
- [x] T063 TST-002〜004のテスト改善は利用者が不要と判断。TST-004のブラウザー履歴復帰は利用者が確認済み。[判断記録](reviews/quality.md)
- [x] T064 FR-010の更新をマスタ仕様・設計へ反映し、実装前の独立アーキテクチャレビューを行う。[レビュー記録](reviews/quality.md)
- [x] T065 差分アイコンを切り替えUIの左側に表示し、ON／OFF文字列を使わないトグルスイッチを実装する。実装ラインの固定テストで回帰し、独立再レビューする。
- [x] T066 [US1] Astro ClientRouterの `astro:before-swap` 時点で、保存状態が新ページのHTML・ボタン・本文へ反映されるPlaywright回帰テストを追加する。修正前に失敗、修正後の独立テストレビュー・再検証は[レビュー記録](reviews/quality.md)を参照。
- [x] T067 [US1] ClientRouterのページ交換前に保存済み状態を新ページへ同期し、ON／OFF双方の遷移テストと実装レビューを行う。[レビュー記録](reviews/quality.md)
- [x] T068 最終実装レビューのIMP-FINAL-001を実装だけで修正し、テスト固定の回帰と独立再レビューで404の境界を確認する。

## Phase 6: Convergence

- [x] T069 品質記録が参照するT062–T068を含むタスクIDと実施根拠を現行台帳・REVチェックリストで照合し、MVP／最終ゲートの状態を最新の証拠に基づいて整合させる。未実施・判断待ち・再確認が必要な項目は完了扱いにせず、必要な作業と追跡先を明確にする per T047 / Constitution VI (partial)
