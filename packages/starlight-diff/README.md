# starlight-diff

An Astro integration that displays Git branch differences in a Starlight website. It compares Markdown and MDX content with a base branch and shows line-level changes in page bodies and added, modified, or deleted pages in the sidebar.

[日本語版 README](./README.ja.md)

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
