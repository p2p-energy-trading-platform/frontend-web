import { apiError, expect, test } from './fixtures';

const UNSUBSCRIBE_PATH = '/api/v1/notifications/unsubscribe';
const TOKEN = `${Buffer.from('{"c":"trading"}').toString('base64url')}.signature`; // payload {c:'trading'}

test.describe('unsubscribe', () => {
  test('unsubscribes only after the button is clicked', async ({
    page,
    api,
  }) => {
    api.on('POST', UNSUBSCRIBE_PATH, { body: { category: 'trading' } });

    await page.goto(`/unsubscribe?token=${TOKEN}`);
    await expect(
      page.getByRole('heading', { name: 'Unsubscribe from trading emails?' }),
    ).toBeVisible();
    expect(api.requests.some((r) => r.path === UNSUBSCRIBE_PATH)).toBe(false);

    await page.getByRole('button', { name: 'Unsubscribe' }).click();

    await expect(
      page.getByText("You won't get trading emails anymore."),
    ).toBeVisible();
  });

  test('explains an expired link', async ({ page, api }) => {
    api.on(
      'POST',
      UNSUBSCRIBE_PATH,
      apiError(410, 'UNSUBSCRIBE_LINK_EXPIRED', 'Expired'),
    );

    await page.goto(`/unsubscribe?token=${TOKEN}`);
    await page.getByRole('button', { name: 'Unsubscribe' }).click();

    await expect(page.getByText(/This link has expired/)).toBeVisible();
  });
});
