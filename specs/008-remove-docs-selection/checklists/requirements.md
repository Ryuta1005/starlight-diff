# 比較対象設定の廃止 要件チェックリスト

- [x] サポート範囲と利用者から見える挙動が明確である。[比較対象](../../../docs/src/content/docs/ja/developer/specs/005_document-comparison.md#fr-002比較対象) に、標準ローダー、frontmatter の `slug`、独自 ID 生成の保証範囲を記載した。
- [x] 必須の振る舞いと主要な境界条件を受け入れ条件で検証できる。[旧設定のエラー](../../../docs/src/content/docs/ja/developer/specs/004_plugin-configuration.md#fr-005廃止済み設定の検出と移行案内) と [削除ページの公開範囲](../../../docs/src/content/docs/ja/developer/specs/002_sidebar.md#fr-002削除ページの公開範囲) に、移行案内、過去の公開記録がない場合、非公開原本や確認できない原本の除外、比較の継続を記載した。
- [x] 計画に影響する仕様判断は確定し、[変更履歴](../spec.md#変更履歴) に記録した。
