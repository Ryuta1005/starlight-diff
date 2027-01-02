# 正規化された元のサイドバーリンクを削除ページに置き換えられない

- **Slug** `deleted-page-original-slug`
- **Created** 2026-12-29
- **Source** マスタ仕様・設計・実装の照合
- **Verdict** valid
- **Severity** high
- **確認** `6ebd2c5` の隔離サイトをビルドし、サイドバーと旧URLの応答を確認

## 概要

標準ローダーがファイル名をスラッグへ正規化する場合、元のサイドバーリンクが残っていても、削除ページへのリンクは別の位置に追加される。

## 再現手順

1. 日本語ロケールのある Starlight サイトに `src/content/docs/ja/guides/Old Guide.md` を置く。frontmatter に `title: Old Guide` を設定し、`slug` は省略する。
2. サイドバーの明示グループ内に `{ label: 'Original Link', link: '/guides/old-guide/' }` を置き、別のグループに原本の自動生成設定を置く。原本と設定を比較基準のローカルブランチにコミットする。
3. 作業ツリーで原本だけを削除する。ビルドしてプレビューを開き、別の日本語ページのサイドバーを確認する。

## 実際の結果

明示グループに `/ja/guides/old-guide/` が残り、開くと HTTP 404 になる。削除項目は別の自動生成グループに追加される。

## 期待値

明示グループの元の位置でリンクが削除ページへのリンクに置き換わり、`D` と基準側のタイトルが付き、基準側の本文を開ける。 [002-FR-001](../../../docs/src/content/docs/ja/developer/specs/002_sidebar.md#fr-001追加修正削除ページの識別と移動)

## 関連箇所と修正の観点

削除原本の既定URLは、ファイルパスから拡張子と末尾の `index` を除いて求めている。元リンクの照合で標準ローダーのスラッグ正規化を反映する設計に揃え、空白や大文字を含むファイル名で元のグループ内の置き換えとリンク遷移を確認する。 [削除原本のURL生成](../../../packages/starlight-diff/src/prepare-diffs.ts#L42-L58) · [サイドバーの照合](../../../packages/starlight-diff/src/sidebar.ts#L74-L90) · [サイドバー設計](../../../docs/src/content/docs/ja/developer/design/features/sidebar/processing.md#現在のページ)

## 現行実装の再現確認（2026-12-31）

- **分類**: 残存
- **根拠**: Chromium で `deleted-directory.spec.ts` の「keeps the original link for a filename with spaces and uppercase」が通過したが、通過条件は元リンクが archive ではなく `/handbook/ja/guides/old-guide.html` のまま残り、削除 archive を別グループから開くことだった。報告の期待値である元の明示グループ内の archive への置換は満たしていない。元リンクの HTTP 404 はこのテストでは再取得していないが、置換不成立は DOM の href で確認した。

## リファクタリング後の最終確認（2026-12-31）

- **分類**: 現行仕様では対象外
- **仕様照合**: [002_sidebar FR-001 と受け入れ条件](../../../docs/src/content/docs/ja/developer/specs/002_sidebar.md#追加修正削除ページの表示と移動) は、明示 `link` を差し替えず URL・ラベルを維持し、削除 archive のリンクだけを ON の末尾グループに表示すると定める。
- **検証とアサーション**: 同一実行の `deleted-directory.spec.ts` は大文字・空白ファイル名の明示リンクを元 URL のまま保ち、別の削除グループから過去タイトル・本文を開くことを build/dev で確認した。報告の置換期待値は現行仕様で廃止されているため残存バグではない。
- この判定は同日の先行確認「残存」を置き換える。先行確認ではその E2E のアサーションを現行仕様と照合していなかった。
