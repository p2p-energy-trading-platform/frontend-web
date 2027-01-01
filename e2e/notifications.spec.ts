import { expect, test } from './fixtures';

const NOTIFICATIONS_PATH = '/api/v1/notifications';
const UNREAD_COUNT_PATH = `${NOTIFICATIONS_PATH}/unread-count`;
const READ_ALL_PATH = `${NOTIFICATIONS_PATH}/read-all`;

test('notification bell opens the inbox and mark-all remains global', async ({
  page,
  api,
}) => {
  api.signIn();
  const notifications = [
    {
      id: 'trade-1',
      type: 'trade.sold',
      category: 'trading',
      title: 'Energy trade completed',
      body: 'Your energy trade has completed.',
      actionUrl: '/trades/trade-1',
      data: {},
      occurredAt: new Date().toISOString(),
    },
    {
      id: 'security-1',
      type: 'security.login',
      category: 'security',
      title: 'New sign-in',
      body: 'A new sign-in was detected.',
      data: {},
      occurredAt: new Date().toISOString(),
    },
  ];

  api.on('GET', NOTIFICATIONS_PATH, (route) => {
    const category = new URL(route.request().url()).searchParams.get(
      'category',
    );
    return {
      body: {
        notifications: category
          ? notifications.filter((item) => item.category === category)
          : notifications,
      },
    };
  });
  api.on('GET', UNREAD_COUNT_PATH, {
    body: { unreadCount: notifications.length },
  });
  api.on('POST', READ_ALL_PATH, { body: { unreadCount: 0 } });

  await page.goto('/dashboard');
  const bell = page.getByRole('button', { name: 'Notifications' });
  // The dashboard's first load in the dev server can take about 5 s.
  await expect(bell).toBeVisible({ timeout: 15_000 });
  await expect(bell).toContainText('2');
  await bell.click();

  await expect(
    page.getByRole('menuitem', { name: /Energy trade completed/ }),
  ).toBeVisible();
  await page.getByRole('menuitem', { name: 'See all' }).click();

  await expect(page).toHaveURL('/notifications');
  // The bell menu fades out after navigating; wait so its items are not matched below.
  await expect(page.getByRole('menu')).toBeHidden();
  await expect(
    page.getByRole('heading', { level: 1, name: 'Notifications' }),
  ).toBeVisible();
  await expect(page.getByText('Energy trade completed')).toBeVisible();

  await page.getByRole('button', { name: 'Trading' }).click();
  await expect(page.getByRole('button', { name: 'Trading' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await page.getByRole('button', { name: 'Mark all read' }).click();

  await expect
    .poll(() =>
      api.requests.filter((request) => request.path === READ_ALL_PATH),
    )
    .toHaveLength(1);
  const readAllRequest = api.requests.find(
    (request) => request.path === READ_ALL_PATH,
  );
  expect(readAllRequest?.body).toEqual({ upTo: expect.any(String) });
});
