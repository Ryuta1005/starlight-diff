# 差分表示切り替えの検証ガイド

実装後の検証手順。実施結果ではない。期待結果は[機能仕様の受け入れ条件](../../docs/src/content/docs/ja/specs/line-diff-display.md#差分表示の切り替え-1)と[設定仕様の受け入れ条件](../../docs/src/content/docs/ja/specs/plugin-configuration.md#本文内差分の初期表示-1)、検証の設計は[マスタ設計](../../docs/src/content/docs/ja/design/line-diff-display.md#切り替えの検証設計)を参照する。

基本17件（初期状態3件は設定仕様、残る14件は機能仕様）に、[カスタムヘッダーと併用の補助条件3件](../../docs/src/content/docs/ja/specs/line-diff-display.md#カスタムヘッダーと併用の補助条件)を加える。その他の補助検証（対象外ページの非表示、比較基準なしの手動 import、実 bfcache 復帰、ClientRouter の交換など）は、件数に加算せず設計の検証設計に従う。対応するテストファイルはT031で追記する。

## 準備

Node.js 24、npm、Gitを用意し、リポジトリルートで実行する。既存のコミット・ステージ・原本は変更せず、追加・削除・置き換えの準備には独立した検証コピーを使う。

```sh
npm ci
npx playwright install chromium
```

## 自動検証

```sh
npm run check
npm test
ASTRO_PREVIEW_BACKGROUND=0 npm run test:e2e
```

E2Eはビルド済みサイトと開発サーバーで共通ケースを実行し、比較失敗はビルドで確認する。SC-004〜SC-007と既存テストの成立を合格条件とする。

## docsでのブラウザー確認

[docs設定](../../docs/astro.config.mjs)のプラグインに `defaultVisible` をtrue・false・省略の順で指定する（検証コピーで行う）。初期値は保存値のない独立したコンテキストで確認し、次回閲覧は `storageState` を引き継いだ新しいコンテキストで確認する。

```sh
npm run doc -- --host 127.0.0.1
```

差分ページでOFF→ONを3往復し、本文の期待結果、ボタンの用途・ON／OFF・フォーカス、ページ移動・再読み込み後の保持を確認する。320px相当の狭い画面で検索・メニューも使う。保存不可はPlaywrightの `addInitScript` でlocalStorageの読み書きを失敗させて確認する。

ビルド済みサイトでも同じケースを確認する。

```sh
npm run build --workspace docs
ASTRO_PREVIEW_BACKGROUND=0 npm exec --workspace docs -- astro preview --host 127.0.0.1 --port 4321
```

## 後片付けと記録

プレビューはCtrl+Cで終了する。自分で起動した開発サーバーは停止を確認する。ユーザー既存のサーバーは停止しない。

```sh
npm exec --workspace docs -- astro dev stop
npm exec --workspace docs -- astro dev status
```

手動テストの判定・実行結果・補足は、人間が実施して記録するまで空欄のままとする。公開するログにローカルユーザー名・ホームパス・エディター内部パスを含めない。
