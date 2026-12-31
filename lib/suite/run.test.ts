import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import type { ProviderSession } from '@tensorpass/aiconnect';
import { RATE_SCHEMA } from './checks/jsonAnswer.ts';
import { CHECKS, runSuite, SDK_VERSION, SUITE_VERSION } from './run.ts';
import type { CheckResult } from './run.ts';
import { fakeSession, fixtureTools, steppingClock } from './testing/fakeSession.ts';
import type { Check } from './types.ts';

const BASE = { tools: fixtureTools, host: 'extension', day: '2026-12-13', now: steppingClock(10) };

test('a well behaved account passes every check, and the record names the account and the model', async () => {
  const seen: CheckResult[] = [];
  const record = await runSuite({ ...BASE, session: fakeSession(), onResult: (result) => seen.push(result) });
  assert.deepEqual(
    { ...record, checks: record.checks.map(({ id, status }) => [id, status]) },
    {
      suite: SUITE_VERSION, sdk: SDK_VERSION, host: 'extension', day: '2026-12-13', account: 'Fake', asked: 'fake-1',
      model: 'fake-1', checks: [
        ['streams', 'pass'], ['calls-tool', 'pass'], ['tool-choice', 'pass'], ['tool-loop', 'pass'],
        ['json-answer', 'pass'],
      ],
    },
  );
  assert.deepEqual(seen, record.checks);
});

test('the record keeps the model the connection asked for beside the model that answered', async () => {
  const record = await runSuite({ ...BASE, session: { ...fakeSession(), model: 'openrouter/free' } });
  assert.deepEqual([record.asked, record.model], ['openrouter/free', 'fake-1']);
});

test('the record holds no text of the conversation, so it can be shared as it is', async () => {
  const record = await runSuite({ ...BASE, session: fakeSession() });
  const shared = JSON.stringify(record);
  for (const words of ['Kenyan shillings', 'Answers stream', '120 US dollars', 'Summarise', 'kesPerUnit']) {
    assert.ok(!shared.includes(words), `the record holds "${words}"`);
  }
  assert.deepEqual(Object.keys(record).sort(), ['account', 'asked', 'checks', 'day', 'host', 'model', 'sdk', 'suite']);
});

test('an account that changes between checks is recorded as Auto', async () => {
  const accounts = [fakeSession(), fakeSession({ providerName: 'Other', model: 'other-2' })];
  let chats = 0;
  const switching: ProviderSession = { providerId: 'auto', model: 'auto', chat: (r) => accounts[chats++ % 2].chat(r) };
  const record = await runSuite({ ...BASE, session: switching });
  assert.equal(record.account, 'Auto');
  assert.equal(record.model, 'Auto');
});

test('a run stopped during a check marks that check cancelled and runs no more', async () => {
  const controller = new AbortController();
  const stopping: ProviderSession = {
    providerId: 'fake',
    model: 'fake-1',
    chat: (request) => {
      controller.abort();
      return fakeSession().chat(request);
    },
  };
  const record = await runSuite({ ...BASE, session: stopping, signal: controller.signal });
  assert.deepEqual(record.checks.map(({ id, status, reason }) => [id, status, reason]), [
    ['streams', 'error', 'cancelled'],
  ]);
});

test('a check that throws is the lab\'s fault: it is marked and the run goes on', async () => {
  const broken: Check = { id: 'broken', title: 'Broken', run: () => Promise.reject(new Error('bug')) };
  const record = await runSuite({ ...BASE, session: fakeSession(), checks: [broken, CHECKS[0]] });
  assert.deepEqual(record.checks.map(({ id, status, reason }) => [id, status, reason]), [
    ['broken', 'error', 'check-failed'],
    ['streams', 'pass', undefined],
  ]);
});

test('each of the 6 chats of a run asks for 2,048 tokens at most, so a small credit can pay for it', async () => {
  const sent: unknown[] = [];
  const inner = fakeSession();
  const session: ProviderSession = {
    providerId: inner.providerId,
    model: inner.model,
    chat: (request) => {
      sent.push(request.options);
      return inner.chat(request);
    },
  };
  await runSuite({ ...BASE, session });
  assert.deepEqual(sent, [
    { maxTokens: 2048 },
    { maxTokens: 2048 },
    { toolChoice: { name: 'lookup_order' }, maxTokens: 2048 },
    { maxTokens: 2048 },
    { maxTokens: 2048 },
    { responseFormat: { type: 'json', name: 'rate', strict: true, schema: RATE_SCHEMA }, maxTokens: 2048 },
  ]);
});

test('the SDK version in the record is the one the lab installs', async () => {
  const manifest = JSON.parse(await readFile(new URL('../../package.json', import.meta.url), 'utf8')) as {
    dependencies: Record<string, string>;
  };
  assert.equal(manifest.dependencies['@tensorpass/aiconnect'], SDK_VERSION);
});
