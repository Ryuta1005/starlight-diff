# バグの実装過多・仕様境界トリアージ

- **作成日**: 2026-12-30
- **対象**: 既存の valid 判定済み bug assessment 7件
- **目的**: 不具合ごとに、考慮漏れ・責務や判定の分散・仕様境界のどれが主因かを整理する
- **確認範囲**: 各 assessment と現行実装の照合。ここでは再現テストを再実行していない

## 結論

7件すべてを個別の機能追加として直す必要があるとは限らない。特に、削除文書の URL、翻訳 fallback の文書対応、表示切り替えボタンの対象判定では、Starlight が解決した route と文書の出自を別々の場所で再推測している。これらは共通の対応付けに寄せることで、重複した判定を減らしながら修正できる可能性がある。

一方、Starlight が処理する前に失敗する無効な sidebar `slug` の救済と、任意の必須 frontmatter を持つ削除ページの生成は保証対象外とする。どちらも仕様・設計に制約を明記し、救済コードを追加しない。番号付きリストの開始番号は独立した考慮漏れである。

## 個別の分類

| Bug | 主分類 | 推奨する扱い |
| --- | --- | --- |
| [deleted-page-astro-i18n](deleted-page-astro-i18n/assessment.md) | 考慮漏れ・設定解決のタイミング | Astro と Starlight の設定が揃った時点でロケールを解決する。標準の設定経路を支える修正として扱い、設定値の重複保持は増やさない。 |
| [deleted-page-original-slug](deleted-page-original-slug/assessment.md) | route 対応付けの分散 | 標準 loader の正規化をプラグインが別実装で推測しない。Starlight の route と削除文書の対応を共通化する修正候補とする。 |
| [translation-fallback-sidebar](translation-fallback-sidebar/assessment.md) | 文書の出自の分散 | 本文比較と sidebar 判定が同じ fallback 元を参照できる形を検討する。本文と sidebar で別々に翻訳先を解決する実装は避ける。 |
| [diff-toggle-page-detection](diff-toggle-page-detection/assessment.md) | URL による対象判定 | URL 部分一致による推測をやめ、route またはプラグイン生成ページの識別情報を使う。小さな局所修正で収める。 |
| [deleted-page-required-frontmatter](deleted-page-required-frontmatter/assessment.md) | 仕様境界と互換性 | 拡張 schema の必須 frontmatter 項目を削除ページで満たすことは保証対象外とする。基準側の追加 frontmatter の保持・転送や値の補完は追加しない。 |
| [deleted-sidebar-slug-build](deleted-sidebar-slug-build/assessment.md) | 仕様境界・Starlight の設定契約 | sidebar の `slug` はビルド時点で `docs` コレクションに存在する文書を参照する。削除済み文書を指す `slug` の救済は対象外とし、文書削除時に sidebar 設定を更新する。Starlight の検証前に介入する実装は追加しない。 |
| [ordered-list-start-diff](ordered-list-start-diff/assessment.md) | 考慮漏れ | `<ol start>` の変化を差分対象にするか仕様で明確にする。対象にするなら既存リスト比較へ開始番号の判定を加える、局所的な修正候補とする。 |

## 共通の設計観点

プラグインを Astro Starlight に準拠させるには、Starlight が正規化した URL、locale、route、描画対象文書をできるだけ正本として使う。プラグイン独自の path 変換や URL パターンで同じ情報を再構築すると、通常ページ・翻訳 fallback・削除ページで判定がずれやすい。

削除ページは現在の docs collection に存在しない文書を扱うため、通常ページと全く同じ route データだけでは足りない可能性がある。その場合も、例外経路を不具合ごとに増やす前に、削除文書の識別子・locale・正規 URL・元データを一つの対応付けとして扱えるかを検討する。

## 推奨する進め方

1. `deleted-sidebar-slug-build` と `deleted-page-required-frontmatter` は仕様境界を記録済み。救済実装は追加しない。
2. route と文書の対応付けを共有し、`deleted-page-original-slug`、`translation-fallback-sidebar`、`diff-toggle-page-detection` の独立した推測を減らす。
3. `deleted-page-astro-i18n` の設定確定タイミングを揃える。
4. `<ol start>` を差分対象に含める仕様を決め、`ordered-list-start-diff` を局所修正する。

この順序は、仕様変更で不要になる作業を先に見極め、共通の責務を整理してから独立した考慮漏れに進むための提案である。ここで記録した2件は再現自体を否定せず、選択した仕様境界に基づき対象外とする。
