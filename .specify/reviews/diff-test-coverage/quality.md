# 差分機能のテストとカバレッジ

比較元は `a8b3b7a`。差分表示、削除アーカイブ、Astro への接続のテストを対象とする。並行して行われた Git 比較境界の変更には、[別の品質記録](../git-comparison-boundary/quality.md)がある。

## 検証範囲

- 本文の切替で、追加・削除ノード、リスト番号、属性が復元されることを確認した。ブラウザー側では設定の保存、ページ遷移、履歴からの復元、モバイルメニュー、ページ破棄後の監視停止を検証した。[本文のテスト](../../../packages/starlight-diff/src/presentation/browser/toggle-body.test.ts)・[コントローラーのテスト](../../../packages/starlight-diff/src/presentation/browser/toggle-controller.test.ts)
- サイドバーの追加・修正表示、ロケール別の削除リンク、削除時の配置順、URL 形式を検証した。削除ページでは、過去のリンク・画像・チェックボックスの表示が静的な本文に変換され、見出しと目次のリンク先が対応することを確認した。[サイドバーのテスト](../../../packages/starlight-diff/src/presentation/starlight/sidebar.test.ts)・[Markdown のテスト](../../../packages/starlight-diff/src/presentation/starlight/render-deleted-markdown.test.ts)
- Vitest の計測対象は実装用 TypeScript。Astro テンプレートと実ブラウザーでのレイアウト・操作は Playwright で確認した。jsdom 29.1.1 と型定義 28.0.3 は開発依存で、既存のロック項目を維持した。Node.js 24.0.0 でも DOM テスト14件が通った。

## 確認した既存の不具合

次の本文で参照定義を `[guide]: /old` から `[guide]: /new` に変えると、Markdown の解析結果ではリンク先が変わるが、`planBodyDiff()` は `undefined` を返す。

```md
[Guide][guide]

[guide]: /old
```

変更された参照定義行が描画対象の段落範囲に含まれず、差分計画から落ちる。[本文差分の判定](../../../packages/starlight-diff/src/comparison/domain/plan-body-diff.ts#L133)
