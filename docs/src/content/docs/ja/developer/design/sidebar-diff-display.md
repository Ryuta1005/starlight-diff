---
title: サイドバーと削除ページの設計
description: サイドバー項目への変更状態の付与、削除項目の配置、削除ページの生成を定義する。
sidebar:
  order: 4
---

## 現在のページ

Starlight のルート middleware が、標準のサイドバーに[変更状態](../../specs/002_sidebar/)を付ける。comparison application が生成した `DocumentChange` を Astro 統合がパス索引にし、middleware は `changeFor(path)` で Starlight manifest の `entry.filePath` に対応する値を得る。対応する値がなければ変更なしとする。文書モデルと `DocumentChange` の内容は[ドメイン設計書](../document-domain/)を参照する。翻訳がない場合も表示される言語の原本に従う。ディレクトリ出力とファイル出力で URL の末尾を区別する。

サイドバーは受け取った変更種別を表示し、文書単位の判定は行わない。索引構築と lookup の性能方針は[全体アーキテクチャ](./architecture/)に定義する。

ラベル、リンク先、既存のバッジや前後ページの移動先はそのまま使う。元の URL から削除専用 URL へリダイレクトしない。

## 削除ページの生成

1. 削除 `Document` の `path` と変更前本文を使い、frontmatter からタイトルと slug を読む。タイトルが取得できなければ原本ルートからの相対パスを使う。slug または Astro の既定 ID から Starlight のロケールを解決する。Document の識別には slug を使わない。
2. 原本キーを base64url で表した ID とロケールから専用 URL を作る。開発時のルート解決と静的ビルドの列挙で同じキーを使う。該当しない ID やロケールは 404 とする。
3. 指定された一件だけを[安全な旧内容](../line-diff-display/#削除内容の安全な描画)に変換し、見出しに連番の ID を付けて目次を作る。StarlightPage にタイトル・目次を渡し、検索対象から外す。削除ページの印で[表示モード](../display-mode-switch/)に応じた案内を切り替える。

## 削除項目の配置

表示中のロケールの削除リンクがあれば、末尾に標準のグループを一つ追加する。リンクはタイトルを label、元の親ディレクトリを badge のテキストにする。専用クラスでバッジを小さく改行し、両方を同じリンク内に表示する。

パスの基準は docsDir。先頭ディレクトリが設定済みのロケールならその部分を除く。例えば `ja/developer/specs/002_sidebar.md` は `developer/specs/`、直下は `./`。元のファイルパスと専用 URL は別々に扱う。
