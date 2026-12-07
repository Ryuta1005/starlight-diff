---
name: speckit-review
description: "変更に必要な独立レビューを進行する。対象コード、テスト、関連設定、実装前設計に適用し、通常の文書編集には使わない。"
disable-model-invocation: true
compatibility: "独立したquality-reviewer／quality-remediatorサブエージェントを起動できる環境が必要"
---

<a id="独立レビューの進行"></a>

# 独立レビューの共通進行

正本は[共通レビュー運用](../../../docs/src/content/docs/ja/rules/review.md)。[適用範囲](../../../docs/src/content/docs/ja/rules/review.md#目的と適用範囲)に該当しない文書編集は文書検証だけ行う。

<a id="入力と事前確認"></a><a id="codex-での起動"></a><a id="対象版の確定"></a>

1. [憲章](../../../.specify/memory/constitution.md)、[開発ルール](../../../docs/src/content/docs/ja/rules/development.md)、[共通規約](../../../docs/src/content/docs/ja/rules/coding.md)、対象ラインの手順を読む。対象ラインの reference は [設計](references/design.md)・[実装](references/implementation.md)・[テスト](references/test.md) のうち一つ。既存の記録は保つ。
2. 要求、比較元・差分、変更可能範囲と固定範囲、既存の検証結果を、新しい `quality-reviewer` に渡す。[起動支援](references/agent-launch.md)に従い、該当ラインを1回レビューする。子はこの Skill を再帰実行しない。

<a id="レビュー呼び出し"></a><a id="指摘修正と再レビュー"></a>

3. 根拠と優先度を照合し、今回の範囲にある必要な修正を一括して別の `quality-remediator` に渡す。修正後の独立した確認は、元の指摘と直接影響する差分に限り1回だけ行う。指摘修正の再委譲や限定再確認を繰り返さず、再確認後も重大な指摘が残る場合や新たな重大な問題が見つかった場合は、残件と推奨を報告して停止する。

<a id="テスト失敗レポートと判断待ち"></a><a id="人間判断と最終ゲート"></a><a id="親への結果と停止報告"></a>

4. 結論、残件、検証結果を既存の品質記録にまとめる。[停止条件](../../../docs/src/content/docs/ja/rules/review.md#回数と停止条件)に該当する場合だけ、判断が必要な点と推奨を返す。該当ライン・検証を完了していない作業を完了済みとしない。自分で起動した検証サーバーは停止する。
