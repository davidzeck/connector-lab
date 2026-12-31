// The OpenRouter model the page asks for, read from its address as ?openrouter=<model id>. The free router
// openrouter/free and the models whose id ends in :free answer an account with no credit, which the SDK's default,
// openrouter/auto, refuses. Only the characters of a model id pass, so the address hands the SDK nothing else.

const MODEL_ID = /^[\w.~-]+\/[\w.:~-]+$/;

export function openRouterModelOf(search: string): string | undefined {
  const model = new URLSearchParams(search).get('openrouter');
  return model !== null && MODEL_ID.test(model) ? model : undefined;
}
