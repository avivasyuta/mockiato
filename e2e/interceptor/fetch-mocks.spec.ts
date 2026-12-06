import type { HttpMethodType } from '../../src/types';
import { CROSS_ORIGIN, expect, gotoWithMocking, makeMock, ORIGIN, pageFetch, test } from './fixtures';

test.describe('fetch: mocked responses', () => {
  test('returns the mocked body and status instead of hitting the server', async ({ page, store }) => {
    await store.seed({
      mocks: [makeMock({ url: `${ORIGIN}/api/echo/users`, response: '{"users":[1,2]}', responseType: 'json' })],
    });
    await gotoWithMocking(page);

    const res = await pageFetch(page, '/api/echo/users', { readAs: 'json' });

    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.status).toBe(200);
    expect(res.responseOk).toBe(true);
    expect(res.body).toEqual({ users: [1, 2] });
    expect(res.headers['x-served-by']).toBeUndefined();
  });

  for (const status of [201, 400, 401, 403, 404, 418, 500, 502, 503]) {
    test(`returns mocked status ${status}`, async ({ page, store }) => {
      await store.seed({
        mocks: [makeMock({ url: `${ORIGIN}/api/echo/status`, httpStatusCode: status, response: `{"code":${status}}` })],
      });
      await gotoWithMocking(page);

      const res = await pageFetch(page, '/api/echo/status');

      expect(res.ok).toBe(true);
      if (!res.ok) return;
      expect(res.status).toBe(status);
      expect(res.responseOk).toBe(status >= 200 && status < 300);
      expect(res.body).toBe(`{"code":${status}}`);
    });
  }

  test('returns mocked response headers', async ({ page, store }) => {
    await store.seed({
      mocks: [
        makeMock({
          url: `${ORIGIN}/api/echo/headers`,
          response: '{}',
          responseHeaders: [
            { id: 'h1', key: 'X-Custom-Header', value: 'mocked-value' },
            { id: 'h2', key: 'Content-Type', value: 'application/json' },
            { id: 'h3', key: 'Cache-Control', value: 'no-cache' },
          ],
        }),
      ],
    });
    await gotoWithMocking(page);

    const res = await pageFetch(page, '/api/echo/headers');

    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.headers['x-custom-header']).toBe('mocked-value');
    expect(res.headers['content-type']).toBe('application/json');
    expect(res.headers['cache-control']).toBe('no-cache');
  });

  test('defaults Content-Type to text/plain when the mock defines none (even for JSON mocks)', async ({
    page,
    store,
  }) => {
    // Pins current behaviour: the mock's responseType is NOT turned into a Content-Type header.
    await store.seed({
      mocks: [makeMock({ url: `${ORIGIN}/api/echo/ct`, response: '{"a":1}', responseType: 'json' })],
    });
    await gotoWithMocking(page);

    const res = await pageFetch(page, '/api/echo/ct');

    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.headers['content-type']).toBe('text/plain;charset=UTF-8');
  });

  test('returns an empty body for a mock without a response', async ({ page, store }) => {
    await store.seed({
      mocks: [makeMock({ url: `${ORIGIN}/api/echo/empty`, response: undefined, responseType: 'none' })],
    });
    await gotoWithMocking(page);

    const res = await pageFetch(page, '/api/echo/empty');

    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.status).toBe(200);
    expect(res.body).toBe('');
  });

  test('preserves non-ASCII text in the mocked body', async ({ page, store }) => {
    const text = '{"greeting":"Привет, 世界 👋"}';
    await store.seed({ mocks: [makeMock({ url: `${ORIGIN}/api/echo/unicode`, response: text })] });
    await gotoWithMocking(page);

    const res = await pageFetch(page, '/api/echo/unicode');

    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.body).toBe(text);
  });

  test('serves a large mocked body intact', async ({ page, store }) => {
    const big = JSON.stringify({ items: Array.from({ length: 20_000 }, (_, i) => ({ id: i, name: `item-${i}` })) });
    await store.seed({ mocks: [makeMock({ url: `${ORIGIN}/api/echo/big`, response: big })] });
    await gotoWithMocking(page);

    const res = await pageFetch(page, '/api/echo/big');

    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect((res.body as string).length).toBe(big.length);
    expect(res.body).toBe(big);
  });

  test('can be read via json(), arrayBuffer() and blob(), and cloned', async ({ page, store }) => {
    await store.seed({ mocks: [makeMock({ url: `${ORIGIN}/api/echo/read`, response: '{"x":42}' })] });
    await gotoWithMocking(page);

    const asJson = await pageFetch(page, '/api/echo/read', { readAs: 'json' });
    const asBuffer = await pageFetch(page, '/api/echo/read', { readAs: 'arrayBuffer' });
    const asBlob = await pageFetch(page, '/api/echo/read', { readAs: 'blob' });

    expect(asJson.ok && asJson.body).toEqual({ x: 42 });
    expect(asJson.ok && asJson.cloneBody).toBe('{"x":42}');
    expect(asJson.ok && asJson.bodyUsedAfterRead).toBe(true);
    expect(asBuffer.ok && asBuffer.body).toEqual(Array.from(new TextEncoder().encode('{"x":42}')));
    expect(asBlob.ok && (asBlob.body as { text: string }).text).toBe('{"x":42}');
  });

  test('waits for the mock delay before responding', async ({ page, store }) => {
    await store.seed({ mocks: [makeMock({ url: `${ORIGIN}/api/echo/delayed`, response: 'late', delay: 800 })] });
    await gotoWithMocking(page);

    const res = await pageFetch(page, '/api/echo/delayed');

    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.body).toBe('late');
    expect(res.elapsedMs).toBeGreaterThanOrEqual(750);
  });

  test('handles many concurrent mocked requests, each getting its own mock', async ({ page, store }) => {
    const names = Array.from({ length: 25 }, (_, i) => `concurrent-${String.fromCharCode(97 + i)}`);
    await store.seed({
      mocks: names.map((name) => makeMock({ url: `${ORIGIN}/api/echo/${name}/`, response: name })),
    });
    await gotoWithMocking(page);

    const bodies = await page.evaluate(
      (list) => Promise.all(list.map((name) => fetch(`/api/echo/${name}/`).then((r) => r.text()))),
      names,
    );

    expect(bodies).toEqual(names);
  });
});

