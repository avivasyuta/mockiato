import { nanoid } from 'nanoid';

import { statusNodeId, STORE_KEY } from '~/constant';
import { createStack, showAlert } from '~/services/alert';
import { listenMessage, sendMessage } from '~/services/message';
import { createStatus } from '~/services/status';
import {
  TInterceptedRequestDTO,
  TInterceptedRequestMockDTO,
  TInterceptedResponseDTO,
  TInterceptorStateDTO,
  TLog,
  TMock,
  TNetworkEvent,
  TStore,
  TStoreSettings,
} from '~/types';
import { createMockHitsBatcher } from '~/utils/createMockHitsBatcher';
import { getValidHeaders } from '~/utils/getValidHeaders';
import { getValidMocks } from '~/utils/getValidMocks';
import { isExtensionEnabled } from '~/utils/isExtensionEnabled';
import { logError } from '~/utils/logger';
import { addMockHits, appendLog, appendNetworkEvent, getStore, initStore } from '~/utils/storage';

const logNetwork = async (event: TNetworkEvent) => {
  try {
    await appendNetworkEvent(event);
  } catch (err) {
    logError(err);
  }
};

const logInterceptedRequest = async (showNotifications: boolean, message: TInterceptedRequestDTO, mock: TMock) => {
  if (showNotifications) {
    showAlert(message.url);
  }

  const log: TLog = {
    id: nanoid(),
    url: message.url,
    method: message.method,
    date: new Date().toISOString(),
    host: window.location.host,
    mock,
  };

  try {
    await appendLog(log);
  } catch (err) {
    logError(err);
  }
};

const getMock = (store: TStore, message: TInterceptedRequestDTO): TMock | null => {
  const { origin } = window.location;

  if (!store?.mocks) {
    return null;
  }

  const mocks = getValidMocks({
    mocks: store.mocks,
    url: message.url,
    method: message.method,
    origin,
  });

  if (mocks.length === 0) {
    return null;
  }

  return mocks[0];
};

listenMessage<TInterceptedRequestDTO>('requestIntercepted', async (message) => {
  try {
    const store = await getStore();

    // The page interceptor starts before it knows whether this site is enabled, so requests
    // can arrive here for a disabled site: let them through untouched.
    if (!isExtensionEnabled(store.settings)) {
      sendMessage<TInterceptedRequestMockDTO>('requestChecked', {
        messageId: message.messageId,
        headers: {},
        mock: null,
      });
      return;
    }

    const headers = getValidHeaders({
      headerProfiles: store.headersProfiles,
      origin: window.location.origin,
      url: message.url,
      method: message.method,
      type: 'request',
    });

    const mock = getMock(store, message);

    sendMessage<TInterceptedRequestMockDTO>('requestChecked', {
      messageId: message.messageId,
      headers,
      mock,
    });

    if (mock) {
      await logInterceptedRequest(store.settings.showNotifications, message, mock);
    }
  } catch (err) {
    logError(err);
    sendMessage<TInterceptedRequestMockDTO>('requestChecked', {
      messageId: message.messageId,
      headers: {},
    });
  }
});

listenMessage<TInterceptedResponseDTO>('responseIntercepted', async (message) => {
  try {
    await logNetwork(message.event);
  } catch (err) {
    logError(err);
  }
});

const notifyMockApplied = createMockHitsBatcher((count) => {
  addMockHits(count).catch(logError);
});

listenMessage<undefined>('mockApplied', notifyMockApplied);

let lastReportedEnabled: boolean | null = null;

/** Tells the page interceptor (mockiato.js, MAIN world) whether mocking is on for this site. */
const reportInterceptorState = (settings: TStoreSettings) => {
  const enabled = isExtensionEnabled(settings);
  if (enabled === lastReportedEnabled) {
    return;
  }

  lastReportedEnabled = enabled;
  sendMessage<TInterceptorStateDTO>('interceptorStateChanged', { enabled });
};

/** Shows the "Mockiato" badge while mocking is on and the user wants to see it; hides it otherwise. */
const syncStatusBadge = (settings: TStoreSettings) => {
  const isVisible = isExtensionEnabled(settings) && settings.showActiveStatus;
  const statusNode = document.getElementById(statusNodeId);

  if (statusNode) {
    statusNode.style.display = isVisible ? 'inline-flex' : 'none';
  } else if (isVisible && document.body) {
    createStatus(true);
  }
};

export const main = async () => {
  const store = await initStore();
  reportInterceptorState(store.settings);
};

document.addEventListener('DOMContentLoaded', async () => {
  // Add div for alerts when dom is ready
  createStack();

  const store = await getStore();
  syncStatusBadge(store.settings);
});

main().catch(logError);

chrome.storage.onChanged.addListener((changes) => {
  const change = changes[STORE_KEY];
  if (!change) {
    return;
  }

  // newValue is missing when the store is removed (e.g. storage cleared).
  const newSettings = (change.newValue as TStore | undefined)?.settings;
  const oldSettings = (change.oldValue as TStore | undefined)?.settings;

  if (!newSettings || JSON.stringify(oldSettings) === JSON.stringify(newSettings)) {
    return;
  }

  reportInterceptorState(newSettings);
  syncStatusBadge(newSettings);
});
