import Employee from '../models/Employee.js';
import Attendance from '../models/Attendance.js';
import DailyTask from '../models/DailyTask.js';
import LeaveRequest from '../models/LeaveRequest.js';
import { localDateKey, daysInMonth, parseDateKey } from '../services/dateUtils.js';
import { dailyAbsencePenalty, roundMoney } from '../services/payrollDeduction.js';
import { getPaidLeaveDateKeys } from '../services/leavePayroll.js';
import { WORKFORCE_ROLES } from '../constants/roles.js';

function monthStartKey(year, monthIndex) {
  const m = String(monthIndex + 1).padStart(2, '0');
  return `${year}-${m}-01`;
}

/** Inclusive date keys from startKey through endKey (YYYY-MM-DD strings). */
function iterateDateKeys(startKey, endKey) {
  const keys = [];
  let cur = parseDateKey(startKey);
  const end = parseDateKey(endKey);
  while (cur <= end) {
    keys.push(localDateKey(cur));
    cur.setDate(cur.getDate() + 1);
  }
  return keys;
}

function weightForStatus(status) {
  if (status === 'Present') return 1;
  if (status === 'Half-day') return 0.5;
  return 0;
}

const EMPTY_RECEIVABLE = {
  presentWeighted: 0,
  absentDays: 0,
  totalDays: 0,
  receivableSalary: 0,
  fullPresentDays: 0,
  halfDays: 0,
};

/**
 * Same rules as the employee dashboard: period from month start (or join) through
 * period end (today if current month, else last day of month).
 */
export async function computeEmployeeReceivable(emp, year, monthIndex, now) {
  const todayKey = localDateKey(now);
  const monthStart = monthStartKey(year, monthIndex);
  const lastDayNum = daysInMonth(year, monthIndex);
  const monthEndKey = `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(lastDayNum).padStart(2, '0')}`;

  const firstOfView = new Date(year, monthIndex, 1);
  const firstOfThisMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  if (firstOfView > firstOfThisMonth) {
    return { ...EMPTY_RECEIVABLE };
  }

  const periodEndKey =
    year === now.getFullYear() && monthIndex === now.getMonth() ? todayKey : monthEndKey;

  const join = new Date(emp.joiningDate);
  const joinKey = localDateKey(join);
  let rangeStartKey = monthStart;
  if (join.getFullYear() === year && join.getMonth() === monthIndex && joinKey > rangeStartKey) {
    rangeStartKey = joinKey;
  }
  if (join > parseDateKey(periodEndKey)) {
    return { ...EMPTY_RECEIVABLE };
  }
  if (rangeStartKey > periodEndKey) {
    return { ...EMPTY_RECEIVABLE };
  }

  const keys = iterateDateKeys(rangeStartKey, periodEndKey);
  const totalDays = keys.length;
  if (totalDays === 0) {
    return { ...EMPTY_RECEIVABLE };
  }

  const records = await Attendance.find({
    employeeId: emp._id,
    dateKey: { $gte: rangeStartKey, $lte: periodEndKey },
  });
  const byKey = Object.fromEntries(records.map((r) => [r.dateKey, r]));

  const paidLeaveKeys = await getPaidLeaveDateKeys(emp._id, rangeStartKey, periodEndKey);

  let presentWeighted = 0;
  let absentDays = 0;
  let fullPresentDays = 0;
  let halfDays = 0;
  for (const key of keys) {
    if (paidLeaveKeys.has(key)) {
      presentWeighted += 1;
      fullPresentDays += 1;
      continue;
    }
    const doc = byKey[key];
    if (!doc) {
      if (key < todayKey) absentDays += 1;
      continue;
    }
    if (doc.status === 'Absent') absentDays += 1;
    else if (doc.status === 'Present') fullPresentDays += 1;
    else if (doc.status === 'Half-day') halfDays += 1;
    presentWeighted += weightForStatus(doc.status);
  }

  const monthlySalary = Number(emp.salary) || 0;
  const dim = daysInMonth(year, monthIndex);
  const penalty = dailyAbsencePenalty(emp);
  const periodSalaryPortion =
    dim > 0 && totalDays > 0 ? roundMoney((totalDays / dim) * monthlySalary) : 0;

  let penaltyTotal = 0;
  for (const key of keys) {
    if (paidLeaveKeys.has(key)) continue;
    const doc = byKey[key];
    if (!doc) {
      if (key < todayKey) penaltyTotal += penalty;
      continue;
    }
    if (doc.status === 'Absent') penaltyTotal += penalty;
    else if (doc.status === 'Half-day') penaltyTotal += penalty / 2;
  }
  penaltyTotal = roundMoney(penaltyTotal);
  const receivableSalary = Math.max(0, roundMoney(periodSalaryPortion - penaltyTotal));

  return { presentWeighted, absentDays, totalDays, receivableSalary, fullPresentDays, halfDays };
}

