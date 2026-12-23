// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useUnsubscribe } from '#/features/notifications/hooks';
import { ApiError } from '#/lib/api-client';
import UnsubscribeView from './UnsubscribeView';

vi.mock('#/features/notifications/hooks', () => ({ useUnsubscribe: vi.fn() }));
vi.mock('@tanstack/react-router', () => ({
  Link: ({ children }: { children: React.ReactNode }) => <a>{children}</a>,
}));

const mutate = vi.fn<(variables: { token: string }) => void>();

function mockMutation(state: Record<string, unknown> = {}) {
  vi.mocked(useUnsubscribe).mockReturnValue({
    mutate,
    isPending: false,
    isSuccess: false,
    error: null,
    data: undefined,
    ...state,
  } as unknown as ReturnType<typeof useUnsubscribe>);
}

function openPage(search: string) {
  window.history.replaceState(null, '', `/unsubscribe${search}`);
  render(<UnsubscribeView />);
}

describe('UnsubscribeView', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockMutation();
  });

  afterEach(() => {
    cleanup();
  });

  it('waits for a click before unsubscribing', () => {
    openPage('?token=abc.def');

    expect(mutate).not.toHaveBeenCalled();
    screen.getByRole('button', { name: 'Unsubscribe' }).click();
    expect(mutate).toHaveBeenCalledWith({ token: 'abc.def' });
  });

  it('names the category from the link in the title', () => {
    openPage(`?token=${btoa('{"c":"trading"}')}.signature`);

    expect(
      screen.getByRole('heading', {
        name: 'Unsubscribe from trading emails?',
      }),
    ).toBeTruthy();
  });

  it('disables the button when the link has no token', () => {
    openPage('');

    expect(screen.getByText('This link is missing its token.')).toBeTruthy();
    expect(
      screen
        .getByRole('button', { name: 'Unsubscribe' })
        .hasAttribute('disabled'),
    ).toBe(true);
  });

  it('shows the category after unsubscribing', () => {
    mockMutation({ isSuccess: true, data: { category: 'device_alerts' } });
    openPage('?token=abc.def');

    expect(
      screen.getByText(/You won.t get device alert emails anymore/),
    ).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Unsubscribe' })).toBeNull();
  });

  it.each([
    [400, 'UNSUBSCRIBE_LINK_INVALID', 'This link is not valid.'],
    [410, 'UNSUBSCRIBE_LINK_EXPIRED', 'This link has expired.'],
    [403, 'UNSUBSCRIBE_NOT_ALLOWED', "Security emails can't be turned off."],
  ])('explains a %i %s error', (status, code, message) => {
    mockMutation({
      error: new ApiError(
        status,
        code,
        'raw message',
        undefined,
        [],
        undefined,
      ),
    });
    openPage('?token=abc.def');

    expect(screen.getByText(new RegExp(message))).toBeTruthy();
    expect(screen.queryByText('raw message')).toBeNull();
    expect(
      screen
        .getByRole('button', { name: 'Unsubscribe' })
        .hasAttribute('disabled'),
    ).toBe(true);
  });

  it('shows the request ID for server errors', () => {
    mockMutation({
      error: new ApiError(
        500,
        'INTERNAL_ERROR',
        'Something went wrong',
        'req-1',
        [],
        undefined,
      ),
    });
    openPage('?token=abc.def');

    expect(screen.getByText('Something went wrong')).toBeTruthy();
    expect(screen.getByText('Request ID: req-1')).toBeTruthy();
  });
});
