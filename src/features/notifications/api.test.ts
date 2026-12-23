import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { categoryFromToken, categoryLabel, unsubscribe } from './api';

vi.mock('#/env', () => ({
  env: { VITE_API_BASE_URL: 'http://api.test' },
}));

const fetchMock = vi.fn<typeof fetch>();

describe('unsubscribe', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    fetchMock.mockReset();
  });

  it('POSTs the token in the query string with no body', async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ category: 'trading' }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      }),
    );

    await expect(unsubscribe('abc.def')).resolves.toEqual({
      category: 'trading',
    });

    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe(
      'http://api.test/api/v1/notifications/unsubscribe?token=abc.def',
    );
    expect(init?.method).toBe('POST');
    expect(init?.body).toBeUndefined();
  });

  it('throws the gateway error code', async () => {
    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify({
          error: { code: 'UNSUBSCRIBE_LINK_EXPIRED', message: 'Expired' },
        }),
        { status: 410, headers: { 'content-type': 'application/json' } },
      ),
    );

    await expect(unsubscribe('abc.def')).rejects.toMatchObject({
      status: 410,
      code: 'UNSUBSCRIBE_LINK_EXPIRED',
    });
  });
});

describe('categoryLabel', () => {
  it.each([
    ['trading', 'trading'],
    ['device_alerts', 'device alert'],
    ['new_thing', 'new thing'],
  ])('labels %s as %s', (category, label) => {
    expect(categoryLabel(category)).toBe(label);
  });
});

describe('categoryFromToken', () => {
  const tokenWith = (payload: string) => `${btoa(payload)}.signature`;

  it('reads the category from the token payload', () => {
    expect(categoryFromToken(tokenWith('{"c":"device_alerts"}'))).toBe(
      'device_alerts',
    );
  });

  it.each([
    ['not base64', 'abc.def'],
    ['an unknown category', tokenWith('{"c":"security"}')],
    ['no category', tokenWith('{}')],
  ])('returns undefined for %s', (_, token) => {
    expect(categoryFromToken(token)).toBeUndefined();
  });
});
