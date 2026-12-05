import { FC } from 'react';
import { Button } from '@mantine/core';
import { IconPlus } from '@tabler/icons-react';

import { HostStep, OnboardingHint, OnboardingLayout, OnboardingStep } from '~/components/Onboarding';
import { type THostMocking } from '~/hooks/useHostMocking';

type FirstRunProps = {
  hostMocking: THostMocking;
  hasProfile: boolean;
  onProfileAdd: () => void;
  onHeaderAdd: () => void;
};

export const FirstRun: FC<FirstRunProps> = ({ hostMocking, hasProfile, onProfileAdd, onHeaderAdd }) => {
  const step = hasProfile ? 1 : 2;

  return (
    <OnboardingLayout
      title="Add your first header"
      description="Add or override headers on requests from this page."
      actions={
        hasProfile ? (
          <Button
            size="xs"
            leftSection={<IconPlus size={14} />}
            data-testid="first-run/add-header"
            onClick={onHeaderAdd}
          >
            Add header
          </Button>
        ) : (
          <Button
            size="xs"
            leftSection={<IconPlus size={14} />}
            data-testid="first-run/add-profile"
            onClick={onProfileAdd}
          >
            Add profile
          </Button>
        )
      }
    >
      {!hasProfile && (
        <OnboardingStep
          number={1}
          title="Create a profile"
        >
          <OnboardingHint>A profile groups headers you turn on and off together.</OnboardingHint>
        </OnboardingStep>
      )}

      <OnboardingStep
        number={step}
        title="Add a header"
      >
        <OnboardingHint>Set a name and value, and optionally the URLs it applies to.</OnboardingHint>
      </OnboardingStep>

      <HostStep
        number={step + 1}
        hostMocking={hostMocking}
        item="header"
      />
    </OnboardingLayout>
  );
};
