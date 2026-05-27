import jwt from 'jsonwebtoken';
import Employee from '../models/Employee.js';
import { EMPLOYEE_ROLE_VALUES, isPrivilegedRole } from '../constants/roles.js';
import { DEPARTMENT_VALUES } from '../constants/departments.js';
import { PERMISSION_VALUES, effectivePermissions } from '../constants/permissions.js';

export async function createEmployee(req, res) {
  try {
    const {
      name,
      email,
      password,
      role,
      salary,
      joiningDate,
      workDaysPerMonth,
      absenceDeductionPerDay,
      officeWifiIp,
      officeLat,
      officeLng,
      officeRadiusMeters,
      tdsRatePercent,
      department,
      permissions: permissionsBody,
    } = req.body;
    if (!name || !email || !password || salary == null || !joiningDate) {
      return res.status(400).json({ message: 'Missing required fields' });
    }
    const exists = await Employee.findOne({ email: email.toLowerCase() });
    if (exists) return res.status(409).json({ message: 'Email already registered' });

    const wd =
      workDaysPerMonth != null && workDaysPerMonth !== ''
        ? Number(workDaysPerMonth)
        : 22;
    if (!Number.isFinite(wd) || wd < 1) {
      return res.status(400).json({ message: 'Days to present must be at least 1' });
    }

    const adRaw =
      absenceDeductionPerDay != null && absenceDeductionPerDay !== ''
        ? Number(absenceDeductionPerDay)
        : 0;
    if (!Number.isFinite(adRaw) || adRaw < 0) {
      return res.status(400).json({ message: 'Absence deduction must be zero or a positive number' });
    }

    const filled = (v) => v !== '' && v != null;
    const nGeo = [officeLat, officeLng, officeRadiusMeters].filter(filled).length;
    if (nGeo !== 0 && nGeo !== 3) {
      return res.status(400).json({
        message: 'Office location needs latitude, longitude, and radius (meters) together, or leave all empty',
      });
    }
    let olat = null;
    let olng = null;
    let orad = null;
    if (nGeo === 3) {
      olat = Number(officeLat);
      olng = Number(officeLng);
      orad = Number(officeRadiusMeters);
      if (![olat, olng, orad].every((x) => Number.isFinite(x))) {
        return res.status(400).json({ message: 'Office latitude, longitude, and radius must be valid numbers' });
      }
      if (orad <= 0) {
        return res.status(400).json({ message: 'Office radius must be greater than 0' });
      }
    }

    const tdsRate =
      tdsRatePercent != null && tdsRatePercent !== '' ? Number(tdsRatePercent) : 1.5;
    if (!Number.isFinite(tdsRate) || tdsRate < 0 || tdsRate > 100) {
      return res.status(400).json({ message: 'TDS rate must be between 0 and 100' });
    }

    const roleRaw = role != null ? String(role).trim() : '';
    const resolvedRole = EMPLOYEE_ROLE_VALUES.includes(roleRaw) ? roleRaw : 'employee';

    const deptRaw = department != null ? String(department).trim() : '';
    if (!DEPARTMENT_VALUES.includes(deptRaw)) {
      return res.status(400).json({ message: 'Invalid or missing department' });
    }

    let permissionsToSave = [];
    if (!isPrivilegedRole(resolvedRole)) {
      const requested = Array.isArray(permissionsBody) ? permissionsBody : [];
      const cleaned = [...new Set(requested.map((p) => String(p)).filter((p) => PERMISSION_VALUES.includes(p)))];
      const grantable = effectivePermissions(req.user.role, req.user.permissions || []);
      const isSuper = isPrivilegedRole(req.user.role);
      permissionsToSave = isSuper ? cleaned : cleaned.filter((p) => grantable.includes(p));
    }

    const emp = await Employee.create({
      name,
      email,
      password,
      role: resolvedRole,
      department: deptRaw,
      permissions: permissionsToSave,
      salary: Number(salary),
      joiningDate: new Date(joiningDate),
      workDaysPerMonth: wd,
      absenceDeductionPerDay: adRaw,
      officeWifiIp: officeWifiIp != null ? String(officeWifiIp).trim() : '',
      officeLat: olat,
      officeLng: olng,
      officeRadiusMeters: orad,
      tdsRatePercent: tdsRate,
    });

    const safe = emp.toJSON();
    delete safe.password;
    res.status(201).json(safe);
  } catch (e) {
    res.status(500).json({ message: e.message || 'Server error' });
  }
}

export async function login(req, res) {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password required' });
    }
    const emp = await Employee.findOne({ email: email.toLowerCase() }).select('+password');
    if (!emp) return res.status(401).json({ message: 'Invalid credentials' });
    const ok = await emp.comparePassword(password);
    if (!ok) return res.status(401).json({ message: 'Invalid credentials' });

    const permsForJwt = isPrivilegedRole(emp.role) ? [] : emp.permissions || [];

    const token = jwt.sign(
      { id: emp._id.toString(), role: emp.role, permissions: permsForJwt },
      process.env.JWT_SECRET,
      { expiresIn: '7d' }
    );

    const u = emp.toJSON();
    delete u.password;
    res.json({
      token,
      user: {
        id: u._id,
        name: u.name,
        email: u.email,
        role: u.role,
        permissions: permsForJwt,
        salary: u.salary,
        joiningDate: u.joiningDate,
        tdsRatePercent: u.tdsRatePercent,
        tdsAmount: u.tdsAmount,
        netSalaryAfterTds: u.netSalaryAfterTds,
      },
    });
  } catch (e) {
    res.status(500).json({ message: e.message || 'Server error' });
  }
}

export async function listEmployees(req, res) {
  try {
    const list = await Employee.find().select('-password').sort({ createdAt: -1 });
    res.json(list);
  } catch (e) {
    res.status(500).json({ message: e.message || 'Server error' });
  }
}
