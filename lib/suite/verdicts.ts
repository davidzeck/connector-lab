// Verdicts and readings the checks share: a chat that failed, and the time a chat took.

import type { ChatFailure, RecordedChat, Verdict } from './types.ts';

export function failedVerdict(failure: ChatFailure): Verdict {
  return { status: 'error', reason: 'request-failed', ...(failure.code ? { code: failure.code } : {}) };
}

// From the first chat's start to the last chat's end, in whole milliseconds.
export function elapsed(chats: RecordedChat[]): number | undefined {
  const first = chats.at(0);
  const last = chats.at(-1);
  if (!first || last?.endedAt === undefined) {
    return undefined;
  }
  return Math.round(last.endedAt - first.startedAt);
}
