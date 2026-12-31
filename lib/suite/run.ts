// Runs the suite on a connected session: each check in turn, each with a recorder of its own, and the record of the
// run. Every chat asks for a capped answer length (answerCap.ts). The record names who answered and holds each
// verdict, never the conversation, so it can be shared as it is. A check that throws is the lab's own fault: it is
// marked and the run goes on.

import type { ProviderSession, ToolSource } from '@tensorpass/aiconnect';
import { CappedSession } from './answerCap.ts';
import { callsTool } from './checks/callsTool.ts';
import { jsonAnswer } from './checks/jsonAnswer.ts';
import { streams } from './checks/streams.ts';
import { toolChoice } from './checks/toolChoice.ts';
import { toolLoop } from './checks/toolLoop.ts';
import { RecordingSession } from './recorder.ts';
import type { Check, Verdict } from './types.ts';

// Raised when a check changes what it asks or how it grades, so records of different suites are not compared.
export const SUITE_VERSION = 3;
// The AI Connect release the lab runs on, which run.test.ts holds to the version in package.json.
export const SDK_VERSION = '0.1.30';

export const CHECKS: Check[] = [streams, callsTool, toolChoice, toolLoop, jsonAnswer];

export interface CheckResult extends Verdict {
  id: string;
  // Who answered the check's first chat, as the wallet said. Absent when no chat started.
  account?: string;
  model?: string;
}

export interface RunRecord {
  suite: number;
  sdk: string;
  // How the visitor connected: the wallet's host (extension, app or local) or the web account.
  host: string;
  // The day of the run, without the time.
  day: string;
  // The account that answered every check, Auto when it changed between checks.
  account: string;
  // The model the connection asked for, as its session names it, such as openrouter/free. A router answers with a
  // model of its own choice, so this stays beside the model that answered.
  asked: string;
  // The model that answered every check, Auto when it changed between checks.
  model: string;
  checks: CheckResult[];
}

export interface RunOptions {
  session: ProviderSession;
  tools: ToolSource;
  host: string;
  day: string;
  checks?: Check[];
  signal?: AbortSignal;
  now?: () => number;
  // Called as each check ends, so the page shows it at once.
  onResult?: (result: CheckResult) => void;
}

const CANCELLED: Verdict = { status: 'error', reason: 'cancelled' };
const CHECK_FAILED: Verdict = { status: 'error', reason: 'check-failed' };

async function runCheck(check: Check, options: RunOptions): Promise<CheckResult> {
  const session = new RecordingSession(new CappedSession(options.session), options.now);
  const verdict = await check.run({ session, tools: options.tools, signal: options.signal })
    .catch((): Verdict => CHECK_FAILED);
  const start = session.chats.find((chat) => chat.start)?.start;
  return {
    id: check.id,
    ...(options.signal?.aborted ? CANCELLED : verdict),
    ...(start ? { account: start.providerName, model: start.model } : {}),
  };
}

// The value every check agreed on, Auto when they differ, unknown when none said.
function agreed(values: (string | undefined)[]): string {
  const known = [...new Set(values.filter((value) => value !== undefined))];
  if (known.length === 0) {
    return 'unknown';
  }
  return known.length === 1 ? known[0] : 'Auto';
}

export async function runSuite(options: RunOptions): Promise<RunRecord> {
  const results: CheckResult[] = [];
  for (const check of options.checks ?? CHECKS) {
    if (options.signal?.aborted) {
      break;
    }
    const result = await runCheck(check, options);
    results.push(result);
    options.onResult?.(result);
  }
  return {
    suite: SUITE_VERSION,
    sdk: SDK_VERSION,
    host: options.host,
    day: options.day,
    account: agreed(results.map(({ account }) => account)),
    asked: options.session.model,
    model: agreed(results.map(({ model }) => model)),
    checks: results,
  };
}
