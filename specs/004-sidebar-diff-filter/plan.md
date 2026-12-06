# 設計変更履歴

- 2026-12-01：[行単位の差分表示の設計](../../docs/src/content/docs/ja/design/line-diff-display.md)からヘッダー・本文の表示切り替え設計を[表示モードの切り替え設計](../../docs/src/content/docs/ja/design/display-mode-switch.md)へ分離。変更種別の判定と U／M／D の状態表示は差分表示側、状態に応じたサイドメニューの絞り込みは表示モード側が担い、表示モード側では Git 比較を行わない。

- 2026-12-01：[ページ変更種別とサイドメニューの表示](../../docs/src/content/docs/ja/design/line-diff-display.md#ページ変更種別とサイドメニューの表示)で修正ページを含む変更状態の受け渡しを明確化し、[責務境界とサイドメニューの絞り込み](../../docs/src/content/docs/ja/design/display-mode-switch.md#責務境界とサイドメニューの絞り込み)で既存の表示状態と変更マークを使うCSS絞り込みを定義。
