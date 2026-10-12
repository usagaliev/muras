import { useState, type FormEvent } from 'react';
import { DEFAULT_API_URL, GreenApiError, getStateInstance, type Credentials } from '../api/greenApi';

const STATE_HINTS: Record<string, string> = {
  notAuthorized: 'Инстанс не авторизован. Отсканируйте QR-код в консоли GREEN-API в мессенджере на телефоне.',
  blocked: 'Аккаунт заблокирован.',
  starting: 'Инстанс запускается — попробуйте через минуту.',
  sleepMode: 'Инстанс в спящем режиме. Откройте мессенджер на телефоне.',
};

interface LoginScreenProps {
  initial?: Partial<Credentials>;
  onLogin: (credentials: Credentials) => void;
}

export function LoginScreen({ initial, onLogin }: LoginScreenProps) {
  const [idInstance, setIdInstance] = useState(initial?.idInstance ?? '');
  const [apiTokenInstance, setApiToken] = useState(initial?.apiTokenInstance ?? '');
  const [apiUrl, setApiUrl] = useState(initial?.apiUrl ?? DEFAULT_API_URL);
  const [showToken, setShowToken] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const credentials = {
      idInstance: idInstance.trim(),
      apiTokenInstance: apiTokenInstance.trim(),
      apiUrl: apiUrl.trim() || DEFAULT_API_URL,
    };
    if (!credentials.idInstance || !credentials.apiTokenInstance) {
      setError('Заполните idInstance и apiTokenInstance');
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const { stateInstance } = await getStateInstance(credentials);
      if (stateInstance !== 'authorized') {
        setError(STATE_HINTS[stateInstance] ?? `Состояние инстанса: ${stateInstance}`);
        return;
      }
      onLogin(credentials);
    } catch (err) {
      setError(err instanceof GreenApiError ? err.message : 'Не удалось подключиться');
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="login">
      <form className="login__card" onSubmit={handleSubmit} noValidate>
        <div className="login__logo" aria-hidden="true">
          <svg width="28" height="28" viewBox="0 0 32 32">
            <path d="M8 23V9l8 8 8-8v14" stroke="white" strokeWidth="3.2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>
        <h1 className="login__title">Вход в чат</h1>
        <p className="login__subtitle">
          Введите данные инстанса из{' '}
          <a href="https://console.green-api.com" target="_blank" rel="noreferrer">консоли GREEN-API</a>
        </p>

        <label className="field">
          <span className="field__label">idInstance</span>
          <input
            className="field__input"
            inputMode="numeric"
            autoComplete="username"
            placeholder="3100000000"
            value={idInstance}
            onChange={(e) => setIdInstance(e.target.value)}
            autoFocus
          />
        </label>

        <label className="field">
          <span className="field__label">apiTokenInstance</span>
          <span className="field__row">
            <input
              className="field__input"
              type={showToken ? 'text' : 'password'}
              autoComplete="current-password"
              placeholder="d75b3a66374942c5b3c019c698abc2067e151558acbd412f"
              value={apiTokenInstance}
              onChange={(e) => setApiToken(e.target.value)}
            />
            <button type="button" className="field__toggle" onClick={() => setShowToken((v) => !v)}>
              {showToken ? 'Скрыть' : 'Показать'}
            </button>
          </span>
        </label>

        <details className="login__advanced">
          <summary>Дополнительно</summary>
          <label className="field">
            <span className="field__label">apiUrl</span>
            <input
              className="field__input"
              placeholder={DEFAULT_API_URL}
              value={apiUrl}
              onChange={(e) => setApiUrl(e.target.value)}
            />
            <span className="field__hint">Указан в консоли рядом с idInstance</span>
          </label>
        </details>

        {error && <p className="login__error" role="alert">{error}</p>}

        <button className="btn btn--primary btn--block" type="submit" disabled={loading}>
          {loading ? 'Проверяем…' : 'Войти'}
        </button>
      </form>
    </main>
  );
}
