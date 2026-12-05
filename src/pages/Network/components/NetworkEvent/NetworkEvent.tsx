import React, { memo } from 'react';
import { ActionIcon, Code, Collapse, Group, Stack, Text, Tooltip } from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { showNotification } from '@mantine/notifications';
import { IconChevronDown, IconChevronRight, IconSquarePlus } from '@tabler/icons-react';
import { nanoid } from 'nanoid';

import { Card } from '~/components/Card';
import { HttpMethod } from '~/components/HttpMethod';
import { HttpStatus } from '~/components/HttpStatus';
import { ResponseBody } from '~/components/ResponseBody';
import { iconSize } from '~/constant';
import { useStore } from '~/hooks/useStore';
import { TMock, TNetworkEvent } from '~/types';

import styles from './NetworkEvent.module.css';

type NetworkEventProps = {
  event: TNetworkEvent;
};

const NetworkEventComponent: React.FC<NetworkEventProps> = ({ event }) => {
  const [isOpen, { toggle }] = useDisclosure(false);
  const [mocks, setMocks] = useStore('mocks');

  const handleCreate = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    const mock: TMock = {
      id: nanoid(),
      url: event.request.url,
      urlType: 'url',
      httpMethod: event.request.method,
      httpStatusCode: event.response.httpStatusCode,
      delay: 0,
      response: event.response.body,
      responseType: event.response.type,
      responseHeaders: event.response.headers,
      isActive: true,
    };
    setMocks([mock, ...(mocks ?? [])]);

    showNotification({
      message: 'Mock was created. See new mock in Response Mocks tab.',
      color: 'green',
    });
  };

  return (
    <Card
      key={event.date}
      data-testid="network-row"
      className={styles.log}
      p="0.34rem"
    >
      <>
        <Group wrap="nowrap">
          <ActionIcon
            variant="subtle"
            onClick={toggle}
            color="gray"
            radius="sm"
            size="sm"
            data-testid="network-row/toggle-expand"
          >
            {isOpen ? <IconChevronDown size={14} /> : <IconChevronRight size={14} />}
          </ActionIcon>

          <Text
            size="xs"
            c="dimmed"
          >
            {new Date(event.date).toLocaleString()}
          </Text>

          <div className={styles.method}>
            <HttpMethod method={event.request.method} />
          </div>

          <Text
            size="xs"
            title={event.request.url}
            truncate="end"
            className={styles.url}
          >
            {event.request.url}
          </Text>

          <HttpStatus status={event.response.httpStatusCode} />

          <Group gap="0.4rem">
            <Tooltip
              label="Create mock from response"
              position="bottom"
              transitionProps={{ transition: 'scale-y' }}
              openDelay={300}
              withArrow
            >
              <ActionIcon
                variant="subtle"
                color="gray"
                size="sm"
                radius="sm"
                onClick={handleCreate}
                data-testid="network-row/create-mock"
              >
                <IconSquarePlus size={iconSize} />
              </ActionIcon>
            </Tooltip>
          </Group>
        </Group>

        <Collapse expanded={isOpen}>
          <Stack
            gap="0.1rem"
            pt="0.3rem"
            px="0.45rem"
            mt="0.3rem"
            className={styles.details}
          >
            <Text size="xs">
              <strong>Response type:</strong> {event.response.type}
            </Text>

            {event.response.headers.length > 0 ? (
              <>
                <Text
                  size="xs"
                  mt="sm"
                  fw={700}
                >
                  Response headers
                </Text>
                <Code
                  block
                  className={styles.code}
                >
                  <div className={styles.headers}>
                    {event.response.headers.map((header) => (
                      <React.Fragment key={header.id}>
                        <Text size="xs">{header.key}:</Text>
                        <Text size="xs">{header.value}</Text>
                      </React.Fragment>
                    ))}
                  </div>
                </Code>
              </>
            ) : (
              <Text size="xs">
                <strong>Response headers:</strong> empty
              </Text>
            )}

            <ResponseBody body={event.response.body} />
          </Stack>
        </Collapse>
      </>
    </Card>
  );
};

export const NetworkEvent = memo(NetworkEventComponent);
