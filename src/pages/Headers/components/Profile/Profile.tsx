import { FC } from 'react';
import { Drawer, useMatches } from '@mantine/core';
import { showNotification } from '@mantine/notifications';

import { HeaderForm } from '../../../../components/HeaderForm';
import { overlaySettings } from '../../../../constant';
import { THeader } from '../../../../types';
import { HeaderList } from './components/HeaderList';
import { ProfileProps } from './types';

export const Profile: FC<ProfileProps> = (props) => {
  const { profile, headerForm, onChange, onCloseHeaderForm, onHeaderCreate, onHeaderEdit, emptyState, mutedHost } =
    props;

  const drawerSize = useMatches({ base: '100%', md: '40%' });

  const requestHeaders = profile.headers.filter((h) => h.type === 'request');

  const handleDeleteHeader = (id: string): void => {
    const newProfile = { ...profile };
    newProfile.headers = newProfile.headers.filter((h) => h.id !== id);
    onChange(newProfile);
  };

  const handleChangeHeader = (id: string, value: THeader) => {
    const newProfile = { ...profile };
    newProfile.headers = newProfile.headers.map((h) => {
      if (h.id === id) {
        return value;
      }
      return h;
    });
    onChange(newProfile);
  };

  const handleSubmitForm = async (header: THeader): Promise<void> => {
    const isNew = !profile.headers.find((h) => h.id === header.id);

    const newProfile = { ...profile };

    if (isNew) {
      newProfile.headers.push(header);
    } else {
      const index = newProfile.headers.findIndex((h) => h.id === header.id);
      newProfile.headers[index] = header;
    }

    onChange(newProfile);
    onCloseHeaderForm();

    const enabledHost = isNew && onHeaderCreate ? await onHeaderCreate(header, newProfile) : null;

    showNotification({
      message: enabledHost
        ? `Header modification data was saved. Mocking enabled for ${enabledHost}`
        : 'Header modification data was saved',
      color: 'green',
    });
  };

  return (
    <>
      <HeaderList
        headers={requestHeaders}
        onEdit={onHeaderEdit}
        onDelete={handleDeleteHeader}
        onChange={handleChangeHeader}
        emptyState={emptyState}
        mutedHost={mutedHost}
      />

      <Drawer
        opened={headerForm.isOpen}
        padding="sm"
        position="right"
        size={drawerSize}
        withCloseButton={false}
        overlayProps={overlaySettings}
        styles={{
          content: { display: 'flex', flexDirection: 'column' },
          body: { display: 'flex', flex: 1 },
        }}
        offset={8}
        radius="md"
        onClose={onCloseHeaderForm}
      >
        {headerForm.isOpen && headerForm.header && (
          <HeaderForm
            initialValue={headerForm.header}
            onClose={onCloseHeaderForm}
            onSubmit={handleSubmitForm}
          />
        )}
      </Drawer>
    </>
  );
};
