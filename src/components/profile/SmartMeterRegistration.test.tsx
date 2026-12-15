import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createQueryClient } from '#/lib/query-client';
import { toast } from '#/components/ui/toast';
import SmartMeterRegistration from './SmartMeterRegistration';

vi.mock('#/features/auth/hooks', () => ({
  useAuthUser: () => ({ data: { userId: 'user-1' } }),
}));

vi.mock('#/features/iot/hooks', () => ({
  useSelectedHouse: () => ({
    house: null,
    isLoading: false,
    error: null,
    refetch: vi.fn(),
  }),
}));

const fetchMock = vi.fn<typeof fetch>();
const registration = {
  has_meter: true,
  registration_id: 'registration-123',
  meter_id: 'MTR-7829-XY',
  approval_status: 'DEWA_APPROVAL_PENDING',
};
const storageKey = 'gridx.smartMeterRegistration.user-1';

function renderRegistration(client = new QueryClient()) {
  render(
    <QueryClientProvider client={client}>
      <SmartMeterRegistration />
    </QueryClientProvider>,
  );
}

describe('SmartMeterRegistration', () => {
  beforeEach(() => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(fetchMock);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    fetchMock.mockReset();
  });

  it('can claim a meter when the server has no registration', async () => {
    fetchMock
      .mockResolvedValueOnce(Response.json({ has_meter: false }))
      .mockResolvedValueOnce(
        Response.json({
          registration_id: registration.registration_id,
          status: 'PENDING',
          message: 'Sent',
        }),
      );
    renderRegistration();
    fireEvent.click(
      await screen.findByRole('button', { name: /register a smart meter/i }),
    );
    expect(screen.queryByRole('button', { name: /skip for now/i })).toBeNull();
    fireEvent.change(screen.getByLabelText('Smart Meter ID'), {
      target: { value: registration.meter_id },
    });
    fireEvent.click(screen.getByRole('button', { name: /send request/i }));
    expect(await screen.findByText(/awaiting DEWA approval/i)).toBeTruthy();
    expect(localStorage.getItem(storageKey)).toContain(
      registration.registration_id,
    );
  });

  it('loads a claim without local storage and checks status using only GET', async () => {
    fetchMock
      .mockResolvedValueOnce(Response.json(registration))
      .mockResolvedValueOnce(
        Response.json({ ...registration, approval_status: 'APPROVED' }),
      );
    renderRegistration();
    const check = await screen.findByRole('button', {
      name: /check DEWA status/i,
    });
    expect(screen.queryByText('Retry verification')).toBeNull();
    fireEvent.click(check);
    expect(await screen.findByText('Approved')).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledTimes(2);
    for (const [url, options] of fetchMock.mock.calls) {
      expect(String(url)).toMatch(/\/api\/v1\/registration\/me$/);
      expect(options?.method ?? 'GET').toBe('GET');
    }
  });

  it.each(['EXPIRED', 'REJECTED'])(
    'retries %s only by explicit request using server IDs',
    async (approval_status) => {
      localStorage.setItem(
        storageKey,
        JSON.stringify({
          registrationId: 'old',
          meterId: 'old',
          status: 'PENDING',
        }),
      );
      fetchMock
        .mockResolvedValueOnce(
          Response.json({ ...registration, approval_status }),
        )
        .mockResolvedValueOnce(
          Response.json({
            ...registration,
            status: 'DEWA_APPROVAL_PENDING',
            message: 'Sent',
          }),
        );
      renderRegistration();
      fireEvent.click(
        await screen.findByRole('button', { name: 'Retry verification' }),
      );
      expect(await screen.findByText(/awaiting DEWA approval/i)).toBeTruthy();
      const [url, options] = fetchMock.mock.calls[1];
      expect(String(url)).toMatch(/\/registration\/reverify$/);
      expect(options?.method).toBe('POST');
      expect(JSON.parse(String(options?.body))).toEqual({
        registration_id: registration.registration_id,
        meter_id: registration.meter_id,
      });
      expect(screen.queryByText('Retry verification')).toBeNull();
    },
  );

  it.each([429, 503, 504, 'offline'] as const)(
    'uses only the global toast for %s during reverification',
    async (failure) => {
      const notify = vi.spyOn(toast, 'add').mockReturnValue('toast-id');
      vi.spyOn(console, 'error').mockImplementation(() => {});
      fetchMock.mockResolvedValueOnce(
        Response.json({ ...registration, approval_status: 'EXPIRED' }),
      );
      if (failure === 'offline') {
        fetchMock.mockRejectedValueOnce(new TypeError('Offline'));
      } else {
        fetchMock.mockResolvedValueOnce(
          Response.json(
            { error: { message: 'Gateway failure', requestId: 'req-retry' } },
            { status: failure },
          ),
        );
      }
      renderRegistration(createQueryClient());
      fireEvent.click(
        await screen.findByRole('button', { name: 'Retry verification' }),
      );
      await waitFor(() => expect(notify).toHaveBeenCalledTimes(1));
      await waitFor(() =>
        expect(
          screen
            .getByRole('button', { name: 'Retry verification' })
            .hasAttribute('disabled'),
        ).toBe(false),
      );
      if (failure === 503 || failure === 504)
        expect(await screen.findByText('Request ID: req-retry')).toBeTruthy();
      expect(screen.queryByRole('alert')).toBeNull();
      expect(screen.queryByText('Gateway failure')).toBeNull();
    },
  );

  it('shows validation details on retry when there is no editable meter field', async () => {
    fetchMock
      .mockResolvedValueOnce(
        Response.json({ ...registration, approval_status: 'EXPIRED' }),
      )
      .mockResolvedValueOnce(
        Response.json(
          {
            error: {
              message: 'Invalid request',
              details: [
                {
                  path: '/meter_id',
                  location: 'body',
                  message: 'Meter is no longer available',
                },
              ],
            },
          },
          { status: 400 },
        ),
      );
    renderRegistration();
    fireEvent.click(
      await screen.findByRole('button', { name: 'Retry verification' }),
    );
    expect((await screen.findByRole('alert')).textContent).toBe(
      'Meter is no longer available',
    );
  });

  it('keeps cached registration read-only when the server is unavailable', async () => {
    localStorage.setItem(
      storageKey,
      JSON.stringify({
        registrationId: 'old',
        meterId: 'old',
        status: 'EXPIRED',
      }),
    );
    fetchMock.mockResolvedValueOnce(Response.json({}, { status: 503 }));
    renderRegistration();
    expect(await screen.findByText(/last known status for old/i)).toBeTruthy();
    expect(screen.queryByText('Retry verification')).toBeNull();
    expect(screen.queryByText('Register a smart meter')).toBeNull();
  });
});
