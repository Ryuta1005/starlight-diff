# TypeScript の相対 import の品質記録

## 現在の判定（2026-12-30）

- 対象は `281bf00` からの TypeScript ソースへの相対参照104箇所と、[コーディング規約](../../../docs/src/content/docs/ja/developer/rules/coding.md#型とモジュール)およびテスト規約の例。拡張子の省略後も同じモジュールに解決される。
- 実装前の設計と、実装後の実装規約・アーキテクチャ・テストを独立レビューした。未解決の指摘はない。
- `npm run check`、`npm run lint:package`、Vitest 165件、Playwright 77件に成功した。配布用 tarball を別の Astro / Starlight サイトにインストールし、4ページのビルドにも成功した。
