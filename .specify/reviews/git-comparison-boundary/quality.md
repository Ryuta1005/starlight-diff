# Git 比較の境界整理の品質記録

**現在の判定: 完了** — 比較元は作業前の `HEAD`。ドメインモデル、行範囲計算、Gitアダプターと関連テストを確認した。

- 設計レビューのP1（型名・比較契約をマスタ設計に同期）とP2（`sourcePath` の相対基準を明記）は、設計書の更新で解消した。実装・テストラインの最終独立レビューにはP0・P1・P2の指摘がない。
- `ChangeKind`、`SourceChangeBase` と3つの具体型の union を定義し、`compareSourceRanges` の空配列契約、Git adapter での範囲確定と変更モデルの生成を実装した。同一パス再作成の変更・同一内容の挙動も維持する。
- 対象 UT 25 件と `npm run check`（Biome、型、依存関係検査）に成功。
- 変更した設計正本は [Git 比較と変更データ](../../../docs/src/content/docs/ja/developer/design/features/comparison/processing.md)。

## 前回の判定

**判定: 完了** — 比較元 `a8b3b7a`。先行する責務図の変更を保持し、Git クライアント、変更原本の取得アダプター、比較処理、Astro の接続と、それらに対応するテスト・設計書を確認した。

- 独立レビューでは、設計、実装規約、実装アーキテクチャ、テストの各ラインに未解決の P0・P1 はない。設計の正本は [Git 比較と変更データ](../../../docs/src/content/docs/ja/developer/design/features/comparison/processing.md#内部レイヤー) および [責務と依存方向](../../../docs/src/content/docs/ja/developer/design/overall/architecture.md#責務と依存方向)。
- `npm run check`、`npm test`（129 件）、`npm run lint:package`、`npm run build --workspace docs` に成功。初回の全 Vitest で失敗した並行追加テスト 4 件は、この変更の対象外であり、全体の再実行では成功した。
- `ASTRO_PREVIEW_BACKGROUND=0 npm run test:e2e -- tests/005-document-comparison/comparison.spec.ts tests/002-sidebar/deleted-directory.spec.ts --workers=3` は 18 件成功。開発中の本文・変更一覧の更新と、ビルド後の本文・削除ページを確認した。
- P2 の提案として、将来は原本取得の入力から本文差分用の `filesOnly` と削除ページ用の `locales` を分ける余地がある。Git アダプターはこれらを参照しない。
