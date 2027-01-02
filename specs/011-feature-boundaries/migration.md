# Feature 境界の移行計画

設計の正本は [全体アーキテクチャ](../../docs/src/content/docs/ja/developer/design/overall/architecture.md#feature-の公開境界と内部構造)。この計画はアーキテクチャへの適合を目的とし、個別機能のアルゴリズム改善や無関係なリファクタリングを含めない。利用者向け挙動、要求単位の共有、静的ビルド、公開コンポーネントのパスを維持する。

## 開始前の基準

移行前の同一条件で `npm run check`、`npm run test`、`ASTRO_PREVIEW_BACKGROUND=0 npm run test:e2e`、`npm run build --workspace docs`、`npm run lint:package` を実行し、成功・失敗、原因、実行環境を記録する。E2E は `npm run build:example` を含む。失敗があれば既存の失敗と移行による回帰を区別できる根拠を残し、影響のある段階に着手する前に扱いを決める。移行前にテストの期待値を変更して成功扱いにしない。

## 各段階の共通完了条件

各 Feature を一つの変更単位とする。公開 API の定義、必要な内部レイヤーへの配置、処理・モデルの命名変更、他 Feature・Astro 統合・virtual module・パッケージ exports・テストを含む呼び出し元の更新、関連テストの移動と修正を同じ変更に含める。移行済み Feature の内部への外部参照や旧パスを残さず、既存の利用契約を維持する。未移行 Feature は現行構造のまま動作する。利用者向け exports は実体を直接指す。

各段階で該当範囲の依存検査、`npm run check`、関連ユニットテストを実行する。Astro コンポーネント・登録・virtual module・exports に影響する段階では `npm run build:example` と関連 E2E を実行し、対象の公開物に影響する場合は `npm run lint:package` も実行する。検査の成功と比較基準との差を記録し、変更箇所と直接影響の規約・アーキテクチャレビューを完了してから次へ進む。各段階の終了時には型解決、登録パス、既存動作が成立し、単独でコミット可能な状態にする。テストの移動やモック変更は振る舞いの期待を維持し、必要な場合はテストラインも独立レビューする。

## 実行順序と段階ごとの検証

1. **検査基盤** — dependency-cruiser の採用可否と設定を fixture で確認する。通常・型 import、再 export、静的動的 import、レイヤー違反、ファイル間と Feature 間の循環について正常例と違反例を検証する。既存ツールで `.astro` 内の import と TypeScript をまたぐ循環をどこまで扱えるか確認し、virtual module と動的パスを含む未検出範囲を記録する。未移行部分の既存違反は対象を限定した一時的な例外として一覧化し、移行済み Feature には新ルールを強制する。検査自体の fixture が成功し、既存状態で `npm run check` を通せる設定をコミット可能な単位とする。例外は対象 Feature の移行と同じ変更で削除する。
2. **markup** — `lineOffset`、安全な旧本文の変換とテキスト抽出の公開 API を定義し、内部配置・命名と、`comparison`、`body-diff`、`deleted-pages` の参照および関連テストをまとめて更新する。frontmatter と Markdown/MDX の行位置、旧内容の安全な変換のテストを実行する。Feature 外から markup 内部への参照がなく、比較と描画の既存呼び出しが解決することを完了条件とする。
3. **comparison** — markup に依存する比較の API、型、Git adapter の組み立てを確定し、内部配置・命名と全呼び出し元・テストを更新する。比較結果、Git adapter、patch、原本選択の関連ユニットテストと文書比較の E2E を実行する。Astro の開発時とビルド時の両経路が同じ API を使い、比較結果とエラーが基準どおりであることを完了条件とする。
4. **deleted-pages** — comparison と markup の API を利用し、公開型・操作・Astro 登録パス、内部配置・命名、virtual module と呼び出し元・テストを同時に更新する。削除原本、frontmatter、削除本文のユニットテストと削除ページ・削除ディレクトリの E2E を実行する。開発時と静的ビルドの削除 URL、ロケール、本文と目次が維持されることを確認する。
5. **sidebar** — comparison と削除ページ側の既存契約に接続し、middleware と CSS の登録パス、内部配置・命名、呼び出し元・テストを更新する。sidebar のユニットテストと変更印・削除ディレクトリ・絞り込みの E2E を実行する。標準項目、変更印、削除リンクと登録が維持されることを確認する。
6. **body-diff** — comparison と markup の API を利用し、公開操作と component 登録パス、domain と描画処理の配置・命名、呼び出し元・テストを更新する。所有する route 情報の契約と Astro 統合による virtual module 提供も同じ変更で接続する。ブロック・テキスト・本文描画のユニットテスト、行差分 E2E とビルドを実行する。通常ページと非 Starlight ページの route 不在時、原本照合と差分描画が維持されることを確認する。
7. **display-mode** — 状態と公開操作、component・client 登録パス、内部配置・命名、呼び出し元・テストを更新する。所有する route 情報の契約と提供、`package.json` の既存 `DiffToggle.astro` exports の移動先を同じ変更で接続する。状態・controller のユニットテストと表示切り替え・読み上げ・ヘッダー・設定の E2E を実行する。比較無効時も手動配置されたコンポーネントの静的 import が解決し、ボタンが表示されないことをビルドと動作で確認する。

各 Feature の参照更新には未移行 Feature の呼び出し元も含めるため、移行途中でも公開 API だけを参照する。Feature の移行順は依存先の markup、comparison を先に置く。後続の表示 Feature は、上記順で各々の変更と検証を完了する。

## 全段階完了後の確認

一時例外をすべて除去し、全 Feature と全レイヤーの依存検査を実行する。型のみの循環と検出可能な Astro の依存も含め、virtual module、生成コード、動的パスなど未検出の範囲は明示してレビューする。`npm run check`、`npm run test`、`ASTRO_PREVIEW_BACKGROUND=0 npm run test:e2e`、`npm run build:example`、`npm run build --workspace docs`、`npm run lint:package` を実行し、開始前の結果と比較して回帰がないことを確認する。該当する独立した規約・アーキテクチャレビューと必要なテストレビューを終え、検証結果と残件を品質記録に残す。
