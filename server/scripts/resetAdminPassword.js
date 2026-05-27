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

  const email = (process.env.ADMIN_SEED_EMAIL || 'admin@company.com').toLowerCase().trim();
  const password = process.env.ADMIN_SEED_PASSWORD || 'admin123';

  const admin = await Employee.findOne({ email }).select('+password');
  if (!admin) {
    console.error('No user with email:', email);
    await mongoose.disconnect();
    process.exit(1);
  }

  admin.password = password;
  await admin.save();
  console.log('Password updated for:', email);
  await mongoose.disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
