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
  'missing-figure': 'The final answer did not state 15,480, the converted amount.',
  'loop-failed': 'The conversation stopped before the model answered.',
  'request-failed': 'The wallet or the provider failed the request.',
  'check-failed': 'The check itself failed. This is a fault of the lab, not of the account.',
  'cancelled': 'The run was stopped before this check ended.',
} as const;

export type Reason = keyof typeof REASONS;
