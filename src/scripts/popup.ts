import { STORE_KEY } from '~/constant';
import { TStore } from '~/types';
import { getStandaloneUrl } from '~/utils/boundHost';
import { withHostEnabled } from '~/utils/hostMocking';
import { getStore, setStoreValue } from '~/utils/storage';

let initialized = false;

// Content scripts (and so the interceptor) only run on these pages.
const supportedProtocols = ['http:', 'https:'];

const markReady = (switchNode: HTMLElement) => {
  // The initial state is applied asynchronously (after reading the store), so
  // enable CSS transitions only once it's committed — otherwise an already-on
  // toggle animates from off to on every time the popup opens.
  if (initialized) {
    return;
  }
  initialized = true;
  // Force a style/layout flush so the current state becomes the baseline…
  switchNode.getBoundingClientRect();
  // then re-enable transitions on the next frames (double rAF is needed
  // so the "no-transition" paint lands before the class is added).
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      document.body.classList.add('ready');
    });
  });
};

const update = (enabledHosts: Record<string, boolean>, host: string) => {
  const isEnabled = enabledHosts[host] ?? false;

  const switchNode = document.getElementById('switch');
  const labelNode = document.getElementById('label');
  const statusNode = document.getElementById('status');
  const checkboxNode = <HTMLInputElement>document.getElementById('mocking-status');

  if (!labelNode || !statusNode || !checkboxNode || !switchNode) {
    return;
  }

  labelNode.innerText = isEnabled ? 'ENABLED' : 'DISABLED';
  statusNode.innerText = `${isEnabled ? 'On' : 'Off'} for ${host}`;
  statusNode.title = statusNode.innerText;
  checkboxNode.checked = isEnabled;
  switchNode.classList.toggle('checked', isEnabled);

  markReady(switchNode);
};

const showUnsupported = () => {
  const siteNode = document.getElementById('site');
  const statusNode = document.getElementById('status');

  siteNode?.classList.add('unsupported');

  if (statusNode) {
    statusNode.innerText = "Can't run on this page";
  }
  document.body.classList.add('ready');
};

// The site of the current tab; the editor opened from here is bound to it.
let currentHost: string | null = null;

document.getElementById('open-tab')?.addEventListener('click', () => {
  chrome.tabs.create({ url: getStandaloneUrl(currentHost) });
});

document.getElementById('links')?.addEventListener('click', (e) => {
  const target = e.target as HTMLLinkElement;

  if (target.href) {
    e.preventDefault();
    chrome.tabs.create({ url: target.href });
  }
});

chrome?.tabs?.query(
  {
    active: true,
    currentWindow: true,
  },
  async (tabs) => {
    const tab = tabs[0];
    const url = tab?.url ? new URL(tab.url) : null;

    if (!url || !url.host || !supportedProtocols.includes(url.protocol)) {
      showUnsupported();
      return;
    }

    currentHost = url.host;

    const store = await getStore();
    update(store.settings.enabledHosts, url.host);

    chrome.storage.onChanged.addListener((changes) => {
      Object.entries(changes).forEach(([key, change]) => {
        if (key === STORE_KEY) {
          update((change.newValue as TStore).settings.enabledHosts, url.host);
        }
      });
    });

    document.getElementById('mocking-status')?.addEventListener('change', async (e) => {
      const s = await getStore();
      const target = e.target as HTMLInputElement;

      await setStoreValue('settings', withHostEnabled(s.settings, url.host, target.checked));
    });
  },
);
