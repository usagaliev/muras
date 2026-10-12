import { useState } from 'react';
import type { Credentials } from './api/greenApi';
import { ChatApp } from './components/ChatApp';
import { LoginScreen } from './components/LoginScreen';

const CREDENTIALS_KEY = 'muras:credentials';

function readCredentials(): Credentials | null {
  try {
    const raw = localStorage.getItem(CREDENTIALS_KEY);
    return raw ? (JSON.parse(raw) as Credentials) : null;
  } catch {
    return null;
  }
}

export function App() {
  const [credentials, setCredentials] = useState<Credentials | null>(readCredentials);

  function handleLogin(next: Credentials) {
    try {
      localStorage.setItem(CREDENTIALS_KEY, JSON.stringify(next));
    } catch {
      /* без сохранения — сессия до перезагрузки */
    }
    setCredentials(next);
  }

  function handleLogout() {
    try {
      localStorage.removeItem(CREDENTIALS_KEY);
    } catch {
      /* ignore */
    }
    setCredentials(null);
  }

  if (!credentials) return <LoginScreen onLogin={handleLogin} />;
  return <ChatApp key={credentials.idInstance} credentials={credentials} onLogout={handleLogout} />;
}
