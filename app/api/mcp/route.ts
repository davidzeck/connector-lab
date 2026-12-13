// The lab's MCP server at /api/mcp: the fixture tools, served by lib/mcp/server.ts. The page calls it from its own
// origin, so the route sends no CORS headers. Only POST is exported: the server is stateless and opens no event stream,
// so any other method gets 405, which MCP clients read as "no stream here".

import { handleMcp } from '../../../lib/mcp/server.ts';

export async function POST(request: Request): Promise<Response> {
  return handleMcp(request);
}
