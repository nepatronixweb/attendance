import 'dotenv/config';
import mongoose from 'mongoose';
import Employee from '../modules/hr/models/Employee.js';

async function main() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    console.error('MONGODB_URI missing');
    process.exit(1);
  }
  await mongoose.connect(uri);

  const email = process.env.ADMIN_SEED_EMAIL || 'admin@company.com';
  const password = process.env.ADMIN_SEED_PASSWORD || 'admin123';
  const name = process.env.ADMIN_SEED_NAME || 'Admin User';

  const exists = await Employee.findOne({ email: email.toLowerCase() });
  if (exists) {
    console.log('User already exists:', email);
    await mongoose.disconnect();
    return;
  }

  await Employee.create({
    name,
    email,
    password,
    role: 'HR',
    department: 'Nepatronix',
    salary: 0,
    joiningDate: new Date(),
  });

  console.log('Seeded HR user:', email);
  await mongoose.disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
