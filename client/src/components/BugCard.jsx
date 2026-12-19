import { Link } from 'react-router-dom';
import { STATUSES } from '../constants';

export default function BugCard({ bug, onStatusChange }) {
  return (
    <div
      className="bug"
      draggable
      onDragStart={(e) => e.dataTransfer.setData('text/plain', bug._id)}
    >
      <Link to={`/bugs/${bug._id}`}><strong>{bug.title}</strong></Link>
      <span className={`badge sev-${bug.severity}`}>{bug.severity}</span>
      <span className="muted">{bug.assignee ? bug.assignee.name : 'Unassigned'}</span>
      <select value={bug.status} onChange={(e) => onStatusChange(bug._id, e.target.value)}>
        {STATUSES.map((s) => <option key={s}>{s}</option>)}
      </select>
    </div>
  );
}