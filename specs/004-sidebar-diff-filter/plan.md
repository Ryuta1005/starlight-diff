# 設計変更履歴

- 2026-12-07：[サイドメニューの表示設計](../../docs/src/content/docs/ja/developer/design/line-diff-display.md#ページ変更種別とサイドメニューの表示)を、変更状態の受け渡しと既存の削除ページ遷移の維持に絞った。以下の専用ルート解決・設定別の検証は検討経緯であり、現行設計ではない。

- 2026-12-01：[行単位の差分表示の設計](../../docs/src/content/docs/ja/developer/design/line-diff-display.md)からヘッダー・本文の表示切り替え設計を[表示モードの切り替え設計](../../docs/src/content/docs/ja/developer/design/display-mode-switch.md)へ分離。変更種別の判定と U／M／D の状態表示は差分表示側、状態に応じたサイドメニューの絞り込みは表示モード側が担い、表示モード側では Git 比較を行わない。

- 2026-12-01：[ページ変更種別とサイドメニューの表示](../../docs/src/content/docs/ja/developer/design/line-diff-display.md#ページ変更種別とサイドメニューの表示)で修正ページを含む変更状態の受け渡しを明確化し、[責務境界とサイドメニューの絞り込み](../../docs/src/content/docs/ja/developer/design/display-mode-switch.md#責務境界とサイドメニューの絞り込み)で既存の表示状態と変更マークを使うCSS絞り込みを定義。
- 2026-12-06：[ページ変更種別とサイドメニューの表示](../../docs/src/content/docs/ja/developer/design/line-diff-display.md#ページ変更種別とサイドメニューの表示)で、削除route照合の保証範囲を標準 `docsLoader` の既定ID生成規則に限定し、独自loader／独自 `generateId` を対象外とする判断を反映。
- 2026-12-06：[ページ変更種別とサイドメニューの表示](../../docs/src/content/docs/ja/developer/design/line-diff-display.md#ページ変更種別とサイドメニューの表示)でentry ID・route URL・sidebar hrefを分離し、公開設定に基づくlocale/index/base/output format/trailing slash変換をプラグイン境界に局所化する方針を定義。非公開routing helperへの依存を避け、設定組み合わせの回帰検証を追加。
- 2026-12-06：[ページ変更種別とサイドメニューの表示](../../docs/src/content/docs/ja/developer/design/line-diff-display.md#ページ変更種別とサイドメニューの表示)でlocale別の候補route pathnameを保持し、表示中localeの既存sidebarリンクとの一致を同位置置換の条件とした。fallbackはリンクが存在しない場合に限る。
- 2026-12-06：[ページ変更種別とサイドメニューの表示](../../docs/src/content/docs/ja/developer/design/line-diff-display.md#ページ変更種別とサイドメニューの表示)で標準loader既定IDの再現規則を固定し、候補route解決エラーと正常解決後のsidebarリンク不在を別状態にした。Astro 7.4.13／Starlight 0.43.2を基準fixtureとし、peer範囲更新時の最小版・更新後版検証を追加。
