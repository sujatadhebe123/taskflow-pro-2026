import { test, expect } from '@playwright/test';
import { registerThroughUi } from './helpers.js';

test('mobile navigation, task dialog, and main content fit the viewport', async ({ page }) => {
  await registerThroughUi(page);
  await expect(page.getByRole('heading', { name: 'Your tasks' })).toBeVisible();
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

  await page.locator('header button').click();
  await page.getByRole('link', { name: 'Projects' }).click();
  await expect(page.getByRole('heading', { name: 'Organize by project' })).toBeVisible();
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

  await page.goto('/');
  await page.getByRole('button', { name: 'Create task' }).click();
  await expect(page.getByRole('heading', { name: 'Create a task' })).toBeVisible();
  await expect(page.getByLabel('Task title')).toBeVisible();
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});
