import { test, expect } from '@playwright/test';
import { registerThroughUi } from './helpers.js';

async function createTask(page, { title, status = 'todo', priority = 'medium', dueDate = '' }) {
  await page.getByRole('button', { name: 'Create task' }).click();
  await page.getByLabel('Task title').fill(title);
  await page.getByLabel('Status').selectOption(status);
  await page.getByLabel('Priority').selectOption(priority);
  if (dueDate) await page.getByLabel('Due date').fill(dueDate);
  const taskCreated = page.waitForResponse(response =>
    response.url().endsWith('/api/tasks') && response.request().method() === 'POST',
  );
  await page.getByRole('button', { name: 'Create task' }).last().click();
  expect((await taskCreated).status()).toBe(201);
  await expect(page.getByText(title, { exact: true })).toBeVisible({ timeout: 10_000 });
}

test('task creation, editing, search, filters, and deletion work from the dashboard', async ({ page }) => {
  await registerThroughUi(page);
  const future = new Date();
  future.setDate(future.getDate() + 10);
  const dueDate = `${future.getFullYear()}-${String(future.getMonth() + 1).padStart(2, '0')}-${String(future.getDate()).padStart(2, '0')}`;

  await createTask(page, { title: 'Alpha project task', status: 'todo', priority: 'high', dueDate });
  await createTask(page, { title: 'Beta completed task', status: 'completed', priority: 'low' });

  const search = page.getByPlaceholder('Search tasks…');
  await search.fill('Alpha');
  await expect(page.getByText('Alpha project task', { exact: true })).toBeVisible();
  await expect(page.getByText('Beta completed task', { exact: true })).toHaveCount(0);
  await search.fill('');

  const filters = page.getByRole('combobox');
  await filters.nth(0).selectOption('completed');
  await expect(page.getByText('Beta completed task', { exact: true })).toBeVisible();
  await expect(page.getByText('Alpha project task', { exact: true })).toHaveCount(0);
  await filters.nth(0).selectOption('');
  await filters.nth(1).selectOption('high');
  await expect(page.getByText('Alpha project task', { exact: true })).toBeVisible();
  await expect(page.getByText('Beta completed task', { exact: true })).toHaveCount(0);
  await filters.nth(1).selectOption('');

  const alphaTitle = page.getByText('Alpha project task', { exact: true });
  const alphaRow = alphaTitle.locator('xpath=../..');
  await alphaRow.getByRole('button', { name: 'Edit' }).click();
  await expect(page.getByRole('heading', { name: 'Edit task' })).toBeVisible();
  await page.getByLabel('Task title').fill('Alpha updated task');
  await page.getByLabel('Status').selectOption('in-progress');
  await page.getByLabel('Priority').selectOption('medium');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByText('Alpha updated task', { exact: true })).toBeVisible({ timeout: 10_000 });
  const updatedRow = page.getByText('Alpha updated task', { exact: true }).locator('xpath=../..');
  await expect(updatedRow.getByText('In progress', { exact: true })).toBeVisible();

  page.once('dialog', dialog => dialog.accept());
  const betaRow = page.getByText('Beta completed task', { exact: true }).locator('xpath=../..');
  await betaRow.getByRole('button', { name: 'Delete' }).click();
  await expect(page.getByText('Beta completed task', { exact: true })).toHaveCount(0);
});

test('Kanban drag and drop persists a task status change', async ({ page }) => {
  await registerThroughUi(page);
  await createTask(page, { title: 'Drag me to completed', status: 'todo', priority: 'medium' });
  await page.goto('/board');

  const card = page.locator('article[draggable="true"]').filter({ hasText: 'Drag me to completed' });
  const completedColumn = page.getByRole('heading', { name: 'Completed', exact: true }).locator('xpath=../..');
  await card.dragTo(completedColumn);
  await expect(completedColumn.getByText('Drag me to completed')).toBeVisible();

  await page.reload();
  const persistedColumn = page.getByRole('heading', { name: 'Completed', exact: true }).locator('xpath=../..');
  await expect(persistedColumn.getByText('Drag me to completed')).toBeVisible();
});

test('calendar and timeline show dated tasks and dashboard exposes due-today statistics', async ({ page }) => {
  await registerThroughUi(page);
  const date = await page.evaluate(() => {
    const today = new Date();
    return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  });
  await createTask(page, { title: 'Due today task', status: 'todo', priority: 'high', dueDate: date });

  await page.goto('/calendar');
  await expect(page.getByRole('button', { name: 'Due today task' })).toBeVisible();
  await page.goto('/timeline');
  await expect(page.getByText('Due today task', { exact: true })).toBeVisible();

  await page.goto('/');
  const overdueCard = page.getByText('Overdue', { exact: true }).locator('xpath=../..');
  await expect(overdueCard).toContainText('0');
});
