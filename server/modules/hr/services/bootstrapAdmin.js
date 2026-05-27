import Employee from '../models/Employee.js';

/** Creates the first HR user from env when the employees collection is empty. */
export async function ensureBootstrapAdmin() {
  const n = await Employee.countDocuments();
  if (n > 0) return;

  const email = (process.env.ADMIN_SEED_EMAIL || 'admin@company.com').toLowerCase().trim();
  const password = process.env.ADMIN_SEED_PASSWORD || 'admin123';
  const name = process.env.ADMIN_SEED_NAME || 'Admin User';

  await Employee.create({
    name,
    email,
    password,
    role: 'HR',
    department: 'Nepatronix',
    salary: 0,
    joiningDate: new Date(),
  });

  console.log(
    `[hr] First-time setup: HR user created (${email}). Sign in with that account or run seed-admin.`
  );
}
