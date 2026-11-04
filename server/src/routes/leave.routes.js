import { Router } from 'express';
import {
  createLeaveApplication,
  getApplications,
  getApplicationById,
  verifyParentConsent,
  parentRespond,
  approveByWarden,
  approveByHeadWarden,
  rejectApplication,
  validatePassToken,
  recordExit,
  recordReturn,
} from '../controllers/leave.controller.js';
import { getStudentQrPass } from '../controllers/qrPass.controller.js';
import { authenticate, authorizeRoles } from '../middleware/auth.js';

const router = Router();

// All leave operations require a valid authenticated session
router.use(authenticate);

// Student creates a new leave application
router.post('/', authorizeRoles('student'), createLeaveApplication);

// List leave applications (scoped by user role)
router.get('/', getApplications);

// Security / Authority token validation (must be before /:id parameter route)
router.get(
  '/validate-token/:token',
  authorizeRoles('security', 'warden', 'head_warden', 'admin'),
  validatePassToken
);

// View single leave application by ID
router.get('/:id', getApplicationById);

// Student retrieve own QR pass token
router.get('/:id/qr-pass', authorizeRoles('student'), getStudentQrPass);

// Warden desk verifies parent consent
router.post(
  '/:id/verify-parent',
  authorizeRoles('warden', 'head_warden'),
  verifyParentConsent
);

// Parent submits decision (approve or reject) via parent portal
router.post('/:id/parent-respond', authorizeRoles('parent'), parentRespond);

// Warden recommendation step
router.post(
  '/:id/approve-warden',
  authorizeRoles('warden', 'head_warden'),
  approveByWarden
);

// Head Warden final approval and digital leave pass generation
router.post(
  '/:id/approve-head-warden',
  authorizeRoles('head_warden'),
  approveByHeadWarden
);

// Authority rejection step
router.post(
  '/:id/reject',
  authorizeRoles('warden', 'head_warden'),
  rejectApplication
);

// Security terminal logs exit
router.post('/:id/record-exit', authorizeRoles('security'), recordExit);

// Security terminal logs return
router.post('/:id/record-return', authorizeRoles('security'), recordReturn);

export default router;

