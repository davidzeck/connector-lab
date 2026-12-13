// The lab's tools and their fixed data. Each tool answers the same way every time, so a check knows the right answer
// before it asks the model: the currency tool converts at fixed rates, never live ones. The MCP server
// (lib/mcp/server.ts) lists these definitions, and the checks offer the same ones to the model.

import type { ToolDefinition } from '@tensorpass/aiconnect';

// What a tool gives back: the text the model reads, or why it refused the arguments.
export type ToolAnswer = { text: string } | { error: string };

interface LabTool {
  definition: ToolDefinition;
  run: (args: Record<string, unknown>) => ToolAnswer;
}

export const CONVERT_CURRENCY = 'convert_currency';

// Kenyan shillings for one unit of each currency. Fixed on purpose: 120 USD is always 15,480 KES, the figure the tool
// loop check looks for in the answer.
const KES_PER_UNIT: Readonly<Record<string, number>> = { USD: 129, EUR: 140, GBP: 165, KES: 1 };
const CURRENCIES = Object.keys(KES_PER_UNIT);

// Own keys only: `in` would also accept the names an object inherits, such as `toString`.
function isCurrency(value: unknown): value is string {
  return typeof value === 'string' && Object.hasOwn(KES_PER_UNIT, value);
}

export const CONVERT_CURRENCY_TOOL: ToolDefinition = {
  name: CONVERT_CURRENCY,
  description: 'Converts an amount of money from one currency to another at fixed rates, and returns the result as '
    + 'JSON.',
  inputSchema: {
    type: 'object',
    properties: {
      amount: { type: 'number', description: 'How much money to convert, such as 120.' },
      from: { type: 'string', enum: CURRENCIES, description: 'The currency code of the amount, such as USD.' },
      to: { type: 'string', enum: CURRENCIES, description: 'The currency code to convert to, such as KES.' },
    },
    required: ['amount', 'from', 'to'],
    additionalProperties: false,
  },
};

// The amount must come as a number, as the schema says: a model that writes "120" fails the call, which the tool
// call check reports.
export function convertCurrency(args: Record<string, unknown>): ToolAnswer {
  const { amount, from, to } = args;
  if (typeof amount !== 'number' || !Number.isFinite(amount) || amount < 0) {
    return { error: 'amount must be a number of 0 or more' };
  }
  if (!isCurrency(from) || !isCurrency(to)) {
    return { error: `from and to must each be one of ${CURRENCIES.join(', ')}` };
  }
  // Rounded to the cent, as money is written.
  const converted = Math.round((amount * KES_PER_UNIT[from] / KES_PER_UNIT[to]) * 100) / 100;
  return { text: JSON.stringify({ amount, from, to, converted }) };
}

const LAB_TOOLS: LabTool[] = [{ definition: CONVERT_CURRENCY_TOOL, run: convertCurrency }];

export const TOOL_DEFINITIONS: ToolDefinition[] = LAB_TOOLS.map((tool) => tool.definition);

// Runs the tool of that name. An unknown name gets an answer that does not repeat it, since a model wrote it.
export function runTool(name: string, args: Record<string, unknown>): ToolAnswer {
  const tool = LAB_TOOLS.find((candidate) => candidate.definition.name === name);
  return tool ? tool.run(args) : { error: 'There is no tool of that name' };
}
