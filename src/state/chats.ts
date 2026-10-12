import type { NotificationBody } from '../api/greenApi';
import { normalizePhone } from '../lib/phone';

export type MessageStatus = 'sending' | 'sent' | 'delivered' | 'read' | 'failed';

export interface Message {
  /** Локальный id до ответа API, затем idMessage из GREEN-API. */
  id: string;
  direction: 'in' | 'out';
  text: string;
  timestamp: number;
  status?: MessageStatus;
  error?: string;
}

export interface Chat {
  /** Ключ чата: номер телефона (цифры) или `id:<chatId>`, если номер неизвестен. */
  id: string;
  phone?: string;
  /** Числовой chatId — приходит в уведомлениях, используется для сопоставления. */
  numericChatId?: string;
  title?: string;
  messages: Message[];
  unread: number;
  updatedAt: number;
}

export interface ChatsState {
  chats: Chat[];
  activeId: string | null;
}

export type ChatsAction =
  | { type: 'chatOpened'; phone: string }
  | { type: 'chatSelected'; id: string | null }
  | { type: 'messageQueued'; chatId: string; localId: string; text: string; timestamp: number }
  | { type: 'messageAccepted'; chatId: string; localId: string; idMessage: string }
  | { type: 'messageFailed'; chatId: string; localId: string; error: string }
  | { type: 'messageRetried'; chatId: string; localId: string }
  | { type: 'notificationReceived'; body: NotificationBody };

export const initialChatsState: ChatsState = { chats: [], activeId: null };

const STATUS_RANK: Record<MessageStatus, number> = {
  failed: -1,
  sending: 0,
  sent: 1,
  delivered: 2,
  read: 3,
};

function updateChat(state: ChatsState, id: string, fn: (chat: Chat) => Chat): ChatsState {
  return { ...state, chats: state.chats.map((c) => (c.id === id ? fn(c) : c)) };
}

function updateMessage(chat: Chat, messageId: string, fn: (m: Message) => Message): Chat {
  return { ...chat, messages: chat.messages.map((m) => (m.id === messageId ? fn(m) : m)) };
}

function findChat(state: ChatsState, numericChatId?: string, phone?: string): Chat | undefined {
  return state.chats.find(
    (c) => (numericChatId && c.numericChatId === numericChatId) || (phone && c.phone === phone),
  );
}

function findByMessageId(state: ChatsState, idMessage: string): Chat | undefined {
  return state.chats.find((c) => c.messages.some((m) => m.id === idMessage));
}

/** Текст из уведомления: обычное или расширенное текстовое сообщение. */
function extractText(body: NotificationBody): string | null {
  const data = body.messageData;
  if (!data) return null;
  if (data.typeMessage === 'textMessage') return data.textMessageData?.textMessage ?? null;
  if (data.typeMessage === 'extendedTextMessage') return data.extendedTextMessageData?.text ?? null;
  return null;
}

function applyIncoming(state: ChatsState, body: NotificationBody): ChatsState {
  const sender = body.senderData;
  const text = extractText(body);
  if (!sender || text === null || !body.idMessage) return state;
  // Пока поддерживаются только личные чаты.
  if (sender.chatType && sender.chatType !== 'user') return state;

  const phone = sender.senderPhoneNumber ? normalizePhone(String(sender.senderPhoneNumber)) : undefined;
  const timestamp = body.timestamp * 1000;
  const message: Message = { id: body.idMessage, direction: 'in', text, timestamp };
  const existing = findChat(state, sender.chatId, phone);

  if (!existing) {
    const chat: Chat = {
      id: phone || `id:${sender.chatId}`,
      phone,
      numericChatId: sender.chatId,
      title: sender.senderContactName || sender.senderName || sender.chatName,
      messages: [message],
      unread: 1,
      updatedAt: timestamp,
    };
    return { ...state, chats: [chat, ...state.chats] };
  }

  if (existing.messages.some((m) => m.id === message.id)) return state;

  return updateChat(state, existing.id, (c) => ({
    ...c,
    phone: c.phone ?? phone,
    numericChatId: c.numericChatId ?? sender.chatId,
    title: c.title ?? (sender.senderContactName || sender.senderName || sender.chatName),
    messages: [...c.messages, message],
    unread: state.activeId === c.id ? 0 : c.unread + 1,
    updatedAt: Math.max(c.updatedAt, timestamp),
  }));
}

