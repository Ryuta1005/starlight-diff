# Bug Assessment: `glob` の外部 base 配下の文書が差分対象にならない

- **Slug**: glob-base-doc-path
- **Created**: 2026-11-29
- **Updated**: 2026-11-29（検証結果に基づく再評価）
- **Source**: pasted text + [同ディレクトリの検証記録](./test.md)
- **Verdict**: valid
- **Severity**: high

再評価の対象は、`docsDir` による外部文書対応後も loader の除外条件が差分収集に適用されず、非文書の比較元本文が削除 archive として公開される問題。build・dev 双方で再現済みのため valid とする。誤ったリンクだけでなく、文書として公開対象にしていないソースを配信する影響を考慮し high とする。実際に機密情報が含まれていた証拠はなく、外部攻撃や認証回避を確認したという意味ではない。

## Report (verbatim or summarized)

Starlight の `glob({ base: '..', pattern: ['**/*.md', '!viewer/**/*.md'] })` で Astro プロジェクト外の文書を読み込むと、現在のページ本文は表示される一方、`starlight-diff` の本文差分と追加・削除ページのサイドバー表示に反映されない、という報告。報告では Starlight が `docs/example.md` を `../example.md` として登録する一方、`starlight-diff` は `srcDir/content/docs` を探索すると説明されている。

元の報告中の参照 URL: https://github.com/Ryuta1005/starlight-diff/blob/c9e4a4ad8351829f8a00a50addda79163354ccc2/packages/starlight-diff/src/git.ts#L105-L120  
Host: `github.com` — URL trust policy: `allowlisted`。初回 assessment で取得済みの履歴を保持する。今回の追加報告には取得対象となる新たな外部 URL はなく、ローカルの検証記録と現在のソースを調査した。

追加報告: glob が除外する viewer README を削除すると、build・dev の両方で削除リンクが1件出て、削除ページ URL から比較元本文も表示される。削除候補の選定時点で対象条件を適用し、現在の collection に存在しない正規の削除文書を残す必要がある。受け入れ条件は、両モードで除外リンク0件、除外 archive の直接アクセス404、正規の削除ページはリンクから開けること。

## Symptom

元の外部文書差分の欠落は `docsDir` 対応で改善され、検証では build・dev の本文差分、正規の追加・削除ページを確認できた。しかし探索先を親ディレクトリに広げたことで、glob の対象外 Markdown も削除文書に選定され、サイドバーと削除 archive に出る。期待するのは、文書ルートだけでなく文書の include/exclude 条件も一致させること。

## Reproduction

1. `docs/viewer/` に Astro プロジェクトを置き、`docs/example.md` を文書ソースにする。
2. `docs/viewer/src/content.config.ts` の `docs` コレクションを `glob({ base: '..', pattern: ['**/*.md', '!viewer/**/*.md'] })` で設定する。
3. ローカルの `develop` に `docs/example.md` をコミットし、別ブランチで本文を編集して開発サーバーでページを確認する。
4. 本文差分が表示されず、追加・削除ページもサイドバーに反映されないことを確認する。

上記は初回報告の再現手順。追加の [verification.spec.ts](./verification.spec.ts) は一時 Git リポジトリ内に同じ階層構成を生成し、workspace にインストール済みの Astro/Starlight で以下を実施した（この再評価ではテストを再実行せず、[test.md](./test.md) の実行証拠を参照）。

5. baseline に外部の example / retired 文書と viewer README（title: Excluded viewer README）をコミットし、ローカル `develop` を作る。プラグインは `baseBranch: 'develop', docsDir: '..'`。
6. dev 起動時の `getCollection('docs')` は example / retired の2件のみ。`filePath` は `../example.md` / `../retired.md` で、README は未登録。
7. example の本文を Before → After に変更、new を追加、retired と viewer README を削除する。dev ケースはサーバー起動後に操作し、build ケースはその状態で build/preview を実行する。
8. build・dev の独立実行で、除外 README の削除リンクが1件、href が `/diff/deleted/UkVBRE1FLm1k/` になり、そのページで非文書本文も表示された。正規の文書の本文差分と追加・削除表示も同時に確認できた。

