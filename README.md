<p align="center">
  <img src="public/icons/icon256.png" width="164" height="164" alt="Mockiato logo — mock API requests in Chrome DevTools" />
</p>

<h1 align="center">Mockiato</h1>
<p align="center"><strong>Mock API requests. Simulate real-world conditions. No proxy, no code changes.</strong></p>

<p align="center">
  <a href="https://chromewebstore.google.com/detail/mockiato-mock-api-request/ilbkkhmnmnehcicempfpekgcpneeekao?utm_source=github&utm_medium=referral&utm_campaign=readme"><img src="https://img.shields.io/chrome-web-store/v/ilbkkhmnmnehcicempfpekgcpneeekao.svg?label=version" alt="version" /></a>
  <a href="https://chromewebstore.google.com/detail/mockiato-mock-api-request/ilbkkhmnmnehcicempfpekgcpneeekao?utm_source=github&utm_medium=referral&utm_campaign=readme"><img src="https://raw.githubusercontent.com/avivasyuta/mockiato/badges/chrome-store-rating.svg" alt="Chrome Web Store rating" /></a>
  <img src="https://raw.githubusercontent.com/avivasyuta/mockiato/badges/coverage.svg" alt="Test coverage" />
  <a href="LICENSE"><img src="https://img.shields.io/github/license/avivasyuta/mockiato.svg" alt="MIT License" /></a>
  <a href="https://github.com/sponsors/avivasyuta"><img src="https://img.shields.io/badge/sponsor-%E2%9D%A4-db61a2.svg" alt="Sponsor" /></a>
</p>

<p align="center">
  <a href="https://mockiato.ivasiuta.dev"><strong>Website</strong></a> ·
  <a href="https://mockiato.ivasiuta.dev/docs"><strong>Docs</strong></a> ·
  <a href="https://chromewebstore.google.com/detail/mockiato-mock-api-request/ilbkkhmnmnehcicempfpekgcpneeekao?utm_source=github&utm_medium=referral&utm_campaign=readme"><strong>Chrome Web Store</strong></a>
</p>

Mockiato is a free, open source Chrome extension for **mocking API requests and intercepting HTTP responses directly inside DevTools**: no local proxy, no backend changes, and no code to touch. It's built for developers and QA engineers who need to simulate network conditions, test edge cases, and prototype against APIs that don't exist yet.

With Mockiato you can rewrite response bodies and status codes, add artificial delays, and add or override request headers, all from a visual interface that lives right next to your Network tab.

