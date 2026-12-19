import { useEffect, useMemo, useState } from 'react';
import api from '../api/client';
import { AuthContext } from './authContext';
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('taskflow_token');
    if (!token) { setLoading(false); return; }
    api.get('/auth/me').then(({ data }) => setUser(data.user)).catch(() => localStorage.removeItem('taskflow_token')).finally(() => setLoading(false));
  }, []);

  const value = useMemo(() => ({
    user, loading,
    async login(credentials) {
      const { data } = await api.post('/auth/login', credentials);
      localStorage.setItem('taskflow_token', data.token); setUser(data.user);
    },
    async register(details) {
      const { data } = await api.post('/auth/register', details);
      localStorage.setItem('taskflow_token', data.token); setUser(data.user);
    },
    logout() { localStorage.removeItem('taskflow_token'); setUser(null); }
  }), [user, loading]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
