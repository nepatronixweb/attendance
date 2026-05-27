import { daysInMonth } from './dateUtils.js';

export function roundMoney(n) {
  return Math.round(Number(n) * 100) / 100;
}

/** Pay earned per full present day (salary spread over expected work days). */
export function dailyAccrual(emp) {
  const salary = Number(emp?.salary) || 0;
  const wd = Math.max(1, Number(emp?.workDaysPerMonth) || 22);
  return roundMoney(salary / wd);
}

/**
 * Amount deducted for a full absence (and basis for half-day).
 * If admin sets absenceDeductionPerDay > 0, that wins; else salary ÷ workDaysPerMonth.
 */
export function dailyAbsencePenalty(emp) {
  const fixed = Number(emp?.absenceDeductionPerDay);
  if (Number.isFinite(fixed) && fixed > 0) return roundMoney(fixed);
  return dailyAccrual(emp);
}

/**
 * Per-row deduction for history / CSV; includes dailyRateForMonth for reference.
 * @param {Set<string>} [paidLeaveDateKeys] — approved/accepted leave dates → no deduction
 */
export function enrichAttendanceRow(doc, emp, paidLeaveDateKeys) {
  const r = doc.toObject ? doc.toObject() : doc;
  const monthlySalary = Number(emp?.salary) || 0;
  const parts = r.dateKey.split('-').map(Number);
  const y = parts[0];
  const m = parts[1];
  const dim = daysInMonth(y, m - 1);
  const calendarDaily = dim > 0 ? monthlySalary / dim : 0;

  const penalty = dailyAbsencePenalty(emp);
  let deduction = 0;
  const onPaidLeave = paidLeaveDateKeys instanceof Set && paidLeaveDateKeys.has(r.dateKey);
  if (!onPaidLeave) {
    if (r.status === 'Absent') deduction = penalty;
    else if (r.status === 'Half-day') deduction = penalty / 2;
  }

  return {
    ...r,
    deductionAmount: roundMoney(deduction),
    dailyRateForMonth: roundMoney(calendarDaily),
    absencePenaltyRate: penalty,
    paidLeave: onPaidLeave,
  };
}
