import User from '../models/User.js';
import Workspace from '../models/Workspace.js';
import { isValidObjectId, isWorkspaceMember, verifySocketToken } from '../utils/securityValidation.js';

export const authenticateSocket = async (socket, next) => {
  const token = socket.handshake.auth?.token ||
    (typeof socket.handshake.headers.authorization === 'string'
      ? socket.handshake.headers.authorization.replace(/^Bearer\s+/i, '')
      : null);

  if (!token) return next(new Error('Authentication required.'));

  let user;
  try {
    user = await verifySocketToken(
      token,
      process.env.JWT_SECRET,
      (id) => User.findById(id).select('_id name email'),
    );
  } catch {
    return next(new Error('Authentication service unavailable.'));
  }
  if (!user) return next(new Error('Invalid or expired authentication token.'));

  socket.data.user = user;
  next();
};

export const authorizeWorkspaceJoin = async (socket, workspaceId) => {
  const checkMembership = (id) => isWorkspaceMember(
    id,
    socket.data.user._id,
    (workspaceIdValue, userId) => Workspace.exists({
      _id: workspaceIdValue,
      'members.user': userId,
    }),
  );
  if (!await checkMembership(workspaceId)) return { joined: false, message: 'Workspace access denied.' };
  await socket.join(`workspace:${workspaceId}`);
  if (!await checkMembership(workspaceId)) {
    await socket.leave(`workspace:${workspaceId}`);
    return { joined: false, message: 'Workspace access denied.' };
  }
  return { joined: true, workspaceId: String(workspaceId) };
};
