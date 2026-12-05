import { useEffect, useState } from 'react';

import { getBoundHost, onBoundHostChange } from '~/utils/boundHost';
import { isStandaloneTab } from '~/utils/runMode';

const defaultTab = process.env.NODE_ENV === 'development' ? window.location.host : null;

const hostOf = (url?: string): string | null => {
  if (!url) {
    return null;
  }
  try {
    return new URL(url).host || null;
  } catch {
    return null;
  }
};

/**
 * The site the app works with: the page inspected by the DevTools panel, or, in a standalone tab,
 * the site the tab is bound to (null until one is chosen).
 */
export const useTabHost = () => {
  const standalone = isStandaloneTab();
  const [host, setHost] = useState<string | null>(() => (standalone ? getBoundHost() : defaultTab));

  useEffect(() => {
    if (standalone) {
      return onBoundHostChange(() => setHost(getBoundHost()));
    }

    if (typeof chrome === 'undefined') {
      return undefined;
    }

    const apply = (url?: string) => {
      const next = hostOf(url);
      if (next) {
        setHost(next);
      }
    };

    const tabId = chrome.devtools?.inspectedWindow?.tabId;
    if (tabId !== undefined && chrome.tabs?.get) {
      chrome.tabs.get(tabId, (tab) => apply(tab?.url));
    } else {
      chrome.tabs?.query({ active: true, currentWindow: true }, (tabs) => apply(tabs[0]?.url));
    }

    // The inspected page can move to another site while the panel stays open.
    const onNavigated = chrome.devtools?.network?.onNavigated;
    onNavigated?.addListener(apply);
    return () => onNavigated?.removeListener(apply);
  }, [standalone]);

  return host;
};
