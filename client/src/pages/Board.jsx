import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api, { errMsg } from '../api/client';
import { STATUSES } from '../constants';
import BugCard from '../components/BugCard';
import CreateBugForm from '../components/CreateBugForm';

export default function Board() {
  const { projectId } = useParams();
  const [project, setProject] = useState(null);
  const [bugs, setBugs] = useState([]);
  const [error, setError] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [memberEmail, setMemberEmail] = useState('');

  const load = useCallback(async () => {
    try {
      const [p, b] = await Promise.all([
        api.get(`/projects/${projectId}`),
        api.get(`/projects/${projectId}/bugs`),
      ]);
      setProject(p.data.data);
      setBugs(b.data.data);
    } catch (err) {
      setError(errMsg(err));
    }
  }, [projectId]);

  useEffect(() => { load(); }, [load]);

  // Optimistic update: move the card immediately, roll back if the API rejects it
  const moveBug = async (bugId, status) => {
    const previous = bugs;
    setBugs(bugs.map((b) => (b._id === bugId ? { ...b, status } : b)));
    try {
      await api.patch(`/bugs/${bugId}`, { status });
      setError('');
    } catch (err) {
      setBugs(previous);
      setError(errMsg(err));
    }
  };

  const onDrop = (e, status) => {
    const id = e.dataTransfer.getData('text/plain');
    const bug = bugs.find((b) => b._id === id);
    if (bug && bug.status !== status) moveBug(id, status);
  };

  const addMember = async (e) => {
    e.preventDefault();
    try {
      const res = await api.post(`/projects/${projectId}/members`, { email: memberEmail });
      setProject(res.data.data);
      setMemberEmail('');
      setError('');
    } catch (err) {
      setError(errMsg(err));
    }
  };

  if (!project) return error ? <div className="error">{error}</div> : <p className="center">Loading…</p>;

  return (
    <>
      <div className="row between">
        <h2>{project.name}</h2>
        <div className="row">
          <Link to={`/projects/${projectId}/dashboard`}>Dashboard</Link>
          <button onClick={() => setShowForm(!showForm)}>+ New bug</button>
        </div>
      </div>

      <form className="row" onSubmit={addMember}>
        <input type="email" placeholder="Add member by email" value={memberEmail} onChange={(e) => setMemberEmail(e.target.value)} required />
        <button type="submit" className="secondary">Add</button>
        <span className="muted">Members: {project.members.map((m) => m.name).join(', ')}</span>
      </form>

      {error && <div className="error">{error}</div>}

      {showForm && (
        <CreateBugForm
          projectId={projectId}
          members={project.members}
          onCancel={() => setShowForm(false)}
          onCreated={() => { setShowForm(false); load(); }}
        />
      )}

      <div className="board">
        {STATUSES.map((status) => (
          <div
            key={status}
            className="column"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => onDrop(e, status)}
          >
            <h3>{status} <span className="muted">{bugs.filter((b) => b.status === status).length}</span></h3>
            {bugs.filter((b) => b.status === status).map((bug) => (
              <BugCard key={bug._id} bug={bug} onStatusChange={moveBug} />
            ))}
          </div>
        ))}
      </div>
    </>
  );
}