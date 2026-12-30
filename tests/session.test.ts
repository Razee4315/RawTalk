import { describe, expect, test } from 'bun:test';
import { append, historyLimit, mark, transition } from '../src/lib/session';
import type { Chat, Session, SessionEvent } from '../src/lib/types';
import {
  endpoint,
  messageError,
  characterCount,
  nameError,
  parseInvite,
  portError,
} from '../src/lib/validation';

const key = 'AbCdEfGhIjKlMnOpQrStUvWxYz0123456789_-ABcdE';
const address = '127.0.0.1:7777';

describe('one-time invitations', () => {
  test('copy format, surrounding spaces, case, loopback and IPv6', () => {
    for (const host of [address, 'localhost:7777', '[::1]:7777']) {
      expect(parseInvite(' \n' + host + ' | ' + key + '\n')).toEqual({
        role: 'join',
        address: host === 'localhost:7777' ? address : host,
        secret: key,
      });
    }
    expect(endpoint('2001:db8::1', '1024')).toBe('[2001:db8::1]:1024');
  });

  test('malformed addresses, suffixes, short keys and multiple keys are rejected', () => {
    for (const host of [
      '0.0.0.0:7777',
      '127.0.0.1:99999',
      '127.0.0.1:0',
      '127.0.0.1:1001',
      '127.0.0.1:7777x',
      '127.0.0.1:1e4',
      'example.com:7777',
      '[::]:7777',
      'a',
      '1.2.3.999:7777',
    ]) {
      expect(typeof parseInvite(host + ' | ' + key)).toBe('string');
    }
    for (const bad of ['ABC123', key.slice(1), key + '|', '', key + key, 'x'.repeat(43)]) {
      expect(typeof parseInvite(address + ' | ' + bad)).toBe('string');
    }
  });

  test('only valid ports can bind', () => {
    for (const value of ['7777junk', '1.01', '', ' 7777', '1023', '65536', '4e3'])
      expect(portError(value)).toBeTruthy();
    for (const value of ['1024', '7777', '65535']) expect(portError(value)).toBeUndefined();
  });
});

test('chat and nickname limits allow RTL, emoji, multiple lines and tabs', () => {
  expect(nameError('سارہ 🎈')).toBeUndefined();
  expect(nameError('💬'.repeat(32))).toBeUndefined();
  expect(nameError('💬'.repeat(33))).toBeTruthy();
  for (const value of ['  ', 'a'.repeat(33), '\u200b', 'a\u202Eb'])
    expect(nameError(value)).toBeTruthy();
  expect(messageError('a\nb\t🪁')).toBeUndefined();
  expect(characterCount('🪁'.repeat(1001))).toBe(1001);
  expect(messageError('🪁'.repeat(2000))).toBeUndefined();
  for (const value of [' ', '🪁'.repeat(2001), 'a\0b']) expect(messageError(value)).toBeTruthy();
});

const apply = (state: Session, event: SessionEvent) => transition(state, event, 'Mira', 1000, 1);
const waiting = apply(
  { phase: 'starting', role: 'host' },
  { type: 'waiting', address, secret: key, seconds: 600 },
);
const connected = apply(waiting, { type: 'connected', name: 'Jonah', address }) as Chat;

test('an invite or rejected attempt never reports a connected peer', () => {
  expect(waiting.phase).toBe('waiting');
  expect(apply(waiting, { type: 'rejected' })).toMatchObject({ phase: 'waiting', rejected: true });
  expect(apply(waiting, { type: 'received', text: 'unexpected' })).toBe(waiting);
  expect(connected.phase).toBe('chat');
  expect(connected).not.toHaveProperty('secret');
});

test('echoes cannot turn a completed receipt into an earlier state', () => {
  const mine = append(connected, { id: 1, text: 'one', at: 1, status: 'sending' });
  const delivered = mark(mine, 1, 'delivered');
  expect(mark(delivered, 1, 'sent').messages[0].status).toBe('delivered');
  const typing = apply(delivered, { type: 'typing', active: true });
  const both = apply(typing, { type: 'received', text: 'two' }) as Chat;
  expect(both.typingAt).toBeNull();
  expect(both.messages.map((m) => m.id)).toEqual([1, -1]);
  expect(both.messages.map((m) => m.status)).toEqual(['delivered', 'received']);
});

test('history is bounded, cleared on close and protected against late events', () => {
  let chat = connected;
  for (let i = 0; i <= historyLimit; i++)
    chat = append(chat, { id: i + 1, text: 'private', at: i, status: 'sent' });
  expect(chat.messages.length).toBe(historyLimit);
  expect(chat.messages[0].id).toBe(2);
  expect(chat.discarded).toBe(true);
  const idle = apply(chat, { type: 'closed', reason: 'Disconnected.' });
  expect(idle).toEqual({ phase: 'idle', notice: { kind: 'info', text: 'Disconnected. Chat cleared.' } });
  expect(apply(idle, { type: 'received', text: 'late' })).toBe(idle);
});
