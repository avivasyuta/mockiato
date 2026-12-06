import path from 'path';
import { test as base, BrowserContext, chromium, expect, Page, Worker } from '@playwright/test';

import type { HttpMethodType, THeader, THeadersProfile, TMock, TStore, TStoreSettings } from '../../src/types';

/**
 * Fixtures for the interceptor suite.
 *
 * Unlike the older specs in e2e/*.spec.ts (which load dist/*.js into a plain page with a
 * stubbed `chrome`), these run the REAL unpacked extension from dist/ in Chromium: the real
 * manifest decides how/when scripts get into the page, the real background worker owns the
 * store, and the real chrome.storage is used. That is deliberate — the point of the suite is
 * to catch regressions in exactly those moving parts (script injection timing, the
 * interceptor library, page <-> content script messaging), so nothing there is stubbed.
 *
 * Specs talk to the page only through public browser APIs (fetch / XMLHttpRequest) and
 * assert on what the page observes, never on interceptor internals, so the suite stays valid
 * if the interceptor implementation is swapped.
 */

export const PORT = Number(process.env.E2E_SERVER_PORT ?? 3100);
export const HOST = `localhost:${PORT}`;
export const ORIGIN = `http://${HOST}`;
/** Same server, different origin — for cross-origin requests from pages on ORIGIN. */
export const CROSS_ORIGIN = `http://127.0.0.1:${PORT}`;

export const BLANK_PAGE = '/e2e/interceptor/pages/blank.html';

/**
 * Behaviour the suite expects but the current implementation gets wrong. Specs mark these with
 * `test.fail(..., KNOWN_BUGS.x)`: the run stays green while the bug exists and turns red the
 * moment it is fixed, so the marker has to be removed together with the fix.
 */
export const KNOWN_BUGS = {
  xhrDelayedMockIgnoresTimeout:
    'an XHR mock with a delay ignores xhr.timeout: load fires with the mocked body instead of timeout. ' +
    'The delay runs inside our request listener, before @mswjs/interceptors starts its response phase.',
} as const;

const PROBE_PATH = '/api/__mockiato_probe';
const PROBE_BODY = 'mockiato-probe-ok';

let mockCounter = 0;

/** A mock with sensible defaults; override what the test cares about. */
export const makeMock = (overrides: Partial<TMock> & Pick<TMock, 'url'>): TMock => ({
  id: `mock-${++mockCounter}`,
  urlType: 'url',
  httpMethod: 'GET' as HttpMethodType,
  httpStatusCode: 200,
  delay: 0,
  response: '',
  responseType: 'text',
  responseHeaders: [],
  isActive: true,
  ...overrides,
});

export const makeHeader = (overrides: Partial<THeader> & Pick<THeader, 'key' | 'value'>): THeader => ({
  id: `header-${++mockCounter}`,
  type: 'request',
  isActive: true,
  ...overrides,
});

export const makeProfile = (headers: THeader[], overrides: Partial<THeadersProfile> = {}): THeadersProfile => ({
  id: `profile-${++mockCounter}`,
  name: 'E2E profile',
  status: 'enabled',
  lastActive: true,
  headers,
  ...overrides,
});

const probeMock = (): TMock => makeMock({ id: 'mockiato-probe', url: `${ORIGIN}${PROBE_PATH}`, response: PROBE_BODY });

export type SeedOptions = {
  mocks?: TMock[];
  headersProfiles?: Record<string, THeadersProfile>;
  settings?: Partial<TStoreSettings>;
  /** Whether mocking is on for the test origin. Defaults to true. */
  hostEnabled?: boolean;
};

export type StoreApi = {
  /** Replaces the whole extension store. Call before navigating. */
  seed: (options?: SeedOptions) => Promise<void>;
  read: () => Promise<TStore>;
  /** Shallow-merges into the current store, as the UI would when the user edits something. */
  patch: (patch: Partial<TStore>) => Promise<void>;
  patchSettings: (patch: Partial<TStoreSettings>) => Promise<void>;
};

type WorkerFixtures = {
  extensionContext: BrowserContext;
  extensionWorker: Worker;
  controlPage: Page;
};

type TestFixtures = {
  store: StoreApi;
};

const getWorker = async (context: BrowserContext): Promise<Worker> => {
  const [existing] = context.serviceWorkers();
  return existing ?? context.waitForEvent('serviceworker');
};

