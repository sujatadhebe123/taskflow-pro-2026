import jwt from 'jsonwebtoken';

export const canGrantWorkspaceRole = (actorRole, targetRole) => {
  if (!['member', 'manager', 'admin'].includes(targetRole)) return false;
  if (targetRole === 'member') return true;
  return actorRole === 'admin';
};

export const hasCircularDependency = async (taskId, dependencyIds, loadDependencies) => {
  const startId = String(taskId);
  const visited = new Set();

  const visit = async (currentId) => {
    const id = String(currentId);
    if (id === startId) return true;
    if (visited.has(id)) return false;
    visited.add(id);

    const dependencies = await loadDependencies(id);
    for (const dependency of dependencies || []) {
      if (await visit(dependency)) return true;
    }
    return false;
  };

  for (const dependencyId of dependencyIds || []) {
    if (await visit(dependencyId)) return true;
  }
  return false;
};

export const isValidObjectId = (value) =>
  typeof value === 'string' && /^[a-f\d]{24}$/i.test(value);

export const canAssignToUser = async (workspaceId, assignedId, findUser, findWorkspaceMember) => {
  if (!isValidObjectId(String(assignedId))) return false;
  const assignedUser = await findUser(assignedId);
  if (!assignedUser) return false;
  if (!isValidObjectId(String(workspaceId))) return false;
  return Boolean(await findWorkspaceMember(workspaceId, assignedId));
};

export const isWorkspaceMember = async (workspaceId, userId, findWorkspace) => {
  if (!isValidObjectId(workspaceId)) return false;
  return Boolean(await findWorkspace(workspaceId, userId));
};

export const verifySocketToken = async (token, secret, findUser) => {
  if (!token || !secret) return null;
  let decoded;
  try {
    decoded = jwt.verify(token, secret);
  } catch {
    return null;
  }
  if (!isValidObjectId(decoded.id)) return null;
  return findUser(decoded.id);
};
