import test from 'node:test';
import assert from 'node:assert/strict';
import { McpToolSource } from '@tensorpass/aiconnect';
import { LATEST_PROTOCOL_VERSION } from '@modelcontextprotocol/sdk/types.js';
import { handleMcp } from './server.ts';

const ADDRESS = 'http://lab.test/api/mcp';
const HEADERS = { 'content-type': 'application/json', accept: 'application/json, text/event-stream' };

function post(body: string): Request {
  return new Request(ADDRESS, { method: 'POST', headers: HEADERS, body });
}

function rpc(method: string, params: Record<string, unknown> = {}): Request {
  return post(JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }));
}

// The JSON-RPC result of a request the server answered with 200.
async function resultOf<T>(request: Request): Promise<T> {
  const response = await handleMcp(request);
  assert.equal(response.status, 200);
  const body = await response.json() as { result: T };
  return body.result;
}

test('the server introduces itself as connector-lab, a server of tools', async () => {
  const client = {
    protocolVersion: LATEST_PROTOCOL_VERSION,
    capabilities: {},
    clientInfo: { name: 'test', version: '1' },
  };
  const result = await resultOf<{ serverInfo: { name: string }; capabilities: Record<string, unknown> }>(
    rpc('initialize', client),
  );
  assert.equal(result.serverInfo.name, 'connector-lab');
  assert.deepEqual(result.capabilities.tools, {});
});

test('each request stands alone: a list of tools needs no session from an earlier request', async () => {
  const result = await resultOf<{ tools: { name: string; inputSchema: { type: string; required: string[] } }[] }>(
    rpc('tools/list'),
  );
  assert.deepEqual(result.tools.map(({ name, inputSchema }) => [name, inputSchema.type, inputSchema.required]), [
    ['convert_currency', 'object', ['amount', 'from', 'to']],
  ]);
});

test('a call converts at the fixed rate and answers with the JSON the model reads', async () => {
  const result = await resultOf<unknown>(
    rpc('tools/call', { name: 'convert_currency', arguments: { amount: 120, from: 'USD', to: 'KES' } }),
  );
  assert.deepEqual(result, {
    content: [{ type: 'text', text: '{"amount":120,"from":"USD","to":"KES","converted":15480}' }],
  });
});

test('arguments the tool refuses make a tool error, which the model reads instead of a failed request', async () => {
  const result = await resultOf<unknown>(
    rpc('tools/call', { name: 'convert_currency', arguments: { amount: '120', from: 'USD', to: 'KES' } }),
  );
  assert.deepEqual(result, {
    isError: true,
    content: [{ type: 'text', text: 'amount must be a number of 0 or more' }],
  });
});

test('AI Connect\'s own MCP client lists the lab\'s tools and calls them, as the page does', async () => {
  const source = new McpToolSource(ADDRESS, 'test', { fetch: (url, init) => handleMcp(new Request(url, init)) });
  assert.deepEqual((await source.listTools()).map(({ name }) => name), ['convert_currency']);
  assert.equal(
    await source.callTool('convert_currency', { amount: 120, from: 'USD', to: 'KES' }),
    '{"amount":120,"from":"USD","to":"KES","converted":15480}',
  );
  assert.equal(
    await source.callTool('convert_currency', { amount: '120', from: 'USD', to: 'KES' }),
    'Tool error: amount must be a number of 0 or more',
  );
});

test('a GET, which would open an event stream the stateless server does not offer, gets 405', async () => {
  for (const method of ['GET', 'DELETE']) {
    const response = await handleMcp(new Request(ADDRESS, { method, headers: { accept: 'text/event-stream' } }));
    // A stream the server opened anyway is closed here, so a failing run ends instead of holding the test open.
    await response.body?.cancel();
    assert.equal(response.status, 405, method);
    assert.equal(response.headers.get('allow'), 'POST', method);
  }
});

test('a body that is not JSON gets a JSON-RPC parse error', async () => {
  const response = await handleMcp(post('{not json'));
  assert.equal(response.status, 400);
  const body = await response.json() as { error: { code: number } };
  assert.equal(body.error.code, -32700);
});
