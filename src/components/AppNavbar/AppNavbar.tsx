import React, { useMemo } from 'react';
import { AppShell, Button, Divider, Group, NavLink, ScrollArea, Stack, Switch, Text } from '@mantine/core';
import {
  IconBug,
  IconCodeMinus,
  IconCoin,
  IconExternalLink,
  IconNotebook,
  IconSettings2,
  IconShadow,
  IconThumbUp,
  IconVersions,
  IconWifi,
  TablerIcon,
} from '@tabler/icons-react';

import { extensionReviewsUrl, newIssueUrl } from '~/constant';
import { useHostMocking } from '~/hooks/useHostMocking';
import { useTabHost } from '~/hooks/useTab';
import { TRoute } from '~/types';
import { getStandaloneUrl } from '~/utils/boundHost';
import { isStandaloneTab } from '~/utils/runMode';

import manifest from '../../../public/manifest.json';
import styles from './AppNavbar.module.css';
import { SitePicker } from './components/SitePicker';

type TMenuItem = {
  route: TRoute;
  name: string;
  icon: TablerIcon;
};

// Routes that require a site to work with (the inspected page, or the site a standalone tab is bound to).
const hostScopedRoutes: TRoute[] = ['network', 'logs'];

const menu: TMenuItem[] = [
  {
    route: 'mocks',
    name: 'Response Mocks',
    icon: IconShadow,
  },
  {
    route: 'headers',
    name: 'Request Headers',
    icon: IconCodeMinus,
  },
  {
    route: 'network',
    name: 'Network',
    icon: IconWifi,
  },
  {
    route: 'logs',
    name: 'Logs',
    icon: IconNotebook,
  },
  {
    route: 'settings',
    name: 'Settings',
    icon: IconSettings2,
  },
];

type NavbarProps = {
  route: TRoute;
  onRouteChange: (route: TRoute) => void;
};

export const AppNavbar: React.FC<NavbarProps> = ({ onRouteChange, route }) => {
  const tabHost = useTabHost();
  const { status, setEnabled: setHostMocking } = useHostMocking();
  const isEnabled = status === 'on';
  const standalone = isStandaloneTab();

  // Network and Logs belong to a site, so an unbound standalone tab has nothing to show there.
  const menuItems = useMemo(
    () => (tabHost ? menu : menu.filter((link) => !hostScopedRoutes.includes(link.route))),
    [tabHost],
  );

  const handleOpenInTab = () => {
    if (!chrome?.runtime?.getURL) {
      return;
    }

    const url = getStandaloneUrl(tabHost);

    if (chrome?.tabs?.create) {
      chrome.tabs.create({ url });
    } else {
      window.open(url, '_blank');
    }
  };

  const toggleMocking = () => setHostMocking(!isEnabled);

  return (
    <AppShell.Navbar
      p="0"
      style={{ padding: 0 }}
    >
      <AppShell.Section component={ScrollArea}>
        {menuItems.map((link) => {
          const Icon = link.icon;
          return (
            <NavLink
              key={link.name}
              label={link.name}
              variant="filled"
              active={route === link.route}
              onClick={() => onRouteChange(link.route)}
              leftSection={<Icon size={16} />}
              style={{
                padding: '0.3rem 0.55rem',
              }}
            />
          );
        })}
      </AppShell.Section>

      {!standalone && (
        <>
          <Divider variant="dotted" />

          <AppShell.Section p="xs">
            <Button
              fullWidth
              variant="light"
              size="xs"
              color="gray"
              leftSection={<IconExternalLink size={14} />}
              onClick={handleOpenInTab}
            >
              Open in a browser tab
            </Button>
          </AppShell.Section>
        </>
      )}

      <Divider variant="dotted" />

      <AppShell.Section grow>
        {standalone && (
          <Stack
            p="xs"
            pb={0}
            gap="4px"
          >
            <SitePicker host={tabHost} />
          </Stack>
        )}

        {tabHost && (
          <Group
            p="xs"
            justify="center"
            gap="4px"
          >
            <Switch
              size="lg"
              color="green"
              onLabel="MOCKIATO ENABLED"
              offLabel="MOCKIATO DISABLED"
              radius="md"
              checked={isEnabled}
              onChange={toggleMocking}
              styles={{
                root: {
                  width: '100%',
                },
                track: {
                  width: '100%',
                },
                trackLabel: {
                  padding: '0',
                  width: '100%',
                  margin: '0',
                },
              }}
            />

            <Text
              c="dimmed"
              size="xs"
              w="100%"
              ta="center"
              truncate="end"
              title={tabHost}
            >
              for {tabHost}
            </Text>
          </Group>
        )}
      </AppShell.Section>

      <Divider variant="dotted" />

      <AppShell.Section p="xs">
        <Group
          justify="left"
          gap="12px"
        >
          <IconVersions
            size={16}
            color="gray"
          />
          <Text
            size="sm"
            variant="link"
            component="a"
            target="_blank"
            href={`https://github.com/avivasyuta/mockiato/releases/tag/v${manifest.version}`}
            c="dimmed"
            className={styles.link}
          >
            Version {manifest.version}
          </Text>
        </Group>

        <Group
          justify="left"
          mt="0.4rem"
          gap="12px"
        >
          <IconCoin
            size={16}
            color="gray"
          />
          <Text
            size="sm"
            variant="link"
            component="a"
            target="_blank"
            href="https://github.com/sponsors/avivasyuta"
            c="dimmed"
            className={styles.link}
          >
            Support author
          </Text>
        </Group>

        <Group
          justify="left"
          mt="0.4rem"
          gap="12px"
        >
          <IconThumbUp
            size={16}
            color="gray"
          />
          <Text
            size="sm"
            variant="link"
            component="a"
            target="_blank"
            href={extensionReviewsUrl}
            c="dimmed"
            className={styles.link}
          >
            Rate extension
          </Text>
        </Group>

        <Group
          justify="left"
          mt="0.4rem"
          gap="12px"
        >
          <IconBug
            size={16}
            color="gray"
          />
          <Text
            size="sm"
            variant="link"
            component="a"
            target="_blank"
            href={newIssueUrl}
            c="dimmed"
            className={styles.link}
          >
            Report a bug
          </Text>
        </Group>
      </AppShell.Section>
    </AppShell.Navbar>
  );
};
