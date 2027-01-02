# 設計変更履歴

- 2026-12-07：[サイドメニューの表示設計](../../docs/src/content/docs/ja/developer/design/features/sidebar/processing.md#現在のページ)を、変更状態の受け渡しと既存の削除ページ遷移の維持に絞った。以下の専用ルート解決・設定別の検証は検討経緯であり、現行設計ではない。

- 2026-12-01：[サイドバーの設計](../../docs/src/content/docs/ja/developer/design/features/sidebar/processing.md#現在のページ)からヘッダー・本文の表示切り替え設計を[表示モードの切り替え設計](../../docs/src/content/docs/ja/developer/design/features/displayMode/processing.md)へ分離。変更種別の判定と U／M／D の状態表示は差分表示側、状態に応じたサイドメニューの絞り込みは表示モード側が担い、表示モード側では Git 比較を行わない。

- 2026-12-01：[ページ変更種別とサイドメニューの表示](../../docs/src/content/docs/ja/developer/design/features/sidebar/processing.md#現在のページ)で修正ページを含む変更状態の受け渡しを明確化し、[責務境界とサイドメニューの絞り込み](../../docs/src/content/docs/ja/developer/design/features/displayMode/processing.md#責務境界とサイドメニューの絞り込み)で既存の表示状態と変更マークを使うCSS絞り込みを定義。
- 2026-12-06：[ページ変更種別とサイドメニューの表示](../../docs/src/content/docs/ja/developer/design/features/sidebar/processing.md#現在のページ)で、削除route照合の保証範囲を標準 `docsLoader` の既定ID生成規則に限定し、独自loader／独自 `generateId` を対象外とする判断を反映。
- 2026-12-06：[ページ変更種別とサイドメニューの表示](../../docs/src/content/docs/ja/developer/design/features/sidebar/processing.md#現在のページ)でentry ID・route URL・sidebar hrefを分離し、公開設定に基づくlocale/index/base/output format/trailing slash変換をプラグイン境界に局所化する方針を定義。非公開routing helperへの依存を避け、設定組み合わせの回帰検証を追加。
- 2026-12-06：[ページ変更種別とサイドメニューの表示](../../docs/src/content/docs/ja/developer/design/features/sidebar/processing.md#現在のページ)でlocale別の候補route pathnameを保持し、表示中localeの既存sidebarリンクとの一致を同位置置換の条件とした。fallbackはリンクが存在しない場合に限る。
- 2026-12-06：[ページ変更種別とサイドメニューの表示](../../docs/src/content/docs/ja/developer/design/features/sidebar/processing.md#現在のページ)で標準loader既定IDの再現規則を固定し、候補route解決エラーと正常解決後のsidebarリンク不在を別状態にした。Astro 7.4.13／Starlight 0.43.2を基準fixtureとし、peer範囲更新時の最小版・更新後版検証を追加。
- 2026-12-08：[技術構成](../../docs/src/content/docs/ja/developer/design/overall/architecture.md#技術構成)の検証基準をAstro 7.4.14／Starlight 0.43.2へ更新し、peer dependency を現行ラインに限定。Node.js の下限をAstroの要件に合わせ、最低対応版の互換性保証は行わない。
- 2026-12-08：Starlight 0.40.0はAstro 6.4.5以上、0.41.0はAstro 7.0.2以上を要求するため、Astro 7と共存できるpeer下限をAstro 7.0.2／Starlight 0.41.0に変更。上限はAstro 8／Starlight 0.44の破壊的変更を自動で取り込まないよう固定。
- 2026-12-09：Starlight 0.41.0の `astro-expressive-code@0.43.1` がAstro 7をpeer対応範囲外としていたため、Astro 7と整合する最小組み合わせをAstro 7.2.10／Starlight 0.42.0に変更。Astro 8／Starlight 0.44は依然として自動で取り込まない。
- 2026-12-09：npm advisoryの修正版を確認し、既知の脆弱性を含むAstro 7.4.13以前をサポート範囲から外す。peer下限をAstro 7.4.14／Starlight 0.42.0へ更新し、Node下限もAstro 7.4.14に合わせる。
- 2026-12-11：[技術構成](../../docs/src/content/docs/ja/developer/design/overall/architecture.md#技術構成)に通常のワークスペースでlockfileが解決するAstro 7.5.0と、隔離ビルドで確認した最小対応版Astro 7.4.14を区別して記載。
