// A scripted account for the tests, in place of the wallet: it answers the lab's questions like a well behaved account,
// or with one fault chosen by the test. It reads only the shape of the request: whether the converter is offered and
// whether the last message is the converter's result.

import { toolError } from '@tensorpass/aiconnect';
import type { ChatRequest, ChatResponse, ProviderSession, ToolSource } from '@tensorpass/aiconnect';
import { CONVERT_CURRENCY, runTool, TOOL_DEFINITIONS } from '../../fixtures/tools.ts';

export interface FakeAccount {
  providerName: string;
  model: string;
  // How the text reaches the page: in many pieces, in one, or only in the result.
  stream: 'pieces' | 'one' | 'none';
  // The converter's arguments the account writes, or null for an account that never calls a tool.
  toolArguments: Record<string, unknown> | null;
  // The answer once the converter's result is read.
  finalText: string;
}

export const WELL_BEHAVED: FakeAccount = {
  providerName: 'Fake',
  model: 'fake-1',
  stream: 'pieces',
  toolArguments: { amount: 120, from: 'USD', to: 'KES' },
  finalText: '120 US dollars is 15,480 Kenyan shillings.',
};

const SUMMARY = 'Answers stream in pieces. Readers start early. Without pieces they wait.';

function streamText(request: ChatRequest, text: string, stream: FakeAccount['stream']): void {
  const pieces = { pieces: text.split(/(?<= )/), one: [text], none: [] }[stream];
  for (const piece of pieces) {
    request.onText?.(piece);
  }
}

export function fakeSession(account: Partial<FakeAccount> = {}): ProviderSession {
  const { providerName, model, stream, toolArguments, finalText } = { ...WELL_BEHAVED, ...account };
  return {
    providerId: 'fake',
    model,
    async chat(request: ChatRequest): Promise<ChatResponse> {
      request.onStart?.({ providerName, model });
      const last = request.messages.at(-1);
      const offered = request.tools?.some(({ name }) => name === CONVERT_CURRENCY) ?? false;
      if (offered && toolArguments && last?.role === 'user') {
        const call = { id: 'call-1', name: CONVERT_CURRENCY, arguments: toolArguments };
        return { message: { role: 'assistant', content: '', toolCalls: [call] }, finishReason: 'toolCalls', model };
      }
      const text = last?.role === 'tool' ? finalText : SUMMARY;
      streamText(request, text, stream);
      return { message: { role: 'assistant', content: text }, finishReason: 'stop', model };
    },
  };
}

// The lab's tools without the MCP server, answering as McpToolSource does: a refused call reads as a tool error.
export const fixtureTools: ToolSource = {
  async listTools() {
    return TOOL_DEFINITIONS;
  },
  async callTool(name, args) {
    const answer = runTool(name, args);
    return 'error' in answer ? toolError(answer.error) : answer.text;
  },
};

// A clock that moves on by `step` milliseconds at each reading, so timings in the tests are exact.
export function steppingClock(step: number): () => number {
  let time = 0;
  return () => {
    time += step;
    return time;
  };
}
