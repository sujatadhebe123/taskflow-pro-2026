import { Router } from 'express';
import { protect } from '../middleware/authMiddleware.js';
import { summary } from '../controllers/analyticsController.js';

const router = Router();
router.use(protect);
router.get('/summary', summary);
export default router;
