import {
  expect,
  gotoWithMocking,
  gotoWithoutMocking,
  HOST,
  makeHeader,
  makeMock,
  makeProfile,
  ORIGIN,
  pageFetch,
  pageXhr,
  test,
} from './fixtures';

type Echo = { headers: Record<string, string> };

const MOCKED = `${ORIGIN}/api/echo/lifecycle`;

// The in-page badge used to gate how settings changes reach the interceptor, so every
// on/off scenario runs both with the badge shown and hidden.
for (const showActiveStatus of [false, true]) {
  test.describe(`turning mocking on and off for a site (badge ${showActiveStatus ? 'shown' : 'hidden'})`, () => {
    test('a disabled site gets neither mocks nor profile headers', async ({ page, store }) => {
      const profile = makeProfile([makeHeader({ key: 'X-Profile', value: 'p' })]);
      await store.seed({
        settings: { showActiveStatus },
        hostEnabled: false,
        mocks: [makeMock({ url: MOCKED, response: 'mocked' })],
        headersProfiles: { [profile.id]: profile },
      });
      await gotoWithoutMocking(page);

      const fetchRes = await pageFetch(page, '/api/echo/lifecycle', { readAs: 'json' });
      const xhrRes = await pageXhr(page, '/api/echo/lifecycle', { responseType: 'json' });

      expect(fetchRes.ok).toBe(true);
      if (!fetchRes.ok) return;
      expect(fetchRes.headers['x-served-by']).toBe('e2e-server');
      expect((fetchRes.body as Echo).headers['x-profile']).toBeUndefined();
      expect(xhrRes.headerLookups['x-served-by']).toBe('e2e-server');
    });

    test('a disabled site does not leave fetch/XHR patched', async ({ page, store }) => {
      await store.seed({
        settings: { showActiveStatus },
        hostEnabled: false,
      });
      await gotoWithoutMocking(page);

      const native = await page.evaluate(() => ({
        fetch: Function.prototype.toString.call(window.fetch).includes('[native code]'),
        xhr: Function.prototype.toString.call(window.XMLHttpRequest).includes('[native code]'),
      }));

      expect(native).toEqual({ fetch: true, xhr: true });
    });

    test('a site that is not in enabledHosts at all is not mocked', async ({ page, store }) => {
      await store.seed({
        hostEnabled: false,
        settings: { showActiveStatus, enabledHosts: {}, disabledHosts: {} },
      });
      await gotoWithoutMocking(page);

      const res = await pageFetch(page, '/api/echo/lifecycle');

      expect(res.ok && res.headers['x-served-by']).toBe('e2e-server');
    });

    test('enabling the site while the page is open starts mocking without a reload', async ({ page, store }) => {
      await store.seed({
        settings: { showActiveStatus },
        hostEnabled: false,
        mocks: [makeMock({ url: MOCKED, response: 'mocked' })],
      });
      await gotoWithoutMocking(page);

      const before = await pageFetch(page, '/api/echo/lifecycle');
      await store.patchSettings({ enabledHosts: { [HOST]: true }, disabledHosts: {} });

      await expect
        .poll(async () => {
          const res = await pageFetch(page, '/api/echo/lifecycle');
          return res.ok ? res.body : res.errorMessage;
        })
        .toBe('mocked');
      expect(before.ok && before.headers['x-served-by']).toBe('e2e-server');
    });

    test('disabling the site while the page is open stops mocking without a reload', async ({ page, store }) => {
      await store.seed({
        settings: { showActiveStatus },
        mocks: [makeMock({ url: MOCKED, response: 'mocked' })],
      });
      await gotoWithMocking(page);

      const before = await pageFetch(page, '/api/echo/lifecycle');
      await store.patchSettings({ enabledHosts: {}, disabledHosts: { [HOST]: true } });

      await expect
        .poll(async () => {
          const res = await pageFetch(page, '/api/echo/lifecycle');
          return res.ok ? res.headers['x-served-by'] : res.errorMessage;
        })
        .toBe('e2e-server');
      expect(before.ok && before.body).toBe('mocked');
    });

    test('toggling the site off and on again keeps mocking working', async ({ page, store }) => {
      await store.seed({
        settings: { showActiveStatus },
        mocks: [makeMock({ url: MOCKED, response: 'mocked' })],
      });
      await gotoWithMocking(page);

      for (let i = 0; i < 3; i += 1) {
        await store.patchSettings({ enabledHosts: {}, disabledHosts: { [HOST]: true } });
        await expect
          .poll(async () => {
            const res = await pageFetch(page, '/api/echo/lifecycle');
            return res.ok ? res.headers['x-served-by'] : res.errorMessage;
          })
          .toBe('e2e-server');

        await store.patchSettings({ enabledHosts: { [HOST]: true }, disabledHosts: {} });
        await expect
          .poll(async () => {
            const res = await pageFetch(page, '/api/echo/lifecycle');
            return res.ok ? res.body : res.errorMessage;
          })
          .toBe('mocked');
      }

      // After several cycles a single request must still produce a single, correct response.
      const xhr = await pageXhr(page, '/api/echo/lifecycle');
      expect(xhr.responseText).toBe('mocked');
      expect(xhr.readyStates.filter((s) => s === 4)).toHaveLength(1);
    });

    test('changing an unrelated setting does not disable mocking', async ({ page, store }) => {
      await store.seed({
        settings: { showActiveStatus },
        mocks: [makeMock({ url: MOCKED, response: 'mocked' })],
      });
      await gotoWithMocking(page);

      await store.patchSettings({ showNotifications: true });
      await page.waitForTimeout(500);
      const res = await pageFetch(page, '/api/echo/lifecycle');

      expect(res.ok && res.body).toBe('mocked');
    });
  });
}

