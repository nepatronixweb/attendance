import {
  ResponsiveContainer,
  BarChart,
  Bar,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  LabelList,
} from 'recharts';

const tooltipStyle = {
  backgroundColor: '#232d3a',
  border: '1px solid #2d3a4a',
  borderRadius: 8,
  color: '#e8eef4',
};

export default function DashboardOverviewCharts({
  fullPresent,
  halfDay,
  absent,
  taskCompleted,
  taskOngoing,
  taskAccepted,
}) {
  const attendanceData = [
    { name: 'Present', value: fullPresent ?? 0, fill: 'var(--success)' },
    { name: 'Half-day', value: halfDay ?? 0, fill: 'var(--warning)' },
    { name: 'Absent', value: absent ?? 0, fill: 'var(--danger)' },
  ];

  const taskData = [
    { name: 'Completed', value: taskCompleted ?? 0, fill: 'var(--success)' },
    { name: 'Ongoing', value: taskOngoing ?? 0, fill: 'var(--accent)' },
    { name: 'Accepted', value: taskAccepted ?? 0, fill: 'var(--muted)' },
  ];

  return (
    <div className="dashboard-charts">
      <div className="dashboard-chart-card">
        <h3 className="dashboard-chart-card__title">Attendance (this period)</h3>
        <div className="dashboard-chart-card__plot">
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={attendanceData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
              <XAxis dataKey="name" tick={{ fill: 'var(--muted)', fontSize: 12 }} axisLine={{ stroke: 'var(--border)' }} />
              <YAxis allowDecimals={false} tick={{ fill: 'var(--muted)', fontSize: 12 }} axisLine={{ stroke: 'var(--border)' }} />
              <Tooltip
                cursor={{ fill: 'rgba(61, 156, 245, 0.08)' }}
                contentStyle={tooltipStyle}
                formatter={(v) => [v, 'Days']}
              />
              <Bar dataKey="value" radius={[6, 6, 0, 0]} maxBarSize={48}>
                {attendanceData.map((entry, i) => (
                  <Cell key={i} fill={entry.fill} />
                ))}
                <LabelList dataKey="value" position="top" fill="var(--text)" fontSize={12} />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
      <div className="dashboard-chart-card">
        <h3 className="dashboard-chart-card__title">Tasks (this month)</h3>
        <div className="dashboard-chart-card__plot">
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={taskData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
              <XAxis dataKey="name" tick={{ fill: 'var(--muted)', fontSize: 12 }} axisLine={{ stroke: 'var(--border)' }} />
              <YAxis allowDecimals={false} tick={{ fill: 'var(--muted)', fontSize: 12 }} axisLine={{ stroke: 'var(--border)' }} />
              <Tooltip
                cursor={{ fill: 'rgba(61, 156, 245, 0.08)' }}
                contentStyle={tooltipStyle}
                formatter={(v) => [v, 'Tasks']}
              />
              <Bar dataKey="value" radius={[6, 6, 0, 0]} maxBarSize={48}>
                {taskData.map((entry, i) => (
                  <Cell key={i} fill={entry.fill} />
                ))}
                <LabelList dataKey="value" position="top" fill="var(--text)" fontSize={12} />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
