import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, test } from 'vitest';

import { setupChromeStorageMock } from '~/test/chromeStorageMock';
import { renderWithProviders } from '~/test/renderWithProviders';
import { stubTabHost } from '~/test/stubTabHost';
import { TStore } from '~/types';
import { getStore } from '~/utils/storage';
import { emptyStore } from '~/utils/storeCore';

import { Mocks } from '../Mocks';
import { getMockStatusSwitch } from './domHelpers';
import { buildMock } from './fixtures';

const HOST = 'app.test';

// Renders the page as the DevTools panel inspecting HOST (not a standalone tab).
const setup = (store: Partial<TStore> = {}) => {
  setupChromeStorageMock(store);
  stubTabHost(HOST);
};

const settings = (overrides: Partial<TStore['settings']>) => ({ ...emptyStore.settings, ...overrides });

const createMock = async (user: ReturnType<typeof userEvent.setup>, page: ReturnType<typeof renderWithProviders>) => {
  await user.click(await page.findByRole('button', { name: 'Add Mock' }));
  await user.type(await page.findByTestId('mock-form/url-input/value'), '/api/users');
  await user.click(await page.findByTestId('mock-form/save'));
};

describe('Mocks page [Host mocking]', () => {
  let user: ReturnType<typeof userEvent.setup>;

  beforeEach(() => {
    user = userEvent.setup();
  });

  test('creating the first mock enables mocking for the inspected host', async () => {
    setup();
    const page = renderWithProviders(<Mocks />);

    await createMock(user, page);

    expect(await page.findByText(`Mock data was saved. Mocking enabled for ${HOST}`)).toBeInTheDocument();
    expect((await getStore()).settings.enabledHosts).toEqual({ [HOST]: true });
    expect(page.queryByTestId('host-disabled-banner')).not.toBeInTheDocument();
  });

  test('does not re-enable a host the user turned off by hand', async () => {
    setup({ settings: settings({ disabledHosts: { [HOST]: true } }) });
    const page = renderWithProviders(<Mocks />);

    await createMock(user, page);

    expect(await page.findByText('Mock data was saved')).toBeInTheDocument();
    expect((await getStore()).settings.enabledHosts).toEqual({});
    expect(await page.findByTestId('host-disabled-banner')).toBeInTheDocument();
  });

  test('banner enables the host and un-mutes active mock switches', async () => {
    const mock = buildMock();
    setup({ mocks: [mock], settings: settings({ disabledHosts: { [HOST]: true } }) });
    const page = renderWithProviders(<Mocks />);

    expect(await page.findByTestId('host-disabled-banner')).toHaveTextContent(HOST);
    expect(getMockStatusSwitch(mock.url)).toHaveAttribute('data-muted');

    await user.click(page.getByTestId('host-disabled-banner/enable'));

    await expect
      .poll(async () => (await getStore()).settings)
      .toMatchObject({
        enabledHosts: { [HOST]: true },
        disabledHosts: {},
      });
    expect(page.queryByTestId('host-disabled-banner')).not.toBeInTheDocument();
    expect(getMockStatusSwitch(mock.url)).not.toHaveAttribute('data-muted');
  });

  test('no banner when every mock is switched off', async () => {
    setup({ mocks: [buildMock({ isActive: false })] });
    const page = renderWithProviders(<Mocks />);

    expect(await page.findByTestId('mock-row')).toBeInTheDocument();
    expect(page.queryByTestId('host-disabled-banner')).not.toBeInTheDocument();
  });
});
