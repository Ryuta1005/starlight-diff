---
name: speckit-review
description: "変更に必要な独立レビューを進行する。対象コード、テスト、関連設定、実装前設計に適用し、通常の文書編集には使わない。"
disable-model-invocation: true
compatibility: "独立したquality-reviewer／quality-remediatorサブエージェントを起動できる環境が必要"
---

<a id="独立レビューの進行"></a>

# 独立レビューの共通進行

正本は[共通レビュー運用](../../../docs/src/content/docs/ja/developer/rules/review.md)。[適用範囲](../../../docs/src/content/docs/ja/developer/rules/review.md#目的と適用範囲)に該当しない文書編集は文書検証だけ行う。

<a id="入力と事前確認"></a><a id="codex-での起動"></a><a id="対象版の確定"></a>

1. [憲章](../../../.specify/memory/constitution.md)、[開発ルール](../../../docs/src/content/docs/ja/developer/rules/development.md)、[共通規約](../../../docs/src/content/docs/ja/developer/rules/coding.md)、対象ラインの手順を読む。対象ラインの reference は [設計](references/design.md)・[実装](references/implementation.md)・[テスト](references/test.md) のうち一つ。既存の記録は保つ。
2. 要求、比較元・差分、変更可能範囲と固定範囲、既存の検証結果を、新しい `quality-reviewer` に渡す。[起動支援](references/agent-launch.md)に従い、該当ラインをレビューする。子はこの Skill を再帰実行しない。

<a id="レビュー呼び出し"></a><a id="指摘修正と再レビュー"></a>

3. 親は指摘を要求と照合し、必要な修正と検証を同じ依頼の中で別の `quality-remediator` にまとめて委譲する。返却された差分と実行結果を照合し、[共通運用](../../../docs/src/content/docs/ja/developer/rules/review.md#回数と停止条件)に従って修正箇所と直接影響を独立再確認する。

<a id="テスト失敗レポートと判断待ち"></a><a id="人間判断と最終ゲート"></a><a id="親への結果と停止報告"></a>

4. [記録と完了](../../../docs/src/content/docs/ja/developer/rules/review.md#記録と完了)に従い、親が品質記録の現在の結論とタスク進捗をそろえて返す。自分で起動した検証サーバーは停止する。
