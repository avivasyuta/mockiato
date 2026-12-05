import { FC } from 'react';
import { Alert, Button, Group, Text } from '@mantine/core';
import { IconPlugConnectedX } from '@tabler/icons-react';

type HostDisabledBannerProps = {
  host: string;
  onEnable: () => void;
};

export const HostDisabledBanner: FC<HostDisabledBannerProps> = ({ host, onEnable }) => (
  <Alert
    variant="light"
    color="yellow"
    radius="md"
    mb="sm"
    p="xs"
    icon={<IconPlugConnectedX size={16} />}
    data-testid="host-disabled-banner"
  >
    <Group
      justify="space-between"
      wrap="nowrap"
      gap="sm"
    >
      <Text size="xs">
        Mocks aren&apos;t applied on <b>{host}</b>: mocking is turned off for this host.
      </Text>

      <Button
        size="compact-xs"
        color="yellow"
        variant="filled"
        onClick={onEnable}
        data-testid="host-disabled-banner/enable"
      >
        Enable
      </Button>
    </Group>
  </Alert>
);
