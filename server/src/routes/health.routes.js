import { Router } from 'express';
import { getDatabaseStatus } from '../config/db.js';

const router = Router();

/**
 * GET /api/health
 * Public observability & readiness endpoint.
 * Always returns 200 with service status and dynamic database connection state.
 */
router.get('/', (req, res) => {
  const dbStatus = getDatabaseStatus();

  res.status(200).json({
    status: 'ok',
    service: 'iiitu-leavepass-api',
    database: dbStatus,
  });
});

export default router;
