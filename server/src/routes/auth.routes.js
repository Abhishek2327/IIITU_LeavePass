import { Router } from 'express';
import { login, getMe, logout, register } from '../controllers/auth.controller.js';
import { authenticate, authorizeRoles } from '../middleware/auth.js';

const router = Router();

// Public authentication endpoint
router.post('/login', login);

// Protected user profile endpoint
router.get('/me', authenticate, getMe);

// Stateless logout endpoint
router.post('/logout', logout);

// Prohibited registration endpoint (enforces security policy against privileged registration)
router.post('/register', register);

// Non-production endpoint to verify role authorization middleware
if (process.env.NODE_ENV !== 'production') {
  router.get('/test-role-protected', authenticate, authorizeRoles('warden', 'head_warden'), (req, res) => {
    res.status(200).json({ success: true, message: `Access granted for ${req.user.name}` });
  });
}

export default router;
