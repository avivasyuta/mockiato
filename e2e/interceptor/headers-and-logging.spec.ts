import type { HttpMethodType } from '../../src/types';
import {
  expect,
  gotoWithMocking,
  isProbe,
  makeHeader,
  makeMock,
  makeProfile,
  ORIGIN,
  pageFetch,
  pageXhr,
  test,
  waitForStore,
} from './fixtures';

type Echo = { headers: Record<string, string> };

test.describe('header profiles: request headers', () => {
  test('adds active request headers to fetch and XHR passthrough requests', async ({ page, store }) => {
    const profile = makeProfile([
      makeHeader({ key: 'X-Profile-Token', value: 'abc123' }),
      makeHeader({ key: 'X-Env', value: 'staging' }),
    ]);
    await store.seed({ headersProfiles: { [profile.id]: profile } });
    await gotoWithMocking(page);

    const viaFetch = await pageFetch(page, '/api/echo/hp', { readAs: 'json' });
    const viaXhr = await pageXhr(page, '/api/echo/hp', { responseType: 'json' });

    expect(viaFetch.ok).toBe(true);
    if (!viaFetch.ok) return;
    expect((viaFetch.body as Echo).headers['x-profile-token']).toBe('abc123');
    expect((viaFetch.body as Echo).headers['x-env']).toBe('staging');
    expect((viaXhr.response as Echo).headers['x-profile-token']).toBe('abc123');
    expect((viaXhr.response as Echo).headers['x-env']).toBe('staging');
  });

  test('a profile header overrides a header of the same name set by the page', async ({ page, store }) => {
    const profile = makeProfile([makeHeader({ key: 'X-Override', value: 'from-profile' })]);
    await store.seed({ headersProfiles: { [profile.id]: profile } });
    await gotoWithMocking(page);

    const res = await pageFetch(page, '/api/echo/override', {
      headers: { 'X-Override': 'from-page', 'X-Untouched': 'page' },
      readAs: 'json',
    });

    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect((res.body as Echo).headers['x-override']).toBe('from-profile');
    expect((res.body as Echo).headers['x-untouched']).toBe('page');
  });

  test('adds headers to requests made with a Request object and with a POST body', async ({ page, store }) => {
    const profile = makeProfile([makeHeader({ key: 'X-Profile-Token', value: 'req-obj' })]);
    await store.seed({ headersProfiles: { [profile.id]: profile } });
    await gotoWithMocking(page);

    const res = await pageFetch(page, '/api/echo/reqobj', {
      method: 'POST',
      body: { kind: 'json', value: { a: 1 } },
      asRequestObject: true,
      readAs: 'json',
    });

    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect((res.body as Echo).headers['x-profile-token']).toBe('req-obj');
  });

  test('skips inactive headers and disabled profiles', async ({ page, store }) => {
    const enabled = makeProfile([
      makeHeader({ key: 'X-Active', value: 'yes' }),
      makeHeader({ key: 'X-Inactive', value: 'no', isActive: false }),
    ]);
    const disabled = makeProfile([makeHeader({ key: 'X-Disabled-Profile', value: 'no' })], { status: 'disabled' });
    await store.seed({ headersProfiles: { [enabled.id]: enabled, [disabled.id]: disabled } });
    await gotoWithMocking(page);

    const res = await pageFetch(page, '/api/echo/skip', { readAs: 'json' });

    expect(res.ok).toBe(true);
    if (!res.ok) return;
    const { headers } = res.body as Echo;
    expect(headers['x-active']).toBe('yes');
    expect(headers['x-inactive']).toBeUndefined();
    expect(headers['x-disabled-profile']).toBeUndefined();
  });

  test('applies a URL/method-scoped header only to matching requests', async ({ page, store }) => {
    const profile = makeProfile([
      makeHeader({
        key: 'X-Scoped',
        value: 'scoped',
        url: `${ORIGIN}/api/echo/scoped`,
        urlType: 'url',
        httpMethod: 'POST' as HttpMethodType,
      }),
    ]);
    await store.seed({ headersProfiles: { [profile.id]: profile } });
    await gotoWithMocking(page);

    const match = await pageFetch(page, '/api/echo/scoped/1', {
      method: 'POST',
      body: { kind: 'text', value: '1' },
      readAs: 'json',
    });
    const wrongMethod = await pageFetch(page, '/api/echo/scoped/1', { readAs: 'json' });
    const wrongUrl = await pageFetch(page, '/api/echo/other', {
      method: 'POST',
      body: { kind: 'text', value: '1' },
      readAs: 'json',
    });

    expect(match.ok && (match.body as Echo).headers['x-scoped']).toBe('scoped');
    expect(wrongMethod.ok && (wrongMethod.body as Echo).headers['x-scoped']).toBeUndefined();
    expect(wrongUrl.ok && (wrongUrl.body as Echo).headers['x-scoped']).toBeUndefined();
  });

  test('ignores response-type headers on requests', async ({ page, store }) => {
    const profile = makeProfile([makeHeader({ key: 'X-Response-Only', value: 'r', type: 'response' })]);
    await store.seed({ headersProfiles: { [profile.id]: profile } });
    await gotoWithMocking(page);

    const res = await pageFetch(page, '/api/echo/resp-only', { readAs: 'json' });

    expect(res.ok && (res.body as Echo).headers['x-response-only']).toBeUndefined();
  });
});

