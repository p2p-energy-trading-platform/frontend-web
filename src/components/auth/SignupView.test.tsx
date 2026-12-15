import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ComponentProps } from 'react';
import type { SmartMeterStep } from './SmartMeterStep';
import SignupView from './SignupView';

const { useSearch, navigate } = vi.hoisted(() => ({
  useSearch: vi.fn(),
  navigate: vi.fn(),
}));

vi.mock('@tanstack/react-router', () => ({
  getRouteApi: () => ({ useSearch }),
  useNavigate: () => navigate,
}));

vi.mock('#/features/auth/hooks', () => ({
  useAuthUser: () => ({
    data: { userId: 'user-1', status: 'ACTIVE' },
    isLoading: false,
  }),
}));

vi.mock('#/hooks/useAuth', () => ({
  useRegistration: () => ({
    source: 'demo',
    advanceStep: vi.fn(),
    completeSmartMeter: vi.fn(),
  }),
}));

vi.mock('#/components/auth/CreateAccountForm', () => ({
  CreateAccountForm: () => <div>Account form</div>,
}));

vi.mock('#/components/auth/VerifyEmailStep', () => ({
  VerifyEmailStep: () => <div>Email verification form</div>,
}));

vi.mock('#/components/auth/KycStep', () => ({
  KycStep: () => <div>KYC form</div>,
}));

vi.mock('#/components/auth/SmartMeterStep', () => ({
  SmartMeterStep: ({ onComplete }: ComponentProps<typeof SmartMeterStep>) => (
    <>
      <button
        onClick={() =>
          void onComplete('pending', {
            registrationId: 'reg-1',
            meterId: 'meter-1',
            status: 'PENDING',
          })
        }
      >
        Smart meter form
      </button>
      <button onClick={() => void onComplete('skipped')}>Skip</button>
    </>
  ),
}));

vi.mock('#/components/auth/RegistrationStepper', () => ({
  RegistrationStepper: () => <div>Registration stepper</div>,
}));

vi.mock('./SignupSidebar', () => ({
  default: () => <div>Signup sidebar</div>,
}));

vi.mock('./RegistrationComplete', () => ({
  default: ({
    meterRegistrationWarning,
  }: {
    meterRegistrationWarning?: string;
  }) => (
    <div>
      Registration complete<span>{meterRegistrationWarning}</span>
    </div>
  ),
}));

describe('SignupView', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    sessionStorage.clear();
  });

  it.each(['success', 'storage unavailable', 'skip'])(
    'completes the meter step with %s',
    async (scenario) => {
      useSearch.mockReturnValue({ step: 'smart-meter' });
      const { rerender } = render(<SignupView />);
      const save = vi.spyOn(localStorage, 'setItem');
      if (scenario === 'storage unavailable')
        save.mockImplementationOnce(() => {
          throw new Error('blocked');
        });
      try {
        fireEvent.click(
          screen.getByText(scenario === 'skip' ? 'Skip' : 'Smart meter form'),
        );
        await waitFor(() =>
          expect(navigate).toHaveBeenCalledWith({
            to: '/sign-up',
            search: { step: 'complete' },
          }),
        );
        useSearch.mockReturnValue({ step: 'complete' });
        rerender(<SignupView />);
        expect(screen.getByText('Registration complete')).toBeTruthy();
        const saved = localStorage.getItem(
          'gridx.smartMeterRegistration.user-1',
        );
        if (scenario === 'success') expect(saved).toContain('reg-1');
        else expect(saved).toBeNull();
        expect(Boolean(screen.queryByText(/could not save a copy/i))).toBe(
          scenario === 'storage unavailable',
        );
      } finally {
        save.mockRestore();
      }
    },
  );

  it('defaults to the account step when no URL step is provided', () => {
    useSearch.mockReturnValue({});

    render(<SignupView />);

    expect(screen.getByText('Account form')).toBeTruthy();
    expect(screen.queryByText('KYC form')).toBeNull();
  });

  it.each([
    ['account', 'Account form'],
    ['verify-email', 'Email verification form'],
    ['kyc', 'KYC form'],
    ['smart-meter', 'Smart meter form'],
    ['complete', 'Registration complete'],
  ])('renders the %s step from the URL', (step, expectedContent) => {
    useSearch.mockReturnValue({ step });

    render(<SignupView />);

    expect(screen.getByText(expectedContent)).toBeTruthy();
  });
});
