# テスト修正後の失敗：TST-001 順序付きリストのE2E

## 対象と修正内容

- 判断ID：TST-001-ordered-list-e2e。関連指摘：TST-001（REV013、P1）。単位：003-MVP・テストライン。
- 比較元／HEAD：`21a22892f56b556fc86b068d05f521c91d9acae3`。
- 固定実装：`packages/starlight-diff/package.json` `94b9b6ab1f04ac451c153464a79e71acd67473c75e1cba289dcfd6753cd684fa`、`src/body-diff.ts` `8a419182c7a00cc716de54fcf5cc507ec45163c7bade172f3a5d593270cd4653`、`src/components/body-diff.css` `9f7ffdb37a31a883fd435c8c8282ce5799b2460cd0115ca10b35bb1ddb2801e0`、`src/index.ts` `2b36d467ed72bcfc182999b4acbcf09aa30eb89180c127ba7969e4ca3881e567`、`src/virtual.d.ts` `4971a2bbb9b8ca5221c6bf813c22aca11eab9ce98edf9e6a16e96cac86a03547`、`src/components/DiffToggle.astro` `1748b59721a8fd180038f0613537f9c227804a2a805e218547f7a5a46e19e176`、`src/components/Header.astro` `83ab5136622dcbd2cf25666f159cf7b9c8cbedbdc48b023e6469a4aa7b3a2058`、`src/components/ThemeSelect.astro` `1abdd256e9af616c5de31ca05f6080d93d85dad4ac8114665174f6ed932f32e0`、`src/toggle-body.ts` `e8463605ca5af354a378199098c631fc81a7fd6e931faa3ee3b67339d9b23681`、`src/toggle-controller.ts` `02b4c2bec7bed2a64466cb0c0eb2644575714c482e4fc17c9ba8c9d62a2d6cf7`、`src/toggle-state.ts` `ba0a89dbea0fadc64285ab0068bbec892b1936c5234f721203f4b3cc78be0c75`。
- 変更後テスト・設定：`packages/starlight-diff/tests/toggle-diff.spec.ts` `423dc1e25b9ff05feee96b1ba3a368e53f3b0d428e1ea2514f53c9cb775276f9`、`packages/starlight-diff/playwright.config.ts` `33f4c837cf51426549525ecbd25987488598c9116b94ab75f129ddc51eb82415`。
- 凍結したその他7テストは修正前ハッシュのまま：`src/body-diff.test.ts` `d1f8794dcd46b1232ce01aa9ced13f88cc8ece2535c2a6a48dbe400a4ce9df45`、`src/index.test.ts` `48db3f9f57ee1c443c97c6fd4fca883ac14148fc54cba4595f7da2598c057b7e`、`src/toggle-state.test.ts` `f06b1e9c0ce31f9d276e187f7ad632c90cfcc05278db4fbc9f38ef34a52b445f`、`tests/diff-fixture.ts` `2844906a299fb064e6bc5d4250c525897ab2ed1652c778056b40b4ffb6c320c3`、`tests/toggle-config.spec.ts` `f41051032980eeba9ad2f48526e0e9b6629459dd82e22b5791e7af6361c0e32e`、`tests/toggle-header.spec.ts` `540dbb7c79a1173f4db6e0ebd5a1e657e2378116613ecf22379b0aa158f0cb04`、`tests/toggle-storage.spec.ts` `8f61669ad6881da3ea8be8c4f529d319661a24ec8b65dd3cdd8e83324cfededa`。
- 修正差分：`toggle-diff.spec.ts` に、追加項目の明示 `value` をON/OFF往復で観測するケースを追加。fixture configへ `markdown.remarkPlugins` を挿入して明示番号を作る構成。Playwright configでは独自 `STARLIGHT_DIFF_TEST_NO_WEB_SERVER` 分岐を削除し、`reuseExistingServer: !process.env.CI` に変更。
- 仕様参照：[差分表示仕様](../../../../docs/src/content/docs/ja/developer/specs/001_content-page/01_text-diff.md)、[本文切替設計（当時の設計）](https://github.com/Ryuta1005/starlight-diff/blob/796635c5a5eaa65dc75d38fc8835164c68ea39eb/docs/src/content/docs/ja/developer/design/display-mode-switch.md#一つの本文を可逆に切り替える)。

## 実行と観測結果

- 修正前 baseline（同じ実装、テスト変更前）：`npm run check` 成功、`npm test` 79/79成功（Lines 66.21%）、`ASTRO_PREVIEW_BACKGROUND=0 STARLIGHT_DIFF_TEST_NO_WEB_SERVER=1 STARLIGHT_DIFF_TEST_PREVIEW_PORT=43210 npm run test:e2e -- --workers=1` 31/31成功。
- 修正後の再現コマンド：`ASTRO_PREVIEW_BACKGROUND=0 npx playwright test -c packages/starlight-diff/playwright.config.ts packages/starlight-diff/tests/toggle-diff.spec.ts --grep 'explicit value' --workers=1`。
- 環境：Node/npm workspace、Astro 7.4.13、Playwright、ローカル既存preview 43210。専用webServer無効化環境変数は指定しなかった。Playwrightは標準 `reuseExistingServer` で既存previewへ到達し、isolated fixture buildまで進んだ。
- 修正後結果：対象E2E 1件失敗。build時の `fixture.build()` の戻りコードが期待値0に対して実測1。
- 失敗位置：[toggle-diff.spec.ts](../../../../packages/starlight-diff/tests/toggle-diff.spec.ts#L179)。Astroは `markdown.remarkPlugins` を使うには `@astrojs/markdown-remark` が必要だが、Sätteriが標準の現環境では同パッケージは既定導入されず、fixture build前の設定検証で失敗した。追加依存は導入していない。
- 実装を変更していないこと：実装11ファイルのSHA-256が上記固定値と一致。その他凍結テスト7ファイルも上記開始版と一致。`git diff --check` 成功。
- 未実施：失敗後の `npm run check`、`npm test`、全E2E、設定変更後の全suite検証は規約により停止したため未実施。既存previewを停止・置換していない。

## 原因候補と推奨

- 実装バグ検知の可能性：この失敗自体は実装コードへ到達しておらず、実装バグを示す証拠ではない。
- テスト側の問題の可能性：高。新設fixtureがAstro現行processorでサポートされないレガシーMarkdown設定を注入し、サイトbuildを開始できていない。
- 仕様曖昧さ・環境差：Astro/Sätteri環境で、依存追加なしに明示 `li[value]` をfixtureへ与える方法が未確定。
- 推奨：**B. テスト修正**。テスト側だけで現行Astroがサポートする方法により明示 `value` 付き追加項目を生成するfixtureへ変更し、既存サーバー再利用設定は保持する。依存追加や製品実装変更はせず、必要ならAstro/Starlightの既存テスト用機構を読み取り調査してから再開する。確信度：高（エラーはMarkdown設定検証で発生）。
- 根拠を補う追加調査候補：Astro 7.4.13/Sätteriのsupported processor/plugin interface、およびHTML内の `<ol><li value="12">` が本番のMarkdown/rendering pathを通って差分HTMLへ保持されるかを確認する。

## 人間への質問

このE2E失敗にどう対応しますか？

- A. 実装修正
- B. テスト修正（推奨：fixture生成方法だけを直し、実装を固定）
- C. 仕様の明確化・追加調査

## 人間の判断と再開記録

- 判断：B（テスト修正）。2026-11-30、利用者の明示回答「B」。
- 理由・承認への参照：Astro現行processorと互換性のないfixture設定でE2Eがbuild前に失敗したため、製品実装を固定してテストfixtureを直すことを承認。
- 採用するテスト版・実装版と変更可能範囲：開始時の実装版は本レポート記載の全SHA-256を固定。変更可能なのは `packages/starlight-diff/tests/toggle-diff.spec.ts` と `packages/starlight-diff/playwright.config.ts`。その他のテストと製品コードは固定。
- 引き渡し先ライン・単位 ID：003-MVP・テストライン、T062/TST-001。
- 再開判断・残り枠または承認された追加回数枠：既存のテストライン履歴1/3を保持し、回2/3として再開。追加レビュー枠なし。
- 再開後の修正・検証・独立再確認への参照：
  - 再開前 `npm test`：成功、6ファイル・79/79、Lines 66.21%。
  - 再開前 `ASTRO_PREVIEW_BACKGROUND=0 npm run test:e2e -- --workers=1`：32件中31件成功、失敗は上記の既知のfixture `markdown.remarkPlugins` build失敗1件のみ。他の新規失敗なし。既存preview 43210を標準 `reuseExistingServer` で再利用し、停止・置換なし。
  - 修正担当には、明示 `value="12"` をレンダリング済み追加 `li` のブラウザー初期化前に与える現行Astro互換の隔離方法（例：Playwright route interception）を検討させる。テスト側だけ変更し、実装・その他凍結テストは固定する。

## 再開後の検証停止：check失敗

- 変更後対象テスト版：[toggle-diff.spec.ts](../../../../packages/starlight-diff/tests/toggle-diff.spec.ts) SHA-256 `a85d12408e20b5fbefd7d7d1a0dfb5dc0d2099eee186fe61cd08888916383796`。Playwright configは変更なしでSHA-256 `33f4c837cf51426549525ecbd25987488598c9116b94ab75f129ddc51eb82415`。
- 追加したroute interceptionは isolated fixtureの描画済みHTMLから、`starlight-diff-added` classと `Added item` に一致するliが1件であることを確認し、`value="12"` を加えてからfulfillする。対象E2Eは1/1成功し、ON/OFF/ONのvalue・可視性・装飾を確認。
- `get_errors` は変更対象のテストとconfigにエラーなし。
- その後の `npm run check` は失敗。Biome出力は3件：新規対象テストの `toggle-diff.spec.ts` にformat違反1件（130行付近の `await write(...)` を一行化する提案）と、凍結対象外の `src/assets/icons/file-diff.svg` にSVGアクセシビリティlint違反およびformat違反各1件。
- `git diff --check` は成功。check失敗後は規約どおり他のテストを実行せず停止。`npm test` と全E2Eは修正後未実施。
- 原因候補：テスト側format指摘は今回の許可対象ファイル内で修正可能。SVGの2指摘は実装所有ファイルで、テストラインの変更許可外。以前記録されたbaselineの `npm run check` 成功との不一致はあるが、開始時にSVGを含む同一の作業ツリーでcheckを実行していないため、今回の結果から発生時期や既存性は確定しない。実装側を変更せず未解決として扱う。
- 推奨：**B. テスト修正**を明示承認し、許可対象テストのformatだけを直してテストラインを再開。SVGは凍結のままとし、`npm run check` の残存失敗として記録するか、別の実装ラインに引き渡すか判断を得る。判断前に変更・再実行しない。

### 人間への追加質問（再開後のcheck失敗）

この検証停止にどう対応しますか？

- A. SVGの指摘を別の実装ラインへ引き渡す（現在のテストラインは停止したまま）
- B. テストファイルのformat修正だけを再承認し、SVGは固定してテストラインを再開する（推奨。check全体はSVG指摘が残る限り成功扱いにしない）
- C. `npm run check` のbaseline／対象範囲の追加調査を先に行う

### 追加判断・再開記録

- 判断：B（テストファイルのformat修正のみ）。2026-11-30、利用者の「Bに加えて」により明示承認。
- 理由・承認への参照：前回停止で特定したBiomeのformat指摘を許可ファイル内のみ修正。SVGは別途依頼された実装作業へ分離。
- 採用する版・追加変更可能範囲：開始版は失敗レポート記載のテスト版hash `a85d12408e20b5fbefd7d7d1a0dfb5dc0d2099eee186fe61cd08888916383796`、凍結設定・実装・他テストは同レポート記載hash。format修正で許可するのは `packages/starlight-diff/tests/toggle-diff.spec.ts` のみ。Playwright config、製品実装、その他テストは固定。
- 再開判断・回数枠：同じ003-MVPテストラインの停止を明示判断で解除。既存1/3を保持し、回2/3として進行、追加枠なし。
- 再開後の修正・検証・独立再確認：修正前にユニットと全E2Eを実行し、既知の停止状態を再現する。修正後は必須回帰を実施し、独立再レビューする。
