---
title: ADR-0001 Document を中心としたドメインモデル
description: Document を中心に比較結果を共有するための設計判断。
---

<a id="adr-0001-document-を中心としたドメインモデル"></a>

- 状態: 採用
- 日付: 2026-12-31

## コンテキスト

現在の比較機能は `SourceChange` と `ChangeRange` を生成するが、`Document` は定義していない。比較アプリケーションはソース変更を本文差分用の `diffs` と削除ページ用の `deleted` に分ける。統合層は `diffs` の形から追加・修正を再判定し、本文差分・サイドバー・削除ページはそれぞれ変換後の型を参照する。このため、文書の識別と変更状態が機能ごとの表現に分散している。

目的は、文書を中核ドメインモデルとして扱い、比較が生成した変更事実を各機能が再解釈せずに利用できるようにすることである。既存の表示・比較条件・多言語・削除ページ・カスタム slug の振る舞いと、開発サーバーおよびビルド時の性能特性を維持する。

## 決定

- フレームワークや Git に依存しない `document` モジュールを設ける。モデルと振る舞いの公開境界は `document/api`、実装は `document/internal/` とし、他 Feature の `internal/` は参照しない。
- 一つの論理文書は一つの原本ソースに対応させる。識別子は正規化済みプロジェクトルート相対パスの `Document.path` とし、`SourceChange` にパスを複製しない。
- `Document` は `SourceChange` を0件または1件持ち、`getChangeType()` から文書の変更種別を導く。変更種別は `added | modified | deleted` とし、`unchanged` を追加せず、種別を重複保存しない。
- `SourceChange` は変更種別ごとの成立条件を表す一つの判別可能なモデルとする。変更範囲と行区間の詳細な構造・多重度は[ドメイン設計](../../overall/document-domain/)に定義する。
- `DocumentChange` は変更済み `Document` からサイドバー向けに導出する読み取りモデルとする。本文・変更範囲を複製せず、変更なし文書からは作らない。
- 変更なしの全現存文書を比較結果に追加しない。多言語の原本は別々の文書として扱い、Starlight の route ID・URL・custom slug は文書識別子にしない。

モデルの概念、型で表す不変条件、関係、多重度、各 Feature の利用責務は[ドメイン設計](../../overall/document-domain/)を正本とする。

## 責務と依存方向

- `comparison` は変更を検出して `Document` を構築し、`Document.getChangeType()` から `DocumentChange` を導出する。Git 固有の状態・型・操作は infrastructure に留める。
- `body-diff` と `deleted-pages` はそれぞれ本文変更と削除文書のモデル情報を使う。`sidebar` は `DocumentChange` を消費し、変更種別を再判定しない。
- `integration/astro` は各 Feature の公開契約を Astro/Starlight に接続する。route・locale・slug の詳細と索引方式は各機能設計に置く。
- `display-mode` と `markup` は独立した責務を維持し、ドメイン上の文書変更を定義しない。

## 検討した代替案

- **`FileChanges` を維持して利用側の変換だけを集約する**: 文書の識別と状態が共有契約として存在せず、機能間の変換・判定が残るため採用しない。
- **各 Feature が独自の Document 型を持つ**: 同一概念の重複定義と型変換を増やすため採用しない。
- **既存 `comparison` Feature の内部モデルを他 Feature から直接参照する**: Feature の公開境界に反するため採用しない。
- **Git の patch/status 型や操作を document domain model に持ち込む**: Git 固有の表現と操作がドメイン契約へ漏れるため採用しない。adapter が Git 固有の情報を `document/api` のモデルへ変換して返すことは許容する。
- **全現存文書を比較結果に含める**: 変更のない文書の列挙・供給が追加され、現行の変更ソースだけを取得する性能特性を損なうため採用しない。
- **`DocumentChange` に本文や範囲も含める**: サイドバーが必要としない情報を重複して保持するため採用しない。
- **SourceChange にパスを持たせ、Document.path と重複させる**: 変更検出時に Document を直接構築すれば不要なため採用しない。
- **SourceChange の基底型や個別 variant 型を別に定義する**: 独立した共通概念ではなく、インラインの判別可能なユニオンで変更ごとの成立条件を表せるため採用しない。
- **変更種別を Document に保存する**: `SourceChange.type` と同じ事実を重複保持するため採用しない。
- **複数ソースを一文書に束ね、複数変更の種別を合成する**: 現行仕様の一原本一文書の関係では不要であるため採用しない。文書の構成単位が変わる場合に ID と原本パスの関係を含めて再検討する。

