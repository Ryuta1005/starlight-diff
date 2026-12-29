# 原本選択条件の共有に関する仕様変更履歴

## 変更履歴

- 2026-12-29 [004-FR-006](../../docs/src/content/docs/ja/developer/specs/004_plugin-configuration.md#fr-006原本選択条件の共有) を追加し、標準構成への限定を撤回した。`source` と `source.base` の省略を区別し、`glob()` と設定を共有できるようにした。
- 2026-12-29 [004-FR-005](../../docs/src/content/docs/ja/developer/specs/004_plugin-configuration.md#fr-005廃止済み設定の検出と移行案内) と [移行例](../../docs/src/content/docs/ja/developer/specs/004_plugin-configuration.md#旧設定からの移行) を旧設定の組み合わせ別に更新した。旧 004-FR-002 は廃止のままとする。
- 2026-12-29 [005-FR-002](../../docs/src/content/docs/ja/developer/specs/005_document-comparison.md#fr-002比較対象) に標準・外部原本の両側の選択規則と原本パスによる対応を、[005-FR-006](../../docs/src/content/docs/ja/developer/specs/005_document-comparison.md#fr-006比較結果の更新) に設定変更後の再起動と通常編集の反映を記載した。
- 2026-12-29 [002-FR-002](../../docs/src/content/docs/ja/developer/specs/002_sidebar.md#fr-002削除ページの公開範囲) を比較対象に基づく生成範囲に改めた。ローダーの識別と公開証明を取り下げ、[005-FR-007](../../docs/src/content/docs/ja/developer/specs/005_document-comparison.md#fr-007比較処理の失敗) からも切り離した。

### 初回検討の履歴（上記で改訂）

- 2026-12-29 [005-FR-002](../../docs/src/content/docs/ja/developer/specs/005_document-comparison.md#fr-002比較対象) と [004-FR-005](../../docs/src/content/docs/ja/developer/specs/004_plugin-configuration.md#fr-005廃止済み設定の検出と移行案内) に、`docsDir`・`docsPattern` の廃止、標準構成への限定、旧設定の移行エラーを記載した。設定による原本選択を定めていた旧 004-FR-002 を廃止した。
- 2026-12-29 [002-FR-002](../../docs/src/content/docs/ja/developer/specs/002_sidebar.md#fr-002削除ページの公開範囲) に、非公開原本に対する削除ページの公開制限を記載した。
- 2026-12-29 [002-FR-001](../../docs/src/content/docs/ja/developer/specs/002_sidebar.md#fr-001追加修正削除ページの識別と移動) と [コンテンツページの対象範囲](../../docs/src/content/docs/ja/developer/specs/001_content-page.md#対象範囲) を新しい原本選択に揃えた。既存の本文差分・サイドバー表示・切り替えを対象とし、slug 復元、拡張 frontmatter、明示サイドバー、i18n、翻訳フォールバックなどの既知不具合の修正は別件とする。
- 2026-12-29 [002-FR-002](../../docs/src/content/docs/ja/developer/specs/002_sidebar.md#fr-002削除ページの公開範囲) に、現在の標準構成で基準ブランチの原本の公開可否を判断し、確認できない原本の削除ページだけを生成せず比較を続けることを記載した。[005-FR-007](../../docs/src/content/docs/ja/developer/specs/005_document-comparison.md#fr-007比較処理の失敗) からも参照する。
- 2026-12-29 [005-FR-002](../../docs/src/content/docs/ja/developer/specs/005_document-comparison.md#fr-002比較対象) に、frontmatter の `slug` を対象に含め、独自の `generateId` を使う構成を保証対象外とすることを記載した。
- 2026-12-29 [002-FR-002](../../docs/src/content/docs/ja/developer/specs/002_sidebar.md#fr-002削除ページの公開範囲) の公開条件を分け、実行時に標準ローダーの使用を識別する個別要件を原本ごとの公開確認に整理した。独自ローダーで公開対象外となる原本の非公開を受け入れ条件に残した。
- 2026-12-29 [設定仕様](../../docs/src/content/docs/ja/developer/specs/004_plugin-configuration.md#機能要件) の掲載順と参照を整理し、[004-FR-005](../../docs/src/content/docs/ja/developer/specs/004_plugin-configuration.md#fr-005廃止済み設定の検出と移行案内) では移行手順をユーザーガイドで案内することを定めた。
- 2026-12-29 [ドキュメントの比較](../../docs/src/content/docs/ja/developer/specs/005_document-comparison.md#機能要件) を新設し、比較基準・対象・変更判定・更新・失敗時の扱い・性能を集約した。[002-FR-002](../../docs/src/content/docs/ja/developer/specs/002_sidebar.md#fr-002削除ページの公開範囲) は、削除と判定した原本を公開する条件を定める。
- 2026-12-29 [001](../../docs/src/content/docs/ja/developer/specs/001_content-page.md#関連仕様) と [004](../../docs/src/content/docs/ja/developer/specs/004_plugin-configuration.md#関連仕様) の旧見出しへの参照を現行の節へ付け替え、案内の付録を削除した。標準構成を比較したいという要求と、未追跡原本の選択から追加判定までの記載を [005](../../docs/src/content/docs/ja/developer/specs/005_document-comparison.md#要求) で整理した。
- 2026-12-29 [005-FR-002](../../docs/src/content/docs/ja/developer/specs/005_document-comparison.md#fr-002比較対象) の条件を箇条書きに分け、原本ディレクトリ全体が削除されたケースを受け入れ条件に移した。[005-FR-005](../../docs/src/content/docs/ja/developer/specs/005_document-comparison.md#fr-005変更種別の判定) の判定表で、作業ツリーに存在する比較対象外の原本と削除原本を区別した。
- 2026-12-29 [005-NFR-001](../../docs/src/content/docs/ja/developer/specs/005_document-comparison.md#比較処理の性能-1) に、[当初の計測記録](../006-diff-performance/research.md#計測条件)で使ったコミットを性能計測の基準版として記載した。
- 2026-12-29 [005-FR-005](../../docs/src/content/docs/ja/developer/specs/005_document-comparison.md#fr-005変更種別の判定) の表で比較対象としての存在と実在を区別した。基準ブランチの更新確認を [005-FR-006](../../docs/src/content/docs/ja/developer/specs/005_document-comparison.md#fr-006比較結果の更新) に移し、[005-FR-007](../../docs/src/content/docs/ja/developer/specs/005_document-comparison.md#fr-007比較処理の失敗) にビルドと開発時のエラーの扱いを記載した。
