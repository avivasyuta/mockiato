import type { HttpMethodType } from '../../src/types';
import { CROSS_ORIGIN, expect, gotoWithMocking, KNOWN_BUGS, makeMock, ORIGIN, pageXhr, test } from './fixtures';

test.describe('XMLHttpRequest: mocked responses', () => {
  test('returns the mocked body and status', async ({ page, store }) => {
    await store.seed({ mocks: [makeMock({ url: `${ORIGIN}/api/echo/xhr`, response: '{"from":"mock"}' })] });
    await gotoWithMocking(page);

    const res = await pageXhr(page, '/api/echo/xhr');

    expect(res.events).not.toContain('__hung__');
    expect(res.status).toBe(200);
    expect(res.readyState).toBe(4);
    expect(res.responseText).toBe('{"from":"mock"}');
    expect(res.headerLookups['x-served-by']).toBeNull();
  });

  for (const status of [201, 404, 500]) {
    test(`returns mocked status ${status}`, async ({ page, store }) => {
      await store.seed({
        mocks: [makeMock({ url: `${ORIGIN}/api/echo/xhr-status`, httpStatusCode: status, response: 'x' })],
      });
      await gotoWithMocking(page);

      const res = await pageXhr(page, '/api/echo/xhr-status');

      expect(res.status).toBe(status);
      expect(res.responseText).toBe('x');
      // A 4xx/5xx is still a successful transport: load fires, error does not.
      expect(res.events).toContain('load');
      expect(res.events).not.toContain('error');
    });
  }

  test('fires the standard event sequence for a mocked response', async ({ page, store }) => {
    await store.seed({ mocks: [makeMock({ url: `${ORIGIN}/api/echo/xhr-events`, response: 'ok' })] });
    await gotoWithMocking(page);

    const res = await pageXhr(page, '/api/echo/xhr-events');

    expect(res.events[0]).toBe('loadstart');
    expect(res.events).toContain('load');
    expect(res.events[res.events.length - 1]).toBe('loadend');
    expect(res.events.indexOf('load')).toBeLessThan(res.events.indexOf('loadend'));
    expect(res.events).not.toContain('error');
    // OPENED -> ... -> DONE; DONE must be last and reported once.
    expect(res.readyStates[0]).toBe(1);
    expect(res.readyStates[res.readyStates.length - 1]).toBe(4);
    expect(res.readyStates.filter((s) => s === 4)).toHaveLength(1);
  });

  test('works with on* handler properties (not only addEventListener)', async ({ page, store }) => {
    await store.seed({ mocks: [makeMock({ url: `${ORIGIN}/api/echo/xhr-props`, response: 'props' })] });
    await gotoWithMocking(page);

    const res = await pageXhr(page, '/api/echo/xhr-props', { useHandlerProperties: true });

    expect(res.responseText).toBe('props');
    expect(res.events).toContain('load');
    expect(res.events).toContain('loadend');
    expect(res.readyStates).toContain(4);
  });

  test('returns mocked response headers via getResponseHeader and getAllResponseHeaders', async ({ page, store }) => {
    await store.seed({
      mocks: [
        makeMock({
          url: `${ORIGIN}/api/echo/xhr-headers`,
          response: '{}',
          responseHeaders: [
            { id: 'h1', key: 'X-Custom-Header', value: 'xhr-mocked' },
            { id: 'h2', key: 'Content-Type', value: 'application/json' },
          ],
        }),
      ],
    });
    await gotoWithMocking(page);

    const res = await pageXhr(page, '/api/echo/xhr-headers');

    expect(res.headerLookups['x-custom-header']).toBe('xhr-mocked');
    expect(res.headerLookups['content-type']).toBe('application/json');
    expect(res.allHeaders.toLowerCase()).toContain('x-custom-header: xhr-mocked');
  });

  test('supports responseType "json"', async ({ page, store }) => {
    await store.seed({
      mocks: [makeMock({ url: `${ORIGIN}/api/echo/xhr-json`, response: '{"list":[1,2,3]}' })],
    });
    await gotoWithMocking(page);

    const res = await pageXhr(page, '/api/echo/xhr-json', { responseType: 'json' });

    expect(res.response).toEqual({ list: [1, 2, 3] });
  });

  test('supports responseType "arraybuffer"', async ({ page, store }) => {
    await store.seed({ mocks: [makeMock({ url: `${ORIGIN}/api/echo/xhr-ab`, response: 'abc' })] });
    await gotoWithMocking(page);

    const res = await pageXhr(page, '/api/echo/xhr-ab', { responseType: 'arraybuffer' });

    expect(res.response).toEqual([97, 98, 99]);
  });

  test('supports responseType "blob"', async ({ page, store }) => {
    await store.seed({ mocks: [makeMock({ url: `${ORIGIN}/api/echo/xhr-blob`, response: 'abcd' })] });
    await gotoWithMocking(page);

    const res = await pageXhr(page, '/api/echo/xhr-blob', { responseType: 'blob' });

    expect((res.response as { blobSize: number }).blobSize).toBe(4);
  });

  test('supports responseType "text" and preserves non-ASCII', async ({ page, store }) => {
    const text = 'Привет, 世界 👋';
    await store.seed({ mocks: [makeMock({ url: `${ORIGIN}/api/echo/xhr-text`, response: text })] });
    await gotoWithMocking(page);

    const res = await pageXhr(page, '/api/echo/xhr-text', { responseType: 'text' });

    expect(res.responseText).toBe(text);
  });

  test('waits for the mock delay', async ({ page, store }) => {
    await store.seed({ mocks: [makeMock({ url: `${ORIGIN}/api/echo/xhr-delay`, response: 'late', delay: 800 })] });
    await gotoWithMocking(page);

    const res = await pageXhr(page, '/api/echo/xhr-delay');

    expect(res.responseText).toBe('late');
    expect(res.elapsedMs).toBeGreaterThanOrEqual(750);
  });

  test('matches only the configured method', async ({ page, store }) => {
    await store.seed({
      mocks: [makeMock({ url: `${ORIGIN}/api/echo/xhr-method`, httpMethod: 'PUT' as HttpMethodType, response: 'put' })],
    });
    await gotoWithMocking(page);

    const put = await pageXhr(page, '/api/echo/xhr-method', { method: 'PUT', body: { kind: 'text', value: '1' } });
    const get = await pageXhr(page, '/api/echo/xhr-method');

    expect(put.responseText).toBe('put');
    expect(get.headerLookups['x-served-by']).toBe('e2e-server');
  });

  test('matches a regexp mock', async ({ page, store }) => {
    await store.seed({
      mocks: [makeMock({ url: '/api/echo/xhr-re/\\d+', urlType: 'regexp', response: 'xhr-regexp' })],
    });
    await gotoWithMocking(page);

    const res = await pageXhr(page, '/api/echo/xhr-re/7');

    expect(res.responseText).toBe('xhr-regexp');
  });

  test('mocks cross-origin requests, including withCredentials ones', async ({ page, store }) => {
    await store.seed({ mocks: [makeMock({ url: `${CROSS_ORIGIN}/api/echo/xhr-cross`, response: 'cross' })] });
    await gotoWithMocking(page);

    const plain = await pageXhr(page, `${CROSS_ORIGIN}/api/echo/xhr-cross`);
    const withCredentials = await pageXhr(page, `${CROSS_ORIGIN}/api/echo/xhr-cross`, { withCredentials: true });

    expect(plain.responseText).toBe('cross');
    expect(withCredentials.responseText).toBe('cross');
  });

  test('a POST with a FormData body can be mocked', async ({ page, store }) => {
    // Regression guard for https://github.com/avivasyuta/mockiato/issues/7.
    await store.seed({
      mocks: [makeMock({ url: `${ORIGIN}/api/echo/xhr-form`, httpMethod: 'POST' as HttpMethodType, response: 'form' })],
    });
    await gotoWithMocking(page);

    const res = await pageXhr(page, '/api/echo/xhr-form', {
      method: 'POST',
      body: { kind: 'formdata', value: { a: '1' }, file: { name: 'f.txt', content: 'file', type: 'text/plain' } },
    });

    expect(res.responseText).toBe('form');
  });

  test('aborting before a delayed mock responds fires abort, not load', async ({ page, store }) => {
    await store.seed({ mocks: [makeMock({ url: `${ORIGIN}/api/echo/xhr-abort`, response: 'late', delay: 1500 })] });
    await gotoWithMocking(page);

    const res = await pageXhr(page, '/api/echo/xhr-abort', { abortAfterMs: 200 });

    expect(res.events).toContain('abort');
    expect(res.events).not.toContain('load');
    expect(res.status).toBe(0);
  });

  test('a delayed mock longer than xhr.timeout fires timeout', async ({ page, store }) => {
    test.fail(true, KNOWN_BUGS.xhrDelayedMockIgnoresTimeout);
    await store.seed({
      mocks: [makeMock({ url: `${ORIGIN}/api/echo/xhr-timeout`, response: 'late', delay: 1500 })],
    });
    await gotoWithMocking(page);

    const res = await pageXhr(page, '/api/echo/xhr-timeout', { timeoutMs: 300 });

    expect(res.events).toContain('timeout');
    expect(res.events).not.toContain('load');
  });
});
