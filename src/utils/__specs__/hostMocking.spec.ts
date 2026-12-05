import { describe, expect, test } from 'vitest';

import { TStoreSettings } from '~/types';
import { withAllHostsDisabled, withHostAutoEnabled, withHostEnabled } from '~/utils/hostMocking';
import { emptyStore } from '~/utils/storeCore';

const buildSettings = (overrides: Partial<TStoreSettings> = {}): TStoreSettings => ({
  ...emptyStore.settings,
  ...overrides,
});

describe('hostMocking', () => {
  test('turning a host off by hand remembers it, turning it on forgets it', () => {
    const off = withHostEnabled(buildSettings({ enabledHosts: { 'a.com': true } }), 'a.com', false);
    expect(off.enabledHosts).toEqual({});
    expect(off.disabledHosts).toEqual({ 'a.com': true });

    const on = withHostEnabled(off, 'a.com', true);
    expect(on.enabledHosts).toEqual({ 'a.com': true });
    expect(on.disabledHosts).toEqual({});
  });

  test('auto-enable turns on a host the user never touched', () => {
    expect(withHostAutoEnabled(buildSettings(), 'a.com')?.enabledHosts).toEqual({ 'a.com': true });
  });

  test('auto-enable leaves alone a host that is already on or was turned off by hand', () => {
    expect(withHostAutoEnabled(buildSettings({ enabledHosts: { 'a.com': true } }), 'a.com')).toBeNull();
    expect(withHostAutoEnabled(buildSettings({ disabledHosts: { 'a.com': true } }), 'a.com')).toBeNull();
  });

  test('handles settings persisted before disabledHosts existed', () => {
    const legacy = { ...buildSettings() } as Partial<TStoreSettings>;
    delete legacy.disabledHosts;

    expect(withHostAutoEnabled(legacy as TStoreSettings, 'a.com')?.enabledHosts).toEqual({ 'a.com': true });
    expect(withHostEnabled(legacy as TStoreSettings, 'a.com', false).disabledHosts).toEqual({ 'a.com': true });
  });

  test('turning all hosts off remembers each of them', () => {
    const settings = withAllHostsDisabled(
      buildSettings({ enabledHosts: { 'a.com': true, 'b.com': true }, disabledHosts: { 'c.com': true } }),
    );

    expect(settings.enabledHosts).toEqual({});
    expect(settings.disabledHosts).toEqual({ 'a.com': true, 'b.com': true, 'c.com': true });
  });
});
