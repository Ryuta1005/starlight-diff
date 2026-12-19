---
title: Configuration
description: Choose the branch, files, and initial diff display state.
---

Pass the following options to `starlightDiff({ ... })` in `astro.config.mjs`.

| Option           | Default                    | Description                                                                                                                                                                          |
| ---------------- | -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `baseBranch`     | No comparison              | Local branch to compare your documentation against. When building in CI, a local branch with the same name must be available in that environment.                                    |
| `docsDir`        | `<srcDir>/content/docs`    | Directory containing your documentation. Relative paths are resolved from the Astro project root.                                                                                    |
| `docsPattern`    | All Markdown and MDX files | Glob or array of globs for files to compare inside `docsDir`. Prefix a pattern with `!` to exclude files. If you use a custom loader, use patterns that match the loader's behavior. |
| `defaultVisible` | `true`                     | Set to `false` to hide diffs initially. After readers change the display, their choice is preferred on their next visit.                                                             |

For example, compare against `main` and exclude `drafts/`:

```js
starlightDiff({
  baseBranch: "main",
  docsPattern: ["**/*.{md,mdx}", "!drafts/**"],
});
```
