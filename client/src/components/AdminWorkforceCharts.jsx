import {
  ResponsiveContainer,
  BarChart,
  Bar,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
  LabelList,
} from 'recharts';

const tooltipStyle = {
  backgroundColor: 'rgba(255, 255, 255, 0.92)',
  border: '1px solid var(--border, #e2e8f0)',
  borderRadius: 8,
  color: 'var(--text, #0f172a)',
};

export default function AdminWorkforceCharts({
  totalPresentUnits,
  totalAbsentDays,
  totalLeaveApplications,
  employeeBreakdown,
}) {
  const summaryData = [
    { name: 'Present (units)', value: Number(totalPresentUnits) || 0, fill: 'var(--success)' },
    { name: 'Absent (days)', value: Number(totalAbsentDays) || 0, fill: 'var(--danger)' },
    { name: 'Leave apps', value: Number(totalLeaveApplications) || 0, fill: 'var(--accent)' },
  ];

  const byEmployee = Array.isArray(employeeBreakdown) ? employeeBreakdown : [];
  const rowHeight = 40;
  const chartHeight = Math.min(520, Math.max(180, byEmployee.length * rowHeight + 72));

  return (
    <div className="admin-dashboard-charts">
      <div className="dashboard-chart-card admin-dashboard-chart-card">
        <h3 className="dashboard-chart-card__title">Workforce: present vs absent</h3>
        <div className="dashboard-chart-card__plot">
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={summaryData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
              <XAxis dataKey="name" tick={{ fill: 'var(--muted)', fontSize: 11 }} axisLine={{ stroke: 'var(--border)' }} />
              <YAxis allowDecimals tick={{ fill: 'var(--muted)', fontSize: 11 }} axisLine={{ stroke: 'var(--border)' }} />
              <Tooltip cursor={{ fill: 'rgba(37, 99, 235, 0.06)' }} contentStyle={tooltipStyle} />
              <Bar dataKey="value" radius={[6, 6, 0, 0]} maxBarSize={52}>
                {summaryData.map((entry, i) => (
                  <Cell key={i} fill={entry.fill} />
                ))}
                <LabelList dataKey="value" position="top" fill="var(--text)" fontSize={12} />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="dashboard-chart-card admin-dashboard-chart-card">
        <h3 className="dashboard-chart-card__title">By employee</h3>
        {byEmployee.length === 0 ? (
          <p className="muted" style={{ margin: '1rem 0', fontSize: '0.875rem' }}>
            No data.
          </p>
        ) : (
          <div className="dashboard-chart-card__plot" style={{ minHeight: chartHeight }}>
            <ResponsiveContainer width="100%" height={chartHeight}>
              <BarChart
                layout="vertical"
                data={byEmployee}
                margin={{ top: 8, right: 16, left: 8, bottom: 8 }}
                barGap={4}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" horizontal={false} />
                <XAxis type="number" allowDecimals tick={{ fill: 'var(--muted)', fontSize: 11 }} axisLine={{ stroke: 'var(--border)' }} />
                <YAxis
                  type="category"
                  dataKey="name"
                  width={108}
                  tick={{ fill: 'var(--muted)', fontSize: 11 }}
                  axisLine={{ stroke: 'var(--border)' }}
                />
                <Tooltip contentStyle={tooltipStyle} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="presentUnits" name="Present (units)" fill="var(--success)" radius={[0, 4, 4, 0]} maxBarSize={18} />
                <Bar dataKey="absentDays" name="Absent (days)" fill="var(--danger)" radius={[0, 4, 4, 0]} maxBarSize={18} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </div>
  );
}
