# 番号付きリストの開始番号の変更が本文差分に出ない

- **Slug** `ordered-list-start-diff`
- **Created** 2026-12-29
- **Source** マスタ仕様・設計・実装の照合
- **Verdict** valid
- **Severity** medium
- **確認** `6ebd2c5` の隔離サイトをビルドし、差分表示ONで `<ol start="4">` と装飾の欠落を確認

## 概要

番号付きリストの項目名と並びを保ったまま開始番号を変えると、番号は更新されるが、その変更が差分として示されない。

## 再現手順

1. 比較が有効な Starlight サイトで、原本に次のリストを記載し基準ブランチにコミットする。

   ```markdown
   1. Alpha
   2. Bravo
   ```

2. 作業ツリーで同じリストを次のように変更する。

   ```markdown
   4. Alpha
   5. Bravo
   ```

3. ビルドしてプレビューを開き、差分表示をONにしてリストを確認する。

## 実際の結果

リストは4、5で表示される。リストの開始番号の変更を示す差分は出ない。

## 期待値

ONでは番号が変わったことを本文中で識別でき、OFFでは変更後の4、5が通常表示される。ONで旧番号と新番号をどう示すかは、実装前に仕様と設計に揃えて記載する。 [本文差分の対象](../../../docs/src/content/docs/ja/developer/specs/001_content-page/01_text-diff.md#前提制約) · [表示モードの仕様](../../../docs/src/content/docs/ja/developer/specs/003_display-mode-switch.md#fr-003通常表示と差分表示の切り替え)

## 関連箇所と修正の観点

リスト項目の照合で全項目が一致すると、リスト自体の開始番号の差を判定せず終了する。番号の差分と、過去の項目を挿入した際に現在の番号を維持する処理の両方を確認する。 [リストの差分処理](../../../packages/starlight-diff/src/body-diff.ts#L269-L296) · [本文差分の設計](../../../docs/src/content/docs/ja/developer/design/features/bodyDiff/processing.md#変更ブロックの判定)

## 現行実装の再現確認（2026-12-31）

- **分類**: 解消済み
- **根拠**: Chromium で `ordered-list-browser.spec.ts` の開始番号変更 build/dev ケースが通過。差分 ON では旧開始番号のリストと現行 `start="4"` のリストが別々に表示され、OFF では現行番号とリンクを保ったリストだけが表示された。

## リファクタリング後の最終確認（2026-12-31）

- **分類**: 解消済み
- **仕様照合**: [001-01-FR-002](../../../docs/src/content/docs/ja/developer/specs/001_content-page/01_text-diff.md#fr-002削除箇所と段落内の置き換えの表示) は開始番号だけの変更でも旧・現リスト全体を表示し、OFF では現行番号を保つと明記する。
- **検証とアサーション**: `ordered-list-browser.spec.ts` の開始番号変更 build/dev 2件が成功。ON で旧/現の list count・start・items と差分装飾、OFF で current list の `start=4` と項目・リンクを確認しており、期待結果に直接対応する。
