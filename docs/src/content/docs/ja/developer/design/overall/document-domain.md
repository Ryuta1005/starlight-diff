---
title: ドメインモデル
description: 文書、詳細な変更、変更状態、変更範囲の概念・関係・責務を定義する。
sidebar:
  order: 3
---

`domain/document` は原本ソースファイルに対応する文書と、その変更の意味を所有する。モデルは Git、Astro・Starlight、Markdown・HTML の型や操作から独立する。公開入口は `domain/document/api/index.ts` とする。

## モデル間の関係

### 文書と変更情報

```d2 pad=20 title="Document と詳細変更・文書変更状態の関係"
direction: down

Document: {
  shape: class
  label: "Document\n(文書)"
  path: string
  style.fill: "#5269b2"
  style.stroke: "#ffffff"
  style.font-color: "#ffffff"
}
DocumentChange: {
  shape: class
  label: "DocumentChange\n(文書変更)"
  type: ChangeType
  style.fill: "#5269b2"
  style.stroke: "#ffffff"
  style.font-color: "#ffffff"
}
ChangeRange: {
  shape: class
  label: "ChangeRange\n(変更範囲)"
  before: LineRange
  after: LineRange
  style.fill: "#5269b2"
  style.stroke: "#ffffff"
  style.font-color: "#ffffff"
}
LineRange: {
  shape: class
  label: "LineRange\n(行範囲)"
  start: number
  end: number
  style.fill: "#5269b2"
  style.stroke: "#ffffff"
  style.font-color: "#ffffff"
}
DocumentChangeStatus: {
  shape: class
  label: "DocumentChangeStatus\n(文書変更状態)"
  path: string
  changeType: ChangeType
  style.fill: "#5269b2"
  style.stroke: "#ffffff"
  style.font-color: "#ffffff"
}

Document -> DocumentChange: "保持（0..1 件）"
DocumentChange -> ChangeRange: "modified のみ（1..* 件）"
ChangeRange -> LineRange: "before と after（各 1 件）"
Document -> DocumentChangeStatus: "変更済み文書から導出" {
  style.stroke-dash: 4
}
```

