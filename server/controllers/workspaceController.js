import Workspace from '../models/Workspace.js';
import User from '../models/User.js';
import Activity from '../models/Activity.js';
import Notification from '../models/Notification.js';
import Task from '../models/Task.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { canGrantWorkspaceRole } from '../utils/securityValidation.js';

export const listWorkspaces = asyncHandler(async (req,res) => {
 const workspaces = await Workspace.find({ 'members.user': req.user.id }).populate('owner','name email').populate('members.user','name email');
 res.json({ workspaces });
});
export const createWorkspace = asyncHandler(async (req,res) => {
 const name = req.body.name?.trim(); if (!name) return res.status(400).json({message:'Workspace name is required.'});
 const workspace = await Workspace.create({ name, owner:req.user.id, members:[{user:req.user.id,role:'admin'}] });
 await Activity.create({workspace:workspace._id,actor:req.user.id,action:'workspace.created',entityType:'workspace',entityId:workspace._id,message:`Created workspace ${name}`});
 res.status(201).json({workspace});
});
export const addMember = asyncHandler(async (req,res) => {
 const email = req.body.email?.trim().toLowerCase();
 if (!email) return res.status(400).json({message:'Member email is required.'});
 const user = await User.findOne({email}); if (!user) return res.status(404).json({message:'No TaskFlow account found for this email. Ask them to register first.'});
 if (req.workspace.members.some(m => String(m.user) === String(user._id))) return res.status(409).json({message:'This user is already a workspace member.'});
 const role = ['admin','manager','member'].includes(req.body.role) ? req.body.role : 'member';
 if (!canGrantWorkspaceRole(req.membership.role, role)) {
   return res.status(403).json({message:'Only an admin can grant manager or admin access.'});
 }
 req.workspace.members.push({user:user._id,role}); await req.workspace.save();
 await Notification.create({recipient:user._id,workspace:req.workspace._id,type:'member-added',message:`You were added to ${req.workspace.name}.`,link:'/team'});
 await Activity.create({workspace:req.workspace._id,actor:req.user.id,action:'member.added',entityType:'member',entityId:user._id,message:`Added ${user.name} as ${role}`});
 res.status(201).json({message:'Member added.',workspace:await req.workspace.populate('members.user','name email')});
});
export const updateMemberRole = asyncHandler(async (req,res) => {
 const member = req.workspace.members.id(req.params.memberId); if (!member) return res.status(404).json({message:'Member not found.'});
 if (String(member.user) === String(req.workspace.owner) && req.body.role !== 'admin') return res.status(400).json({message:'Workspace owner must remain an admin.'});
 if (!['admin','manager','member'].includes(req.body.role)) return res.status(400).json({message:'Invalid role.'});
 member.role=req.body.role; await req.workspace.save();
 await Activity.create({workspace:req.workspace._id,actor:req.user.id,action:'member.role_changed',entityType:'member',entityId:member.user,message:`Changed a member role to ${member.role}`});
 res.json({message:'Role updated.',workspace:await req.workspace.populate('members.user','name email')});
});
export const removeMember = asyncHandler(async (req,res) => {
 const session = await Workspace.startSession();
 let memberId;
 const workspaceId = String(req.workspace._id);
 try {
   await session.withTransaction(async () => {
     await Workspace.updateOne(
       { _id: req.workspace._id },
       { $inc: { membershipRevision: 1 } },
       { session },
     );
     const workspace = await Workspace.findById(req.workspace._id).session(session);
     const actorMembership = workspace?.members.find(member => String(member.user) === String(req.user.id));
     if (!actorMembership || actorMembership.role !== 'admin') {
       const error = new Error('Admin role is required.');
       error.statusCode = 403;
       throw error;
     }
     const member = workspace.members.id(req.params.memberId);
     if (!member) {
       const error = new Error('Member not found.');
       error.statusCode = 404;
       throw error;
     }
     if (String(member.user) === String(workspace.owner)) {
       const error = new Error('Workspace owner cannot be removed.');
       error.statusCode = 400;
       throw error;
     }
     const assignedTasks = await Task.countDocuments({
       workspace: workspace._id,
       assignedTo: member.user,
     }).session(session);
     if (assignedTasks) {
       const error = new Error('Reassign or unassign this member\'s tasks before removing them.');
       error.statusCode = 409;
       throw error;
     }
     memberId = String(member.user);
     workspace.members.pull(member._id);
     await workspace.save({ session });
   });
 } finally {
   await session.endSession();
 }

 const io = req.app.get('io');
 if (io) {
   const userRoom = `user:${memberId}`;
   const workspaceRoom = `workspace:${workspaceId}`;
   io.to(userRoom).emit('workspace:error', {workspaceId,message:'Your workspace membership was removed.'});
   await io.in(userRoom).socketsLeave(workspaceRoom);
 }
 await Activity.create({workspace:req.workspace._id,actor:req.user.id,action:'member.removed',entityType:'member',entityId:memberId,message:`Removed ${memberId}`});
 res.json({message:'Member removed.'});
});
export const getActivity = asyncHandler(async (req,res) => {
 const activities = await Activity.find({workspace:req.workspace._id}).populate('actor','name email').sort({createdAt:-1}).limit(100);
 res.json({activities});
});
export const getNotifications = asyncHandler(async (req,res) => {
 const notifications = await Notification.find({recipient:req.user.id}).sort({createdAt:-1}).limit(50);
 res.json({notifications});
});
export const markNotificationRead = asyncHandler(async (req,res) => {
 const notification = await Notification.findOneAndUpdate({_id:req.params.id,recipient:req.user.id},{readAt:new Date()},{returnDocument:'after'});
 if (!notification) return res.status(404).json({message:'Notification not found.'});
 res.json({notification});
});
