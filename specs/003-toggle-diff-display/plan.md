# ヘッダーでの差分表示切り替えの設計変更履歴

## 変更履歴

- 2026-12-27：[表示モードの切り替えの設計](../../docs/src/content/docs/ja/developer/design/display-mode-switch.md)を図と表を中心に再構成。ボタンの視覚表示と狭い画面の代替ボタンの判定を、現行の仕様と実装に合わせた。
- 2026-12-01：ヘッダーと本文の表示モード設計を[専用設計書](../../docs/src/content/docs/ja/developer/design/display-mode-switch.md)へ分離し、既存の変更種別判定と U／M／D 表示は[行単位の差分表示設計](../../docs/src/content/docs/ja/developer/design/line-diff-display.md)に残した。旧アンカーは移転案内として維持する。
- 2026-11-29 [プラグイン設定](../../docs/src/content/docs/ja/developer/design/line-diff-display.md#プラグイン設定)に `defaultVisible?: boolean` を追加。設定名から冗長なDiffを省き、省略時ONとし、OFFでも比較・失敗時の処理を維持する。
- 2026-11-29 [技術条件と変更範囲](../../docs/src/content/docs/ja/developer/design/display-mode-switch.md#技術条件と変更範囲)に技術構成、制約、変更対象を記録。既存の比較・サイドバー・削除ページの経路を維持する。
- 2026-11-29 [ヘッダーへの組み込み](../../docs/src/content/docs/ja/developer/design/display-mode-switch.md#ヘッダーへの組み込み)と[ボタンの UI 契約](../../docs/src/content/docs/ja/developer/design/display-mode-switch.md#ボタンの-ui-契約)を追加。元コンポーネントを保持し、テーマ選択の直左と狭い画面の代替ボタン、状態識別・キーボード操作を設計する。
- 2026-11-29 [表示状態のモデルと保存](../../docs/src/content/docs/ja/developer/design/display-mode-switch.md#表示状態のモデルと保存)と[初期化とページのライフサイクル](../../docs/src/content/docs/ja/developer/design/display-mode-switch.md#初期化とページのライフサイクル)を追加。保存した選択を優先し、保存不可時はページ内操作と初期値への復帰を維持する。
- 2026-11-29 [一つの本文を可逆に切り替える](../../docs/src/content/docs/ja/developer/design/display-mode-switch.md#一つの本文を可逆に切り替える)を追加。現在本文のノードを再利用し、OFFで旧内容・差分ラッパーを外し、ONへ復元する。削除ページは切り替え対象外とする。
- 2026-11-29 [切り替えの検証設計](../../docs/src/content/docs/ja/developer/design/display-mode-switch.md#切り替えの検証設計)を追加。通常本文との照合、保存失敗・画面幅・既存機能を検証する。
- 2026-11-29 [表示状態のモデルと保存](../../docs/src/content/docs/ja/developer/design/display-mode-switch.md#表示状態のモデルと保存)をlocalStorageへ変更。Starlightのテーマ設定と保存方式を揃え、別タブ・次回閲覧でも復元する。保存削除時は初期値へ戻し、既存タブへの即時同期は追加しない。[検証設計](../../docs/src/content/docs/ja/developer/design/display-mode-switch.md#切り替えの検証設計)を受け入れ条件17件に更新した。
- 2026-11-29 [プラグイン設定の設計](../../docs/src/content/docs/ja/developer/design/line-diff-display.md#プラグイン設定)から公開設定の定義を[設定マスタ仕様](../../docs/src/content/docs/ja/developer/specs/004_plugin-configuration.md#設定項目)へ参照する形に整理。設計書は検証・正規化・内部登録の説明に限定した。
- 2026-11-30 [ヘッダーへの組み込み](../../docs/src/content/docs/ja/developer/design/display-mode-switch.md#ヘッダーへの組み込み)をFR-009の自動配置と保証範囲に整合させた。登録時点の上書きコンポーネント全体を保持し、厳密な隣接のために内部UIを並べ替えない。手動組み込み用のコンポーネントを公開し、同じ制御への登録と代替ボタンとの重複防止を定義した。[検証設計](../../docs/src/content/docs/ja/developer/design/display-mode-switch.md#切り替えの検証設計)を基本17件と配置の補助3件に更新した。
- 2026-11-30 人間判断Aに従い、[ヘッダーへの組み込み](../../docs/src/content/docs/ja/developer/design/display-mode-switch.md#ヘッダーへの組み込み)と[検証設計](../../docs/src/content/docs/ja/developer/design/display-mode-switch.md#切り替えの検証設計)をFR-009の保持する併用／破棄する後続置換の境界に整合させた。強制再配置・新たな手動対応・登録順序の強制は追加せず、基本17件＋補助3件を維持する。
- 2026-11-30 C1-R2-01に対応し、[切り替えの検証設計](../../docs/src/content/docs/ja/developer/design/display-mode-switch.md#切り替えの検証設計)で併用の補助1件に先行・後続登録の両構成を明記した。両構成で既存UIと差分ボタンの維持を検証し、仕様の保証範囲・製品の登録順・基本17件＋補助3件は変更しない。
- 2026-11-30 003-D01に対応し、[ページのライフサイクル](../../docs/src/content/docs/ja/developer/design/display-mode-switch.md#初期化とページのライフサイクル)で同一DOMのbfcache凍結時の記録保持と、本文廃棄時の解放を分けた。実bfcache復帰とClientRouter入れ替えは別経路で検証する。
- 2026-11-30 003-D02に対応し、[内部設定](../../docs/src/content/docs/ja/developer/design/line-diff-display.md#プラグイン設定)と[手動組み込み](../../docs/src/content/docs/ja/developer/design/display-mode-switch.md#ヘッダーへの組み込み)を整合させた。比較無効時もプラグイン設定済みなら公開importを解決し、自動UI・比較・切り替え動作は組み込まない。この経路はUS1で検証し、US2の公開設定に依存しない。
- 2026-11-30 003-D03に対応し、[切り替えの検証設計](../../docs/src/content/docs/ja/developer/design/display-mode-switch.md#切り替えの検証設計)の本文3往復を状態ごとの判定に整理した。基本17件＋配置の補助3件と、C1の先行・後続両構成を維持する。
- 2026-11-30 003-D04に対応し、[原本列挙手順](../../docs/src/content/docs/ja/developer/design/line-diff-display.md#比較基準の確定と作業ツリーの取得)に `docsDir`・`docsPattern` の設定仕様への参照と、`docsDir` 省略時の既定ディレクトリを明記した。既存の除外・削除扱いは変更しない。
