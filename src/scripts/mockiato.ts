/**
 * Page-side request interceptor.
 *
 * Declared in the manifest as a content script with `"world": "MAIN"` and
 * `"run_at": "document_start"`, so Chrome runs it in the page's own JS realm before any page
 * script. That is what lets it catch requests a page makes while still loading (inline <head>
 * scripts, DOMContentLoaded handlers).
 *
 * The MAIN world has no `chrome.*` APIs. Everything that needs the extension (reading mocks,
 * settings, writing logs) lives in the isolated content script; the two talk via
 * window.postMessage (see services/message.ts).
 *
 * At startup the interceptor is applied right away, before we know whether mocking is on for
 * this site, because finding out takes an async round trip through the content script. Each
 * intercepted request asks the content script what to do anyway, and the content script answers
 * "pass through" for disabled sites. Once it reports the site is disabled, the interceptor is
 * removed and fetch/XHR are native again.
 */
import { BatchInterceptor } from '@mswjs/interceptors';
import { FetchInterceptor } from '@mswjs/interceptors/fetch';
import { XMLHttpRequestInterceptor } from '@mswjs/interceptors/XMLHttpRequest';
import { nanoid } from 'nanoid';

import { listenMessage, sendMessage } from '~/services/message';
import { MessageBus } from '~/services/messageBus';
import {
  HttpMethodType,
  TInterceptedRequestDTO,
  TInterceptedRequestMockDTO,
  TInterceptedResponseDTO,
  TInterceptorStateDTO,
  TMockHeader,
  TResponseType,
} from '~/types';
import { delay } from '~/utils/delay';
import { logError, logWarn } from '~/utils/logger';

/**
 * How long a request waits for the content script to decide about it before going out
 * unmodified. Normally the answer takes a few milliseconds; this only matters if the content
 * script is gone (e.g. the extension was reloaded while the page stayed open), where waiting
 * forever would hang the page.
 */
const DECISION_TIMEOUT_MS = 5000;

const messageBus = new MessageBus<TInterceptedRequestMockDTO>();
const interceptor = new BatchInterceptor({
  name: 'mockiatoInterceptor',
  interceptors: [new FetchInterceptor(), new XMLHttpRequestInterceptor()],
});

let isApplied = false;

const passThrough = (messageId: string): TInterceptedRequestMockDTO => ({ messageId, headers: {}, mock: null });

const getRequestMocks = (url: string, method: string): Promise<TInterceptedRequestMockDTO> => {
  const messageId = nanoid();

  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      messageBus.removeListener(messageId);
      logWarn(`No answer from the extension for ${method} ${url}. Sending the request unmodified.`);
      resolve(passThrough(messageId));
    }, DECISION_TIMEOUT_MS);

    messageBus.addListener(messageId, (message) => {
      clearTimeout(timer);
      messageBus.removeListener(messageId);
      resolve(message);
    });

    sendMessage<TInterceptedRequestDTO>('requestIntercepted', { messageId, url, method });
  });
};

const addInterceptorHandlers = () => {
  interceptor.on('request', async ({ request, controller }) => {
    try {
      const { mock, headers } = await getRequestMocks(request.url, request.method);

      // Add headers to request
      Object.entries(headers).forEach(([key, value]) => {
        request.headers.set(key, value);
      });

      // If there is no mock return from interceptor and send original request with additional headers (if exists)
      if (!mock) {
        return;
      }

      // Convert response headers from mock
      const responseHeaders = mock.responseHeaders.reduce<Record<string, string>>(
        (acc, header) => ({
          ...acc,
          [header.key]: header.value,
        }),
        {},
      );

      const response = new Response(mock.response, {
        status: mock.httpStatusCode,
        headers: responseHeaders,
      });

      if (mock.delay) {
        await delay(mock.delay);
      }

      controller.respondWith(response);

      sendMessage<undefined>('mockApplied', undefined);
    } catch (err) {
      logError(err);
    }
  });

  interceptor.on('response', async ({ request, response }) => {
    const headers: TMockHeader[] = [];
    const res = response.clone();

    res.headers.forEach((value, key) => {
      headers.push({
        id: nanoid(),
        key,
        value,
      });
    });

    const body = await res.text();
    let type: TResponseType;

    try {
      JSON.parse(body);
      type = 'json';
    } catch (_) {
      type = 'text';
    }

    const message: TInterceptedResponseDTO = {
      event: {
        id: nanoid(),
        date: new Date().toISOString(),
        host: window.location.host,
        request: {
          url: request.url,
          method: request.method as HttpMethodType,
        },
        response: {
          body,
          type,
          headers,
          httpStatusCode: response.status,
        },
      },
    };

    sendMessage<TInterceptedResponseDTO>('responseIntercepted', message);
  });
};

const enableInterceptor = () => {
  if (isApplied) return;
  isApplied = true;

  interceptor.apply();
  addInterceptorHandlers();
};

const disableInterceptor = () => {
  if (!isApplied) return;
  isApplied = false;

  interceptor.dispose();
};

listenMessage<TInterceptedRequestMockDTO>('requestChecked', (message) => {
  messageBus.dispatch(message.messageId, message);
});

// The content script reports whether mocking is on for this site: once after reading the
// store at startup, and again whenever the user turns the site on or off.
listenMessage<TInterceptorStateDTO>('interceptorStateChanged', ({ enabled }) => {
  if (enabled && !isApplied) {
    enableInterceptor();
    logWarn(
      'The Mockiato extension has created a request interceptor! ' +
        'Now all requests are proxies through it to implement mocks.',
    );
  } else if (!enabled && isApplied) {
    disableInterceptor();
  }
});

enableInterceptor();
