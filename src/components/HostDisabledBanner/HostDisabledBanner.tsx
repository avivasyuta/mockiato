import { FC } from 'react';
import { Alert, Button, Group, Stack, Text, Transition } from '@mantine/core';
import { useElementSize } from '@mantine/hooks';
import { IconPlugConnectedX } from '@tabler/icons-react';

import styles from './HostDisabledBanner.module.css';

type HostDisabledBannerProps = {
  opened: boolean;
  host: string | null;
  subject: string;
  onEnable: () => void;
};

export const HostDisabledBanner: FC<HostDisabledBannerProps> = ({ opened, host, subject, onEnable }) => {
  const { ref, height } = useElementSize();

  return (
    <>
      {opened && host && (
        <div
          className={styles.spacer}
          style={height ? { height: `calc(${height}px + 2 * var(--mantine-spacing-md))` } : undefined}
        />
      )}

      <Transition
        mounted={opened && !!host}
        transition="slide-up"
        duration={150}
      >
        {(transitionStyles) => (
          <div
            className={styles.root}
            style={transitionStyles}
          >
            <div
              ref={ref}
              className={styles.surface}
            >
              <Alert
                variant="light"
                color="yellow"
                radius="md"
                p="sm"
                icon={<IconPlugConnectedX size={20} />}
                data-testid="host-disabled-banner"
              >
                <Group
                  justify="space-between"
                  wrap="nowrap"
                  gap="sm"
                >
                  <Stack
                    gap="0.15rem"
                    miw={0}
                  >
                    <Text
                      size="sm"
                      fw={600}
                      truncate="end"
                      title={host ?? undefined}
                      data-testid="host-disabled-banner/title"
                    >
                      Mocking is off for {host}
                    </Text>
                    <Text size="xs">
                      Your {subject.toLowerCase()} aren&apos;t applied to this site&apos;s requests until you turn it
                      back on.
                    </Text>
                  </Stack>

                  <Button
                    size="xs"
                    color="yellow"
                    variant="filled"
                    style={{ flexShrink: 0 }}
                    onClick={onEnable}
                    data-testid="host-disabled-banner/enable"
                  >
                    Enable
                  </Button>
                </Group>
              </Alert>
            </div>
          </div>
        )}
      </Transition>
    </>
  );
};
