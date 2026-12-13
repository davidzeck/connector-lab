// Finishes a tool loop: the model calls the converter, reads its result and answers with the converted amount. The
// check runs through AI Connect's own loop (runConversation) and the lab's tools, the path a site's chat takes, so a
// pass means the account carries a tool call there and the result back.

import { finalAnswer, runConversation } from '@tensorpass/aiconnect';
import type { ChatMessage } from '@tensorpass/aiconnect';
import { CONVERT_CURRENCY } from '../../fixtures/tools.ts';
import type { Check, RecordedChat, Verdict } from '../types.ts';
import { elapsed, failedVerdict } from '../verdicts.ts';
import { CONVERSION_QUESTION, TOOL_SYSTEM } from './callsTool.ts';

// The converted amount in digits. Separators are dropped before the answer is read, so 15,480, 15 480 and 15480.00
// all hold it.
const FIGURE = '15480';
const SEPARATORS = /[\s,.'’]/g;

// `gained` is what the conversation added, or null when the loop stopped with an error.
export function gradeToolLoop(gained: ChatMessage[] | null, chats: RecordedChat[]): Verdict {
  const failure = chats.find((chat) => chat.failure)?.failure;
  if (failure) {
    return failedVerdict(failure);
  }
  if (!gained) {
    return { status: 'error', reason: 'loop-failed' };
  }
  const called = gained.some((message) => message.role === 'assistant'
    && message.toolCalls?.some(({ name }) => name === CONVERT_CURRENCY));
  if (!called) {
    return { status: 'fail', reason: 'no-tool-call' };
  }
  const answer = finalAnswer(gained)?.content ?? '';
  if (!answer.replace(SEPARATORS, '').includes(FIGURE)) {
    return { status: 'fail', reason: 'missing-figure' };
  }
  return { status: 'pass', ms: elapsed(chats) };
}

export const toolLoop: Check = {
  id: 'tool-loop',
  title: 'Finishes a tool loop',
  async run({ session, tools, signal }) {
    let gained: ChatMessage[] | null = null;
    try {
      gained = await runConversation({
        session,
        tools,
        signal,
        // One step to call the tool, one to answer, and one to spare for a call the tool refused.
        maxSteps: 3,
        messages: [
          { role: 'system', content: TOOL_SYSTEM },
          { role: 'user', content: CONVERSION_QUESTION },
        ],
      });
    } catch {
      // The recorded chats keep the wallet's failure, when it was one; the grade reads them.
    }
    return gradeToolLoop(gained, session.chats);
  },
};
