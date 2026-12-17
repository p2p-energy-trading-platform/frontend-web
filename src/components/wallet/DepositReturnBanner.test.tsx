// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useDepositReturn } from '#/features/wallet/hooks';
import { DepositReturnBanner } from './DepositReturnBanner';

vi.mock('#/features/wallet/hooks', () => ({ useDepositReturn: vi.fn() }));

const deposit = {
  depositId: 'd-1',
  status: 'completed' as const,
  amount: 100_000,
  chargeCurrency: 'lkr',
  chargeAmount: 100_000,
  createdAt: '2026-11-29T10:00:00.000Z',
};

describe('DepositReturnBanner', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('says the credits are being added while billing confirms the payment', () => {
    vi.mocked(useDepositReturn).mockReturnValue({ state: 'waiting' });

    render(<DepositReturnBanner result="success" onDismiss={vi.fn()} />);

    expect(screen.getByText(/adding your credits/i)).toBeTruthy();
  });

  it('shows the credits added and what Stripe charged', () => {
    vi.mocked(useDepositReturn).mockReturnValue({
      state: 'completed',
      deposit,
    });

    render(<DepositReturnBanner result="success" onDismiss={vi.fn()} />);

    expect(screen.getByText(/1,000\.00 credits added/)).toBeTruthy();
    expect(screen.getByText(/LKR/)).toBeTruthy();
  });

  it.each([
    ['failed', /didn't go through/i],
    ['cancelled', /cancelled/i],
  ] as const)('explains a %s deposit', (state, text) => {
    vi.mocked(useDepositReturn).mockReturnValue({ state });

    render(<DepositReturnBanner result="success" onDismiss={vi.fn()} />);

    expect(screen.getByText(text)).toBeTruthy();
  });

  it('says when the payment could not be checked', () => {
    vi.mocked(useDepositReturn).mockReturnValue({ state: 'unconfirmed' });

    render(<DepositReturnBanner result="success" onDismiss={vi.fn()} />);

    expect(screen.getByText(/couldn't check your payment/i)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Dismiss' })).toBeTruthy();
  });

  it('shows nothing when there is no deposit to report', () => {
    vi.mocked(useDepositReturn).mockReturnValue({ state: 'idle' });

    const { container } = render(
      <DepositReturnBanner result={undefined} onDismiss={vi.fn()} />,
    );

    expect(container.textContent).toBe('');
  });

  it('can be dismissed once the deposit is settled', () => {
    vi.mocked(useDepositReturn).mockReturnValue({
      state: 'completed',
      deposit,
    });
    const onDismiss = vi.fn();

    render(<DepositReturnBanner result="success" onDismiss={onDismiss} />);
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }));

    expect(onDismiss).toHaveBeenCalled();
  });
});
