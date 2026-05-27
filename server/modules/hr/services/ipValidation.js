/**
 * Best-effort client IP for check-in (Express req.ip respects trust proxy / X-Forwarded-For).
 */
export function getClientIp(req) {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    const first = forwarded.split(',')[0].trim();
    if (first) return normalizeIp(first);
  }
  const raw = req.ip || req.socket?.remoteAddress || '';
  return normalizeIp(raw);
}

function normalizeIp(ip) {
  let s = String(ip || '').trim();
  if (s.startsWith('::ffff:')) s = s.slice(7);
  if (s === '::1') s = '127.0.0.1';
  return s;
}

/**
 * Match client IP against a rule string: single IP, comma-separated list, or subnet prefix (e.g. 192.168.1.)
 */
export function matchesIpRuleList(reqIp, raw) {
  if (!raw || !reqIp) return false;

  let ip = normalizeIp(reqIp);

  const rules = String(raw)
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  return rules.some((rule) => {
    if (!rule) return false;
    if (ip === rule) return true;
    if (rule.endsWith('.')) return ip.startsWith(rule);
    return false;
  });
}

/**
 * OFFICE_IP env: fallback when employee has no officeWifiIp set.
 */
export function isOfficeIp(reqIp) {
  return matchesIpRuleList(reqIp, process.env.OFFICE_IP);
}

function hasGlobalOfficeIpRules() {
  return Boolean(process.env.OFFICE_IP != null && String(process.env.OFFICE_IP).trim());
}

/** True if any IP allowlist is configured (per-employee or env). */
export function hasOfficeIpRules(employeeOfficeIpRaw) {
  const trimmed = employeeOfficeIpRaw != null ? String(employeeOfficeIpRaw).trim() : '';
  return Boolean(trimmed) || hasGlobalOfficeIpRules();
}

/**
 * Per-employee WiFi rules first; if that does not match, try global OFFICE_IP (covers stale per-user IPs).
 * When the profile field is empty, only global OFFICE_IP applies.
 */
export function isEmployeeOfficeIp(reqIp, employeeOfficeIpRaw) {
  const trimmed = employeeOfficeIpRaw != null ? String(employeeOfficeIpRaw).trim() : '';
  if (trimmed) {
    if (matchesIpRuleList(reqIp, trimmed)) return true;
    return hasGlobalOfficeIpRules() && matchesIpRuleList(reqIp, process.env.OFFICE_IP);
  }
  return isOfficeIp(reqIp);
}
