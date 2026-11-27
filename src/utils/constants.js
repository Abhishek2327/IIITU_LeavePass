export const ROLES = {
  STUDENT: 'student',
  WARDEN: 'warden',
  HEAD_WARDEN: 'head_warden',
  SECURITY: 'security',
  ADMIN: 'admin',
  PARENT: 'parent',
};

export const ROLE_LABELS = {
  [ROLES.STUDENT]: 'Student',
  [ROLES.WARDEN]: 'Hostel Warden / Attendant',
  [ROLES.HEAD_WARDEN]: 'Chief / Head Warden',
  [ROLES.SECURITY]: 'Security Guard (Gate)',
  [ROLES.ADMIN]: 'Super Administrator',
  [ROLES.PARENT]: 'Parent / Guardian',
};

export const LEAVE_STATUSES = {
  DRAFT: 'Draft',
  PENDING_PARENT: 'Pending Parent Verification',
  PARENT_VERIFIED: 'Parent Verified',
  PENDING_WARDEN: 'Pending Warden Approval',
  PENDING_HEAD_WARDEN: 'Pending Head Warden Approval',
  APPROVED: 'Approved',
  REJECTED: 'Rejected',
  EXIT_RECORDED: 'Exit Recorded',
  RETURNED: 'Returned',
  COMPLETED: 'Completed',
};

export const LEAVE_TYPES = [
  'Home Visit',
  'Medical',
  'Emergency',
  'Academic',
  'Other',
];

export const ACADEMIC_YEARS = ['2025-26', '2026-27', '2027-28', '2028-29'];
export const DEFAULT_ACADEMIC_YEAR = '2026-27';

export const DEACTIVATION_REASONS = [
  'Graduated / Passed Out',
  'Hostel Vacated',
  'Transferred to Another Institution',
  'Discontinued Studies',
  'Suspended',
  'Other',
];

export const HOSTELS = [
  { id: 'H1', name: 'Aryabhata Boys Hostel', code: 'ABH', type: 'Boys', rooms: 120, capacity: 240, occupied: 215, wardenId: 'u2' },
  { id: 'H2', name: 'Gargi Girls Hostel', code: 'GGH', type: 'Girls', rooms: 100, capacity: 200, occupied: 182, wardenId: 'u2' },
  { id: 'H3', name: 'Tagore Hall of Residence', code: 'THR', type: 'Boys', rooms: 80, capacity: 160, occupied: 140, wardenId: 'u2' },
  { id: 'H4', name: 'Ramanujan Postgrad Hall', code: 'RPH', type: 'Co-ed', rooms: 60, capacity: 120, occupied: 98, wardenId: 'u2' },
];

export const STATUS_COLORS = {
  [LEAVE_STATUSES.DRAFT]: 'bg-slate-100 text-slate-700 border-slate-300',
  [LEAVE_STATUSES.PENDING_PARENT]: 'bg-amber-50 text-amber-700 border-amber-300 ring-amber-500/20',
  [LEAVE_STATUSES.PARENT_VERIFIED]: 'bg-blue-50 text-blue-700 border-blue-300 ring-blue-500/20',
  [LEAVE_STATUSES.PENDING_WARDEN]: 'bg-amber-50 text-amber-700 border-amber-300 ring-amber-500/20',
  [LEAVE_STATUSES.PENDING_HEAD_WARDEN]: 'bg-purple-50 text-purple-700 border-purple-300 ring-purple-500/20',
  [LEAVE_STATUSES.APPROVED]: 'bg-emerald-50 text-emerald-700 border-emerald-300 ring-emerald-500/20',
  [LEAVE_STATUSES.REJECTED]: 'bg-rose-50 text-rose-700 border-rose-300 ring-rose-500/20',
  [LEAVE_STATUSES.EXIT_RECORDED]: 'bg-indigo-50 text-indigo-700 border-indigo-300 ring-indigo-500/20',
  [LEAVE_STATUSES.RETURNED]: 'bg-teal-50 text-teal-700 border-teal-300 ring-teal-500/20',
  [LEAVE_STATUSES.COMPLETED]: 'bg-slate-100 text-slate-800 border-slate-300 ring-slate-400/20',
};

export const TIMELINE_STAGES = [
  { id: 'submitted', label: 'Application Submitted' },
  { id: 'parent_verified', label: 'Parent Verification' },
  { id: 'warden_approved', label: 'Warden Approval' },
  { id: 'head_warden_approved', label: 'Head Warden Approval' },
  { id: 'pass_generated', label: 'Leave Pass Generated' },
  { id: 'exit_recorded', label: 'Exit Recorded' },
  { id: 'return_recorded', label: 'Return Recorded' },
  { id: 'completed', label: 'Completed' },
];
