import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api, { errMsg } from '../api/client';

function Bars({ title, items, nameKey }) {
  const max = Math.max(1, ...items.map((i) => i.count));
  return (
    <div className="card">
      <h3 style={{ marginTop: 0 }}>{title}</h3>
      {items.length === 0 && <p className="muted">No data yet</p>}
      {items.map((i) => (
        <div className="bar-row" key={i[nameKey]}>
          <span>{i[nameKey]}</span>
          <div className="bar" style={{ width: `${(i.count / max) * 100}%` }} />
          <strong>{i.count}</strong>
        </div>
      ))}
    </div>
  );
}

export default function Dashboard() {
  const { projectId } = useParams();
  const [stats, setStats] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get(`/projects/${projectId}/stats`)
      .then((r) => setStats(r.data.data))
      .catch((e) => setError(errMsg(e)));
  }, [projectId]);

  if (error) return <div className="error">{error}</div>;
  if (!stats) return <p className="center">Loading…</p>;

  return (
    <>
      <Link to={`/projects/${projectId}`}>← Back to board</Link>
      <h2>Dashboard — {stats.total} bug(s)</h2>
      <div style={{ display: 'grid', gap: 12 }}>
        <Bars title="By severity" items={stats.bySeverity} nameKey="label" />
        <Bars title="By status" items={stats.byStatus} nameKey="label" />
        <Bars title="By assignee" items={stats.byAssignee} nameKey="name" />
      </div>
    </>
  );
}