export const test = base.extend<TestFixtures, WorkerFixtures>({
  extensionContext: [
    // eslint-disable-next-line no-empty-pattern
    async ({}, provide) => {
      const extensionPath = path.join(process.cwd(), 'dist');
      const context = await chromium.launchPersistentContext('', {
        // The bundled Chromium (not branded Chrome, which ignores --load-extension) is
        // required for unpacked extensions; its new headless mode supports them.
        channel: 'chromium',
        headless: !process.env.HEADED,
        args: [`--disable-extensions-except=${extensionPath}`, `--load-extension=${extensionPath}`],
      });
      await provide(context);
      await context.close();
    },
    { scope: 'worker' },
  ],

  extensionWorker: [
    async ({ extensionContext }, provide) => {
      await provide(await getWorker(extensionContext));
    },
    { scope: 'worker' },
  ],

  // Every test gets its own tab in the shared extension context.
  page: async ({ extensionContext }, provide) => {
    const page = await extensionContext.newPage();
    await provide(page);
    await page.close();
  },

  controlPage: [
    async ({ extensionContext, extensionWorker }, provide) => {
      // An extension page (so it has chrome.runtime / chrome.storage) used to drive the store.
      // devtools.html is the most inert one: opened as a tab it only logs that chrome.devtools
      // is missing. Writes go through chrome.runtime.sendMessage -> background, i.e. through the
      // same lock the real UI and content scripts use. Writing chrome.storage directly from the
      // test would race the background's read-modify-write log appends and lose data.
      const extensionId = new URL(extensionWorker.url()).host;
      const page = await extensionContext.newPage();
      await page.goto(`chrome-extension://${extensionId}/devtools.html`);
      await provide(page);
      await page.close();
    },
    { scope: 'worker' },
  ],

  store: async ({ controlPage }, provide) => {
    const setValue = (key: keyof TStore, value: unknown) =>
      controlPage.evaluate(
        async ({ k, v }) => {
          const response = (await chrome.runtime.sendMessage({ type: 'store/setValue', key: k, value: v })) as {
            ok: boolean;
            error?: string;
          };
          if (!response?.ok) throw new Error(`store/setValue ${k} failed: ${response?.error}`);
        },
        { k: key, v: value },
      );

    const read = () =>
      controlPage.evaluate(async () => {
        const result = await chrome.storage.local.get('mockiato_store');
        return result.mockiato_store as TStore;
      });

    const api: StoreApi = {
      seed: async (options = {}) => {
        const { mocks = [], headersProfiles = {}, settings = {}, hostEnabled = true } = options;
        // Settings first: the moment mocks land, an open page could start using them.
        await setValue('settings', {
          showNotifications: false,
          showActiveStatus: false,
          enabledHosts: hostEnabled ? { [HOST]: true } : {},
          disabledHosts: hostEnabled ? {} : { [HOST]: true },
          showMobileNavBar: false,
          commentDisplayMode: 'tooltip',
          displayHttpMethodInline: false,
          displayResponseStatusCodeInline: true,
          expandableMockDetails: true,
          collapseMockActions: false,
          ...settings,
        });
        await setValue('headersProfiles', headersProfiles);
        await setValue('mockGroups', []);
        await setValue('mocks', [probeMock(), ...mocks]);
        await setValue('network', []);
        await setValue('logs', []);
      },
      read,
      patch: async (patch) => {
        for (const [key, value] of Object.entries(patch)) {
          await setValue(key as keyof TStore, value);
        }
      },
      patchSettings: async (patch) => {
        const current = await read();
        await setValue('settings', { ...current.settings, ...patch });
      },
    };

    await api.seed();
    await provide(api);
  },
});

export { expect };

/**
 * Opens a page on the test origin and waits until mocking is live in it, by polling a
 * dedicated probe mock until it answers. Black-box on purpose: it does not care how the
 * interceptor gets into the page.
 */
export const gotoWithMocking = async (page: Page, pagePath = BLANK_PAGE) => {
  await page.goto(`${ORIGIN}${pagePath}`);
  await expect
    .poll(
      () =>
        page.evaluate(async (probe) => {
          try {
            const response = await fetch(probe);
            return await response.text();
          } catch (error) {
            return String(error);
          }
        }, PROBE_PATH),
      { timeout: 10_000, message: 'interceptor never became active on the page' },
    )
    .toBe(PROBE_BODY);
};

/** Opens a page where mocking is expected to stay OFF; gives the extension time to (not) act. */
export const gotoWithoutMocking = async (page: Page, pagePath = BLANK_PAGE) => {
  await page.goto(`${ORIGIN}${pagePath}`);
  await page.waitForLoadState('load');
  await page.waitForTimeout(500);
};

