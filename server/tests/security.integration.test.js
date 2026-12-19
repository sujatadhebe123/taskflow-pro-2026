import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import request from 'supertest';
import { io as socketClient } from 'socket.io-client';
import { createApplication } from '../app.js';
import Activity from '../models/Activity.js';
import Notification from '../models/Notification.js';
import Project from '../models/Project.js';
import Task from '../models/Task.js';
import User from '../models/User.js';
import Workspace from '../models/Workspace.js';

const jwtSecret = 'taskflow-integration-test-secret';
process.env.JWT_SECRET = jwtSecret;

let replicaSet;
let application;
let baseUrl;

before(async () => {
  replicaSet = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  await mongoose.connect(replicaSet.getUri());
  application = createApplication();
  await new Promise((resolve, reject) => {
    application.httpServer.once('error', reject);
    application.httpServer.listen(0, '127.0.0.1', resolve);
  });
  baseUrl = `http://127.0.0.1:${application.httpServer.address().port}`;
});

beforeEach(async () => {
  await Promise.all([
    Activity.deleteMany({}),
    Notification.deleteMany({}),
    Project.deleteMany({}),
    Task.deleteMany({}),
    User.deleteMany({}),
    Workspace.deleteMany({}),
  ]);
});

after(async () => {
  if (application) await new Promise(resolve => application.io.close(resolve));
  await mongoose.disconnect();
  if (replicaSet) await replicaSet.stop();
});

async function createUser(email) {
  return User.create({ name: email.split('@')[0], email, password: 'test-password' });
}

function tokenFor(user) {
  return jwt.sign({ id: String(user._id) }, jwtSecret, { expiresIn: '1h' });
}

function api(token) {
  const authorized = (method, path) => request(application.app)[method](path)
    .set('Authorization', `Bearer ${token}`);
  return {
    get: path => authorized('get', path),
    post: path => authorized('post', path),
    patch: path => authorized('patch', path),
    delete: path => authorized('delete', path),
  };
}

async function createWorkspace(admin, name = 'Integration workspace') {
  const response = await api(tokenFor(admin)).post('/api/workspaces').send({ name });
  assert.equal(response.status, 201);
  return response.body.workspace;
}

async function addMember(admin, workspaceId, user, role = 'member') {
  return api(tokenFor(admin))
    .post(`/api/workspaces/${workspaceId}/members`)
    .send({ email: user.email, role });
}

async function createTask(token, data) {
  return api(token).post('/api/tasks').send({ title: 'Integration task', ...data });
}

function connectSocket(token) {
  return new Promise((resolve, reject) => {
    const socket = socketClient(baseUrl, {
      auth: token ? { token } : {},
      transports: ['websocket'],
      reconnection: false,
      timeout: 3000,
    });
    socket.once('connect', () => resolve(socket));
    socket.once('connect_error', error => {
      socket.close();
      reject(error);
    });
  });
}

function joinWorkspace(socket, workspaceId) {
  return new Promise(resolve => socket.emit('workspace:join', workspaceId, resolve));
}

test('personal task and workspace CRUD behavior remains available', async () => {
  const owner = await createUser('owner-existing@example.test');
  const token = tokenFor(owner);

  const taskResponse = await createTask(token, {});
  assert.equal(taskResponse.status, 201);
  assert.equal(taskResponse.body.task.workspace, null);
  const listResponse = await api(token).get('/api/tasks');
  assert.equal(listResponse.status, 200);
  assert.equal(listResponse.body.tasks.length, 1);

  const workspace = await createWorkspace(owner);
  const workspacesResponse = await api(token).get('/api/workspaces');
  assert.equal(workspacesResponse.status, 200);
  assert.equal(workspacesResponse.body.workspaces[0]._id, workspace._id);
});

