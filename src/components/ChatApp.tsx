import { useCallback, useEffect, useReducer } from 'react';
import { GreenApiError, sendMessage, type Credentials, type NotificationBody } from '../api/greenApi';
import { useNotificationPolling } from '../hooks/useNotificationPolling';
import { phoneToChatId } from '../lib/phone';
import { chatsReducer, loadChats, saveChats, type Chat, type Message } from '../state/chats';
import { ChatView, EmptyChat } from './ChatView';
import { Sidebar } from './Sidebar';

interface ChatAppProps {
  credentials: Credentials;
  onLogout: () => void;
}

export function ChatApp({ credentials, onLogout }: ChatAppProps) {
  const [state, dispatch] = useReducer(chatsReducer, credentials.idInstance, loadChats);

  useEffect(() => saveChats(credentials.idInstance, state), [credentials.idInstance, state]);

  const handleNotification = useCallback(
    (body: NotificationBody) => dispatch({ type: 'notificationReceived', body }),
    [],
  );
  const status = useNotificationPolling(credentials, handleNotification);

  const activeChat = state.chats.find((c) => c.id === state.activeId) ?? null;

  async function deliver(chat: Chat, localId: string, text: string) {
    const target = chat.phone ? phoneToChatId(chat.phone) : chat.numericChatId;
    if (!target) {
      dispatch({ type: 'messageFailed', chatId: chat.id, localId, error: 'Неизвестен получатель' });
      return;
    }
    try {
      const { idMessage } = await sendMessage(credentials, target, text);
      dispatch({ type: 'messageAccepted', chatId: chat.id, localId, idMessage });
    } catch (err) {
      const error = err instanceof GreenApiError ? err.message : 'Не отправлено';
      dispatch({ type: 'messageFailed', chatId: chat.id, localId, error });
    }
  }

  function handleSend(text: string) {
    if (!activeChat) return;
    const localId = `local-${crypto.randomUUID()}`;
    dispatch({ type: 'messageQueued', chatId: activeChat.id, localId, text, timestamp: Date.now() });
    void deliver(activeChat, localId, text);
  }

  function handleRetry(message: Message) {
    if (!activeChat) return;
    dispatch({ type: 'messageRetried', chatId: activeChat.id, localId: message.id });
    void deliver(activeChat, message.id, message.text);
  }

  return (
    <div className={`layout${activeChat ? ' layout--chat-open' : ''}`}>
      <Sidebar
        chats={state.chats}
        activeId={state.activeId}
        idInstance={credentials.idInstance}
        status={status}
        onSelect={(id) => dispatch({ type: 'chatSelected', id })}
        onCreate={(phone) => dispatch({ type: 'chatOpened', phone })}
        onLogout={onLogout}
      />
      {activeChat ? (
        <ChatView
          chat={activeChat}
          onSend={handleSend}
          onRetry={handleRetry}
          onBack={() => dispatch({ type: 'chatSelected', id: null })}
        />
      ) : (
        <EmptyChat />
      )}
    </div>
  );
}
