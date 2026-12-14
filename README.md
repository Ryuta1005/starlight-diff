# Starlight Diff

Starlight Diff is a plugin that shows line-by-line changes to Markdown and MDX against a local Git branch, and marks added, modified, and deleted pages in the sidebar.

[日本語](./README.ja.md)

## Quick Start

In a Git-managed Starlight project, install the plugin.

```sh
npm install starlight-diff
```

Add the plugin to your `astro.config.mjs`. Replace `main` with the local branch you want to compare against.

```js
import starlight from '@astrojs/starlight';
import { defineConfig } from 'astro/config';
import starlightDiff from 'starlight-diff';

export default defineConfig({
  integrations: [
    starlight({
      title: 'My Docs',
      plugins: [starlightDiff({ baseBranch: 'main' })],
    }),
  ],
});
```

Edit a line in a page under `src/content/docs/`, run `npm run dev`, and open the edited page to see the diff before committing.

## Documentation

- [Configuration](./docs/src/content/docs/en/user/configuration.md)
- [Development guide (Japanese)](./docs/src/content/docs/ja/developer/rules/development.md)

## License

[MIT](./LICENSE)
