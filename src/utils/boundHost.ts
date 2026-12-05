// A standalone tab has no inspected page, so it works with the site named in its `?host=` query parameter.
const HOST_PARAM = 'host';
const CHANGE_EVENT = 'mockiato:bound-host-change';

export const getBoundHost = (): string | null => new URLSearchParams(window.location.search).get(HOST_PARAM) || null;

export const setBoundHost = (host: string): void => {
  const url = new URL(window.location.href);
  url.searchParams.set(HOST_PARAM, host);
  window.history.replaceState(null, '', url);
  window.dispatchEvent(new Event(CHANGE_EVENT));
};

export const onBoundHostChange = (listener: () => void): (() => void) => {
  window.addEventListener(CHANGE_EVENT, listener);
  return () => window.removeEventListener(CHANGE_EVENT, listener);
};

/** URL of the app opened as a browser tab, bound to `host` when one is given. */
export const getStandaloneUrl = (host?: string | null): string => {
  const url = chrome.runtime.getURL('index.html');
  return host ? `${url}?${HOST_PARAM}=${encodeURIComponent(host)}` : url;
};
