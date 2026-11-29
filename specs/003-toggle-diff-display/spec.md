# ヘッダーでの差分表示切り替え

## 変更履歴

- 2026-11-29 [利用シナリオ](../../docs/src/content/docs/ja/specs/line-diff-display.md#必要なときだけ差分を確認する)を追加。読者による必要時の切り替えと、サイトの利用者による初期状態の指定を定義する。マスタ仕様書に開発・実装上の優先度は記載しない。
- 2026-11-29 [ヘッダーの配置と操作（FR-009・FR-010）](../../docs/src/content/docs/ja/specs/line-diff-display.md#ヘッダーの配置と操作)を追加。ダークモード切り替えの直左にボタンを置き、現在の状態の識別とキーボード操作に対応する。
- 2026-11-29 [ONとOFFの本文（FR-011）](../../docs/src/content/docs/ja/specs/line-diff-display.md#onとoffの本文)を追加。OFFでは変更後の本文だけを通常表示し、ONでは既存の差分表示へ戻す。
- 2026-11-29 [初期状態と読者の選択（FR-012・FR-013）](../../docs/src/content/docs/ja/specs/line-diff-display.md#初期状態と読者の選択)を追加。booleanで初期状態を指定し、省略時はONとする。同じサイト・同じタブ内では読者の選択をページ移動・再読み込み後も保持する。
- 2026-11-29 [既存機能との境界（FR-014）](../../docs/src/content/docs/ja/specs/line-diff-display.md#既存機能との境界)を追加。本文内差分だけを切り替え、サイドメニュー、削除ページの閲覧、比較処理の失敗時の扱いは維持する。
- 2026-11-29 [切り替えの受け入れ条件](../../docs/src/content/docs/ja/specs/line-diff-display.md#差分表示の切り替え-1)と[異常系](../../docs/src/content/docs/ja/specs/line-diff-display.md#異常系-1)を追加。配置・操作4件、本文2件、初期状態・状態保持5件、既存機能1件、初期状態OFFでの比較失敗1件の計13件を定義する。
- 2026-11-29 [成功基準（SC-004〜SC-007）](../../docs/src/content/docs/ja/specs/line-diff-display.md#差分表示の切り替えの成功基準)と[前提と既定の判断](../../docs/src/content/docs/ja/specs/line-diff-display.md#前提と既定の判断)を追加。1操作での切り替え、本文の重複0件、初期状態・状態保持・既存機能の整合性を確認する。
- 2026-11-29 [初期状態と読者の選択（FR-013）](../../docs/src/content/docs/ja/specs/line-diff-display.md#初期状態と読者の選択)を明確化。保存・読み出しできない場合も切り替えは利用でき、状態保持は保証しない。通知・ボタン無効化・代替の保存手段は追加しない。[受け入れ条件](../../docs/src/content/docs/ja/specs/line-diff-display.md#初期状態と読者の選択-1)を1件追加して今回の切り替え機能の条件を計14件とし、SC-006と[明確化の記録](../../docs/src/content/docs/ja/specs/line-diff-display.md#明確化の記録)へ反映した。
- 2026-11-29 [初期状態と読者の選択（FR-013）](../../docs/src/content/docs/ja/specs/line-diff-display.md#初期状態と読者の選択)を同じブラウザープロファイルでの保持へ変更。保存値が残っていれば別タブ・次回の閲覧でも復元し、保存削除時は初期値を使う。既存タブへの即時反映は保証しない。[受け入れ条件](../../docs/src/content/docs/ja/specs/line-diff-display.md#初期状態と読者の選択-1)を3件追加して計17件とし、SC-006・前提・明確化の記録を更新した。
- 2026-11-29 [プラグイン設定](../../docs/src/content/docs/ja/specs/plugin-configuration.md#設定項目)を独立したマスタ仕様書に整理。比較基準・原本ディレクトリ・対象パターンの既存公開契約と、`defaultVisible` をまとめた。[FR-012](../../docs/src/content/docs/ja/specs/plugin-configuration.md#本文内差分の初期表示)と[初期表示の受け入れ条件3件](../../docs/src/content/docs/ja/specs/plugin-configuration.md#本文内差分の初期表示-1)を移し、機能仕様は比較・表示・選択保持の正本とした。切り替え全体の17件と既存ID・意味は維持する。
- 2026-11-29 [ファイルを分ける単位](../../docs/src/content/docs/ja/rules/spec-writing.md#ファイルを分ける単位)と設定仕様・機能仕様の境界、分割時の正本・参照のルールを追加した。
- 2026-11-29 [プラグインの設定例](../../docs/src/content/docs/ja/specs/plugin-configuration.md#設定例)を追加。最小構成、初期OFF、原本ディレクトリと除外条件、比較基準なしの4例を示す。設定の契約・既定値・受け入れ条件は変更しない。
- 2026-11-30 [ヘッダーの配置と操作（FR-009）](../../docs/src/content/docs/ja/specs/line-diff-display.md#ヘッダーの配置と操作)を明確化。標準構成と既知のテーマ選択の拡張ポイントを使うカスタムヘッダーへの自動配置をプラグインが担い、手動組み込みは完全独自のヘッダー向けの例外とする。直左への配置保証を追加UIのない標準構成に限定し、既存のカスタムUI・他プラグインのUIを維持する。[配置の補助条件3件](../../docs/src/content/docs/ja/specs/line-diff-display.md#カスタムヘッダーと併用の補助条件)を基本17件に追加し、SC-007と[明確化の記録](../../docs/src/content/docs/ja/specs/line-diff-display.md#明確化の記録)に反映した。
- 2026-11-30 人間判断Aを[FR-009](../../docs/src/content/docs/ja/specs/line-diff-display.md#ヘッダーの配置と操作)へ反映。差分ボタンを含む組み込みを破棄する後続置換を保証対象外とし、保持する併用・独自テーマ直埋込み向けの手動例外・基本17件＋補助3件を維持した。[明確化の記録](../../docs/src/content/docs/ja/specs/line-diff-display.md#明確化の記録)へ利用者の判断を追記した。
- 2026-11-30 要件品質レビューを受け、[FR-009](../../docs/src/content/docs/ja/specs/line-diff-display.md#ヘッダーの配置と操作)とその受け入れ条件に、テーマ操作がヘッダー内で非表示になる表示幅でも差分ボタンを操作できることを明記した。[FR-013](../../docs/src/content/docs/ja/specs/line-diff-display.md#初期状態と読者の選択)に、既存設計で定義済みの選択の共有範囲、戻る／進む時の再評価、無効値と読み出し・書き込み失敗時の振る舞いを反映した。基本17件と補助3件の内訳、実装・設計は変更していない。
- 2026-11-30 利用者の選択Aに従い、[設定仕様](../../docs/src/content/docs/ja/specs/plugin-configuration.md#原本のディレクトリと対象パターン)に作業ツリーでの原本ディレクトリ不在と比較対象0件の扱いを記録した。対応する[設定の受け入れ条件](../../docs/src/content/docs/ja/specs/plugin-configuration.md#比較基準と対象原本)と、既存のローカルブランチ限定契約に対する[異常系](../../docs/src/content/docs/ja/specs/plugin-configuration.md#無効な設定)を追加した。切り替えの基本17件と補助3件は変更しない。
- 2026-11-30 利用者の選択Aに従い、[FR-009](../../docs/src/content/docs/ja/specs/line-diff-display.md#ヘッダーの配置と操作)に404・原本のない合成ページでボタンを表示しないことを明記した。原本のある差分なしページと削除ページは表示対象のままとし、対象外ページの確認を基本17件・配置の補助3件とは別に追加した。
