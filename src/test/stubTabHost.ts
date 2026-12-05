/**
 * Makes the app run as the DevTools panel inspecting `host`: `useTabHost` (see src/hooks/useTab.ts)
 * resolves the inspected tab's host via `chrome.tabs.query`, and `isStandaloneTab` looks for
 * `chrome.devtools`. Pages that filter by host (Logs, Network) render `null` until it resolves,
 * so tests for them need this stubbed after `setupChromeStorageMock` (which replaces
 * `globalThis.chrome` wholesale).
 */
export const stubTabHost = (host: string): void => {
  const chromeStub = (globalThis as unknown as { chrome: { tabs: unknown; devtools: unknown } }).chrome;

  chromeStub.devtools = { inspectedWindow: {} };
  chromeStub.tabs = {
    query: (_query: unknown, callback: (tabs: { url: string }[]) => void) => {
      callback([{ url: `https://${host}/` }]);
    },
  };
};
