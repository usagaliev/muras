const PALETTE = ['#3a5bff', '#7b5cff', '#ff6b4a', '#14a37f', '#e8508a', '#f0a020', '#2b9ad8'];

function hash(value: string): number {
  let h = 0;
  for (let i = 0; i < value.length; i++) h = (h * 31 + value.charCodeAt(i)) | 0;
  return Math.abs(h);
}

function initials(title: string): string {
  const words = title.replace(/[^\p{L}\p{N}\s]/gu, '').trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return '#';
  if (/^\d/.test(words[0])) return words.join('').slice(-2);
  return (words[0][0] + (words[1]?.[0] ?? '')).toUpperCase();
}

interface AvatarProps {
  seed: string;
  title: string;
  size?: number;
}

export function Avatar({ seed, title, size = 48 }: AvatarProps) {
  return (
    <span
      className="avatar"
      aria-hidden="true"
      style={{ width: size, height: size, background: PALETTE[hash(seed) % PALETTE.length], fontSize: size * 0.36 }}
    >
      {initials(title)}
    </span>
  );
}
