import 'dotenv/config';
import { connectDB, disconnectDB, maskMongoUri } from '../config/db.js';
import User from '../models/User.js';

const WEAK_PASSWORDS = new Set([
  'admin',
  'admin123',
  'password',
  'password123',
  '12345678',
  'devpass@2026!',
  'changeme',
  'iiitu123',
]);

/**
 * Isolated Production Super Administrator Provisioning Script
 *
 * Usage (one-time bootstrap against a target database):
 *   MONGODB_URI="mongodb+srv://..." \
 *   ADMIN_NAME="Institute Super Admin" \
 *   ADMIN_EMAIL="admin@iiitu.ac.in" \
 *   ADMIN_PASSWORD="<strong-12+-char-password>" \
 *   node src/scripts/provisionAdmin.js
 *
 * Safety invariants:
 * - Refuses to run with missing, default, or weak passwords (< 12 chars).
 * - Never logs plaintext passwords or connection credentials.
 * - Refuses to overwrite an existing user or silently create duplicate admins
 *   unless ADMIN_ALLOW_ADDITIONAL=true is explicitly set.
 */
async function provisionSuperAdmin() {
  const mongoUri = process.env.MONGODB_URI?.trim();
  const adminName = process.env.ADMIN_NAME?.trim();
  const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD;
  const allowAdditional = process.env.ADMIN_ALLOW_ADDITIONAL === 'true';

  if (!mongoUri) {
    throw new Error('MONGODB_URI is required.');
  }
  if (!adminName || adminName.length < 2) {
    throw new Error('ADMIN_NAME is required (minimum 2 characters).');
  }
  if (!adminEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(adminEmail)) {
    throw new Error('A valid ADMIN_EMAIL is required.');
  }
  if (!adminPassword || adminPassword.length < 12) {
    throw new Error('ADMIN_PASSWORD is required and must be at least 12 characters long.');
  }
  if (WEAK_PASSWORDS.has(adminPassword.toLowerCase())) {
    throw new Error('ADMIN_PASSWORD is too weak or matches a disallowed default password.');
  }

  console.log(`[ProvisionAdmin] Connecting to ${maskMongoUri(mongoUri)}...`);
  await connectDB();

  try {
    const existingByEmail = await User.findOne({ email: adminEmail }).select('_id email role isActive');
    if (existingByEmail) {
      throw new Error(
        `A user with email ${adminEmail} already exists (role: ${existingByEmail.role}). Aborting without modification.`
      );
    }

    if (!allowAdditional) {
      const existingAdmin = await User.findOne({ role: 'admin', isActive: true }).select('_id email');
      if (existingAdmin) {
        throw new Error(
          `An active admin account already exists (${existingAdmin.email}). Set ADMIN_ALLOW_ADDITIONAL=true to create another.`
        );
      }
    }

    const passwordHash = await User.hashPassword(adminPassword);
    const created = await User.create({
      name: adminName,
      email: adminEmail,
      passwordHash,
      role: 'admin',
      isActive: true,
    });

    console.log(`[ProvisionAdmin] Super Administrator provisioned successfully:`);
    console.log(`  ID:    ${created._id}`);
    console.log(`  Name:  ${created.name}`);
    console.log(`  Email: ${created.email}`);
    console.log(`  Role:  ${created.role}`);
  } finally {
    await disconnectDB();
  }
}

provisionSuperAdmin()
  .then(() => {
    process.exit(0);
  })
  .catch((err) => {
    console.error(`[ProvisionAdmin] Failed: ${err.message}`);
    process.exit(1);
  });
