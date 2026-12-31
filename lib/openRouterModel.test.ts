import test from 'node:test';
import assert from 'node:assert/strict';
import { openRouterModelOf } from './openRouterModel.ts';

test('the address names the OpenRouter model, such as the free router or one free model', () => {
  assert.deepEqual(
    ['?openrouter=openrouter/free', '?openrouter=z-ai/glm-5.3:free', '?x=1&openrouter=google/gemma-4-31b-it:free']
      .map(openRouterModelOf),
    ['openrouter/free', 'z-ai/glm-5.3:free', 'google/gemma-4-31b-it:free'],
  );
});

test('an address without a model, or with something that is not a model id, leaves the SDK its default', () => {
  const addresses = ['', '?openrouter=', '?openrouter=free', '?openrouter=%3Cscript%3E/x', '?openrouter=a/b%20c'];
  assert.deepEqual(addresses.map(openRouterModelOf), [undefined, undefined, undefined, undefined, undefined]);
});
