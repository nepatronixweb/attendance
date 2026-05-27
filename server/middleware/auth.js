import jwt from 'jsonwebtoken';
import { hasPermission as userHasPermission } from '../modules/hr/constants/permissions.js';

export function authRequired(req, res, next) {
  const header = req.headers.authorization;
  const token = header?.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) {
    return res.status(401).json({ message: 'Authentication required' });
  }
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    const permissions = Array.isArray(payload.permissions) ? payload.permissions : [];
    req.user = { id: payload.id, role: payload.role, permissions };
    next();
  } catch {
    return res.status(401).json({ message: 'Invalid or expired token' });
  }
}

/** @param {string} permission - one of PERMISSION_VALUES */
export function requirePermission(permission) {
  return (req, res, next) => {
    if (!userHasPermission(req.user?.role, req.user?.permissions, permission)) {
      return res.status(403).json({ message: 'Insufficient permissions' });
    }
    next();
  };
}
