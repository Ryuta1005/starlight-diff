# 差分表示切り替えの検証ガイド

実装後の検証手順を示す。計画作成時点の実施結果ではない。期待結果は[マスタ仕様の受け入れ条件](../../docs/src/content/docs/ja/developer/specs/003_display-mode-switch.md#差分表示の切り替え-1)、設計は[マスタ設計](../../docs/src/content/docs/ja/developer/design/features/displayMode/processing.md)を参照する。

設定名・型・既定値は[設定マスタ仕様](../../docs/src/content/docs/ja/developer/specs/004_plugin-configuration.md#設定項目)を参照する。基本17件のうち初期状態の3件は[設定仕様の受け入れ条件](../../docs/src/content/docs/ja/developer/specs/004_plugin-configuration.md#本文内差分の初期表示-1)、残る14件は機能仕様にある。これに[カスタムヘッダーと併用の補助条件3件](../../docs/src/content/docs/ja/developer/specs/003_display-mode-switch.md#カスタムヘッダーと併用の補助条件)を加える。

## 前提と準備

Node.js 24、npm、Gitを用意し、リポジトリルートで実行する。比較ブランチは実行環境のローカルブランチを使う。既存のコミット・ステージ・原本を変更せず、追加・削除・置き換えの準備には独立した検証コピーを使う。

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

E2Eは既存のdocs複製fixtureを拡張する。具体的な新しいテストファイルと実装作業は次のタスク作成工程で確定する。現時点のテストが新機能を検証するものとは扱わない。

基本の検証対象は次の17件。ビルド済みサイトと開発サーバーで共通ケースを実行し、比較失敗はビルドで確認する。

| 分類                 | 件数 | 確認対象                                                                                 |
| -------------------- | ---- | ---------------------------------------------------------------------------------------- |
| ヘッダーの配置と操作 | 4    | 広い／狭い画面、変更なしページ、比較基準なし、Enter／Spaceと読み上げ状態                 |
| ONとOFFの本文        | 2    | 追加・削除・置き換えの3往復、追加ページの通常表示                                        |
| 初期状態と読者の選択 | 9    | true・false・省略、保持・復元5件（別タブ・次回閲覧・保存削除を含む）、保存・読み出し不可 |
| 既存機能との境界     | 1    | サイドバーと削除ページの本文・目次                                                       |
| 異常系               | 1    | 初期OFFでも基準ブランチ不在でビルド失敗                                                  |

配置の補助3件は両モードで実行する。T004の検証コピーで拡張ポイントを使うカスタムヘッダー、他プラグインとの併用、独自テーマ操作と手動組み込みのヘッダーを切り替える。期待結果は[補助条件の正本](../../docs/src/content/docs/ja/developer/specs/003_display-mode-switch.md#カスタムヘッダーと併用の補助条件)を参照し、T010で検証する。

併用の補助1件では、[検証設計（当時の設計）](https://github.com/Ryuta1005/starlight-diff/blob/796635c5a5eaa65dc75d38fc8835164c68ea39eb/docs/src/content/docs/ja/developer/design/display-mode-switch.md#切り替えの検証設計)に従って検証用プラグインを差分プラグインより先行・後続の両方で登録する。先行時は差分プラグインの登録時点の上書きが保持される構成、後続時は差分ボタンを含む組み込みを保持してUIを追加する構成を使う。両構成とも広い画面と狭い画面で、既存UI（追加したUIとテーマ操作を含む）の維持と、ヘッダーに自動配置された差分ボタンで切り替えられることを確認する。追加UIがあるため厳密な直左・順序は合否条件にしない。

併用の対応範囲と後続置換の保証除外は[NFR-002](../../docs/src/content/docs/ja/developer/specs/003_display-mode-switch.md#互換性)、狭い画面での操作は[NFR-004](../../docs/src/content/docs/ja/developer/specs/003_display-mode-switch.md#アクセシビリティ)に従う。基本17件＋補助3件を維持し、保証外の置換によるボタン欠落を許容する成功ケースは追加しない。破棄するプラグイン向けの手動対応や特定の登録順序を新しい導入要件にはしない。

本文の3往復（T009）は、両モードで各OFFの旧内容の非表示・読み上げ除外と、各ONの削除・置き換え前の差分復元を判定する。各ON・OFFで重複0件と既存要素の動作を確認し、OFFの構造・番号・余白などは[検証設計（当時の設計）](https://github.com/Ryuta1005/starlight-diff/blob/796635c5a5eaa65dc75d38fc8835164c68ea39eb/docs/src/content/docs/ja/developer/design/display-mode-switch.md#切り替えの検証設計)に従い比較無効の通常本文と照合する。

条件件数に加算しないその他の補助検証も、[検証設計（当時の設計）](https://github.com/Ryuta1005/starlight-diff/blob/796635c5a5eaa65dc75d38fc8835164c68ea39eb/docs/src/content/docs/ja/developer/design/display-mode-switch.md#切り替えの検証設計)に従う。

- **比較基準なしの手動 import（T010）**：検証コピーにプラグイン設定とカスタムヘッダーの公開 import・手動組み込みを残し、`baseBranch` だけを省略する。ビルド成功と開発時のページ表示、ボタンの DOM とクライアントでの切り替え動作がないことを確認する。標準構成の比較基準なし、および比較有効時の手動組み込みとは分けて確認する。
- **実 bfcache 復帰（T011）**：ClientRouter を使わず、bfcache を無効にする起動設定を外す。本文を OFF にして同一オリジンの別ページへ通常遷移し、そこで保存値を ON に変えて履歴で戻る。`pageshow.persisted === true`、同一 DOM での旧内容の復元とボタンの ON、次の操作で一度だけ反転することを確認する。再読み込み・擬似イベントでは代替しない。
- **ClientRouter の交換（T011）**：別の検証構成で OFF の本文から実際に DOM を交換する。旧本文の記録・監視の解放、新 DOM への保存値の適用と登録、繰り返し移動後も一度だけ反転することを確認する。
- コードコピー、入れ子リスト、保存値不正・書き込みだけ失敗も確認する。

マスタ仕様の受け入れ条件（基本17件・配置の補助3件）と既存テストが成立することを合格条件とする。

## docsでのブラウザー確認

[docs設定](../../docs/astro.config.mjs)のプラグインに `defaultVisible` をtrue・false・省略の順で指定する。各初期値は保存値のない独立したブラウザーコンテキストで確認する。保持ケースは同じコンテキストのページ移動と別タブを使い、次回閲覧はlocalStorageを含む `storageState` を引き継いだ新しいコンテキストで確認する。手動では同じプロファイルのブラウザーを閉じて開き直す。保存キーを削除して再読み込みし、初期値へ戻ることも確認する。設定変更は検証コピーで行う。

開発サーバー：

```sh
npm run doc -- --host 127.0.0.1
```

表示されたURLの日本語ページを開く。差分ページでOFF→ONを3往復し、[自動検証](#自動検証)に示す状態別の本文の期待結果と、ボタンの用途・ON／OFF・フォーカスを確認する。別ページ・再読み込みで保持を確認する。320px相当の狭い画面で検索・メニューを使う。追加UIのない標準構成ではボタン用の追加設定をせずに操作でき、テーマ選択が表示される画面で直左にあることを確認する。カスタムヘッダー・他プラグイン併用時は、正本の配置保証に従って判定し、厳密な隣接・並び順を要求しない。

ビルド済みサイト：

```sh
npm run build --workspace docs
ASTRO_PREVIEW_BACKGROUND=0 npm exec --workspace docs -- astro preview --host 127.0.0.1 --port 4321
```

`http://127.0.0.1:4321/ja/developer/` を開き、同じケースを確認する。保存不可ケースはPlaywrightの `addInitScript` でlocalStorageの読み書きを失敗させ、各ページで切り替え可能かつ移動・再読み込み後は初期値へ戻ることを確認する。テーマ設定のキーと差分表示のキーが独立していることも確認する。

## 後片付けと記録

プレビューをCtrl+Cで終了する。自分で起動した開発サーバーは、そのサイトでデーモンの停止を確認する。

```sh
npm exec --workspace docs -- astro dev stop
npm exec --workspace docs -- astro dev status
```

ユーザー既存のサーバーは停止しない。設定と検証コピーは自分の変更だけを戻す。手動テストの判定・実行結果・補足は、人間が実施して記録するまで空欄のままとする。ログにローカルユーザー名・ホームパス・エディター内部パスを含めて公開しない。
