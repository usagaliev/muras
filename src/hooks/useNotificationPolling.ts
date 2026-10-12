import { useEffect, useRef, useState } from 'react';
import {
  deleteNotification,
  receiveNotification,
  type Credentials,
  type NotificationBody,
} from '../api/greenApi';

export type ConnectionStatus = 'connecting' | 'online' | 'error';

const RECEIVE_TIMEOUT_SEC = 20;
const RETRY_DELAY_MS = 3000;

const sleep = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve) => {
    const t = setTimeout(resolve, ms);
    signal.addEventListener('abort', () => {
      clearTimeout(t);
      resolve();
    });
  });

/**
 * Получение входящих через HTTP API: ReceiveNotification (long polling)
 * → обработка → DeleteNotification. Один цикл на инстанс.
 */
export function useNotificationPolling(
  credentials: Credentials,
  onNotification: (body: NotificationBody) => void,
): ConnectionStatus {
  const [status, setStatus] = useState<ConnectionStatus>('connecting');
  const handlerRef = useRef(onNotification);
  handlerRef.current = onNotification;

  const { apiUrl, idInstance, apiTokenInstance } = credentials;

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    const creds = { apiUrl, idInstance, apiTokenInstance };

    (async () => {
      while (!signal.aborted) {
        try {
          const notification = await receiveNotification(creds, RECEIVE_TIMEOUT_SEC, signal);
          if (signal.aborted) break;
          setStatus('online');
          if (!notification) continue;

          try {
            handlerRef.current(notification.body);
          } finally {
            // Удаляем даже неинтересные нам уведомления, иначе очередь встанет.
            await deleteNotification(creds, notification.receiptId);
          }
        } catch (err) {
          if (signal.aborted) break;
          console.warn('[GREEN-API] polling error', err);
          setStatus('error');
          await sleep(RETRY_DELAY_MS, signal);
        }
      }
    })();

    return () => controller.abort();
  }, [apiUrl, idInstance, apiTokenInstance]);

  return status;
}
