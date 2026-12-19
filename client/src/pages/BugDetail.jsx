import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api, { errMsg } from '../api/client';
import { SEVERITIES, STATUSES } from '../constants';

const describe = (a) =>
  ({
    created: 'created this bug',
    status_changed: `changed status from ${a.from} to ${a.to}`,
    severity_changed: `changed severity from ${a.from} to ${a.to}`,
    assignee_changed: `changed assignee from ${a.from} to ${a.to}`,
    commented: 'added a comment',
    edited: 'edited the title or description',
  }[a.action] || a.action);

export default function BugDetail() {
  const { bugId } = useParams();
  const [bug, setBug] = useState(null);
  const [members, setMembers] = useState([]);
  const [comments, setComments] = useState([]);
  const [activity, setActivity] = useState([]);
  const [text, setText] = useState('');
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const [b, c, a] = await Promise.all([
        api.get(`/bugs/${bugId}`),
        api.get(`/bugs/${bugId}/comments`),
        api.get(`/bugs/${bugId}/activity`),
      ]);
      setBug(b.data.data);
      setComments(c.data.data);
      setActivity(a.data.data);
      const p = await api.get(`/projects/${b.data.data.project}`);
      setMembers(p.data.data.members);
    } catch (err) {
      setError(errMsg(err));
    }
  }, [bugId]);

  useEffect(() => { load(); }, [load]);

  const update = async (patch) => {
    try {
      await api.patch(`/bugs/${bugId}`, patch);
      setError('');
      await load();
    } catch (err) {
      setError(errMsg(err));
    }
  };

  const addComment = async (e) => {
    e.preventDefault();
    try {
      await api.post(`/bugs/${bugId}/comments`, { text });
      setText('');
      setError('');
      await load();
    } catch (err) {
      setError(errMsg(err));
    }
  };

  if (!bug) return error ? <div className="error">{error}</div> : <p className="center">Loading…</p>;

  return (
    <>
      <Link to={`/projects/${bug.project}`}>← Back to board</Link>
      <h2>{bug.title}</h2>
      {error && <div className="error">{error}</div>}

      <div className="grid-2">
        <div>
          <div className="card">
            <p>{bug.description || <span className="muted">No description</span>}</p>
            <div className="row">
              <label>Status <select value={bug.status} onChange={(e) => update({ status: e.target.value })}>
                {STATUSES.map((s) => <option key={s}>{s}</option>)}</select></label>
              <label>Severity <select value={bug.severity} onChange={(e) => update({ severity: e.target.value })}>
                {SEVERITIES.map((s) => <option key={s}>{s}</option>)}</select></label>
              <label>Assignee <select value={bug.assignee?._id || ''} onChange={(e) => update({ assignee: e.target.value || null })}>
                <option value="">Unassigned</option>
                {members.map((m) => <option key={m._id} value={m._id}>{m.name}</option>)}</select></label>
            </div>
            <p className="muted">Reported by {bug.reporter?.name}</p>
          </div>

          <h3>Comments</h3>
          {comments.map((c) => (
            <div key={c._id} className="card" style={{ marginBottom: 8 }}>
              <strong>{c.author?.name}</strong> <span className="muted">{new Date(c.createdAt).toLocaleString()}</span>
              <div>{c.text}</div>
            </div>
          ))}
          <form onSubmit={addComment} style={{ display: 'grid', gap: 8 }}>
            <textarea placeholder="Add a comment" value={text} onChange={(e) => setText(e.target.value)} required />
            <button type="submit">Comment</button>
          </form>
        </div>

        <div className="card">
          <h3 style={{ marginTop: 0 }}>Activity</h3>
          <ul className="timeline">
            {activity.map((a) => (
              <li key={a._id}>
                <strong>{a.actor?.name}</strong> {describe(a)}
                <div className="muted">{new Date(a.at).toLocaleString()}</div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </>
  );
}