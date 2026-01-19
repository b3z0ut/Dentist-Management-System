import { useEffect, useMemo, useState } from 'react';
import { api } from '../api';

const empty = {
  firstName: '',
  lastName: '',
  phone: '',
  email: '',
  dateOfBirth: '',
  notes: '',
  primaryDoctorId: '',
};

export default function Patients() {
  const [items, setItems] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(empty);

  const isEditing = useMemo(() => editingId !== null, [editingId]);

  async function refresh() {
    setLoading(true);
    setError('');
    try {
      const [patients, docs] = await Promise.all([api.listPatients(), api.listDoctors()]);
      setItems(patients);
      setDoctors(docs);
    } catch (e) {
      setError(e.message || 'Failed to load patients');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    refresh();
  }, []);

  function startEdit(p) {
    setEditingId(p.id);
    setForm({
      firstName: p.firstName || '',
      lastName: p.lastName || '',
      phone: p.phone || '',
      email: p.email || '',
      dateOfBirth: p.dateOfBirth || '',
      notes: p.notes || '',
      primaryDoctorId: p.primaryDoctorId ? String(p.primaryDoctorId) : '',
    });
  }

  function resetForm() {
    setEditingId(null);
    setForm(empty);
  }

  async function submit(e) {
    e.preventDefault();
    setError('');
    try {
      if (!form.firstName.trim() || !form.lastName.trim()) {
        setError('First name and last name are required');
        return;
      }

      const payload = {
        firstName: form.firstName,
        lastName: form.lastName,
        phone: form.phone,
        email: form.email,
        dateOfBirth: form.dateOfBirth,
        notes: form.notes,
        primaryDoctorId: form.primaryDoctorId ? Number(form.primaryDoctorId) : null,
      };

      if (isEditing) {
        await api.updatePatient(editingId, payload);
      } else {
        await api.createPatient(payload);
      }
      resetForm();
      await refresh();
    } catch (err) {
      setError(err.message || 'Save failed');
    }
  }

  async function onDelete(id) {
    setError('');
    try {
      await api.deletePatient(id);
      if (editingId === id) resetForm();
      await refresh();
    } catch (err) {
      setError(err.message || 'Delete failed');
    }
  }

  return (
    <div className="page">
      <h2>Patients</h2>

      <form className="panel" onSubmit={submit}>
        <div className="panelTitle">{isEditing ? 'Edit patient' : 'Add patient'}</div>

        <div className="grid">
          <label>
            First name
            <input value={form.firstName} onChange={(e) => setForm((f) => ({ ...f, firstName: e.target.value }))} />
          </label>
          <label>
            Last name
            <input value={form.lastName} onChange={(e) => setForm((f) => ({ ...f, lastName: e.target.value }))} />
          </label>
          <label>
            Phone
            <input value={form.phone} onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))} />
          </label>
          <label>
            Email
            <input value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} />
          </label>
          <label>
            Date of birth (YYYY-MM-DD)
            <input value={form.dateOfBirth} onChange={(e) => setForm((f) => ({ ...f, dateOfBirth: e.target.value }))} />
          </label>
          <label>
            Notes
            <input value={form.notes} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))} />
          </label>

          <label>
            Primary doctor
            <select
              value={form.primaryDoctorId}
              onChange={(e) => setForm((f) => ({ ...f, primaryDoctorId: e.target.value }))}
            >
              <option value="">Unassigned</option>
              {doctors.map((d) => (
                <option key={d.id} value={String(d.id)}>
                  {d.firstName} {d.lastName} (#{d.id})
                </option>
              ))}
            </select>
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
        <div className="panelTitle">All patients</div>
        {loading ? <div>Loading...</div> : null}

        <table>
          <thead>
            <tr>
              <th>ID</th>
              <th>Name</th>
              <th>Doctor</th>
              <th>Phone</th>
              <th>Email</th>
              <th>DOB</th>
              <th className="actions">Actions</th>
            </tr>
          </thead>
          <tbody>
            {items.map((p) => (
              <tr key={p.id}>
                <td>{p.id}</td>
                <td>{p.firstName} {p.lastName}</td>
                <td>{p.primaryDoctor ? `${p.primaryDoctor.firstName} ${p.primaryDoctor.lastName}` : '-'}</td>
                <td>{p.phone || '-'}</td>
                <td>{p.email || '-'}</td>
                <td>{p.dateOfBirth || '-'}</td>
                <td className="actions">
                  <button type="button" onClick={() => startEdit(p)} className="secondary">Edit</button>
                  <button type="button" onClick={() => onDelete(p.id)} className="danger">Delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
