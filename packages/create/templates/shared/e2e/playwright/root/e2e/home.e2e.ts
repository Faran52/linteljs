import { expect, test } from '@playwright/test';

test('the home page is headed by the project', async ({ page }) => {
  await page.goto('/');

  const heading = page.getByRole('heading', { level: 1 });

  await expect(heading).toHaveText('linteljs-project-name');
});

test('the header leads to the contact page', async ({ page }) => {
  await page.goto('/');

  const header = page.getByRole('banner');
  const contact = header.getByRole('link', { name: 'Contact' });

  await contact.click();

  const heading = page.getByRole('heading', { level: 1 });

  await expect(heading).toHaveText('Contact');
});
