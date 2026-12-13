// What the suite passes around: one recorded chat, a check, and its verdict. A verdict carries a reason from the
// fixed list in reasons.ts, the failure code AI Connect read, and a timing: never text the model wrote, so the record
// of a run can be shared as it is.

import type { ChatResponse, ChatStart, ToolSource, WalletFailureCode } from '@tensorpass/aiconnect';
import type { Reason } from './reasons.ts';
import type { RecordingSession } from './recorder.ts';

// One chat of a check, timed on the recorder's clock in milliseconds.
export interface RecordedChat {
  startedAt: number;
  endedAt?: number;
  // Who answered, as the wallet said before the first text.
  start?: ChatStart;
  // Each piece of text, with the time it came.
  pieces: { at: number; text: string }[];
  response?: ChatResponse;
  failure?: ChatFailure;
}

// A chat that failed: the status the wallet gave, which follows HTTP, and the failure code AI Connect read from it.
export interface ChatFailure {
  status?: number;
  code?: WalletFailureCode;
}

export type Status = 'pass' | 'fail' | 'n/a' | 'error';

export interface Verdict {
  status: Status;
  // Why the check did not pass. Absent on a pass.
  reason?: Reason;
  // The failure code of a chat that failed, when AI Connect named one.
  code?: WalletFailureCode;
  // The check's own timing, such as the time to the first piece of text.
  ms?: number;
}

export interface CheckContext {
  // The connected session, recording each chat the check makes.
  session: RecordingSession;
  // The lab's tools: its MCP server on the page, the fixtures themselves in the tests.
  tools: ToolSource;
  signal?: AbortSignal;
}

export interface Check {
  id: string;
  title: string;
  run(context: CheckContext): Promise<Verdict>;
}
