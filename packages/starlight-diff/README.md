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

An Astro integration that compares Markdown and MDX content with a base branch and shows line-level changes in page bodies and added, modified, or deleted pages in the sidebar.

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

The plugin compares the current branch or working tree with the commit currently referenced by the specified branch. The comparison is resolved when the site is built.

## Share source settings

If you use Starlight’s standard `docsLoader()`, keep `starlightDiff({ baseBranch: 'main' })`. The plugin compares Markdown and MDX under `<srcDir>/content/docs` using the standard file selection.

For a custom directory or pattern, pass the same object to Astro’s `glob()` and to the plugin. For an Astro project in `docs/viewer/`, this example selects documents in `docs/` and excludes the viewer and the top-level README.

```js
// docs/viewer/docs-source.mjs
export const source = {
  base: '../',
  pattern: ['**/*.{md,mdx}', '!viewer/**', '!README.md'],
};
```

```ts
// docs/viewer/src/content.config.ts
import { docsSchema } from '@astrojs/starlight/schema';
import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { source } from '../docs-source.mjs';

export const collections = {
  docs: defineCollection({ loader: glob(source), schema: docsSchema() }),
};
```

```js
// docs/viewer/astro.config.mjs
import starlight from '@astrojs/starlight';
import { defineConfig } from 'astro/config';
import starlightDiff from 'starlight-diff';
import { source } from './docs-source.mjs';

export default defineConfig({
  integrations: [
    starlight({
      title: 'My Docs',
      plugins: [starlightDiff({ baseBranch: 'main', source })],
    }),
  ],
});
```

An explicit `source` requires a `pattern` string or array. Its `base` defaults to the Astro project root and accepts a relative path or an absolute file URL. Patterns use Astro’s initial [glob loader](https://docs.astro.build/en/reference/content-loader-reference/#glob-loader) rules. The plugin applies them to Markdown and MDX in the worktree and comparison branch within the same Git repository. Excluded files cannot appear as deleted pages. Files included by the pattern can become deleted pages even if a custom loader did not publish them, so include only files you want to compare and publish in archives.

Restart the development server after changing the shared settings. Ordinary file edits, additions and deletions update while it runs.

## Migrate from docsDir and docsPattern

Both old keys now produce a configuration error. Use these replacements.

| Previous options   | Migration                                                                                                                                         |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| Both omitted       | Keep `source` omitted for the standard loader. Standard selection now excludes files such as `_draft.md` and originals inside hidden directories. |
| Both set           | Move `docsDir` to `source.base` and `docsPattern` to `source.pattern`.                                                                            |
| Only `docsDir`     | Move it to `source.base` and add a pattern that selects your documents.                                                                           |
| Only `docsPattern` | Move it to `source.pattern` and specify the previous `<srcDir>/content/docs` location as `base`, for example `'./src/content/docs/'`.             |

Convert old absolute filesystem paths with `pathToFileURL()`. Check directory exclusions, hidden files and case sensitivity against Astro’s matching rules before publishing, since both sides of the comparison now use those rules.

## CI and build prerequisites

- Run the Astro build inside a Git repository.
- Ensure the `git` executable is available.
- Prepare a local branch reference for the comparison branch.
- A remote-only branch is not enough; the target must be resolvable as a local branch.
- When using a shallow clone, fetch or create the baseline branch before building.

No complete Git history is required, but the baseline branch and the current documentation sources must be available.

## Displayed differences

- Line-level differences in changed Markdown / MDX bodies
- Added pages in the sidebar
- Deleted pages in a dedicated deleted-page route
- Modified pages in the sidebar

If `baseBranch` is omitted, diff processing is disabled.

## Sidebar change markers and filtering

The sidebar marks added pages with `U`, modified pages with `M`, and deleted pages with `D`. While diff display is ON, unchanged items and groups are hidden; switching it OFF restores all items. Change markers remain visible in either mode.

## Toggle inline differences

When comparison is enabled, a button toggles body differences on source-backed pages and generated deleted pages. Set `defaultVisible` to choose the initial visibility; it defaults to `true`. A saved selection for the same origin and Astro `base` takes precedence over this default.

```js
plugins: [starlightDiff({ baseBranch: "main", defaultVisible: false })],
```

The setting must be a boolean. When comparison is disabled, the plugin does not register the toggle or its initialization scripts. For a custom header that does not use the `ThemeSelect` extension point, embed the button manually:

```astro
---
import DiffToggle from "starlight-diff/components/DiffToggle.astro";
---

<header><DiffToggle /></header>
```

OFF shows the current body as normal content and hides deleted content and diff decoration. Toggling reuses the generated body without rerunning comparison or navigating. The current page remains operable when browser storage is unavailable, but persistence of that selection is not guaranteed.
