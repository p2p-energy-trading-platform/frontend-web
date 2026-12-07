// @vitest-environment jsdom
import { waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { toast } from '#/components/ui/toast';
import { listPaymentMethods } from '#/features/wallet/api';
import { CardReturnStatus } from './CardReturnStatus';
import { renderWithQuery } from './wallet-test-utils';

vi.mock('#/env', () => ({ env: { VITE_API_BASE_URL: 'http://api.test' } }));
vi.mock('#/features/wallet/api', async (importOriginal) => ({
  ...(await importOriginal()),
  listPaymentMethods: vi.fn(),
}));
vi.mock('#/components/ui/toast', () => ({
  toast: { add: vi.fn(() => 'toast-1'), update: vi.fn() },
}));

describe('CardReturnStatus', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('checks the card list, then reports the card as saved', async () => {
    vi.mocked(listPaymentMethods).mockResolvedValue({ paymentMethods: [] });
    const onSettled = vi.fn();

    renderWithQuery(<CardReturnStatus result="added" onSettled={onSettled} />);

    expect(toast.add).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'loading',
        title: 'Checking your card…',
      }),
    );
    await waitFor(() => expect(onSettled).toHaveBeenCalledTimes(1));
    expect(listPaymentMethods).toHaveBeenCalledTimes(1);
    expect(toast.update).toHaveBeenCalledWith(
      'toast-1',
      expect.objectContaining({ type: 'success', title: 'Card saved' }),
    );
  });

  it("warns when the card list can't be loaded", async () => {
    vi.mocked(listPaymentMethods).mockRejectedValue(new Error('down'));
    const onSettled = vi.fn();

    renderWithQuery(<CardReturnStatus result="added" onSettled={onSettled} />);

    await waitFor(() => expect(onSettled).toHaveBeenCalledTimes(1));
    expect(toast.update).toHaveBeenCalledWith(
      'toast-1',
      expect.objectContaining({ type: 'warning' }),
    );
  });

  it('reports a cancelled card', () => {
    const onSettled = vi.fn();

    renderWithQuery(
      <CardReturnStatus result="cancelled" onSettled={onSettled} />,
    );

    expect(toast.add).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'info', title: 'No card was added' }),
    );
    expect(listPaymentMethods).not.toHaveBeenCalled();
    expect(onSettled).toHaveBeenCalledTimes(1);
  });

  it('does nothing without a return from Stripe', () => {
    renderWithQuery(
      <CardReturnStatus result={undefined} onSettled={vi.fn()} />,
    );

    expect(toast.add).not.toHaveBeenCalled();
  });
});
