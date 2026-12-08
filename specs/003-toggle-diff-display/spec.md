# ヘッダーでの差分表示切り替え

## 変更履歴

- 2026-11-29：切り替え操作、本文表示、選択保持、初期値を定義し、公開設定と機能の仕様を分離した。[機能仕様](../../docs/src/content/docs/ja/developer/specs/display-mode-switch.md#差分表示の切り替え)／[設定仕様](../../docs/src/content/docs/ja/developer/specs/plugin-configuration.md#本文内差分の初期表示)
- 2026-11-29：設定契約を共通の正本へ集約。基本受け入れ条件17件（設定3件・機能14件）の内訳は各正本に置く。
- 2026-11-30：ヘッダー配置の保証範囲、カスタムUIとの併用、狭い画面、404・原本のないページを明確化。[機能仕様](../../docs/src/content/docs/ja/developer/specs/display-mode-switch.md#ヘッダーの配置と操作)
- 2026-11-30：保存値の優先・無効値・読み書き失敗・戻る／進む時の扱いと、原本ディレクトリ不在時の設定契約を明確化。[機能仕様](../../docs/src/content/docs/ja/developer/specs/display-mode-switch.md#初期状態と読者の選択)／[設定仕様](../../docs/src/content/docs/ja/developer/specs/plugin-configuration.md#原本のディレクトリと対象パターン)
- 2026-11-30：差分切り替えUIをON／OFF文字列から、左の差分アイコンと右のトグルスイッチへ変更し、状態はアクセシビリティ属性で伝える。[機能仕様](../../docs/src/content/docs/ja/developer/specs/display-mode-switch.md#ヘッダーの配置と操作)／[マスタ設計](../../docs/src/content/docs/ja/developer/design/display-mode-switch.md#ボタンの-ui-契約)
- 2026-11-30：ClientRouter遷移後も保存済みON／OFF状態を最初の描画からボタン・本文に反映する。[機能仕様](../../docs/src/content/docs/ja/developer/specs/display-mode-switch.md#初期状態と読者の選択)／[マスタ設計](../../docs/src/content/docs/ja/developer/design/display-mode-switch.md#初期化とページのライフサイクル)
