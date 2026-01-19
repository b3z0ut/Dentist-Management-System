import { useState } from 'react';
import { api, setAuth } from '../api';

export default function Login({ onLoggedIn }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function submit(e) {
    e.preventDefault();
    setError('');

    if (!username.trim() || !password) {
      setError('Enter username and password');
      return;
    }

    setLoading(true);
    try {
      const res = await api.login({ username: username.trim(), password });
      setAuth(res.token, res.account);
      onLoggedIn?.(res.account);
    } catch (err) {
      setError(err.message || 'Login failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="page">
      <div className="authCard">
        <div className="authTitle">Sign in</div>
        <div className="sub">Use your admin or doctor account</div>

        <form className="authForm" onSubmit={submit}>
          <label>
            Username
            <input value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" />
          </label>
          <label>
            Password
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
            />
          </label>

          <div className="row">
            <button type="submit" disabled={loading}>
              {loading ? 'Signing in...' : 'Sign in'}
            </button>
          </div>

          {error ? <div className="error">{error}</div> : null}

          <div className="hint">
            First run: call <span className="mono">POST /api/init</span> (or hit the Init button if available) to seed the default admin.
          </div>
        </form>
      </div>
    </div>
  );
}
