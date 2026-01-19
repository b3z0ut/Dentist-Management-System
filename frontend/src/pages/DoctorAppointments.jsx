import { useEffect, useState } from 'react';
import { api } from '../api';

export default function DoctorAppointments() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function refresh() {
    setLoading(true);
    setError('');
    try {
      const data = await api.listAppointments(true);
      setItems(data);
    } catch (e) {
      setError(e.message || 'Failed to load appointments');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    refresh();
  }, []);

  return (
    <div className="page">
      <h2>My Appointments</h2>

      <div className="panel">
        <div className="panelTitle">Upcoming / recent</div>
        {loading ? <div>Loading...</div> : null}
        {error ? <div className="error">{error}</div> : null}

        <table>
          <thead>
            <tr>
              <th>ID</th>
              <th>Patient</th>
              <th>Start</th>
              <th>Status</th>
              <th>Reason</th>
            </tr>
          </thead>
          <tbody>
            {items.map((a) => (
              <tr key={a.id}>
                <td>{a.id}</td>
                <td>{a.patient ? `${a.patient.firstName} ${a.patient.lastName}` : `#${a.patientId}`}</td>
                <td>{a.startTime ? new Date(a.startTime).toLocaleString() : '-'}</td>
                <td>{a.status}</td>
                <td>{a.reason || '-'}</td>
              </tr>
            ))}
          </tbody>
        </table>

        {!loading && !items.length ? <div className="hint">No appointments found.</div> : null}
      </div>
    </div>
  );
}
