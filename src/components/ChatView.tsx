import { Fragment, useEffect, useLayoutEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { formatPhone } from '../lib/phone';
import { dayKey, formatDayLabel, formatTime } from '../lib/time';
import type { Chat, Message } from '../state/chats';
import { Avatar } from './Avatar';
import { AlertIcon, BackIcon, ChatBubbleIcon, CheckIcon, ClockIcon, DoubleCheckIcon, SendIcon } from './icons';
import { chatTitle } from './Sidebar';

const MAX_LENGTH = 4000;

function StatusMark({ message }: { message: Message }) {
  switch (message.status) {
    case 'sending':
      return <ClockIcon className="bubble__status" aria-label="Отправляется" />;
    case 'sent':
      return <CheckIcon className="bubble__status" aria-label="Отправлено" />;
    case 'delivered':
      return <DoubleCheckIcon className="bubble__status" aria-label="Доставлено" />;
    case 'read':
      return <DoubleCheckIcon className="bubble__status bubble__status--read" aria-label="Прочитано" />;
    default:
      return null;
  }
}

interface ChatViewProps {
  chat: Chat;
  onSend: (text: string) => void;
  onRetry: (message: Message) => void;
  onBack: () => void;
}

export function ChatView({ chat, onSend, onRetry, onBack }: ChatViewProps) {
  const [draft, setDraft] = useState('');
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const title = chatTitle(chat);

  // Новый чат — чистый черновик и фокус на поле ввода.
  useEffect(() => {
    setDraft('');
    inputRef.current?.focus();
  }, [chat.id]);

  // Прокрутка к последнему сообщению.
  useLayoutEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [chat.id, chat.messages.length]);

  // Автовысота поля ввода.
  useLayoutEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [draft]);

  function submit() {
    const text = draft.trim();
    if (!text) return;
    onSend(text);
    setDraft('');
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    submit();
  }

  function handleKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      submit();
    }
  }

  return (
    <section className="chat" aria-label={`Чат с ${title}`}>
      <header className="chat__header">
        <button type="button" className="icon-btn chat__back" aria-label="Назад к списку" onClick={onBack}>
          <BackIcon />
        </button>
        <Avatar seed={chat.id} title={title} size={40} />
        <div className="chat__meta">
          <h2 className="chat__title">{title}</h2>
          <p className="chat__subtitle">{chat.title && chat.phone ? formatPhone(chat.phone) : 'Чат'}</p>
        </div>
      </header>

      <div className="chat__messages" ref={listRef}>
        {chat.messages.length === 0 && (
          <div className="chat__empty">
            <ChatBubbleIcon />
            <p>Напишите первое сообщение — ответ появится здесь автоматически.</p>
          </div>
        )}

        {chat.messages.map((m, i) => {
          const prev = chat.messages[i - 1];
          const newDay = !prev || dayKey(prev.timestamp) !== dayKey(m.timestamp);
          return (
            <Fragment key={m.id}>
              {newDay && <div className="day-sep"><span>{formatDayLabel(m.timestamp)}</span></div>}
              <div className={`bubble bubble--${m.direction}${m.status === 'failed' ? ' bubble--failed' : ''}`}>
                <p className="bubble__text">{m.text}</p>
                <span className="bubble__meta">
                  {formatTime(m.timestamp)}
                  {m.direction === 'out' && <StatusMark message={m} />}
                </span>
                {m.status === 'failed' && (
                  <button type="button" className="bubble__retry" onClick={() => onRetry(m)}>
                    <AlertIcon /> {m.error ?? 'Не отправлено'} · Повторить
                  </button>
                )}
              </div>
            </Fragment>
          );
        })}
      </div>

      <form className="composer" onSubmit={handleSubmit}>
        <textarea
          ref={inputRef}
          className="composer__input"
          rows={1}
          maxLength={MAX_LENGTH}
          placeholder="Сообщение"
          aria-label="Текст сообщения"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={handleKeyDown}
        />
        <button type="submit" className="composer__send" aria-label="Отправить" disabled={!draft.trim()}>
          <SendIcon />
        </button>
      </form>
    </section>
  );
}

export function EmptyChat() {
  return (
    <section className="chat chat--placeholder">
      <div className="chat__empty">
        <ChatBubbleIcon />
        <p>Выберите чат или создайте новый по номеру телефона</p>
      </div>
    </section>
  );
}
