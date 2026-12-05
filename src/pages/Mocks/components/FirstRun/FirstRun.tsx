import { FC, ReactNode, useState } from 'react';
import { Anchor, Badge, Button, Group, Modal, Stack, Text } from '@mantine/core';
import { IconDownload, IconPlus } from '@tabler/icons-react';

import { overlaySettings } from '~/constant';
import { type THostMocking } from '~/hooks/useHostMocking';
import { useStore } from '~/hooks/useStore';
import { isHostManuallyDisabled } from '~/utils/hostMocking';

import { ImportMocksForm, type ImportMocksProps } from '../TopPanel/components/ImportMocksForm';
import styles from './FirstRun.module.css';

type FirstRunProps = {
  hostMocking: THostMocking;
  onMockAdd: () => void;
  onMocksImportSuccess: ImportMocksProps['onSuccess'];
  // Not set where the Logs page isn't available (standalone tab).
  onOpenLogs?: () => void;
};

const Step: FC<{ number: number; title: string; children: ReactNode }> = ({ number, title, children }) => (
  <div className={styles.step}>
    <div className={styles.stepNumber}>{number}</div>
    <Stack gap="0.2rem">
      <Text
        size="sm"
        fw={500}
      >
        {title}
      </Text>
      {children}
    </Stack>
  </div>
);

const HostStatus: FC<{ host: string; isEnabled: boolean }> = ({ host, isEnabled }) => (
  <Badge
    size="lg"
    variant="light"
    color={isEnabled ? 'green' : 'gray'}
    tt="none"
    fw={400}
    data-testid="first-run/host-status"
  >
    {host} · {isEnabled ? 'on' : 'off'}
  </Badge>
);

const HostStep: FC<{ hostMocking: THostMocking }> = ({ hostMocking }) => {
  const [settings] = useStore('settings');
  const { host, isEnabled } = hostMocking;

  if (!host) {
    return (
      <Step
        number={2}
        title="Choose a site"
      >
        <Text
          size="xs"
          c="dimmed"
        >
          Pick the site to mock in the sidebar. Mocking turns on for it when you add a mock.
        </Text>
      </Step>
    );
  }

  const isManuallyDisabled = !isEnabled && !!settings && isHostManuallyDisabled(settings, host);

  // Every state keeps the same layout (short text and one status row of fixed height),
  // so toggling mocking doesn't make the step jump.
  let title = 'Mocking turns on for this site';
  let description = 'Turns on when you add your first mock.';
  if (isEnabled) {
    title = 'Mocking is on for this site';
    description = 'Mocks apply on every tab of this site.';
  } else if (isManuallyDisabled) {
    title = 'Mocking is off for this site';
    description = 'Turn it back on to apply your mocks.';
  }

  return (
    <Step
      number={2}
      title={title}
    >
      <Text
        size="xs"
        c="dimmed"
      >
        {description}
      </Text>
      <Group gap="xs">
        <HostStatus
          host={host}
          isEnabled={isEnabled}
        />
        {isManuallyDisabled && (
          <Button
            size="compact-sm"
            variant="light"
            fz="xs"
            data-testid="first-run/enable-host"
            onClick={() => hostMocking.setEnabled(true)}
          >
            Enable
          </Button>
        )}
      </Group>
    </Step>
  );
};

export const FirstRun: FC<FirstRunProps> = ({ hostMocking, onMockAdd, onMocksImportSuccess, onOpenLogs }) => {
  const [isImportOpened, setIsImportOpened] = useState(false);

  return (
    <div
      className={styles.container}
      data-testid="first-run"
    >
      <Stack
        className={styles.content}
        gap="lg"
      >
        <Stack gap="0.2rem">
          <Text fw={500}>Mock your first request</Text>
          <Text
            size="sm"
            c="dimmed"
          >
            Replace a response from this page with your own data.
          </Text>
        </Stack>

        <Stack gap="md">
          <Step
            number={1}
            title="Add a mock"
          >
            <Text
              size="xs"
              c="dimmed"
            >
              Choose the request to catch and the response to return.
            </Text>
          </Step>

          <HostStep hostMocking={hostMocking} />

          <Step
            number={3}
            title="Trigger the request"
          >
            <Text
              size="xs"
              c="dimmed"
            >
              Each mocked response shows up in{' '}
              {onOpenLogs ? (
                <Anchor
                  component="button"
                  type="button"
                  size="xs"
                  data-testid="first-run/open-logs"
                  onClick={onOpenLogs}
                >
                  Logs
                </Anchor>
              ) : (
                'Logs'
              )}
              .
            </Text>
          </Step>
        </Stack>

        <Group gap="xs">
          <Button
            size="xs"
            leftSection={<IconPlus size={14} />}
            data-testid="first-run/add-mock"
            onClick={onMockAdd}
          >
            Add mock
          </Button>
          <Button
            size="xs"
            variant="default"
            leftSection={<IconDownload size={14} />}
            onClick={() => setIsImportOpened(true)}
          >
            Import mocks
          </Button>
        </Group>
      </Stack>

      <Modal
        opened={isImportOpened}
        overlayProps={overlaySettings}
        title="Import mocks"
        size="xl"
        onClose={() => setIsImportOpened(false)}
      >
        <ImportMocksForm onSuccess={onMocksImportSuccess} />
      </Modal>
    </div>
  );
};
