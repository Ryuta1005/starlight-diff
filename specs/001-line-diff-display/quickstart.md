# 行単位の差分表示の検証手順

機能の実装後に今回の変更を手動で再現する手順。Bash と `rsync` を使う。依存関係のインストール、自動テスト、プレビューの共通手順は[開発ガイド](../../docs/src/content/docs/ja/rules/index.md#開発ガイド)を参照する。

期待する振る舞いは[仕様の受け入れ条件](../../docs/src/content/docs/ja/specs/line-diff-display.md#受け入れ条件)を参照する。

## 検証用サイトの準備

検証には現行の作業内容をコピーした一時リポジトリを使う。次のブロックはリポジトリルートから Bash で実行する。

```bash
diff_check_dir=$(mktemp -d)
rsync -a --exclude=.git --exclude=node_modules --exclude=dist --exclude=.astro \
  ./ "$diff_check_dir/"
cd "$diff_check_dir"
```

コピー先で[依存関係をインストール](../../docs/src/content/docs/ja/rules/index.md#依存関係のインストール)し、同じ Bash セッションで続けて実行する。

```bash
git init -b diff-base
git config user.name "Diff Verification"
git config user.email "diff-verification@example.invalid"

node --input-type=module <<'JS'
import { readFileSync, writeFileSync } from 'node:fs';

const path = 'docs/astro.config.mjs';
const source = readFileSync(path, 'utf8');
writeFileSync(
  path,
  source.replace(
    'starlightDiff({',
    "starlightDiff({ baseBranch: process.env.STARLIGHT_DIFF_CHECK_BRANCH ?? 'diff-base',",
  ),
);
JS

diff_docs=docs/src/content/docs/ja
cat > "$diff_docs/diff-check.md" <<'MD'
---
title: 差分確認
---
前方の文

削除する段落

置換前の段落

後方の文
MD
cat > "$diff_docs/diff-check-blank.md" <<'MD'
---
title: 空行の確認
---
空行の直前
空行の直後
MD
{
  printf '%s\n' '---' 'title: 作業ツリー確認' '---' 'コミット前の文'
  printf '\n%s\n\n%s\n\n%s\n\n%s\n' \
    '固定の文1' 'ステージ前の文' '固定の文2' '未ステージ変更前の文'
} > "$diff_docs/diff-check-worktree.md"
git add -f docs/astro.config.mjs "$diff_docs/diff-check.md" \
  "$diff_docs/diff-check-blank.md" "$diff_docs/diff-check-worktree.md"
git commit -qm 'Add verification baseline'
git switch -qc diff-work
```

## 差分があるときのビルド

同じ Bash セッションで続けて実行する。

```bash
node --input-type=module <<'JS'
import { readFileSync, writeFileSync } from 'node:fs';

const path = 'docs/src/content/docs/ja/diff-check-worktree.md';
writeFileSync(path, readFileSync(path, 'utf8').replace('コミット前', 'コミット済み'));
JS
git add "$diff_docs/diff-check-worktree.md"
git commit -qm 'Commit one source change'

node --input-type=module <<'JS'
import { readFileSync, writeFileSync } from 'node:fs';

const path = 'docs/src/content/docs/ja/diff-check-worktree.md';
writeFileSync(path, readFileSync(path, 'utf8').replace('ステージ前', 'ステージ済み'));
JS
git add "$diff_docs/diff-check-worktree.md"

node --input-type=module <<'JS'
import { readFileSync, writeFileSync } from 'node:fs';

const path = 'docs/src/content/docs/ja/diff-check-worktree.md';
writeFileSync(path, readFileSync(path, 'utf8').replace('未ステージ変更前', '未ステージ変更後'));
JS

cat > "$diff_docs/diff-check.md" <<'MD'
---
title: 差分確認
---
前方の文

置換後の段落

後方の文

追加した段落
MD
cat > "$diff_docs/diff-check-blank.md" <<'MD'
---
title: 空行の確認
---
空行の直前

空行の直後
MD
printf '%s\n' '---' 'title: 未追跡の原本' '---' '' '新規の本文' > "$diff_docs/diff-check-new.md"
printf '%s\n' '---' 'title: 無視される原本' '---' '' '無視される本文' > "$diff_docs/diff-check-ignored.md"
printf '\n%s\n' '/docs/src/content/docs/ja/diff-check-ignored.md' >> .gitignore
git status --short -- "$diff_docs"
git check-ignore "$diff_docs/diff-check-ignored.md"
```

[ドキュメントをビルドしてプレビュー](../../docs/src/content/docs/ja/rules/index.md#ドキュメントのビルドとプレビュー)し、次のページを確認する。

| ページ | 期待する結果 |
| --- | --- |
| `/ja/diff-check/` | 追加と削除、置換前後の全文が Git の順序で1列に並ぶ。 |
| `/ja/diff-check-blank/` | 追加された空行が1行あり、その直前と直後は変更なしと分かる。 |
| `/ja/diff-check-worktree/` | コミット済み、ステージ済み、未ステージの三つの変更が表示される。 |
| `/ja/diff-check-new/` | frontmatter と空行を含む原本全体が追加として表示される。 |
| `/ja/diff-check-ignored/` | 本文が表示され、差分欄がない。 |

明暗テーマを切り替え、各差分行の種類を記号でも区別できることを確認する。いずれのページにも他の原本の差分が混ざらない。

## 変更なしと欠落ブランチの確認

プレビューを停止し、同じ一時リポジトリで実行する。

```bash
git restore --source=diff-base --staged --worktree -- \
  "$diff_docs/diff-check.md" "$diff_docs/diff-check-blank.md" "$diff_docs/diff-check-worktree.md"
```

[再ビルドしてプレビュー](../../docs/src/content/docs/ja/rules/index.md#ドキュメントのビルドとプレビュー)し、`/ja/diff-check/`、`/ja/diff-check-blank/`、`/ja/diff-check-worktree/` が差分欄なしで開けることを確認する。プレビューを停止し、存在しないブランチを指定する。

```bash
STARLIGHT_DIFF_CHECK_BRANCH=missing-diff-base npm run build --workspace docs
```

ビルドが非ゼロで終了し、エラーに `missing-diff-base` が含まれる。検証が終わったら元のリポジトリへ戻る。
