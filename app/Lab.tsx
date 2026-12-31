'use client';
// The lab's page: the visitor connects their own AI with AI Connect, runs the suite on it, and reads one line per
// check as it ends. The record of the run, shown at the end, holds verdicts and timings only.

import { useRef, useState } from 'react';
import { AiConnect, McpToolSource } from '@tensorpass/aiconnect';
import type { ConnectedState } from '@tensorpass/aiconnect';
import { AiConnectProvider, ConnectButton, useAiConnect } from '@tensorpass/aiconnect-react';
import '@tensorpass/aiconnect-react/styles.css';
import { openRouterModelOf } from '../lib/openRouterModel.ts';
import { REASONS } from '../lib/suite/reasons.ts';
import { CHECKS, runSuite } from '../lib/suite/run.ts';
import type { CheckResult, RunRecord } from '../lib/suite/run.ts';

// The page renders only in the browser (page.tsx), so the address is there to read.
const openRouterModel = openRouterModelOf(window.location.search);
const client = new AiConnect(openRouterModel ? { openRouterModel } : {});
const tools = new McpToolSource('/api/mcp', 'connector-lab');

const MARKS: Record<CheckResult['status'], string> = { pass: '✔', fail: '✖', 'n/a': '–', error: '!' };

function CheckRow({ title, result, running }: { title: string; result?: CheckResult; running: boolean }) {
  if (!result) {
    return <li className="check pending"><span className="mark">{running ? '…' : '·'}</span>{title}</li>;
  }
  return (
    <li className={`check ${result.status.replace('/', '')}`}>
      <span className="mark" aria-label={result.status}>{MARKS[result.status]}</span>
      {title}
      {result.ms === undefined ? null : <span className="ms">{result.ms} ms</span>}
      {result.reason
        ? <p className="reason">{REASONS[result.reason]}{result.code ? ` (${result.code})` : ''}</p>
        : null}
    </li>
  );
}

function Runner({ state, host }: { state: ConnectedState; host: string }) {
  const [results, setResults] = useState<CheckResult[]>([]);
  const [record, setRecord] = useState<RunRecord | null>(null);
  const [running, setRunning] = useState(false);
  const stop = useRef<AbortController | null>(null);

  const run = async () => {
    stop.current = new AbortController();
    setResults([]);
    setRecord(null);
    setRunning(true);
    try {
      setRecord(await runSuite({
        session: state.session,
        tools,
        host,
        day: new Date().toISOString().slice(0, 10),
        signal: stop.current.signal,
        onResult: (result) => setResults((previous) => [...previous, result]),
      }));
    } finally {
      setRunning(false);
    }
  };

  return (
    <section>
      <p className="account">
        Connected: <strong>{state.providerName}</strong>{state.model ? ` · ${state.model}` : ''}
      </p>
      {running
        ? <button type="button" onClick={() => stop.current?.abort()}>Stop</button>
        : <button type="button" onClick={() => void run()}>Run the checks</button>}
      <ol className="checks" aria-live="polite">
        {CHECKS.map((check) => (
          <CheckRow key={check.id} title={check.title} running={running}
            result={results.find(({ id }) => id === check.id)} />
        ))}
      </ol>
      {record
        ? <details><summary>The record of this run</summary><pre>{JSON.stringify(record, null, 2)}</pre></details>
        : null}
    </section>
  );
}

function LabBody() {
  const { state } = useAiConnect();
  if (state.status !== 'connected') {
    return <section><ConnectButton /></section>;
  }
  return <Runner state={state} host={state.account ?? client.walletHost ?? 'unknown'} />;
}

export default function Lab() {
  return (
    <AiConnectProvider client={client} locale="en">
      <main className="lab">
        <h1>Connector Lab</h1>
        <p>
          Connect your own AI account, then run a few short checks on it: does it stream, call a tool with the right
          arguments, call the tool it is told to, answer from the tool&apos;s result, and answer in strict JSON? Each
          check asks a question whose right answer the lab already knows.
        </p>
        <p className="note">
          The checks run on your account and count against its limits. Your questions and answers pass only between
          this page and your AI account; the lab&apos;s server sees only the calls to its test tools.
        </p>
        <LabBody />
      </main>
    </AiConnectProvider>
  );
}
