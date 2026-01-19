const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000';

const TOKEN_KEY = 'authToken';
const ACCOUNT_KEY = 'authAccount';

export function getAuthToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function getStoredAccount() {
  const raw = localStorage.getItem(ACCOUNT_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function setAuth(token, account) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  if (account) localStorage.setItem(ACCOUNT_KEY, JSON.stringify(account));
}

export function clearAuth() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(ACCOUNT_KEY);
}

async function request(path, options = {}) {
  const token = getAuthToken();
  const res = await fetch(`${API_BASE_URL}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
    ...options,
  });

  if (res.status === 204) return null;

  const data = await res.json().catch(() => null);
  if (!res.ok) {
    if (res.status === 401) {
      // Token invalid/expired; drop it so UI can re-login.
      clearAuth();
    }
    const message = data?.error || `Request failed: ${res.status}`;
    throw new Error(message);
  }
  return data;
}

export const api = {
  health: () => request('/api/health'),

  init: () => request('/api/init', { method: 'POST' }),

  login: (payload) => request('/api/auth/login', { method: 'POST', body: JSON.stringify(payload) }),
  me: () => request('/api/auth/me'),

  listPatients: () => request('/api/patients'),
  createPatient: (payload) => request('/api/patients', { method: 'POST', body: JSON.stringify(payload) }),
  updatePatient: (id, payload) => request(`/api/patients/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deletePatient: (id) => request(`/api/patients/${id}`, { method: 'DELETE' }),

  doctorPatients: () => request('/api/doctor/patients'),

  listDoctors: () => request('/api/doctors'),
  createDoctor: (payload) => request('/api/doctors', { method: 'POST', body: JSON.stringify(payload) }),
  updateDoctor: (id, payload) => request(`/api/doctors/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteDoctor: (id) => request(`/api/doctors/${id}`, { method: 'DELETE' }),

  upsertDoctorAccount: (doctorId, payload) =>
    request(`/api/admin/doctors/${doctorId}/account`, { method: 'POST', body: JSON.stringify(payload) }),

  listAppointments: (includeDetails = true) =>
    request(`/api/appointments${includeDetails ? '?include=patient,doctor' : ''}`),
  createAppointment: (payload) => request('/api/appointments', { method: 'POST', body: JSON.stringify(payload) }),
  updateAppointment: (id, payload) => request(`/api/appointments/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteAppointment: (id) => request(`/api/appointments/${id}`, { method: 'DELETE' }),
};

export function toIsoFromDatetimeLocal(value) {
  if (!value) return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString();
}

export function toDatetimeLocalFromIso(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  const yyyy = d.getFullYear();
  const mm = pad(d.getMonth() + 1);
  const dd = pad(d.getDate());
  const hh = pad(d.getHours());
  const mi = pad(d.getMinutes());
  return `${yyyy}-${mm}-${dd}T${hh}:${mi}`;
}
