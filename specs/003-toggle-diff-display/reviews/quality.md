# 品質レビュー：ヘッダーでの差分表示切り替え

**基準**：[コーディング規約](../../../docs/src/content/docs/ja/rules/coding.md)と[独立レビュー運用](../../../docs/src/content/docs/ja/rules/review.md)。本書は確認状態と固有の証拠だけを記録する。
**対象**：マスタ仕様・設計と、タスクで定める変更範囲。レビュー適用範囲外の文書作業にはコードレビューを適用しない。

## 状態と運用

- 設計、MVP、最終統合を別のレビュー単位とし、実装・テストは別ラインで扱う。回数、停止・再開、指摘処理の基準は[レビュー運用](../../../docs/src/content/docs/ja/rules/review.md)を参照する。
- 設計はREV001–003、実装はREV004–008・REV014–015・REV019、テストはREV009–013・REV020、全体完了はREV016–018で確認する。

## 実装前：設計のアーキテクチャレビュー

- [x] REV001 対象と設計範囲、責務・依存方向・処理境界を確認した根拠がある。[基準](../../../docs/src/content/docs/ja/rules/coding.md#アーキテクチャレビュー)
- [x] REV002 公開API・設定・データ契約、状態の所有とライフサイクルを確認した根拠がある。[基準](../../../docs/src/content/docs/ja/rules/coding.md#アーキテクチャレビュー)
- [x] REV003 依存・抽象化・重複を確認し、設計指摘を処理して確定判断をマスタ設計へ反映した。[基準](../../../docs/src/content/docs/ja/rules/coding.md#アーキテクチャレビュー)

## 実装ライン：コーディング規約レビュー

- [ ] REV004 自動検査と対象外の確認根拠がある。[基準](../../../docs/src/content/docs/ja/rules/coding.md#自動検査)
- [x] REV005 ファイル責務と変更理由を確認した根拠がある。[基準](../../../docs/src/content/docs/ja/rules/coding.md#責務と依存関係)
- [x] REV006 命名と不要な中間表現を確認した根拠がある。[基準](../../../docs/src/content/docs/ja/rules/coding.md#命名と可読性)
- [x] REV007 型の意味・責務と配置を確認した根拠がある。[基準](../../../docs/src/content/docs/ja/rules/coding.md#型とモジュール)
- [x] REV008 エラー・副作用・不要な抽象化や無関係な変更を確認した根拠がある。[基準](../../../docs/src/content/docs/ja/rules/coding.md#レビューの確認基準)

## テストライン：テスト品質とカバレッジ

- [ ] REV009 テストの前提・入力・操作・期待結果が明確である。[基準](../../../docs/src/content/docs/ja/rules/test-coding.md#入力と期待結果を明示し関心で構造化する)
- [ ] REV010 `describe` が対象と振る舞いの関心を分けている。[基準](../../../docs/src/content/docs/ja/rules/test-coding.md#入力と期待結果を明示し関心で構造化する)
- [ ] REV011 テスト本体やヘルパーが実行・期待値の分岐や失敗の隠蔽をしていない。[基準](../../../docs/src/content/docs/ja/rules/test-coding.md#テストケース本体で実行経路や期待値を分岐させない)
- [ ] REV012 テスト名が約束する結果をアサーションが観測している。[基準](../../../docs/src/content/docs/ja/rules/test-coding.md#テスト名が約束する振る舞いを観測する)
- [ ] REV013 変更箇所のカバレッジと未実行・未計測箇所への対応を確認した。[基準](../../../docs/src/content/docs/ja/rules/test-coding.md#変更箇所のカバレッジを確認する)

## 実装ライン：アーキテクチャレビュー

- [x] REV014 最新実装がマスタ設計の責務・境界・状態管理に適合する根拠がある。[基準](../../../docs/src/content/docs/ja/rules/coding.md#アーキテクチャレビュー)
- [x] REV015 設計との差分に根拠があり、確定判断をマスタ設計へ反映した。[基準](../../../docs/src/content/docs/ja/rules/coding.md#アーキテクチャレビュー)

## 完了ゲート

- [ ] REV016 現在版の全指摘・例外を処理し、根拠を確認した。[基準](../../../docs/src/content/docs/ja/rules/coding.md#指摘と例外の扱い)
- [ ] REV017 独立レビューの対象版・回数・停止／再開履歴を確認した。[運用](../../../docs/src/content/docs/ja/rules/review.md#役割とコンテキストの分離)
- [ ] REV018 P0／P1の解消、P2の人間判断、例外・先送りの処置を確認した。[運用](../../../docs/src/content/docs/ja/rules/review.md#p2-と完了条件)
- [x] REV019 実装ラインでテストを固定し、修正後のユニット／E2E回帰を確認した。[運用](../../../docs/src/content/docs/ja/rules/implementation-review.md)
- [ ] REV020 テストラインで実装を固定し、失敗報告・人間判断・必要な再確認を完了した。[運用](../../../docs/src/content/docs/ja/rules/test-review.md#テスト修正後の失敗と人間判断)

## 確認記録

比較元は `d1d7d859c4099c1b4af7f08e7639d75907c6eeaa`。設計レビューは各回で新しい `quality-reviewer` と別の `quality-remediator` を使い、対象文書と凍結対象（製品コード・テスト）の不変を照合した。文書のみの設計確認のため、ランタイム検証・カバレッジは非適用。実装／テストラインは未実施（各0/3）。

| 単位                | 範囲・回数                                  | 結果                                                 |
| ------------------- | ------------------------------------------- | ---------------------------------------------------- |
| C1-header-placement | 配置保証の限定設計（T048・T049・T056）、3/3 | C1-L01・C1-R2-01を解消。機能全体の設計ゲートとは別。 |
| 003-design          | 機能全体の設計（T035–T037・T057–T060）、3/3 | 003-D01–D04を解消。REV001–003の根拠。                |

| 指摘     | 優先度 | 内容                                               | 処置                                          |
| -------- | ------ | -------------------------------------------------- | --------------------------------------------- |
| C1-L01   | P1     | 後続プラグイン置換時の保証範囲と検証が不整合       | 解消。人間判断Aで後続置換を保証対象外とした。 |
| C1-R2-01 | P2     | 併用の先行・後続登録の検証が未記載                 | 解消。両構成を補助検証に追加。                |
| 003-D01  | P1     | bfcache復帰とClientRouter交換時の状態寿命が未分離  | 解消。                                        |
| 003-D02  | P1     | 比較基準なしの手動組み込み経路が未定義             | 解消。                                        |
| 003-D03  | P1     | ON／OFF往復の期待結果が曖昧                        | 解消。                                        |
| 003-D04  | P2     | 原本列挙と `docsDir`／`docsPattern` の関係が未定義 | 解消。人間判断「そうして」。                  |

人間の再開判断は2026-11-30。C1の方針A・現在版採用・再開、および003-designの現在ステージ維持・再開は、利用者の明示発言に基づく。

以降は各レビュー回の対象版・レビュアー・確認領域・根拠・指摘と処置・検証・人間判断だけを追記する。経過の逐語ログや既存基準の再掲は追加しない。

## 追加設計レビュー：マスタ文書簡素化後の現行版

- 003-designの既存3回は、`2c0ecb3` 時点の設計・仕様までを対象とする。`21a2289` でマスタ設計・仕様を簡素化したため、その後の変更を含む現行版への適用は未確認。
- 人間の明示承認により、既定上限3回を超える追加の独立設計レビューを1回実施する。承認発言：「いいよ。でもそのまま実装に進んで」（2026-11-30）。
- 呼び出し前記録：003-design・設計ライン・追加回4（人間承認済みの追加枠1）、比較元 `d1d7d859c4099c1b4af7f08e7639d75907c6eeaa`、対象コミット `21a22892f56b556fc86b068d05f521c91d9acae3`。対象版ハッシュ：仕様 `ce6bc23700012b8ba0fb49b724beb957a4f24168`、設計 `0bbfcd51b37d6a7bc921895ab9f6ea65e0833d63`、spec `14c47a4915474c1469acbf61eaaa88d316acab5a`、plan `42d9226562c6b5944af77882fde57926d198f79f`、tasks `0e785fc55ca48c4e479f36c39cb76aa4e7b21886`。
- 結果：新しい `quality-reviewer` による読み取り専用レビューでREV001–003は適合、P0／P1／P2は各0件。仕様・設計・計画の簡素化後も重要な設計判断と検証可能性は保持され、既存設計ゲートを現行版へ適用できるとの評価。ランタイム検証は設計レビューのため非適用。
- 対象版照合：レビュー後に親が対象コミットと作業ツリーを確認。マスタ仕様 `ce6bc23700012b8ba0fb49b724beb957a4f24168`、マスタ設計 `0bbfcd51b37d6a7bc921895ab9f6ea65e0833d63`、spec `14c47a4915474c1469acbf61eaaa88d316acab5a`、plan `42d9226562c6b5944af77882fde57926d198f79f`、tasks `0e785fc55ca48c4e479f36c39cb76aa4e7b21886` は呼び出し前記録と一致。比較元からの対象差分は設計・仕様、設定仕様、機能成果物。レビュー中の実装・テスト変更なし。
- 検証：`git diff --check` と `git diff --cached --check` 成功。レビュアーが未確認とした作業ツリー／対象版照合は親が補完した。設計レビュー回数4/4（4回目は人間承認済み追加枠）。

## MVP：実装ライン初回レビュー

- 呼び出し前記録：003-MVP・実装ライン・レビュー1/3。比較元／HEADは `21a22892f56b556fc86b068d05f521c91d9acae3`。実装対象は下記の実装ファイル、テストライン凍結対象は下記のテストファイル。READMEとレビュー・タスク記録は親が管理し、レビュー担当に編集させない。
- ベースライン：`npm run check` 成功、`npm test` 79/79 成功（66.31% lines）、全Playwright 31/31成功、docs build 15ページ成功。docs preview で390px幅の表示・キーボード切替・初期状態復元を確認し、ポート43212の自分のpreviewを停止、listenなしを確認。既存previewには触れていない。
- E2E初回起動では環境変数でsite.spec.tsの接続先を空きポート43211に変えたため3件が接続拒否となった。既存previewの43210を指定し直した同一suiteは31/31成功。これはテスト失敗ではなく起動先設定の誤りとして記録し、成功結果をベースラインとする。
- 実装・実行時設定の固定版SHA-256：
  - `packages/starlight-diff/package.json` `6672bca29fd5fd41200e27f34417ca27ce43c0c8fcd1a00eb22684b791008ca3`
  - `packages/starlight-diff/src/body-diff.ts` `8a419182c7a00cc716de54fcf5cc507ec45163c7bade172f3a5d593270cd4653`
  - `packages/starlight-diff/src/components/body-diff.css` `9f7ffdb37a31a883fd435c8c8282ce5799b2460cd0115ca10b35bb1ddb2801e0`
  - `packages/starlight-diff/src/index.ts` `2b36d467ed72bcfc182999b4acbcf09aa30eb89180c127ba7969e4ca3881e567`
  - `packages/starlight-diff/src/virtual.d.ts` `4971a2bbb9b8ca5221c6bf813c22aca11eab9ce98edf9e6a16e96cac86a03547`
  - `packages/starlight-diff/src/components/DiffToggle.astro` `1748b59721a8fd180038f0613537f9c227804a2a805e218547f7a5a46e19e176`
  - `packages/starlight-diff/src/components/Header.astro` `83ab5136622dcbd2cf25666f159cf7b9c8cbedbdc48b023e6469a4aa7b3a2058`
  - `packages/starlight-diff/src/components/ThemeSelect.astro` `1abdd256e9af616c5de31ca05f6080d93d85dad4ac8114665174f6ed932f32e0`
  - `packages/starlight-diff/src/toggle-body.ts` `34518f8b5a11496f1d549a8d1f6fa7145aa0404c95dc43125febdbe37ae2f92a`
  - `packages/starlight-diff/src/toggle-controller.ts` `02b4c2bec7bed2a64466cb0c0eb2644575714c482e4fc17c9ba8c9d62a2d6cf7`
  - `packages/starlight-diff/src/toggle-state.ts` `ba0a89dbea0fadc64285ab0068bbec892b1936c5234f721203f4b3cc78be0c75`
- テスト凍結版SHA-256：
  - `packages/starlight-diff/playwright.config.ts` `6a16937dce2e4c7da027668ce449cbc3145824ed897cfd5e0a9568dc228f7bd7`
  - `packages/starlight-diff/src/body-diff.test.ts` `d1f8794dcd46b1232ce01aa9ced13f88cc8ece2535c2a6a48dbe400a4ce9df45`
  - `packages/starlight-diff/src/index.test.ts` `48db3f9f57ee1c443c97c6fd4fca883ac14148fc54cba4595f7da2598c057b7e`
  - `packages/starlight-diff/src/toggle-state.test.ts` `f06b1e9c0ce31f9d276e187f7ad632c90cfcc05278db4fbc9f38ef34a52b445f`
  - `packages/starlight-diff/tests/diff-fixture.ts` `2844906a299fb064e6bc5d4250c525897ab2ed1652c778056b40b4ffb6c320c3`
  - `packages/starlight-diff/tests/toggle-config.spec.ts` `f41051032980eeba9ad2f48526e0e9b6629459dd82e22b5791e7af6361c0e32e`
  - `packages/starlight-diff/tests/toggle-diff.spec.ts` `9fd14f305ecf1c2a1fc06fa21c7fbf9c25a8578f7657c28cd387644d8fa39cdd`
  - `packages/starlight-diff/tests/toggle-header.spec.ts` `540dbb7c79a1173f4db6e0ebd5a1e657e2378116613ecf22379b0aa158f0cb04`
  - `packages/starlight-diff/tests/toggle-storage.spec.ts` `8f61669ad6881da3ea8be8c4f529d319661a24ec8b65dd3cdd8e83324cfededa`
- 結果・指摘・再確認はレビュー担当の返却後に追記する。REV004–008・REV014–015・REV019は根拠確認前のため未チェック。
- レビュー1/3は担当が内容を読んだものの版照合手段がないとして結論を保留したため、未確認・未通過として回数を消費。親が直後にHEAD、変更パス一覧、全実装・凍結テストSHA-256を再照合し、比較元・呼び出し前記録と全件一致、差分追加なしを確認した。
- 呼び出し前記録：同一単位・実装ライン・レビュー2/3。対象版・凍結版・比較元・検証証拠は上記のまま。親の直後照合結果をレビュアーへ渡し、親の版保証に基づいて現行ファイル内容の独立レビューを完了するよう依頼する。
- 結果：新しい `quality-reviewer` によるレビュー2/3。REV004–008はREV008でP1 1件、REV014–015はREV014で同一P1 1件、REV019は記録済み回帰結果を確認（担当は実行していない）。新規指摘IMP-001は順序付きリストの追加項目に明示 `value` がある場合、OFF後に元属性を復元しない可能性。P0 0・P1 1・P2 0。テスト品質は対象外。親によるレビュー後照合が必要。
- IMP-001の対応には既存T040（実装ラインのP0／P1修正、テスト固定回帰、再レビュー）を使う。修正担当は新規 `quality-remediator` とし、実装コードだけを変更する。解消確認までREV008・REV014・REV019は未完了。
- 対応結果：新しい `quality-remediator` が `packages/starlight-diff/src/toggle-body.ts` のみを変更し、スナップショット対象を `list-item` と `added-item` に拡張。修正後SHA-256 `9adea69bba1f9c6b3c2594ad202b400c6a9c9a86213827b18eb7dc20d044ffc6`。親が比較元・変更パスと全20対象を再照合し、この1ファイルのみ変更、残る19の実装・設定・テストファイルは固定SHA-256と一致、`git diff --check`成功を確認した。
- 修正後検証：`npm run check` 成功、`npm test` 79/79成功（Lines 66.31%）、`ASTRO_PREVIEW_BACKGROUND=0 STARLIGHT_DIFF_TEST_NO_WEB_SERVER=1 STARLIGHT_DIFF_TEST_PREVIEW_PORT=43210 npm run test:e2e -- --workers=1` 31/31成功。既存previewを停止・変更していない。追加依存専用のユニットテストはなく、`toggle-body.ts` のカバレッジは0%。テストは凍結されており、テスト品質ラインで確認する。修正適用のみで独立解消確認は未了。
- 呼び出し前記録：003-MVP・実装ライン・レビュー3/3。比較元／HEAD `21a22892f56b556fc86b068d05f521c91d9acae3`。現行実装・凍結版は上記再照合済み、対象は全実装範囲、凍結対象は前記の全テスト。初回・2回目レビュー、IMP-001、修正内容と検証を新しいレビュアーへ渡し、現行版全体と指摘解消を再確認する。
- 最終再レビュー結果：新しい `quality-reviewer` はIMP-001を残存と判定。`added-item` を含める修正後も、追加のみの順序付きリストでは `body-diff.ts` が元 `value` メタデータを生成しないため、OFF時に元属性を復元できない条件が残る。REV008・REV014は未完了、REV019は固定テスト成功の証拠あり。新規指摘なし、P0 0・P1 1（IMP-001）・P2 0。テスト品質は未評価。
- 実装ラインの3/3回を消費し、P1が残存。4回目のレビュー・修正・検証は行わず停止し、人間の再開判断と追加回数枠の承認を待つ。T040、REV008・REV014・REV019および全体ゲートは未完了。修正方向候補は追加のみの場合にも元属性メタデータを生成するか、生成されない場合にスナップショット時の属性有無・値を保持すること。これは判断用候補であり、未承認・未実施。
- 人間の再開判断：2026-11-30、利用者の「A」によりIMP-001に限る追加1回の修正・固定テスト回帰・独立再レビューを承認。これは同一003-MVP実装ラインへの追加枠であり、過去3回を保持し、レビュー回4/4とする。変更範囲は指摘解消に必要な実装コードだけ。テストは修正・レビュー対象外として固定し、追加E2Eは後続のテストラインで扱う。
- 再開時に親が確認した `toggle-body.ts` の内容ハッシュは、前回の修正担当報告 `9adea69bba1f9c6b3c2594ad202b400c6a9c9a86213827b18eb7dc20d044ffc6` と一致しなかった。現行内容を新しい対象版として `e8463605ca5af354a378199098c631fc81a7fd6e931faa3ee3b67339d9b23681` に記録し、他の実装・設定・凍結テストは前回固定ハッシュと一致することを再確認。ソース追加変更の発生時点・由来は特定できないため、今回の再レビューはこの親確認済み現行版を対象とする。
- 再開時の検証：現行版で `npm run check` 成功、`npm test` 79/79成功（Lines 66.21%）、既存ユーザーpreviewを使う指定環境の全Playwright 31/31成功。`STARLIGHT_DIFF_TEST_NO_WEB_SERVER` を指定せず専用port 43211で通常起動する診断では、Astroが43210の既存previewを検出して二重起動を拒否し、webServerは起動不能。既存previewは稼働継続。これは製品E2E失敗ではなく、既存サーバー保護のための専用フラグの動作理由を確認した結果。
- 追加枠の再レビュー依頼前記録：003-MVP・実装ライン・レビュー4/4（人間承認済み追加枠）。現行実装・設定・凍結テストの対象版、上記回帰結果、IMP-001の前回判定を渡し、特に `toggle-body.ts` が元属性メタデータのない追加項目について現DOMの `value` と属性有無をスナップショットして復元する分岐を再評価する。採否を誘導せず、現行コードと設計の一致をレビューする。
- 人間の再開判断：2026-11-30、利用者の回答「A」。IMP-001のみを対象に、追加1回の修正・固定テスト回帰・独立再レビューを明示承認。既存3/3の履歴は維持し、今回を承認済み追加枠の4/4として記録する。範囲外変更、テスト変更、追加の再レビュー枠は承認されていない。対応タスクT061を追加し、未解決指摘の自動修正を再開する。
- 再開時ベースライン：対象コードは前記修正後版のまま。`npm run check` 成功、`npm test` 79/79成功（Lines 66.31%）。ポート43213でPlaywright管理サーバーを起動する試行は、同じworkspaceの既存Astro preview（43210）ロックによりサーバー起動前に終了。ユーザーサーバーを停止・置換せず、`ASTRO_PREVIEW_BACKGROUND=0 STARLIGHT_DIFF_TEST_NO_WEB_SERVER=1 STARLIGHT_DIFF_TEST_PREVIEW_PORT=43210 npm run test:e2e -- --workers=1` で再実行し31/31成功。こちらを再開前の成功ベースラインとする。
- 再開中の変更範囲は `packages/starlight-diff/src/body-diff.ts` と `packages/starlight-diff/src/toggle-body.ts` に限定し、残る実装・設定・全テストを凍結する。呼び出し前に各版を再照合する。
- T061修正結果：新しい `quality-remediator` が `toggle-body.ts` のスナップショット時に元 `value` メタデータの有無を判別し、メタデータがない場合はスナップショット時の属性有無・値をOFF時の復元元にする変更を適用。修正後SHA-256 `e8463605ca5af354a378199098c631fc81a7fd6e931faa3ee3b67339d9b23681`。`body-diff.ts` は変更なし。親が比較元・差分を確認し、許可対象の同ファイルだけが変更、他の実装・設定・凍結テスト19ファイルは開始SHA-256と一致、`git diff --check`成功を再確認した。
- 修正後検証：`npm run check` 成功（初回はBiome整形指摘があり、修正担当が許可ファイル内で整形後に再実行して成功）。`npm test` 79/79成功（Lines 66.21%、`toggle-body.ts` 0%）。`ASTRO_PREVIEW_BACKGROUND=0 STARLIGHT_DIFF_TEST_NO_WEB_SERVER=1 STARLIGHT_DIFF_TEST_PREVIEW_PORT=43210 npm run test:e2e -- --workers=1` 31/31成功。テストは凍結され、明示valueケース専用テストは未実施・未計測。ユーザーpreviewは停止・置換していない。
- 呼び出し前記録：承認済み追加枠の003-MVP・実装ライン・レビュー4/4（過去3回を維持）。親がHEAD・比較元・差分と実装許可範囲／凍結対象SHA-256を呼び出し前に確認済み。IMP-001の全履歴、T061の変更差分、修正前後のベースラインと未計測範囲、現行のレビュー基準を新しいレビュアーへ渡し、現行実装全体および修正の解消を確認する。
- 最終再レビュー結果：新しい `quality-reviewer` によりREV004–008とREV014–015は適合、P0／P1／P2は各0件。IMP-001は解消と独立確認され、新規指摘なし。REV019は固定テストの修正後成功を確認（担当自身は実行していない）。親がレビュー後にHEAD・差分・全対象SHA-256を再照合し、許可差分1ファイルのみ、凍結対象不変を確認した。実装ライン履歴は当初3/3に人間承認済み追加枠4/4を加えたもの。レビュー結果・根拠は同サブエージェントの最終報告と本記録を参照。
- MVP実装ライン：未解決指摘なし。実装P2は0件のためT041の人間判断対象なし。テストラインREV009–013・REV020とT055は未実施であり、MVP全体ゲートT042は未完了。
- MVPカバレッジ記録（T038）：`npm test` のplugin TypeScript対象、全体Lines 66.21%（443/669）。主要変更ファイルは `body-diff.ts` 92.34%（193/209）、`index.ts` 95.77%（68/71）、`toggle-state.ts` 100%（13/13）。`toggle-body.ts` は0/58、`toggle-controller.ts` は0/63でVitest未実行。Astroコンポーネント/CSSはVitest対象外。切り替え・ライフサイクルの実ブラウザー動作はE2E 31/31成功で確認したが、両TypeScriptファイルの分岐・行カバレッジは計測できていない。`REV013`で未実行・未計測の受容可否と観測の十分性をテストラインで判断する。レポートは `packages/starlight-diff/coverage/index.html` および各HTML詳細にある。
- MVPテストライン呼び出し前記録：003-MVP・テストライン・レビュー1/3。比較元／HEAD `21a22892f56b556fc86b068d05f521c91d9acae3`。テスト側の凍結前版SHA-256は上記初回レビューbaselineの9ファイル全件（current hashは再確認済みで不変）。許可対象は同じ9テストファイル。実装固定版は上記実装hash一覧の全11ファイルで、`toggle-body.ts` のみ最終修正版 `e8463605ca5af354a378199098c631fc81a7fd6e931faa3ee3b67339d9b23681`、他は記録値と一致。
- テストライン検証前結果：`npm test` 79/79成功（Lines 66.21%）と全Playwright 31/31成功。E2Eは `ASTRO_PREVIEW_BACKGROUND=0 STARLIGHT_DIFF_TEST_NO_WEB_SERVER=1 STARLIGHT_DIFF_TEST_PREVIEW_PORT=43210 npm run test:e2e -- --workers=1` で実行し、ユーザーpreviewを停止・置換していない。`npm run check` も成功。coverageの詳細と未実行箇所は上記T038記録を参照。
- 実装・実行時設定は凍結し、テスト内容だけをレビューする。レビュアーのテスト品質指摘・観測/アサーション対応・カバレッジ判断を返却後に記録する。REV009–013・REV020とT055は未チェック。
- テストレビュー1/3結果：新しい `quality-reviewer` によりREV010・REV011は適合。REV009・REV012は不足、REV013は未計測経路への対応不足。親がレビュー後に比較元・対象差分・実装固定11ファイルとテスト9ファイルのSHA-256を再確認し、呼び出し前baselineと一致、レビュー中変更なしを確認した。
- 観測対応の要約：`body-diff.test.ts` はHTML差分・wrapper/属性メタデータを確認するがDOM復元はしない。`toggle-state.test.ts` は保存値・初期値・storage失敗・base別キーを確認。`index.test.ts` は公開設定、登録/非登録、ビルド・開発設定とエラーを確認。`toggle-config.spec.ts` は初期ARIAと本文表示、無効設定・ビルド失敗を確認。`toggle-diff.spec.ts` は本文差分のON/OFFと複数往復を行うがリスト属性復元・本文重複の一意性を確認しない。`toggle-header.spec.ts` は標準/カスタム/手動Header、キーボード、狭幅、404、英語localeを確認するが合成ページと広幅の相対配置が未観測。`toggle-storage.spec.ts` は保存・ページ遷移・reload・history・storage不可・ClientRouterを確認するが、`pageshow.persisted` は合成イベント。fixture/configは隔離サイトとGit、設定、baseURL、server実行経路を構成する。
- 新規指摘TST-001（REV013、P1、高）：順序付きリストの元 `value` 属性（明示値・属性なし）をON/OFF往復後に復元する直接テストがなく、直前のIMP-001修正の再発を検出できない。`toggle-body.ts` がVitest 0/58、`toggle-controller.ts` 0/63でE2Eにもリストケースなし。設計の元値復元要求に対しテスト証拠が不足。既存T050に加え、T062でテストだけを追加し、実装固定で回帰・再レビューする。テスト修正後に失敗した場合は所定の人間判断レポートを作り停止する。
- 新規P2指摘TST-002（REV012、高）：複数往復後の本文一意性をテスト名が約束するが、主に見出し数だけを検証し、追加段落・変更後本文の重複数は未確認。推奨は変更後テキスト群の出現回数を直接確認。
- 新規P2指摘TST-003（REV009、高）：原本なし合成ページでの非表示、および広幅標準Headerでのテーマ切り替え直左配置が未確認。推奨は両境界の明示的なbrowser assertion。
- 新規P2指摘TST-004（REV009/REV012、中）：historyケースは `pageshow.persisted` の合成イベントでハンドラー反応のみ確認し、実ブラウザーbfcache復帰を証明しない。推奨は実復帰を試験するか、保証範囲の変更を判断する。
- 人間判断待ち：TST-002〜004は今回の利用者A（IMP-001の追加実装レビュー枠）に含まれず、修正・先送り・不採用の判断は未取得。REV009・REV012・REV013、REV020、T055・T051・T062・T042は未完了。テストP1の修正後失敗はまだ発生していない。
- 人間の委任判断：2026-11-30、利用者から「The user is not available to respond and will review your work later. Work autonomously and make good decisions.」との指示。P2の採否・対応方針を選ぶ権限の委任として扱い、最小の仕様内テスト改善を選択：TST-002は本文の一意性assertionを追加、TST-003は広幅の相対配置を明示し既存404ケースを原本なし生成ページの境界根拠として明確化、TST-004は実際の履歴復帰で `pageshow.persisted` が成立する検証を試す。設計・製品コードは変更しない。実bfcache検証が環境上成立せず、テスト変更後に失敗した場合は運用どおり停止し原因判断を求める。T063で追跡する。
- 追加の利用者依頼：2026-11-30、「お願い」。直前の確認で提示した専用ordered-list `value` E2E追加とPlaywright設定整理を承認したものとして扱う。対象はT062/TST-001と、PlaywrightのwebServer既存起動処理に限定する。TST-002〜004の改善は今回の明示依頼に含めない。
- T062開始ベースライン（実装固定）：比較元／HEAD `21a22892f56b556fc86b068d05f521c91d9acae3`。実装SHA-256は `package.json` `94b9b6ab1f04ac451c153464a79e71acd67473c75e1cba289dcfd6753cd684fa`、`body-diff.ts` `8a419182c7a00cc716de54fcf5cc507ec45163c7bade172f3a5d593270cd4653`、`body-diff.css` `9f7ffdb37a31a883fd435c8c8282ce5799b2460cd0115ca10b35bb1ddb2801e0`、`index.ts` `2b36d467ed72bcfc182999b4acbcf09aa30eb89180c127ba7969e4ca3881e567`、`virtual.d.ts` `4971a2bbb9b8ca5221c6bf813c22aca11eab9ce98edf9e6a16e96cac86a03547`、`DiffToggle.astro` `1748b59721a8fd180038f0613537f9c227804a2a805e218547f7a5a46e19e176`、`Header.astro` `83ab5136622dcbd2cf25666f159cf7b9c8cbedbdc48b023e6469a4aa7b3a2058`、`ThemeSelect.astro` `1abdd256e9af616c5de31ca05f6080d93d85dad4ac8114665174f6ed932f32e0`、`toggle-body.ts` `e8463605ca5af354a378199098c631fc81a7fd6e931faa3ee3b67339d9b23681`、`toggle-controller.ts` `02b4c2bec7bed2a64466cb0c0eb2644575714c482e4fc17c9ba8c9d62a2d6cf7`、`toggle-state.ts` `ba0a89dbea0fadc64285ab0068bbec892b1936c5234f721203f4b3cc78be0c75`。
- T062変更許可は `packages/starlight-diff/tests/toggle-diff.spec.ts` と `packages/starlight-diff/playwright.config.ts` のみ。凍結する他テストは `body-diff.test.ts` `d1f8794dcd46b1232ce01aa9ced13f88cc8ece2535c2a6a48dbe400a4ce9df45`、`index.test.ts` `48db3f9f57ee1c443c97c6fd4fca883ac14148fc54cba4595f7da2598c057b7e`、`toggle-state.test.ts` `f06b1e9c0ce31f9d276e187f7ad632c90cfcc05278db4fbc9f38ef34a52b445f`、`diff-fixture.ts` `2844906a299fb064e6bc5d4250c525897ab2ed1652c778056b40b4ffb6c320c3`、`toggle-config.spec.ts` `f41051032980eeba9ad2f48526e0e9b6629459dd82e22b5791e7af6361c0e32e`、`toggle-header.spec.ts` `540dbb7c79a1173f4db6e0ebd5a1e657e2378116613ecf22379b0aa158f0cb04`、`toggle-storage.spec.ts` `8f61669ad6881da3ea8be8c4f529d319661a24ec8b65dd3cdd8e83324cfededa`。
- 修正前検証：`npm run check` 成功、`npm test` 79/79成功（Lines 66.21%）、E2E 31/31成功。E2E成功条件は `ASTRO_PREVIEW_BACKGROUND=0 STARLIGHT_DIFF_TEST_NO_WEB_SERVER=1 STARLIGHT_DIFF_TEST_PREVIEW_PORT=43210`、既存ユーザーpreviewを停止・置換せず利用。環境変数を外して専用43211で起動した診断ではAstroが同一workspaceの既存previewを理由に拒否したため、設定整理後はPlaywright標準 `reuseExistingServer: !process.env.CI` を採用し、専用回避環境変数なしで43210の既存サーバー再利用を検証する。
- T062対応は新しい `quality-remediator` にテスト専用の2ファイルだけを許可する。修正後は実装・残りのテストをハッシュ固定し、テスト修正後の失敗は規約どおり停止して人間判断レポートへ送る。テストラインのレビュー履歴は既存1/3を保持し、修正後の再レビューを2/3として記録する。
- T062テスト修正後失敗：追加E2Eでfixture buildが `markdown.remarkPlugins` に `@astrojs/markdown-remark` が必要というAstro 7.4.13設定検証エラーで終了（exit 1）。失敗レポートは[こちら](failures/TST-001-ordered-list-e2e.md)。実装と凍結7テストのSHA-256は不変。テスト修正後失敗のためT062・REV013・REV020は停止、追加検証・変更をしない。推奨B（現行Astroで動くfixtureへテストだけ修正）への人間判断待ち。Playwright configの標準既存サーバー再利用設定は失敗箇所より先に有効になり既存previewを利用したが、全suiteでの再検証は未実施。
- 人間の再開判断：2026-11-30、利用者の「B」によりTST-001のテスト側修正を承認。実装固定、許可対象はtoggle-diff.spec.tsとplaywright.config.tsのみ。テストラインの既存回数1/3を保持し、修正・レビュー再確認を回2/3として行う。追加枠はない。既知失敗は本レポート記載のAstro markdown.remarkPlugins config validation失敗一件に限定。
- 再開前の版照合：比較元／HEAD `21a22892f56b556fc86b068d05f521c91d9acae3`。現行テスト版は `toggle-diff.spec.ts` `423dc1e25b9ff05feee96b1ba3a368e53f3b0d428e1ea2514f53c9cb775276f9`、`playwright.config.ts` `33f4c837cf51426549525ecbd25987488598c9116b94ab75f129ddc51eb82415`。実装11ファイルと他7テストファイルは失敗レポート記載の固定ハッシュと一致。
- 再開後の修正：quality-remediatorが許可対象のtoggle-diff.spec.tsのみを変更。legacy markdown configを除去し、preview responseをroute interceptionして、追加liの特定・一件一致を検証後にvalue=12を付与。ON/OFF/ONのvalue・可視性・class観測は維持。config・製品実装・他7テストの凍結hashは不変。変更後E2E版hash `a85d12408e20b5fbefd7d7d1a0dfb5dc0d2099eee186fe61cd08888916383796`。
- 修正後の対象E2Eは1/1成功。`get_errors` は変更対象2ファイルでエラーなし。しかし `npm run check` は3件で失敗：対象toggle-diff.spec.tsのformat違反1件と、凍結対象外 `src/assets/icons/file-diff.svg` のSVG lint/format各1件。`git diff --check` は成功。規約に従い失敗後停止し、修正後 `npm test` および全E2Eは未実施。報告と追加A/B/Cは[失敗レポート](failures/TST-001-ordered-list-e2e.md)に追記。REV013・REV020とT062は未完了、独立再レビュー未実施。最新の停止後、追加修正・検証は禁止。
- 人間の再開判断：2026-11-30、利用者の「Bに加えて」により、許可対象toggle-diff.spec.tsのformat修正のみをテストライン回2/3として再開承認。実装・実行時設定・他テストは固定。SVGの問題は、ユーザーが別途依頼した差分UI実装として分離し、テストライン内で触れない。回数履歴は保持する。
- 再開後結果：修正前確認として `npm test` 79/79（Lines 66.21%）、全E2E 32/32。quality-remediatorは許可ファイルのBiome指定formatのみ修正。変更後 `npm test` 79/79、全E2E 32/32成功。`npm run check` はSVGのtitle/a11y・format 2件のみ残り、対象テストformat違反は解消。新しい `quality-reviewer` によるレビュー2/3はREV009–011適合、REV012でTST-001解消、REV013の当該不足解消、P0/P1ゼロ。既存TST-002 P2は残る（T063の選択済みテスト変更対象）。親が前後で対象版と凍結hashを照合し、許可された `toggle-diff.spec.ts` のみ変更、実装・config・他テストの不変を確認。レビュー実施後に画面表示UIをユーザーが別途変更依頼したため、独立確認は当時の実装版・UIに対するものとして限定する。SVG診断は次の承認済み実装ラインで修正する。
- ユーザー追加依頼（2026-11-30）：差分ボタンの左に差分SVGを置き、ON/OFF文字列表示をトグルスイッチに変更することを明示依頼。テストラインのformat再開承認と併せた別の製品UI作業として扱い、UI変更はT064/T065の実装ラインに分離。テストラインの許可範囲を拡張しない。
- T064呼び出し前記録：003-MVP・設計ライン（新規UI変更単位）レビュー1/3。FR-010とボタンUI契約の追加差分をマスタ仕様・設計へ記録済み。対象は `line-diff-display.md` FR-010・受け入れ条件、`design/line-diff-display.md` UI契約、feature spec/plan変更履歴。実装・テストは変更しない。独立レビュアーに責務・アクセシビリティ・状態同期・互換性を確認依頼する。
- T064設計レビュー結果：新しい `quality-reviewer` によるREV001–003は全て適合、P0/P1/P2は0件。仕様はアイコン・スイッチ・視覚ON/OFF文言なし・アクセシブル名と状態・キーボード・フォーカスを規定。設計はSVG装飾扱い、左配置と状態同期を規定。親がレビュー後にHEAD `21a22892f56b556fc86b068d05f521c91d9acae3`、`git diff --check`、文書hashを照合し、対象文書はレビュー前版と一致。凍結実装・テストもhash不変。文書hash: master spec `29d6ff09b56c2dee3960232f3d83d55e4d1168575c9ff25b4b6a4d2f9e99f49a`、master design `bab1076da0fff107fb584e20c44da5f16e116a2e264f22d546252e6477ec9ec9`、feature spec `c3c7c6c79b64b3d4e7625f893e9595b325e3f4cf774d606cb3bcf69b59a1054b`、plan `e6b6e3c77daa584be844dd26eeec8234bf0a756d8d5ece2435172d1c5c0e602a`、tasks `6eb9f976ff2c88edc951c8f3cbe573fb55f28a443a776bb2c7537df63daa01b8`。
- T065実装ラインの開始ベースライン：既存テストは `npm test` 79/79 (Lines 66.21%)、E2E 32/32成功。`npm run check` は今回の依頼対象 `file-diff.svg` の title/a11y・format 2件のみ失敗。実装変更でSVGのタイトルと整形を修正する。開始固定hash: DiffToggle.astro `1748b59721a8fd180038f0613537f9c227804a2a805e218547f7a5a46e19e176`、ThemeSelect.astro `1abdd256e9af616c5de31ca05f6080d93d85dad4ac8114665174f6ed932f32e0`、Header.astro `83ab5136622dcbd2cf25666f159cf7b9c8cbedbdc48b023e6469a4aa7b3a2058`、toggle-controller.ts `02b4c2bec7bed2a64466cb0c0eb2644575714c482e4fc17c9ba8c9d62a2d6cf7`、file-diff.svg `3380f5603018abe5be2334756ab113c086ad4aa3fba820df2827031bf4e00bc7`。固定テスト主対象hash: toggle-diff.spec.ts `f8cbf74510eb1b8a75c38e176cf9c61ca5239fa17e00b614b0c5598f221ff0a5`、playwright.config.ts `33f4c837cf51426549525ecbd25987488598c9116b94ab75f129ddc51eb82415`。
- T065実装修正後の停止：quality-remediatorが指定範囲のUIとSVGを更新し、初回checkの診断に従って二ファイルの書式調整も行ったが、親による再実行 `npm run check` はまだ2件のformat診断で失敗（DiffToggle.astroの非表示span書式、file-diff.svgの閉じタグ末尾空行）。他の指摘は解消。`git diff --check`成功、固定テスト/configと周辺実装のSHA-256不変。実装ライン規約に従い、追加変更・テストはここで停止。変更後 `npm test`／全E2E未実施、独立実装レビュー未実施。ユーザー判断待ち：書式だけをさらに直す追加承認と、その後の回帰・再レビューを行うか。
- T066/T067のブラウザー再現と修正：新規 `toggle-storage.spec.ts` の遷移前観測は、修正前のChromiumで保存ON時にincoming documentが `{root: undefined, button: false, body: undefined}` となることを検出した。`toggle-controller.ts` は `astro:before-swap` で保存状態をincoming documentのroot・ボタン・本文へ反映し、`toggle-body.ts` は新document所有のコメントを作る。修正後は対象E2E 1/1成功。`npm test` 79/79成功、全Playwright E2E 33/33成功（後続の型修正後にも対象E2E 1/1再成功）。`npm run check:types` と対象3ファイルのBiome check成功。全体 `npm run check` は失敗し、既存の `DiffToggle.astro`・`file-diff.svg`・`body-diff.css` のformat診断3件が残る。テスト対象hashは `b67d97ececa7a554528873b7a563bafeb0d52d1fcacc81f8d205349bea5c1db0`、固定実装 `toggle-controller.ts` hashは `25c605880d70c12d83b35750b781c819d5c63286d908be65fe71c15b8bae15e9`、`toggle-body.ts` hashは `d8362b0de7b7bde6f03af90513a8480714a5635fee904b7d3df181a2dd6ca974`。既知TST-002 P2とT063の判断は維持する。
- T066テストライン・レビュー3/3：新しい `quality-reviewer` が追加ケースに対しREV009–013・REV020適合、P0/P1/P2なしと報告。遷移前に取得したincoming documentのroot・`aria-pressed`・本文状態がテスト名の約束と一致し、保存ON／OFFの両方向をChromiumで観測する。テストライン全体には既知TST-002 P2と未完了T063が残るため、全体REV009–013・REV020は未完了のまま。
- T067実装ライン・レビュー1/3：新しい `quality-reviewer` が今回の `toggle-controller.ts`／`toggle-body.ts` 差分を確認し、REV005–008・REV014–015に適合、P0/P1/P2なしと報告。REV004は部分確認。対象実装はBiome・型検査成功だが、全体 `npm run check` のformat診断3件でゲート未通過。REV019は79/79ユニット・33/33 E2Eおよび修正後対象E2E 1/1で確認。差分・設計・状態境界のレビュー根拠は本項とレビュアー報告。
- 利用者による表示確認（2026-11-30）：後続の明示的なUI指示に基づく `DiffToggle.astro` の枠なし・アイコン／「差分表示」／スイッチ配置について、利用者がブラウザーで表示を確認し「OK」と報告。これは視覚確認の証拠として記録し、T065停止時に未実施だった自動check・ユニット／E2E回帰や、停止中のレビュー完了を意味しない。
- UI変更の限定独立確認：新しい `quality-reviewer` は現行 `DiffToggle.astro` と関連仕様・設計のみを読み取り、対象範囲内でP0／P1／P2なしと報告。旧作業ツリー版との比較、ブラウザー・ビルド・回帰は未確認。親の `git diff --check` は成功。T065の未完了・停止状態は維持する。
- 通常遷移の初期表示：テーマ表示と同様にheadの状態をスイッチ表示へ使う設計を独立レビューし、初回P1（HTMLの分割受信時の初回描画）を設計修正後の2/3で解消確認。実装レビューは1/3を対象版変更で中断し、2/3でP0/P1/P2なし、全体checkは未通過。テストレビュー1/3のP1（ON/OFF両方とCSS適用の観測不足）へのテスト修正後、対象E2Eが失敗し停止。[失敗レポート](failures/TST-initial-switch.md)のA/B/C判断待ち。修正前はユニット79/79、全E2E 34/34成功。失敗後のテスト版と固定 `DiffToggle.astro` は失敗レポートのハッシュと一致。全体checkはSVGと本文CSSの書式診断2件が残る。テスト修正後の回帰・独立再レビューと最終ゲートは未実施。
- 同テストライン再開：利用者のB判断に従い失敗した算出displayの期待値を修正。修正後ユニット79/79・全E2E 35/35成功、固定実装hash不変。独立再レビュー2/3ではTST-local-001（P1）が残存：つまみが透明でも寸法・位置と可視性の検証が通るため描画の観測が不足。同一指摘の修正後残存につき停止し、[失敗レポート](failures/TST-initial-switch.md)へ結果と人間判断待ちを記録。残るレビュー枠1回。旧MVP P2と全体checkの未完了は維持する。
- 利用者の「OK」により同テストラインを再開。つまみの背景・影を確認するアサーションを追加し、修正前後のユニット79/79・全E2E 35/35成功。固定実装と対象テストhashを照合し、独立再レビュー3/3でTST-local-001解消、P0/P1/P2なし。対象Astro/CSSはVitest計測外でE2Eを代替根拠とし、最初のペイント自体は未計測。詳細は[失敗レポート](failures/TST-initial-switch.md)。003全体の旧MVP指摘と最終ゲートは未完了。
- `file-diff.svg` の末尾改行と `body-diff.css` の字下げをBiomeで整形し、`npm run check` は成功。いずれも書式のみの差分。最終統合の実装レビュー・回帰は未実施。旧MVPテストラインはT066までに3/3を消費しており、T063のTST-002〜004対応後の独立再レビューに追加枠が必要。利用者の判断待ち。
- 人間判断（2026-11-30）：利用者がTST-002（本文重複の追加assertion）、TST-003（広幅配置と合成ページの追加assertion）、TST-004（実bfcacheの追加試験）の3件すべてを「不要」と判断。追加テストとそのための追加レビュー枠は不採用とし、既存の指摘・履歴は保持。TST-004について利用者は「ブラウザ履歴復帰は人間が確認済み」と報告した。ブラウザー・手順・bfcache成立条件の詳細は報告されておらず、実 `pageshow.persisted` の自動計測根拠にはしない。TST-002・003も不足した自動assertionが追加されたとは扱わない。最終統合の独立レビューと全体ゲートは別途未完了。
- 最終統合・実装レビュー1/3：比較元HEAD `21a22892f56b556fc86b068d05f521c91d9acae3`、新しいレビュアーによりIMP-FINAL-001（REV008/REV014、P1、高）を検出。`DiffToggle.astro` は削除ページ風URLのみでボタンを表示し、存在しないURLの404にも表示し得る。FR-009に反するためT068で404の共通除外を実装だけで修正し、テスト固定で回帰・再レビューする。P0/P2なし。修正前 `npm run check` 成功、`npm test` 79/79、全E2E 35/35成功。レビュー後、修正前の対象 `DiffToggle.astro` hash `1dace2710f9bf8223e3b560dfa7c2e7b62917eefe1f9ab471eb6d899210cb874` と主要凍結テスト `toggle-config.spec.ts` hash `ac6eef6798d87b2428546f2ebdd9b49881d632d57488e3daf8e25d27eb51a7e3` を照合する。
- IMP-FINAL-001修正後停止：修正担当が `DiffToggle.astro` の404判定を共通描画条件へ移した後、`npm run check` は変更行のBiome改行要求で失敗。修正後対象hash `aa25a555a2707a902aacb39513093c6e32fd14b3df7db3127b7f93a686d97c60`。テスト・fixture・設定など凍結32ファイルは前後一致（一覧のハッシュ `b9108d7f1ed993fcbe0c78033d8530bea5f357746e97fffd7ac800fa4ae1b362`）。修正後のユニット／E2Eと独立再レビューは未実施。修正・検証失敗による停止のため、書式修正と回帰・再レビューの再開判断を待つ。
- 最終ゲート完了（2026-11-30）：`DiffToggle.astro` のBiome整形後SHA-256は `ba638d5ef81ed76dfd413f9a3595949fbb60f76e0e4021fb5d635d8a2a719e5f`。固定テスト4ファイルのSHA-256は `toggle-config.spec.ts` `ac6eef6798d87b2428546f2ebdd9b49881d632d57488e3daf8e25d27eb51a7e3`、`toggle-header.spec.ts` `540dbb7c79a1173f4db6e0ebd5a1e657e2378116613ecf22379b0aa158f0cb04`、`toggle-diff.spec.ts` `f8cbf74510eb1b8a75c38e176cf9c61ca5239fa17e00b614b0c5598f221ff0a5`、`toggle-storage.spec.ts` `b67d97ececa7a554528873b7a563bafeb0d52d1fcacc81f8d205349bea5c1db0` で、固定対象に変更がないことを照合した。修正後 `npm run check` 成功、`npm test` 79/79成功、`ASTRO_PREVIEW_BACKGROUND=0 npm run test:e2e -- --workers=1` 35/35成功、`git diff --check` 成功。
- 最終実装ライン独立レビュー2/3：IMP-FINAL-001解消、P0/P1/P2なし。404ルートを通常ページ・削除ページ共通で除外し、FR-009に適合。対象版・凍結hashは親が照合済み。最終テストライン独立レビュー1/3：新規指摘なし、P0/P1/P2なし。REV009–013・REV020を確認し、既存TST-002〜004は利用者の不採用判断を尊重して再提示せず。回帰結果は親が照合済み。これにより最終ゲートの未完了項目を解消し、003は実装完了として扱える状態。
