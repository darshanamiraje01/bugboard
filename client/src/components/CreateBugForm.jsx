import { useState } from 'react';
import api, { errMsg } from '../api/client';
import { SEVERITIES } from '../constants';
import SimilarBugs from './SimilarBugs';

export default function CreateBugForm({ projectId, members, onCreated, onCancel }) {
  const [form, setForm] = useState({ title: '', description: '', severity: 'Medium', assignee: '' });
  const [error, setError] = useState('');
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    try {
      await api.post(`/projects/${projectId}/bugs`, { ...form, assignee: form.assignee || null });
      onCreated();
    } catch (err) {
      setError(errMsg(err));
    }
  };

  return (
    <form className="card" onSubmit={submit} style={{ marginTop: 16, display: 'grid', gap: 10 }}>
      <input placeholder="Bug title" value={form.title} onChange={set('title')} required />
      <SimilarBugs projectId={projectId} title={form.title} />
      <textarea placeholder="Description" value={form.description} onChange={set('description')} />
      <div className="row">
        <select value={form.severity} onChange={set('severity')}>
          {SEVERITIES.map((s) => <option key={s}>{s}</option>)}
        </select>
        <select value={form.assignee} onChange={set('assignee')}>
          <option value="">Unassigned</option>
          {members.map((m) => <option key={m._id} value={m._id}>{m.name}</option>)}
        </select>
        <button type="submit">Create bug</button>
        <button type="button" className="secondary" onClick={onCancel}>Cancel</button>
      </div>
      {error && <div className="error">{error}</div>}
    </form>
  );
}