test('registration, login, and protected routes enforce valid sessions', async () => {
  const registration = await request(application.app)
    .post('/api/auth/register')
    .send({ name: '  Auth User  ', email: 'AUTH.USER@example.test', password: 'valid-password' });
  assert.equal(registration.status, 201);
  assert.equal(registration.body.user.name, 'Auth User');
  assert.equal(registration.body.user.email, 'auth.user@example.test');
  assert.ok(registration.body.token);

  const duplicate = await request(application.app)
    .post('/api/auth/register')
    .send({ name: 'Duplicate', email: 'auth.user@example.test', password: 'valid-password' });
  assert.equal(duplicate.status, 409);

  const invalid = await request(application.app)
    .post('/api/auth/register')
    .send({ name: ' ', email: 'not-an-email', password: 'short' });
  assert.equal(invalid.status, 400);

  const badLogin = await request(application.app)
    .post('/api/auth/login')
    .send({ email: 'auth.user@example.test', password: 'incorrect-password' });
  assert.equal(badLogin.status, 401);

  const login = await request(application.app)
    .post('/api/auth/login')
    .send({ email: 'auth.user@example.test', password: 'valid-password' });
  assert.equal(login.status, 200);
  assert.ok(login.body.token);

  assert.equal((await request(application.app).get('/api/auth/me')).status, 401);
  assert.equal((await request(application.app).get('/api/tasks')).status, 401);
  const me = await request(application.app)
    .get('/api/auth/me')
    .set('Authorization', `Bearer ${login.body.token}`);
  assert.equal(me.status, 200);
  assert.equal(me.body.user.email, 'auth.user@example.test');
});

test('task and project routes preserve owner isolation, filters, associations, and statistics', async () => {
  const owner = await createUser('functional-owner@example.test');
  const otherOwner = await createUser('functional-other@example.test');
  const token = tokenFor(owner);
  const otherToken = tokenFor(otherOwner);

  const projectResponse = await api(token).post('/api/projects').send({
    name: 'Functional project',
    description: 'API test project',
    color: 'blue',
  });
  assert.equal(projectResponse.status, 201);
  const projectId = projectResponse.body.project._id;

  const overdueTask = await createTask(token, {
    title: 'Searchable overdue task',
    status: 'todo',
    priority: 'high',
    dueDate: '2020-01-01',
    project: projectId,
  });
  const completedTask = await createTask(token, {
    title: 'Completed task',
    status: 'completed',
    priority: 'medium',
    dueDate: '2020-01-02',
  });
  const activeTask = await createTask(token, {
    title: 'Active future task',
    status: 'in-progress',
    priority: 'low',
    dueDate: '2030-01-01',
  });
  assert.deepEqual(
    [overdueTask.status, completedTask.status, activeTask.status],
    [201, 201, 201],
  );

  const filtered = await api(token).get('/api/tasks?status=todo&priority=high&search=Searchable');
  assert.equal(filtered.status, 200);
  assert.deepEqual(filtered.body.tasks.map(task => task._id), [overdueTask.body.task._id]);

  const ordered = await api(token).get('/api/tasks');
  assert.deepEqual(
    ordered.body.tasks.map(task => task._id),
    [overdueTask.body.task._id, completedTask.body.task._id, activeTask.body.task._id],
  );

  const projectList = await api(token).get('/api/projects');
  assert.equal(projectList.body.projects[0].taskCount, 1);
  const summary = await api(token).get('/api/analytics/summary');
  assert.equal(summary.body.counts.total, 3);
  assert.equal(summary.body.counts.todo, 1);
  assert.equal(summary.body.counts.inProgress, 1);
  assert.equal(summary.body.counts.completed, 1);
  assert.equal(summary.body.counts.overdue, 1);
  assert.equal(summary.body.counts.highPriority, 1);
  assert.equal(summary.body.completionRate, 33);

  const update = await api(token)
    .patch(`/api/tasks/${overdueTask.body.task._id}`)
    .send({ status: 'completed', priority: 'medium' });
  assert.equal(update.status, 200);
  assert.equal((await api(token).get('/api/analytics/summary')).body.counts.overdue, 0);

  assert.equal((await api(otherToken).get(`/api/tasks?search=Searchable`)).body.tasks.length, 0);
  assert.equal((await api(otherToken).patch(`/api/tasks/${overdueTask.body.task._id}`).send({ title: 'No access' })).status, 404);
  assert.equal((await api(otherToken).delete(`/api/projects/${projectId}`)).status, 404);

  const deletedProject = await api(token).delete(`/api/projects/${projectId}`);
  assert.equal(deletedProject.status, 200);
  const retainedTask = await Task.findById(overdueTask.body.task._id);
  assert.equal(retainedTask.project, null);
});

