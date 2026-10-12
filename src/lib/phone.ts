/** Оставляет только цифры и приводит российский формат 8XXXXXXXXXX к 7XXXXXXXXXX. */
export function normalizePhone(input: string): string {
  let digits = input.replace(/\D/g, '');
  if (digits.length === 11 && digits.startsWith('8')) digits = `7${digits.slice(1)}`;
  return digits;
}

export function isValidPhone(digits: string): boolean {
  return digits.length >= 10 && digits.length <= 15;
}

/** chatId личного чата по номеру телефона в формате GREEN-API. */
export function phoneToChatId(digits: string): string {
  return `${digits}@c.us`;
}

/** +7 999 123-45-67 для российских номеров, иначе просто +цифры. */
export function formatPhone(digits: string): string {
  const m = digits.match(/^7(\d{3})(\d{3})(\d{2})(\d{2})$/);
  if (m) return `+7 ${m[1]} ${m[2]}-${m[3]}-${m[4]}`;
  return `+${digits}`;
}
