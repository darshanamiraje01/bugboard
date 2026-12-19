import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { errMsg } from '../api/client';

export default function Projects() {
  const [projects, setProjects] = useState([]);
  const [name, setName] = useState('');
  const [error, setError] = useState('');

  const load = () =>
    api.get('/projects').then((r) => setProjects(r.data.data)).catch((e) => setError(errMsg(e)));

  useEffect(() => { load(); }, []);

  const create = async (e) => {
    e.preventDefault();
    try {
      await api.post('/projects', { name });
      setName('');
      setError('');
      load();
    } catch (err) {
      setError(errMsg(err));
    }
  };

  return (
    <>
      <h2>Your projects</h2>
      <form className="row" onSubmit={create}>
        <input placeholder="New project name" value={name} onChange={(e) => setName(e.target.value)} required />
        <button type="submit">Create project</button>
      </form>
      {error && <div className="error">{error}</div>}
      <div style={{ display: 'grid', gap: 10, marginTop: 16 }}>
        {projects.length === 0 && <p className="muted">No projects yet. Create one above.</p>}
        {projects.map((p) => (
          <Link key={p._id} to={`/projects/${p._id}`} className="card">
            <strong>{p.name}</strong>
            <div className="muted">{p.members.length} member(s)</div>
          </Link>
        ))}
      </div>
    </>
  );
}