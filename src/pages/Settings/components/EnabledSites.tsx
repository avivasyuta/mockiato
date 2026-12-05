import { FC, useState } from 'react';
import { Button, Group, Modal, Stack, Table, Text } from '@mantine/core';

import { overlaySettings } from '~/constant';
import { TStoreSettings } from '~/types';
import { withAllHostsDisabled, withHostEnabled } from '~/utils/hostMocking';

import styles from './EnabledSites.module.css';

type EnabledSitesProps = {
  settings: TStoreSettings;
  onChange: (settings: TStoreSettings) => void;
};

export const EnabledSites: FC<EnabledSitesProps> = ({ settings, onChange }) => {
  const [isOpened, setIsOpened] = useState(false);
  const hosts = Object.keys(settings.enabledHosts).sort();

  const summary =
    hosts.length === 0
      ? "Mocking isn't on for any site yet. It turns on for a site when you add a mock there."
      : `Mocking is on for ${hosts.length === 1 ? '1 site' : `${hosts.length} sites`}.`;

  return (
    <Stack gap="0">
      <Text size="xs">Sites</Text>

      <Group
        gap="xs"
        mt="0.2rem"
      >
        <Text
          size="xs"
          c="dimmed"
          data-testid="enabled-hosts/summary"
        >
          {summary}
        </Text>

        {hosts.length > 0 && (
          <Button
            size="compact-xs"
            variant="light"
            data-testid="enabled-hosts/manage"
            onClick={() => setIsOpened(true)}
          >
            Manage
          </Button>
        )}
      </Group>

      <Modal
        opened={isOpened && hosts.length > 0}
        overlayProps={overlaySettings}
        title="Sites where mocking is on"
        onClose={() => setIsOpened(false)}
      >
        <div className={styles.list}>
          <Table
            highlightOnHover
            className={styles.table}
            verticalSpacing="0.3rem"
            horizontalSpacing="xs"
            layout="fixed"
            data-testid="enabled-hosts"
          >
            <Table.Tbody>
              {hosts.map((host) => (
                <Table.Tr key={host}>
                  <Table.Td>
                    <Text
                      size="xs"
                      ff="monospace"
                      truncate="end"
                      title={host}
                    >
                      {host}
                    </Text>
                  </Table.Td>
                  <Table.Td w="5.5rem">
                    <Button
                      size="compact-xs"
                      variant="default"
                      fullWidth
                      aria-label={`Turn off mocking for ${host}`}
                      data-testid={`enabled-hosts/turn-off/${host}`}
                      onClick={() => onChange(withHostEnabled(settings, host, false))}
                    >
                      Turn off
                    </Button>
                  </Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        </div>

        <Group
          justify="flex-start"
          mt="lg"
        >
          <Button
            size="xs"
            variant="light"
            color="gray"
            data-testid="enabled-hosts/turn-off-all"
            onClick={() => onChange(withAllHostsDisabled(settings))}
          >
            Turn off all
          </Button>
        </Group>
      </Modal>
    </Stack>
  );
};
