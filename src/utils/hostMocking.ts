import { TStoreSettings } from '~/types';

export const isHostEnabled = (settings: TStoreSettings, host: string): boolean => settings.enabledHosts[host] ?? false;

export const isHostManuallyDisabled = (settings: TStoreSettings, host: string): boolean =>
  settings.disabledHosts?.[host] ?? false;

/** Turning a host on or off by hand. Turning it off is remembered, so auto-enable leaves the host alone. */
export const withHostEnabled = (settings: TStoreSettings, host: string, enabled: boolean): TStoreSettings => {
  const enabledHosts = { ...settings.enabledHosts };
  const disabledHosts = { ...(settings.disabledHosts ?? {}) };

  if (enabled) {
    enabledHosts[host] = true;
    delete disabledHosts[host];
  } else {
    delete enabledHosts[host];
    disabledHosts[host] = true;
  }

  return { ...settings, enabledHosts, disabledHosts };
};

/** Enables the host on the user's behalf, unless they turned it off themselves. Returns null when nothing changes. */
export const withHostAutoEnabled = (settings: TStoreSettings, host: string): TStoreSettings | null => {
  if (isHostEnabled(settings, host) || isHostManuallyDisabled(settings, host)) {
    return null;
  }

  return { ...settings, enabledHosts: { ...settings.enabledHosts, [host]: true } };
};

/** Turns every enabled host off by hand, as if each one were switched off separately. */
export const withAllHostsDisabled = (settings: TStoreSettings): TStoreSettings =>
  Object.keys(settings.enabledHosts).reduce((next, host) => withHostEnabled(next, host, false), settings);
