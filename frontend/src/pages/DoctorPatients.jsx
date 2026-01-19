import { useEffect, useState } from 'react';
import { api } from '../api';

export default function DoctorPatients() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function refresh() {
    setLoading(true);
    setError('');
    try {
      const data = await api.doctorPatients();
      setItems(data);
    } catch (e) {
      setError(e.message || 'Failed to load patients');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    refresh();
  }, []);

  return (
    <div className="page">
      <h2>My Patients</h2>

      <div className="panel">
        <div className="panelTitle">Assigned to you</div>
        {loading ? <div>Loading...</div> : null}
        {error ? <div className="error">{error}</div> : null}

        <table>
          <thead>
            <tr>
              <th>ID</th>
              <th>Name</th>
              <th>Phone</th>
              <th>Email</th>
              <th>DOB</th>
            </tr>
          </thead>
          <tbody>
            {items.map((p) => (
              <tr key={p.id}>
                <td>{p.id}</td>
                <td>
                  {p.firstName} {p.lastName}
                </td>
                <td>{p.phone || '-'}</td>
                <td>{p.email || '-'}</td>
                <td>{p.dateOfBirth || '-'}</td>
              </tr>
            ))}
          </tbody>
        </table>

        {!loading && !items.length ? <div className="hint">No patients assigned yet.</div> : null}
      </div>
    </div>
  );
}
