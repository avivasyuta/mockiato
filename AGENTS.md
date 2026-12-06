# Agent instructions

## Project

Mockiato is a Chrome MV3 extension for mocking API responses and adding request headers from a DevTools panel. The UI is built with React 19, Mantine 9 and Vite.

How a request flows through the extension:

1. `src/scripts/mockiato.ts` runs in the page's MAIN world at `document_start`. It hooks `fetch` and XHR through `@mswjs/interceptors`. MAIN-world scripts have no `chrome.*`, so it talks to the content script with `window.postMessage`.
2. `src/scripts/contentScript.ts` runs in the ISOLATED world. It picks the matching mock and headers, and shows the on-page badge and toast (`src/services/status.ts`, `src/services/alert.ts`).
3. `src/scripts/background.ts` owns the store in `chrome.storage`. Writes go through its lock.

The other entry points are `devtools.ts` (the panel) and `popup.ts`. Each entry point has its own Vite config in `config/`.

Other folders:

- `src/pages`: the panel's pages (Mocks, Headers, Logs, Network, Settings).
- `src/utils`: logic such as URL matching and the store.

## Commands

| Command             | What it does                                                                        |
| ------------------- | ----------------------------------------------------------------------------------- |
| `npm run build`     | Build everything into `dist/`. The e2e tests run against `dist/`, so build first.   |
| `npm test`          | Unit tests (Vitest, `__specs__` folders).                                           |
| `npm run test:e2e`  | Playwright tests.                                                                   |
| `npm run lint`      | ESLint and Stylelint.                                                               |
| `npm run typecheck` | TypeScript type check.                                                              |

About the e2e tests:

- `e2e/interceptor/` loads the real unpacked extension. Run any change to interception through it.
- The tests need port 3000, plus 3100 for the suite's own server.

## Conventions

- Commit messages follow `.github/commit-message-instructions.md`, which uses Conventional Commits.
- `@mswjs/interceptors` is pinned to an exact version. Upgrades have broken mocks before, so run the full e2e suite after every upgrade.

## Landing docs

The user docs live in `../mockiato-landing`. After every user-facing change, check whether they need an update too. That includes behaviour, what can be intercepted, UI, settings, `minimum_chrome_version` and dependency upgrades.

- Docs pages: `src/content/docs/{en,ru}/*.mdx`. The ones most likely to change are `getting-started` and `url-matching`.
- Landing page text: `src/i18n/landing/{en,ru}.ts`.
- Update EN and RU together. Release the docs changes together with the extension release.
