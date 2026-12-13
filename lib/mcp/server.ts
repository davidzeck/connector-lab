// The lab's MCP server: the fixture tools of lib/fixtures/tools.ts over MCP. It answers statelessly, with one server
// and one transport per request, as AI Connect's web components example does; the Web Standard transport takes the
// Request of a Next.js route (app/api/mcp/route.ts) or of a test, and answers in JSON rather than an event stream.

import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import {
  WebStandardStreamableHTTPServerTransport,
} from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js';
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js';
import type { Tool } from '@modelcontextprotocol/sdk/types.js';
import { runTool, TOOL_DEFINITIONS } from '../fixtures/tools.ts';

// The lab's definitions in MCP's shape. Each schema is an object schema, which MCP's type spells as a literal.
const MCP_TOOLS: Tool[] = TOOL_DEFINITIONS.map(({ name, description, inputSchema }) => ({
  name,
  description,
  inputSchema: { ...inputSchema, type: 'object' },
}));

function labServer(): Server {
  const server = new Server({ name: 'connector-lab', version: '0.1.0' }, { capabilities: { tools: {} } });
  server.setRequestHandler(ListToolsRequestSchema, async () => ({ tools: MCP_TOOLS }));
  server.setRequestHandler(CallToolRequestSchema, async ({ params }) => {
    const answer = runTool(params.name, params.arguments ?? {});
    if ('error' in answer) {
      return { isError: true, content: [{ type: 'text', text: answer.error }] };
    }
    return { content: [{ type: 'text', text: answer.text }] };
  });
  return server;
}

// One request, start to end. A JSON answer is whole once the transport returns it, so the server can close then.
//
// Only POST carries requests. A GET would open an event stream and hold it open, which a stateless server does not
// offer and a serverless host pays for until it times out, and a DELETE would end a session the server never made:
// both get 405, which MCP's transport allows.
export async function handleMcp(request: Request): Promise<Response> {
  if (request.method !== 'POST') {
    return new Response(null, { status: 405, headers: { allow: 'POST' } });
  }
  const server = labServer();
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });
  try {
    await server.connect(transport);
    return await transport.handleRequest(request);
  } finally {
    await server.close();
  }
}
