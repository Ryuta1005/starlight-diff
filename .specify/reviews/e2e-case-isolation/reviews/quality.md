# E2E テストのアサーションとケースの分離

2026-12-29 に設計・テストの独立レビュー、修正箇所の限定再確認、最終実行を完了した。今回の変更に重大な残件はない。

- 比較元は `02520921`。対象は [Playwright テスト](../../../../packages/starlight-diff/tests/) のアサーション、シナリオ、配置。製品コードと Playwright 設定は固定した。
- [Git 比較](../../../../packages/starlight-diff/tests/005-document-comparison/comparison.spec.ts) では、3つの Git 状態に固有の追加差分を個別に確認する。ステージ済みの編集だけを除いた一時コピーでは、その編集の差分マーカーが見つからず意図どおりに失敗した。
- テストレビューで、追跡済みと未追跡の Git 除外を独立したケースにする必要があると指摘された。Astro サイト直下の `.gitignore` を使い、前者は可視の差分、後者は通常本文と差分装飾の不在を確認する形に分け、独立再確認で解消を確認した。
- 削除ディレクトリと外部 glob のビルド時・開発時の手順を別ケースにした。ブラウザーでの確認から [ビルドエラーの検証](../../../../packages/starlight-diff/tests/build/configuration-errors.spec.ts) を分離した。元の観測と要件タグの種類は維持した。
- 最終差分で Playwright 全46件、`npm run check:types`、テスト配下の Biome、`git diff --check` が成功した。全体の `npm run check` は今回の範囲外の仕様・設計文書10件の整形指摘で失敗した。
