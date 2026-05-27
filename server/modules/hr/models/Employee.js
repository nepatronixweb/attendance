import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { EMPLOYEE_ROLE_VALUES } from '../constants/roles.js';
import { DEPARTMENT_VALUES } from '../constants/departments.js';
import { PERMISSION_VALUES } from '../constants/permissions.js';

function roundMoney(n) {
  return Math.round(Number(n) * 100) / 100;
}

const employeeSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, required: true, minlength: 6, select: false },
    role: { type: String, enum: EMPLOYEE_ROLE_VALUES, default: 'employee' },
    department: { type: String, enum: DEPARTMENT_VALUES, default: 'Nepatronix' },
    /** Extra HR capabilities when role is not CEO/HR/admin. Ignored for privileged roles at check time. */
    permissions: {
      type: [{ type: String, enum: PERMISSION_VALUES }],
      default: [],
    },
    /** Monthly gross salary (NPR), before TDS. */
    salary: { type: Number, required: true, min: 0 },
    /** Nepal TDS rate on gross (default 1.5%). */
    tdsRatePercent: { type: Number, default: 1.5, min: 0, max: 100 },
    joiningDate: { type: Date, required: true },
    /** Expected working / present days per month (divisor for daily pay when no fixed absence amount). */
    workDaysPerMonth: { type: Number, default: 22, min: 1 },
    /** If > 0, each absence deducts this amount (half-day = half). If 0, uses salary ÷ workDaysPerMonth. */
    absenceDeductionPerDay: { type: Number, default: 0, min: 0 },
    /** Office WiFi: same format as OFFICE_IP env (IPs or 192.168.1. prefix). Empty = use global OFFICE_IP. */
    officeWifiIp: { type: String, trim: true, default: '' },
    officeLat: { type: Number, default: null },
    officeLng: { type: Number, default: null },
    /** Check-in must be within this many meters of office lat/lng when all three are set. */
    officeRadiusMeters: { type: Number, default: null, min: 0 },
  },
  { timestamps: true, toJSON: { virtuals: true }, toObject: { virtuals: true } }
);

employeeSchema.virtual('tdsAmount').get(function tdsAmountGetter() {
  const gross = Number(this.salary) || 0;
  const r = Number(this.tdsRatePercent);
  const rate = Number.isFinite(r) ? r : 1.5;
  return roundMoney((gross * rate) / 100);
});

employeeSchema.virtual('netSalaryAfterTds').get(function netSalaryGetter() {
  const gross = Number(this.salary) || 0;
  return roundMoney(gross - this.tdsAmount);
});

employeeSchema.pre('save', async function hashPassword(next) {
  if (!this.isModified('password')) return next();
  this.password = await bcrypt.hash(this.password, 10);
  next();
});

employeeSchema.methods.comparePassword = async function comparePassword(candidate) {
  if (!this.password) return false;
  return bcrypt.compare(candidate, this.password);
};

export default mongoose.model('Employee', employeeSchema);
