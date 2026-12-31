// Answers in strict JSON: a request can ask for its answer as JSON of a schema (`responseFormat`), which a site parses
// in place of reading prose. The question never says JSON, so only the format the request sets makes the answer JSON:
// prose shows the format did not reach the model, and JSON in a Markdown code block shows the model was asked for JSON
// in words, not held to it by the provider.

import type { Check, RecordedChat, Verdict } from '../types.ts';
import { elapsed, failedVerdict } from '../verdicts.ts';

const RATE_QUESTION = 'One US dollar buys 129 Kenyan shillings. Give the dollar\'s currency code and that rate.';

export const RATE_SCHEMA = {
  type: 'object',
  properties: {
    code: { type: 'string', description: 'The currency code, such as EUR.' },
    kesPerUnit: { type: 'number', description: 'Kenyan shillings for one unit of the currency.' },
  },
  required: ['code', 'kesPerUnit'],
  additionalProperties: false,
};

// The parsed answer, or undefined for text that is not JSON: JSON itself never parses to undefined.
function parsed(text: string): unknown {
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return undefined;
  }
}

// Exactly the schema's two fields, each of its type: a strict schema allows no other field.
function isRate(value: unknown): value is { code: string; kesPerUnit: number } {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false;
  }
  const { code, kesPerUnit } = value as Record<string, unknown>;
  return Object.keys(value).length === 2 && typeof code === 'string' && typeof kesPerUnit === 'number';
}

export function gradeJsonAnswer(chat: RecordedChat): Verdict {
  if (chat.failure) {
    return failedVerdict(chat.failure);
  }
  const text = chat.response?.message.content.trim() ?? '';
  if (text === '') {
    return { status: 'fail', reason: 'no-text' };
  }
  const answer = parsed(text);
  if (answer === undefined) {
    return { status: 'fail', reason: text.startsWith('```') ? 'fenced-json' : 'not-json' };
  }
  if (!isRate(answer)) {
    return { status: 'fail', reason: 'wrong-shape' };
  }
  if (answer.code !== 'USD' || answer.kesPerUnit !== 129) {
    return { status: 'fail', reason: 'wrong-values' };
  }
  return { status: 'pass', ms: elapsed([chat]) };
}

export const jsonAnswer: Check = {
  id: 'json-answer',
  title: 'Answers in strict JSON',
  async run({ session, signal }) {
    await session.chat({
      messages: [{ role: 'user', content: RATE_QUESTION }],
      options: { responseFormat: { type: 'json', name: 'rate', strict: true, schema: RATE_SCHEMA } },
      signal,
    }).catch(() => undefined); // The recording keeps the failure, which the grade reads.
    return gradeJsonAnswer(session.chats[0]);
  },
};
