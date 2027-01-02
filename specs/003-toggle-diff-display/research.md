# 差分表示切り替えの調査記録

## 調査範囲

[仕様変更履歴](spec.md)から[マスタ仕様の切り替え要件](../../docs/src/content/docs/ja/developer/specs/003_display-mode-switch.md#差分表示の切り替え)を読み、現在の実装とインストール済み Astro 7.4.13／Starlight 0.43.2 を調査した。確定した設計はマスタ設計書へ反映し、この文書には判断先と理由・比較した案だけを記録する。

## 判断と根拠

### ヘッダーの拡張点

- **Decision**：[ヘッダーへの組み込み](../../docs/src/content/docs/ja/developer/design/features/displayMode/architecture.md#表示対象と配置)のラッパー方式を採用する。
- **Rationale**：標準Headerは仮想コンポーネントのThemeSelectを使うが、50rem未満では右側グループ全体が隠れる。ThemeSelectはモバイルメニューにも存在する。元コンポーネントを保持する方式は既存の [index.ts](../../packages/starlight-diff/src/index.ts) にある。
- **Alternatives considered**：ThemeSelectだけの差し替えは狭い画面のヘッダーに表示できない。Header全体のコピーは既存機能・上書きの維持負担が大きい。固定座標への配置は他の操作と重なる。

- 2026-11-30：自動配置とカスタムUIの互換性を追加調査した。[Starlight公式の再利用ガイド](https://starlight.astro.build/guides/overriding-components/#reuse-a-built-in-component)は、既存コンポーネントを再利用して追加UIを並べる方法を案内している。
- **Rationale**：[Versionsの配置](https://github.com/HiDeoo/starlight-versions/blob/6d93cb19d9dedcb576431773c62104e814fbf99a/packages/starlight-versions/overrides/ThemeSelect.astro)と[競合処理](https://github.com/HiDeoo/starlight-versions/blob/6d93cb19d9dedcb576431773c62104e814fbf99a/packages/starlight-versions/libs/plugin.ts)、[View Modesの上書き対応](https://starlight-view-modes.netlify.app/getting-started/#component-overrides)、[公式DocSearchの競合処理](https://github.com/withastro/starlight/blob/a1a9a184440b3c1efcc482e407c7c63b6763e6cf/packages/docsearch/src/index.ts#L112-L130)は、通常時の自動登録と、既存上書きを強制的に破棄しない対応を分けている。任意の独自ヘッダーでの厳密な隣接を保証する根拠にはならない。
- **Decision**：利用者向けの標準配置は[FR-009](../../docs/src/content/docs/ja/developer/specs/003_display-mode-switch.md#ヘッダーの配置と操作)、カスタム構成との互換性保証は[NFR-002（当時のFR-009）](../../docs/src/content/docs/ja/developer/specs/003_display-mode-switch.md#互換性)、実現方法は[ヘッダー設計](../../docs/src/content/docs/ja/developer/design/features/displayMode/architecture.md#表示対象と配置)、判定は[配置の補助条件](../../docs/src/content/docs/ja/developer/specs/003_display-mode-switch.md#カスタムヘッダーと併用の補助条件)へ反映した。
- 2026-11-30：人間判断Aによる後続置換の保証境界は[NFR-002（当時のFR-009）と明確化の記録](../../docs/src/content/docs/ja/developer/specs/003_display-mode-switch.md#明確化の記録)を参照する。外部プラグインの事例から無制限の後発上書き対応を導かず、保持する併用の検証を同じ仕様境界に揃える。
- **Alternatives considered**：標準構成まで手動組み込みを要求する案は導入負担が大きい。任意の独自テーマ操作をDOMから推測して配置する案は、利用者のUIを壊す危険がある。常に直左を強制する案は、同じ拡張点へUIを追加する他プラグインとの合成を妨げる。

### 本文の通常表示への復帰

- **Decision**：[一つの本文を可逆に切り替える（当時の設計）](https://github.com/Ryuta1005/starlight-diff/blob/796635c5a5eaa65dc75d38fc8835164c68ea39eb/docs/src/content/docs/ja/developer/design/display-mode-switch.md#一つの本文を可逆に切り替える)方式を採用する。
- **Rationale**：[body-diff.ts](../../packages/starlight-diff/src/body-diff.ts) は追加節にdiv、削除項目にli、段落変更にins／delを使い、リストの番号も補正する。装飾だけの解除では通常の兄弟構造と元属性へ戻らない。現在のコード・リンク・イベント接続を保持する必要がある。
- **Alternatives considered**：CSSだけではラッパー構造を戻せない。全文の二重描画はIDと内容を重複させる。innerHTML置換は実行済みコンポーネントとコードコピー等の接続を破棄する。

### 保存とページ初期化

- **Decision**：[表示状態のモデルと保存](../../docs/src/content/docs/ja/developer/design/features/displayMode/processing.md#表示状態のモデルと保存)と[ページのライフサイクル](../../docs/src/content/docs/ja/developer/design/features/displayMode/processing.md#初期化とページのライフサイクル)を採用する。
- **Rationale**：Starlightのテーマ設定はlocalStorageの `starlight-theme` を使う。保存方式を揃え、同じプロファイルの別タブ・次回の閲覧でも復元する仕様へ変更した。異なるbaseはキーで区別し、テーマのキーは変更しない。アクセスと読み書きの例外を処理し、保存不可時は移動先で初期値を使う。
- **Alternatives considered**：sessionStorageはタブ内に限られ、採用した保存範囲に合わない。cookie・URL・メモリーへの代替保存は追加しない。storageイベントによる既存タブへの即時同期は要件に含めず、ページ移動・再読み込み時に保存値を読む。ページ内の全ボタンと本文は一つの状態で同期する。

### 検証手段と境界

- **Decision**：[切り替えの検証設計（当時の設計）](https://github.com/Ryuta1005/starlight-diff/blob/796635c5a5eaa65dc75d38fc8835164c68ea39eb/docs/src/content/docs/ja/developer/design/display-mode-switch.md#切り替えの検証設計)を採用する。
- **Rationale**：既存の [diff-fixture.ts](../../packages/starlight-diff/tests/diff-fixture.ts) はdocsを隔離し、ビルド・プレビュー・開発サーバーと後片付けを扱う。単体の状態テストだけでは本文構造・読み上げ対象・配置を証明できない。
- **Alternatives considered**：exampleだけの検証は開発ルールに合わない。現在の作業ブランチを変更するテストは既存変更を損なう。新しい比較対象の追加は今回の設計に含めない。

## 憲章ゲート

| 確認                                         | 調査前                     | 設計後             |
| -------------------------------------------- | -------------------------- | ------------------ |
| spec.mdの履歴からマスタ仕様を参照する        | 適合                       | 適合               |
| 設計判断・モデル・契約をマスタ設計書に置く   | 適用方針を確認             | 反映済み           |
| plan.mdは短い変更履歴と未決事項だけにする    | テンプレート置換方針を確認 | 適合               |
| 日本語で記述し補助文書に設計本文を再掲しない | 適用方針を確認             | 適合               |
| 開発ルールのVitest／Playwrightとdocsを使う   | 適合                       | 検証設計へ反映済み |

未解決の技術判断と正当化が必要な憲章違反はない。既存のステージ済み変更は入力として読み、変更しない。設計段階では実装・動作テストを実施したとは扱わない。
