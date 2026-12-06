export enum HttpMethodType {
  GET = 'GET',
  POST = 'POST',
  PATCH = 'PATCH',
  PUT = 'PUT',
  DELETE = 'DELETE',
  OPTIONS = 'OPTIONS',
  HEAD = 'HEAD',
  LINK = 'LINK',
  UNLINK = 'UNLINK',
  LOCK = 'LOCK',
  UNLOCK = 'UNLOCK',
  PURGE = 'PURGE',
}

export type MessageType =
  'requestIntercepted' | 'requestChecked' | 'responseIntercepted' | 'interceptorStateChanged' | 'mockApplied';

export type TResponseType = 'text' | 'json' | 'none';

export type THeaderType = 'request' | 'response';

export type TMockHeader = {
  id: string;
  key: string;
  value: string;
};

export type UrlType = 'url' | 'regexp';

export type THeader = {
  id: string;
  key: string;
  value: string;
  type: THeaderType;
  isActive: boolean;
  url?: string;
  urlType?: UrlType;
  httpMethod?: HttpMethodType;
};

export type TMock = {
  id: string;
  url: string;
  name?: string;
  urlType: UrlType;
  httpMethod: HttpMethodType;
  httpStatusCode: number;
  delay: number;
  response?: string;
  responseType: TResponseType;
  responseHeaders: TMockHeader[];
  comment?: string;
  groupId?: string;
  isActive: boolean;
};

export type TNetworkEvent = {
  // Optional for backward compatibility with entries persisted before this field existed.
  id?: string;
  host: string;
  date: string;
  request: {
    url: string;
    method: HttpMethodType;
  };
  response: {
    body?: string;
    type: TResponseType;
    headers: TMockHeader[];
    httpStatusCode: number;
  };
};

export type TInterceptedRequestDTO = {
  messageId: string;
  url: string;
  method: string;
};

export type TInterceptedResponseDTO = {
  event: TNetworkEvent;
};

/** Content script -> page interceptor: whether mocking is on for the current site. */
export type TInterceptorStateDTO = {
  enabled: boolean;
};

export type TInterceptedRequestMockDTO = {
  messageId: string;
  mock?: TMock | null;
  headers: Record<string, string>;
};

export type TRoute = 'logs' | 'mocks' | 'settings' | 'headers' | 'network';

export type TLog = {
  // Optional for backward compatibility with entries persisted before this field existed.
  id?: string;
  url: string;
  method: string;
  mock: TMock;
  date: string;
  host: string;
};

export type THeaderStatus = 'enabled' | 'disabled';
export type THeadersProfileStatus = 'enabled' | 'disabled';

export type THeadersProfile = {
  id: string;
  name: string;
  status: THeadersProfileStatus;
  lastActive: boolean;
  headers: THeader[];
};

export type TMockGroup = {
  id: string;
  name: string;
};

export type TCommentDisplayMode = 'tooltip' | 'inline';

export type TStoreSettings = {
  showNotifications: boolean;
  showActiveStatus: boolean;
  enabledHosts: Record<string, boolean>;
  disabledHosts: Record<string, boolean>;
  showMobileNavBar: boolean;
  commentDisplayMode: TCommentDisplayMode;
  displayHttpMethodInline: boolean;
  displayResponseStatusCodeInline: boolean;
  expandableMockDetails: boolean;
  collapseMockActions: boolean;
};

export type RatingPromptStatus = 'pending' | 'rated' | 'dismissed';

export type RatingPrompt = {
  status: RatingPromptStatus;
  mockHits: number;
  dismissCount: number;
  installedAt?: number;
  updatedAt?: number;
  nextShowAt?: number;
};

export type TMocksViewState = {
  collapsedGroups: string[];
  expandedMocks: string[];
};

export type TStore = {
  mocks: TMock[];
  mockGroups: TMockGroup[];
  logs: TLog[];
  headersProfiles: Record<string, THeadersProfile>;
  network: TNetworkEvent[];
  settings: TStoreSettings;
  ratingPrompt: RatingPrompt;
  mocksView: TMocksViewState;
};

export type TUpdateStore = Record<
  string,
  {
    newValue: TStore;
    oldValue: TStore;
  }
>;

export type TStoreKey = keyof TStore;

export type TStoreMessage =
  | { type: 'store/setValue'; key: TStoreKey; value: TStore[TStoreKey] }
  | { type: 'store/appendLog'; log: TLog }
  | { type: 'store/appendNetworkEvent'; event: TNetworkEvent }
  | { type: 'store/addMockHits'; count: number }
  | { type: 'store/init' };

export type TStoreMessageResponse = { ok: true; store?: TStore } | { ok: false; error: string };
