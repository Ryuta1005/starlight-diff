---
title: サイドバーと削除ページの設計
description: サイドバー項目への変更状態の付与、削除項目の配置、削除ページの生成を定義する。
sidebar:
  order: 4
---

[サイドバーの仕様](../../specs/002_sidebar/)に対応する。[変更一覧](../git-comparison/#変更データ)を受け取り、サイドバーと削除ページに反映するまでを扱う。ON／OFF による絞り込みは[表示モードの切り替え設計](../display-mode-switch/#責務境界とサイドメニューの絞り込み)が担う。

```d2 pad=20 title="変更一覧からサイドバー項目と削除ページを作る流れ"
direction: down

classes: {
  added: { style: { fill: "#dcfce7"; stroke: "#16a34a"; font-color: "#14532d" } }
  modified: { style: { fill: "#fef9c3"; stroke: "#ca8a04"; font-color: "#713f12" } }
  deleted: { style: { fill: "#fee2e2"; stroke: "#dc2626"; font-color: "#7f1d1d" } }
}

changes: "変更一覧" {
  added: "added" { class: added }
  modified: "modified" { class: modified }
  deleted: "deleted" { class: deleted }
}

match: "既存のリンクと\n原本を対応付け"
place: "残った削除原本を配置"
sidebar: "サイドバー" {
  label.near: bottom-right
  u: "U 追加ページ" { class: added }
  m: "M 修正ページ" { class: modified }
  d: "D 削除ページ" { class: deleted }
}
page: "削除ページ" { class: deleted }

changes.added -> match
changes.modified -> match
changes.deleted -> match
match -> sidebar.u
match -> sidebar.m
match -> sidebar.d: "元のリンクあり"
match -> place: "元のリンクなし"
place -> sidebar.d
sidebar.d -> page: "開く"
```

<a id="ページ変更種別とサイドメニューの表示"></a>

## 項目に付ける状態

middleware は `data-starlight-diff` と読み上げ名を設定する。削除項目ではリンク先とラベルも更新、または新規作成する。色と文字は CSS が変更状態から決め、状態は ON／OFF にかかわらず残す。

| 種別     | `data-starlight-diff` | 文字 | 色                                                         | 読み上げ名への追記（日／英） | リンク先         |
| -------- | --------------------- | ---- | ---------------------------------------------------------- | ---------------------------- | ---------------- |
| 追加     | `added`               | `U`  | 緑                                                         | 追加／Added                  | 元のまま         |
| 修正     | `modified`            | `M`  | 橙の CSS 変数を優先し、黄の CSS 変数をフォールバックに指定 | 修正／Modified               | 元のまま         |
| 削除     | `deleted`             | `D`  | 赤                                                         | 削除／Deleted                | 削除ページへ変更 |
| 変更なし | 付けない              | —    | —                                                          | —                            | 元のまま         |

## リンクと原本の対応付け

### 現行のルート

サイドバーのあるページでは、Starlight が確定したルート一覧を使ってリンク先の存否を照合する。URL は各ルート ID を Starlight のパス整形に渡して得る。外部リンクは比較から外す。同一オリジンの URL はクエリとフラグメントを除いたパスを比較し、同じページを指す末尾の `/`・`index.html`・`.html` の違いをそろえる。 `file` 形式で末尾が `/` のパスに含まれる `.html` はスラッグの一部として扱う。翻訳フォールバックで生成されたルートも現行ルートとして扱う。

`U`・`M` の判定には同じ一覧にある各ルートの `entry.filePath` を使う。原本パスを[本文比較と同じ形式](../line-diff-display/#ページと原本の対応)にそろえ、変更一覧の `added` または `modified` にあれば、該当するリンクに `U` または `M` を付ける。独自の翻訳がある場合はその原本を、フォールバックでは本文が描画する原本を参照する。ビルド時の下書き除外は Starlight の結果に従う。対応表は変更のあるリクエストで必要なときに作り、開発時の翻訳追加・削除や原本の変更を再読み込みで反映する。

明示サイドバー項目の `slug` が参照する原本を削除して参照先のルートがなくなると、Starlight がルートデータの組み立てでエラーを出す。この場合はプラグインの middleware が実行される前にビルドが失敗する。

### 削除原本の元の URL

[比較処理が渡す基準側の原本](../git-comparison/#変更データ)から、標準の Astro ローダーと Starlight の二段階で削除前の URL を求める。

1. Astro の標準ローダーが付けるエントリー ID を復元する。明示 `slug` があれば比較処理から渡された文字列をそのまま使う。既定 ID は `docsDir` 相対パスの拡張子を外し、各セグメントに `github-slugger` の `slug()` を適用して `/` でつなぎ、末尾の `/index` を一段だけ除いて得る。ルート直下の `index.md` の ID は `index` のままになる。
2. エントリー ID を Starlight の `slugToPathname` と `formatPath` に渡す。Starlight がルートの `index` と末尾の `/index` を処理し、Unicode 正規化や Astro の `base`、URL の形式を適用する。例えば `guides/index/index.md` は Astro で `guides/index` になり、Starlight で `/guides` になる（末尾 `/` なしの設定）。削除ページのロケールも同じ ID を Starlight のロケール解決に渡して求める。原本の先頭ディレクトリと明示 `slug` が異なる場合も、元のルートに対応するロケールになる。 `file` 形式では、`.html` で終わるスラッグにも Astro の出力拡張子を付けて照合する。

Astro の標準 ID 生成関数は非公開のため、パスの空白・大文字・記号の変換を揃えるには既存の lockfile で Astro も使用する `github-slugger` 2.0.0（ISC）を直接依存に加える。復元範囲は標準の `docsLoader()` と明示 `slug` とする。カスタムの `generateId` で決まった過去の URL は復元範囲外で、削除ページへのリンクは既存の配置規則で追加できる。

描画中のページのロケールに一致する削除原本を照合する。明示 `link` の URL に現行ルートがあれば、翻訳フォールバックの場合もそのリンク先を維持する。現行ルートがなく、元の URL に対応する削除原本を一意に特定できる明示 `link` は、元の位置で `D` のリンクに差し替える。差し替えに使わなかった削除原本の `D` リンクは、[配置規則](#削除項目の配置)の自動生成、既存階層、サイドバー直下の順で追加する。

## 削除項目の配置

削除原本ごとに次の順で配置先を決める。

```d2 pad=20 title="削除項目の配置先を決める優先順位"
direction: down

classes: {
  deleted: { style: { fill: "#fee2e2"; stroke: "#dc2626"; font-color: "#7f1d1d" } }
}

linked: "明示リンクを\n差し替えられる？" { shape: diamond }
auto: "自動生成の設定に\n当てはまる？" { shape: diamond }
ancestor: "原本フォルダーか祖先に\n対応する階層がある？" { shape: diamond }
p1: "1. 元の位置" { class: deleted }
p2: "2. 自動生成の階層\n（消えた階層は復元）" { class: deleted }
p3: "3. 原本フォルダー自身、\nなければ最も近い祖先" { class: deleted }
p4: "4. サイドバー直下" { class: deleted }

linked -> p1: "はい"
linked -> auto: "いいえ"
auto -> p2: "はい"
auto -> ancestor: "いいえ"
ancestor -> p3: "はい"
ancestor -> p4: "いいえ"
```

| 表示する場所   | 基準側に `title` がある | `title` がなく、元のリンクがある | どちらもない       |
| -------------- | ----------------------- | -------------------------------- | ------------------ |
| 項目のラベル   | `title`                 | 元のリンクのラベル               | `docsDir` 相対パス |
| ページの見出し | `title`                 | `docsDir` 相対パス               | `docsDir` 相対パス |

復元するのは自動生成されたフォルダーの階層だけとする。サイトの利用者が明示した並びとグループは変更しない。

## 削除ページの生成

注入するルートは `/[...locale]/diff/deleted/[id]`。アーカイブ ID はプロジェクト相対の原本パスを base64url にした値を使う。削除前のエントリー ID から確定したロケールがある場合は、そのロケールをルートに含める。サイドバーの URL、静的生成のパラメーター、開発時の検索は同じアーカイブ ID とロケールを使う。URL の整形は Starlight に委ねる。

削除原本からこれらの値を求める処理は、[サーバー側の Astro / Starlight 連携](../architecture/#starlight-のルート解決)が引き受ける。静的ビルドでは比較済みの削除一覧をサーバーモジュールで一度変換し、開発時は再比較した結果を取得ごとに変換する。開発時に一致する削除原本が存在した場合と、静的生成で削除原本を受け取った場合は、描画前にリクエストの `Astro.locals` に削除ページであることを記録する。

```d2 pad=20 title="開発時の例：削除ページを開いてから表示するまで"
shape: sequence_diagram

reader: "ブラウザー"
route: "DeletedPage.astro"
changes: "変更一覧"
render: "render-deleted-markdown.ts"

reader -> route: "id と言語で要求"
route -> changes: "削除原本を探す"
changes -> route: "基準側の Markdown" { style.stroke-dash: 4 }
route -> render: "静的な HTML に変換"
render -> route: "本文 + 目次の見出し" { style.stroke-dash: 4 }
route -> reader: "StarlightPage で表示" { style.stroke-dash: 4 }
```

| 観点         | 扱い                                                                                   |
| ------------ | -------------------------------------------------------------------------------------- |
| ビルド時     | 削除原本の数だけページを事前生成する                                                   |
| 開発時       | 要求ごとに変更一覧を取得し、一致する原本がなければ404を返す                            |
| 目次         | 見出しに `section-1` からの連番 ID を付け、目次から参照する                            |
| リンク・画像 | [本文の削除内容と同じ変換](../line-diff-display/#削除内容の安全な描画)でテキストにする |
| サイト内検索 | Pagefind の対象から外す                                                                |
| 表示モード   | ON／OFF どちらでも、本文と目次を同じように表示する                                     |

`StarlightPage` には基準側のタイトル（取得できない場合は `docsDir` 相対パス）と `pagefind: false` を frontmatter として渡す。基準側の追加 frontmatter は保持・転送せず、コレクションの拡張スキーマにほかの必須項目がある場合の値も補完しない。この場合、生成ページの検証でエラーになることがある。拡張 schema の必須項目を満たすことは削除ページ生成の保証対象外とする。

## 設計判断

| 判断                                           | 理由                                                                             | 行わないこと                 |
| ---------------------------------------------- | -------------------------------------------------------------------------------- | ---------------------------- |
| 現行ルートの `entry.filePath` で原本を特定する | カスタムスラッグや `index`、翻訳フォールバックでも実際に描画する原本を参照できる | URL から原本パスを逆算する   |
| 状態を属性で渡す                               | 表示モードの絞り込みが、比較を再実行せずに同じ属性を使える                       | 表示側で変更種別を判定し直す |

## 検証設計

| 観点                     | 手段               | 確認すること                                                                                                                                                                                                                                                                                                  |
| ------------------------ | ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 階層の復元               | Vitest             | 自動生成設定の抽出、消えたフォルダーの復元、明示された並びの維持                                                                                                                                                                                                                                              |
| 変更種別                 | Vitest             | 通常・`filesOnly` の両方で、追加・修正・削除が正しい一覧に入ること                                                                                                                                                                                                                                            |
| 削除項目                 | Playwright         | 項目の階層、削除ページへの遷移、削除本文の表示                                                                                                                                                                                                                                                                |
| エントリー ID と元の URL | Vitest・Playwright | `Old Guide.md` は `old-guide` になる。`index.md` は ID `index` から `/`、`guides/index/index.md` は ID `guides/index` から `/guides` になる。`slug: 123` は ID `123` から `/123`、`slug: "Guide Name"` は大文字と空白を保った ID から `/Guide%20Name` に解決される（ブラウザー上の URL、末尾 `/` なしの設定） |
| 削除リンクとロケール     | Vitest・Playwright | Astro のみの i18n 設定、Starlight の設定、既定言語がルートの設定で、元の位置の `D`、`base` や `.html` を含む遷移先、現在有効なリンクの維持を確認する                                                                                                                                                          |
| 翻訳原本の削除           | Playwright         | `en/guide` の独自原本のみ削除する。`/en/guide` への明示リンクで `ja/guide` の本文を開け、別の `D` リンクは配置規則の順で追加され、削除した `en/guide` の基準側本文を開ける                                                                                                                                    |
| 翻訳フォールバック       | Playwright         | 同じ画面で本文差分・`M`・ON 時の可視性を確認する。独自翻訳があればその原本を使い、開発時に独自翻訳を追加または削除すると再読み込みで判定が変わる                                                                                                                                                              |
| 開発サーバー             | Playwright         | 稼働中に原本を編集・復元し、再読み込みで状態が反映・解消されること                                                                                                                                                                                                                                            |
| ON／OFF との組み合わせ   | Playwright         | [切り替えの検証設計](../display-mode-switch/#切り替えの検証設計)に従う                                                                                                                                                                                                                                        |
