import { useEffect, useState } from 'react';
import { SLOTS } from './slots.js';
import { validateReadingForm } from './validation.js';
import { todayLocal } from './dates.js';

export default function ReadingForm({ date, editing, onSubmit, onCancel, today = todayLocal() }) {
  const [slot, setSlot] = useState('');
  const [value, setValue] = useState('');
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setErrors({});
    setServerError('');
    setSlot(editing ? editing.slot : '');
    setValue(editing ? String(editing.value) : '');
  }, [editing, date]);

  async function submit(e) {
    e.preventDefault();
    setServerError('');
    const found = validateReadingForm({ value, date, slot }, today);
    setErrors(found);
    if (Object.keys(found).length) return;

    setBusy(true);
    try {
      await onSubmit({ date, slot, value: Number(value) });
      if (!editing) {
        setSlot('');
        setValue('');
      }
    } catch (err) {
      setServerError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const message = errors.date || errors.slot || errors.value || serverError;

  return (
    <form onSubmit={submit} noValidate className="reading-form" aria-label="Reading form">
      <div className="row">
        <label className="field">
          <span>Time slot</span>
          <select value={slot} onChange={(e) => setSlot(e.target.value)}>
            <option value="">Select a slot</option>
            {SLOTS.map((s) => (
              <option key={s.key} value={s.key}>{s.label}</option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Glucose (mg/dl)</span>
          <input inputMode="numeric" value={value} onChange={(e) => setValue(e.target.value)} placeholder="e.g. 110" />
        </label>
      </div>
      {message && <p className="error" role="alert">{message}</p>}
      <div className="actions">
        <button className="btn primary" disabled={busy}>{editing ? 'Save changes' : 'Add reading'}</button>
        {editing && <button type="button" className="btn" onClick={onCancel}>Cancel</button>}
      </div>
    </form>
  );
}
