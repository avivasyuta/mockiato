import React, { useMemo } from 'react';
import { Button, Stack, Switch, Text } from '@mantine/core';
import { modals } from '@mantine/modals';
import { IconTrash } from '@tabler/icons-react';

import { Header } from '~/components/Header';
import { useStore } from '~/hooks/useStore';
import { TStoreSettings } from '~/types';
import { isEmpty } from '~/utils/isEmpty';

import { EnabledSites } from './components/EnabledSites';

type TBooleanSettingKey = {
  [K in keyof TStoreSettings]: TStoreSettings[K] extends boolean ? K : never;
}[keyof TStoreSettings];

export const Settings = () => {
  const [logs, setLogs] = useStore('logs');
  const [mocks, setMocks] = useStore('mocks');
  const [mocksGroups, setMockGroups] = useStore('mockGroups');
  const [network, setNetworks] = useStore('network');
  const [headersProfiles, setHeadersProfiles] = useStore('headersProfiles');
  const [settings, setSettings] = useStore('settings');

  const isClearLogsDisabled = useMemo(() => logs === null || logs.length === 0, [logs]);
  const isClearMocksDisabled = useMemo(
    () => (mocks === null || mocks.length === 0) && (mocksGroups === null || mocksGroups.length === 0),
    [mocks, mocksGroups],
  );
  const isClearNetworkDisabled = useMemo(() => network === null || network.length === 0, [network]);
  const isHeadersDisabled = useMemo(() => headersProfiles === null || isEmpty(headersProfiles), [headersProfiles]);

  const handleClearAllLogs = () => {
    modals.openConfirmModal({
      title: 'Are you sure you want to clear logs?',
      children: <Text size="sm">All logs for all hosts will be completely removed.</Text>,
      labels: { confirm: 'Clear logs', cancel: 'Cancel' },
      confirmProps: { color: 'red', size: 'xs', 'data-testid': 'confirm-erase-button' },
      cancelProps: {
        size: 'xs',
        variant: 'subtle',
        color: 'gray',
      },
      onConfirm: () => setLogs([]),
    });
  };

  const handleClearAllMocks = () => {
    modals.openConfirmModal({
      title: 'Are you sure you want to clear all mocks?',
      children: <Text size="sm">All mocks and mock groups will be completely removed.</Text>,
      labels: { confirm: 'Clear mocks', cancel: 'Cancel' },
      confirmProps: { color: 'red', size: 'xs', 'data-testid': 'confirm-erase-button' },
      cancelProps: {
        size: 'xs',
        variant: 'subtle',
        color: 'gray',
      },
      onConfirm: async () => {
        // setStoreValue does a read-modify-write, so concurrent writes race and
        // clobber each other - they must be persisted sequentially.
        await setMocks([]);
        await setMockGroups([]);
      },
    });
  };

  const handleDeleteProfiles = () => {
    modals.openConfirmModal({
      title: 'Are you sure you want to remove all headers profiles?',
      children: <Text size="sm">All headers profiles with headers will be completely removed.</Text>,
      labels: { confirm: 'Delete', cancel: 'Cancel' },
      confirmProps: { color: 'red', size: 'xs', 'data-testid': 'confirm-erase-button' },
      cancelProps: {
        size: 'xs',
        variant: 'subtle',
        color: 'gray',
      },
      onConfirm: () => setHeadersProfiles({}),
    });
  };

  const handleDeleteNetwork = () => {
    modals.openConfirmModal({
      title: 'Are you sure you want to remove all network logs?',
      children: <Text size="sm">All network logs will be completely removed.</Text>,
      labels: { confirm: 'Delete', cancel: 'Cancel' },
      confirmProps: { color: 'red', size: 'xs', 'data-testid': 'confirm-erase-button' },
      cancelProps: {
        size: 'xs',
        variant: 'subtle',
        color: 'gray',
      },
      onConfirm: () => setNetworks([]),
    });
  };

  const updateSettings = async (patch: Partial<TStoreSettings>) => {
    if (!settings) {
      return;
    }

    await setSettings({
      ...settings,
      ...patch,
    });
  };

  const handleToggle = (key: TBooleanSettingKey) => (e: React.ChangeEvent<HTMLInputElement>) =>
    updateSettings({ [key]: e.target.checked });

  const handleToggleCommentDisplayMode = (e: React.ChangeEvent<HTMLInputElement>) =>
    updateSettings({ commentDisplayMode: e.target.checked ? 'inline' : 'tooltip' });

  if (!settings) {
    return null;
  }

  return (
    <>
      <Header
        title={
          <Text
            fz="sm"
            fw={500}
          >
            Settings
          </Text>
        }
      />

      <Stack gap="xl">
        <Stack gap="md">
          <Text
            size="sm"
            fw={500}
          >
            General settings
          </Text>

          <Stack gap="0.4rem">
            <Switch
              size="xs"
              label="Show notifications"
              checked={settings?.showNotifications}
              onChange={handleToggle('showNotifications')}
            />
            <Text
              size="xs"
              c="dimmed"
            >
              If you enable this setting, notifications about intercepted requests will be shown on the site page.
            </Text>
          </Stack>

          <Stack gap="0.4rem">
            <Switch
              size="xs"
              label="Show active status"
              checked={settings?.showActiveStatus}
              onChange={handleToggle('showActiveStatus')}
            />
            <Text
              size="xs"
              c="dimmed"
            >
              If you enable this setting, the page will display mockiato&apos;s running status if it is enabled.
            </Text>
          </Stack>

          <EnabledSites
            settings={settings}
            onChange={setSettings}
          />

          <Stack gap="0">
            <Text size="xs">Network logs</Text>

            <Button
              mt="xs"
              size="xs"
              variant="light"
              color="red"
              w="fit-content"
              leftSection={<IconTrash size={12} />}
              disabled={isClearNetworkDisabled}
              onClick={handleDeleteNetwork}
              data-testid="erase-network-logs-button"
            >
              Erase all data
            </Button>
          </Stack>
        </Stack>

        <Stack gap="md">
          <Text
            size="sm"
            fw={500}
          >
            Mocks
          </Text>

          <Stack gap="0.4rem">
            <Switch
              size="xs"
              label="Show comments inline"
              checked={settings?.commentDisplayMode === 'inline'}
              onChange={handleToggleCommentDisplayMode}
            />
            <Text
              size="xs"
              c="dimmed"
            >
              Display mock comments as inline text in the mock list instead of a tooltip on hover.
            </Text>
          </Stack>

          <Stack gap="0.4rem">
            <Switch
              size="xs"
              label="Show http method inline"
              checked={settings?.displayHttpMethodInline}
              onChange={handleToggle('displayHttpMethodInline')}
            />
            <Text
              size="xs"
              c="dimmed"
            >
              Display the HTTP method as inline text in the mock snippet.
            </Text>
          </Stack>

          <Stack gap="0.4rem">
            <Switch
              size="xs"
              label="Show response status code"
              checked={settings?.displayResponseStatusCodeInline}
              onChange={handleToggle('displayResponseStatusCodeInline')}
            />
            <Text
              size="xs"
              c="dimmed"
            >
              Display mock response HTTP status code.
            </Text>
          </Stack>

          <Stack gap="0.4rem">
            <Switch
              size="xs"
              label="Expandable mock details"
              checked={settings?.expandableMockDetails}
              onChange={handleToggle('expandableMockDetails')}
            />
            <Text
              size="xs"
              c="dimmed"
            >
              Allow mock snippets to be expanded to show detailed information. When disabled, the expand toggle is
              hidden.
            </Text>
          </Stack>

          <Stack gap="0.4rem">
            <Switch
              size="xs"
              label="Collapse mock actions into menu"
              checked={settings?.collapseMockActions}
              onChange={handleToggle('collapseMockActions')}
            />
            <Text
              size="xs"
              c="dimmed"
            >
              Hide the clone, edit and delete buttons of a mock under a dropdown menu to save space.
            </Text>
          </Stack>

          <Stack gap="0">
            <Text size="xs">Mocks data</Text>

            <Button
              mt="xs"
              size="xs"
              variant="light"
              color="red"
              w="fit-content"
              leftSection={<IconTrash size={12} />}
              disabled={isClearMocksDisabled}
              onClick={handleClearAllMocks}
              data-testid="erase-mocks-button"
            >
              Erase all data
            </Button>
          </Stack>

          <Stack gap="0.1rem">
            <Text size="xs">Data about requests that were intercepted and replaced with mocks</Text>

            <Button
              mt="xs"
              size="xs"
              variant="light"
              color="red"
              w="fit-content"
              leftSection={<IconTrash size={12} />}
              disabled={isClearLogsDisabled}
              onClick={handleClearAllLogs}
              data-testid="erase-logs-button"
            >
              Erase all data
            </Button>
          </Stack>
        </Stack>

        <Stack gap="md">
          <Text
            size="sm"
            fw={500}
          >
            Headers
          </Text>

          <Stack gap="0">
            <Text size="xs">Header profiles that allow you to substitute headers in requests and responses</Text>

            <Button
              mt="xs"
              size="xs"
              variant="light"
              color="red"
              w="fit-content"
              leftSection={<IconTrash size={12} />}
              disabled={isHeadersDisabled}
              onClick={handleDeleteProfiles}
              data-testid="erase-headers-button"
            >
              Erase all data
            </Button>
          </Stack>
        </Stack>
      </Stack>
    </>
  );
};