test('analytics counts overdue tasks by calendar day and excludes completed tasks', async () => {
  const owner = await createUser('calendar-overdue-owner@example.test');
  const token = tokenFor(owner);
  const today = new Date();
  const dueDate = offset => new Date(Date.UTC(
    today.getUTCFullYear(),
    today.getUTCMonth(),
    today.getUTCDate() + offset,
  )).toISOString().slice(0, 10);

  await createTask(token, { title: 'Due yesterday', status: 'todo', dueDate: dueDate(-1) });
  await createTask(token, { title: 'Due today', status: 'todo', dueDate: dueDate(0) });
  await createTask(token, { title: 'Due tomorrow', status: 'todo', dueDate: dueDate(1) });
  await createTask(token, { title: 'Completed yesterday', status: 'completed', dueDate: dueDate(-1) });

  const summary = await api(token).get('/api/analytics/summary');
  assert.equal(summary.status, 200);
  assert.equal(summary.body.counts.overdue, 1);
});

test('workspace activity and notifications are scoped to members and recipients', async () => {
  const admin = await createUser('activity-admin@example.test');
  const member = await createUser('activity-member@example.test');
  const outsider = await createUser('activity-outsider@example.test');
  const workspace = await createWorkspace(admin, 'Activity workspace');

  const added = await addMember(admin, workspace._id, member);
  assert.equal(added.status, 201);
  const membership = added.body.workspace.members.find(
    item => String(item.user._id) === String(member._id),
  );
  assert.ok(membership);

  const memberNotifications = await api(tokenFor(member)).get('/api/notifications');
  assert.equal(memberNotifications.status, 200);
  assert.equal(memberNotifications.body.notifications.length, 1);
  const notificationId = memberNotifications.body.notifications[0]._id;
  assert.equal(memberNotifications.body.notifications[0].readAt, null);
  assert.equal((await api(tokenFor(admin)).get('/api/notifications')).body.notifications.length, 0);

  const read = await api(tokenFor(member)).patch(`/api/notifications/${notificationId}/read`);
  assert.equal(read.status, 200);
  assert.ok(read.body.notification.readAt);
  assert.equal((await api(tokenFor(outsider)).patch(`/api/notifications/${notificationId}/read`)).status, 404);

  const activity = await api(tokenFor(admin)).get(`/api/workspaces/${workspace._id}/activity`);
  assert.equal(activity.status, 200);
  assert.ok(activity.body.activities.some(item => item.action === 'member.added'));
  assert.equal((await api(tokenFor(member)).get(`/api/workspaces/${workspace._id}/activity`)).status, 200);
  assert.equal((await api(tokenFor(outsider)).get(`/api/workspaces/${workspace._id}/activity`)).status, 404);

  const roleChange = await api(tokenFor(admin))
    .patch(`/api/workspaces/${workspace._id}/members/${membership._id}`)
    .send({ role: 'manager' });
  assert.equal(roleChange.status, 200);
  assert.equal((await api(tokenFor(member))
    .patch(`/api/workspaces/${workspace._id}/members/${membership._id}`)
    .send({ role: 'admin' })).status, 403);
});

test('assistant validates prompts and fails safely when Groq is not configured', async () => {
  const user = await createUser('assistant-user@example.test');
  const client = api(tokenFor(user));
  const originalApiKey = process.env.GROQ_API_KEY;
  delete process.env.GROQ_API_KEY;

  try {
    assert.equal((await client.post('/api/assistant/plan').send({ prompt: ' ' })).status, 400);
    assert.equal((await client.post('/api/assistant/plan').send({ prompt: 'x'.repeat(3001) })).status, 400);
    const unavailable = await client.post('/api/assistant/plan').send({ prompt: 'Plan a small project.' });
    assert.equal(unavailable.status, 503);
    assert.match(unavailable.body.message, /not configured/i);
  } finally {
    if (originalApiKey === undefined) delete process.env.GROQ_API_KEY;
    else process.env.GROQ_API_KEY = originalApiKey;
  }
});

