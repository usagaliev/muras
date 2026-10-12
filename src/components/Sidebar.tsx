import { useState, type FormEvent } from 'react';
import type { ConnectionStatus } from '../hooks/useNotificationPolling';
import { formatPhone, isValidPhone, normalizePhone } from '../lib/phone';
import { formatListTime } from '../lib/time';
import type { Chat } from '../state/chats';
import { Avatar } from './Avatar';
import { CloseIcon, LogoutIcon, PlusIcon } from './icons';

export function chatTitle(chat: Chat): string {
  return chat.title || (chat.phone ? formatPhone(chat.phone) : `Чат ${chat.numericChatId ?? ''}`);
}

const STATUS_LABEL: Record<ConnectionStatus, string> = {
  connecting: 'Подключение…',
  online: 'В сети',
  error: 'Нет связи, переподключаемся',
};

interface SidebarProps {
  chats: Chat[];
  activeId: string | null;
  idInstance: string;
  status: ConnectionStatus;
  onSelect: (id: string) => void;
  onCreate: (phone: string) => void;
  onLogout: () => void;
}

export function Sidebar({ chats, activeId, idInstance, status, onSelect, onCreate, onLogout }: SidebarProps) {
  const [creating, setCreating] = useState(chats.length === 0);
  const [phone, setPhone] = useState('');
  const [error, setError] = useState<string | null>(null);

  const sorted = [...chats].sort((a, b) => b.updatedAt - a.updatedAt);

  function handleCreate(e: FormEvent) {
    e.preventDefault();
    const digits = normalizePhone(phone);
    if (!isValidPhone(digits)) {
      setError('Введите номер в международном формате, например 79991234567');
      return;
    }
    onCreate(digits);
    setPhone('');
    setError(null);
    setCreating(false);
  }

  return (
    <aside className="sidebar">
      <header className="sidebar__header">
        <div>
          <h1 className="sidebar__title">Чаты</h1>
          <p className={`conn conn--${status}`}>
            <span className="conn__dot" aria-hidden="true" />
            {STATUS_LABEL[status]} · {idInstance}
          </p>
        </div>
        <div className="sidebar__actions">
          <button
            type="button"
            className="icon-btn icon-btn--accent"
            aria-label={creating ? 'Закрыть' : 'Новый чат'}
            onClick={() => {
              setCreating((v) => !v);
              setError(null);
            }}
          >
            {creating ? <CloseIcon /> : <PlusIcon />}
          </button>
          <button type="button" className="icon-btn" aria-label="Выйти" onClick={onLogout}>
            <LogoutIcon />
          </button>
        </div>
      </header>

      {creating && (
        <form className="new-chat" onSubmit={handleCreate}>
          <label className="field">
            <span className="field__label">Номер телефона получателя</span>
            <span className="field__row">
              <input
                className="field__input"
                type="tel"
                inputMode="tel"
                placeholder="+7 999 123-45-67"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                autoFocus
              />
              <button className="btn btn--primary" type="submit">Создать</button>
            </span>
          </label>
          {error && <p className="new-chat__error" role="alert">{error}</p>}
        </form>
      )}

      <nav className="chat-list" aria-label="Список чатов">
        {sorted.length === 0 && !creating && (
          <p className="chat-list__empty">Пока нет чатов. Нажмите «+», чтобы написать по номеру телефона.</p>
        )}
        {sorted.map((chat) => {
          const last = chat.messages[chat.messages.length - 1];
          const title = chatTitle(chat);
          return (
            <button
              key={chat.id}
              type="button"
              className={`chat-item${chat.id === activeId ? ' chat-item--active' : ''}`}
              onClick={() => onSelect(chat.id)}
            >
              <Avatar seed={chat.id} title={title} />
              <span className="chat-item__body">
                <span className="chat-item__top">
                  <span className="chat-item__title">{title}</span>
                  <span className="chat-item__time">{formatListTime(last?.timestamp ?? chat.updatedAt)}</span>
                </span>
                <span className="chat-item__bottom">
                  <span className="chat-item__preview">
                    {last ? `${last.direction === 'out' ? 'Вы: ' : ''}${last.text}` : 'Нет сообщений'}
                  </span>
                  {chat.unread > 0 && <span className="badge">{chat.unread}</span>}
                </span>
              </span>
            </button>
          );
        })}
      </nav>
    </aside>
  );
}
