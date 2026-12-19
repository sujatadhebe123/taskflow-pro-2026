import Project from '../models/Project.js';
import Task from '../models/Task.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const listProjects = asyncHandler(async (req, res) => {
  const projects = await Project.find({ user: req.user.id }).sort({ name: 1 });
  const counts = await Task.aggregate([
    { $match: { user: req.user._id } },
    { $group: { _id: '$project', count: { $sum: 1 } } }
  ]);
  const countMap = new Map(counts.map((item) => [String(item._id), item.count]));
  res.json({ projects: projects.map((p) => ({ ...p.toObject(), taskCount: countMap.get(String(p._id)) || 0 })) });
});

export const createProject = asyncHandler(async (req, res) => {
  const name = req.body.name?.trim();
  if (!name) return res.status(400).json({ message: 'Project name is required.' });
  const project = await Project.create({ user: req.user.id, name, description: req.body.description || '', color: req.body.color || 'violet' });
  res.status(201).json({ project });
});

export const updateProject = asyncHandler(async (req, res) => {
  const project = await Project.findOne({ _id: req.params.id, user: req.user.id });
  if (!project) return res.status(404).json({ message: 'Project not found.' });
  if (req.body.name !== undefined) project.name = req.body.name.trim();
  if (req.body.description !== undefined) project.description = req.body.description;
  if (req.body.color !== undefined) project.color = req.body.color;
  await project.save();
  res.json({ project });
});

export const deleteProject = asyncHandler(async (req, res) => {
  const project = await Project.findOneAndDelete({ _id: req.params.id, user: req.user.id });
  if (!project) return res.status(404).json({ message: 'Project not found.' });
  await Task.updateMany({ user: req.user.id, project: project._id }, { $set: { project: null } });
  res.json({ message: 'Project deleted. Associated tasks were kept without a project.' });
});
