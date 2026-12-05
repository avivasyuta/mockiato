import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';

import { useRoute } from '../useRoute';

type TChromeGlobal = { chrome: { devtools?: unknown } };

describe('useRoute', () => {
  beforeEach(() => {
    // No `chrome.devtools`, so the app runs as a standalone tab.
    (globalThis as unknown as TChromeGlobal).chrome = {};
  });

  afterEach(() => {
    window.history.replaceState(null, '', '/');
  });

  test('a standalone tab opens the page from ?page=', () => {
    window.history.replaceState(null, '', '/?host=app.test&page=headers');
    const { result } = renderHook(() => useRoute());

    expect(result.current[0]).toBe('headers');
  });

  test('a standalone tab writes the chosen page to the URL and keeps other params', () => {
    window.history.replaceState(null, '', '/?host=app.test');
    const { result } = renderHook(() => useRoute());

    act(() => result.current[1]('settings'));

    expect(result.current[0]).toBe('settings');
    const params = new URLSearchParams(window.location.search);
    expect(params.get('page')).toBe('settings');
    expect(params.get('host')).toBe('app.test');
  });

  test('an unknown ?page= falls back to mocks', () => {
    window.history.replaceState(null, '', '/?page=nope');
    const { result } = renderHook(() => useRoute());

    expect(result.current[0]).toBe('mocks');
  });

  test('the DevTools panel ignores and does not write ?page=', () => {
    (globalThis as unknown as TChromeGlobal).chrome.devtools = { inspectedWindow: { tabId: 1 } };
    window.history.replaceState(null, '', '/?page=headers');
    const { result } = renderHook(() => useRoute());

    expect(result.current[0]).toBe('mocks');

    act(() => result.current[1]('logs'));

    expect(result.current[0]).toBe('logs');
    expect(new URLSearchParams(window.location.search).get('page')).toBe('headers');
  });
});
