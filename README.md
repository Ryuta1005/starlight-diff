<div align="center">
  <h1>Starlight Diff</h1>
  <p>A Starlight plugin to review Git diffs of your documentation and specifications.</p>
  <p>
    <a href="./assets/starlight-diff-preview.png" title="Screenshot of Starlight Diff">
      <img alt="Starlight Diff showing inline additions and deletions and sidebar page change markers" src="./assets/starlight-diff-preview.png" width="760" />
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

## Features

- Compare Markdown and MDX with a local Git branch. Review changed words in a paragraph or compare entire blocks.
- Find added (`U`), modified (`M`), and deleted (`D`) pages in the filtered sidebar.
- Open a deleted page to read its previous content.
- Turn off **Show diffs** in the header to read the current document with the full sidebar and no change markers.

## Use in AI-Driven Development

Starlight Diff also fits AI-driven development that relies on specifications and design documents, such as Spec-Driven Development (SDD) and AI-DLC.

- Review specifications and designs generated or updated by AI.
- Check specification changes that come with new features or modifications.
- Share specification changes and build agreement within your team.

## Quick Start

In a Git-managed Starlight project, install the plugin.

```sh
npm install starlight-diff
```

Add the plugin to your `astro.config.mjs`. Replace `main` with the local branch you want to compare against.

```js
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

Edit a line in a page under `src/content/docs/`, run `npm run dev`, and open the edited page to see the diff before committing.

## Documentation

- [User guide](./docs/src/content/docs/en/user/index.mdx)
- [Configuration](./docs/src/content/docs/en/user/configuration.md)
- [Development guide (Japanese)](./docs/src/content/docs/ja/developer/rules/development.md)

## License

[MIT](./LICENSE)