export async function getDashboard(req, res) {
  try {
    const emp = await Employee.findById(req.user.id).select('-password');
    if (!emp) return res.status(404).json({ message: 'Employee not found' });

    const now = new Date();
    const year = now.getFullYear();
    const monthIndex = now.getMonth();
    const todayKey = localDateKey(now);

    const {
      presentWeighted,
      absentDays,
      totalDays,
      receivableSalary,
      fullPresentDays,
      halfDays,
    } = await computeEmployeeReceivable(emp, year, monthIndex, now);

    const monthTaskPrefix = `${year}-${String(monthIndex + 1).padStart(2, '0')}`;
    const monthTasks = await DailyTask.find({
      employeeId: emp._id,
      dateKey: new RegExp(`^${monthTaskPrefix}-`),
    }).select('status dateKey');

    let taskCompleted = 0;
    let taskOngoing = 0;
    let taskAccepted = 0;
    for (const t of monthTasks) {
      if (t.status === 'completed') taskCompleted += 1;
      else if (t.status === 'ongoing') taskOngoing += 1;
      else taskAccepted += 1;
    }

    const todayDoc =
      (await Attendance.findOne({ employeeId: emp._id, dateKey: todayKey })) || null;

    res.json({
      employeeName: emp.name,
      presentDays: presentWeighted,
      absentDays,
      fullPresentDays,
      halfDays,
      totalDays,
      receivableSalary,
      taskSummary: {
        completed: taskCompleted,
        ongoing: taskOngoing,
        accepted: taskAccepted,
        total: monthTasks.length,
      },
      today: todayDoc
        ? {
            checkInTime: todayDoc.checkInTime,
            checkOutTime: todayDoc.checkOutTime,
            status: todayDoc.status,
            lateCheckIn: todayDoc.lateCheckIn,
          }
        : {
            checkInTime: null,
            checkOutTime: null,
            status: null,
            lateCheckIn: false,
          },
      calendarDaysInMonth: daysInMonth(year, monthIndex),
    });
  } catch (e) {
    res.status(500).json({ message: e.message || 'Server error' });
  }
}

/** Admin: aggregate staff (employees only) attendance units and payroll figures for a month. */
export async function getAdminWorkforceSummary(req, res) {
  try {
    const now = new Date();
    const year = req.query.year != null ? Number(req.query.year) : now.getFullYear();
    const month = req.query.month != null ? Number(req.query.month) : now.getMonth() + 1;
    if (month < 1 || month > 12 || Number.isNaN(year)) {
      return res.status(400).json({ message: 'Invalid year or month' });
    }
    const monthIndex = month - 1;

    const employees = await Employee.find({ role: { $in: WORKFORCE_ROLES } }).select(
      'salary joiningDate name workDaysPerMonth absenceDeductionPerDay'
    );
    const employeeIds = employees.map((e) => e._id);

    let totalPresentUnits = 0;
    let totalAccruedByAttendance = 0;
    let totalAbsentDays = 0;
    let totalFullPresentDays = 0;
    let totalHalfDays = 0;
    const employeeBreakdown = [];

    for (const emp of employees) {
      const s = await computeEmployeeReceivable(emp, year, monthIndex, now);
      totalPresentUnits += s.presentWeighted;
      totalAccruedByAttendance += s.receivableSalary;
      totalAbsentDays += s.absentDays;
      totalFullPresentDays += s.fullPresentDays;
      totalHalfDays += s.halfDays;
      employeeBreakdown.push({
        employeeId: emp._id.toString(),
        name: emp.name || 'Employee',
        presentUnits: Math.round(s.presentWeighted * 100) / 100,
        absentDays: s.absentDays,
        fullPresentDays: s.fullPresentDays,
        halfDays: s.halfDays,
      });
    }

    employeeBreakdown.sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));

    const totalPayableMonthly = Math.round(
      employees.reduce((sum, e) => sum + (Number(e.salary) || 0), 0) * 100
    ) / 100;

    const prefix = `${year}-${String(month).padStart(2, '0')}`;
    const attendanceRecordsCount = await Attendance.countDocuments({
      employeeId: { $in: employeeIds },
      dateKey: new RegExp(`^${prefix}-`),
    });

    const totalLeaveApplications = await LeaveRequest.countDocuments({
      employeeId: { $in: employeeIds },
      dateKey: new RegExp(`^${prefix}-`),
    });

    totalAccruedByAttendance = Math.round(totalAccruedByAttendance * 100) / 100;

    res.json({
      year,
      month,
      employeeCount: employees.length,
      totalPresentUnits,
      totalAbsentDays,
      totalFullPresentDays,
      totalHalfDays,
      totalLeaveApplications,
      attendanceRecordsCount,
      totalPayableMonthly,
      totalAccruedByAttendanceTillDate: totalAccruedByAttendance,
      employeeBreakdown,
    });
  } catch (e) {
    res.status(500).json({ message: e.message || 'Server error' });
  }
}
