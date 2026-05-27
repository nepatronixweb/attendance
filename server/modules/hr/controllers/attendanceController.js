import Attendance from '../models/Attendance.js';
import Employee from '../models/Employee.js';
import { getClientIp, hasOfficeIpRules, isEmployeeOfficeIp } from '../services/ipValidation.js';
import { hasOfficeGeo, isWithinOfficeGeo } from '../services/geoValidation.js';
import { localDateKey, daysInMonth } from '../services/dateUtils.js';
import { enrichAttendanceRow, roundMoney } from '../services/payrollDeduction.js';
import { getPaidLeaveDateKeys } from '../services/leavePayroll.js';

/** Late if check-in is after 10:00 AM (local); 10:00:00 is still on time. */
function isLateCheckIn(d) {
  const m = d.getHours() * 60 + d.getMinutes();
  return m > 10 * 60;
}

export async function checkIn(req, res) {
  try {
    const emp = await Employee.findById(req.user.id).select(
      'officeWifiIp officeLat officeLng officeRadiusMeters'
    );
    if (!emp) return res.status(404).json({ message: 'Employee not found' });

    const clientIp = getClientIp(req);
    const ipRulesActive = hasOfficeIpRules(emp.officeWifiIp);
    const ipOk = !ipRulesActive || isEmployeeOfficeIp(clientIp, emp.officeWifiIp);

    const { lat, lng } = req.body;
    if (lat == null || lng == null) {
      return res.status(400).json({ message: 'latitude and longitude required' });
    }

    const geoActive = hasOfficeGeo(emp);
    const insideGeoFence = geoActive && isWithinOfficeGeo(emp, lat, lng);

    let checkInAllowed;
    if (!ipRulesActive && !geoActive) {
      checkInAllowed = true;
    } else if (ipRulesActive && !geoActive) {
      checkInAllowed = ipOk;
    } else if (!ipRulesActive && geoActive) {
      checkInAllowed = insideGeoFence;
    } else {
      checkInAllowed = ipOk || insideGeoFence;
    }

    if (!checkInAllowed) {
      if (ipRulesActive && geoActive) {
        return res.status(403).json({
          message:
            'Check-in needs office Wi‑Fi (allowed IP) or your GPS within the office area. If you are on-site, enable location or ask HR to update the allowed IP list / office map.',
        });
      }
      if (geoActive) {
        return res.status(403).json({ message: 'Check-in location is outside the allowed office area' });
      }
      return res.status(403).json({ message: 'Check-in only allowed from office network' });
    }

    const now = new Date();
    const dateKey = localDateKey(now);
    const existing = await Attendance.findOne({ employeeId: req.user.id, dateKey });
    if (existing?.checkInTime) {
      return res.status(409).json({ message: 'Already checked in today' });
    }

    const late = isLateCheckIn(now);
    const status = late ? 'Half-day' : 'Present';

    let record = existing;
    if (record) {
      record.checkInTime = now;
      record.ipAddress = clientIp;
      record.location = { lat: Number(lat), lng: Number(lng) };
      record.status = status;
      record.lateCheckIn = late;
      await record.save();
    } else {
      record = await Attendance.create({
        employeeId: req.user.id,
        dateKey,
        checkInTime: now,
        ipAddress: clientIp,
        location: { lat: Number(lat), lng: Number(lng) },
        status,
        lateCheckIn: late,
      });
    }

    res.status(201).json(record);
  } catch (e) {
    if (e.code === 11000) {
      return res.status(409).json({ message: 'Already checked in today' });
    }
    res.status(500).json({ message: e.message || 'Server error' });
  }
}

export async function checkOut(req, res) {
  try {
    const dateKey = localDateKey(new Date());
    const record = await Attendance.findOne({ employeeId: req.user.id, dateKey });
    if (!record || !record.checkInTime) {
      return res.status(400).json({ message: 'No check-in found for today' });
    }
    if (record.checkOutTime) {
      return res.status(409).json({ message: 'Already checked out today' });
    }

    record.checkOutTime = new Date();
    await record.save();
    res.json(record);
  } catch (e) {
    res.status(500).json({ message: e.message || 'Server error' });
  }
}

