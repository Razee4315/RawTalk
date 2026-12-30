import { expect, test } from 'bun:test';
import { excerpt, groupedRows, quoteLine, withQuote } from '../src/lib/transcript';
import { characterCount, messageError } from '../src/lib/validation';
import type { Message } from '../src/lib/types';

const row = (id: number, text = 'Short message', at = 0): Message => ({
  id,
  text,
  at,
  status: id > 0 ? 'delivered' : 'received',
});

test('a burst cannot scroll every sender heading out of a normal viewport', () => {
  const messages = Array.from({ length: 19 }, (_, i) => row(i + 1));
  const heads = groupedRows(messages).flatMap((grouped, i) => (grouped ? [] : [i + 1]));
  expect(heads).toEqual([1, 7, 13, 19]);
  expect(groupedRows([])).toEqual([]);
});

test('direction, time gaps and long messages always restore speaker context', () => {
  expect(groupedRows([row(1), row(2), row(-1), row(-2), row(-3, 'Later', 120_000)])).toEqual([
    false,
    true,
    false,
    true,
    false,
  ]);
  expect(groupedRows([row(1), row(2, 'A\nB'), row(3), row(4, 'x'.repeat(180)), row(5)])).toEqual([
    false,
    false,
    false,
    false,
    false,
  ]);
});

test('quoted replies use plain text, collapse whitespace and skip earlier quotes', () => {
  const quote = excerpt('  first\nline   then <b>text</b> ');
  const message = withQuote('Reply\nمرحبا', quote);
  expect(message).toBe('> first line then <b>text</b>\nReply\nمرحبا');
  expect(quoteLine(message)).toBe('> first line then <b>text</b>\n');
  expect(excerpt(message)).toBe('Reply مرحبا');
  expect(excerpt('🚀'.repeat(45), 40)).toBe('🚀'.repeat(39) + '…');
  expect(withQuote('untouched', '')).toBe('untouched');
  expect(quoteLine('> no body')).toBe('');
  expect(quoteLine('> \nbody')).toBe('');
  expect(quoteLine('> ' + 's'.repeat(121) + '\nbody')).toBe('');
});

test('quoted Unicode text is capped, counted and cannot evade the send limit', () => {
  const quote = excerpt('🚀'.repeat(2000));
  expect(quote).toEqual('🚀'.repeat(119) + '…');
  const text = withQuote('a'.repeat(1877), quote);
  expect(characterCount(text)).toBe(2000);
  expect(messageError(text)).toBeUndefined();
  expect(messageError(text + 'x')).toBeDefined();
  expect(quoteLine(text)).toBe('> ' + quote + '\n');
});
