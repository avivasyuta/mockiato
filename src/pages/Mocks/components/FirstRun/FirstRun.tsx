import { FC, useState } from 'react';
import { Anchor, Button, Modal } from '@mantine/core';
import { IconDownload, IconPlus } from '@tabler/icons-react';

import { HostStep, OnboardingHint, OnboardingLayout, OnboardingStep } from '~/components/Onboarding';
import { overlaySettings } from '~/constant';
import { type THostMocking } from '~/hooks/useHostMocking';

import { ImportMocksForm, type ImportMocksProps } from '../TopPanel/components/ImportMocksForm';

type FirstRunProps = {
  hostMocking: THostMocking;
  onMockAdd: () => void;
  onMocksImportSuccess: ImportMocksProps['onSuccess'];
  // Not set where the Logs page isn't available (standalone tab).
  onOpenLogs?: () => void;
};

export const FirstRun: FC<FirstRunProps> = ({ hostMocking, onMockAdd, onMocksImportSuccess, onOpenLogs }) => {
  const [isImportOpened, setIsImportOpened] = useState(false);

  return (
    <>
      <OnboardingLayout
        title="Mock your first request"
        description="Replace a response from this page with your own data."
        actions={
          <>
            <Button
              size="xs"
              leftSection={<IconPlus size={14} />}
              data-testid="first-run/add-mock"
              onClick={onMockAdd}
            >
              Add mock
            </Button>
            <Button
              size="xs"
              variant="default"
              leftSection={<IconDownload size={14} />}
              onClick={() => setIsImportOpened(true)}
            >
              Import mocks
            </Button>
          </>
        }
      >
        <OnboardingStep
          number={1}
          title="Add a mock"
        >
          <OnboardingHint>Choose the request to catch and the response to return.</OnboardingHint>
        </OnboardingStep>

        <HostStep
          number={2}
          hostMocking={hostMocking}
          item="mock"
        />

        <OnboardingStep
          number={3}
          title="Trigger the request"
        >
          <OnboardingHint>
            Each mocked response shows up in{' '}
            {onOpenLogs ? (
              <Anchor
                component="button"
                type="button"
                size="xs"
                data-testid="first-run/open-logs"
                onClick={onOpenLogs}
              >
                Logs
              </Anchor>
            ) : (
              'Logs'
            )}
            .
          </OnboardingHint>
        </OnboardingStep>
      </OnboardingLayout>

      <Modal
        opened={isImportOpened}
        overlayProps={overlaySettings}
        title="Import mocks"
        size="xl"
        onClose={() => setIsImportOpened(false)}
      >
        <ImportMocksForm onSuccess={onMocksImportSuccess} />
      </Modal>
    </>
  );
};
