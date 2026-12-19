import { test, expect } from '@playwright/test';
import { loginThroughUi, registerThroughUi, registerViaApi } from './helpers.js';

const apiBaseUrl = 'http://127.0.0.1:5001/api';

test('project CRUD and task-project association preserve tasks when a project is deleted', async ({ page }) => {
  await registerThroughUi(page);
  await page.goto('/projects');
  await page.getByRole('button', { name: 'New project' }).click();
  await page.getByLabel('Project name').fill('E2E project');
  await page.getByLabel('Description').fill('Project association coverage');
  await page.locator('form').getByRole('button', { name: 'Create project' }).click();
  await expect(page.getByRole('heading', { name: 'E2E project' })).toBeVisible();

  const initialProjectCard = page.locator('article').filter({ hasText: 'E2E project' });
  await initialProjectCard.getByRole('button').first().click();
  await expect(page.getByRole('heading', { name: 'Edit project' })).toBeVisible();
  await page.getByLabel('Project name').fill('E2E project renamed');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByRole('heading', { name: 'E2E project renamed' })).toBeVisible();

  await page.goto('/');
  await page.getByRole('button', { name: 'Create task' }).click();
  await page.getByLabel('Task title').fill('Task in E2E project');
  await page.getByLabel('Project').selectOption({ label: 'E2E project renamed' });
  await page.getByRole('button', { name: 'Create task' }).last().click();
  const taskRow = page.getByText('Task in E2E project', { exact: true }).locator('xpath=../..');
  await expect(taskRow).toContainText('E2E project renamed');

  await page.goto('/projects');
  const projectCard = page.locator('article').filter({ hasText: 'E2E project renamed' });
  await expect(projectCard).toContainText('1');
  page.once('dialog', dialog => dialog.accept());
  await projectCard.getByRole('button').nth(1).click();

  await page.goto('/');
  const retainedTask = page.getByText('Task in E2E project', { exact: true }).locator('xpath=../..');
  await expect(retainedTask).toContainText('Personal');
});

test('workspace UI adds an existing user and membership revocation refreshes the member view', async ({ page, request }) => {
  const admin = await registerViaApi(request, { name: 'Workspace Admin' });
  const member = await registerViaApi(request, { name: 'Workspace Member' });

  await loginThroughUi(page, { email: admin.email, password: admin.password });
  await page.goto('/team');
  const workspaceName = `E2E workspace ${Date.now()}`;
  await page.getByPlaceholder('Workspace name').fill(workspaceName);
  await page.getByRole('button', { name: 'Create', exact: true }).click();
  const workspaceButton = page.getByRole('button', { name: new RegExp(workspaceName) });
  await expect(workspaceButton).toBeVisible();
  await page.getByPlaceholder('member@example.com').fill(member.email);
  await page.getByRole('button', { name: 'Add member' }).click();
  await expect(page.getByText('Member added')).toBeVisible();
  await expect(page.getByText('Workspace Member')).toBeVisible();

  const workspaceResponse = await request.get(`${apiBaseUrl}/workspaces`, {
    headers: { Authorization: `Bearer ${admin.token}` },
  });
  const workspaceList = await workspaceResponse.json();
  const workspace = workspaceList.workspaces.find(item => item.name === workspaceName);
  const memberRecord = workspace.members.find(item => String(item.user._id) === String(member.user.id));
  expect(memberRecord).toBeTruthy();

  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page).toHaveURL(/\/login$/);
  await loginThroughUi(page, { email: member.email, password: member.password });
  await page.goto('/team');
  await expect(page.getByRole('button', { name: new RegExp(workspaceName) })).toBeVisible();
  await page.waitForLoadState('networkidle');

  const removal = await request.delete(
    `${apiBaseUrl}/workspaces/${workspace._id}/members/${memberRecord._id}`,
    { headers: { Authorization: `Bearer ${admin.token}` } },
  );
  expect(removal.status()).toBe(200);
  await expect(page.getByText('Your workspace membership was removed.')).toBeVisible();
  await expect(page.getByText('No workspaces yet. Create one above.')).toBeVisible();
});

test('assistant page renders successful mocked plans and reports provider errors', async ({ page }) => {
  await registerThroughUi(page);
  await page.goto('/assistant');
  await page.locator('textarea').fill('Plan a sample app.');

  await page.route('**/api/assistant/plan', async route => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        plan: {
          summary: 'A sample plan',
          tasks: [{ title: 'Build the sample', description: 'Create the first slice.', priority: 'high', estimatedHours: 3 }],
        },
      }),
    });
  });
  await page.getByRole('button', { name: 'Generate project plan' }).click();
  await expect(page.getByRole('heading', { name: 'Suggested plan' })).toBeVisible();
  await expect(page.getByText('Build the sample')).toBeVisible();

  await page.unroute('**/api/assistant/plan');
  await page.route('**/api/assistant/plan', async route => {
    await route.fulfill({
      status: 503,
      contentType: 'application/json',
      body: JSON.stringify({ message: 'AI assistant is not configured.' }),
    });
  });
  await page.getByRole('button', { name: 'Generate project plan' }).click();
  await expect(page.getByText('AI assistant is not configured.')).toBeVisible();
});
