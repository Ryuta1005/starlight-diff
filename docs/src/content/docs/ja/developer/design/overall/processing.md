---
title: 処理設計
description: プラグインの初期化、比較、ページ生成、ブラウザーでの操作と Feature 間のデータの流れ。
sidebar:
  order: 2
---

Astro 統合が比較結果と位置情報付きの本文を別々に取得し、ページ生成時に結び付ける。[アプリケーションアーキテクチャ](../architecture/)は、この流れを支えるモジュールと公開境界を定義する。

## プラグイン設定と登録

プラグインは[公開設定](../../../specs/004_plugin-configuration/#設定項目)を受け取り、原本の選択条件を整え、`defaultVisible` が boolean か確認する。`baseBranch` に空白しかない場合は比較時にエラーとなる。

```d2 pad=20 title="設定から登録先を決める流れ"
direction: down

options: "公開設定を検証"
valid: "設定は有効か" { shape: diamond }
failed: "設定エラー"
enabled: "比較基準を指定したか" { shape: diamond }
disabled: "比較を無効にする\n手動ボタン用に無効状態を渡す"
core: "比較用の連携を登録"
middleware: "ルート middleware を\n登録できるか" { shape: diamond }
withSidebar: "サイドバー処理と\n削除ページのルートも接続"

options -> valid
valid -> failed: "いいえ"
valid -> enabled: "はい"
enabled -> disabled: "いいえ"
enabled -> core: "はい"
core -> middleware
middleware -> withSidebar: "はい"
middleware -> bodyOnly: "いいえ"
bodyOnly: "サイドバー・削除ページの\n接続なしで進む"
```

無効時も、手動配置したボタンの静的 import を仮想モジュールで解決する。手動配置が残る構成はビルドと動作の検証対象とする。有効時の登録対象は、標準 Markdown 処理の位置記録、本文・ヘッダー・テーマ選択のラッパー、CSS、初期表示と操作用のスクリプト。比較には Astro が確定した最終設定を使う。

## ビルド時と開発時の流れ

| 段階                     | 開発サーバー                                                                                                                           | 静的ビルド                                                                                                                                                       |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 比較を開始する           | 比較結果を必要とする要求で、最初の Reader 参照時に [`comparison`](../../features/comparison/processing/) を呼ぶ。                      | ページ生成に先立ち、`astro:build:start` で [`comparison`](../../features/comparison/processing/) を一度呼ぶ。                                                    |
| 結果を共有する           | 比較で生成した文書を Reader に直接渡す。同じ `Astro.locals` の本文やサイドバーからは進行中の処理も共有し、次の要求では新たに比較する。 | 比較結果を[ビルド用の仮想モジュール](../architecture/#ビルド用の比較データ)に渡す。モジュールの評価時に文書を一度復元し、Reader を組み立てて各ページで共有する。 |
| 基準だけが更新されたとき | 次のページ要求で新しい基準を使う。                                                                                                     | 次のビルドで新しい基準を使う。                                                                                                                                   |

比較が有効であれば、初期表示が OFF でもこの経路を通る。Astro が再利用する HTML には位置情報を付け、比較結果は本文を描画する段階で適用する。基準ブランチの監視や Astro のキャッシュの強制クリアは不要となる。

## 差分表示の流れ

図の矢印はデータの受け渡しを表す。本文とサイドバーの処理は、両方が必要とする比較結果を取得してから、それぞれの描画経路で進む。

```d2 pad=20 title="比較結果からページと表示状態へ"
direction: down

source: "基準ブランチと作業ツリー"
comparison: "comparison"
reader: "Astro 統合\n比較結果と削除リンクを供給"
markup: "Astro の本文変換"
body: "bodyDiff"
deleted: "deletedPages"
sidebar: "sidebar"
page: "描画済みのページ"
mode: "displayMode\n表示状態を同期"

source -> comparison
comparison -> reader: "詳細な文書・変更状態"
reader -> body: "原本パスに対応する文書"
markup -> body: "位置情報付き HTML"
reader -> deleted: "変更済み文書・ルート解決"
deleted -> sidebar: "削除リンク（Astro 統合経由）"
reader -> sidebar: "現行ルート・追加／修正の種別"
body -> page: "本文"
deleted -> page: "専用ページ"
sidebar -> page: "サイドバー"
page -> mode: "ボタン・表示要素"
```

### 比較結果を各 Feature に渡す

比較が返した詳細な文書と変更状態は、統合層が比較結果ごとに原本パスで一度ずつ索引化する。変更済み文書数を `C` とすると、索引構築は `O(C)`、パス検索は平均 `O(1)` とする。サイドバー用の索引は `DocumentChangeStatus` のみを保持し、追加・修正の種別を返す。[文書と変更状態の意味](../document-domain/)はドメインモデルで定義する。

Reader の組み立て時に得る削除リンクの一覧は、静的ビルドで削除ページの生成対象を列挙するためにも使う。旧本文の描画は、開発時・ビルド時ともに専用ルートで対象が選ばれた段階で行う。[削除ページの処理](../../features/deletedpages/processing/)を参照する。

通常ページの[本文差分](../../features/bodydiff/processing/)は本文の描画時、[サイドバー](../../features/sidebar/processing/)は Starlight の標準ルート処理の後に動く。同じ Reader を使い、互いの完了は待たない。

## 初期表示とブラウザーでの操作

有効時は、最初の描画前に、Astro 統合が登録したスクリプトが保存値または初期設定から表示状態を設定する。ページ側のスクリプトが [`displayMode`](../../features/displaymode/processing/#初期化とページのライフサイクル) を初期化し、読者の操作やページ遷移に合わせて表示状態を同期する。本文、サイドバー、削除ページは DOM 上の共通の表示状態を参照する。
