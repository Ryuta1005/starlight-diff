# 図の差分表示の仕様変更履歴

## 変更履歴

- 2027-01-01：[本文差分](../../docs/src/content/docs/ja/developer/specs/001_content-page/01_text-diff.md#要求)に続く暫定要件として、本文中のD2図におけるノード・エッジ・ラベルの追加・削除・置き換えを扱う001-02を策定した。以後の要件整理では、FR-001を変更判定の要求に限定して判定基準と同一性を未決とし、差分生成失敗と通常描画失敗をFR-006で区別した。
- 2027-01-02：D2差分表示に関する技術調査・PoCを実施した。記録は[技術調査・PoCの最終確認](./research/d2-diff-final-review.md)および同レポートから参照される個別調査を参照。
- 2027-01-02：[001-02の暫定マスタ仕様](../../docs/src/content/docs/ja/developer/specs/001_content-page/02_diagram-diff.md)から非機能要件を削除した。色以外でも識別できるという旧NFR-001は独立要件として置かず、旧NFR-002に含めていた通常表示・既存機能維持など必要な保証をFR-001および各FRの受け入れ条件へ移した。これは保証の記載先の整理であり、PoCによる技術的実現可能性の確認を製品仕様・設計の確定とは扱わない。
- 2027-01-02 要件交渉。変更行に属する複数要素の一括装飾、両版を描画できる場合の図全体比較、安全に復元できる削除要素の表示、ON時の再配置、方向変更の削除・追加表示を確定した。旧図の描画失敗時の継続とOFF時の通常表示は既存の要件に従う。根拠は[技術調査・PoCの最終確認](./research/d2-diff-final-review.md)、反映先は[001-02のマスタ仕様](../../docs/src/content/docs/ja/developer/specs/001_content-page/02_diagram-diff.md#機能要件)。技術選定と差分判定方式は[設計の作業記録](./plan.md)を参照。
- 2027-01-02 [001-02_図の差分表示](../../docs/src/content/docs/ja/developer/specs/001_content-page/02_diagram-diff.md#前提制約)に改名し、機能の要求・要件と D2 に限る対応範囲を分けた。現行の FR と受け入れ条件を維持し、描画要素の検討資料は[調査記録](./research.md#描画要素ごとの検討記録)へ移した。要件一覧から削除済みの旧 NFR の参照を除いた。
- 2027-01-02 5論点の推奨案と補足条件に合意し、[001-02-FR-001〜006](../../docs/src/content/docs/ja/developer/specs/001_content-page/02_diagram-diff.md#機能要件)へ反映した。竹を初期採用し、安全な追加・削除は一枚で示す。ラベルの親要素の強調を許容し、要素自体の追加・削除との識別を保証する。合意済みの交渉可能バッジとページの暫定バッジを外した。
- 2027-01-02 [初期保証範囲](../../docs/src/content/docs/ja/developer/specs/001_content-page/02_diagram-diff.md#要素単位の対応範囲)と同一性・変更なしの条件を確定し、PoCで確認した基本構文の受け入れ条件を追加した。MDX参照先・D2外部インポート先の変更追跡は対象外とした。汎用等価性判定を追加しない実装制約は[設計の作業記録](./plan.md)へ記録した。
- 2027-01-02 本文競合時の限定例外と受け入れ条件を [001-02-FR-006](../../docs/src/content/docs/ja/developer/specs/001_content-page/02_diagram-diff.md#fr-006差分を生成できない場合の継続)に置き、[当時の001-01](../../docs/src/content/docs/ja/developer/specs/001_content-page/01_text-diff.md)から参照した。独立して表示できる本文差分は維持する。

- 2027-01-02 ①表示方式・②同一性・④段階的フォールバックの合意を維持し、③初期保証範囲と⑤本文競合を追加確認へ戻した。[追加確認の記録](./research/d2-diff-follow-up.md)をレビューしてから再確定し、今回はマスタ仕様書を変更しない。

- 2027-01-02 追加確認のレビュー後、③基本シーケンスを初期保証へ含め、⑤旧本文の省略案を撤回することに合意した。[001-02-FR-001〜004](../../docs/src/content/docs/ja/developer/specs/001_content-page/02_diagram-diff.md#機能要件)に参加者・メッセージ・ラベル・順序・曖昧時の受け入れ条件を追加した。根拠は[限定PoC](./research/d2-sequence-poc.md)。
- 2027-01-02 [001-02-FR-006](../../docs/src/content/docs/ja/developer/specs/001_content-page/02_diagram-diff.md#fr-006差分を生成できない場合の継続)を本文保証の維持へ改め、[001-01](../../docs/src/content/docs/ja/developer/specs/001_content-page/01_text-diff.md)から省略の例外と参照を削除した。親の増減・置換、入れ子、図だけの失敗でも旧・現の周辺本文を保つ条件を追加した。

- 2027-01-02 最終独立レビューを受け、[図差分の受け入れ条件](../../docs/src/content/docs/ja/developer/specs/001_content-page/02_diagram-diff.md#機能要件)に最後の一図の削除と基本シーケンスの主ラベルの置き換えを明記した。

- 2027-01-02 [基本シーケンスの初期保証](../../docs/src/content/docs/ja/developer/specs/001_content-page/02_diagram-diff.md#要素単位の対応範囲)を合意した。参加者・メッセージの増減、主ラベルの変更と既定の順序判定を保証し、参加者の形状・メッセージの矢印種別の変更は全体比較／見送りとする。通常グラフの保証は維持した。

- 2027-01-02 [004-FR-004](../../docs/src/content/docs/ja/developer/specs/004_plugin-configuration.md#fr-004d2図差分の自動連携)を専用設定のない自動連携に変更した。[001-02-FR-001](../../docs/src/content/docs/ja/developer/specs/001_content-page/02_diagram-diff.md#fr-001図の変更判定)では通常図との見た目の一致を保証せず、見た目だけの差が混在しても要素差分を示す。OFF・要素差分・本文差分・対応版の保証は維持した。

## 未決事項

- 2027-01-02 第6項目の対応バージョンを合意し、初期保証対象と受け入れ条件を[001-02](../../docs/src/content/docs/ja/developer/specs/001_content-page/02_diagram-diff.md#対応バージョンの保証)へ反映した。npm の許容範囲、製品保証、代表検証環境を区別し、詳細な検証構成は[設計・検証記録](./research/d2-version-support-proposal.md)へ整理した。
- UI 方針を[図差分 UI 設計](../../docs/src/content/docs/ja/developer/design/features/diagramDiff/ui.md)に確定した。二図の配置、ラベル変更と要素の増減の識別、旧内容の参照専用表示を定め、変更種別の読み上げは新たな保証に加えない。
- 図差分専用の性能目標が必要かは、既存の 005-NFR-001 を維持したうえで計測後に判断する。[計測条件](./research/d2-diff-architecture-poc.md#暫定設計時の実装規模と計測条件)
