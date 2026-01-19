import { useEffect, useState } from 'react';
import './App.css';
import Patients from './pages/Patients';
import Doctors from './pages/Doctors';
import Appointments from './pages/Appointments';
import Login from './pages/Login';
import DoctorPatients from './pages/DoctorPatients';
import DoctorAppointments from './pages/DoctorAppointments';
import { api, clearAuth, getStoredAccount } from './api';

function getTabsForRole(role) {
  if (role === 'doctor') {
    return [
      { key: 'doctorPatients', label: 'My Patients' },
      { key: 'doctorAppointments', label: 'My Appointments' },
    ];
  }
  return [
    { key: 'patients', label: 'Patients' },
    { key: 'doctors', label: 'Doctors' },
    { key: 'appointments', label: 'Appointments' },
  ];
}

function App() {
  const [account, setAccount] = useState(() => getStoredAccount());
  const [tab, setTab] = useState(() => {
    const role = getStoredAccount()?.role;
    return role === 'doctor' ? 'doctorPatients' : 'patients';
  });
  const [apiStatus, setApiStatus] = useState('');
  const [authChecked, setAuthChecked] = useState(false);

  useEffect(() => {
    let cancelled = false;
    api.health()
      .then(() => {
        if (!cancelled) setApiStatus('Connected');
      })
      .catch(() => {
        if (!cancelled) setApiStatus('Backend not reachable');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    // If we have a stored account/token, validate it.
    api.me()
      .then((res) => {
        if (cancelled) return;
        setAccount(res.account);
      })
      .catch(() => {
        if (cancelled) return;
        clearAuth();
        setAccount(null);
      })
      .finally(() => {
        if (!cancelled) setAuthChecked(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  function onLogout() {
    clearAuth();
    setAccount(null);
    setTab('patients');
  }

  const role = account?.role;
  const tabs = role ? getTabsForRole(role) : [];

  useEffect(() => {
    if (!role) return;
    const defaultTab = role === 'doctor' ? 'doctorPatients' : 'patients';
    if (!tabs.some((t) => t.key === tab)) setTab(defaultTab);
  }, [role]);

  if (!authChecked) {
    return (
      <div className="app">
        <header className="header">
          <div>
            <h1>Dentist Clinic</h1>
            <div className="sub">API: {apiStatus || 'Checking...'}</div>
          </div>
        </header>
        <main>
          <div className="panel">Checking session…</div>
        </main>
      </div>
    );
  }

  if (!account) {
    return (
      <div className="app">
        <header className="header">
          <div>
            <h1>Dentist Clinic</h1>
            <div className="sub">API: {apiStatus || 'Checking...'}</div>
          </div>
        </header>
        <main>
          <Login
            onLoggedIn={(acct) => {
              setAccount(acct);
              setTab(acct?.role === 'doctor' ? 'doctorPatients' : 'patients');
            }}
          />
        </main>
      </div>
    );
  }

  return (
    <div className="app">
      <header className="header">
        <div>
          <h1>Dentist Clinic</h1>
          <div className="sub">API: {apiStatus || 'Checking...'}</div>
          <div className="sub">
            Signed in as <span className="mono">{account.username}</span> ({account.role})
          </div>
        </div>

        <nav className="tabs">
          {tabs.map((t) => (
            <button
              key={t.key}
              type="button"
              className={tab === t.key ? 'tab active' : 'tab'}
              onClick={() => setTab(t.key)}
            >
              {t.label}
            </button>
          ))}

          <button type="button" className="tab secondary" onClick={onLogout}>
            Logout
          </button>
        </nav>
      </header>

      <main>
        {tab === 'patients' ? <Patients /> : null}
        {tab === 'doctors' ? <Doctors /> : null}
        {tab === 'appointments' ? <Appointments /> : null}
        {tab === 'doctorPatients' ? <DoctorPatients /> : null}
        {tab === 'doctorAppointments' ? <DoctorAppointments /> : null}
      </main>
    </div>
  );
}

export default App;