export async function attendanceHistory(req, res) {
  try {
    const emp = await Employee.findById(req.user.id).select(
      'salary workDaysPerMonth absenceDeductionPerDay'
    );
    if (!emp) return res.status(404).json({ message: 'Employee not found' });

    const year = req.query.year != null ? Number(req.query.year) : null;
    const month = req.query.month != null ? Number(req.query.month) : null;
    const hasMonthFilter = year != null && !Number.isNaN(year) && month >= 1 && month <= 12;

    let rows;
    let paidLeaveKeys = new Set();
    if (hasMonthFilter) {
      const prefix = `${year}-${String(month).padStart(2, '0')}`;
      rows = await Attendance.find({
        employeeId: req.user.id,
        dateKey: new RegExp(`^${prefix}-`),
      }).sort({ dateKey: -1 });
      const firstDay = `${year}-${String(month).padStart(2, '0')}-01`;
      const lastDayNum = daysInMonth(year, month - 1);
      const lastDay = `${year}-${String(month).padStart(2, '0')}-${String(lastDayNum).padStart(2, '0')}`;
      paidLeaveKeys = await getPaidLeaveDateKeys(req.user.id, firstDay, lastDay);
    } else {
      const limit = Math.min(Number(req.query.limit) || 60, 200);
      rows = await Attendance.find({ employeeId: req.user.id })
        .sort({ dateKey: -1 })
        .limit(limit);
      if (rows.length > 0) {
        const keys = rows.map((r) => r.dateKey).sort();
        paidLeaveKeys = await getPaidLeaveDateKeys(req.user.id, keys[keys.length - 1], keys[0]);
      }
    }

    const records = rows.map((r) => enrichAttendanceRow(r, emp, paidLeaveKeys));
    const totalDeductions = roundMoney(records.reduce((s, r) => s + r.deductionAmount, 0));
    const monthlySalary = Number(emp.salary) || 0;

    let summary = { monthlySalary, totalDeductions };
    if (hasMonthFilter) {
      const dim = daysInMonth(year, month - 1);
      summary = {
        ...summary,
        year,
        month,
        daysInMonth: dim,
        dailyRate: dim > 0 ? roundMoney(monthlySalary / dim) : 0,
        totalDeductions,
      };
    }

    res.json({ records, summary });
  } catch (e) {
    res.status(500).json({ message: e.message || 'Server error' });
  }
}

export async function exportAttendanceCsv(req, res) {
  try {
    const now = new Date();
    const y = Number(req.query.year) || now.getFullYear();
    const m = Number(req.query.month) || now.getMonth() + 1;
    const pad = (n) => String(n).padStart(2, '0');
    const prefix = `${y}-${pad(m)}`;

    const rows = await Attendance.find({
      employeeId: req.user.id,
      dateKey: new RegExp(`^${prefix}-`),
    }).sort({ dateKey: 1 });

    const emp = await Employee.findById(req.user.id).select(
      'salary workDaysPerMonth absenceDeductionPerDay'
    );
    if (!emp) return res.status(404).json({ message: 'Employee not found' });

    const firstDay = `${y}-${pad(m)}-01`;
    const lastDayNum = daysInMonth(y, m - 1);
    const lastDay = `${y}-${pad(m)}-${String(lastDayNum).padStart(2, '0')}`;
    const paidLeaveKeys = await getPaidLeaveDateKeys(req.user.id, firstDay, lastDay);

    const header =
      'dateKey,status,checkInTime,checkOutTime,lateCheckIn,deductionAmount,dailyRateForMonth,ipAddress,lat,lng';
    const lines = rows.map((r) => {
      const e = enrichAttendanceRow(r, emp, paidLeaveKeys);
      return [
        e.dateKey,
        e.status,
        e.checkInTime ? e.checkInTime.toISOString() : '',
        e.checkOutTime ? e.checkOutTime.toISOString() : '',
        e.lateCheckIn ? 'yes' : 'no',
        e.deductionAmount,
        e.dailyRateForMonth,
        e.ipAddress || '',
        e.location?.lat ?? '',
        e.location?.lng ?? '',
      ]
        .map((c) => `"${String(c).replace(/"/g, '""')}"`)
        .join(',');
    });

    const csv = [header, ...lines].join('\n');
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="attendance-${prefix}.csv"`);
    res.send(csv);
  } catch (e) {
    res.status(500).json({ message: e.message || 'Server error' });
  }
}
