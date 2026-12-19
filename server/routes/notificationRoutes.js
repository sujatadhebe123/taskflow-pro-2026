import { Router } from 'express';
import { protect } from '../middleware/authMiddleware.js';
import { getNotifications, markNotificationRead } from '../controllers/workspaceController.js';
const router=Router(); router.use(protect); router.get('/',getNotifications); router.patch('/:id/read',markNotificationRead); export default router;
