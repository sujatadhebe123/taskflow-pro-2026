import { Router } from 'express';
import { body } from 'express-validator';
import { register, login, me } from '../controllers/authController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = Router();
const emailRule = body('email').isEmail().withMessage('Enter a valid email address.').normalizeEmail();
router.post('/register', [body('name').trim().notEmpty().withMessage('Name is required.'), emailRule, body('password').isLength({ min: 8 }).withMessage('Password must contain at least 8 characters.')], register);
router.post('/login', [emailRule, body('password').notEmpty().withMessage('Password is required.')], login);
router.get('/me', protect, me);
export default router;
