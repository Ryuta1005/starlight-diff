# 原本選択の調査記録

2026-12-29 に確認した試作と既存コードの記録。確定した設定は [004-FR-006](../../docs/src/content/docs/ja/developer/specs/004_plugin-configuration.md#fr-006原本選択条件の共有)、選択方法は [Git 比較の設計](../../docs/src/content/docs/ja/developer/design/git-comparison.md#対象原本の絞り込み) を参照する。

## 外部原本の配置

[過去の再現記録](../../.specify/bugs/glob-base-doc-path/assessment.md) では、`docs/viewer/` を起点に親の原本を読むサイトで、標準の探索先では本文差分が欠落した。親へ広げるだけでは除外した `viewer/` 内の原本まで削除ページになった。今回の回帰確認には原本の場所と除外の両方が必要となる。

隔離サイトで [Astro の glob()](https://docs.astro.build/en/reference/content-loader-reference/#glob-loader) に共通オブジェクトを渡し、既存 Diff にその `base` と `pattern` を旧キーで渡した。ビルド・開発とも通常ページ、追加・修正と対象内の削除ページを確認した。除外した `docs/README.md` と `docs/viewer/README.md` の削除 URL は HTTP 404 だった。新しい `source` の入口と移行エラーは実装後の検証対象である。

## パターンの照合

Node.js 24.15.0、Astro 7.5.2、Starlight 0.43.4、tinyglobby 0.2.17、picomatch 4.0.7。製品側の比較元は `9585a18`。パス29件に36組のパターンを適用し、実ディレクトリと同じパス一覧を使った [tinyglobby の fs](https://superchupu.dev/tinyglobby/documentation#fs) の選択結果は一致した。Git の除外や拡張子別のローダー登録を含まない照合単体の結果である。

| 条件 | 観測結果 |
| --- | --- |
| 標準の `**/[^_]*.{md,mdx}` | `.draft.md` と `_folder/keep.md` を含み、`_note.md` と隠しディレクトリの原本を除いた。旧設定の両方を省略した Diff は拡張子だけで選んでいた。 |
| `['**/*.{md,mdx}', '!viewer/**', '!README.md']` | 従来の明示パターンの照合でも一致した。 |
| `['**/*.md', '!viewer/']` | 旧照合は `viewer/README.md` などを余分に選択した。 |
| `**/[!_]*.md` | 旧照合は `_note.md` を選択し、通常のファイルを取りこぼした。 |
| 空配列、除外だけの配列 | どちらも対象0件となった。 |

先行試作では選択処理を旧ラッパー案に接続した。標準構成、ディレクトリ全削除、外部原本で変更前後のコレクションと出力を照合した。外部原本の通常例では開発中の編集・追加・削除が反映され、条件変更後は手動再起動で選択が揃った。Astro 7.4.14 でも標準・外部例のビルドと外部例の開発動作を確認した。これらは選択処理の検証であり、ラッパー固有の通知や検出処理は引き継がない。

Astro の初回読み込みは tinyglobby、開発時のファイル監視は picomatch を使う。`!viewer/` では追加直後だけ除外ディレクトリ内のページがコレクションに入り、`**/[!_]*.md` では対象内の追加が直ちに反映されない場合があった。Diff の比較は初回読み込みに合わせる。通常ページがまだない場合は本文差分も表示できない。外部原本の例では `!viewer/**` を使う。

選択処理単体の31回の中央値は500件で従来 0.200 ms、試作 1.073 ms、5,000件で 1.264 ms、9.643 ms だった。ディレクトリ一覧を作る分の負荷がある。[サイト全体の性能条件](../../docs/src/content/docs/ja/developer/specs/005_document-comparison.md#比較処理の性能-1) は実装時に別途計測する。

## 旧案の調査履歴

現存するエントリーだけでは削除済み原本の選択条件を復元できないことを確認した。以下は旧案の観測記録であり、公開証明やローダー識別の実装要件は撤回した。

Node.js 24.15.0、Starlight 0.43.4 を使った。両構成に同じ `src/content/docs/current.md` を置き、候補を `archived.md` とした。標準構成は `docsLoader()`、独自構成は `current.md` のみを読む Astro の `glob()` に標準と同じローダー名を付けた。両構成に共通の `docsSchema()` を使い、一時サイトの JSON エンドポイントから `getCollection('docs')` で ID・原本パス・下書き状態を取得した。候補がある状態と、削除して現存原本だけになった状態を比較した。

| バージョンと実行経路 | 観測結果 |
| --- | --- |
| Astro 7.4.14 のビルド・開発 | 候補があると標準構成だけが候補を登録する。候補の削除後は両構成で現存エントリーの観測値が同じになる |
| Astro 7.5.2 のビルド・開発 | 同じ反例を再現。`experimental.collectionMetadata` を有効にすると、削除後は現存エントリーに加えて collection metadata のローダー名と記述子も一致する |
| Astro 7.5.2 のビルド・開発で現行設定ファイルを照合 | 独自ローダーを定義した `content.config.mjs` と標準ローダーを定義した `content.config.ts` を同居させると、Astro の実際のコレクションは `.mjs` を採用した。Starlight の `virtual:starlight/collection-config` は `.ts` を返した |
| Astro 7.5.2 のビルド・開発でスキーマの違いを確認 | 両ファイルで標準ローダーを使い、`.ts` 側だけ `product` を必須にすると、現存原本は `.mjs` のスキーマで読み込まれたが、`title` と `pagefind` だけの `StarlightPage` は開発時に HTTP 500、ビルド時にエラーとなった。必須項目を `.mjs` 側に移すと、Astro が読み込んだ原本には `product` が残り、同じ `StarlightPage` は HTTP 200 でビルドも成功した |

`getCollection()` が返すのは現在のエントリーである。Astro 7.5 で追加された実験的な `astro:collections:resolved` と `getCollectionsMetadata()` のメタデータは名前・種類・ローダー名・記述子であり、削除原本に選択規則を適用した結果や現行スキーマを提供しない。標準の `docsLoader()` はこの版で固有の記述子を提供していない。明示的に記述子を使う案には、サイト・ローダーとの合意が別途必要になる。[Astro のコンテンツコレクション](https://docs.astro.build/en/guides/content-collections/) · [Astro のコレクションメタデータ](https://docs.astro.build/en/reference/experimental-flags/collection-metadata/) · [Astro 7.5 の変更](https://astro.build/blog/astro-750/) · [Starlight の標準構成](https://starlight.astro.build/manual-setup/#configure-content-collections)

## 既知の問題との境界

- [隠しディレクトリ](../../.specify/bugs/docs-pattern-dotfile-matching/assessment.md) と [外部原本の除外](../../.specify/bugs/glob-base-doc-path/assessment.md) は今回の選択条件に直接関係する。[否定 extglob](../../.specify/bugs/docs-pattern-extglob-dotfiles/assessment.md) は既存不具合と断定せず、照合差の確認に使う。
- [必須の拡張 frontmatter](../../.specify/bugs/deleted-page-required-frontmatter/assessment.md)、[元 URL の slug](../../.specify/bugs/deleted-page-original-slug/assessment.md)、[明示サイドバー](../../.specify/bugs/deleted-sidebar-slug-build/assessment.md)、[i18n](../../.specify/bugs/deleted-page-astro-i18n/assessment.md)、[翻訳フォールバック](../../.specify/bugs/translation-fallback-sidebar/assessment.md) は別件。[削除フォルダーの階層](../../.specify/bugs/deleted-folder-sidebar/fix.md) は既存動作を維持する。
