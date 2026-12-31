import test from 'node:test';
import assert from 'node:assert/strict';
import type { ChatRequest, ChatResponse, ProviderSession } from '@tensorpass/aiconnect';
import { CappedSession } from './answerCap.ts';

const ANSWER: ChatResponse = { message: { role: 'assistant', content: 'Hi' }, finishReason: 'stop', model: 'm-1' };

// An account that keeps each request it receives and answers ANSWER.
function keeping(sent: ChatRequest[]): ProviderSession {
  return {
    providerId: 'openrouter',
    model: 'openrouter/auto',
    chat: async (request) => {
      sent.push(request);
      return ANSWER;
    },
  };
}

const MESSAGES: ChatRequest['messages'] = [{ role: 'user', content: 'Hello' }];

test('a chat that sets no length goes out with 2,048 tokens at most, and keeps its other options', async () => {
  const sent: ChatRequest[] = [];
  const capped = new CappedSession(keeping(sent));
  const answer = await capped.chat({ messages: MESSAGES, options: { toolChoice: 'required' } });
  assert.equal(answer, ANSWER);
  assert.deepEqual(sent, [{ messages: MESSAGES, options: { toolChoice: 'required', maxTokens: 2048 } }]);
});

test('a chat that sets its own length keeps it', async () => {
  const sent: ChatRequest[] = [];
  await new CappedSession(keeping(sent)).chat({ messages: MESSAGES, options: { maxTokens: 20 } });
  assert.deepEqual(sent.map(({ options }) => options), [{ maxTokens: 20 }]);
});

test('the capped session names the account and the model of the session it wraps', () => {
  const capped = new CappedSession(keeping([]));
  assert.deepEqual([capped.providerId, capped.model], ['openrouter', 'openrouter/auto']);
});
