import { CROSS_ORIGIN, expect, gotoWithMocking, makeMock, ORIGIN, pageFetch, pageXhr, test } from './fixtures';

/**
 * Requests that no mock matches must behave exactly as without the extension: the interceptor
 * sits in front of EVERY fetch/XHR on an enabled site, so any distortion here breaks real apps.
 */

type Echo = {
  method: string;
  path: string;
  query: Record<string, string>;
  headers: Record<string, string>;
  body: string;
  bodyBase64: string;
  bodyLength: number;
};

test.beforeEach(async ({ page, store }) => {
  // An unrelated mock is present so the interceptor is active and consulted on every request.
  await store.seed({ mocks: [makeMock({ url: `${ORIGIN}/api/unrelated`, response: 'nope' })] });
  await gotoWithMocking(page);
});

test.describe('fetch passthrough', () => {
  test('GET reaches the server with query string intact', async ({ page }) => {
    const res = await pageFetch(page, '/api/echo/pass?a=1&b=two&c=%D1%8F', { readAs: 'json' });

    expect(res.ok).toBe(true);
    if (!res.ok) return;
    const echo = res.body as Echo;
    expect(res.status).toBe(200);
    expect(res.headers['x-served-by']).toBe('e2e-server');
    expect(echo.method).toBe('GET');
    expect(echo.query).toEqual({ a: '1', b: 'two', c: 'я' });
  });

  test('preserves real status codes and statusText', async ({ page }) => {
    const notFound = await pageFetch(page, '/api/status/404');
    const teapot = await pageFetch(page, '/api/status/418');
    const serverError = await pageFetch(page, '/api/status/500');
    const noContent = await pageFetch(page, '/api/status/204');

    expect(notFound.ok && notFound.status).toBe(404);
    expect(notFound.ok && notFound.statusText).toBe('Not Found');
    expect(teapot.ok && teapot.status).toBe(418);
    expect(serverError.ok && serverError.status).toBe(500);
    expect(noContent.ok && noContent.status).toBe(204);
    expect(noContent.ok && noContent.body).toBe('');
  });

  test('preserves real response headers', async ({ page }) => {
    const res = await pageFetch(page, '/api/text');

    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.headers['content-type']).toBe('text/plain; charset=utf-8');
    expect(res.headers['x-custom-header']).toBe('from-server');
    expect(res.body).toBe('plain text from server');
  });

  test('preserves binary response bytes', async ({ page }) => {
    const res = await pageFetch(page, '/api/binary', { readAs: 'arrayBuffer' });

    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.body).toEqual(Array.from({ length: 256 }, (_, i) => i));
  });

  test('keeps the real response URL and type', async ({ page }) => {
    const res = await pageFetch(page, '/api/echo/meta');

    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.url).toBe(`${ORIGIN}/api/echo/meta`);
    expect(res.type).toBe('basic');
  });

  test('follows redirects and reports the final URL', async ({ page }) => {
    const res = await pageFetch(page, '/api/redirect', { readAs: 'json' });

    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect((res.body as Echo).path).toBe('/api/echo/redirected');
    expect(res.redirected).toBe(true);
    expect(res.url).toBe(`${ORIGIN}/api/echo/redirected`);
  });

  test('sends custom request headers set by the page', async ({ page }) => {
    const res = await pageFetch(page, '/api/echo/h', {
      headers: { 'X-Page-Header': 'page-value', Authorization: 'Bearer abc' },
      readAs: 'json',
    });

    expect(res.ok).toBe(true);
    if (!res.ok) return;
    const echo = res.body as Echo;
    expect(echo.headers['x-page-header']).toBe('page-value');
    expect(echo.headers.authorization).toBe('Bearer abc');
  });

  const bodyCases: Array<{
    name: string;
    body: NonNullable<Parameters<typeof pageFetch>[2]>['body'];
    check: (e: Echo) => void;
  }> = [
    {
      name: 'text',
      body: { kind: 'text', value: 'hello body' },
      check: (e) => {
        expect(e.body).toBe('hello body');
        expect(e.headers['content-type']).toBe('text/plain;charset=UTF-8');
      },
    },
    {
      name: 'JSON string',
      body: { kind: 'json', value: { nested: { a: [1, 2] }, s: 'я' } },
      check: (e) => expect(JSON.parse(e.body)).toEqual({ nested: { a: [1, 2] }, s: 'я' }),
    },
    {
      name: 'URLSearchParams',
      body: { kind: 'urlencoded', value: { a: '1', b: 'x y' } },
      check: (e) => {
        expect(e.body).toBe('a=1&b=x+y');
        expect(e.headers['content-type']).toBe('application/x-www-form-urlencoded;charset=UTF-8');
      },
    },
    {
      name: 'FormData with a file',
      body: {
        kind: 'formdata',
        value: { field: 'value' },
        file: { name: 'a.txt', content: 'FILE', type: 'text/plain' },
      },
      check: (e) => {
        expect(e.headers['content-type']).toMatch(/^multipart\/form-data; boundary=/);
        expect(e.body).toContain('name="field"');
        expect(e.body).toContain('value');
        expect(e.body).toContain('filename="a.txt"');
        expect(e.body).toContain('FILE');
      },
    },
    {
      name: 'Blob',
      body: { kind: 'blob', value: 'blob-content', type: 'application/x-custom' },
      check: (e) => {
        expect(e.body).toBe('blob-content');
        expect(e.headers['content-type']).toBe('application/x-custom');
      },
    },
    {
      name: 'binary bytes',
      body: { kind: 'bytes', value: [0, 1, 2, 253, 254, 255] },
      check: (e) => {
        expect(e.bodyLength).toBe(6);
        expect(Array.from(Buffer.from(e.bodyBase64, 'base64'))).toEqual([0, 1, 2, 253, 254, 255]);
      },
    },
  ];

  for (const { name, body, check } of bodyCases) {
    test(`POST with a ${name} body reaches the server unchanged`, async ({ page }) => {
      const res = await pageFetch(page, '/api/echo/body', { method: 'POST', body, readAs: 'json' });

      expect(res.ok).toBe(true);
      if (!res.ok) return;
      const echo = res.body as Echo;
      expect(echo.method).toBe('POST');
      check(echo);
    });

    test(`POST with a ${name} body via a Request object reaches the server unchanged`, async ({ page }) => {
      const res = await pageFetch(page, '/api/echo/body', {
        method: 'POST',
        body,
        readAs: 'json',
        asRequestObject: true,
      });

      expect(res.ok).toBe(true);
      if (!res.ok) return;
      check(res.body as Echo);
    });
  }

  for (const method of ['PUT', 'PATCH', 'DELETE']) {
    test(`${method} reaches the server with its body`, async ({ page }) => {
      const res = await pageFetch(page, '/api/echo/m', {
        method,
        body: { kind: 'text', value: method },
        readAs: 'json',
      });

      expect(res.ok).toBe(true);
      if (!res.ok) return;
      expect((res.body as Echo).method).toBe(method);
      expect((res.body as Echo).body).toBe(method);
    });
  }

  test('HEAD reaches the server', async ({ page }) => {
    const res = await pageFetch(page, '/api/echo/head', { method: 'HEAD' });

    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.status).toBe(200);
    expect(res.headers['x-served-by']).toBe('e2e-server');
    expect(res.body).toBe('');
  });

  test('cross-origin request with CORS succeeds and returns the server response', async ({ page }) => {
    const res = await pageFetch(page, `${CROSS_ORIGIN}/api/echo/cors`, { readAs: 'json' });

    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.type).toBe('cors');
    expect((res.body as Echo).headers.origin).toBe(ORIGIN);
  });

  test('cross-origin request with credentials: include still succeeds', async ({ page }) => {
    const res = await pageFetch(page, `${CROSS_ORIGIN}/api/echo/cors-cred`, { credentials: 'include', readAs: 'json' });

    expect(res.ok).toBe(true);
  });

  test('a failing network request still rejects with TypeError', async ({ page }) => {
    const res = await pageFetch(page, 'http://127.0.0.1:1/unreachable');

    expect(res.ok).toBe(false);
    if (res.ok) return;
    expect(res.errorName).toBe('TypeError');
  });

  test('mode: "no-cors" request to another origin returns an opaque response', async ({ page }) => {
    const res = await pageFetch(page, `${CROSS_ORIGIN}/api/echo/opaque`, { mode: 'no-cors' });

    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.type).toBe('opaque');
    expect(res.status).toBe(0);
  });

  test('concurrent passthrough requests all resolve with their own responses', async ({ page }) => {
    const paths = await page.evaluate(() =>
      Promise.all(
        Array.from({ length: 30 }, (_, i) =>
          fetch(`/api/echo/parallel-${i}`)
            .then((r) => r.json())
            .then((e: { path: string }) => e.path),
        ),
      ),
    );

    expect(paths).toEqual(Array.from({ length: 30 }, (_, i) => `/api/echo/parallel-${i}`));
  });
});

