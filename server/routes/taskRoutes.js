import { Router } from 'express';
import { protect } from '../middleware/authMiddleware.js';
import { listTasks, createTask, updateTask, deleteTask } from '../controllers/taskController.js';

const router = Router();
router.use(protect);
router.route('/').get(listTasks).post(createTask);
router.route('/:id').patch(updateTask).delete(deleteTask);
export default router;
