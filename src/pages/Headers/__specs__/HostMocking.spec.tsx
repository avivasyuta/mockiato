import { within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, test } from 'vitest';

import { setupChromeStorageMock } from '~/test/chromeStorageMock';
import { renderWithProviders } from '~/test/renderWithProviders';
import { stubTabHost } from '~/test/stubTabHost';
import { TStore } from '~/types';
import { getStore } from '~/utils/storage';
import { emptyStore } from '~/utils/storeCore';

import { Headers } from '../Headers';
import { getHeaderRow } from './domHelpers';
import { buildHeader, buildProfile, profilesMap } from './fixtures';

const HOST = 'app.test';

// Renders the page as the DevTools panel inspecting HOST (not a standalone tab).
const setupDevtools = (store: Partial<TStore> = {}) => {
  setupChromeStorageMock(store);
  stubTabHost(HOST);
};

const addHeader = async (
  user: ReturnType<typeof userEvent.setup>,
  findByTestId: (id: string) => Promise<HTMLElement>,
) => {
  await user.click(await findByTestId('headers-top-panel/add-header'));
  await user.type(await findByTestId('header-form/key'), 'X-Custom');
  await user.type(await findByTestId('header-form/value'), 'my-value');
  await user.click(await findByTestId('header-form/save'));
};

describe('Headers page [Host mocking]', () => {
  test('first run in an unbound standalone tab asks to choose a site', async () => {
    setupChromeStorageMock();
    const { findByText, queryByTestId } = renderWithProviders(<Headers />);

    expect(await findByText('Choose a site')).toBeInTheDocument();
    expect(queryByTestId('first-run/host-status')).not.toBeInTheDocument();
  });

  test('first run in DevTools shows the inspected host status', async () => {
    setupDevtools();
    const { findByTestId, findByText } = renderWithProviders(<Headers />);

    expect(await findByText('Mocking turns on for this site')).toBeInTheDocument();
    expect(await findByTestId('first-run/host-status')).toHaveTextContent(`${HOST} · off`);
  });

  test('adding the first header turns mocking on for the site', async () => {
    const user = userEvent.setup();
    setupDevtools({ headersProfiles: profilesMap(buildProfile('Default', { lastActive: true })) });
    const { findByTestId, findByText } = renderWithProviders(<Headers />);

    await addHeader(user, findByTestId);

    expect(await findByText(`Header modification data was saved. Mocking enabled for ${HOST}`)).toBeInTheDocument();
    expect((await getStore()).settings.enabledHosts).toEqual({ [HOST]: true });
  });

  test('does not turn mocking back on for a site the user turned off', async () => {
    const user = userEvent.setup();
    setupDevtools({
      headersProfiles: profilesMap(buildProfile('Default', { lastActive: true })),
      settings: { ...emptyStore.settings, disabledHosts: { [HOST]: true } },
    });
    const { findByTestId, findByText } = renderWithProviders(<Headers />);

    await addHeader(user, findByTestId);

    expect(await findByText('Header modification data was saved')).toBeInTheDocument();
    expect((await getStore()).settings.enabledHosts).toEqual({});
  });

  test('warns that headers are not applied while mocking is off and turns it on', async () => {
    const user = userEvent.setup();
    const profile = buildProfile('Default', { lastActive: true, headers: [buildHeader('X-Custom')] });
    setupDevtools({ headersProfiles: profilesMap(profile) });
    const { findByTestId, queryByTestId } = renderWithProviders(<Headers />);

    expect(await findByTestId('host-disabled-banner/title')).toHaveTextContent(`Mocking is off for ${HOST}`);
    expect(await findByTestId('host-disabled-banner')).toHaveTextContent("Your headers aren't applied");

    await user.click(await findByTestId('host-disabled-banner/enable'));

    await expect.poll(async () => (await getStore()).settings.enabledHosts).toEqual({ [HOST]: true });
    await expect.poll(() => queryByTestId('host-disabled-banner')).toBeNull();
  });

  test('no banner when no header would be applied', async () => {
    const profile = buildProfile('Default', {
      lastActive: true,
      headers: [buildHeader('X-Custom', { isActive: false })],
    });
    setupDevtools({ headersProfiles: profilesMap(profile) });
    const { findByText, queryByTestId } = renderWithProviders(<Headers />);

    await findByText('X-Custom:');
    expect(queryByTestId('host-disabled-banner')).not.toBeInTheDocument();
  });

  test('mutes the switch of an active header while mocking is off', async () => {
    const profile = buildProfile('Default', {
      lastActive: true,
      headers: [buildHeader('X-On'), buildHeader('X-Off', { isActive: false })],
    });
    setupDevtools({ headersProfiles: profilesMap(profile) });
    const { findByText } = renderWithProviders(<Headers />);

    await findByText('X-On:');
    expect(within(getHeaderRow('X-On')).getByTestId('header-row/status-switch')).toHaveAttribute('data-muted');
    expect(within(getHeaderRow('X-Off')).getByTestId('header-row/status-switch')).not.toHaveAttribute('data-muted');
  });

  test('does not mute switches while mocking is on', async () => {
    const profile = buildProfile('Default', { lastActive: true, headers: [buildHeader('X-On')] });
    setupDevtools({
      headersProfiles: profilesMap(profile),
      settings: { ...emptyStore.settings, enabledHosts: { [HOST]: true } },
    });
    const { findByText } = renderWithProviders(<Headers />);

    await findByText('X-On:');
    expect(within(getHeaderRow('X-On')).getByTestId('header-row/status-switch')).not.toHaveAttribute('data-muted');
  });
});
