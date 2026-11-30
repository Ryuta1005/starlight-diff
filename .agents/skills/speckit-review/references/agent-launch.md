# 専用エージェントの起動支援

親は [共通進行](../SKILL.md#レビュー修正再確認) の呼び出し情報を渡す。本書は起動支援だけであり、別skill・カウンター・再帰入口ではない。

**レビュアーは人間ではなく、AI サブエージェント `quality-reviewer`。** 親はレビューのたびに新規起動し、修正が必要なら別の AI サブエージェント `quality-remediator` を新規起動する。親の会話履歴は継承せず、対象版・差分・指摘・検証結果など、各担当に必要な根拠を渡す。

親は各工程の結果を確認して次を起動する。結果待ちはサブエージェントの処理待ちであり、人間の承認待ちではない。非同期起動でも完了待ち型でも、通常のレビュー・修正・再レビューを親が進める。指摘がなく完了条件を満たせばその回で終了し、人間には共通進行で定めた判断が必要な場合だけ確認する。

## Codex での起動

Codex 用の定義はリポジトリの `.codex/agents/` にある。役割と返却形式は `.github/agents/` の本文を両環境で使う。Codex のレビュアーは起動元の権限を継承するため、親はリポジトリルートから次のように読み取り専用の新規セッションを起動する。依頼ファイルと出力ファイルには親が管理する一時ファイルを使う。

```sh
codex -a never exec --sandbox read-only --ephemeral --json \
  --ignore-user-config --disable apps --disable plugins \
  -c 'agents.quality-reviewer.config_file=".codex/agents/quality-reviewer.toml"' \
  - < "$review_request" > "$review_events"
```

親は依頼ファイルに、起動セッションが `agent_type: quality-reviewer` を指定して会話履歴を継承せず新規起動すること、完了を待って起動情報とレビュアーの回答を返すことを明記する。Multi-agent v2 では `fork_turns: none` を指定する。共通進行の呼び出し情報だけをレビュアーへ渡し、起動セッションにはレビューや記録の更新を任せない。タスク名はロール指定として扱わない。

修正担当は書き込み可能な親セッションから名前を指定して起動できる。起動機能に名前指定がない場合は、新規 CLI セッションに依頼を渡す。

```sh
codex -a never exec --sandbox workspace-write --ephemeral --json \
  --ignore-user-config --disable apps --disable plugins \
  -c 'agents.quality-remediator.config_file=".codex/agents/quality-remediator.toml"' \
  - < "$remediation_request" > "$remediation_events"
```

修正の依頼ファイルには `agent_type: quality-remediator` と新規起動の指定に加え、ライン、対象版、指摘、変更許可・凍結範囲、必要な検証を含める。起動セッションは修正担当の完了を待ち、起動情報と回答を親に返す。いずれも親が終了ステータスと出力を確認し、指定したロールを起動できない場合、結果が取れない場合、レビュー中に対象版が変わった場合は共通進行の停止条件に従う。

## Copilot の定義

Copilot では [quality-reviewer](../../../../.github/agents/quality-reviewer.agent.md) と [quality-remediator](../../../../.github/agents/quality-remediator.agent.md) を名前で指定する。呼び出すラインと共通・該当ラインの基準を必ず渡す。