test.describe('fetch: which requests a mock matches', () => {
  test('matches by URL prefix, including query strings and deeper paths', async ({ page, store }) => {
    await store.seed({ mocks: [makeMock({ url: `${ORIGIN}/api/echo/prefix`, response: 'mocked' })] });
    await gotoWithMocking(page);

    const exact = await pageFetch(page, '/api/echo/prefix');
    const withQuery = await pageFetch(page, '/api/echo/prefix?page=2&sort=asc');
    const deeper = await pageFetch(page, '/api/echo/prefix/123/details');

    expect(exact.ok && exact.body).toBe('mocked');
    expect(withQuery.ok && withQuery.body).toBe('mocked');
    expect(deeper.ok && deeper.body).toBe('mocked');
  });

  test('does not match a different path', async ({ page, store }) => {
    await store.seed({ mocks: [makeMock({ url: `${ORIGIN}/api/echo/prefix`, response: 'mocked' })] });
    await gotoWithMocking(page);

    const res = await pageFetch(page, '/api/echo/other', { readAs: 'json' });

    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.headers['x-served-by']).toBe('e2e-server');
    expect((res.body as { path: string }).path).toBe('/api/echo/other');
  });

  test('a mock URL without an origin matches requests to the page origin', async ({ page, store }) => {
    await store.seed({ mocks: [makeMock({ url: '/api/echo/relative', response: 'relative-mocked' })] });
    await gotoWithMocking(page);

    const relative = await pageFetch(page, '/api/echo/relative');
    const absolute = await pageFetch(page, `${ORIGIN}/api/echo/relative`);

    expect(relative.ok && relative.body).toBe('relative-mocked');
    expect(absolute.ok && absolute.body).toBe('relative-mocked');
  });

  test('a mock URL without an origin does not match the same path on another origin', async ({ page, store }) => {
    await store.seed({ mocks: [makeMock({ url: '/api/echo/relative', response: 'relative-mocked' })] });
    await gotoWithMocking(page);

    const res = await pageFetch(page, `${CROSS_ORIGIN}/api/echo/relative`);

    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.headers['x-served-by']).toBe('e2e-server');
  });

  test('mocks cross-origin requests by absolute URL', async ({ page, store }) => {
    await store.seed({ mocks: [makeMock({ url: `${CROSS_ORIGIN}/api/echo/cross`, response: 'cross-mocked' })] });
    await gotoWithMocking(page);

    const res = await pageFetch(page, `${CROSS_ORIGIN}/api/echo/cross`);

    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.body).toBe('cross-mocked');
  });

  test('mocks requests to a host that does not exist', async ({ page, store }) => {
    // A mock must answer without the request ever touching the network.
    await store.seed({
      mocks: [makeMock({ url: 'https://does-not-exist.mockiato.invalid/api', response: 'offline-mocked' })],
    });
    await gotoWithMocking(page);

    const res = await pageFetch(page, 'https://does-not-exist.mockiato.invalid/api/data');

    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.body).toBe('offline-mocked');
  });

  test('matches a regexp mock', async ({ page, store }) => {
    await store.seed({
      mocks: [makeMock({ url: '/api/echo/items/\\d+$', urlType: 'regexp', response: 'regexp-mocked' })],
    });
    await gotoWithMocking(page);

    const hit = await pageFetch(page, '/api/echo/items/42');
    const miss = await pageFetch(page, '/api/echo/items/abc');

    expect(hit.ok && hit.body).toBe('regexp-mocked');
    expect(miss.ok && miss.headers['x-served-by']).toBe('e2e-server');
  });

  test('a regexp mock is tested against the full request URL', async ({ page, store }) => {
    await store.seed({
      mocks: [makeMock({ url: `^http://localhost:\\d+/api/echo/anchored$`, urlType: 'regexp', response: 'anchored' })],
    });
    await gotoWithMocking(page);

    const res = await pageFetch(page, '/api/echo/anchored');

    expect(res.ok && res.body).toBe('anchored');
  });

  const methods: HttpMethodType[] = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'] as HttpMethodType[];
  for (const method of methods) {
    test(`matches only the configured HTTP method (${method})`, async ({ page, store }) => {
      await store.seed({
        mocks: [makeMock({ url: `${ORIGIN}/api/echo/method`, httpMethod: method, response: `mocked-${method}` })],
      });
      await gotoWithMocking(page);

      for (const m of methods) {
        const res = await pageFetch(page, '/api/echo/method', {
          method: m,
          body: m === 'GET' ? undefined : { kind: 'text', value: 'x' },
        });
        expect(res.ok, `${m} request failed`).toBe(true);
        if (!res.ok) continue;
        if (m === method) expect(res.body, `${m} should be mocked`).toBe(`mocked-${method}`);
        else expect(res.headers['x-served-by'], `${m} should reach the server`).toBe('e2e-server');
      }
    });
  }

  test('matches a lowercase method passed to fetch', async ({ page, store }) => {
    await store.seed({
      mocks: [makeMock({ url: `${ORIGIN}/api/echo/lower`, httpMethod: 'POST' as HttpMethodType, response: 'lower' })],
    });
    await gotoWithMocking(page);

    const res = await pageFetch(page, '/api/echo/lower', { method: 'post', body: { kind: 'text', value: '1' } });

    expect(res.ok && res.body).toBe('lower');
  });

  test('ignores inactive mocks', async ({ page, store }) => {
    await store.seed({
      mocks: [makeMock({ url: `${ORIGIN}/api/echo/inactive`, response: 'should-not-see', isActive: false })],
    });
    await gotoWithMocking(page);

    const res = await pageFetch(page, '/api/echo/inactive');

    expect(res.ok && res.headers['x-served-by']).toBe('e2e-server');
  });

  test('the first matching mock in the list wins', async ({ page, store }) => {
    await store.seed({
      mocks: [
        makeMock({ url: `${ORIGIN}/api/echo/order`, response: 'first' }),
        makeMock({ url: `${ORIGIN}/api/echo/order/specific`, response: 'second' }),
      ],
    });
    await gotoWithMocking(page);

    const res = await pageFetch(page, '/api/echo/order/specific');

    expect(res.ok && res.body).toBe('first');
  });

  test('works when fetch is called with a Request object', async ({ page, store }) => {
    await store.seed({
      mocks: [makeMock({ url: `${ORIGIN}/api/echo/reqobj`, httpMethod: 'POST' as HttpMethodType, response: 'obj' })],
    });
    await gotoWithMocking(page);

    const res = await pageFetch(page, '/api/echo/reqobj', {
      method: 'POST',
      body: { kind: 'json', value: { a: 1 } },
      asRequestObject: true,
    });

    expect(res.ok && res.body).toBe('obj');
  });

  test('works when fetch is called with a URL object', async ({ page, store }) => {
    await store.seed({ mocks: [makeMock({ url: `${ORIGIN}/api/echo/urlobj`, response: 'url-object' })] });
    await gotoWithMocking(page);

    const body = await page.evaluate(() =>
      fetch(new URL('/api/echo/urlobj', window.location.href)).then((r) => r.text()),
    );

    expect(body).toBe('url-object');
  });

  test('picks up mock changes without reloading the page', async ({ page, store }) => {
    await store.seed({ mocks: [makeMock({ id: 'live', url: `${ORIGIN}/api/echo/live`, response: 'v1' })] });
    await gotoWithMocking(page);

    const before = await pageFetch(page, '/api/echo/live');
    const current = await store.read();
    await store.patch({
      mocks: current.mocks.map((m) => (m.id === 'live' ? { ...m, response: 'v2' } : m)),
    });
    const after = await pageFetch(page, '/api/echo/live');
    await store.patch({ mocks: current.mocks.map((m) => (m.id === 'live' ? { ...m, isActive: false } : m)) });
    const disabled = await pageFetch(page, '/api/echo/live');

    expect(before.ok && before.body).toBe('v1');
    expect(after.ok && after.body).toBe('v2');
    expect(disabled.ok && disabled.headers['x-served-by']).toBe('e2e-server');
  });
});

test.describe('fetch: abort', () => {
  test('aborting a request before a delayed mock responds rejects with AbortError', async ({ page, store }) => {
    await store.seed({ mocks: [makeMock({ url: `${ORIGIN}/api/echo/abort`, response: 'late', delay: 1500 })] });
    await gotoWithMocking(page);

    const res = await pageFetch(page, '/api/echo/abort', { abortAfterMs: 200 });

    expect(res.ok).toBe(false);
    if (res.ok) return;
    expect(res.errorName).toBe('AbortError');
  });

  test('aborting a passthrough request rejects with AbortError', async ({ page, store }) => {
    await store.seed();
    await gotoWithMocking(page);

    const res = await pageFetch(page, '/api/slow?ms=2000', { abortAfterMs: 200 });

    expect(res.ok).toBe(false);
    if (res.ok) return;
    expect(res.errorName).toBe('AbortError');
  });
});
