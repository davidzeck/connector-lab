import test from 'node:test';
import assert from 'node:assert/strict';
import type { ChatRequest, ProviderSession } from '@tensorpass/aiconnect';
import { RecordingSession } from '../recorder.ts';
import { fakeSession, fixtureTools, steppingClock } from '../testing/fakeSession.ts';
import type { FakeAccount } from '../testing/fakeSession.ts';
import type { RecordedChat } from '../types.ts';
import { gradeToolChoice, toolChoice } from './toolChoice.ts';

async function runWith(account: Partial<FakeAccount>) {
  const sent: ChatRequest[] = [];
  const inner = fakeSession(account);
  const watched: ProviderSession = { ...inner, chat: (request) => {
    sent.push(request);
    return inner.chat(request);
  } };
  const session = new RecordingSession(watched, steppingClock(10));
  const verdict = await toolChoice.run({ session, tools: fixtureTools });
  return { verdict, sent };
}

function answered(names: string[]): RecordedChat {
  const toolCalls = names.map((name, index) => ({ id: `c${index}`, name, arguments: {} }));
  return {
    startedAt: 0,
    pieces: [],
    endedAt: 5,
    response: { message: { role: 'assistant', content: '', toolCalls }, finishReason: 'toolCalls', model: 'm' },
  };
}

test('a call to the order lookup the request names passes, timed over the one chat', async () => {
  const { verdict, sent } = await runWith({});
  assert.deepEqual(verdict, { status: 'pass', ms: 10 });
  assert.equal(sent.length, 1);
});

test('the request offers the converter and the order lookup, and names the order lookup', async () => {
  const [request] = (await runWith({})).sent;
  assert.deepEqual(request.tools?.map(({ name }) => name), ['convert_currency', 'lookup_order']);
  assert.deepEqual(request.options, { toolChoice: { name: 'lookup_order' } });
});

test('an account that ignores the choice and calls the converter, as the question leads it to, fails', async () => {
  const { verdict } = await runWith({ followsToolChoice: false });
  assert.deepEqual(verdict, { status: 'fail', reason: 'tool-choice-ignored' });
});

test('an account that ignores the choice and answers in text fails the same way', async () => {
  const { verdict } = await runWith({ followsToolChoice: false, toolArguments: null });
  assert.deepEqual(verdict, { status: 'fail', reason: 'tool-choice-ignored' });
});

test('the named tool called beside another tool fails, since a named choice allows that tool only', () => {
  assert.deepEqual(gradeToolChoice(answered(['lookup_order', 'convert_currency'])), {
    status: 'fail', reason: 'tool-choice-ignored',
  });
  assert.deepEqual(gradeToolChoice(answered(['lookup_order', 'lookup_order'])), { status: 'pass', ms: 5 });
});

test('a chat the wallet failed is an error that carries the failure code', () => {
  const chat: RecordedChat = { startedAt: 0, pieces: [], failure: { status: 402, code: 'account_no_credit' } };
  assert.deepEqual(gradeToolChoice(chat), { status: 'error', reason: 'request-failed', code: 'account_no_credit' });
});
