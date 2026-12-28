# サイドメニューの差分表示と絞り込み

## 変更履歴

- 2026-12-29：要件IDを仕様書ごとの番号に改めた。[サイドバー](../../docs/src/content/docs/ja/developer/specs/002_sidebar.md#機能要件)のFR-008・NFR-006と、[切り替え表示](../../docs/src/content/docs/ja/developer/specs/003_display-mode-switch.md#サイドメニューの絞り込み)のFR-015を改番した。要件の内容は変更しない。これより前の記録のIDは[旧要件IDとの対応](../../docs/src/content/docs/ja/developer/specs/requirements.mdx#旧要件idとの対応)で読み替える。
- 2026-12-28：成功基準を廃止し、[サイドバーの識別](../../docs/src/content/docs/ja/developer/specs/002_sidebar.md#追加修正削除ページの表示と移動)と[絞り込み](../../docs/src/content/docs/ja/developer/specs/003_display-mode-switch.md#差分表示状態による絞り込み)の受け入れ条件へ統合した。
- 2026-12-27：サイドバーの要件FR-008を[サイドバー](../../docs/src/content/docs/ja/developer/specs/002_sidebar.md)へ移し、色だけに依存しない状態の識別をアクセシビリティ要件NFR-006として分けた。

- 2026-12-07：[差分表示の仕様](../../docs/src/content/docs/ja/developer/specs/001_content-page.md#サイドメニューの追加修正削除表示)から削除ルート解決の追加保証を取り下げた。U／M／D表示とON／OFFの絞り込みを対象とし、削除ページへの既存の遷移は維持する。以下のルート保証に関する記述は経緯であり、現行要件ではない。

- 2026-12-01：サイドメニューで追加・修正・削除をU／M／Dと色で識別する要件を追加。[差分表示の仕様](../../docs/src/content/docs/ja/developer/specs/001_content-page.md#サイドメニューの追加修正削除表示)
- 2026-12-01：ヘッダーの差分表示状態に応じて変更ページだけに絞り込む要件を追加。[表示モードの仕様](../../docs/src/content/docs/ja/developer/specs/003_display-mode-switch.md#サイドメニューの絞り込み)
- 2026-12-06：削除項目の配置・タイトルの扱いと、修正ページへの移動・開発時の再読み込みの確認条件を明記。[差分表示の受け入れ条件](../../docs/src/content/docs/ja/developer/specs/001_content-page.md#サイドメニューの追加修正削除表示-1)
- 2026-12-06：入れ子のグループと変更ページがない場合の絞り込みを明記。[絞り込みの受け入れ条件](../../docs/src/content/docs/ja/developer/specs/003_display-mode-switch.md#差分表示状態による絞り込み)
- 2026-12-06：削除ページの同位置置換を保証するroute生成範囲を、Starlight標準 `docsLoader` の既定ID生成規則に限定し、独自loader／独自 `generateId` を対象外とする。[差分表示の仕様](../../docs/src/content/docs/ja/developer/specs/001_content-page.md#サイドメニューの追加修正削除表示)
- 2026-12-06：entry IDとroute URL・sidebar hrefを区別し、標準locale/index/base/output format/trailing slash設定に対応する変換契約を追加。Starlight内部routing helperには依存せず、プラグイン所有の変換と設定組み合わせの回帰検証を要求。[差分表示の設計](../../docs/src/content/docs/ja/developer/design/line-diff-display.md#ページ変更種別とサイドメニューの表示)
- 2026-12-06：同位置置換は維持し、表示中localeの候補routeを現在のsidebarリンクと照合する契約を明記。fallbackはリンクが実在しない場合に限定し、route解決失敗の隠蔽に使わない。[差分表示の仕様](../../docs/src/content/docs/ja/developer/specs/001_content-page.md#サイドメニューの追加修正削除表示)
- 2026-12-06：標準loaderのtruthy slug／path由来ID規則とroute解決の成功・失敗を分離し、Astro 7.4.13／Starlight 0.43.2を検証基準に固定。最低対応版・更新後版でのfixture照合を要求。[差分表示の設計](../../docs/src/content/docs/ja/developer/design/line-diff-display.md#ページ変更種別とサイドメニューの表示)
- 2026-12-08：peer dependency の対応範囲を現行ラインに限定し、Astro 7.4.14／Starlight 0.43.2 をワークスペースの検証基準にする判断を[設計](../../docs/src/content/docs/ja/developer/design/line-diff-display.md#技術構成)へ反映。Node.js の下限もAstroの要件に合わせる。
- 2026-12-08：Astro 7 と組み合わせ可能な最小 Starlight は0.41.0（Astro 7.0.2以上）と確認し、peer 範囲をAstro 7／Starlight 0.41〜0.43へ拡張。[技術構成](../../docs/src/content/docs/ja/developer/design/line-diff-display.md#技術構成)
- 2026-12-09：Starlight 0.41.0の推移依存がAstro 7をpeer範囲に含めないため、実際に共存する最小組み合わせをAstro 7.2.10／Starlight 0.42.0へ更新。[技術構成](../../docs/src/content/docs/ja/developer/design/line-diff-display.md#技術構成)
- 2026-12-09：Astro 7.2.10〜7.4.13に既知の脆弱性があり7.4.14で修正されたため、Astro peer下限を7.4.14へ引き上げ。Node.js下限も同バージョンの要件に合わせる。[技術構成](../../docs/src/content/docs/ja/developer/design/line-diff-display.md#技術構成)
