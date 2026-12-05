import { useState } from 'react';

import { TRoute } from '~/types';
import { isStandaloneTab } from '~/utils/runMode';

// A standalone tab keeps its open page in the `?page=` query parameter, so a reload reopens it.
const PAGE_PARAM = 'page';
const DEFAULT_ROUTE: TRoute = 'mocks';
const routes: TRoute[] = ['mocks', 'headers', 'network', 'logs', 'settings'];

const readRoute = (): TRoute => {
  if (!isStandaloneTab()) {
    return DEFAULT_ROUTE;
  }

  const page = new URLSearchParams(window.location.search).get(PAGE_PARAM) as TRoute | null;
  return page && routes.includes(page) ? page : DEFAULT_ROUTE;
};

const writeRoute = (route: TRoute): void => {
  const url = new URL(window.location.href);
  url.searchParams.set(PAGE_PARAM, route);
  window.history.replaceState(null, '', url);
};

/** The open page of the app; in a standalone tab it is kept in the URL. */
export const useRoute = (): [TRoute, (route: TRoute) => void] => {
  const [route, setRouteState] = useState<TRoute>(readRoute);

  const setRoute = (next: TRoute) => {
    setRouteState(next);
    if (isStandaloneTab()) {
      writeRoute(next);
    }
  };

  return [route, setRoute];
};