リンク遷移による公開は確認済み。リンクを経由しない直接アクセスの404は**修正後に満たすべき受け入れ条件であり、達成済みではない**。

## Suspected Code Paths

- [公開設定と伝播](../../../packages/starlight-diff/src/index.ts#L12-L57) — 現在は `baseBranch` と `docsDir` を持つが、文書の pattern は受け取らない。build の準備にも同じ設定を渡す。
- [Git 候補の列挙と読み込み](../../../packages/starlight-diff/src/git.ts#L102-L182) — 文書ルートを Git pathspec にして worktree / baseline の Markdown・MDX を列挙する。loader の対象条件による除外はなく、baseline に存在して現在ないものを削除ソースとして返す。
- [削除文書の作成](../../../packages/starlight-diff/src/prepare-diffs.ts#L33-L53) — `after === undefined` をすべて `files.deleted` に入れる。
- [sidebar の文書照合](../../../packages/starlight-diff/src/sidebar.ts#L36-L51) と [未リンク削除項目の追加](../../../packages/starlight-diff/src/sidebar.ts#L100-L122) — collection に存在しない削除項目も、最後の処理でサイドバーに追加する。
- [削除 route の生成・dev lookup](../../../packages/starlight-diff/src/components/DeletedPage.astro#L11-L25) — build は `getStaticPaths()` で deleted 全件を route にし、dev は deleted 内の id / locale で検索する。検索結果がなければ既に404を返す。
- [今回の追加検証](./verification.spec.ts) — 未登録の README を削除し、正規の削除文書と同時に誤公開されることを確認する。

## Root Cause Hypothesis

確度: **high**。`docsDir` 対応でルートは一致するが、対象パスの include/exclude は一致していない。Git はルート内の baseline Markdown をすべて候補にし、loader の負パターンを知らない。削除文書の集合が誤っているため、collection との照合を経なくてもサイドバーと archive に公開される。`getCollection('docs')` に存在しないことは README と正規の retired 文書に共通であり、現在の membership だけでは区別不能。

## Proposed Remediation

**Preferred**: 既存の `docsDir` を維持し、明示的な文書対象パターン（提案名: `docsPattern?: string | string[]`）を追加する。glob の `pattern` と同じ正・負パターンを共有できるようにし、**パターンの基準は `docsDir` 配下の相対パス**とする。`docsDir` 自体の相対パスは引き続き Astro プロジェクトルート基準。今回の構成では `docsDir: '..'` と `docsPattern: ['**/*.md', '!viewer/**/*.md']` を渡す。ルートだけでは loader の任意の除外条件を推定できないため、pattern を同期して指定する契約を README で明記する。

Git が列挙した worktree / baseline のパスに対し、ディスク存在確認に依存しない文字列 matcher を**候補の選定時点**で適用する。ルート内判定と Markdown/MDX 拡張子判定は維持する。baselineBlobs へ格納する前、および worktree sources への採用前に対象条件を適用し、除外ソースの baseline blob 読み込みや `files.deleted` 作成へ進まないようにする。ループ側の共通 guard を用いる場合も、本文読み込み・差分作成より前に両側へ必ず適用する。

**削除済みファイルの区別**: `repoRoot` と repo path から文書ルート相対の POSIX パスを計算し、現在の対象条件で判定する。`docs/retired.md` → `retired.md` は正パターンに合致し、負パターンに合致しないため対象。`docs/viewer/README.md` → `viewer/README.md` は負パターンに合致するため対象外。両方とも現在の collection にないが、ファイル名への判定だけで区別できる。`git ls-tree` の baseline path は削除後も得られるため、baseline の collection を再ビルドする必要はない。文書条件の変更で以前の文書が現在は除外されている場合も、現在の条件を優先して非公開とする。

**matcher の調査結果**: インストール済み Astro の glob 実装は初回読込に tinyglobby、watcher に picomatch を使っている。watcher では正パターンと否定パターンを分離し、否定を `ignore` に渡す。`!(` で始まる extglob は単純な負パターンとして扱わず、否定がディレクトリを指定する場合はその配下も除外する。picomatch に正・負パターンをそのまま配列で渡す方法は any-match union になるため採用しない。削除判定では現在のファイル一覧を glob 探索しても削除ファイルが欠けるため、同じ意味の純粋なパス matcher を使う。dotfile・大小文字・POSIX 化・ディレクトリ除外も明示してテストで固定する。pattern 省略時は従来の Markdown/MDX 全体を維持し、明示パターンの意味と区別する。

Astro の loader は `name` / `load` を返し、`globOptions` の base / pattern は closure 内に保持され、返却オブジェクトの公開 metadata にはならない。今回のプラグイン hook に loader pattern を取得する公開入力は見当たらないため、自動抽出やユーザー設定ファイルの実行・静的解析に依存するより明示オプションを優先する。picomatch を利用する場合は現行パッケージの dependencies にないため直接依存（必要なら型パッケージも）として宣言し、Astro の推移的依存には依存しない。

**全経路での適用**: `index.ts` から build と dev の body getter / filesOnly getter へ同じ条件を渡す。これにより正規の deleted のみが `prepareDiffs` から返り、build の `getStaticPaths()` は除外 archive を生成しない。dev の id lookup にも除外 archive は存在せず、既存の404分岐に入る。サイドバーでリンクを隠すだけの修正は不可。必要なら削除 component へ防御を追加するが、主修正は上流の候補選定とする。

**Alternatives** (optional):

- より一般的な loader を対象にするなら、baseline path と必要に応じて frontmatter を判定するカスタム predicate を公開する方法もある。ただし dev virtual module への関数の受け渡しが複雑になるため、今回の glob ケースには文字列 pattern が最小。
- baseline collection manifest を保存・再生成して比較する方法は過去の membership を扱えるが、Git snapshot の設定や loader の実行、キャッシュ管理が増える。現在の除外条件で非公開にする要件には不要。

**Files likely to change**:

- `packages/starlight-diff/src/index.ts`
- `packages/starlight-diff/src/git.ts`
- `packages/starlight-diff/src/prepare-diffs.ts`
- `packages/starlight-diff/src/index.test.ts`
- `packages/starlight-diff/src/git.test.ts`
- `packages/starlight-diff/package.json` と必要な依存 lockfile（matcher を直接依存にする場合）
- `packages/starlight-diff/tests/line-diff.spec.ts` または関連するサイトテスト
- `packages/starlight-diff/src/components/DeletedPage.astro`（404経路の検証。上流フィルタで満たせれば変更不要）
- 公開オプションを説明する `packages/starlight-diff/README.md` と `packages/starlight-diff/README.ja.md`

**Tests to add or update**:

- 文書ルートが `<srcDir>/content/docs` 外のとき、指定ルート内の変更済み Markdown/MDX を本文差分として収集するユニットテスト。
- 同じルートの新規・削除ファイルが `FileChanges` に正しいプロジェクト相対 `sourcePath`、削除 URL 用 path、locale で現れるテスト。
- 開発時の source-specific diff と sidebar file-change 更新で同じ外部ルートを扱う統合テスト。
- オプション省略時に従来の既定ルートと挙動を維持するテスト。
- baseline に同時に含まれる正規 retired と除外 viewer README を削除し、正規のみが削除候補になる Git テスト。除外 blob が本文読み込みへ進まないことも確認する。
- 単一パターン・正負配列・配列順序・`!(` extglob・ディレクトリ単位の除外・ネストした Markdown/MDX・パス区切りの matcher テスト。負パターンを単純 OR にしてしまう実装を検出する。
- build / dev の全 getter に `docsPattern` が渡り、filesOnly と source-specific lookup の条件が一致するテスト。

### Acceptance Criteria（修正後、build・dev の両方で実測する）

1. glob とプラグインに同じルート・対象条件を指定し、baseline の viewer README を削除しても、除外対象のサイドバー削除リンクは **0件**。
2. リンクの有無に依存せず、既知の archive URL `/diff/deleted/UkVBRE1FLm1k/` に**直接アクセスして HTTP 404**。id は現在の実装の `Buffer.from('README.md').toString('base64url')` から求められるため、リンクから取得してはならない。build は clean build の出力に除外 archive がないことも確認する。dev はサーバー起動後に削除したケースも含める。
3. 同時に削除した正規 retired 文書の削除リンクは **1件**あり、リンクから archive を開けて **HTTP 200** と比較元本文を確認できる。
4. 外部 example の本文差分と正規 new の追加表示を維持する。dev は baseline の表示後、再起動なしで本文編集を行って差分を確認する。
5. `docsPattern` 省略時の既存動作と `docsDir` のプロジェクトルート基準を維持する。新オプションを指定しない場合に loader の除外が自動反映されるとは説明しない。

## Risks & Considerations

- 既定値を維持すれば既存利用者への互換性リスクは低い。一方、対象条件を指定しない広い `docsDir` は引き続き非文書を拾うため、glob と pattern を共有する設定例と安全上の注意が必要。自動同期を保証する API ではない。
- 差分収集、削除ページの locale/path、sidebar 照合で異なるルートを使うと部分修正に留まるため、全経路への設定伝播が必要。
- Git worktree 外や symlink を経由したパスを許容する場合、既存のパス境界チェックを保ち、意図しないファイルの読み込みを避ける必要がある。
- `getCollection('docs')` の現在 membership のみで削除候補を絞ると正規の削除文書も消える。履歴のファイル存在と文書の対象条件を分離する。
- clean build で route を生成しないことと、既に配置済みの古い静的 archive を消すことは別。デプロイで古い出力を残す運用には注意が必要。
- matcher の意味が Astro/tinyglobby と異なると mode 間で対象がずれる。Astro の内部モジュールを直接 import せず、検証した意味を固定する。全カスタム loader、generateId、frontmatter による文書条件の完全再現までは今回の pattern 対応で保証しない。
- [test.md](./test.md) の navigation / teardown エラーとフォーマット診断は別の未解決事項。今回の候補選定問題と混同せず、修正後の回帰検証で記録する。報告の正確なバージョンでの実行は未確認。

## Open Questions

- 以前の文書ルートに関する未確定事項は `docsDir` の明示指定、プロジェクトルート相対または絶対パスとして解決済み。
- 推奨契約は `docsPattern` の明示指定、文書ルート相対、現在の対象条件を baseline path にも適用する方式。自動抽出は採用しない。名称は提案だが、候補選定・直接URL404・正規削除維持の要件は確定。
- 今回は assessment 更新のみ。受け入れ条件の修正後実行結果は未記録であり、次の bug-fix / bug-test で確認する。

## 現行実装の再現確認（2026-12-31）

- **分類**: 解消済み
- **根拠**: Chromium で `compatibility/external-glob.spec.ts` の build/dev 2件が通過。外部 docs の本文差分・追加・削除を確認し、除外 README は sidebar に出ず、独立に計算した archive URL が 404、build の archive HTML も未生成だった。
- **実行上の制約**: 別の対象テストでは現行作業ツリーの `read-changed-sources.ts` が未 export の `createModifiedSource` を参照して build 失敗した。external-glob の2ケースは完走したため、本報告の受け入れ条件に限って解消と判定する。

## リファクタリング後の最終確認（2026-12-31）

- **分類**: 解消済み
- **仕様照合**: [004_plugin-configuration FR-002](../../../docs/src/content/docs/ja/developer/specs/004_plugin-configuration.md#fr-002原本のディレクトリと対象パターンの指定) は外部 `docsDir` の比較と、対象外パターンの baseline/worktree 両方での除外を要求する。
- **検証とアサーション**: `external-glob.spec.ts` の build/dev 2件が同一実行で成功。本文の Before/After、追加ページ、正規削除 archive 200 と比較元本文、除外 README の sidebar 不在・独立計算 URL 404（build は静的 archive 不在）を明示検証しており、報告の追加受け入れ条件に一致する。
