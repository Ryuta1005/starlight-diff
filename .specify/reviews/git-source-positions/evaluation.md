# Git の変更行と Astro の原文位置を使った本文差分の実装評価

[PR #29](https://github.com/Ryuta1005/starlight-diff/pull/29) の比較元 `02280a4` と実装・検証完了時点 `94167ac` を比較した。採用理由は [ADR 0001](../../adr/0001-git-source-positions.md)、実装時の検証結果は[品質記録](quality.md)を参照。以下は実装後の評価であり、今後の改善候補は未決定。

**総合評価は部分達成。** Git による変更判定と現在の Markdown の二重解析の解消には効果があった。一方、行番号から「どの旧段落がどの新段落に変わったか」は一意に決まらない。比較計画を小さくした分、描画時に対応を判断する処理が残り、誤表示も確認した。ブラウザーでの DOM 復元は手つかずである。

## 当初の期待と実際の処理

目的は、削除本文の復元や段落内の置換を含む利用者の体験をできる限り維持しつつ、独自の解析・比較・中間データを減らすことだった。

- **当初の期待**　simple-git で `git diff -U0` を取得し、Astro の変換時に変更行に対応する要素だけに属性を付け、CSS で装飾する。
- **実装結果**　Astro の変換時には、変更の有無にかかわらず対象要素に原文位置を記録する。修正ページの描画時に Git の変更行と照合し、旧 Markdown と現在の HTML をそれぞれ木構造（HAST）に変換して、削除内容や装飾を挿入する。新規ページは本文全体を囲む。

この分離により、原文の変換結果がキャッシュされても、開発時に基準ブランチだけが進めば再読み込みで反映できた。代わりに、比較結果の適用が Markdown 変換とページ描画の二段階に分かれた。

## 何がなくなり、何が残ったか

| 対象 | 判定 | 実装上の根拠 |
| --- | --- | --- |
| Git Blob ID の独自計算 | 達成 | [旧版のハッシュ計算][old-git]を廃止。[新版][git]は Git が返した変更パスと未追跡パスを処理する。正規化後に同一の追跡原本を独自に変更扱いしない。旧本文の取得には Git が返す Blob ID を使う。 |
| 変更後 Markdown の独自解析 | 達成 | [旧版][old-prepare]の `readBlocks(after)` を廃止。現在の原本は Astro の解析結果を使う。行補正のための原文読み取りと、[描画済み HTML の再解析][render]は残る。 |
| 行差分の計算 | 部分達成 | [旧版][old-lines]の jsdiff の `diffLines` と独自の行番号集計を廃止。通常は Git の `@@` を[解析][patch]する。削除をステージ後に同じパスに未追跡原本を再作成した場合だけ、[jsdiff の createPatch][recreated]で行差分を補う。 |
| 文書全体のブロック比較 | 部分達成 | [全ブロックの HTML をキーにした diffArrays][old-plan]を廃止。[変更範囲ごとの処理][blocks]は新旧のブロック配列を毎回走査する。リスト項目には配列比較が残る。 |
| 描画要素の探索と対応の推測 | 部分達成 | [文字列の特徴による順次探索][old-locate]を廃止。[位置属性の再帰探索][read]、削除位置の決定、[段落の共通文言による推測][pair]は残る。 |
| 独自の中間データ | 部分達成 | 旧版の `blocks / added / deleted / edited` を、修正ページでは[旧原文・変更行範囲・行補正値][contract]に縮小。描画時に新旧の配列、重複排除用の `Set`、追加対象の `Set` と挿入位置の `Map` を作る。旧原文全体を渡すため、データ量の削減は未確認。 |
| 表示切り替え時の DOM 復元 | 未着手 | [toggle-body.ts][toggle] の136行を含むブラウザー側326行に差分なし。コメントノードへの置換、追加の囲みの解除・復元、リストの属性保存が残る。 |

### 未達の具体例　編集段落の前後に別の段落を追加する

実装後の分析で、旧本文 `Use Node.js 22.` の1行を次の5行に置き換えた。変更範囲は一つ（`@@ -1 +1,5 @@`）とし、旧版の比較関数と新版の描画関数を個別に実行した。

```markdown
Intro.

Use Node.js 24.

Summary.
```

- **期待**　前後の段落だけを追加表示し、中央では共通文言を一度だけ表示して `22` を `24` に置き換える。
- **旧版**　旧段落全体を削除、新しい3段落すべてを追加と判定した。
- **新版**　旧段落と `Intro.` を段落内の置換として比較し、中央と末尾を追加扱いにした。

[先頭と末尾の候補を比べる処理][pair]は中央の段落を候補にしない。前か後ろの一方だけに段落を追加する[回帰テスト][regression]は成功しており、両側への追加はその検証範囲外だった。旧版にも対応漏れがあり、新版では誤り方が変わった。既存 E2E の成功から、複合編集まで正しく表示できるとは言えない。

## 仕様上必要なことと、設計が生んだ複雑さ

| 仕様・環境から来る制約 | 採用方式とその代償 |
| --- | --- |
| [原本比較][spec-git]では未追跡・除外・同一パスへの再作成も区別する。 | [Git の raw 情報とパッチ][patch]を出力順に対応付け、パス、モード、旧 Blob ID、行範囲を保持する。特殊なファイル名を扱える一方、出力形式への依存が増えた。 |
| 基準だけの更新を再読み込みで反映し、本文とサイドバーの基準をそろえる。 | [位置属性][positions]を比較基準から独立させ、開発時は[リクエストごとの WeakMap][request]で比較結果を共有する。Git の重複呼び出しを抑える一方、1ページの要求でも対象全体の変更一覧と修正・削除原本の旧本文を取得する。 |
| 標準 Markdown・MDX と構文強調で位置を保つ。 | [本文先頭の行補正][offset]、Expressive Code が置換する `pre` の囲み、リスト開始番号の属性を追加した。変換環境の挙動を知る必要があり、未変更要素にも属性が付く。 |
| [本文表示][spec-body]では消えた本文を安全に戻し、共通文言やリスト番号を保つ。 | 旧原本を実行せず静的に解析する。追加だけの修正でも旧原本全体を解析する。段落の対応候補を比較側で選び、[描画側][decorate]でも要素の種類・文言・HTML から表示方法を決めるため、判断を一つの関数で追えない。 |
| [通常表示][spec-toggle]では旧文を視覚・読み上げから除き、再読み込みなしで往復できるようにする。 | DOM を取り外す方式を維持した。[既存 E2E][e2e]は OFF 時に差分セレクターの一致件数がゼロになることも検証する。CSS で隠すだけではこの条件を満たさない。 |

## 規模と検証結果

### 製品コードの責務別集計

| 責務 | 変更前 | 変更後 | 差 |
| --- | ---: | ---: | ---: |
| Git 操作・原本取得・選択 | 224 | 211 | −13 |
| 行差分・パッチ解析・行範囲型 | 35 | 57 | +22 |
| 比較結果の組み立て・取得契約 | 116 | 111 | −5 |
| Markdown 解析・ブロック比較・本文と削除ページの描画 | 594 | 477 | −117 |
| Astro での位置記録・行補正 | 0 | 79 | +79 |
| Astro 連携・比較結果の共有 | 245 | 256 | +11 |
| ブラウザーでの表示切り替え | 326 | 326 | 0 |
| その他の UI・サイドバー・設定等 | 932 | 932 | 0 |
| **合計** | **2,472** | **2,449** | **−23** |

移動した処理は移動先と合わせて集計した。例えば削除内容を安全にする `removedContent` は `render-deleted-body.ts` から `body-diff/content.ts` に移った。位置記録79行にはプラグイン52行、登録処理14行、行補正13行を含む。本文関連は位置記録まで含めると **594行から556行へ38行減**。責務別の純増減であり、削除した処理量や実行時間を表す値ではない。

### コード・依存関係・テスト

| 指標 | 変更前 | 変更後 |
| --- | ---: | ---: |
| 製品コード（ファイル / 行） | 38 / 2,472 | 42 / 2,449 |
| UT（ファイル / 行） | 13 / 2,636 | 20 / 2,452 |
| E2E・fixture（ファイル / 行） | 19 / 3,183 | 19 / 3,183 |
| テスト合計（ファイル / 行） | 32 / 5,819 | 39 / 5,635 |
| 直接依存（実行時 / 開発時 / peer） | 9 / 1 / 2 | 5 / 1 / 2 |
| ルート開発時依存 | 9 | 9 |
| 製品ファイル間の静的な相対 import | 59 | 65 |
| UT / E2E 成功件数 | 166 / 78 | 196 / 78 |
| 行 / 分岐カバレッジ | 99.47% / 94.47% | 100% / 96.80% |
| 文 / 関数カバレッジ | 98.08% / 99.41% | 98.95% / 100% |

`packages/starlight-diff` の追跡済み `src` と `tests` の TS・JS・MJS・Astro・CSS を空行・コメント込みで集計し、`src/**/*.test.ts` を UT に分類した。文書・画像・生成物を除外。内部参照は型を含む相対 import の参照元と参照先の組を数えた。外部の解析用5パッケージを直接依存から外し、Sätteri を追加した。内部参照の増加にはファイル分割も影響しており、参照数だけでは結合の強さを判定できない。

テスト値は実装時の記録。カバレッジは Vitest 対象の TypeScript に限る。E2E は内容も変更していない。[品質記録](quality.md)のブラウザー確認では標準 Markdown・MDX、表示切り替え、基準だけの更新を確認した。変更数別の応答時間やメモリ使用量の前後比較は行っていない。

## 次の検討順序

1. **複合編集の表示方針を決める。** 上記の3段落を起点に、対応が曖昧な場合に誤った単語置換を避けてブロック単位で表示してよいかを判断する。表示方針を決めてから、比較側と描画側に分散した判断を整理する。
2. **処理量を測る。** 大きな1文書で変更範囲を増やす場合と、変更ファイル数を増やす場合を分ける。旧本文の取得・解析回数、範囲ごとの全走査、応答時間を測り、独立した節の追加時に旧本文解析を省けるか、行順に一度の走査で処理できるかを検討する。
3. **通常表示で保証すべき条件を確認する。** 見た目、読み上げ、番号、リンク、往復後の重複を確認し、DOM 上の差分要素の不在まで保証するかを切り分ける。CSS で代替できる部分と DOM 操作が必要な部分を判断する。
4. **境界を越えるデータを絞る。** 取得後の利用箇所がない `SourceChange.repoPath` や、親リストの位置が採用された場合に読み取られない `li` の位置属性について、互換性への影響を確認する。

[old-git]: https://github.com/Ryuta1005/starlight-diff/blob/02280a491ad1a4b1055d91b53480039aab0cd68e/packages/starlight-diff/src/comparison/infrastructure/git/git-source-adapter.ts#L76-L83
[old-prepare]: https://github.com/Ryuta1005/starlight-diff/blob/02280a491ad1a4b1055d91b53480039aab0cd68e/packages/starlight-diff/src/comparison/application/prepare-body-diff.ts#L5-L14
[old-lines]: https://github.com/Ryuta1005/starlight-diff/blob/02280a491ad1a4b1055d91b53480039aab0cd68e/packages/starlight-diff/src/comparison/domain/line-diff.ts#L10-L35
[old-plan]: https://github.com/Ryuta1005/starlight-diff/blob/02280a491ad1a4b1055d91b53480039aab0cd68e/packages/starlight-diff/src/comparison/domain/plan-body-diff.ts#L124-L139
[old-locate]: https://github.com/Ryuta1005/starlight-diff/blob/02280a491ad1a4b1055d91b53480039aab0cd68e/packages/starlight-diff/src/presentation/starlight/render-body-diff.ts#L159-L177
[git]: https://github.com/Ryuta1005/starlight-diff/blob/94167acd04f25412aac3c0f81a5c33665a0f8956/packages/starlight-diff/src/comparison/infrastructure/git/git-source-adapter.ts#L99-L161
[patch]: https://github.com/Ryuta1005/starlight-diff/blob/94167acd04f25412aac3c0f81a5c33665a0f8956/packages/starlight-diff/src/comparison/infrastructure/git/parse-patch.ts#L3-L50
[recreated]: https://github.com/Ryuta1005/starlight-diff/blob/94167acd04f25412aac3c0f81a5c33665a0f8956/packages/starlight-diff/src/comparison/infrastructure/git/git-source-adapter.ts#L168-L175
[contract]: https://github.com/Ryuta1005/starlight-diff/blob/94167acd04f25412aac3c0f81a5c33665a0f8956/packages/starlight-diff/src/comparison/application/prepare-diffs.ts#L13-L19
[request]: https://github.com/Ryuta1005/starlight-diff/blob/94167acd04f25412aac3c0f81a5c33665a0f8956/packages/starlight-diff/src/integration/astro/compare-documents.ts#L16-L27
[positions]: https://github.com/Ryuta1005/starlight-diff/blob/94167acd04f25412aac3c0f81a5c33665a0f8956/packages/starlight-diff/src/integration/astro/markdown-plugin.ts#L5-L41
[offset]: https://github.com/Ryuta1005/starlight-diff/blob/94167acd04f25412aac3c0f81a5c33665a0f8956/packages/starlight-diff/src/markup/source-position.ts#L1-L13
[blocks]: https://github.com/Ryuta1005/starlight-diff/blob/94167acd04f25412aac3c0f81a5c33665a0f8956/packages/starlight-diff/src/body-diff/domain/block-diff.ts#L53-L80
[pair]: https://github.com/Ryuta1005/starlight-diff/blob/94167acd04f25412aac3c0f81a5c33665a0f8956/packages/starlight-diff/src/body-diff/domain/block-diff.ts#L20-L36
[read]: https://github.com/Ryuta1005/starlight-diff/blob/94167acd04f25412aac3c0f81a5c33665a0f8956/packages/starlight-diff/src/body-diff/render-body-diff.ts#L20-L57
[decorate]: https://github.com/Ryuta1005/starlight-diff/blob/94167acd04f25412aac3c0f81a5c33665a0f8956/packages/starlight-diff/src/body-diff/render-body-diff.ts#L58-L104
[render]: https://github.com/Ryuta1005/starlight-diff/blob/94167acd04f25412aac3c0f81a5c33665a0f8956/packages/starlight-diff/src/body-diff/render-body-diff.ts#L141-L154
[toggle]: https://github.com/Ryuta1005/starlight-diff/blob/94167acd04f25412aac3c0f81a5c33665a0f8956/packages/starlight-diff/src/presentation/browser/toggle-body.ts#L58-L132
[regression]: https://github.com/Ryuta1005/starlight-diff/blob/94167acd04f25412aac3c0f81a5c33665a0f8956/packages/starlight-diff/src/body-diff/render-body-diff.test.ts#L188-L228
[e2e]: https://github.com/Ryuta1005/starlight-diff/blob/94167acd04f25412aac3c0f81a5c33665a0f8956/packages/starlight-diff/tests/003-display-mode/toggle-diff.spec.ts#L68-L84
[spec-git]: ../../../docs/src/content/docs/ja/developer/specs/005_document-comparison.md
[spec-body]: ../../../docs/src/content/docs/ja/developer/specs/001_content-page/index.md
[spec-toggle]: ../../../docs/src/content/docs/ja/developer/specs/003_display-mode-switch.md
