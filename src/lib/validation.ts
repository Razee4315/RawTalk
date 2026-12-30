import type { Request } from './types';

export const messageLimit = 2000;
export const nicknameLimit = 32;

export function nameError(value: string) {
  const name = value.trim();
  if (!name.replace(/[\s\u200b-\u200f\ufeff]/gu, '')) return 'Enter a nickname for this chat.';
  if (characterCount(name) > nicknameLimit) return 'Use 32 characters or fewer.';
  if (/[\x00-\x1f\x7f-\x9f\u2028-\u202e\u2066-\u2069]/u.test(name))
    return 'Remove hidden formatting from your nickname.';
}

// Count Unicode code points, matching Rust's chars(). Avoid treating a
// supplementary-plane character as two separate UTF-16 code units.
export function characterCount(value: string) {
  let length = 0;
  for (const _ of value) length++;
  return length;
}

export function messageError(value: string, length = characterCount(value)) {
  if (length > messageLimit) return 'Shorten your message to 2,000 characters.';
  if (/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f]/u.test(value))
    return 'Remove control characters before sending.';
  if (!value.trim()) return 'Enter a message.';
}

export function portError(value: string) {
  if (!/^\d{1,5}$/.test(value) || +value < 1024 || +value > 65535)
    return 'Use a port from 1024 to 65535.';
}

export function endpoint(ip: string, port: string) {
  return (ip.includes(':') ? '[' + ip + ']' : ip) + ':' + Number(port);
}

export function parseAddress(address: string): { address: string } | string {
  const match = /^(\[[a-f0-9:.]+\]|localhost|[0-9.]+):(\d+)$/i.exec(address);
  if (!match) return 'Check the host address. Use IP:port or [IPv6]:port.';
  const [, host, port] = match;
  const error = portError(port);
  if (error) return error;
  let ip = host.toLowerCase();
  if (ip === 'localhost') ip = '127.0.0.1';
  if (ip.startsWith('[')) {
    try {
      ip = new URL('http://' + ip).hostname.slice(1, -1);
      if (ip === '::' || ip.startsWith('ff')) return 'Use a single host address.';
    } catch {
      return 'Check the IPv6 address in your invite.';
    }
  } else {
    const segments = ip.split('.');
    if (
      segments.length !== 4 ||
      segments.some((s) => !/^(0|[1-9]\d{0,2})$/.test(s) || +s > 255) ||
      +segments[0] === 0 ||
      +segments[0] >= 224
    )
      return 'Check the IP address in your invite.';
  }
  return { address: endpoint(ip, port) };
}

export function parseInvite(value: string): Extract<Request, { role: 'join' }> | string {
  if (!value.trim()) return 'Paste the invite from your host.';
  const parts = value.split('|').map((part) => part.trim());
  if (parts.length !== 2) return 'Paste the full invite, including the address, | and key.';
  const [address, secret] = parts;
  const parsed = parseAddress(address);
  if (typeof parsed === 'string') return parsed;
  if (!/^[a-zA-Z0-9_-]{42}[AEIMQUYcgkosw048]$/.test(secret))
    return 'The key should be 43 characters. Ask the host to copy a fresh invite.';
  return { role: 'join', ...parsed, secret };
}
