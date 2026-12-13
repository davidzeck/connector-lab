import test from 'node:test';
import assert from 'node:assert/strict';
import { RecordingSession } from '../recorder.ts';
import { fakeSession, fixtureTools, steppingClock } from '../testing/fakeSession.ts';
import type { FakeAccount } from '../testing/fakeSession.ts';
import type { RecordedChat } from '../types.ts';
import { callsTool, gradeCallsTool } from './callsTool.ts';

async function runWith(account: Partial<FakeAccount>) {
  const session = new RecordingSession(fakeSession(account), steppingClock(10));
  const verdict = await callsTool.run({ session, tools: fixtureTools });
  return { verdict, session };
}

test('a call to the converter with 120, USD and KES passes, timed over the one chat', async () => {
  const { verdict, session } = await runWith({});
  assert.deepEqual(verdict, { status: 'pass', ms: 10 });
  assert.equal(session.chats.length, 1);
});

test('an answer without a call fails as no tool call', async () => {
  assert.deepEqual((await runWith({ toolArguments: null })).verdict, { status: 'fail', reason: 'no-tool-call' });
});

test('the amount written as text fails on its own, apart from other wrong arguments', async () => {
  const asText = await runWith({ toolArguments: { amount: '120', from: 'USD', to: 'KES' } });
  assert.deepEqual(asText.verdict, { status: 'fail', reason: 'amount-as-text' });
  const lowerCase = await runWith({ toolArguments: { amount: 120, from: 'usd', to: 'KES' } });
  assert.deepEqual(lowerCase.verdict, { status: 'fail', reason: 'wrong-arguments' });
  const swapped = await runWith({ toolArguments: { amount: 120, from: 'KES', to: 'USD' } });
  assert.deepEqual(swapped.verdict, { status: 'fail', reason: 'wrong-arguments' });
});

test('a call to a tool the lab did not offer fails as the wrong tool', () => {
  const chat: RecordedChat = {
    startedAt: 0,
    pieces: [],
    endedAt: 5,
    response: {
      message: { role: 'assistant', content: '', toolCalls: [{ id: 'c', name: 'search_web', arguments: {} }] },
      finishReason: 'toolCalls',
      model: 'm',
    },
  };
  assert.deepEqual(gradeCallsTool(chat), { status: 'fail', reason: 'wrong-tool' });
});