/** Waits until the background worker has persisted something matching `predicate`. */
export const waitForStore = async (store: StoreApi, predicate: (s: TStore) => boolean, message?: string) => {
  await expect.poll(async () => predicate(await store.read()), { timeout: 10_000, message }).toBe(true);
};

export const isProbe = (url: string) => url.includes(PROBE_PATH);

// ---------------------------------------------------------------------------------------
// In-page request helpers. They return plain, serialisable snapshots of what the page saw.
// ---------------------------------------------------------------------------------------

export type FetchInit = {
  method?: string;
  headers?: Record<string, string>;
  /** Body kinds that can cross the Playwright boundary; rebuilt in the page. */
  body?:
    | { kind: 'text'; value: string }
    | { kind: 'json'; value: unknown }
    | { kind: 'urlencoded'; value: Record<string, string> }
    | { kind: 'formdata'; value: Record<string, string>; file?: { name: string; content: string; type: string } }
    | { kind: 'blob'; value: string; type: string }
    | { kind: 'bytes'; value: number[] };
  /** Build `new Request(url, init)` and pass that to fetch, instead of (url, init). */
  asRequestObject?: boolean;
  credentials?: RequestCredentials;
  mode?: RequestMode;
  redirect?: RequestRedirect;
  /** Abort via AbortController this many ms after the call. */
  abortAfterMs?: number;
  readAs?: 'text' | 'json' | 'arrayBuffer' | 'blob';
};

export type FetchResult =
  | {
      ok: true;
      status: number;
      statusText: string;
      responseOk: boolean;
      url: string;
      redirected: boolean;
      type: string;
      headers: Record<string, string>;
      body: unknown;
      bodyUsedAfterRead: boolean;
      cloneBody: string;
      elapsedMs: number;
    }
  | { ok: false; errorName: string; errorMessage: string; elapsedMs: number };

export const pageFetch = (page: Page, url: string, init: FetchInit = {}): Promise<FetchResult> =>
  page.evaluate(
    async ({ url: requestUrl, init: options }) => {
      const buildBody = (): BodyInit | undefined => {
        const b = options.body;
        if (!b) return undefined;
        switch (b.kind) {
          case 'text':
            return b.value;
          case 'json':
            return JSON.stringify(b.value);
          case 'urlencoded':
            return new URLSearchParams(b.value);
          case 'formdata': {
            const fd = new FormData();
            Object.entries(b.value).forEach(([k, v]) => fd.append(k, v));
            if (b.file) fd.append('file', new Blob([b.file.content], { type: b.file.type }), b.file.name);
            return fd;
          }
          case 'blob':
            return new Blob([b.value], { type: b.type });
          case 'bytes':
            return new Uint8Array(b.value);
          default:
            return undefined;
        }
      };

      const controller = new AbortController();
      const requestInit: RequestInit = {
        method: options.method,
        headers: options.headers,
        body: buildBody(),
        credentials: options.credentials,
        mode: options.mode,
        redirect: options.redirect,
        signal: controller.signal,
      };

      const started = performance.now();
      if (options.abortAfterMs !== undefined) setTimeout(() => controller.abort(), options.abortAfterMs);

      try {
        const response = options.asRequestObject
          ? await fetch(new Request(requestUrl, requestInit))
          : await fetch(requestUrl, requestInit);

        const clone = response.clone();
        let body: unknown;
        switch (options.readAs ?? 'text') {
          case 'json':
            body = await response.json();
            break;
          case 'arrayBuffer':
            body = Array.from(new Uint8Array(await response.arrayBuffer()));
            break;
          case 'blob': {
            const blob = await response.blob();
            body = { size: blob.size, type: blob.type, text: await blob.text() };
            break;
          }
          default:
            body = await response.text();
        }

        const headers: Record<string, string> = {};
        response.headers.forEach((value, key) => {
          headers[key] = value;
        });

        return {
          ok: true as const,
          status: response.status,
          statusText: response.statusText,
          responseOk: response.ok,
          url: response.url,
          redirected: response.redirected,
          type: response.type,
          headers,
          body,
          bodyUsedAfterRead: response.bodyUsed,
          cloneBody: await clone.text(),
          elapsedMs: performance.now() - started,
        };
      } catch (error) {
        const err = error as Error;
        return {
          ok: false as const,
          errorName: err?.name ?? 'Unknown',
          errorMessage: err?.message ?? String(error),
          elapsedMs: performance.now() - started,
        };
      }
    },
    { url, init },
  );

