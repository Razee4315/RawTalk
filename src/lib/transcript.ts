import type { Message } from './types';

// Keep the transport plain text. Quoting is visible to older clients too,
// with no unverified author or message ID attached to text supplied by a peer.
const excerptLimit = 120;
export function quoteLine(text: string) {
  if (!text.startsWith('> ')) return '';
  const newline = text.indexOf('\n');
  if (newline < 3 || newline >= text.length - 1 || newline > excerptLimit * 2 + 2) return '';
  const content = text.slice(2, newline);
  return content.trim() && Array.from(content).length <= excerptLimit ? text.slice(0, newline + 1) : '';
}

export function excerpt(text: string, limit = excerptLimit) {
  const body = text.slice(quoteLine(text).length).trim().replace(/\s+/gu, ' ');
  const chars = Array.from(body);
  return chars.length <= limit ? body : chars.slice(0, limit - 1).join('') + '…';
}

export function withQuote(text: string, quote: string) {
  return quote ? '> ' + quote + '\n' + text : text;
}

// Repeat the speaker and time even when someone sends many short messages.
// A long or multiline message should always have its own visible heading.
export function groupedRows(messages: readonly Message[]) {
  let count = 0;
  let previousShort = false;
  return messages.map((message, index) => {
    const previous = messages[index - 1];
    const short = message.text.length < 160 && !/[\r\n]/.test(message.text);
    if (
      !previous ||
      !short ||
      !previousShort ||
      count >= 6 ||
      previous.id > 0 !== message.id > 0 ||
      message.at - previous.at >= 120_000
    )
      count = 0;
    previousShort = short;
    count++;
    return count > 1;
  });
}
