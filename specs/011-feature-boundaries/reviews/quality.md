# 品質記録

## 現在の判定

- 対象: 全体アーキテクチャの Feature 境界設計と移行計画。設計ラインの独立レビューと指摘箇所の独立再確認を完了し、重大な残件はない。
- 指摘対応: virtual module の契約所有者と比較無効時の提供を明記した。
- 根拠: 型のみの Feature 間循環を dependency-cruiser のフォルダ単位検査で検出。文書差分の空白検査を実施。`.astro` 内の依存と TypeScript をまたぐ循環の自動検査は移行時に確認する。

## 準備作業

- `npm run check` 成功。2 ファイルの変更は import 順のみで、独立した実装レビューは P1 以上の指摘なし。タスク依存の検証成功。Feature 設定はローカルの除外対象 `.specify/feature.json` に保存。

## 移行前の基準

- Node.js v24.15.0、npm 11.12.1。ユニットテスト 206 件成功、失敗・スキップ 0 件。E2E テスト 93 件成功、失敗・スキップ 0 件。
- 型チェック、docs ビルド、パッケージ検査は成功。`npm run check` は失敗: 全体アーキテクチャ設計書の表の整形、および `comparison/prepare-diffs.ts` と `integration/astro/compare-documents.ts` の既存 import 順。
- 移行前のため、依存検査、移行後のテスト件数比較、各段階の実装・レビュー・コミットは未実施。
