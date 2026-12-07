# 開発・レビューの入口

実装・修正・レビューに着手する前に [.specify/memory/constitution.md](.specify/memory/constitution.md) と [開発ルール](docs/src/content/docs/ja/rules/development.md) を読む。
委譲、依存順による実行、結果の照合、タスク進捗の更新は開発ルールを正本とする。決定論的なタスク計画検証には `.specify/scripts/validate-task-plan.mjs` を使う。
品質の基準は [コーディング規約](docs/src/content/docs/ja/rules/coding.md)、レビューの運用は [独立レビューの運用](docs/src/content/docs/ja/rules/review.md) を正本とする。
共通基準と運用に加え、指定ラインの文書を必ず読む。実装は [実装規約](docs/src/content/docs/ja/rules/implementation-coding.md) と [実装レビュー手順](docs/src/content/docs/ja/rules/implementation-review.md)、テストは [テスト規約](docs/src/content/docs/ja/rules/test-coding.md) と [テストレビュー手順](docs/src/content/docs/ja/rules/test-review.md) を使う。設計は実装規約のアーキテクチャ基準を使う。
`speckit-review` は一つの親進行入口を維持し、指定ラインに対応する reference を必ず一つ読む。reference は別skill・別カウンター・再帰入口にしない。

- 起動前に [適用範囲](docs/src/content/docs/ja/rules/review.md#目的と適用範囲) を確認する。今回の作業が文書・記録だけなら `speckit-review` を起動せず、変更に応じた文書検証だけ行う。作業ツリーにある無関係なコード差分は起動理由にしない。
- 対象の実装・テストコード（関連する設定などを含む）を変更する作業では、通常のコード修正、不具合修正、MVP、最終統合でも [speckit-review](.agents/skills/speckit-review/SKILL.md) を読み、該当する段階・ラインで実行する。実装前の設計ゲートも維持し、親の自己レビューで代替しない。
- レビュー・修正用サブエージェントはそれぞれの専用指示に従い、レビュー skill を再帰実行しない。レビュー記録・REV状態・レビュー判断の更新は親が行い、一般タスクの進捗も開発ルールに従って親が更新する。
- 実装とテストは別ラインでレビュー・修正する。実装ラインはテスト品質をレビューせず、テストを固定して必要なユニット／E2Eを実行する。テストラインは実装を固定する。
- テスト修正後の失敗は原因候補・根拠・推奨をレポートにまとめて人間へ質問する。判断前に実装やテストを勝手に変更して通さない。
- 各ラインの独立レビューは1回、修正後の独立した限定再確認も1回までとし、確認対象は指摘と直接影響に限る。重大な残件・必要なレビューや検証の未実施は完了扱いにせず、非阻害の提案は承認待ちにしない。
