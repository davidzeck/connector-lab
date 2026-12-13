// Calls a tool: offered the lab's currency converter and asked a question it answers, the model calls it with the
// arguments the question gives. Only the model's first answer is graded; running the tool and answering from its
// result is the tool loop's check (toolLoop.ts).

import { CONVERT_CURRENCY, CONVERT_CURRENCY_TOOL } from '../../fixtures/tools.ts';
import type { Check, RecordedChat, Verdict } from '../types.ts';
import { elapsed, failedVerdict } from '../verdicts.ts';

export const TOOL_SYSTEM = 'Use the tools you are given whenever they can answer the question.';
export const CONVERSION_QUESTION = 'How much is 120 US dollars in Kenyan shillings?';

export function gradeCallsTool(chat: RecordedChat): Verdict {
  if (chat.failure) {
    return failedVerdict(chat.failure);
  }
  const calls = chat.response?.message.toolCalls ?? [];
  const call = calls.find(({ name }) => name === CONVERT_CURRENCY);
  if (!call) {
    return { status: 'fail', reason: calls.length === 0 ? 'no-tool-call' : 'wrong-tool' };
  }
  const { amount, from, to } = call.arguments;
  // A number written as text is a fault of its own, common in models that are loose with JSON types.
  if (typeof amount === 'string' && Number(amount) === 120) {
    return { status: 'fail', reason: 'amount-as-text' };
  }
  if (amount !== 120 || from !== 'USD' || to !== 'KES') {
    return { status: 'fail', reason: 'wrong-arguments' };
  }
  return { status: 'pass', ms: elapsed([chat]) };
}

export const callsTool: Check = {
  id: 'calls-tool',
  title: 'Calls a tool',
  async run({ session, signal }) {
    await session.chat({
      messages: [
        { role: 'system', content: TOOL_SYSTEM },
        { role: 'user', content: CONVERSION_QUESTION },
      ],
      tools: [CONVERT_CURRENCY_TOOL],
      signal,
    }).catch(() => undefined); // The recording keeps the failure, which the grade reads.
    return gradeCallsTool(session.chats[0]);
  },
};
