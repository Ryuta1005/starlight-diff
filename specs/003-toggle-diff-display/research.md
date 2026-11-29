# 差分表示切り替えの調査記録

## 調査範囲

[仕様変更履歴](spec.md)から[マスタ仕様の切り替え要件](../../docs/src/content/docs/ja/specs/line-diff-display.md#差分表示の切り替え)を読み、現在の実装とインストール済み Astro 7.4.13／Starlight 0.43.2 を調査した。確定した設計はマスタ設計書へ反映し、この文書には判断先と理由・比較した案だけを記録する。

## 判断と根拠

### ヘッダーの拡張点

- **Decision**：[ヘッダーへの組み込み](../../docs/src/content/docs/ja/design/line-diff-display.md#ヘッダーへの組み込み)のラッパー方式を採用する。
- **Rationale**：標準Headerは仮想コンポーネントのThemeSelectを使うが、50rem未満では右側グループ全体が隠れる。ThemeSelectはモバイルメニューにも存在する。元コンポーネントを保持する方式は既存の [index.ts](../../packages/starlight-diff/src/index.ts) にある。
- **Alternatives considered**：ThemeSelectだけの差し替えは狭い画面のヘッダーに表示できない。Header全体のコピーは既存機能・上書きの維持負担が大きい。固定座標への配置は他の操作と重なる。

### 本文の通常表示への復帰

- **Decision**：[一つの本文を可逆に切り替える](../../docs/src/content/docs/ja/design/line-diff-display.md#一つの本文を可逆に切り替える)方式を採用する。
- **Rationale**：[body-diff.ts](../../packages/starlight-diff/src/body-diff.ts) は追加節にdiv、削除項目にli、段落変更にins／delを使い、リストの番号も補正する。装飾だけの解除では通常の兄弟構造と元属性へ戻らない。現在のコード・リンク・イベント接続を保持する必要がある。
- **Alternatives considered**：CSSだけではラッパー構造を戻せない。全文の二重描画はIDと内容を重複させる。innerHTML置換は実行済みコンポーネントとコードコピー等の接続を破棄する。

### 保存とページ初期化

- **Decision**：[表示状態のモデルと保存](../../docs/src/content/docs/ja/design/line-diff-display.md#表示状態のモデルと保存)と[ページのライフサイクル](../../docs/src/content/docs/ja/design/line-diff-display.md#初期化とページのライフサイクル)を採用する。
- **Rationale**：Starlightのテーマ設定はlocalStorageの `starlight-theme` を使う。保存方式を揃え、同じプロファイルの別タブ・次回の閲覧でも復元する仕様へ変更した。異なるbaseはキーで区別し、テーマのキーは変更しない。アクセスと読み書きの例外を処理し、保存不可時は移動先で初期値を使う。
- **Alternatives considered**：sessionStorageはタブ内に限られ、採用した保存範囲に合わない。cookie・URL・メモリーへの代替保存は追加しない。storageイベントによる既存タブへの即時同期は要件に含めず、ページ移動・再読み込み時に保存値を読む。ページ内の全ボタンと本文は一つの状態で同期する。

### 検証手段と境界

- **Decision**：[切り替えの検証設計](../../docs/src/content/docs/ja/design/line-diff-display.md#切り替えの検証設計)を採用する。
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
