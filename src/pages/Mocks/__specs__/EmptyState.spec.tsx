import userEvent from '@testing-library/user-event';
import { describe, expect, test, vi } from 'vitest';

import { setupChromeStorageMock } from '~/test/chromeStorageMock';
import { renderWithProviders } from '~/test/renderWithProviders';
import { stubTabHost } from '~/test/stubTabHost';
import { TStore } from '~/types';
import { getStore } from '~/utils/storage';
import { emptyStore } from '~/utils/storeCore';

import { Mocks } from '../Mocks';

const HOST = 'app.test';

// Renders the page as the DevTools panel inspecting HOST (not a standalone tab).
const setupDevtools = (store: Partial<TStore> = {}) => {
  setupChromeStorageMock(store);
  stubTabHost(HOST);
};

describe('Mocks page [First run]', () => {
  test('shows the first-run guide when there are no mocks or groups', async () => {
    setupChromeStorageMock();
    const { findByText, findByTestId } = renderWithProviders(<Mocks />);

    expect(await findByText('Mock your first request')).toBeInTheDocument();
    expect(await findByTestId('first-run/add-mock')).toBeInTheDocument();
  });

  test('in an unbound standalone tab asks to choose a site', async () => {
    setupChromeStorageMock();
    const { findByText, queryByTestId } = renderWithProviders(<Mocks />);

    expect(await findByText('Choose a site')).toBeInTheDocument();
    expect(queryByTestId('first-run/host-status')).not.toBeInTheDocument();
  });

  test('in DevTools shows the inspected host status', async () => {
    setupDevtools();
    const { findByTestId, findByText } = renderWithProviders(<Mocks />);

    expect(await findByText('Mocking turns on for this site')).toBeInTheDocument();
    expect(await findByTestId('first-run/host-status')).toHaveTextContent(`${HOST} · off`);
  });

  test('offers to re-enable a host the user turned off by hand', async () => {
    const user = userEvent.setup();
    setupDevtools({ settings: { ...emptyStore.settings, disabledHosts: { [HOST]: true } } });
    const { findByTestId } = renderWithProviders(<Mocks />);

    await user.click(await findByTestId('first-run/enable-host'));

    await expect.poll(async () => (await getStore()).settings.enabledHosts).toEqual({ [HOST]: true });
    expect(await findByTestId('first-run/host-status')).toHaveTextContent(`${HOST} · on`);
  });

  test('links to Logs in DevTools', async () => {
    const user = userEvent.setup();
    const onOpenLogs = vi.fn();
    setupDevtools();
    const { findByTestId } = renderWithProviders(<Mocks onOpenLogs={onOpenLogs} />);

    await user.click(await findByTestId('first-run/open-logs'));
    expect(onOpenLogs).toHaveBeenCalledOnce();
  });

  test('shows Logs as plain text in a standalone tab', async () => {
    setupChromeStorageMock();
    const { findByText, queryByTestId } = renderWithProviders(<Mocks onOpenLogs={vi.fn()} />);

    expect(await findByText('Mock your first request')).toBeInTheDocument();
    expect(queryByTestId('first-run/open-logs')).not.toBeInTheDocument();
  });

  test('"Add mock" opens the create mock form', async () => {
    const user = userEvent.setup();
    setupChromeStorageMock();
    const { findByTestId, findByText } = renderWithProviders(<Mocks />);

    await user.click(await findByTestId('first-run/add-mock'));

    expect(await findByText('Add new mock')).toBeInTheDocument();
    expect(await findByTestId('mock-form/url-input/value')).toBeInTheDocument();
  });
});
