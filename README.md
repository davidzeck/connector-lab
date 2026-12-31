# Connector Lab

**Try it: https://connector-lab.vercel.app** (an OpenRouter account with no credit: add `?openrouter=openrouter/free`)

Connector Lab is a web page built on [AI Connect](https://github.com/tensorpass/aiconnect). A visitor connects their
own AI account, through AI Wallet or signed in on the page, and runs a short suite of checks on it. Each check tests one
thing a site's AI features rely on: does the answer stream, does the model call a tool with the right arguments, does
it call the tool the request names, does it answer from the tool's result, and does it answer in the JSON the request
asks for.

Every check is graded by a fixed rule, never by another model. The tool checks know their right answer in advance,
because the lab's own MCP server returns fixed data: its currency tool always converts at 129 shillings to the dollar,
so 120 US dollars is always 15,480 Kenyan shillings.

## Why

AI Connect lets a site answer with the AI account each visitor already has. Behind that promise, every provider has its
own API, its own streaming format and its own handling of tool calls, and providers change them. A site that offers its
tools to the model needs to know whether, on a given account and model, the tool call arrives, the tool's result goes
back, and the answer streams. The lab measures that on real accounts, and the record of a run holds verdicts and
timings only, so it can be shared.

## The checks (suite 3)

| Check | What the lab asks | Passes when |
| --- | --- | --- |
| Streams the answer | A summary of a fixed paragraph in a few sentences | The text arrives in 2 pieces or more. The time to the first piece is kept. |
| Calls a tool | "How much is 120 US dollars in Kenyan shillings?", with `convert_currency` offered | One call with `amount: 120` as a number, `from: 'USD'` and `to: 'KES'` |
| Calls the tool it is told to | The same question, with the converter and an order lookup offered, and `toolChoice` naming the order lookup | Every call is to the order lookup, which the question alone never leads to |
| Finishes a tool loop | The same question, through AI Connect's `runConversation` and the lab's MCP server | The final answer states 15,480 (separators are ignored) |
| Answers in strict JSON | "One US dollar buys 129 Kenyan shillings…", with `responseFormat` giving a schema and `strict: true`; the question never says JSON | The answer is bare JSON with exactly `code: 'USD'` and `kesPerUnit: 129`. Prose, a Markdown code block, another field and another value each fail with their own reason. |

A check reads `✔` when it passes and `✖` when the account answered wrongly, with the reason. When the account or its
provider refuses the request, for example for lack of credit, the check reads `!` with AI Connect's failure code: the
account could not be tested, which is not the same as failing.

Each chat asks for 2,048 tokens at most. OpenRouter prices a request up front for the tokens its `max_tokens` allows,
and for the model's longest answer when none is set, so without a cap a small credit reads as no credit at all
([tensorpass/aiconnect#1607](https://github.com/tensorpass/aiconnect/issues/1607)).

## First runs

| Day | Connection | Asked for | Answered by | Streams | Calls a tool | Told-to tool | Tool loop | Strict JSON |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 31 Dec 2026 | AI Wallet (Chrome extension), ChatGPT | `gpt-6-luna` | `gpt-6-luna` | ✔ 2.7 s to first piece | ✔ 1.6 s | ✔ 3.2 s | ✔ 3.5 s | ✔ 1.5 s |
| 31 Dec 2026 | OpenRouter, signed in on the page | `openrouter/free` | `particle-1:free`, `nemotron-3.5-lightning:free`, `intellect-4:free`, `nemotron-3.5-super-vl:free` | ✔ 2.4 s to first piece | ✔ 3.6 s | ✔ 1.5 s | ✔ 9.7 s | ✔ 3.5 s |

Both runs used suite 3 and AI Connect 0.1.30, on the live page.

What the runs showed along the way:

- An OpenRouter account with no credit is refused on every question with the SDK's default model, `openrouter/auto`.
  OpenRouter's free models answer it: open the lab with `?openrouter=openrouter/free`, or with any model id, such as
  `?openrouter=z-ai/glm-5.3:free`.
- `openrouter/free` picks a model for each question: the run above went to four models over five questions. To test
  one model, name it in the address.
- AI Connect asks OpenRouter for a named tool and a strict JSON answer without asking it to route only to models that
  support them. In the run above, each model the free router picked honoured both.
- ChatGPT connects through AI Wallet only once "Enable device code sign-in" is on in ChatGPT's Security settings
  ([tensorpass/aiconnect#660](https://github.com/tensorpass/aiconnect/issues/660)).

## How it works

```text
the visitor's browser
  Connector Lab page ── AI Connect ──► AI Wallet, or OpenRouter signed in on the page ──► the visitor's AI account
        │
        └── McpToolSource ──► /api/mcp, the lab's MCP server (fixed data)
```

- [app/Lab.tsx](app/Lab.tsx): the page. It connects with AI Connect's React `ConnectButton`, offers the lab's tools to
  the model through `McpToolSource`, and shows one line per check as it ends.
- [app/api/mcp/route.ts](app/api/mcp/route.ts) and [lib/mcp/server.ts](lib/mcp/server.ts): the lab's MCP server,
  stateless Streamable HTTP with JSON responses, one server per request. Its tools are in
  [lib/fixtures/tools.ts](lib/fixtures/tools.ts).
- [lib/suite/recorder.ts](lib/suite/recorder.ts): wraps the connected session and records each chat: who answered,
  each piece of text with its time, the response and AI Connect's failure code.
- [lib/suite/answerCap.ts](lib/suite/answerCap.ts): caps the length of each answer the lab asks for.
- [lib/suite/checks/](lib/suite/checks): one file per check. A check's grade is a plain function of its recordings, so
  the tests run every check on a scripted account ([lib/suite/testing/fakeSession.ts](lib/suite/testing/fakeSession.ts))
  with no wallet and no model.
- [lib/suite/run.ts](lib/suite/run.ts): runs the checks in turn and builds the record of the run.

## The record of a run

The OpenRouter run above, as the page gave it:

```json
{
  "suite": 3,
  "sdk": "0.1.30",
  "host": "openrouter",
  "day": "2026-12-31",
  "account": "OpenRouter",
  "asked": "openrouter/free",
  "model": "Auto",
  "checks": [
    { "id": "streams", "status": "pass", "ms": 2394, "account": "OpenRouter", "model": "particle-ai/particle-1:free" },
    { "id": "calls-tool", "status": "pass", "ms": 3575, "account": "OpenRouter",
      "model": "nvidia/nemotron-3.5-lightning:free" },
    { "id": "tool-choice", "status": "pass", "ms": 1479, "account": "OpenRouter",
      "model": "prime-intellect/intellect-4:free" },
    { "id": "tool-loop", "status": "pass", "ms": 9723, "account": "OpenRouter",
      "model": "nvidia/nemotron-3.5-lightning:free" },
    { "id": "json-answer", "status": "pass", "ms": 3474, "account": "OpenRouter",
      "model": "nvidia/nemotron-3.5-super-vl:free" }
  ]
}
```

`asked` is the model the connection asked for, and `model` the model that answered every check, or `Auto` when it
changed between checks, as it did here. A test holds the record to its list of fields and checks
that no text of the conversation reaches it.

## Run it

Node.js 22.18 or later.

```bash
npm ci
npm run dev
```

Open http://localhost:3000, connect your AI account, and press Run the checks. The checks count against your account's
limits. Your questions and answers pass only between the page and your AI account; the lab's server sees only the calls
to its test tools.

The commands the lab is checked with:

```bash
npm audit --audit-level=high
npm run lint
npm run typecheck
npm run build
npm test
```

## Add a check

1. Write it in `lib/suite/checks/` as a `Check`: an `id`, a `title` and a `run` that asks through the recording session
   it is given and returns a verdict.
2. Grade from the recordings with a plain function, and give each way it can fail a reason in
   [lib/suite/reasons.ts](lib/suite/reasons.ts).
3. Test the grade with the scripted account, on a pass and on each failure.
4. Add it to `CHECKS` in [lib/suite/run.ts](lib/suite/run.ts) and raise `SUITE_VERSION`, so records of different
   suites are not compared.

Checks planned next: one call at a time, an image a tool returns, Stop, the answer length limit, and prompt injection
planted in a tool's result.

## Licence and credits

Apache License 2.0, in [LICENSE](LICENSE). Built on AI Connect by TensorPass (Apache 2.0), the MCP TypeScript SDK
(MIT), Next.js (MIT) and React (MIT).

Claude Opus 5.5, in Claude Code, wrote most of the code, the tests and this README with Ezekiel David Olubandwa, who
directed the work and made the runs reported above.
