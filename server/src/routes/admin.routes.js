import { Router } from 'express';
import multer from 'multer';
import { authenticate, authorizeRoles } from '../middleware/auth.js';
import {
  getDashboardStats,
  getHostels,
  getUsers,
  createUser,
  updateUser,
  toggleUserStatus,
  parseBulkStudentPdf,
  validateBulkStudents,
  confirmBulkStudentImport,
  getImportHistory,
  deactivateStudent,
  reactivateStudent,
  bulkDeactivateStudents,
  deleteStudent,
  bulkDeleteStudents,
} from '../controllers/admin.controller.js';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 }, // 10 MB max
  fileFilter: (_req, file, cb) => {
    const isPdf =
      file.mimetype === 'application/pdf' ||
      file.originalname?.toLowerCase().endsWith('.pdf');
    if (!isPdf) {
      const err = new Error('Only PDF files (.pdf) are allowed.');
      err.statusCode = 400;
      return cb(err);
    }
    cb(null, true);
  },
});

const router = Router();

router.use(authenticate, authorizeRoles('admin'));

router.get('/dashboard-stats', getDashboardStats);
router.get('/hostels', getHostels);

router.get('/users', getUsers);
router.post('/users', createUser);
router.put('/users/:id', updateUser);
router.patch('/users/:id/toggle-status', toggleUserStatus);

router.post('/students/bulk-import/parse', upload.single('file'), parseBulkStudentPdf);
router.post('/students/bulk-import/validate', validateBulkStudents);
router.post('/students/bulk-import/confirm', confirmBulkStudentImport);
router.get('/students/bulk-import/history', getImportHistory);

router.post('/students/:id/deactivate', deactivateStudent);
router.post('/students/:id/reactivate', reactivateStudent);
router.post('/students/bulk-deactivate', bulkDeactivateStudents);
router.delete('/students/:id', deleteStudent);
router.post('/students/bulk-delete', bulkDeleteStudents);

export default router;
