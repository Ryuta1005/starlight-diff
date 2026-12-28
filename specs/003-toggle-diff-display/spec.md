# ヘッダーでの差分表示切り替え

## 変更履歴

- 2026-11-29：切り替え操作、本文表示、選択保持、初期値を定義し、公開設定と機能の仕様を分離した。[機能仕様](../../docs/src/content/docs/ja/developer/specs/003_display-mode-switch.md#差分表示の切り替え)／[設定仕様](../../docs/src/content/docs/ja/developer/specs/004_plugin-configuration.md#本文内差分の初期表示)
- 2026-11-29：設定契約を共通の正本へ集約。基本受け入れ条件17件（設定3件・機能14件）の内訳は各正本に置く。
- 2026-11-30：ヘッダー配置の保証範囲、カスタムUIとの併用、狭い画面、404・原本のないページを明確化。[機能仕様](../../docs/src/content/docs/ja/developer/specs/003_display-mode-switch.md#ヘッダーの配置と操作)
- 2026-11-30：保存値の優先・無効値・読み書き失敗・戻る／進む時の扱いと、原本ディレクトリ不在時の設定契約を明確化。[機能仕様](../../docs/src/content/docs/ja/developer/specs/003_display-mode-switch.md#初期状態と読者の選択)／[設定仕様](../../docs/src/content/docs/ja/developer/specs/004_plugin-configuration.md#原本のディレクトリと対象パターン)
- 2026-11-30：差分切り替えUIをON／OFF文字列から、左の差分アイコンと右のトグルスイッチへ変更し、状態はアクセシビリティ属性で伝える。[機能仕様](../../docs/src/content/docs/ja/developer/specs/003_display-mode-switch.md#ヘッダーの配置と操作)／[マスタ設計](../../docs/src/content/docs/ja/developer/design/display-mode-switch.md#ボタンの-ui-契約)
- 2026-11-30：ClientRouter遷移後も保存済みON／OFF状態を最初の描画からボタン・本文に反映する。[機能仕様](../../docs/src/content/docs/ja/developer/specs/003_display-mode-switch.md#初期状態と読者の選択)／[マスタ設計](../../docs/src/content/docs/ja/developer/design/display-mode-switch.md#初期化とページのライフサイクル)
- 2026-12-27：仕様を機能要件と非機能要件に分け、一要件一分類に整理。FR-009・FR-010・FR-013の既存IDを維持し、互換性（NFR-002）、アクセシビリティ（NFR-003・NFR-004）、信頼性（NFR-005）を非機能要件として分けた。[非機能要件](../../docs/src/content/docs/ja/developer/specs/003_display-mode-switch.md#非機能要件)／[要件一覧](../../docs/src/content/docs/ja/developer/specs/requirements.mdx)
- 2026-12-28：成功基準を廃止し、[切り替え表示](../../docs/src/content/docs/ja/developer/specs/003_display-mode-switch.md#機能要件)の各要件の直下に置いた受け入れ条件へ統合した。
- 2026-12-28：マスタ仕様書の見出しを要求、前提・制約、要件、関連仕様の構成に統一した。要件IDのなかった設定契約に[FR-016](../../docs/src/content/docs/ja/developer/specs/004_plugin-configuration.md#fr-016比較基準の指定)と[FR-017](../../docs/src/content/docs/ja/developer/specs/004_plugin-configuration.md#fr-017原本のディレクトリと対象パターンの指定)を付けた。要件の内容は変更しない。
- 2026-12-29：要件IDを仕様書ごとの番号に改め、[切り替え表示](../../docs/src/content/docs/ja/developer/specs/003_display-mode-switch.md#機能要件)と[プラグイン設定](../../docs/src/content/docs/ja/developer/specs/004_plugin-configuration.md#設定項目)の要件を本文の並び順に採番し直した。要件の内容は変更しない。これより前の記録のIDは[旧要件IDとの対応](../../docs/src/content/docs/ja/developer/specs/requirements.mdx#旧要件idとの対応)で読み替える。
