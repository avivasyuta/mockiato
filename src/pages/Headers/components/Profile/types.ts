import { ReactNode } from 'react';

import { THeader, THeadersProfile } from '../../../../types';

export interface THeaderFormAction {
  type: 'open' | 'close';
  payload?: THeader;
}

export interface THeaderFormState {
  isOpen: boolean;
  header?: THeader;
}

export interface ProfileProps {
  headerForm: THeaderFormState;
  profile: THeadersProfile;
  onChange: (profile: THeadersProfile) => void;
  onHeaderCreate?: (header: THeader, profile: THeadersProfile) => Promise<string | null>;
  onHeaderEdit: (header: THeader) => void;
  onCloseHeaderForm: () => void;
  emptyState?: ReactNode;
  mutedHost?: string | null;
}