test.describe('logs and network history', () => {
  test('a mocked request is written to logs with the mock that answered it', async ({ page, store }) => {
    const mock = makeMock({ id: 'logged-mock', url: `${ORIGIN}/api/echo/logged`, response: 'logged' });
    await store.seed({ mocks: [mock] });
    await gotoWithMocking(page);

    await pageFetch(page, '/api/echo/logged?x=1');
    await pageXhr(page, '/api/echo/logged?x=2');

    await waitForStore(
      store,
      (s) => s.logs.filter((l) => l.url.includes('/api/echo/logged')).length === 2,
      'expected two log entries for the mocked requests',
    );
    const logs = (await store.read()).logs.filter((l) => l.url.includes('/api/echo/logged'));
    expect(logs.map((l) => l.url).sort()).toEqual(
      [`${ORIGIN}/api/echo/logged?x=1`, `${ORIGIN}/api/echo/logged?x=2`].sort(),
    );
    logs.forEach((log) => {
      expect(log.method).toBe('GET');
      expect(log.host).toBe(new URL(ORIGIN).host);
      expect(log.mock.id).toBe('logged-mock');
      expect(Number.isNaN(Date.parse(log.date))).toBe(false);
    });
  });

  test('a passthrough request is not written to logs', async ({ page, store }) => {
    await store.seed();
    await gotoWithMocking(page);

    await pageFetch(page, '/api/echo/not-logged');
    await page.waitForTimeout(500);

    const logs = (await store.read()).logs.filter((l) => !isProbe(l.url) && l.url.includes('not-logged'));
    expect(logs).toHaveLength(0);
  });

  test('a passthrough request is recorded in network history with its real response', async ({ page, store }) => {
    await store.seed();
    await gotoWithMocking(page);

    await pageFetch(page, '/api/text');

    await waitForStore(store, (s) => s.network.some((e) => e.request.url.endsWith('/api/text')));
    const event = (await store.read()).network.find((e) => e.request.url.endsWith('/api/text'))!;
    expect(event.request.method).toBe('GET');
    expect(event.request.url).toBe(`${ORIGIN}/api/text`);
    expect(event.host).toBe(new URL(ORIGIN).host);
    expect(event.response.httpStatusCode).toBe(200);
    expect(event.response.body).toBe('plain text from server');
    expect(event.response.type).toBe('text');
    expect(event.response.headers.find((h) => h.key === 'x-custom-header')?.value).toBe('from-server');
  });

  test('network history detects JSON bodies and records XHR requests too', async ({ page, store }) => {
    await store.seed();
    await gotoWithMocking(page);

    await pageXhr(page, '/api/status/404');

    await waitForStore(store, (s) => s.network.some((e) => e.request.url.endsWith('/api/status/404')));
    const event = (await store.read()).network.find((e) => e.request.url.endsWith('/api/status/404'))!;
    expect(event.response.httpStatusCode).toBe(404);
    expect(event.response.type).toBe('json');
    expect(JSON.parse(event.response.body!)).toEqual({ status: 404 });
  });

  test('reading the body in the page does not break network recording (and vice versa)', async ({ page, store }) => {
    await store.seed();
    await gotoWithMocking(page);

    const res = await pageFetch(page, '/api/echo/both', { readAs: 'json' });

    expect(res.ok).toBe(true);
    await waitForStore(store, (s) => s.network.some((e) => e.request.url.endsWith('/api/echo/both')));
  });

  test('many concurrent mocked requests are all logged (no lost writes)', async ({ page, store }) => {
    const names = Array.from({ length: 15 }, (_, i) => `burst-${String.fromCharCode(97 + i)}`);
    await store.seed({ mocks: names.map((n) => makeMock({ url: `${ORIGIN}/api/echo/${n}/`, response: n })) });
    await gotoWithMocking(page);

    await page.evaluate((list) => Promise.all(list.map((n) => fetch(`/api/echo/${n}/`).then((r) => r.text()))), names);

    await waitForStore(store, (s) => s.logs.filter((l) => l.url.includes('/api/echo/burst-')).length === names.length);
  });
});
