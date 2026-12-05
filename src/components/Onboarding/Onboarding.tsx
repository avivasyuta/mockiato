import { FC, ReactNode } from 'react';
import { Badge, Button, Group, Stack, Text } from '@mantine/core';

import { type THostMocking } from '~/hooks/useHostMocking';
import { useStore } from '~/hooks/useStore';
import { isHostManuallyDisabled } from '~/utils/hostMocking';

import styles from './Onboarding.module.css';

type OnboardingLayoutProps = {
  title: string;
  description: string;
  actions: ReactNode;
  children: ReactNode;
};

export const OnboardingLayout: FC<OnboardingLayoutProps> = ({ title, description, actions, children }) => (
  <div
    className={styles.container}
    data-testid="first-run"
  >
    <Stack
      className={styles.content}
      gap="lg"
    >
      <Stack gap="0.2rem">
        <Text fw={500}>{title}</Text>
        <Text
          size="sm"
          c="dimmed"
        >
          {description}
        </Text>
      </Stack>

      <Stack gap="md">{children}</Stack>

      <Group gap="xs">{actions}</Group>
    </Stack>
  </div>
);

type OnboardingStepProps = {
  number: number;
  title: string;
  children: ReactNode;
};

export const OnboardingStep: FC<OnboardingStepProps> = ({ number, title, children }) => (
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

export const OnboardingHint: FC<{ children: ReactNode }> = ({ children }) => (
  <Text
    size="xs"
    c="dimmed"
  >
    {children}
  </Text>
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

type HostStepProps = {
  number: number;
  hostMocking: THostMocking;
  item: string;
};

export const HostStep: FC<HostStepProps> = ({ number, hostMocking, item }) => {
  const [settings] = useStore('settings');
  const { host } = hostMocking;
  const isEnabled = hostMocking.status === 'on';
  const items = `${item}s`;

  if (!host) {
    return (
      <OnboardingStep
        number={number}
        title="Choose a site"
      >
        <OnboardingHint>Pick the site in the sidebar. Mocking turns on for it when you add a {item}.</OnboardingHint>
      </OnboardingStep>
    );
  }

  const isManuallyDisabled = !isEnabled && !!settings && isHostManuallyDisabled(settings, host);

  let title = 'Mocking turns on for this site';
  let description = `Turns on when you add your first ${item}.`;
  if (isEnabled) {
    title = 'Mocking is on for this site';
    description = `${items[0].toUpperCase()}${items.slice(1)} apply on every tab of this site.`;
  } else if (isManuallyDisabled) {
    title = 'Mocking is off for this site';
    description = `Turn it back on to apply your ${items}.`;
  }

  return (
    <OnboardingStep
      number={number}
      title={title}
    >
      <OnboardingHint>{description}</OnboardingHint>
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
    </OnboardingStep>
  );
};
