# 差分表示切り替えのブラウザー確認

このガイドは追加のスモーク確認用で、実施結果ではない。期待結果は[機能仕様](../../docs/src/content/docs/ja/specs/line-diff-display.md#差分表示の切り替え)と[設定仕様](../../docs/src/content/docs/ja/specs/plugin-configuration.md#本文内差分の初期表示)、手段は[マスタ設計](../../docs/src/content/docs/ja/design/line-diff-display.md#切り替えの検証設計)を正本とする。

隔離した検証コピーを使い、リポジトリルートで自動検査を実行する。

```sh
npm run check
npm test
ASTRO_PREVIEW_BACKGROUND=0 npm run test:e2e
```

必要な場合だけ、初期値ON・OFF・省略の各構成を `docs/astro.config.mjs` のコピーで起動して確認する。本文を切り替え、ページ移動・再読み込み後の選択と狭い画面での操作を確認する。詳細な期待値はマスタ仕様書を参照し、ここへ再掲しない。

```sh
npm run doc -- --host 127.0.0.1
```

確認後は自分で起動したサーバーを停止して状態を確かめる。ユーザー既存のサーバー・作業ツリー・原本は変更しない。結果や承認は実施者が記録するまで記入しない。
