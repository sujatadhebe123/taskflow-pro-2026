import Workspace from '../models/Workspace.js';
import { asyncHandler } from '../utils/asyncHandler.js';
const rank = { member: 1, manager: 2, admin: 3 };
export const loadWorkspace = asyncHandler(async (req, res, next) => {
  const workspace = await Workspace.findOne({ _id: req.params.workspaceId, 'members.user': req.user.id });
  if (!workspace) return res.status(404).json({ message: 'Workspace not found.' });
  req.workspace = workspace;
  req.membership = workspace.members.find(m => String(m.user) === String(req.user.id));
  next();
});
export const requireRole = (minimum = 'member') => (req, res, next) => {
  if (!req.membership || rank[req.membership.role] < rank[minimum]) return res.status(403).json({ message: `${minimum} role or higher is required.` });
  next();
};
