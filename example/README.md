# starlight-diff example

A Starlight site used to verify the local `starlight-diff` workspace package.

## Setup

From the repository root, install workspace dependencies:

```sh
npm install
```

## Development

```sh
npm run dev --workspace example
```

Astro starts in background mode as required by this repository's development setup. Use `npm run astro --workspace example -- dev stop` to stop it.

## Build and preview

```sh
npm run build --workspace example
npm run preview --workspace example
```

## Tests

Run unit tests:

```sh
npm test
```

Build the example and run Playwright against the static preview:

```sh
npm run build:example
npm run test:e2e
```

Playwright starts `astro preview` automatically and checks the title and configured plugin message on the home, guide, and reference pages.
