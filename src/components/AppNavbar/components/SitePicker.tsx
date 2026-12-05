import { FC, useEffect, useMemo, useState } from 'react';
import { Select } from '@mantine/core';
import { IconWorld } from '@tabler/icons-react';

import { useStore } from '~/hooks/useStore';
import { setBoundHost } from '~/utils/boundHost';

type SitePickerProps = {
  host: string | null;
};

const readOpenTabHosts = (): Promise<string[]> =>
  new Promise((resolve) => {
    if (typeof chrome === 'undefined' || !chrome.tabs?.query) {
      resolve([]);
      return;
    }

    chrome.tabs.query({}, (tabs) => {
      const hosts = tabs
        .map((tab) => {
          try {
            const url = new URL(tab.url ?? '');
            return ['http:', 'https:'].includes(url.protocol) ? url.host : null;
          } catch {
            return null;
          }
        })
        .filter((host): host is string => !!host);
      resolve(hosts);
    });
  });

/** Lets a standalone tab choose which site it works with: sites open in tabs, plus sites with mocking on. */
export const SitePicker: FC<SitePickerProps> = ({ host }) => {
  const [settings] = useStore('settings');
  const [openTabHosts, setOpenTabHosts] = useState<string[]>([]);

  useEffect(() => {
    readOpenTabHosts().then(setOpenTabHosts);
  }, []);

  const options = useMemo(() => {
    const hosts = new Set([...openTabHosts, ...Object.keys(settings?.enabledHosts ?? {})]);
    if (host) {
      hosts.add(host);
    }
    return [...hosts].sort();
  }, [openTabHosts, settings?.enabledHosts, host]);

  return (
    <Select
      size="xs"
      label="Site"
      placeholder="Choose a site"
      nothingFoundMessage="Open the site in a tab first"
      leftSection={<IconWorld size={14} />}
      data={options}
      value={host}
      searchable
      allowDeselect={false}
      comboboxProps={{ withinPortal: true }}
      data-testid="site-picker"
      onDropdownOpen={() => readOpenTabHosts().then(setOpenTabHosts)}
      onChange={(value) => value && setBoundHost(value)}
    />
  );
};
