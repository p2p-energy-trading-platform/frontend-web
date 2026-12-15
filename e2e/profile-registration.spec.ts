import { expect, test } from './fixtures';

for (const width of [390, 1440]) {
  test(`profile meter form can be cancelled at ${width}px without sending a claim`, async ({
    page,
    api,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ colorScheme: 'dark' });
    api.signIn();
    api.on('GET', '/api/v1/iot/houses', { body: { houses: [] } });
    api.on('GET', '/api/v1/registration/me', { body: { has_meter: false } });
    api.on('GET', '/api/v1/kyc', { body: null });
    await page.goto('/profile');
    const open = page.getByRole('button', { name: 'Register a smart meter' });
    await open.click();
    const form = page
      .locator('form')
      .filter({ has: page.getByLabel('Smart Meter ID') });
    const send = form.getByRole('button', { name: 'Send request' });
    const cancel = form.getByRole('button', { name: 'Cancel' });
    await expect(send).toBeVisible();
    await page.getByLabel('Smart Meter ID').fill('MTR-7829-XY');
    const card = page.locator('[data-slot="card"]').filter({ has: form });
    await card.screenshot({ path: test.info().outputPath('meter.png') });
    const primary = await send.boundingBox();
    expect(primary).not.toBeNull();
    expect(await cancel.boundingBox()).toMatchObject({
      y: primary?.y,
      height: primary?.height,
    });
    await cancel.click();
    await expect(open).toBeVisible();
    expect(
      api.requests.filter(({ path }) => path === '/api/v1/registration/claim'),
    ).toHaveLength(0);
  });
}

for (const profile of [false, true]) {
  test(`${profile ? 'profile' : 'signup'} links meter validation to the input and clears it on edit`, async ({
    page,
    api,
  }) => {
    api.signIn();
    api.on('GET', '/api/v1/iot/houses', { body: { houses: [] } });
    api.on('GET', '/api/v1/registration/me', { body: { has_meter: false } });
    api.on('GET', '/api/v1/kyc', { body: null });
    api.on('POST', '/api/v1/registration/claim', {
      status: 400,
      body: {
        error: {
          code: 'BAD_REQUEST',
          message: 'Invalid request',
          details: [
            {
              location: 'body',
              path: '/meter_id',
              message: 'Unknown meter ID',
            },
          ],
        },
      },
    });
    await page.goto(profile ? '/profile' : '/sign-up?step=smart-meter');
    if (profile)
      await page
        .getByRole('button', { name: 'Register a smart meter' })
        .click();
    const input = page.getByLabel('Smart Meter ID');
    await input.fill('MTR-0000-XX');
    await page
      .getByRole('button', {
        name: profile ? 'Send request' : 'Send Connection Request',
      })
      .click();
    await expect(input).toHaveAccessibleDescription('Unknown meter ID');
    await expect(input).toHaveAttribute('aria-invalid', 'true');
    await expect(page.getByText('Unknown meter ID')).toHaveCount(1);
    await input.fill('MTR-7829-XY');
    await expect(page.getByText('Unknown meter ID')).toHaveCount(0);
    await expect(input).not.toHaveAttribute('aria-invalid', 'true');
  });
}
