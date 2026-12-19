import { expect } from '@playwright/test';

const apiBaseUrl = 'http://127.0.0.1:5001/api';

export function uniqueEmail(prefix = 'e2e') {
  return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2)}@example.test`;
}

export async function registerThroughUi(page, { name = 'E2E User', email = uniqueEmail(), password = 'valid-password' } = {}) {
  await page.goto('/register');
  await page.getByLabel('Full name').fill(name);
  await page.getByLabel('Email address').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page).toHaveURL(/\/$/);
  return { name, email, password };
}

export async function registerViaApi(request, { name = 'E2E User', email = uniqueEmail(), password = 'valid-password' } = {}) {
  const response = await request.post(`${apiBaseUrl}/auth/register`, {
    data: { name, email, password },
  });
  expect(response.status()).toBe(201);
  const body = await response.json();
  return { ...body, email, password };
}

export async function loginThroughUi(page, { email, password = 'valid-password' }) {
  await page.goto('/login');
  await page.getByLabel('Email address').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(/\/$/);
}
