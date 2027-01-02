---
title: アプリケーションアーキテクチャ
description: 図差分の公開境界、ドメインと D2 実装の配置。
sidebar:
  order: 1
---

`diagramDiff` は本文中の図の差分判定と差分描画を扱う。今回の対象は [001-02](../../../../specs/001_content-page/02_diagram-diff/) の D2 に限る。他 Feature との責務境界、依存方向、D2.js の依存管理は[全体アーキテクチャ](../../../overall/architecture/#暫定-図の差分表示)に従う。

## フォルダ構成

```text
features/
└── diagramDiff/
    ├── api/
    └── internal/
        ├── application/
        ├── domain/
        └── infrastructure/
            └── d2/
```

| 配置                          | 所有する情報と処理                                                                                                                                                                                                                                   |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `api/`                        | [全体設計の公開境界](../../../overall/architecture/#暫定-図の差分表示)の入口として処理を組み立てる。Astro、本文 HAST、D2.js の型は公開契約の外に置く。                                                                                               |
| `internal/application/`       | 図ごとの処理順を調整する。図の対応と要素の変更をドメインで決め、検証結果を基に復元と描画を進める。一枚に合成するか旧・現を別々に描くかは、確定した変更と出力条件から選ぶ。                                                                           |
| `internal/domain/`            | 比較する図の対応、variant に応じた要素の同一性・順序・変更判定、復元で旧値・現行要素を保つ規則を所有する。`GraphDiagram` と `SequenceDiagram` の構造的不変条件は[共通ドメイン](../../../overall/document-domain/#diagram-の判別可能な型)が所有する。 |
| `internal/infrastructure/d2/` | 公式 D2.js による構文解析、属性解決、レイアウト、SVG 生成の呼び出しを担う。D2 固有の AST、構文、描画モデル、公式 API で確認できる判定材料の変換、D2 の図種別をドメイン union へ変換する処理、復元用入力の組み立てと再検証をこの境界に置く。          |

## レイヤー間の依存

`api/` が `internal/application/` のユースケースと `internal/infrastructure/d2/` の実装を参照して組み立てる。アプリケーションに渡すのは、比較材料の取得、必要な復元と再検証、SVG の生成に使う関数だけとする。アプリケーションは渡された関数を呼び出し、同一 Feature 内の import は自身のレイヤーと `internal/domain/` に限る。`infrastructure/d2` の値・型は直接 import せず、自身の `api/` も参照しない。 [レイヤー間の依存規則](../../../overall/architecture/#feature-の公開境界と内部構造)

`infrastructure/d2` は D2 固有の構文・AST・描画要素・属性・ボード構造を扱い、公式出力を表記法に依存しない `GraphDiagram` または `SequenceDiagram` の材料に変換する。`layout` や `sequenceRole` の構造解釈はこの境界に閉じる。ドメインは variant ごとの不変条件と表記法に依存しない変更判定を担う。アプリケーションは変換・判定の結果と描画可否から処理を組み立てる。共通化は実質的に責務と規則が一致する範囲に限り、D2 の型や構文をドメインに持ち込まない。汎用変換インターフェースや独自パーサーは設けない。 [ドメイン設計](../domain/) · [変換処理](../processing/#d2-の公式出力から変更の根拠を得る)

## 図のモデルの所有

[共通ドメイン](../../../overall/document-domain/#diagram-の判別可能な型)では、GraphDiagram・SequenceDiagram と各 variant の不変条件は `domain/document`、旧・現の比較と variant に応じた判定は `diagramDiff/internal/domain` が所有する。Feature がモデルを生成・参照する入口には既存の `domain/document/api` を使う。共通ドメインの依存境界と、`api/` が D2 の実装を組み立てる方向は維持する。
