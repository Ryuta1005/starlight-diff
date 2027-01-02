# 否定 extglob がドットファイルを暗黙に比較対象へ含める

- **Slug** `docs-pattern-extglob-dotfiles`
- **Created** 2026-12-29
- **Source** 現行設計・実装とマスタ仕様の照合
- **Verdict** invalid（同じ否定 extglob を指定した Astro の `glob()` と一致）
- **確認** `6ebd2c5` の比較処理を一時 Git リポジトリで実行し、削除原本の一覧を確認

## 再評価

`!(private).md` に `.draft.md` が一致する挙動は、同じパターンの Astro `glob()` で確認した挙動と一致する。標準の `docsLoader()` でも、通常のディレクトリにある `.draft.md` は登録される。標準ローダーが登録しないドットディレクトリ配下の原本が削除ページになる問題は、別の記録で扱う。 [004-FR-002](../../../docs/src/content/docs/ja/developer/specs/004_plugin-configuration.md#原本のディレクトリと対象パターン) · [標準ローダーとの不一致](../docs-pattern-dotfile-matching/assessment.md)

## 概要

`docsPattern` に `!(private).md` を指定すると、パターンにドットファイルの指定がなくても `.draft.md` が比較対象に入る。

## 再現手順

1. 一時 Git リポジトリで `src/content/docs/.draft.md` と `src/content/docs/public.md` を基準ブランチにコミットする。
2. 作業ツリーで `.draft.md` を削除し、`public.md` の本文を編集する。
3. 基準ブランチからの原本比較を `docsPattern: '*.md'` と `docsPattern: '!(private).md'` でそれぞれ実行し、変更原本の一覧を比べる。

## 実際の結果

`*.md` では `public.md` だけが修正原本になる。`!(private).md` では `public.md` に加えて、`.draft.md` が削除原本に入る。

## 当初の期待値

当初は、ドットファイルを明示しない場合に、どちらのパターンでも `.draft.md` が比較対象から外れると解釈していた。

## 関連箇所

否定 extglob を包含パターンとして picomatch に渡したとき、その照合でドットファイルに一致する。 [対象パターンの実装](../../../packages/starlight-diff/src/git.ts#L113-L127) · [既存の extglob テスト](../../../packages/starlight-diff/src/git.test.ts#L190-L198) · [対象原本の設計](../../../docs/src/content/docs/ja/developer/design/features/comparison/processing.md#対象原本の絞り込み)

## 現行実装の再現確認（2026-12-31）

- **分類**: 現行仕様では対象外
- **根拠**: 報告にある `.draft.md` の一致は指定した包含パターンの意味に従う挙動であり、現在の [004_plugin-configuration 仕様](../../../docs/src/content/docs/ja/developer/specs/004_plugin-configuration.md) は `docsPattern` を原本選択条件として定義している。標準ローダーとの不一致として別途扱うドットディレクトリ問題とは区別する。

## リファクタリング後の最終確認（2026-12-31）

- **分類**: 現行仕様では対象外
- **仕様照合**: [004_plugin-configuration FR-002](../../../docs/src/content/docs/ja/developer/specs/004_plugin-configuration.md#fr-002原本のディレクトリと対象パターンの指定) では明示 `docsPattern` が loader と同じ対象条件を表す。`!(private).md` が Astro glob と同様に `.draft.md` に一致すること自体は条件違反ではない。今回の E2E 対象外とし、同じ既定ローダーの差を扱う `docs-pattern-dotfile-matching` と混同しない。
