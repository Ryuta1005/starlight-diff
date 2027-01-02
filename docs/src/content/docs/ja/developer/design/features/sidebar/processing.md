---
title: 処理設計
description: 現行ルートへの変更マーカー、削除リンクのグループ、モードに応じた絞り込み。
sidebar:
  order: 13
---

[サイドバーの仕様](../../../../specs/002_sidebar/)に対応する。標準のサイドバーに、比較結果を示す変更マーカーと削除グループを加える。

## 現在のページ

```d2 pad=20 title="標準サイドバーから変更を示す一覧へ"
direction: down

standard: "Starlight の標準ルート処理後"
hasSidebar: "サイドバーがあるか" { shape: diamond }
map: "現行ルート一覧で\n同一オリジンのリンクを原本に対応付ける"
status: "追加・修正の項目に\n変更の印と読み上げ補足を付ける"
removed: "表示中のロケールに\n削除リンクがあるか" { shape: diamond }
append: "削除リンクを持つ標準グループを\n末尾に一つ追加"
finish: "サイドバー処理を終了"

standard -> hasSidebar
hasSidebar -> map: "はい"
hasSidebar -> finish: "いいえ"
map -> status: "原本ごとに変更種別を取得"
status -> removed
removed -> append: "はい"
removed -> finish: "いいえ"
append -> finish
```

照合では現行ルートの `entry.filePath` を使い、ディレクトリ出力とファイル出力による URL 末尾の違いを吸収する。翻訳フォールバックでも、実際に描画される方の原本に対応付ける。

原本パスを `comparison` の API で正規化し、統合層の Reader の `changeFor(path)` に渡す。値がなければ標準表示を保つ。比較判定と[パス索引](../../../overall/processing/#比較結果を各-feature-に渡す)は比較 Feature と統合層に任せる。ラベル、リンク先、既存のバッジや前後ページの移動先はそのまま使う。

## 削除項目の配置

[削除ページ](../../deletedpages/processing/)が用意したタイトルを label、元の親ディレクトリを badge のテキストにする。バッジは専用クラスで小さく改行し、両方を同じリンク内に表示する。元の URL から削除専用 URL へのリダイレクトは行わない。

## 表示モードとの接続

CSS は [`html` の表示状態](../../displaymode/architecture/#表示状態の受け渡し)と項目の印を組み合わせ、ON では変更リンクとその祖先を `:has()` で表示する。OFF では標準の項目を元の名前とスタイルで表示し、削除グループを隠す。グループの開閉状態は Starlight が管理する。