function applyOutgoing(state: ChatsState, body: NotificationBody): ChatsState {
  const sender = body.senderData;
  if (!sender || !body.idMessage) return state;
  const idMessage = body.idMessage;

  // Сообщение, отправленное из этого интерфейса: запоминаем числовой chatId.
  const own = findByMessageId(state, idMessage);
  if (own) {
    return updateChat(state, own.id, (c) =>
      updateMessage({ ...c, numericChatId: c.numericChatId ?? sender.chatId }, idMessage, (m) =>
        m.status === 'sending' ? { ...m, status: 'sent' } : m,
      ),
    );
  }

  // Сообщение, отправленное с телефона в уже открытый чат.
  const text = extractText(body);
  const chat = findChat(state, sender.chatId);
  if (!chat || text === null) return state;
  const timestamp = body.timestamp * 1000;
  return updateChat(state, chat.id, (c) => ({
    ...c,
    messages: [...c.messages, { id: idMessage, direction: 'out', text, timestamp, status: 'sent' }],
    updatedAt: Math.max(c.updatedAt, timestamp),
  }));
}

function applyStatus(state: ChatsState, body: NotificationBody & { status?: string }): ChatsState {
  const idMessage = body.idMessage;
  const next = body.status as MessageStatus | undefined;
  if (!idMessage || !next || !(next in STATUS_RANK)) return state;
  const chat = findByMessageId(state, idMessage);
  if (!chat) return state;
  return updateChat(state, chat.id, (c) =>
    updateMessage(c, idMessage, (m) =>
      STATUS_RANK[next] > STATUS_RANK[m.status ?? 'sending'] ? { ...m, status: next } : m,
    ),
  );
}

export function chatsReducer(state: ChatsState, action: ChatsAction): ChatsState {
  switch (action.type) {
    case 'chatOpened': {
      const existing = state.chats.find((c) => c.phone === action.phone);
      if (existing) return updateChat({ ...state, activeId: existing.id }, existing.id, (c) => ({ ...c, unread: 0 }));
      const chat: Chat = { id: action.phone, phone: action.phone, messages: [], unread: 0, updatedAt: Date.now() };
      return { chats: [chat, ...state.chats], activeId: chat.id };
    }

    case 'chatSelected':
      if (action.id === null) return { ...state, activeId: null };
      return updateChat({ ...state, activeId: action.id }, action.id, (c) => ({ ...c, unread: 0 }));

    case 'messageQueued':
      return updateChat(state, action.chatId, (c) => ({
        ...c,
        messages: [
          ...c.messages,
          { id: action.localId, direction: 'out', text: action.text, timestamp: action.timestamp, status: 'sending' },
        ],
        updatedAt: action.timestamp,
      }));

    case 'messageAccepted':
      return updateChat(state, action.chatId, (c) =>
        updateMessage(c, action.localId, (m) => ({ ...m, id: action.idMessage, status: 'sent', error: undefined })),
      );

    case 'messageFailed':
      return updateChat(state, action.chatId, (c) =>
        updateMessage(c, action.localId, (m) => ({ ...m, status: 'failed', error: action.error })),
      );

    case 'messageRetried':
      return updateChat(state, action.chatId, (c) =>
        updateMessage(c, action.localId, (m) => ({ ...m, status: 'sending', error: undefined })),
      );

    case 'notificationReceived': {
      const { body } = action;
      switch (body.typeWebhook) {
        case 'incomingMessageReceived':
          return applyIncoming(state, body);
        case 'outgoingAPIMessageReceived':
        case 'outgoingMessageReceived':
          return applyOutgoing(state, body);
        case 'outgoingMessageStatus':
          return applyStatus(state, body);
        default:
          return state;
      }
    }
  }
}

/* ---------- Сохранение истории в localStorage (отдельно для каждого инстанса) ---------- */

const storageKey = (idInstance: string) => `muras:v1:${idInstance}`;

export function loadChats(idInstance: string): ChatsState {
  try {
    const raw = localStorage.getItem(storageKey(idInstance));
    if (!raw) return initialChatsState;
    const parsed = JSON.parse(raw) as ChatsState;
    // Незавершённые отправки после перезагрузки считаем неудачными — их можно повторить.
    const chats = parsed.chats.map((c) => ({
      ...c,
      messages: c.messages.map((m) =>
        m.status === 'sending' ? { ...m, status: 'failed' as const, error: 'Отправка прервана' } : m,
      ),
    }));
    return { chats, activeId: null };
  } catch {
    return initialChatsState;
  }
}

export function saveChats(idInstance: string, state: ChatsState): void {
  try {
    localStorage.setItem(storageKey(idInstance), JSON.stringify({ chats: state.chats, activeId: null }));
  } catch {
    /* хранилище недоступно — история просто не сохранится */
  }
}
