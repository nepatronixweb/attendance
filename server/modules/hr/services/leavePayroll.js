import LeaveRequest from '../models/LeaveRequest.js';

/** Statuses that count as paid leave (no absence penalty, full day credit in payroll). */
export const PAID_LEAVE_STATUSES = ['approved', 'accepted'];

/**
 * @param {import('mongoose').Types.ObjectId} employeeId
 * @param {string} startKey YYYY-MM-DD
 * @param {string} endKey YYYY-MM-DD
 * @returns {Promise<Set<string>>}
 */
export async function getPaidLeaveDateKeys(employeeId, startKey, endKey) {
  const rows = await LeaveRequest.find({
    employeeId,
    dateKey: { $gte: startKey, $lte: endKey },
    status: { $in: PAID_LEAVE_STATUSES },
  })
    .select('dateKey')
    .lean();

  return new Set(rows.map((r) => r.dateKey));
}

export async function hasPaidLeaveOnDate(employeeId, dateKey) {
  const n = await LeaveRequest.countDocuments({
    employeeId,
    dateKey,
    status: { $in: PAID_LEAVE_STATUSES },
  });
  return n > 0;
}
