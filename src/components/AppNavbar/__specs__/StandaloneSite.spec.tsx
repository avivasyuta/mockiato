import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';

import { Mocks } from '~/pages/Mocks';
import { buildMock } from '~/pages/Mocks/__specs__/fixtures';
import { setupChromeStorageMock } from '~/test/chromeStorageMock';
import { renderWithProviders } from '~/test/renderWithProviders';
import { TStore } from '~/types';
import { getStore } from '~/utils/storage';
import { emptyStore } from '~/utils/storeCore';

import { AppNavbar } from '../AppNavbar';

// No `chrome.devtools`, so the app runs as a standalone tab.
const setupStandalone = (store: Partial<TStore> = {}, openTabUrls: string[] = []) => {
  setupChromeStorageMock(store);
  (globalThis as unknown as { chrome: { tabs: unknown } }).chrome.tabs = {
    query: (_query: unknown, callback: (tabs: { url: string }[]) => void) => {
      callback(openTabUrls.map((url) => ({ url })));
    },
  };
};

const renderNavbar = () =>
  renderWithProviders(
    <AppNavbar
      route="mocks"
      onRouteChange={() => {}}
    />,
  );

describe('Standalone tab [Site binding]', () => {
  let user: ReturnType<typeof userEvent.setup>;

  beforeEach(() => {
    user = userEvent.setup();
  });

  afterEach(() => {
    window.history.replaceState(null, '', '/');
  });

  test('without a site hides Network and Logs and shows no mocking toggle', async () => {
    setupStandalone();
    const { findByTestId, queryByText } = renderNavbar();

    expect(await findByTestId('site-picker')).toBeInTheDocument();
    expect(queryByText('Network')).not.toBeInTheDocument();
    expect(queryByText('Logs')).not.toBeInTheDocument();
    expect(queryByText(/^for /)).not.toBeInTheDocument();
  });

  test('a ?host= tab works with that site', async () => {
    window.history.replaceState(null, '', '/?host=app.test');
    setupStandalone();
    const { findByText } = renderNavbar();

    expect(await findByText('for app.test')).toBeInTheDocument();
    expect(await findByText('Logs')).toBeInTheDocument();
    expect(await findByText('Network')).toBeInTheDocument();
  });

  test('picking a site from open tabs binds the tab to it', async () => {
    setupStandalone({}, ['https://app.test/page', 'chrome://extensions/', 'https://other.test/']);
    const { findByTestId, findByText, findByRole } = renderNavbar();

    await user.click(await findByTestId('site-picker'));
    expect(await findByRole('option', { name: 'other.test' })).toBeInTheDocument();
    await user.click(await findByRole('option', { name: 'app.test' }));

    expect(await findByText('for app.test')).toBeInTheDocument();
    expect(new URLSearchParams(window.location.search).get('host')).toBe('app.test');
  });

  test('the mocking toggle of a bound tab remembers a manual turn-off', async () => {
    window.history.replaceState(null, '', '/?host=app.test');
    setupStandalone({ settings: { ...emptyStore.settings, enabledHosts: { 'app.test': true } } });
    const { findByRole } = renderNavbar();

    await user.click(await findByRole('switch'));

    await expect
      .poll(async () => (await getStore()).settings)
      .toMatchObject({
        enabledHosts: {},
        disabledHosts: { 'app.test': true },
      });
  });

  test('the mocks page of a bound tab warns when mocking is off for the site', async () => {
    window.history.replaceState(null, '', '/?host=app.test');
    setupStandalone({
      mocks: [buildMock()],
      settings: { ...emptyStore.settings, disabledHosts: { 'app.test': true } },
    });
    const { findByTestId } = renderWithProviders(<Mocks />);

    expect(await findByTestId('host-disabled-banner')).toHaveTextContent('app.test');
  });
});