**Full documentation and guides: [mockiato.ivasiuta.dev/docs](https://mockiato.ivasiuta.dev/docs)**

## Table of Contents

- [Features](#features)
- [Screenshots](#screenshots)
- [Use Cases](#use-cases)
- [Installation](#installation)
- [Getting Started](#getting-started)
- [Comparisons](#comparisons)
- [Privacy Policy](#privacy-policy)
- [Contributing](#contributing)
- [License](#license)
- [Support](#support)
- [Sponsor](#sponsor)

## Features

- **Response Customization**: define the response body, status code (100–599) and response headers for any `fetch` or `XMLHttpRequest` call. Ideal for testing success states, error states, and partial responses.
- **Delay Responses**: introduce artificial latency to simulate slow networks and see how your app handles loading states.
- **Flexible URL Matching**: match by path, full URL or regular expression, plus HTTP method.
- **Mock From a Real Response**: pick a real response on the Network page and turn it into a mock in one click, then change only what you need.
- **Request Headers**: add or override request headers and save them as profiles for different environments (development, staging, production).
- **Organized Mocks**: groups, comments, cloning, and import/export to JSON to share scenarios with your team.
- **Logs**: see every request a mock answered, with the status, headers and body it returned.
- **Per-Site Control**: Mockiato intercepts requests only on the sites where you turn it on and leaves every other page alone.
- **DevTools or a Full Tab**: work in the Mockiato tab inside Chrome DevTools, or open the same app in its own browser tab from the toolbar popup.

## Screenshots

<p align="center">
  <img src="./public/screenshots/mocks.png" width="49%" alt="Mockiato DevTools panel — list of API mocks" />
  <img src="./public/screenshots/create-mock.png" width="49%" alt="Mockiato mock editor — response body, status code and delay" />
</p>
<p align="center">
  <img src="./public/screenshots/headers.png" width="49%" alt="Mockiato header profiles for different environments" />
  <img src="./public/screenshots/network.png" width="49%" alt="Mockiato live request log" />
</p>

## Use Cases

- **[Mock an error response](https://mockiato.ivasiuta.dev/docs/mock-error-response)**: return a `500`, `404` or any status code to see how your UI handles failures.
- **[Simulate a slow API](https://mockiato.ivasiuta.dev/docs/simulate-slow-api)**: delay a response to test spinners, skeletons and timeouts.
- **[Mock a cross-origin API](https://mockiato.ivasiuta.dev/docs/mock-cross-origin-api)**: answer requests to another domain without CORS errors.
- **[Add or override request headers](https://mockiato.ivasiuta.dev/docs/add-request-headers)**: auth tokens, feature flags, locales, switched per environment in one click.
- **Prototype against a missing API**: mock success, error or empty payloads before the backend ships.

## Installation

1. Open [Mockiato in the Chrome Web Store](https://chromewebstore.google.com/detail/mockiato-mock-api-request/ilbkkhmnmnehcicempfpekgcpneeekao?utm_source=github&utm_medium=referral&utm_campaign=readme).
2. Click **Add to Chrome**.

It also works in other Chromium browsers that install from the Chrome Web Store, such as Edge.

## Getting Started

1. **Open Mockiato**: open DevTools with `F12` (or `Cmd` + `Option` + `I` on a Mac) and switch to the **Mockiato** tab. If DevTools is narrow, it may be hidden behind the `»` button.
2. **Turn Mockiato on for your site**: it's off everywhere until you turn it on, per host (`localhost:3000` and `localhost:5173` are separate). Saving your first mock on a site turns it on automatically, or use the switch in the toolbar popup.
3. **Create a mock**: on the **Mocks** page, click **Add Mock** and set the URL, method, status code, response body and, optionally, a delay and headers.
4. **Trigger the request**: reload the page or do whatever sends the request. Check the **Logs** page to see that the mock fired.

Step-by-step guide with screenshots: [Getting started with Mockiato](https://mockiato.ivasiuta.dev/docs/getting-started). Details on how URLs are matched: [How Mockiato matches requests](https://mockiato.ivasiuta.dev/docs/url-matching).

## Comparisons

- [Mockiato vs Requestly](https://mockiato.ivasiuta.dev/docs/mockiato-vs-requestly)
- [Mockiato vs Tweak](https://mockiato.ivasiuta.dev/docs/mockiato-vs-tweak)
- [Mockiato vs Mokku](https://mockiato.ivasiuta.dev/docs/mockiato-vs-mokku)

## Privacy Policy

Mockiato respects your privacy. It does not collect or ask for any personal information. All mocks and settings are stored locally in your browser's storage, so your configurations stay private to your machine.

## Contributing

Contributions are welcome! To report a bug, suggest a feature, or contribute code, open an [issue](https://github.com/avivasyuta/mockiato/issues) or submit a pull request. See [CONTRIBUTING.md](CONTRIBUTING.md) for details.

## License

Mockiato is open source software licensed under the [MIT License](LICENSE).

## Support

If something doesn't work, check [If a mock doesn't fire](https://mockiato.ivasiuta.dev/docs/getting-started#if-a-mock-doesnt-fire) first. For bugs, questions and suggestions, open an [issue](https://github.com/avivasyuta/mockiato/issues).

## Sponsor

Mockiato is free and maintained in my spare time. If it saves you time, consider [sponsoring me on GitHub](https://github.com/sponsors/avivasyuta) to support ongoing development.

---

<p align="center">
  <a href="https://chromewebstore.google.com/detail/mockiato-mock-api-request/ilbkkhmnmnehcicempfpekgcpneeekao?utm_source=github&utm_medium=referral&utm_campaign=readme"><strong>Install from the Chrome Web Store</strong></a> ·
  <a href="https://mockiato.ivasiuta.dev"><strong>Visit the website</strong></a>
</p>
