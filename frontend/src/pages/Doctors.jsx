import { useEffect, useMemo, useState } from 'react';
import { api } from '../api';

const empty = {
  firstName: '',
  lastName: '',
  specialty: '',
  phone: '',
  email: '',
  loginUsername: '',
  loginPassword: '',
};

export default function Doctors() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(empty);

  const isEditing = useMemo(() => editingId !== null, [editingId]);

  async function refresh() {
    setLoading(true);
    setError('');
    try {
      const data = await api.listDoctors();
      setItems(data);
    } catch (e) {
      setError(e.message || 'Failed to load doctors');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    refresh();
  }, []);

  function startEdit(d) {
    setEditingId(d.id);
    setForm({
      firstName: d.firstName || '',
      lastName: d.lastName || '',
      specialty: d.specialty || '',
      phone: d.phone || '',
      email: d.email || '',
      loginUsername: '',
      loginPassword: '',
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

      const doctorPayload = {
        firstName: form.firstName,
        lastName: form.lastName,
        specialty: form.specialty,
        phone: form.phone,
        email: form.email,
      };

      let doctorId = editingId;
      if (isEditing) {
        await api.updateDoctor(editingId, doctorPayload);
      } else {
        const created = await api.createDoctor(doctorPayload);
        doctorId = created?.id;
      }

      if (doctorId && form.loginUsername.trim() && form.loginPassword) {
        await api.upsertDoctorAccount(doctorId, {
          username: form.loginUsername.trim(),
          password: form.loginPassword,
        });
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
      await api.deleteDoctor(id);
      if (editingId === id) resetForm();
      await refresh();
    } catch (err) {
      setError(err.message || 'Delete failed');
    }
  }

  return (
    <div className="page">
      <h2>Doctors</h2>

      <form className="panel" onSubmit={submit}>
        <div className="panelTitle">{isEditing ? 'Edit doctor' : 'Add doctor'}</div>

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
            Specialty
            <input value={form.specialty} onChange={(e) => setForm((f) => ({ ...f, specialty: e.target.value }))} />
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
            Login username (optional)
            <input
              value={form.loginUsername}
              onChange={(e) => setForm((f) => ({ ...f, loginUsername: e.target.value }))}
              autoComplete="off"
            />
          </label>
          <label>
            Login password (optional)
            <input
              type="password"
              value={form.loginPassword}
              onChange={(e) => setForm((f) => ({ ...f, loginPassword: e.target.value }))}
              autoComplete="new-password"
            />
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
        <div className="panelTitle">All doctors</div>
        {loading ? <div>Loading...</div> : null}

        <table>
          <thead>
            <tr>
              <th>ID</th>
              <th>Name</th>
              <th>Specialty</th>
              <th>Phone</th>
              <th>Email</th>
              <th className="actions">Actions</th>
            </tr>
          </thead>
          <tbody>
            {items.map((d) => (
              <tr key={d.id}>
                <td>{d.id}</td>
                <td>{d.firstName} {d.lastName}</td>
                <td>{d.specialty || '-'}</td>
                <td>{d.phone || '-'}</td>
                <td>{d.email || '-'}</td>
                <td className="actions">
                  <button type="button" onClick={() => startEdit(d)} className="secondary">Edit</button>
                  <button type="button" onClick={() => onDelete(d.id)} className="danger">Delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
