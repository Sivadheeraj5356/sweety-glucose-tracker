import { useCallback, useEffect, useState } from 'react';
import { api } from './api.js';
import ReadingForm from './ReadingForm.jsx';
import { formatDate, todayLocal } from './dates.js';

export default function ReadingsPage() {
  const today = todayLocal();
  const [date, setDate] = useState(today);
  const [readings, setReadings] = useState([]);
  const [editing, setEditing] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await api(`/readings?date=${date}&limit=10`);
      setReadings(data.readings);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [date]);

  useEffect(() => {
    setEditing(null);
    load();
  }, [load]);

  async function save(values) {
    if (editing) {
      await api(`/readings/${editing.id}`, { method: 'PUT', body: values });
      setEditing(null);
    } else {
      await api('/readings', { method: 'POST', body: values });
    }
    await load();
  }

  async function remove(reading) {
    if (!window.confirm(`Delete the ${reading.slotLabel} reading?`)) return;
    try {
      await api(`/readings/${reading.id}`, { method: 'DELETE' });
      if (editing?.id === reading.id) setEditing(null);
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="grid">
      <section className="card">
        <h2>{editing ? 'Edit reading' : 'Add a reading'}</h2>
        <label className="field">
          <span>Date</span>
          <input type="date" value={date} max={today} onChange={(e) => e.target.value && setDate(e.target.value)} />
        </label>
        <p className="muted small">{readings.length} of 4 readings recorded for {formatDate(date)}</p>
        <ReadingForm date={date} editing={editing} onSubmit={save} onCancel={() => setEditing(null)} today={today} />
      </section>

      <section className="card">
        <h2>Readings for {formatDate(date)}</h2>
        {error && <p className="error" role="alert">{error}</p>}
        {loading ? (
          <p className="muted">Loading...</p>
        ) : readings.length === 0 ? (
          <div className="empty">
            <p>No readings for this day yet.</p>
            <p className="muted small">Add your first one using the form.</p>
          </div>
        ) : (
          <ul className="list">
            {readings.map((r) => (
              <li key={r.id}>
                <div>
                  <strong>{r.slotLabel}</strong>
                </div>
                <div className="value">{r.value} <small>mg/dl</small></div>
                <div className="row-actions">
                  <button className="btn small" onClick={() => setEditing(r)}>Edit</button>
                  <button className="btn small danger" onClick={() => remove(r)}>Delete</button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
