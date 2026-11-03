import { Router } from 'express';
import { authenticate, authorizeRoles } from '../middleware/auth.js';
import {
  listVerificationRequests,
  getOtp,
  verifyOtpHandler,
  resendOtpHandler,
} from '../controllers/parent.controller.js';

const router = Router();

// All parent routes require authentication and parent role
router.use(authenticate, authorizeRoles('parent'));

// List pending verification requests for linked students
router.get('/verification-requests', listVerificationRequests);

// Retrieve current OTP for a specific request (application _id)
router.get('/verification-requests/:id/otp', getOtp);

// Verify submitted OTP
router.post('/verification-requests/:id/verify-otp', verifyOtpHandler);

// Resend OTP respecting cooldown
router.post('/verification-requests/:id/resend-otp', resendOtpHandler);

export default router;

