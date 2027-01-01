# Contributing to Starlight Diff

Thanks for your interest in contributing! This guide summarizes how to get started. The detailed developer rules are maintained in Japanese under [`docs/src/content/docs/ja/developer`](docs/src/content/docs/ja/developer/index.md); this file links to them instead of repeating them.

## Reporting issues

Please [open an issue](https://github.com/Ryuta1005/starlight-diff/issues) before starting large changes. Include:

- What you expected and what happened
- Steps to reproduce (a minimal Astro/Starlight setup or a link to the page)
- Versions of `starlight-diff`, Astro, Starlight, and Node.js

## Development setup

Requirements: Node.js 24 (the version used in CI), npm, and Git.

```sh
git clone https://github.com/Ryuta1005/starlight-diff.git
cd starlight-diff
npm ci
```

This is an npm workspace: the plugin lives in `packages/starlight-diff`, with `example/` (test fixtures) and `docs/` (documentation site) alongside it.

To try the plugin locally, start the documentation site and open the printed URL:

```sh
npm run doc
```

## Checks and tests

Run these from the repository root. CI (`.github/workflows/ci.yml`) runs the same commands on every pull request.

```sh
npm run check         # Biome format/lint, type checks, dependency rules
npm run lint:package  # Package metadata and exports
npm run test          # Unit tests (Vitest) with coverage
npx playwright install chromium
npm run test:e2e      # End-to-end tests (Playwright)
```

Use `npm run format` to auto-format. Unit tests sit next to the code they cover, named `<name>.test.ts`.

See the [development rules](docs/src/content/docs/ja/developer/rules/development.md) for more commands, including building and previewing the docs.

## Project rules

Development follows [GitHub Spec Kit](https://github.com/github/spec-kit). Before changing code, read:

- [Constitution](.specify/memory/constitution.md)
- [Development rules](docs/src/content/docs/ja/developer/rules/development.md)
- [Coding conventions](docs/src/content/docs/ja/developer/rules/coding.md)
- [Review rules](docs/src/content/docs/ja/developer/rules/review.md)

Specifications and design notes are in [`specs/`](specs) and the [developer docs](docs/src/content/docs/ja/developer/index.md).

## Submitting a pull request

1. Fork the repository and create a branch from `main`.
2. Make your change, adding or updating tests and documentation when behavior changes.
3. Make sure `npm run check`, `npm run lint:package`, `npm run test`, and `npm run test:e2e` pass.
4. Add user-visible changes to the `Unreleased` section of [CHANGELOG.md](CHANGELOG.md).
5. Open a pull request against `main` describing what changed, why, and how you verified it.

Dependency updates are handled by Dependabot.

## Releases

Maintainers publish releases following the [release rules](docs/src/content/docs/ja/developer/rules/release.md).

## License

By contributing, you agree that your contributions are licensed under the [MIT License](LICENSE).
