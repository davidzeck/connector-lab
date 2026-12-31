// A scripted account for the tests, in place of the wallet: it answers the lab's questions like a well behaved account,
// or with one fault chosen by the test. It reads only the shape of the request: whether the converter is offered, which
// tool the request names, whether it asks for JSON, and whether the last message is the converter's result.

import { toolError } from '@tensorpass/aiconnect';
import type { ChatRequest, ChatResponse, ProviderSession, ToolCall, ToolSource } from '@tensorpass/aiconnect';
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
  // Whether the account calls the tool a request names in `toolChoice`, as the provider's API makes the model do.
  followsToolChoice: boolean;
  // The text the account writes when the request asks for a JSON answer.
  jsonText: string;
}

export const WELL_BEHAVED: FakeAccount = {
  providerName: 'Fake',
  model: 'fake-1',
  stream: 'pieces',
  toolArguments: { amount: 120, from: 'USD', to: 'KES' },
  finalText: '120 US dollars is 15,480 Kenyan shillings.',
  followsToolChoice: true,
  jsonText: '{"code":"USD","kesPerUnit":129}',
};

const SUMMARY = 'Answers stream in pieces. Readers start early. Without pieces they wait.';

function streamText(request: ChatRequest, text: string, stream: FakeAccount['stream']): void {
  const pieces = { pieces: text.split(/(?<= )/), one: [text], none: [] }[stream];
  for (const piece of pieces) {
    request.onText?.(piece);
  }
}

// The call the account makes to a question, or null when it answers in text: the tool the request names when the
// account follows the choice, else the converter when it is offered.
function callOf(request: ChatRequest, account: FakeAccount): ToolCall | null {
  const offered = (name: string) => request.tools?.some((tool) => tool.name === name) ?? false;
  const choice = request.options?.toolChoice;
  if (typeof choice === 'object' && account.followsToolChoice && offered(choice.name)) {
    return { id: 'call-1', name: choice.name, arguments: {} };
  }
  if (offered(CONVERT_CURRENCY) && account.toolArguments) {
    return { id: 'call-1', name: CONVERT_CURRENCY, arguments: account.toolArguments };
  }
  return null;
}

export function fakeSession(account: Partial<FakeAccount> = {}): ProviderSession {
  const scripted = { ...WELL_BEHAVED, ...account };
  const { providerName, model, stream, finalText, jsonText } = scripted;
  return {
    providerId: 'fake',
    model,
    async chat(request: ChatRequest): Promise<ChatResponse> {
      request.onStart?.({ providerName, model });
      const last = request.messages.at(-1);
      const call = last?.role === 'user' ? callOf(request, scripted) : null;
      if (call) {
        return { message: { role: 'assistant', content: '', toolCalls: [call] }, finishReason: 'toolCalls', model };
      }
      const answer = request.options?.responseFormat ? jsonText : SUMMARY;
      const text = last?.role === 'tool' ? finalText : answer;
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
