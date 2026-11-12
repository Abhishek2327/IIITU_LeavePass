import { Router } from 'express';
import { scanQrPass } from '../controllers/qr.controller.js';
import { authenticate, authorizeRoles } from '../middleware/auth.js';

const router = Router();

// All QR endpoints require authentication
router.use(authenticate);

// Scan QR pass – only security staff may perform this action
router.post('/scan', authorizeRoles('security'), scanQrPass);

export default router;

