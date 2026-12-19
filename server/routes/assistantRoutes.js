import { Router } from 'express'; import { protect } from '../middleware/authMiddleware.js'; import { generatePlan } from '../controllers/assistantController.js';
const router=Router(); router.use(protect); router.post('/plan',generatePlan); export default router;
