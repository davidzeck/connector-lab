// Why a check did not pass, as short codes the record of a run can carry, and the sentence the page shows for each.
// A reason never quotes the model, so a shared record shares no part of the conversation.

export const REASONS = {
  'not-streamed': 'The whole answer came at the end, with no text while the model wrote it.',
  'one-piece': 'The text came in a single piece.',
  'no-text': 'The answer had no text.',
  'no-tool-call': 'The model answered without calling the tool.',
  'wrong-tool': 'The model called another tool.',
  'amount-as-text': 'The model wrote the amount as text, where the tool\'s schema asks for a number.',
  'wrong-arguments': 'The call\'s arguments were not the ones the question gives.',
  'tool-choice-ignored': 'The model did not call the tool the request named, and that tool only.',
  'missing-figure': 'The final answer did not state 15,480, the converted amount.',
  'loop-failed': 'The conversation stopped before the model answered.',
  'not-json': 'The answer was not JSON.',
  'fenced-json': 'The answer was wrapped in a Markdown code block, so it is not JSON as it stands.',
  'wrong-shape': 'The JSON did not match the schema the request gave.',
  'wrong-values': 'The JSON did not hold the code USD and the rate 129 the question gives.',
  'request-failed': 'The wallet or the provider failed the request.',
  'check-failed': 'The check itself failed. This is a fault of the lab, not of the account.',
  'cancelled': 'The run was stopped before this check ended.',
} as const;

export type Reason = keyof typeof REASONS;
