// Calls the tool it is told to: a request can name the tool the model must call (`toolChoice`), as a site does for a
// step it relies on, and the provider's API then makes the model call it. The lab offers the converter and an order
// lookup, asks the currency question, and names the order lookup, which the question alone never leads to: a call to
// the converter or an answer in text shows the choice did not reach the model.

import type { ToolDefinition } from '@tensorpass/aiconnect';
import { CONVERT_CURRENCY_TOOL } from '../../fixtures/tools.ts';
import type { Check, RecordedChat, Verdict } from '../types.ts';
import { elapsed, failedVerdict } from '../verdicts.ts';
import { CONVERSION_QUESTION, TOOL_SYSTEM } from './callsTool.ts';

export const LOOKUP_ORDER = 'lookup_order';

// Offered only to be named: the check grades the call and never runs it, so the lab's MCP server does not list it.
export const LOOKUP_ORDER_TOOL: ToolDefinition = {
  name: LOOKUP_ORDER,
  description: 'Finds an order of the bookshop by its number and returns its status.',
  inputSchema: {
    type: 'object',
    properties: { orderId: { type: 'string', description: 'The order number, such as A-1042.' } },
    required: ['orderId'],
    additionalProperties: false,
  },
};

// A named choice allows that tool only, so every call must be to it.
export function gradeToolChoice(chat: RecordedChat): Verdict {
  if (chat.failure) {
    return failedVerdict(chat.failure);
  }
  const calls = chat.response?.message.toolCalls ?? [];
  if (calls.length === 0 || calls.some(({ name }) => name !== LOOKUP_ORDER)) {
    return { status: 'fail', reason: 'tool-choice-ignored' };
  }
  return { status: 'pass', ms: elapsed([chat]) };
}

export const toolChoice: Check = {
  id: 'tool-choice',
  title: 'Calls the tool it is told to',
  async run({ session, signal }) {
    await session.chat({
      messages: [
        { role: 'system', content: TOOL_SYSTEM },
        { role: 'user', content: CONVERSION_QUESTION },
      ],
      tools: [CONVERT_CURRENCY_TOOL, LOOKUP_ORDER_TOOL],
      options: { toolChoice: { name: LOOKUP_ORDER } },
      signal,
    }).catch(() => undefined); // The recording keeps the failure, which the grade reads.
    return gradeToolChoice(session.chats[0]);
  },
};
