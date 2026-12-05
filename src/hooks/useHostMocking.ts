import { useStore } from '~/hooks/useStore';
import { useTabHost } from '~/hooks/useTab';
import { isHostEnabled, withHostAutoEnabled, withHostEnabled } from '~/utils/hostMocking';

export type THostMocking = {
  // null when there is no site to work with: an unbound standalone tab, or the host is not resolved yet.
  host: string | null;
  // 'loading' while the settings or the host aren't known (and so with no site), so nothing claims "off" on open.
  status: 'loading' | 'on' | 'off';
  setEnabled: (enabled: boolean) => Promise<void>;
  // Enables the host unless the user turned it off themselves. Resolves to true when it did.
  autoEnable: () => Promise<boolean>;
};

export const useHostMocking = (): THostMocking => {
  const [settings, setSettings] = useStore('settings');
  const host = useTabHost();

  let status: THostMocking['status'] = 'loading';
  if (settings && host) {
    status = isHostEnabled(settings, host) ? 'on' : 'off';
  }

  const setEnabled = async (enabled: boolean) => {
    if (!settings || !host) {
      return;
    }
    await setSettings(withHostEnabled(settings, host, enabled));
  };

  const autoEnable = async () => {
    if (!settings || !host) {
      return false;
    }
    const next = withHostAutoEnabled(settings, host);
    if (!next) {
      return false;
    }
    await setSettings(next);
    return true;
  };

  return { host, status, setEnabled, autoEnable };
};