test('Managers cannot grant elevated roles; Admins retain role-management access', async () => {
  const admin = await createUser('role-admin@example.test');
  const manager = await createUser('role-manager@example.test');
  const regular = await createUser('role-member@example.test');
  const elevated = await createUser('role-elevated@example.test');
  const workspace = await createWorkspace(admin);

  assert.equal((await addMember(admin, workspace._id, manager, 'manager')).status, 201);
  assert.equal((await addMember(manager, workspace._id, regular, 'manager')).status, 403);
  assert.equal((await addMember(manager, workspace._id, elevated, 'admin')).status, 403);
  assert.equal((await addMember(manager, workspace._id, regular)).status, 201);
  assert.equal((await addMember(admin, workspace._id, elevated, 'admin')).status, 201);
});

test('assignment requires an existing member of the task workspace; removal blocks assignment and evicts sockets', async () => {
  const admin = await createUser('assignment-admin@example.test');
  const member = await createUser('assignment-member@example.test');
  const outsider = await createUser('assignment-outsider@example.test');
  const workspace = await createWorkspace(admin);
  const workspaceMemberResponse = await addMember(admin, workspace._id, member);
  assert.equal(workspaceMemberResponse.status, 201);
  const memberRecord = await Workspace.findById(workspace._id);
  const memberSubdocId = String(memberRecord.members.find(item => String(item.user) === String(member._id))._id);

  const validAssignment = await createTask(tokenFor(admin), {
    workspace: workspace._id,
    assignedTo: String(member._id),
  });
  assert.equal(validAssignment.status, 201);
  assert.equal(String(validAssignment.body.task.assignedTo), String(member._id));

  const outsiderAssignment = await createTask(tokenFor(admin), {
    workspace: workspace._id,
    assignedTo: String(outsider._id),
  });
  assert.equal(outsiderAssignment.status, 400);
  const noWorkspaceAssignment = await createTask(tokenFor(admin), {
    assignedTo: String(member._id),
  });
  assert.equal(noWorkspaceAssignment.status, 400);
  const missingUserAssignment = await createTask(tokenFor(admin), {
    workspace: workspace._id,
    assignedTo: '507f1f77bcf86cd799439099',
  });
  assert.equal(missingUserAssignment.status, 400);

  const blockedRemoval = await api(tokenFor(admin))
    .delete(`/api/workspaces/${workspace._id}/members/${memberSubdocId}`);
  assert.equal(blockedRemoval.status, 409);

  const cleared = await api(tokenFor(admin))
    .patch(`/api/tasks/${validAssignment.body.task._id}`)
    .send({ assignedTo: null });
  assert.equal(cleared.status, 200);

  const memberSocket = await connectSocket(tokenFor(member));
  const joined = await joinWorkspace(memberSocket, workspace._id);
  assert.equal(joined.ok, true);
  const revokedEvent = new Promise(resolve => memberSocket.once('workspace:error', resolve));
  const removal = await api(tokenFor(admin))
    .delete(`/api/workspaces/${workspace._id}/members/${memberSubdocId}`);
  assert.equal(removal.status, 200);
  assert.equal((await revokedEvent).workspaceId, String(workspace._id));
  const serverSocket = application.io.sockets.sockets.get(memberSocket.id);
  assert.equal(serverSocket.rooms.has(`workspace:${workspace._id}`), false);
  assert.equal((await joinWorkspace(memberSocket, workspace._id)).ok, false);

  const afterRemoval = await createTask(tokenFor(admin), {
    workspace: workspace._id,
    assignedTo: String(member._id),
  });
  assert.equal(afterRemoval.status, 400);
  assert.ok(await Task.findById(validAssignment.body.task._id));
  memberSocket.close();
});

