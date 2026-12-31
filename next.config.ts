// Next.js settings for the lab. The page and its MCP server share one origin, so the MCP route needs no CORS.
// `next dev` would otherwise write an AGENTS.md of its own into the repository at each start.
import type { NextConfig } from 'next';

const config: NextConfig = {
  reactStrictMode: true,
  agentRules: false,
  experimental: { agentUpgrade: false },
};

export default config;
