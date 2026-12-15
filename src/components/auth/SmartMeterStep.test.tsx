// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ApiError } from '#/lib/api-client';
import { SmartMeterStep } from './SmartMeterStep';

const { mutateAsync, reset } = vi.hoisted(() => ({
  mutateAsync: vi.fn(),
  reset: vi.fn(),
}));

vi.mock('#/features/registration/hooks', async () => {
  const { useState } = await import('react');

  return {
    useInitiateMeterClaim: () => {
      const [error, setError] = useState<Error | null>(null);

      return {
        mutateAsync: async (...args: Parameters<typeof mutateAsync>) => {
          try {
            return await mutateAsync(...args);
          } catch (caughtError) {
            setError(
              caughtError instanceof Error
                ? caughtError
                : new Error(String(caughtError)),
            );
            throw caughtError;
          }
        },
        reset: () => {
          reset();
          setError(null);
        },
        error,
        isPending: false,
      };
    },
  };
});

describe('SmartMeterStep', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('submits the meter claim before completing the step', async () => {
    const onComplete = vi.fn();
    mutateAsync.mockResolvedValue({
      registration_id: 'registration-123',
      status: 'pending',
      message: 'Approval request sent',
    });

    render(<SmartMeterStep onComplete={onComplete} />);
    fireEvent.change(screen.getByLabelText('Smart Meter ID'), {
      target: { value: ' MTR-7829-XY ' },
    });
    fireEvent.click(
      screen.getByRole('button', { name: /send connection request/i }),
    );

    await waitFor(() => {
      expect(mutateAsync).toHaveBeenCalledWith({ meter_id: 'MTR-7829-XY' });
      expect(onComplete).toHaveBeenCalledWith('pending', {
        registrationId: 'registration-123',
        meterId: 'MTR-7829-XY',
        status: 'pending',
      });
    });
  });

  it('can require a meter claim instead of allowing the user to skip', () => {
    render(<SmartMeterStep onComplete={vi.fn()} onCancel={vi.fn()} />);

    expect(screen.queryByRole('button', { name: /skip for now/i })).toBeNull();
    expect(
      screen.getByRole('button', { name: /send request/i }),
    ).not.toBeNull();
  });

  it('shows a claim error and keeps the user on the step', async () => {
    const onComplete = vi.fn();
    mutateAsync.mockRejectedValue(new Error('Meter not found'));

    render(<SmartMeterStep onComplete={onComplete} />);
    fireEvent.change(screen.getByLabelText('Smart Meter ID'), {
      target: { value: 'MTR-7829-XY' },
    });
    fireEvent.click(
      screen.getByRole('button', { name: /send connection request/i }),
    );

    expect((await screen.findByRole('alert')).textContent).toContain(
      'Meter not found',
    );
    expect(onComplete).not.toHaveBeenCalled();
  });

  it('links gateway meter_id validation to the input and clears it on edit', async () => {
    mutateAsync.mockRejectedValueOnce(
      new ApiError(
        400,
        'BAD_REQUEST',
        'Invalid request',
        undefined,
        [{ location: 'body', path: '/meter_id', message: 'Unknown meter ID' }],
        undefined,
      ),
    );
    render(<SmartMeterStep onComplete={vi.fn()} />);
    const input = screen.getByLabelText('Smart Meter ID');
    fireEvent.change(input, { target: { value: 'unknown' } });
    fireEvent.click(
      screen.getByRole('button', { name: /send connection request/i }),
    );
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toBe('Unknown meter ID');
    expect(input.getAttribute('aria-invalid')).toBe('true');
    expect(input.getAttribute('aria-describedby')).toBe(alert.id);
    expect(screen.queryByText('Invalid request')).toBeNull();
    fireEvent.change(input, { target: { value: 'MTR-7829-XY' } });
    expect(screen.queryByRole('alert')).toBeNull();
    expect(input.getAttribute('aria-invalid')).not.toBe('true');
  });

  it('reports the request ID without showing internal server details', async () => {
    mutateAsync.mockRejectedValueOnce(
      new ApiError(
        500,
        'INTERNAL',
        'Internal details',
        'req-500',
        [],
        undefined,
      ),
    );
    render(<SmartMeterStep onComplete={vi.fn()} />);
    fireEvent.change(screen.getByLabelText('Smart Meter ID'), {
      target: { value: 'MTR-7829-XY' },
    });
    fireEvent.click(
      screen.getByRole('button', { name: /send connection request/i }),
    );
    expect(await screen.findByText('Request ID: req-500')).toBeTruthy();
    expect(screen.getByRole('alert').textContent).toContain(
      'Please try again later',
    );
    expect(screen.queryByText('Internal details')).toBeNull();
  });

  it('explains when the account already has a smart meter', async () => {
    const onComplete = vi.fn();
    mutateAsync.mockRejectedValue(
      new ApiError(
        409,
        'CONFLICT',
        'Resource already exists.',
        'req-1',
        [],
        undefined,
      ),
    );

    render(<SmartMeterStep onComplete={onComplete} />);
    fireEvent.change(screen.getByLabelText('Smart Meter ID'), {
      target: { value: 'MTR-7829-XY' },
    });
    fireEvent.click(
      screen.getByRole('button', { name: /send connection request/i }),
    );

    expect((await screen.findByRole('alert')).textContent).toContain(
      'A smart meter is already linked to your account.',
    );
    expect(onComplete).not.toHaveBeenCalled();
  });

  it('does not send an empty meter ID', async () => {
    const onComplete = vi.fn();

    render(<SmartMeterStep onComplete={onComplete} />);
    fireEvent.click(
      screen.getByRole('button', { name: /send connection request/i }),
    );

    expect((await screen.findByRole('alert')).textContent).toContain(
      'Please enter a valid Smart Meter ID',
    );
    expect(mutateAsync).not.toHaveBeenCalled();
    expect(onComplete).not.toHaveBeenCalled();
  });
});
