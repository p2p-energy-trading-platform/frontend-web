// @vitest-environment jsdom
import { render } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { toast } from '#/components/ui/toast';
import { useDepositReturn } from '#/features/wallet/hooks';
import { DepositReturnStatus } from './DepositReturnStatus';

vi.mock('#/features/wallet/hooks', () => ({ useDepositReturn: vi.fn() }));
vi.mock('#/components/ui/toast', () => ({
  toast: { add: vi.fn(() => 'toast-1'), update: vi.fn() },
}));

const deposit = {
  depositId: 'd-1',
  status: 'completed' as const,
  amount: 100_000,
  chargeCurrency: 'lkr',
  chargeAmount: 100_000,
  createdAt: '2026-11-29T10:00:00.000Z',
};

describe('DepositReturnStatus', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('shows a quiet "Checking your payment…" toast while billing confirms it', () => {
    vi.mocked(useDepositReturn).mockReturnValue({ state: 'waiting' });
    const onSettled = vi.fn();

    render(<DepositReturnStatus result="success" onSettled={onSettled} />);

    expect(toast.add).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'loading',
        title: 'Checking your payment…',
        timeout: 0,
      }),
    );
    expect(onSettled).not.toHaveBeenCalled();
  });

  it('turns the checking toast into the confirmed outcome', () => {
    vi.mocked(useDepositReturn).mockReturnValue({ state: 'waiting' });
    const onSettled = vi.fn();
    const { rerender } = render(
      <DepositReturnStatus result="success" onSettled={onSettled} />,
    );

    vi.mocked(useDepositReturn).mockReturnValue({
      state: 'completed',
      deposit,
    });
    rerender(<DepositReturnStatus result="success" onSettled={onSettled} />);

    expect(toast.add).toHaveBeenCalledTimes(1);
    expect(toast.update).toHaveBeenCalledWith(
      'toast-1',
      expect.objectContaining({
        type: 'success',
        title: expect.stringMatching(/1,000\.00 credits added/),
        description: expect.stringMatching(/LKR/),
      }),
    );
    expect(onSettled).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['failed', 'error', /didn't go through/i],
    ['cancelled', 'info', /cancelled/i],
    ['unconfirmed', 'warning', /couldn't confirm your payment/i],
  ] as const)('reports a %s deposit as a toast', (state, type, title) => {
    vi.mocked(useDepositReturn).mockReturnValue({ state });
    const onSettled = vi.fn();

    render(<DepositReturnStatus result="success" onSettled={onSettled} />);

    expect(toast.add).toHaveBeenCalledWith(
      expect.objectContaining({ type, title: expect.stringMatching(title) }),
    );
    expect(onSettled).toHaveBeenCalled();
  });

  it('does nothing when there is no deposit to report', () => {
    vi.mocked(useDepositReturn).mockReturnValue({ state: 'idle' });
    const onSettled = vi.fn();

    const { container } = render(
      <DepositReturnStatus result={undefined} onSettled={onSettled} />,
    );

    expect(container.textContent).toBe('');
    expect(toast.add).not.toHaveBeenCalled();
    expect(onSettled).not.toHaveBeenCalled();
  });
});
