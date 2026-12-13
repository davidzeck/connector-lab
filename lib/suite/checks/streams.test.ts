import test from 'node:test';
import assert from 'node:assert/strict';
import { RecordingSession } from '../recorder.ts';
import { fakeSession, fixtureTools, steppingClock } from '../testing/fakeSession.ts';
import type { FakeAccount } from '../testing/fakeSession.ts';
import type { RecordedChat } from '../types.ts';
import { gradeStreams, streams } from './streams.ts';

const ANSWER = { message: { role: 'assistant' as const, content: 'Done.' }, finishReason: 'stop' as const, model: 'm' };

function recorded(pieces: { at: number; text: string }[], content = 'Done.'): RecordedChat {
  return { startedAt: 100, pieces, endedAt: 400, response: { ...ANSWER, message: { role: 'assistant', content } } };
}

test('text in two or more pieces passes, timed from the start to the first piece', () => {
  const chat = recorded([{ at: 250, text: 'Do' }, { at: 300, text: 'ne.' }]);
  assert.deepEqual(gradeStreams(chat), { status: 'pass', ms: 150 });
});

test('text in one piece fails as one piece, and empty pieces do not count', () => {
  assert.deepEqual(gradeStreams(recorded([{ at: 120, text: '' }, { at: 390, text: 'Done.' }])), {
    status: 'fail', reason: 'one-piece', ms: 290,
  });
});

test('text only in the result fails as not streamed, and no text at all as no text', () => {
  assert.deepEqual(gradeStreams(recorded([])), { status: 'fail', reason: 'not-streamed' });
  assert.deepEqual(gradeStreams(recorded([], '')), { status: 'fail', reason: 'no-text' });
});

test('a chat the wallet failed is an error that carries the failure code', () => {
  const chat: RecordedChat = { startedAt: 0, pieces: [], failure: { status: 502, code: 'provider_down' } };
  assert.deepEqual(gradeStreams(chat), { status: 'error', reason: 'request-failed', code: 'provider_down' });
});

async function runWith(stream: FakeAccount['stream']) {
  return streams.run({ session: new RecordingSession(fakeSession({ stream }), steppingClock(5)), tools: fixtureTools });
}

test('the check run on an account grades how that account streams', async () => {
  assert.equal((await runWith('pieces')).status, 'pass');
  assert.equal((await runWith('one')).reason, 'one-piece');
  assert.equal((await runWith('none')).reason, 'not-streamed');
});
