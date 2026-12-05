import { useStore } from '~/hooks/useStore';
import { useTabHost } from '~/hooks/useTab';
import { isHostEnabled, withHostAutoEnabled, withHostEnabled } from '~/utils/hostMocking';

export type THostMocking = {
  // null when there is no site to work with: an unbound standalone tab, or the host is not resolved yet.
  host: string | null;
  isEnabled: boolean;
  setEnabled: (enabled: boolean) => Promise<void>;
  // Enables the host unless the user turned it off themselves. Resolves to true when it did.
  autoEnable: () => Promise<boolean>;
};

export const useHostMocking = (): THostMocking => {
  const [settings, setSettings] = useStore('settings');
  const host = useTabHost();

  const isEnabled = !!settings && !!host && isHostEnabled(settings, host);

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

  return { host, isEnabled, setEnabled, autoEnable };
};
