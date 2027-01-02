# 差分表示切り替えのインターフェース参照

公開設定の契約は設定マスタ仕様書、UIと内部連携の設計はマスタ設計書を参照する。

- 比較無効時に手動組み込みが残る構成は[比較基準の仕様](../../../docs/src/content/docs/ja/developer/specs/004_plugin-configuration.md#比較基準)、[内部設定](../../../docs/src/content/docs/ja/developer/design/overall/processing.md#プラグイン設定と登録)、[ヘッダーへの組み込み](../../../docs/src/content/docs/ja/developer/design/features/displayMode/architecture.md#表示対象と配置)を参照する（FR-009・NFR-002）。
- 本文 DOM の保持・破棄と制御の境界は[初期化とページのライフサイクル](../../../docs/src/content/docs/ja/developer/design/features/displayMode/processing.md#初期化とページのライフサイクル)を参照する（FR-011・FR-013・NFR-005）。

| 境界                                     | 契約の参照先                                                                                                                                                                                                                                    | 対応要件                 |
| ---------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------ |
| プラグインの初期表示設定                 | [設定マスタ仕様](../../../docs/src/content/docs/ja/developer/specs/004_plugin-configuration.md#本文内差分の初期表示)と[内部設計](../../../docs/src/content/docs/ja/developer/design/overall/processing.md#プラグイン設定と登録)                        | FR-012・FR-014           |
| ヘッダー配置・互換性・狭い画面           | [配置・互換性の仕様](../../../docs/src/content/docs/ja/developer/specs/003_display-mode-switch.md#ヘッダーの配置と操作)と[ヘッダーへの組み込み](../../../docs/src/content/docs/ja/developer/design/features/displayMode/architecture.md#表示対象と配置) | FR-009・NFR-002・NFR-004 |
| 操作・視覚状態                           | [ボタンの UI 契約](../../../docs/src/content/docs/ja/developer/design/features/displayMode/architecture.md#ボタンの-ui-契約)                                                                                                                                  | FR-010                   |
| キーボード・読み上げ                     | [ボタンの UI 契約](../../../docs/src/content/docs/ja/developer/design/features/displayMode/architecture.md#ボタンの-ui-契約)                                                                                                                                  | NFR-003                  |
| ブラウザープロファイル単位の保存・初期化 | [表示状態のモデルと保存](../../../docs/src/content/docs/ja/developer/design/features/displayMode/processing.md#表示状態のモデルと保存)                                                                                                                      | FR-012・FR-013・NFR-005  |
| 通常本文・差分本文・対象外ページ         | [一つの本文を可逆に切り替える（当時の設計）](https://github.com/Ryuta1005/starlight-diff/blob/796635c5a5eaa65dc75d38fc8835164c68ea39eb/docs/src/content/docs/ja/developer/design/display-mode-switch.md#一つの本文を可逆に切り替える)                                                                                                          | FR-011・FR-014           |

他プラグイン併用の対応範囲と後続置換の保証除外、独自テーマ直埋込み向けに限る手動例外は[NFR-002](../../../docs/src/content/docs/ja/developer/specs/003_display-mode-switch.md#互換性)、手動組み込み用の公開コンポーネントは[ヘッダー設計](../../../docs/src/content/docs/ja/developer/design/features/displayMode/architecture.md#表示対象と配置)を参照する。仮想モジュール、DOMの制御属性、保存キーは内部の連携境界であり、新しい状態操作用の公開関数やイベントは追加しない。比較基準未設定と比較失敗の契約は既存仕様を維持する。
