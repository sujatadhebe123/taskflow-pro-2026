import mongoose from 'mongoose';
import Task from '../models/Task.js';
import Project from '../models/Project.js';
import User from '../models/User.js';
import Workspace from '../models/Workspace.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { canAssignToUser, hasCircularDependency, isValidObjectId } from '../utils/securityValidation.js';

const allowed = ['title', 'description', 'status', 'priority', 'dueDate', 'project', 'workspace', 'startDate', 'endDate', 'assignedTo', 'subtasks', 'dependencies'];

function invalidInput(message) {
  const error = new Error(message);
  error.statusCode = 400;
  return error;
}

async function validateProject(projectId, userId, session = null) {
  if (!projectId) return null;
  let query = Project.findOne({ _id: projectId, user: userId });
  if (session) query = query.session(session);
  const project = await query;
  if (!project) {
    throw invalidInput('Selected project was not found in your workspace.');
  }
  return project._id;
}

async function validateWorkspace(workspaceId, ownerId, session = null) {
  if (!workspaceId) return null;
  if (!isValidObjectId(String(workspaceId))) throw invalidInput('Invalid workspace.');
  let query = Workspace.findOne({ _id: workspaceId, 'members.user': ownerId }).select('_id');
  if (session) query = query.session(session);
  const workspace = await query;
  if (!workspace) throw invalidInput('Workspace was not found or you are not a member.');
  return workspace._id;
}

async function incrementWorkspaceRevision(workspaceId, session) {
  if (!workspaceId) return;
  await Workspace.updateOne({ _id: workspaceId }, { $inc: { membershipRevision: 1 } }, { session });
}

async function validateAssignment(assignedTo, ownerId, workspaceId, session = null) {
  if (!assignedTo) return null;
  if (!workspaceId) throw invalidInput('A workspace is required when assigning a task.');
  if (!isValidObjectId(String(assignedTo))) throw invalidInput('Invalid assigned user.');
  const assignedUser = await canAssignToUser(
    workspaceId,
    assignedTo,
    (id) => {
      let query = User.findById(id).select('_id');
      if (session) query = query.session(session);
      return query;
    },
    (workspaceIdValue, assignedId) => {
      let query = Workspace.findOne({
        _id: workspaceIdValue,
        'members.user': { $all: [String(ownerId), String(assignedId)] },
      }).select('_id');
      if (session) query = query.session(session);
      return query;
    },
  );
  if (!assignedUser) throw invalidInput('Assigned user was not found or is not a member of this workspace.');
  return assignedTo;
}

async function validateDependencies(dependencyIds, ownerId, workspaceId, taskId = null, session = null) {
  if (!Array.isArray(dependencyIds)) {
    throw invalidInput('Dependencies must be an array.');
  }
  const normalizedIds = dependencyIds.map(id => String(id).toLowerCase());
  if (normalizedIds.some(id => !isValidObjectId(id))) throw invalidInput('Invalid task dependencies.');
  if (new Set(normalizedIds).size !== normalizedIds.length) throw invalidInput('Duplicate task dependencies are not allowed.');
  if (taskId && normalizedIds.includes(String(taskId).toLowerCase())) throw invalidInput('A task cannot depend on itself.');

  let dependencyQuery = Task.find({
    _id: { $in: normalizedIds },
    user: ownerId,
    workspace: workspaceId || null,
  }).select('_id');
  if (session) dependencyQuery = dependencyQuery.session(session);
  const dependencies = await dependencyQuery;
  if (dependencies.length !== normalizedIds.length) {
    throw invalidInput('One or more dependency tasks were not found or are not owned by you in this workspace.');
  }

  if (taskId && await hasCircularDependency(
    taskId,
    normalizedIds,
    async id => {
      let query = Task.findOne({
        _id: id,
        user: ownerId,
        workspace: workspaceId || null,
      }).select('dependencies');
      if (session) query = query.session(session);
      const task = await query;
      return task?.dependencies || [];
    },
  )) {
    throw invalidInput('Circular task dependency detected.');
  }

  return normalizedIds;
}