test.describe('XMLHttpRequest passthrough', () => {
  test('GET reaches the server with the real status, headers and body', async ({ page }) => {
    const res = await pageXhr(page, '/api/text');

    expect(res.events).not.toContain('__hung__');
    expect(res.status).toBe(200);
    expect(res.responseText).toBe('plain text from server');
    expect(res.headerLookups['x-custom-header']).toBe('from-server');
    expect(res.headerLookups['content-type']).toBe('text/plain; charset=utf-8');
    expect(res.responseURL).toBe(`${ORIGIN}/api/text`);
  });

  test('preserves error statuses without firing error', async ({ page }) => {
    const res = await pageXhr(page, '/api/status/503');

    expect(res.status).toBe(503);
    expect(res.events).toContain('load');
    expect(res.events).not.toContain('error');
  });

  test('fires the standard event sequence', async ({ page }) => {
    const res = await pageXhr(page, '/api/echo/xhr-seq');

    expect(res.events[0]).toBe('loadstart');
    expect(res.events).toContain('load');
    expect(res.events[res.events.length - 1]).toBe('loadend');
    expect(res.readyStates[res.readyStates.length - 1]).toBe(4);
    expect(res.readyStates.filter((s) => s === 4)).toHaveLength(1);
  });

  test('responseType "arraybuffer" returns the real bytes', async ({ page }) => {
    const res = await pageXhr(page, '/api/binary', { responseType: 'arraybuffer' });

    expect(res.response).toEqual(Array.from({ length: 256 }, (_, i) => i));
  });

  test('responseType "json" parses the real response', async ({ page }) => {
    const res = await pageXhr(page, '/api/echo/xhr-json?x=1', { responseType: 'json' });

    expect((res.response as Echo).query).toEqual({ x: '1' });
  });

  test('responseType "blob" returns the real bytes', async ({ page }) => {
    const res = await pageXhr(page, '/api/binary', { responseType: 'blob' });

    expect((res.response as { blobSize: number }).blobSize).toBe(256);
  });

  test('follows redirects and exposes the final responseURL', async ({ page }) => {
    const res = await pageXhr(page, '/api/redirect', { responseType: 'json' });

    expect((res.response as Echo).path).toBe('/api/echo/redirected');
    expect(res.responseURL).toBe(`${ORIGIN}/api/echo/redirected`);
  });

  test('sends request headers set by the page', async ({ page }) => {
    const res = await pageXhr(page, '/api/echo/xhr-h', {
      headers: { 'X-Page-Header': 'xhr-page' },
      responseType: 'json',
    });

    expect((res.response as Echo).headers['x-page-header']).toBe('xhr-page');
  });

  test('POST with a JSON string body reaches the server unchanged', async ({ page }) => {
    const res = await pageXhr(page, '/api/echo/xhr-post', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: { kind: 'json', value: { a: 1, s: 'я' } },
      responseType: 'json',
    });

    const echo = res.response as Echo;
    expect(echo.method).toBe('POST');
    expect(JSON.parse(echo.body)).toEqual({ a: 1, s: 'я' });
    expect(echo.headers['content-type']).toBe('application/json');
  });

  test('POST with a FormData body reaches the server unchanged', async ({ page }) => {
    // Regression guard for https://github.com/avivasyuta/mockiato/issues/7.
    const res = await pageXhr(page, '/api/echo/xhr-form', {
      method: 'POST',
      body: {
        kind: 'formdata',
        value: { field: 'value' },
        file: { name: 'b.txt', content: 'XHRFILE', type: 'text/plain' },
      },
      responseType: 'json',
    });

    const echo = res.response as Echo;
    expect(echo.headers['content-type']).toMatch(/^multipart\/form-data; boundary=/);
    expect(echo.body).toContain('name="field"');
    expect(echo.body).toContain('filename="b.txt"');
    expect(echo.body).toContain('XHRFILE');
  });

  test('POST with URLSearchParams reaches the server unchanged', async ({ page }) => {
    const res = await pageXhr(page, '/api/echo/xhr-url', {
      method: 'POST',
      body: { kind: 'urlencoded', value: { a: '1', b: 'x y' } },
      responseType: 'json',
    });

    const echo = res.response as Echo;
    expect(echo.body).toBe('a=1&b=x+y');
  });

  test('POST with binary bytes reaches the server unchanged', async ({ page }) => {
    const res = await pageXhr(page, '/api/echo/xhr-bytes', {
      method: 'POST',
      body: { kind: 'bytes', value: [0, 128, 255] },
      responseType: 'json',
    });

    const echo = res.response as Echo;
    expect(Array.from(Buffer.from(echo.bodyBase64, 'base64'))).toEqual([0, 128, 255]);
  });

  test('cross-origin with CORS succeeds', async ({ page }) => {
    const res = await pageXhr(page, `${CROSS_ORIGIN}/api/echo/xhr-cors`, { responseType: 'json' });

    expect(res.status).toBe(200);
    expect((res.response as Echo).headers.origin).toBe(ORIGIN);
  });

  test('a failing network request fires error with status 0', async ({ page }) => {
    const res = await pageXhr(page, 'http://127.0.0.1:1/unreachable');

    expect(res.events).toContain('error');
    expect(res.events).not.toContain('load');
    expect(res.status).toBe(0);
  });

  test('aborting a slow request fires abort', async ({ page }) => {
    const res = await pageXhr(page, '/api/slow?ms=2000', { abortAfterMs: 200 });

    expect(res.events).toContain('abort');
    expect(res.events).not.toContain('load');
  });

  test('xhr.timeout fires timeout on a slow server', async ({ page }) => {
    const res = await pageXhr(page, '/api/slow?ms=2000', { timeoutMs: 300 });

    expect(res.events).toContain('timeout');
    expect(res.events).not.toContain('load');
  });

  test('synchronous XHR still works', async ({ page }) => {
    const result = await page.evaluate(() => {
      const xhr = new XMLHttpRequest();
      xhr.open('GET', '/api/text', false);
      xhr.send();
      return { status: xhr.status, text: xhr.responseText };
    });

    expect(result).toEqual({ status: 200, text: 'plain text from server' });
  });
});

test.describe('non-fetch resources', () => {
  test('page scripts, images and navigation are unaffected', async ({ page }) => {
    const ok = await page.evaluate(
      () =>
        new Promise<boolean>((resolve) => {
          const img = new Image();
          img.onload = () => resolve(true);
          img.onerror = () => resolve(false);
          img.src = '/public/icons/icon16.png';
        }),
    );

    expect(ok).toBe(true);
  });
});
