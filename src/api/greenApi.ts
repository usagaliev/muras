/**
 * Тонкий клиент GREEN-API.
 * Документация: https://green-api.com/v3/docs/api/
 */

export interface Credentials {
  apiUrl: string;
  idInstance: string;
  apiTokenInstance: string;
}

export type InstanceState =
  | 'authorized'
  | 'notAuthorized'
  | 'blocked'
  | 'starting'
  | 'yellowCard'
  | string;

/** Данные отправителя/чата в уведомлении (поля, которые нам нужны). */
export interface SenderData {
  chatId: string;
  chatName?: string;
  chatType?: 'user' | 'group' | string;
  sender?: string;
  senderName?: string;
  senderContactName?: string;
  senderPhoneNumber?: number | string;
}

export interface MessageData {
  typeMessage: string;
  textMessageData?: { textMessage: string };
  extendedTextMessageData?: { text: string };
}

export interface NotificationBody {
  typeWebhook: string;
  timestamp: number;
  idMessage?: string;
  senderData?: SenderData;
  messageData?: MessageData;
}

export interface Notification {
  receiptId: number;
  body: NotificationBody;
}

export class GreenApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'GreenApiError';
    this.status = status;
  }
}

export const DEFAULT_API_URL = 'https://api.green-api.com';

function buildUrl(c: Credentials, method: string, suffix = ''): string {
  const base = (c.apiUrl || DEFAULT_API_URL).trim().replace(/\/+$/, '');
  return `${base}/waInstance${c.idInstance.trim()}/${method}/${c.apiTokenInstance.trim()}${suffix}`;
}

function describeStatus(status: number): string {
  switch (status) {
    case 400:
      return 'Некорректный запрос';
    case 401:
    case 403:
      return 'Неверный idInstance или apiTokenInstance';
    case 404:
      return 'Инстанс не найден — проверьте idInstance и apiUrl';
    case 429:
      return 'Слишком много запросов, попробуйте чуть позже';
    case 466:
      return 'Исчерпан лимит запросов тарифа';
    default:
      return status >= 500 ? 'Сервер GREEN-API временно недоступен' : `Ошибка запроса (${status})`;
  }
}

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, init);
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') throw err;
    throw new GreenApiError(0, 'Нет соединения с GREEN-API — проверьте интернет и apiUrl');
  }
  if (!res.ok) throw new GreenApiError(res.status, describeStatus(res.status));

  const text = await res.text();
  return (text ? JSON.parse(text) : null) as T;
}

/** Проверка учётных данных и состояния инстанса. */
export function getStateInstance(c: Credentials): Promise<{ stateInstance: InstanceState }> {
  return request(buildUrl(c, 'getStateInstance'));
}

/** https://green-api.com/v3/docs/api/sending/SendMessage/ */
export function sendMessage(
  c: Credentials,
  chatId: string,
  message: string,
): Promise<{ idMessage: string }> {
  return request(buildUrl(c, 'sendMessage'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chatId, message }),
  });
}

/**
 * Long polling очереди входящих уведомлений.
 * Возвращает null, если за receiveTimeout секунд уведомлений не было.
 * https://green-api.com/v3/docs/api/receiving/technology-http-api/
 */
export function receiveNotification(
  c: Credentials,
  receiveTimeout: number,
  signal?: AbortSignal,
): Promise<Notification | null> {
  return request(buildUrl(c, 'receiveNotification', `?receiveTimeout=${receiveTimeout}`), { signal });
}

/** Подтверждает обработку уведомления, чтобы очередь отдала следующее. */
export function deleteNotification(c: Credentials, receiptId: number): Promise<{ result: boolean }> {
  return request(buildUrl(c, 'deleteNotification', `/${receiptId}`), { method: 'DELETE' });
}
