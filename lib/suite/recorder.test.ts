import test from 'node:test';
import assert from 'node:assert/strict';
import { WalletRequestError } from '@tensorpass/aiconnect';
import type { ChatStart, ProviderSession } from '@tensorpass/aiconnect';
import { RecordingSession } from './recorder.ts';
import { steppingClock } from './testing/fakeSession.ts';

const HELLO: ProviderSession = {
  providerId: 'p',
  model: 'm',
  async chat(request) {
    request.onStart?.({ providerName: 'P', model: 'm-1' });
    request.onText?.('Hel');
    request.onText?.('lo');
    return { message: { role: 'assistant', content: 'Hello' }, finishReason: 'stop', model: 'm-1' };
  },
};

function failing(error: unknown): ProviderSession {
  return { providerId: 'p', model: 'm', chat: () => Promise.reject(error) };
}

test('a chat is recorded with who answered, each piece and its time, and the response', async () => {
  const session = new RecordingSession(HELLO, steppingClock(10));
  await session.chat({ messages: [{ role: 'user', content: 'Hi' }] });
  assert.deepEqual(session.chats, [{
    startedAt: 10,
    start: { providerName: 'P', model: 'm-1' },
    pieces: [{ at: 20, text: 'Hel' }, { at: 30, text: 'lo' }],
    response: { message: { role: 'assistant', content: 'Hello' }, finishReason: 'stop', model: 'm-1' },
    endedAt: 40,
  }]);
});

test('the caller\'s own hooks still get the start and every piece', async () => {
  const starts: ChatStart[] = [];
  const pieces: string[] = [];
  const session = new RecordingSession(HELLO, steppingClock(1));
  await session.chat({
    messages: [{ role: 'user', content: 'Hi' }],
    onStart: (start) => starts.push(start),
    onText: (text) => pieces.push(text),
  });
  assert.deepEqual(starts, [{ providerName: 'P', model: 'm-1' }]);
  assert.deepEqual(pieces, ['Hel', 'lo']);
});

test('a failed chat keeps the wallet\'s status and failure code, and the caller gets the same error', async () => {
  const error = new WalletRequestError('The provider is down', 502, undefined, 'provider_down');
  const session = new RecordingSession(failing(error), steppingClock(10));
  await assert.rejects(session.chat({ messages: [{ role: 'user', content: 'Hi' }] }), (thrown) => thrown === error);
  assert.deepEqual(session.chats, [
    { startedAt: 10, pieces: [], failure: { status: 502, code: 'provider_down' }, endedAt: 20 },
  ]);
});

test('an error that is not the wallet\'s is recorded as a failure with no status or code', async () => {
  const session = new RecordingSession(failing(new Error('boom')), steppingClock(10));
  await assert.rejects(session.chat({ messages: [{ role: 'user', content: 'Hi' }] }));
  assert.deepEqual(session.chats[0].failure, {});
});
