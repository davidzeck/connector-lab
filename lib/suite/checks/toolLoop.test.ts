import test from 'node:test';
import assert from 'node:assert/strict';
import { WalletRequestError } from '@tensorpass/aiconnect';
import type { ChatMessage } from '@tensorpass/aiconnect';
import { RecordingSession } from '../recorder.ts';
import { fakeSession, fixtureTools, steppingClock } from '../testing/fakeSession.ts';
import type { FakeAccount } from '../testing/fakeSession.ts';
import { gradeToolLoop, toolLoop } from './toolLoop.ts';

async function runWith(account: Partial<FakeAccount>) {
  const session = new RecordingSession(fakeSession(account), steppingClock(10));
  const verdict = await toolLoop.run({ session, tools: fixtureTools });
  return { verdict, session };
}

const CALLED: ChatMessage = {
  role: 'assistant',
  content: '',
  toolCalls: [{ id: 'c', name: 'convert_currency', arguments: { amount: 120, from: 'USD', to: 'KES' } }],
};

function answered(text: string): ChatMessage[] {
  return [CALLED, { role: 'tool', toolCallId: 'c', name: 'convert_currency', content: '{}' }, {
    role: 'assistant', content: text,
  }];
}

test('through AI Connect\'s loop, the call, the tool\'s result and an answer with 15,480 pass', async () => {
  const { verdict, session } = await runWith({});
  // Two chats: the call, read at its start and end, then the answer, read at its start, at each of its 7 pieces and at
  // its end. That makes 11 readings 10 ms apart, so 100 ms from the first to the last.
  assert.equal(session.chats.length, 2);
  assert.deepEqual(verdict, { status: 'pass', ms: 100 });
});

test('the figure counts however the answer writes it', () => {
  for (const text of ['15 480 KES', 'KES 15,480.00', 'It comes to 15480 shillings.', 'KSh 15’480']) {
    assert.equal(gradeToolLoop(answered(text), []).status, 'pass', text);
  }
});

test('an answer without the figure fails as missing the figure', async () => {
  const { verdict } = await runWith({ finalText: 'That is about fifteen thousand shillings.' });
  assert.deepEqual(verdict, { status: 'fail', reason: 'missing-figure' });
});

test('an account that never calls the tool fails as no tool call', async () => {
  const { verdict } = await runWith({ toolArguments: null });
  assert.deepEqual(verdict, { status: 'fail', reason: 'no-tool-call' });
});

test('a chat the wallet failed is an error with its code; a loop that stopped otherwise is loop-failed', async () => {
  const down = {
    providerId: 'p',
    model: 'm',
    chat: () => Promise.reject(new WalletRequestError('down', 502, undefined, 'provider_down')),
  };
  const verdict = await toolLoop.run({ session: new RecordingSession(down, steppingClock(1)), tools: fixtureTools });
  assert.deepEqual(verdict, { status: 'error', reason: 'request-failed', code: 'provider_down' });
  assert.deepEqual(gradeToolLoop(null, []), { status: 'error', reason: 'loop-failed' });
});
