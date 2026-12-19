import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/client';

export default function SimilarBugs({ projectId, title }) {
  const [items, setItems] = useState([]);

  useEffect(() => {
    if (title.trim().length < 3) {
      setItems([]);
      return;
    }
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const { data } = await api.get(`/projects/${projectId}/bugs/similar`, { params: { title } });
        if (!cancelled) setItems(data.data);
      } catch {
        if (!cancelled) setItems([]);
      }
    }, 400);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [projectId, title]);

  if (!items.length) return null;
  return (
    <div className="similar">
      <strong>Possible duplicates</strong>
      <ul>
        {items.map((b) => (
          <li key={b._id}>
            <Link to={`/bugs/${b._id}`} target="_blank">{b.title}</Link>{' '}
            <span className="muted">({b.status}, {b.severity})</span>
          </li>
        ))}
      </ul>
    </div>
  );
}