図にはモデルの関係と主な項目を示す。`DocumentChange` の変更種別ごとの保持内容は[下の表](#documentchange)を参照する。

### [暫定] 文書と図

```d2 pad=20 title="文書と図の概念上の関係"
direction: down
*.style.fill: "#5269b2"
*.style.stroke: "#ffffff"
*.style.font-color: "#ffffff"

Document: { shape: class; path: 原本パス }
Diagram: { shape: class; 版: "旧・現"; 原本範囲: LineRange }
Node: { shape: class; id: 図内で一意; 主ラベル: "表示値 0..1" }
Edge: { shape: class; 始点: ノードID; 終点: ノードID; 主ラベル: "表示値 0..1" }

Document -> Diagram: "文書 1 ／ 各版の図 0..*"
Diagram -> Node: "図 1 ／ ノード 0..*"
Diagram -> Edge: "図 1 ／ エッジ 0..*"
Edge -> Node: "同じ図の始点 1"
Edge -> Node: "同じ図の終点 1"
```

文書と図の線は概念上の所属を示す。既存の `Document` は図の配列を保持しない。図は必要なページ描画時に生成する。図のラベルと関連は概念上の情報であり、クラスやファイルの分割を指定しない。

## モデルの責務と不変条件

### Document

- 文書は一つの原本ソースファイルに対応するエンティティで、読み取り専用の `path` で識別する。パスは区切り文字を `/` にそろえたプロジェクトルート相対のソースファイルパスで、呼び出し側で正規化済みの値を渡す。多言語の原本は別々のパスを持つ文書として扱う。Starlight の route ID、URL、custom slug は表示やルート解決で使い、独立した文書 ID は設けない。
- `class` が詳細変更を保持し、読み取り専用の空タプルまたは一要素タプルで件数を表す。変更がない場合、`getDocumentChange()` と `getChangeType()` は `undefined` を返す。変更がある場合、`getDocumentChange()` は詳細変更を返し、`getChangeType()` はその `type` を返す。

### DocumentChange

一つの文書に対する詳細な変更を表す判別可能な union。読み取り専用の名前付き interface を variant とし、共通の基底型や継承階層を持たない。変更種別は `ChangeType` の名前付き定数とその値の型で一元定義する。

| variant                  | `type`                              | 保持する詳細                                                                     |
| ------------------------ | ----------------------------------- | -------------------------------------------------------------------------------- |
| `AddedDocumentChange`    | `ChangeType.Added`（`added`）       | なし                                                                             |
| `ModifiedDocumentChange` | `ChangeType.Modified`（`modified`） | 変更前・変更後の本文と、型で1件以上を保証する `ChangeRange` の読み取り専用タプル |
| `DeletedDocumentChange`  | `ChangeType.Deleted`（`deleted`）   | 変更前の本文                                                                     |

識別には包含する `Document.path` を使う。変更なしは詳細変更の不在で表す。

### DocumentChangeStatus

文書の識別情報と変更状態を表す読み取りモデル。読み取り専用の `path` と必須の `changeType` だけを持つ。`Document.toDocumentChangeStatus()` は変更済み文書のパスと詳細変更の種別からこれを導出し、変更がなければ `undefined` を返す。本文や変更範囲は詳細変更が所有する。

### ChangeRange と LineRange

- **分類と実装:** `ChangeRange` は前後の位置をまとめる読み取り専用の interface。`LineRange` は区間固有の不変条件と振る舞いを持つ値オブジェクトを表す class。
- **保持する情報:** `ChangeRange` は `before` と `after` の二つの `LineRange` を持ち、各 `LineRange` は `start` と `end` を持つ。
- **生成規則:** `LineRange.create(start, end)` は0始まり半開区間を生成する。`LineRange.fromClosed(start, end)` は1始まりの閉区間で終端が始端より前にある場合を拒み、半開区間に変換して `create()` に渡す。無効な区間には `undefined` を返す。
- **振る舞い:** `isEmpty()` は境界だけの区間を判定する。`overlaps()` は空区間と隣接区間を重複とせず、共通する行を持つ区間を重複とする。`contains()` は内側の区間と空境界を包含するかを判定する。
- **不変条件:** 両端点は正確に行を指すための安全な整数で、`0 ≤ start ≤ end` を満たす。端点は読み取り専用とする。`start` と `end` が等しい場合は空区間で、挿入・削除の境界を表せる。

読み取り専用と非公開の制約は TypeScript の型契約で表す。

### [暫定] Diagram・Node・Edge

`domain/document` が図と要素のモデルおよび構造の整合性を所有する。原本の `Diagram` は一つの文書の一つの版に属し、原本パス、版、フェンスの `LineRange` で参照する。主ラベルはノードまたはエッジの属性として解決済み表示値を持ち、表示がない場合は持たない。

図として成立する構造ではノード ID が図内で一意であり、各エッジの始点・終点の ID が同じ図内のノードを指す。自己ループと並行エッジは許容する。生成時に ID の重複と端点の存在を検査し、必要な要素と属性を取得できた場合に限り読み取り専用の `Diagram` を返す。入力の可変な集合と要素は独立させる。正常な空図は要素 0 件として扱い、取得失敗は区別する。

差分表示用の合成図は、現行と旧の要素を組み合わせた一時的な描画データである。原本の版に属する `Diagram` とは扱わない。合成結果にも同じ基本構造の検証を使い、[復元固有の不変条件](../../features/diagramdiff/domain/#削除要素の復元条件)を追加で確認する。別のクラスや汎用グラフモデルは設けない。

## 技術境界との接続

文書の内部 JSON と復元は[アプリケーションアーキテクチャ](../architecture/#ビルド用の比較データ)、原本パスでの索引と表示への受け渡しは[処理設計](../processing/#比較結果を各-feature-に渡す)を参照する。設計判断は [ADR-0001](../../adr/0001-document-domain-model/) と [ADR-0002](../../adr/0002-document-diagram-model/)に記録する。
