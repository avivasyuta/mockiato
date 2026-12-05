import React, { memo, useMemo, useReducer } from 'react';
import { Modal } from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';

import { HostDisabledBanner } from '~/components/HostDisabledBanner';
import { Spinner } from '~/components/Spinner';
import { overlaySettings } from '~/constant';
import { useHostMocking } from '~/hooks/useHostMocking';
import { useStore } from '~/hooks/useStore';
import { THeader, THeadersProfile } from '~/types';
import { isEmpty } from '~/utils/isEmpty';

import { AddProfileForm } from './components/AddProfileForm';
import { FirstRun } from './components/FirstRun';
import { Profile } from './components/Profile';
import { THeaderFormAction, THeaderFormState } from './components/Profile/types';
import { TopPanel } from './components/TopPanel';
import { addProfile, changeProfile, createEmptyHeader } from './helpers';

const initialFormState: THeaderFormState = {
  isOpen: false,
  header: undefined,
};

const headerFormReducer = (state: THeaderFormState, action: THeaderFormAction): THeaderFormState => {
  switch (action.type) {
    case 'open':
      return { isOpen: true, header: action.payload };
    case 'close':
      return { isOpen: false, header: undefined };
    default:
      return state;
  }
};

const HeadersPage: React.FC = () => {
  const [headerForm, dispatchHeaderForm] = useReducer(headerFormReducer, initialFormState);
  const [profiles, setProfiles] = useStore('headersProfiles');
  const [isProfileModelOpen, profileModelActions] = useDisclosure(false);
  const hostMocking = useHostMocking();

  const handleAddProfile = (profile: THeadersProfile) => {
    profileModelActions.close();
    setProfiles(addProfile(profiles, profile));
  };

  const handleChangeProfile = (profile: THeadersProfile): void => {
    setProfiles(changeProfile(profiles, profile));
  };

  // The first active header in an enabled profile turns mocking on for the site, unless the user turned it off.
  const handleHeaderCreate = async (header: THeader, profile: THeadersProfile): Promise<string | null> => {
    if (!header.isActive || profile.status !== 'enabled') {
      return null;
    }
    return (await hostMocking.autoEnable()) ? hostMocking.host : null;
  };

  const handleCloseForm = (): void => {
    dispatchHeaderForm({ type: 'close' });
  };

  const handleOpenForm = (header: THeader) => {
    dispatchHeaderForm({
      type: 'open',
      payload: header,
    });
  };

  const activeProfileId = useMemo(() => {
    const arr = Object.values(profiles ?? {});
    if (arr.length === 0) {
      return '';
    }
    const lastActiveProfile = arr.find((p) => p.lastActive);
    return lastActiveProfile ? lastActiveProfile.id : arr[0].id;
  }, [profiles]);

  const activeProfile = useMemo(() => (profiles ?? {})[activeProfileId] ?? null, [activeProfileId, profiles]);

  // The guide stays until the first header is added, not just the first profile.
  const hasHeaders = Object.values(profiles ?? {}).some((profile) => profile.headers.length > 0);
  const firstRun = (
    <FirstRun
      hostMocking={hostMocking}
      hasProfile={!isEmpty(profiles ?? {})}
      onProfileAdd={profileModelActions.open}
      onHeaderAdd={() => handleOpenForm(createEmptyHeader())}
    />
  );

  const hasAppliedHeaders = Object.values(profiles ?? {}).some(
    (profile) => profile.status === 'enabled' && profile.headers.some((header) => header.isActive),
  );

  return (
    <>
      {profiles !== null && (
        <TopPanel
          profiles={profiles}
          activeProfile={activeProfile}
          setProfiles={setProfiles}
          onHeaderAdd={handleOpenForm}
          onProfileAdd={profileModelActions.open}
        />
      )}

      {profiles === null && <Spinner />}

      {profiles !== null && isEmpty(profiles) && firstRun}

      {activeProfile && (
        <Profile
          headerForm={headerForm}
          profile={activeProfile}
          onChange={handleChangeProfile}
          onHeaderCreate={handleHeaderCreate}
          onHeaderEdit={handleOpenForm}
          onCloseHeaderForm={handleCloseForm}
          emptyState={hasHeaders ? undefined : firstRun}
          mutedHost={hostMocking.status === 'off' ? hostMocking.host : null}
        />
      )}

      <Modal
        opened={isProfileModelOpen}
        overlayProps={overlaySettings}
        title="Add new profile"
        onClose={profileModelActions.close}
      >
        <AddProfileForm onSubmit={handleAddProfile} />
      </Modal>

      <HostDisabledBanner
        opened={hostMocking.status === 'off' && hasAppliedHeaders}
        host={hostMocking.host}
        subject="Headers"
        onEnable={() => hostMocking.setEnabled(true)}
      />
    </>
  );
};

export const Headers = memo(HeadersPage);
