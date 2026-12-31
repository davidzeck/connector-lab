import test from 'node:test';
import assert from 'node:assert/strict';
import type { ChatRequest, ProviderSession } from '@tensorpass/aiconnect';
import { RecordingSession } from '../recorder.ts';
import { fakeSession, fixtureTools, steppingClock } from '../testing/fakeSession.ts';
import type { RecordedChat } from '../types.ts';
import { gradeJsonAnswer, jsonAnswer } from './jsonAnswer.ts';

async function runWith(jsonText?: string) {
  const sent: ChatRequest[] = [];
  const inner = fakeSession(jsonText === undefined ? {} : { jsonText });
  const watched: ProviderSession = { ...inner, chat: (request) => {
    sent.push(request);
    return inner.chat(request);
  } };
  const session = new RecordingSession(watched, steppingClock(10));
  const verdict = await jsonAnswer.run({ session, tools: fixtureTools });
  return { verdict, sent };
}

function answer(content: string): RecordedChat {
  return {
    startedAt: 0,
    pieces: [],
    endedAt: 5,
    response: { message: { role: 'assistant', content }, finishReason: 'stop', model: 'm' },
  };
}

test('bare JSON with the code USD and the rate 129 passes, timed over the one chat', async () => {
  const { verdict, sent } = await runWith();
  // The clock moves on 10 ms at the start, at the one piece of text and at the end.
  assert.deepEqual(verdict, { status: 'pass', ms: 20 });
  assert.equal(sent.length, 1);
});

test('the request asks for strict JSON of the rate schema, and its messages never say JSON', async () => {
  const [request] = (await runWith()).sent;
  assert.deepEqual(request.options, {
    responseFormat: {
      type: 'json',
      name: 'rate',
      strict: true,
      schema: {
        type: 'object',
        properties: {
          code: { type: 'string', description: 'The currency code, such as EUR.' },
          kesPerUnit: { type: 'number', description: 'Kenyan shillings for one unit of the currency.' },
        },
        required: ['code', 'kesPerUnit'],
        additionalProperties: false,
      },
    },
  });
  assert.ok(request.messages.every(({ content }) => !String(content).includes('JSON')));
});

test('JSON with spaces and line breaks around it passes, as JSON allows them', () => {
  assert.equal(gradeJsonAnswer(answer('\n  { "kesPerUnit": 129, "code": "USD" }\n')).status, 'pass');
});

test('prose fails as not JSON, and an empty answer as no text', async () => {
  assert.deepEqual((await runWith('The dollar is USD, at 129 shillings.')).verdict, {
    status: 'fail', reason: 'not-json',
  });
  assert.deepEqual(gradeJsonAnswer(answer('  ')), { status: 'fail', reason: 'no-text' });
});

test('JSON inside a Markdown code block fails on its own, apart from prose', () => {
  assert.deepEqual(gradeJsonAnswer(answer('```json\n{"code":"USD","kesPerUnit":129}\n```')), {
    status: 'fail', reason: 'fenced-json',
  });
});

test('JSON outside the schema fails as the wrong shape: a field more, the rate as text, a list, a bare value', () => {
  for (const text of [
    '{"code":"USD","kesPerUnit":129,"note":"fixed"}',
    '{"code":"USD","kesPerUnit":"129"}',
    '{"code":"USD"}',
    '[{"code":"USD","kesPerUnit":129}]',
    '129',
    'null',
  ]) {
    assert.deepEqual(gradeJsonAnswer(answer(text)), { status: 'fail', reason: 'wrong-shape' }, text);
  }
});

test('JSON of the right shape with another code or rate fails as wrong values', () => {
  for (const text of ['{"code":"usd","kesPerUnit":129}', '{"code":"USD","kesPerUnit":130}']) {
    assert.deepEqual(gradeJsonAnswer(answer(text)), { status: 'fail', reason: 'wrong-values' }, text);
  }
});

test('a chat the wallet failed is an error that carries the failure code', () => {
  const chat: RecordedChat = { startedAt: 0, pieces: [], failure: { status: 503, code: 'provider_down' } };
  assert.deepEqual(gradeJsonAnswer(chat), { status: 'error', reason: 'request-failed', code: 'provider_down' });
});