test.describe('active-status badge', () => {
  const badge = '#mockiato-status';

  test('is shown on an enabled site when the setting is on', async ({ page, store }) => {
    await store.seed({ settings: { showActiveStatus: true } });
    await gotoWithMocking(page);

    await expect(page.locator(badge)).toBeVisible();
  });

  test('is not shown when the setting is off', async ({ page, store }) => {
    await store.seed({ settings: { showActiveStatus: false } });
    await gotoWithMocking(page);

    await expect(page.locator(badge)).toBeHidden();
  });

  test('is not shown on a disabled site', async ({ page, store }) => {
    await store.seed({ hostEnabled: false, settings: { showActiveStatus: true } });
    await gotoWithoutMocking(page);

    await expect(page.locator(badge)).toBeHidden();
  });

  test('follows the site being turned on and off without a reload', async ({ page, store }) => {
    await store.seed({ hostEnabled: false, settings: { showActiveStatus: true } });
    await gotoWithoutMocking(page);

    await store.patchSettings({ enabledHosts: { [HOST]: true }, disabledHosts: {} });
    await expect(page.locator(badge)).toBeVisible();

    await store.patchSettings({ enabledHosts: {}, disabledHosts: { [HOST]: true } });
    await expect(page.locator(badge)).toBeHidden();
  });

  test('follows the showActiveStatus setting without a reload', async ({ page, store }) => {
    await store.seed({ settings: { showActiveStatus: false } });
    await gotoWithMocking(page);

    await store.patchSettings({ showActiveStatus: true });
    await expect(page.locator(badge)).toBeVisible();

    await store.patchSettings({ showActiveStatus: false });
    await expect(page.locator(badge)).toBeHidden();
  });
});

test.describe('page lifecycle', () => {
  test('mocking survives a page reload', async ({ page, store }) => {
    await store.seed({ mocks: [makeMock({ url: MOCKED, response: 'mocked' })] });
    await gotoWithMocking(page);
    await page.reload();
    await gotoWithMocking(page);

    const res = await pageFetch(page, '/api/echo/lifecycle');

    expect(res.ok && res.body).toBe('mocked');
  });

  test('mocking works in two tabs of the same site at once', async ({ page, store, extensionContext }) => {
    await store.seed({ mocks: [makeMock({ url: MOCKED, response: 'mocked' })] });
    const second = await extensionContext.newPage();
    try {
      await gotoWithMocking(page);
      await gotoWithMocking(second);

      const [a, b] = await Promise.all([
        pageFetch(page, '/api/echo/lifecycle'),
        pageFetch(second, '/api/echo/lifecycle'),
      ]);

      expect(a.ok && a.body).toBe('mocked');
      expect(b.ok && b.body).toBe('mocked');
    } finally {
      await second.close();
    }
  });

  test('the page cannot spoof a mock by posting a fake requestChecked message', async ({ page, store }) => {
    // Messages between the page and the extension travel via window.postMessage, so page
    // scripts can see them. This pins that a spoofed answer for a request that is not pending
    // does nothing harmful and real requests still resolve correctly afterwards.
    await store.seed({ mocks: [makeMock({ url: MOCKED, response: 'mocked' })] });
    await gotoWithMocking(page);

    await page.evaluate(() => {
      window.postMessage(
        { extensionName: 'Mockiato', type: 'requestChecked', message: { messageId: 'bogus', headers: {} } },
        '*',
      );
    });
    const res = await pageFetch(page, '/api/echo/lifecycle');

    expect(res.ok && res.body).toBe('mocked');
  });
});
