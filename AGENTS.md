# 開発・レビューの入口

作業前に[憲章](.specify/memory/constitution.md)と[開発ルール](docs/src/content/docs/ja/developer/rules/development.md)を読む。依頼範囲の指摘は親が修正・検証まで進め、成果を確かめて進捗を更新する。

設計・実装・テストには[共通規約](docs/src/content/docs/ja/developer/rules/coding.md)と該当ラインの規約を適用する。コード・関連設定の変更では、実装前の設計と変更後の該当ラインを [speckit-review](.agents/skills/speckit-review/SKILL.md) で独立レビューする。文書・記録のみの変更は文書検証で完了する。[独立レビューの適用範囲と完了条件](docs/src/content/docs/ja/developer/rules/review.md)に従う。