export const listTasks = asyncHandler(async (req, res) => {
  const query = { user: req.user.id };
  if (req.query.status && ['todo', 'in-progress', 'completed'].includes(req.query.status)) query.status = req.query.status;
  if (req.query.priority && ['low', 'medium', 'high'].includes(req.query.priority)) query.priority = req.query.priority;
  if (req.query.project) query.project = req.query.project;
  if (req.query.search?.trim()) query.title = { $regex: req.query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' };
  const tasks = await Task.find(query).populate('project', 'name color').sort({ dueDate: 1, createdAt: -1 });
  res.json({ tasks });
});

export const createTask = asyncHandler(async (req, res) => {
  const { title, description, status, priority, dueDate, project, startDate, endDate, assignedTo, subtasks, dependencies } = req.body;
  if (!title?.trim()) return res.status(400).json({ message: 'Task title is required.' });
  let task;
  const usesWorkspace = Boolean(req.body.workspace || assignedTo);
  const session = usesWorkspace ? await mongoose.startSession() : null;
  const create = async activeSession => {
    if (activeSession && req.body.workspace) {
      if (!isValidObjectId(String(req.body.workspace))) throw invalidInput('Invalid workspace.');
      await incrementWorkspaceRevision(req.body.workspace, activeSession);
    }
    const projectId = await validateProject(project, req.user.id, activeSession);
    const workspaceId = await validateWorkspace(req.body.workspace, req.user.id, activeSession);
    const assignedUserId = await validateAssignment(assignedTo, req.user.id, workspaceId, activeSession);
    const dependencyIds = Object.hasOwn(req.body, 'dependencies')
      ? await validateDependencies(dependencies, req.user.id, workspaceId, null, activeSession)
      : [];
    const taskData = { user: req.user.id, workspace: workspaceId, title, description, status, priority, dueDate: dueDate || null, project: projectId, startDate: startDate || null, endDate: endDate || null, assignedTo: assignedUserId, subtasks: Array.isArray(subtasks) ? subtasks : [], dependencies: dependencyIds };
    if (activeSession) {
      const [created] = await Task.create([taskData], { session: activeSession });
      return created;
    }
    return Task.create(taskData);
  };
  try {
    if (session) {
      await session.withTransaction(async () => { task = await create(session); });
    } else {
      task = await create(null);
    }
  } catch (error) {
    if (error.code === 20 || /Transaction numbers are only allowed/i.test(error.message)) {
      const transactionError = new Error('Workspace assignment requires MongoDB to run as a replica set.');
      transactionError.statusCode = 503;
      throw transactionError;
    }
    throw error;
  } finally {
    if (session) await session.endSession();
  }
  await task.populate('project', 'name color');
  res.status(201).json({ task });
});

export const updateTask = asyncHandler(async (req, res) => {
  const graphMutation = Object.hasOwn(req.body, 'dependencies') || Object.hasOwn(req.body, 'workspace');
  const protectedMutation = graphMutation || Object.hasOwn(req.body, 'assignedTo');
  const session = protectedMutation ? await mongoose.startSession() : null;
  let updatedTask;
  const applyUpdate = async activeSession => {
    let taskQuery = Task.findOne({ _id: req.params.id, user: req.user.id });
    if (activeSession) taskQuery = taskQuery.session(activeSession);
    const task = await taskQuery;
    if (!task) return null;

    if (activeSession && (Object.hasOwn(req.body, 'workspace') || Object.hasOwn(req.body, 'assignedTo'))) {
      const workspaceIds = new Set([
        task.workspace ? String(task.workspace) : null,
        req.body.workspace ? String(req.body.workspace) : null,
      ]);
      for (const workspaceId of [...workspaceIds].filter(Boolean).sort()) {
        if (!isValidObjectId(workspaceId)) continue;
        await incrementWorkspaceRevision(workspaceId, activeSession);
      }
    }
    if (activeSession && graphMutation) {
      await User.updateOne({ _id: req.user.id }, { $inc: { dependencyRevision: 1 } }, { session: activeSession });
    }

    const workspaceId = Object.hasOwn(req.body, 'workspace')
      ? await validateWorkspace(req.body.workspace, req.user.id, activeSession)
      : task.workspace;
    const assignmentChanged = Object.hasOwn(req.body, 'assignedTo') || Object.hasOwn(req.body, 'workspace');
    const assignedTo = Object.hasOwn(req.body, 'assignedTo') ? req.body.assignedTo : task.assignedTo;
    const assignedUserId = assignmentChanged
      ? await validateAssignment(assignedTo, req.user.id, workspaceId, activeSession)
      : task.assignedTo;
    const dependencies = Object.hasOwn(req.body, 'dependencies') || Object.hasOwn(req.body, 'workspace')
      ? await validateDependencies(
        Object.hasOwn(req.body, 'dependencies') ? req.body.dependencies : task.dependencies.map(String),
        req.user.id,
        workspaceId,
        task._id,
        activeSession,
      )
      : null;

    for (const key of allowed) {
      if (!Object.hasOwn(req.body, key)) continue;
      if (key === 'subtasks' && !Array.isArray(req.body[key])) throw invalidInput('Subtasks must be an array.');
      if (key === 'workspace') task.workspace = workspaceId;
      else if (key === 'assignedTo') task.assignedTo = assignedUserId;
      else if (key === 'dependencies') task.dependencies = dependencies;
      else task[key] = req.body[key];
    }

    if (Object.hasOwn(req.body, 'workspace') && !Object.hasOwn(req.body, 'dependencies')) {
      task.dependencies = dependencies;
    }
    if (Object.hasOwn(req.body, 'project')) task.project = await validateProject(req.body.project, req.user.id, activeSession);
    await task.save(activeSession ? { session: activeSession } : undefined);
    return task;
  };

  try {
    if (session) {
      try {
        await session.withTransaction(async () => {
          updatedTask = await applyUpdate(session);
        });
      } catch (error) {
        if (error.code === 20 || /Transaction numbers are only allowed/i.test(error.message)) {
          const transactionError = new Error('Workspace or dependency changes require MongoDB to run as a replica set.');
          transactionError.statusCode = 503;
          throw transactionError;
        }
        throw error;
      }
    } else {
      updatedTask = await applyUpdate(null);
    }
  } finally {
    if (session) await session.endSession();
  }
  if (!updatedTask) return res.status(404).json({ message: 'Task not found.' });
  await updatedTask.populate('project', 'name color');
  res.json({ task: updatedTask });
});

export const deleteTask = asyncHandler(async (req, res) => {
  const task = await Task.findOneAndDelete({ _id: req.params.id, user: req.user.id });
  if (!task) return res.status(404).json({ message: 'Task not found.' });
  res.json({ message: 'Task deleted.' });
});
