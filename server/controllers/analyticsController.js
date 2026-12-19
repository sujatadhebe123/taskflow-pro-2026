import Task from '../models/Task.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const calendarDay = date => Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());

export const summary = asyncHandler(async (req, res) => {
  const tasks = await Task.find({ user: req.user.id }).select('status priority dueDate createdAt');
  const today = calendarDay(new Date());
  const counts = { total: tasks.length, todo: 0, inProgress: 0, completed: 0, overdue: 0, highPriority: 0 };
  const byPriority = { low: 0, medium: 0, high: 0 };
  const byStatus = { todo: 0, 'in-progress': 0, completed: 0 };
  for (const task of tasks) {
    counts[task.status === 'in-progress' ? 'inProgress' : task.status] += 1;
    byStatus[task.status] += 1;
    byPriority[task.priority] += 1;
    if (task.priority === 'high' && task.status !== 'completed') counts.highPriority += 1;
    if (task.dueDate && task.status !== 'completed' && calendarDay(task.dueDate) < today) counts.overdue += 1;
  }
  res.json({ counts, byStatus, byPriority, completionRate: counts.total ? Math.round((counts.completed / counts.total) * 100) : 0 });
});