export type XhrInit = {
  method?: string;
  headers?: Record<string, string>;
  body?: FetchInit['body'];
  responseType?: XMLHttpRequestResponseType;
  withCredentials?: boolean;
  timeoutMs?: number;
  abortAfterMs?: number;
  /** Attach handlers via `onload`-style properties instead of addEventListener. */
  useHandlerProperties?: boolean;
};

export type XhrResult = {
  status: number;
  statusText: string;
  readyState: number;
  responseURL: string;
  responseText: string | null;
  response: unknown;
  allHeaders: string;
  headerLookups: Record<string, string | null>;
  events: string[];
  readyStates: number[];
  elapsedMs: number;
};

export const pageXhr = (
  page: Page,
  url: string,
  init: XhrInit = {},
  headerNames: string[] = ['content-type', 'x-custom-header', 'x-served-by'],
): Promise<XhrResult> =>
  page.evaluate(
    ({ url: requestUrl, init: options, headerNames: names }) =>
      new Promise<XhrResult>((resolve) => {
        const xhr = new XMLHttpRequest();
        const events: string[] = [];
        const readyStates: number[] = [];
        const started = performance.now();

        const buildBody = (): XMLHttpRequestBodyInit | null => {
          const b = options.body;
          if (!b) return null;
          switch (b.kind) {
            case 'text':
              return b.value;
            case 'json':
              return JSON.stringify(b.value);
            case 'urlencoded':
              return new URLSearchParams(b.value);
            case 'formdata': {
              const fd = new FormData();
              Object.entries(b.value).forEach(([k, v]) => fd.append(k, v));
              if (b.file) fd.append('file', new Blob([b.file.content], { type: b.file.type }), b.file.name);
              return fd;
            }
            case 'blob':
              return new Blob([b.value], { type: b.type });
            case 'bytes':
              return new Uint8Array(b.value);
            default:
              return null;
          }
        };

        const snapshot = (): XhrResult => {
          let responseText: string | null = null;
          try {
            responseText = xhr.responseText;
          } catch {
            responseText = null; // throws for non-text responseType
          }

          let response: unknown = xhr.response;
          if (response instanceof ArrayBuffer) response = Array.from(new Uint8Array(response));
          else if (response instanceof Blob) response = { blobSize: response.size, blobType: response.type };
          else if (response instanceof Document) response = { documentTitle: response.title };

          const headerLookups: Record<string, string | null> = {};
          names.forEach((name) => {
            headerLookups[name] = xhr.getResponseHeader(name);
          });

          return {
            status: xhr.status,
            statusText: xhr.statusText,
            readyState: xhr.readyState,
            responseURL: xhr.responseURL,
            responseText,
            response,
            allHeaders: xhr.getAllResponseHeaders(),
            headerLookups,
            events,
            readyStates,
            elapsedMs: performance.now() - started,
          };
        };

        const record = (name: string) => () => {
          events.push(name);
          if (['loadend'].includes(name)) {
            // Give any late events a tick to land, then resolve with the final state.
            setTimeout(() => resolve(snapshot()), 0);
          }
        };

        const eventNames = ['loadstart', 'progress', 'load', 'error', 'abort', 'timeout', 'loadend'];
        if (options.useHandlerProperties) {
          xhr.onreadystatechange = () => readyStates.push(xhr.readyState);
          eventNames.forEach((name) => {
            (xhr as unknown as Record<string, unknown>)[`on${name}`] = record(name);
          });
        } else {
          xhr.addEventListener('readystatechange', () => readyStates.push(xhr.readyState));
          eventNames.forEach((name) => xhr.addEventListener(name, record(name)));
        }

        xhr.open(options.method ?? 'GET', requestUrl);
        if (options.responseType) xhr.responseType = options.responseType;
        if (options.withCredentials) xhr.withCredentials = true;
        if (options.timeoutMs) xhr.timeout = options.timeoutMs;
        Object.entries(options.headers ?? {}).forEach(([k, v]) => xhr.setRequestHeader(k, v));
        xhr.send(buildBody());
        if (options.abortAfterMs !== undefined) setTimeout(() => xhr.abort(), options.abortAfterMs);

        // Safety net so a hung request fails the assertion instead of the whole test timing out.
        setTimeout(() => {
          events.push('__hung__');
          resolve(snapshot());
        }, 8000);
      }),
    { url, init, headerNames },
  );
