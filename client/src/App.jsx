import { useEffect, useState } from 'react';
import { api, clearToken, getToken } from './api.js';
import AuthForm from './AuthForm.jsx';
import ReadingsPage from './ReadingsPage.jsx';
import ReportsPage from './ReportsPage.jsx';

export default function App() {
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(Boolean(getToken()));
  const [view, setView] = useState('readings');

  useEffect(() => {
    if (!getToken()) return;
    api('/auth/me')
      .then((data) => setUser(data.user))
      .catch(() => clearToken())
      .finally(() => setChecking(false));
  }, []);

  function logout() {
    clearToken();
    setUser(null);
    setView('readings');
  }

  if (checking) return <p className="muted center">Loading...</p>;
  if (!user) return <AuthForm onAuthed={setUser} />;

  return (
    <div className="shell">
      <header className="topbar">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true" />
          <h1>Sweety</h1>
        </div>
        <nav className="tabs">
          <button className={view === 'readings' ? 'tab active' : 'tab'} onClick={() => setView('readings')}>Readings</button>
          <button className={view === 'reports' ? 'tab active' : 'tab'} onClick={() => setView('reports')}>Reports</button>
        </nav>
        <div className="user">
          <span className="muted small">{user.name}</span>
          <button className="btn small" onClick={logout}>Log out</button>
        </div>
      </header>
      <main>{view === 'readings' ? <ReadingsPage /> : <ReportsPage />}</main>
    </div>
  );
}
