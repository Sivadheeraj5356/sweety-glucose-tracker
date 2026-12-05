import { useEffect, useState } from 'react';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { api } from './api.js';
import { formatDate, formatRange, todayLocal } from './dates.js';

function Stat({ label, value }) {
  return (
    <div className="stat">
      <span className="stat-label">{label}</span>
      <span className="stat-value">{value}</span>
    </div>
  );
}

function ReportCard({ title, report, children }) {
  return (
    <section className="card report" aria-label={title}>
      <div className="report-head">
        <h2>{title}</h2>
        {report && <span className="muted small">{formatRange(report.from, report.to)}</span>}
      </div>
      {!report ? (
        <p className="muted">Loading...</p>
      ) : report.count === 0 ? (
        <div className="empty">
          <p>No readings in this period.</p>
          <p className="muted small">Add readings and your report will show up here.</p>
        </div>
      ) : (
        <>
          <div className="stats">
            <Stat label="Highest" value={report.highest} />
            <Stat label="Lowest" value={report.lowest} />
            <Stat label="Average" value={report.average.toFixed(1)} />
            <Stat label="Readings" value={report.count} />
          </div>
          {children}
        </>
      )}
    </section>
  );
}

export default function ReportsPage() {
  const today = todayLocal();
  const [date, setDate] = useState(today);
  const [data, setData] = useState({});
  const [series, setSeries] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    setData({});
    setError('');
    Promise.all([
      api(`/reports/daily?date=${date}`),
      api(`/reports/month-to-date?date=${date}`),
      api(`/reports/monthly?date=${date}`),
      api(`/reports/series?date=${date}`),
    ])
      .then(([daily, mtd, monthly, s]) => {
        if (cancelled) return;
        setData({ daily, mtd, monthly });
        setSeries(s.points.map((p) => ({ ...p, label: p.date.slice(8) })));
      })
      .catch((err) => !cancelled && setError(err.message));
    return () => {
      cancelled = true;
    };
  }, [date]);

  return (
    <div>
      <div className="card toolbar">
        <label className="field inline">
          <span>Selected date</span>
          <input type="date" value={date} max={today} onChange={(e) => e.target.value && setDate(e.target.value)} />
        </label>
        <span className="muted small">Reports are calculated from {formatDate(date)}</span>
      </div>
      {error && <p className="error" role="alert">{error}</p>}

      <div className="grid reports">
        <ReportCard title="Daily" report={data.daily}>
          <ul className="list compact">
            {data.daily?.readings.map((r) => (
              <li key={r.id}>
                <span>{r.slotLabel}</span>
                <span className="value">{r.value} <small>mg/dl</small></span>
              </li>
            ))}
          </ul>
        </ReportCard>
        <ReportCard title="Month-to-date" report={data.mtd} />
        <ReportCard title="Previous month" report={data.monthly} />
      </div>

      {series.length > 0 && (
        <section className="card chart" aria-label="Month chart">
          <h2>This month, daily average</h2>
          <ResponsiveContainer width="100%" height={240}>
            <LineChart data={series} margin={{ top: 8, right: 16, bottom: 0, left: 0 }}>
              <CartesianGrid stroke="#e6ece9" strokeDasharray="3 3" />
              <XAxis dataKey="label" tick={{ fontSize: 12 }} />
              <YAxis domain={['dataMin - 10', 'dataMax + 10']} tick={{ fontSize: 12 }} />
              <Tooltip />
              <Line type="monotone" dataKey="average" name="Average" stroke="#0f8a6d" strokeWidth={2} dot={{ r: 3 }} />
              <Line type="monotone" dataKey="highest" name="Highest" stroke="#d9822b" strokeWidth={1} dot={false} />
              <Line type="monotone" dataKey="lowest" name="Lowest" stroke="#5b7fd1" strokeWidth={1} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </section>
      )}
    </div>
  );
}
