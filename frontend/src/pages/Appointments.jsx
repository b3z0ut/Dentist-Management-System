import { useEffect, useMemo, useState } from 'react';
import { api, toDatetimeLocalFromIso, toIsoFromDatetimeLocal } from '../api';

const empty = {
  patientId: '',
  doctorId: '',
  startTime: '',
  endTime: '',
  reason: '',
  status: 'scheduled',
  notes: '',
};

export default function Appointments() {
  const [items, setItems] = useState([]);
  const [patients, setPatients] = useState([]);
  const [doctors, setDoctors] = useState([]);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(empty);

  const isEditing = useMemo(() => editingId !== null, [editingId]);

  async function refreshAll() {
    setLoading(true);
    setError('');
    try {
      const [a, p, d] = await Promise.all([
        api.listAppointments(true),
        api.listPatients(),
        api.listDoctors(),
      ]);
      setItems(a);
      setPatients(p);
      setDoctors(d);
    } catch (e) {
      setError(e.message || 'Failed to load data');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    refreshAll();
  }, []);

  function startEdit(a) {
    setEditingId(a.id);
    setForm({
      patientId: String(a.patientId ?? ''),
      doctorId: String(a.doctorId ?? ''),
      startTime: toDatetimeLocalFromIso(a.startTime),
      endTime: toDatetimeLocalFromIso(a.endTime),
      reason: a.reason || '',
      status: a.status || 'scheduled',
      notes: a.notes || '',
    });
  }

  function resetForm() {
    setEditingId(null);
    setForm(empty);
  }

  async function submit(e) {
    e.preventDefault();
    setError('');

    const patientId = Number(form.patientId);
    const doctorId = Number(form.doctorId);
    if (!patientId || !doctorId) {
      setError('Select a patient and a doctor');
      return;
    }

    const startIso = toIsoFromDatetimeLocal(form.startTime);
    const endIso = toIsoFromDatetimeLocal(form.endTime);
    if (!startIso) {
      setError('Start time is required');
      return;
    }

    const payload = {
      patientId,
      doctorId,
      startTime: startIso,
      endTime: endIso,
      reason: form.reason,
      status: form.status,
      notes: form.notes,
    };

    try {
      if (isEditing) {
        await api.updateAppointment(editingId, payload);
      } else {
        await api.createAppointment(payload);
      }
      resetForm();
      await refreshAll();
    } catch (err) {
      setError(err.message || 'Save failed');
    }
  }

  async function onDelete(id) {
    setError('');
    try {
      await api.deleteAppointment(id);
      if (editingId === id) resetForm();
      await refreshAll();
    } catch (err) {
      setError(err.message || 'Delete failed');
    }
  }

  return (
    <div className="page">
      <h2>Appointments</h2>

      <form className="panel" onSubmit={submit}>
        <div className="panelTitle">{isEditing ? 'Edit appointment' : 'Add appointment'}</div>

        <div className="grid">
          <label>
            Patient
            <select value={form.patientId} onChange={(e) => setForm((f) => ({ ...f, patientId: e.target.value }))}>
              <option value="">Select...</option>
              {patients.map((p) => (
                <option key={p.id} value={String(p.id)}>
                  {p.firstName} {p.lastName} (#{p.id})
                </option>
              ))}
            </select>
          </label>

          <label>
            Doctor
            <select value={form.doctorId} onChange={(e) => setForm((f) => ({ ...f, doctorId: e.target.value }))}>
              <option value="">Select...</option>
              {doctors.map((d) => (
                <option key={d.id} value={String(d.id)}>
                  {d.firstName} {d.lastName} (#{d.id})
                </option>
              ))}
            </select>
          </label>

          <label>
            Start time
            <input type="datetime-local" value={form.startTime} onChange={(e) => setForm((f) => ({ ...f, startTime: e.target.value }))} />
          </label>

          <label>
            End time
            <input type="datetime-local" value={form.endTime} onChange={(e) => setForm((f) => ({ ...f, endTime: e.target.value }))} />
          </label>

          <label>
            Status
            <select value={form.status} onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))}>
              <option value="scheduled">scheduled</option>
              <option value="completed">completed</option>
              <option value="cancelled">cancelled</option>
            </select>
          </label>

          <label>
            Reason
            <input value={form.reason} onChange={(e) => setForm((f) => ({ ...f, reason: e.target.value }))} />
          </label>

          <label>
            Notes
            <input value={form.notes} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))} />
          </label>
        </div>

        <div className="row">
          <button type="submit">{isEditing ? 'Save' : 'Create'}</button>
          {isEditing && (
            <button type="button" onClick={resetForm} className="secondary">
              Cancel
            </button>
          )}
        </div>

        {error ? <div className="error">{error}</div> : null}
      </form>

      <div className="panel">
        <div className="panelTitle">All appointments</div>
        {loading ? <div>Loading...</div> : null}

        <table>
          <thead>
            <tr>
              <th>ID</th>
              <th>Patient</th>
              <th>Doctor</th>
              <th>Start</th>
              <th>Status</th>
              <th className="actions">Actions</th>
            </tr>
          </thead>
          <tbody>
            {items.map((a) => (
              <tr key={a.id}>
                <td>{a.id}</td>
                <td>{a.patient ? `${a.patient.firstName} ${a.patient.lastName}` : `#${a.patientId}`}</td>
                <td>{a.doctor ? `${a.doctor.firstName} ${a.doctor.lastName}` : `#${a.doctorId}`}</td>
                <td>{a.startTime ? new Date(a.startTime).toLocaleString() : '-'}</td>
                <td>{a.status}</td>
                <td className="actions">
                  <button type="button" onClick={() => startEdit(a)} className="secondary">Edit</button>
                  <button type="button" onClick={() => onDelete(a.id)} className="danger">Delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {!patients.length || !doctors.length ? (
          <div className="hint">Tip: Create at least 1 patient and 1 doctor first.</div>
        ) : null}
      </div>
    </div>
  );
}
