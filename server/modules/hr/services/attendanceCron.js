import cron from 'node-cron';
import Employee from '../models/Employee.js';
import Attendance from '../models/Attendance.js';
import { WORKFORCE_ROLES } from '../constants/roles.js';
import { localDateKey } from './dateUtils.js';
import { hasPaidLeaveOnDate } from './leavePayroll.js';

async function markAbsentForDate(dateKey) {
  const employees = await Employee.find({ role: { $in: WORKFORCE_ROLES } }).select('_id joiningDate');
  for (const emp of employees) {
    const joinKey = localDateKey(new Date(emp.joiningDate));
    if (dateKey < joinKey) continue;

    const exists = await Attendance.findOne({ employeeId: emp._id, dateKey });
    if (exists) continue;

    if (await hasPaidLeaveOnDate(emp._id, dateKey)) continue;

    await Attendance.create({
      employeeId: emp._id,
      dateKey,
      status: 'Absent',
    });
  }
}

export function startAttendanceCron() {
  cron.schedule('0 0 * * *', async () => {
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const key = localDateKey(yesterday);
    try {
      await markAbsentForDate(key);
      console.log(`[cron] Marked absences for ${key}`);
    } catch (e) {
      console.error('[cron] Absent job failed', e);
    }
  });
}
