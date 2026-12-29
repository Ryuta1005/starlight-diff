---
title: Configuration
description: Choose the branch, files, and initial diff display state.
---

Pass the following options to `starlightDiff({ ... })` in `astro.config.mjs`.

| Option           | Default                      | Description                                                                                                                                       |
| ---------------- | ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `baseBranch`     | No comparison                | Local branch to compare your documentation against. When building in CI, a local branch with the same name must be available in that environment. |
| `source`         | Standard Starlight selection | Shared source directory and glob patterns.                                                                                                        |
| `defaultVisible` | `true`                       | Set to `false` to hide diffs initially. After readers change the display, their choice is preferred on their next visit.                          |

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
