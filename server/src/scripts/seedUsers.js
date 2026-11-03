import dotenv from 'dotenv';
import mongoose from 'mongoose';
import User from '../models/User.js';
import { connectDB, disconnectDB } from '../config/db.js';

dotenv.config();

/**
 * Development & Test Account Provisioning Script
 * Strictly disallowed in production environments (NODE_ENV === 'production').
 */
export const seedDevelopmentUsers = async () => {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('FATAL SECURITY INVARIANT: Seeding development accounts is prohibited in production.');
  }

  // Use explicit password from environment if provided, or default dev password
  const devPassword = process.env.DEV_SEED_PASSWORD || 'DevPass@2026!';

  console.log('[Seed] Starting development user provisioning...');
  console.log('[Seed] Generating secure bcrypt hashes for initial personas...');

  const passwordHash = await User.hashPassword(devPassword);

  // 1. Provision Students (preserve existing accounts and credentials)
  const studentsData = [
    {
      name: 'Aarav Sharma',
      email: 'aarav.sharma@college.edu',
      passwordHash,
      role: 'student',
      isActive: true,
      rollNumber: '22BCE1045',
      department: 'Computer Science & Engineering',
      semester: 5,
      hostel: 'Aryabhata Boys Hostel',
      roomNo: 'B-204',
      phone: '9876543210',
    },
    {
      name: 'Ananya Verma',
      email: 'ananya.v@college.edu',
      passwordHash,
      role: 'student',
      isActive: true,
      rollNumber: '22BCE1092',
      department: 'Electronics & Communication',
      semester: 5,
      hostel: 'Gargi Girls Hostel',
      roomNo: 'G-112',
      phone: '9876543222',
    },
  ];

  const studentMap = {};
  for (const s of studentsData) {
    let student = await User.findOne({ email: s.email });
    if (student) {
      console.log(`[Seed] Student ${s.email} exists; preserving account and credentials.`);
    } else {
      student = await User.create(s);
    }
    studentMap[s.rollNumber] = student;
  }

  // 2. Validate Student Reference and Provision Parent
  const studentAarav = studentMap['22BCE1045'];
  if (!studentAarav || studentAarav.role !== 'student') {
    throw new Error('Relationship validation failed: referenced student Aarav does not exist or is not a student.');
  }

  const parentData = {
    name: 'Suresh Sharma',
    email: 'suresh.sharma@parent.college.edu',
    passwordHash,
    role: 'parent',
    isActive: true,
    relationship: 'Father',
    parentStudentIds: [studentAarav._id],
    phone: '9812345678',
  };

  const existingParent = await User.findOne({ email: parentData.email });
  if (existingParent) {
    console.log(`[Seed] Parent ${parentData.email} exists; preserving account and credentials.`);
  } else {
    await User.create(parentData);
  }

  // 3. Provision Staff and Administrative Accounts
  const staffData = [
    {
      name: 'Rajesh Kumar',
      email: 'warden.abh@college.edu',
      passwordHash,
      role: 'warden',
      isActive: true,
      hostel: 'Aryabhata Boys Hostel',
      phone: '9988776655',
    },
    {
      name: 'Dr. Sunita Verma',
      email: 'chiefwarden@college.edu',
      passwordHash,
      role: 'head_warden',
      isActive: true,
      phone: '9911223344',
    },
    {
      name: 'Vikram Singh',
      email: 'guard.gate1@college.edu',
      passwordHash,
      role: 'security',
      isActive: true,
      phone: '9898989898',
    },
    {
      name: 'Prof. Amitabh Sengupta',
      email: 'admin@college.edu',
      passwordHash,
      role: 'admin',
      isActive: true,
      phone: '9765432100',
    },
  ];

  for (const staff of staffData) {
    const existingStaff = await User.findOne({ email: staff.email });
    if (existingStaff) {
      console.log(`[Seed] Staff user ${staff.email} exists; preserving account and credentials.`);
    } else {
      await User.create(staff);
    }
  }

  console.log('[Seed] Successfully provisioned development users:');
  console.log('       - Student:      aarav.sharma@college.edu (Roll: 22BCE1045)');
  console.log('       - Student:      ananya.v@college.edu (Roll: 22BCE1092)');
  console.log('       - Parent:       suresh.sharma@parent.college.edu (Linked to Aarav)');
  console.log('       - Warden:       warden.abh@college.edu');
  console.log('       - Head Warden:  chiefwarden@college.edu');
  console.log('       - Security:     guard.gate1@college.edu');
  console.log('       - Admin:        admin@college.edu');
  console.log('[Seed] Invariant confirmed: Passwords were hashed with bcrypt and never logged.');
};

// Run standalone if executed directly via CLI
if (process.argv[1]?.endsWith('seedUsers.js')) {
  (async () => {
    try {
      await connectDB();
      await seedDevelopmentUsers();
      await disconnectDB();
      process.exit(0);
    } catch (err) {
      console.error('[Seed Error]:', err.message);
      if (mongoose.connection.readyState !== 0) {
        await disconnectDB();
      }
      process.exit(1);
    }
  })();
}