## 影響

### メリット

- 文書識別、ソース変更、変更種別の根拠が共有ドメインに揃い、利用側の判定重複を減らせる。
- サイドバーには必要なパスと変更種別だけを渡し、本文や行範囲の不要な転送・保持を避けられる。
- 変更なし文書を全件生成せず、現在の比較性能と route manifest 照合の流れを維持できる。
- Git と Astro/Starlight の知識をドメインから分離できる。

### デメリットと制約

- route 照合ではドメインの原本パスと Starlight の `entry.filePath` を対応付ける必要がある。route ID・href・custom slug は文書識別に使わず、詳細は sidebar / deleted-pages の設計に置く。
- 一文書一原本の前提が変わる場合、Document 識別子と複数変更の集約規則を改めて判断する。
- 比較 API と virtual module 契約が変わる。npm 利用者向け公開 API にはドメイン内部を露出しない。

## 参照

- [ドメイン設計](../../overall/document-domain/)
- [全体アーキテクチャ](../../overall/architecture/)
- [Git 比較と変更データの設計](../../features/comparison/processing/)
- [ドキュメントの比較仕様](../../../specs/005_document-comparison/)
- [サイドバー仕様](../../../specs/002_sidebar/)

## 2027-01-01: 詳細変更と概要モデルの名称を整理

既存の決定は当時の名称を含む設計履歴として維持する。現行の用語と契約には次の決定を適用する。

- 詳細な変更モデルを `SourceChange` から `DocumentChange` に改名し、variantも `AddedDocumentChange`、`ModifiedDocumentChange`、`DeletedDocumentChange` とする。型は引き続き変更種別ごとの判別可能unionで、基底型や集約は導入しない。
- 旧 `DocumentChange` は `DocumentChangeSummary` に改名する。変更済み `Document` と詳細 `DocumentChange` から導出する汎用読み取りモデルとし、sidebarは利用者の一つとする。
- 詳細変更を `Document` が0件または1件保持し、変更種別は詳細変更から導出する。summaryは独立した情報源にしない。
- 配列・tuple構造、多重度、変更前後の保持内容、パス索引、Feature境界は変えない。正確な定義は[ドメイン設計](../../overall/document-domain/)を正本とする。
- 内部JSONの文書詳細フィールドを `documentChanges`、比較結果のsummary一覧を `documentChangeSummaries` とする。生成、復元、型契約を一貫して更新し、npm利用者向け公開APIとvirtual module IDは維持する。

## 2027-01-01: 変更概要を文書変更状態へ改名

- `DocumentChangeSummary` は詳細な変更内容の要約ではなく、変更済み文書の識別情報と変更状態を表すため、`DocumentChangeStatus` に改名する。
- `DocumentChangeStatus` は `Document.path` と詳細 `DocumentChange` の変更種別から導出する。必須の `changeType` と `path` だけを持ち、本文・変更範囲を持たず、独立した変更情報の保持元にしない。
- メソッド名を `toDocumentChangeStatus()`、比較結果一覧を `documentChangeStatuses` とする。パスをキーに状態を引くMapを `changeStatusByPath` と名付け、データ構造と検索方式は維持する。
- JSON内の詳細変更 `documentChanges` は維持する。比較結果の状態一覧名だけを `documentChangeSummaries` から `documentChangeStatuses` に改め、生成・復元・型契約を一貫させる。Feature境界、npm利用者向け公開API、virtual module IDは変更しない。
