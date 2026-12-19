import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canAssignToUser,
  canGrantWorkspaceRole,
  hasCircularDependency,
  isValidObjectId,
  isWorkspaceMember,
  verifySocketToken,
} from '../utils/securityValidation.js';

test('task status vocabulary is stable', () => {
  const statuses = ['todo', 'in-progress', 'completed'];
  assert.equal(statuses.length, 3);
  assert.ok(statuses.includes('in-progress'));
});

test('completion rate handles empty and non-empty task sets', () => {
  const rate = (completed, total) => total ? Math.round((completed / total) * 100) : 0;
  assert.equal(rate(0, 0), 0);
  assert.equal(rate(3, 4), 75);
});

test('manager cannot grant elevated workspace roles', () => {
  assert.equal(canGrantWorkspaceRole('member', 'member'), true);
  assert.equal(canGrantWorkspaceRole('manager', 'member'), true);
  assert.equal(canGrantWorkspaceRole('manager', 'manager'), false);
  assert.equal(canGrantWorkspaceRole('manager', 'admin'), false);
  assert.equal(canGrantWorkspaceRole('admin', 'manager'), true);
  assert.equal(canGrantWorkspaceRole('admin', 'admin'), true);
});

test('task dependency cycle detection finds a path back to the task', async () => {
  const graph = new Map([
    ['a', ['b']],
    ['b', ['c']],
    ['c', ['a']],
  ]);
  assert.equal(await hasCircularDependency('a', ['b'], async id => graph.get(id) || []), true);
  assert.equal(await hasCircularDependency('x', ['b'], async id => graph.get(id) || []), false);
});

test('ObjectId validation rejects malformed task and assignment IDs', () => {
  assert.equal(isValidObjectId('507f1f77bcf86cd799439011'), true);
  assert.equal(isValidObjectId('not-an-object-id'), false);
  assert.equal(isValidObjectId('abcdefghijkl'), false);
  assert.equal(isValidObjectId(''), false);
});

test('task assignment requires an existing user and shared workspace', async () => {
  const ownerId = '507f1f77bcf86cd799439011';
  const assignedId = '507f191e810c19729de860ea';

  assert.equal(await canAssignToUser(
    ownerId,
    assignedId,
    async () => ({ _id: assignedId }),
    async () => ({ _id: '507f1f77bcf86cd799439012' }),
  ), true);

  assert.equal(await canAssignToUser(
    ownerId,
    assignedId,
    async () => null,
    async () => ({ _id: '507f1f77bcf86cd799439012' }),
  ), false);

  assert.equal(await canAssignToUser(
    ownerId,
    assignedId,
    async () => ({ _id: assignedId }),
    async () => null,
  ), false);
});

test('socket workspace authorization requires membership lookup', async () => {
  const workspaceId = '507f1f77bcf86cd799439011';
  const userId = '507f191e810c19729de860ea';

  assert.equal(await isWorkspaceMember(workspaceId, userId, async () => ({ _id: workspaceId })), true);
  assert.equal(await isWorkspaceMember(workspaceId, userId, async () => null), false);
  assert.equal(await isWorkspaceMember('invalid', userId, async () => ({ _id: workspaceId })), false);
});

test('socket JWT verification accepts a signed token and rejects an invalid token', async () => {
  const jwt = await import('jsonwebtoken');
  const secret = 'test-only-secret';
  const token = jwt.default.sign({ id: '507f191e810c19729de860ea' }, secret);

  assert.equal(await verifySocketToken(token, secret, async () => ({ _id: '507f191e810c19729de860ea' })) !== null, true);
  assert.equal(await verifySocketToken('invalid-token', secret, async () => ({ _id: '507f191e810c19729de860ea' })), null);
});
