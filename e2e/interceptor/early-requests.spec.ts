import { expect, makeMock, ORIGIN, test } from './fixtures';

/**
 * Requests a page makes while it is still loading: inline <head> scripts, DOMContentLoaded
 * handlers. Apps fetch config/feature flags/session exactly then, so these must be mockable.
 */
test.describe('requests made while the page is loading', () => {
  test.beforeEach(async ({ store }) => {
    await store.seed({
      mocks: [
        makeMock({ url: `${ORIGIN}/api/early/fetch`, response: 'early-fetch-mocked' }),
        makeMock({ url: `${ORIGIN}/api/early/xhr`, response: 'early-xhr-mocked' }),
        makeMock({ url: `${ORIGIN}/api/early/dcl`, response: 'dcl-mocked' }),
      ],
    });
  });

  test('a fetch from an inline <head> script is mocked', async ({ page }) => {
    await page.goto(`${ORIGIN}/e2e/interceptor/pages/early.html`);
    await page.evaluate(() => (window as unknown as { __earlyDone: Promise<unknown> }).__earlyDone);

    const early = await page.evaluate(() => (window as unknown as { __early: Record<string, string> }).__early);
    expect(early.fetch).toBe('early-fetch-mocked');
  });

  test('an XHR from an inline <head> script is mocked', async ({ page }) => {
    await page.goto(`${ORIGIN}/e2e/interceptor/pages/early.html`);
    await page.evaluate(() => (window as unknown as { __earlyDone: Promise<unknown> }).__earlyDone);

    const early = await page.evaluate(() => (window as unknown as { __early: Record<string, string> }).__early);
    expect(early.xhr).toBe('early-xhr-mocked');
  });

  test('a fetch from a DOMContentLoaded handler is mocked', async ({ page }) => {
    await page.goto(`${ORIGIN}/e2e/interceptor/pages/early.html`);
    const body = await page.evaluate(() => (window as unknown as { __onDcl: Promise<string> }).__onDcl);

    expect(body).toBe('dcl-mocked');
  });

  test('early requests are mocked on every load, not just some (no race)', async ({ page }) => {
    const results: string[] = [];
    for (let i = 0; i < 5; i += 1) {
      await page.goto(`${ORIGIN}/e2e/interceptor/pages/early.html`);
      await page.evaluate(() => (window as unknown as { __earlyDone: Promise<unknown> }).__earlyDone);
      const early = await page.evaluate(() => (window as unknown as { __early: Record<string, string> }).__early);
      results.push(`${early.fetch}|${early.xhr}`);
    }

    expect(results).toEqual(Array(5).fill('early-fetch-mocked|early-xhr-mocked'));
  });
});

test.describe('requests made while the page is loading, on a disabled site', () => {
  test('early requests reach the server untouched and fetch/XHR end up native', async ({ page, store }) => {
    await store.seed({
      hostEnabled: false,
      mocks: [
        makeMock({ url: `${ORIGIN}/api/early/fetch`, response: 'early-fetch-mocked' }),
        makeMock({ url: `${ORIGIN}/api/early/xhr`, response: 'early-xhr-mocked' }),
      ],
    });

    await page.goto(`${ORIGIN}/e2e/interceptor/pages/early.html`);
    await page.evaluate(() => (window as unknown as { __earlyDone: Promise<unknown> }).__earlyDone);
    const early = await page.evaluate(() => (window as unknown as { __early: Record<string, string> }).__early);

    expect(JSON.parse(early.fetch)).toEqual({ error: 'not found', path: '/api/early/fetch' });
    expect(JSON.parse(early.xhr)).toEqual({ error: 'not found', path: '/api/early/xhr' });
    await expect
      .poll(() =>
        page.evaluate(
          () =>
            Function.prototype.toString.call(window.fetch).includes('[native code]') &&
            Function.prototype.toString.call(window.XMLHttpRequest).includes('[native code]'),
        ),
      )
      .toBe(true);
  });
});
