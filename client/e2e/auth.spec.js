import { test, expect } from '@playwright/test';
import { loginThroughUi, registerThroughUi, uniqueEmail } from './helpers.js';

test('registration creates a session that survives refresh; logout clears it and login works', async ({ page }) => {
  const credentials = await registerThroughUi(page);
  await expect(page.getByText(`Welcome, ${credentials.name.split(' ')[0]}`)).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Your tasks' })).toBeVisible();
  await expect(page.evaluate(() => localStorage.getItem('taskflow_token'))).resolves.toBeTruthy();

  await page.reload();
  await expect(page.getByRole('heading', { name: 'Your tasks' })).toBeVisible();

  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.evaluate(() => localStorage.getItem('taskflow_token'))).resolves.toBeNull();

  await loginThroughUi(page, credentials);
  await expect(page.getByRole('heading', { name: 'Your tasks' })).toBeVisible();
});

test('direct registration route opens the registration form', async ({ page }) => {
  await page.goto('/register');
  await expect(page.getByRole('heading', { name: 'Create your account' })).toBeVisible();
  await expect(page.getByLabel('Full name')).toBeVisible();

  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('heading', { name: 'Sign in to your space' })).toBeVisible();
  await page.getByRole('button', { name: 'Create one' }).click();
  await expect(page.getByRole('heading', { name: 'Create your account' })).toBeVisible();

  await page.goto('/login');
  await expect(page.getByRole('heading', { name: 'Sign in to your space' })).toBeVisible();
});

test('protected routes redirect unauthenticated users to login', async ({ page }) => {
  await page.goto('/board');
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole('heading', { name: 'Sign in to your space' })).toBeVisible();
});

test('invalid login shows the server error without authenticating', async ({ page }) => {
  await page.goto('/login');
  await page.getByLabel('Email address').fill(uniqueEmail('missing'));
  await page.getByLabel('Password').fill('incorrect-password');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByText('Email or password is incorrect.')).toBeVisible();
  await expect(page).toHaveURL(/\/login$/);
});
