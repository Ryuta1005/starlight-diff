<div align="center">
  <h1>Starlight Diff</h1>
  <p>A Starlight plugin to review Git diffs directly in your documentation.</p>
  <p>
    <a href="https://github.com/Ryuta1005/starlight-diff/blob/main/assets/starlight-diff-preview.png" title="Screenshot of Starlight Diff">
      <img alt="Starlight Diff showing inline additions and deletions and sidebar page change markers" src="https://raw.githubusercontent.com/Ryuta1005/starlight-diff/main/assets/starlight-diff-preview.png" width="760" />
    </a>
  </p>
  <p>
    <a href="https://www.npmjs.com/package/starlight-diff"><img alt="npm version" src="https://img.shields.io/npm/v/starlight-diff.svg" /></a>
    <a href="https://www.npmjs.com/package/starlight-diff"><img alt="Weekly npm downloads" src="https://img.shields.io/npm/dw/starlight-diff.svg" /></a>
    <a href="./LICENSE"><img alt="License" src="https://img.shields.io/github/license/Ryuta1005/starlight-diff.svg" /></a>
  </p>
  <p>
    <a href="https://ryuta1005.github.io/starlight-diff/en/user/getting-started/">Documentation</a> ·
    <a href="https://ryuta1005.github.io/starlight-diff/en/user/examples/menu/">Live Demo</a> ·
    <a href="./README.ja.md">日本語</a>
  </p>
</div>

Starlight Diff compares Markdown and MDX files in your working tree with a local Git branch and highlights changes directly in your documentation.

## Installation

```sh
npm install starlight-diff
```

Starlight and Astro must be installed as well.

```sh
npm install @astrojs/starlight astro starlight-diff
```

## Minimal configuration

Specify the comparison target as a local branch name. The following example uses `main` as the baseline.

```js
// astro.config.mjs
import starlight from "@astrojs/starlight";
import { defineConfig } from "astro/config";
import starlightDiff from "starlight-diff";

export default defineConfig({
  integrations: [
    starlight({
      title: "My Docs",
      plugins: [starlightDiff({ baseBranch: "main" })],
    }),
  ],
});
```

The comparison target must exist as a local branch, not only as a remote branch. Create or fetch a local branch when needed:

```sh
git switch -c main origin/main
```

The development server checks the branch tip on each request. A static build uses one comparison for the entire site.

## Custom documentation directory

If the docs collection loads Markdown or MDX files from outside the default `<srcDir>/content/docs` directory, set `docsDir` to the collection's source directory. Relative paths are resolved from the Astro project root; absolute paths are also accepted. For example, when the Astro project is `docs/viewer/` and `glob({ base: '..' })` loads files from `docs/`, set `docsDir: ".."`:

```js
plugins: [starlightDiff({ baseBranch: "main", docsDir: ".." })],
```

When `docsDir` is omitted, the existing `<srcDir>/content/docs` behavior is preserved.

### Share the collection's source patterns

`docsDir` alone includes all Git-visible Markdown / MDX files in that directory, including deleted files. The plugin does **not** automatically read the loader's exclusions. If the collection excludes files, also specify `docsPattern` so excluded sources are not published as deleted-page archives.

`docsPattern` accepts a string or array of glob patterns relative to `docsDir`, including `!` exclusions. It applies to worktree and baseline paths even when the files no longer exist. Omitting it preserves the all-Markdown/MDX behavior. Explicit patterns are case-sensitive and do not implicitly match dotfiles; negative patterns override positive matches regardless of array order.

For an Astro project in `docs/viewer/`, share one definition between the loader and plugin:

```js
// docs/viewer/docs-pattern.mjs
export const docsPattern = ["**/*.md", "!viewer/**/*.md"];
```

```ts
// docs/viewer/src/content.config.ts
import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { docsSchema } from "@astrojs/starlight/schema";
import { docsPattern } from "../docs-pattern.mjs";

export const collections = {
  docs: defineCollection({
    loader: glob({ base: "..", pattern: docsPattern }),
    schema: docsSchema(),
  }),
};
```

```js
// docs/viewer/astro.config.mjs
import starlight from "@astrojs/starlight";
import { defineConfig } from "astro/config";
import starlightDiff from "starlight-diff";
import { docsPattern } from "./docs-pattern.mjs";

export default defineConfig({
  integrations: [
    starlight({
      title: "My Docs",
      plugins: [starlightDiff({ baseBranch: "main", docsDir: "..", docsPattern })],
    }),
  ],
});
```

With these shared conditions, a deleted `docs/viewer/README.md` is excluded from both sidebar links and archives, while a deleted `docs/retired.md` remains available. Custom loader predicates are not inferred. When deploying, replace old build output so previously generated archives are not retained.

## CI and build prerequisites

- Run the Astro build inside a Git repository.
- Ensure the `git` executable is available.
- Prepare a local branch reference for the comparison branch.
- A remote-only branch is not enough; the target must be resolvable as a local branch.
- When using a shallow clone, fetch or create the baseline branch before building.

No complete Git history is required, but the baseline branch and the current documentation sources must be available.

## Reviewing changes

Turn on **Show diffs** in the header to see added (`U`), modified (`M`), and deleted (`D`) pages and their parent groups in the sidebar. If nothing changed, the list is empty.

- A green line marks additions, including the entire body of a new page.
- Edits to a single paragraph appear word by word when possible. More complex changes show the old and new blocks in sequence.
- If a list change consists entirely of identifiable new items, only those items are marked. Other edits, including a new starting number, show both lists in full.

Look for **Deleted pages** at the end of the sidebar for the current language. Each title has its original parent directory underneath. Select a page to read its previous title, body, and table of contents at a dedicated URL. Update any manual sidebar `link` or `slug` entries that point to deleted pages. The plugin leaves them unchanged.

Turning diffs off hides change markers and the deleted pages group, restoring the current content and regular sidebar. At a deleted page’s URL, a notice explains how to turn diffs back on without leaving the page.

## Configuring the toggle

Omit `baseBranch` to disable comparison, the toggle, and deleted-page generation. With comparison enabled, `defaultVisible` sets the initial display and defaults to `true`. A saved choice for the same origin and Astro `base` takes precedence.

```js
plugins: [starlightDiff({ baseBranch: "main", defaultVisible: false })],
```

Use a boolean for `defaultVisible`. Setting it to `false` still runs comparison and generates deleted pages. Published HTML can contain previous content even when diffs are hidden.

For a custom header that does not use the `ThemeSelect` extension point, embed the button manually.

```astro
---
import DiffToggle from "starlight-diff/components/DiffToggle.astro";
---

<header><DiffToggle /></header>
```

Toggling reuses the generated content without rerunning comparison or navigating. If browser storage is unavailable, the toggle still works on the current page, but the selection may not persist.
