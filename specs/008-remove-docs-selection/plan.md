# 原本選択条件の共有に関する設計変更履歴

## 変更履歴

- 2026-12-29 [プラグイン設定](../../docs/src/content/docs/ja/developer/design/architecture.md#プラグイン設定) で旧キーを検出し、指定名と `source` への移行方法を案内する。
- 2026-12-29 [原本選択条件の受け渡し](../../docs/src/content/docs/ja/developer/design/architecture.md#原本選択条件の受け渡し) を共有オブジェクト方式に変更した。標準条件と `base` 省略を区別して最終設定から解決し、ビルド・開発で共用する。
- 2026-12-29 [対象原本の絞り込み](../../docs/src/content/docs/ja/developer/design/git-comparison.md#対象原本の絞り込み) に、基準側と作業ツリーの候補を同じ規則で選ぶ方式を記載した。[選定の根拠](research.md#パターンの照合) を記録した。
- 2026-12-29 [ページと原本の対応](../../docs/src/content/docs/ja/developer/design/line-diff-display.md#ページと原本の対応) を再利用し、現存ページは原本パスで対応付ける。
- 2026-12-29 [削除ページの生成範囲](../../docs/src/content/docs/ja/developer/design/sidebar-diff-display.md#削除ページの生成範囲) を変更一覧に統一した。初回案のローダー識別と公開証明を撤回し、内部通知の監視やスキーマの特定・評価に関する保留を解消した。
- 2026-12-29 [比較の検証設計](../../docs/src/content/docs/ja/developer/design/git-comparison.md#検証設計) と [削除ページの検証設計](../../docs/src/content/docs/ja/developer/design/sidebar-diff-display.md#検証設計) に標準・外部原本、除外、全削除、開発時の更新を反映した。