test('task create and update reject malformed, duplicate, foreign, mismatched, self, and circular dependencies', async () => {
  const owner = await createUser('dependency-owner@example.test');
  const otherOwner = await createUser('dependency-other@example.test');
  const workspace = await createWorkspace(owner, 'Dependency workspace');
  const otherWorkspace = await createWorkspace(owner, 'Different dependency workspace');
  const token = tokenFor(owner);
  const otherToken = tokenFor(otherOwner);

  const base = await createTask(token, { workspace: workspace._id });
  const dependent = await createTask(token, { workspace: workspace._id });
  const differentScope = await createTask(token, { workspace: otherWorkspace._id });
  const foreign = await createTask(otherToken, {});
  assert.equal(base.status, 201);
  assert.equal(dependent.status, 201);
  assert.equal(differentScope.status, 201);
  assert.equal(foreign.status, 201);

  assert.equal((await createTask(token, { dependencies: 'not-an-array' })).status, 400);
  assert.equal((await createTask(token, { dependencies: [base.body.task._id, base.body.task._id] })).status, 400);
  assert.equal((await createTask(token, { workspace: workspace._id, dependencies: [foreign.body.task._id] })).status, 400);
  assert.equal((await createTask(token, { workspace: workspace._id, dependencies: [differentScope.body.task._id] })).status, 400);

  const validLink = await api(token)
    .patch(`/api/tasks/${dependent.body.task._id}`)
    .send({ dependencies: [base.body.task._id] });
  assert.equal(validLink.status, 200);
  assert.equal((await api(token)
    .patch(`/api/tasks/${dependent.body.task._id}`)
    .send({ dependencies: [base.body.task._id, base.body.task._id] })).status, 400);
  assert.equal((await api(token)
    .patch(`/api/tasks/${dependent.body.task._id}`)
    .send({ dependencies: [dependent.body.task._id] })).status, 400);
  assert.equal((await api(token)
    .patch(`/api/tasks/${base.body.task._id}`)
    .send({ dependencies: [dependent.body.task._id] })).status, 400);
});

test('concurrent task updates cannot commit a circular dependency', async () => {
  const owner = await createUser('concurrent-owner@example.test');
  const workspace = await createWorkspace(owner);
  const token = tokenFor(owner);
  const first = await createTask(token, { workspace: workspace._id });
  const second = await createTask(token, { workspace: workspace._id });

  const results = await Promise.all([
    api(token).patch(`/api/tasks/${first.body.task._id}`).send({ dependencies: [second.body.task._id] }),
    api(token).patch(`/api/tasks/${second.body.task._id}`).send({ dependencies: [first.body.task._id] }),
  ]);
  assert.deepEqual(results.map(result => result.status).sort(), [200, 400]);

  const tasks = await Task.find({ _id: { $in: [first.body.task._id, second.body.task._id] } });
  const byId = new Map(tasks.map(task => [String(task._id), task]));
  for (const task of tasks) {
    for (const dependency of task.dependencies) {
      assert.equal(byId.get(String(dependency)).dependencies.some(id => String(id) === String(task._id)), false);
    }
  }
});

test('Socket.IO rejects unauthenticated connections and non-members, and accepts workspace members', async () => {
  const admin = await createUser('socket-admin@example.test');
  const member = await createUser('socket-member@example.test');
  const outsider = await createUser('socket-outsider@example.test');
  const workspace = await createWorkspace(admin);
  assert.equal((await addMember(admin, workspace._id, member)).status, 201);

  await assert.rejects(connectSocket(null), /Authentication required/);
  await assert.rejects(connectSocket('invalid.jwt.token'), /Invalid or expired authentication token/);

  const memberSocket = await connectSocket(tokenFor(member));
  const outsiderSocket = await connectSocket(tokenFor(outsider));
  assert.equal((await joinWorkspace(memberSocket, workspace._id)).ok, true);
  assert.equal((await joinWorkspace(outsiderSocket, workspace._id)).ok, false);
  memberSocket.close();
  outsiderSocket.close();
});
