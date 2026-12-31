// A session that caps the length of each answer it asks for, unless the chat sets its own. OpenRouter prices a request
// up front for the tokens its max_tokens allows, and for the model's longest answer when none is set, so an account
// whose small credit pays for each check many times over was refused as having no credit (tensorpass/aiconnect#1607),
// as the lab's tool checks most likely were on 13 December 2026. The checks ask for a few sentences or one tool call.
// On a credit of about $0.01, #1607 measured 2,863 tokens affordable on Claude Haiku 4.5 and 3,181 on GPT-5.4 mini,
// so the cap fits under both and still leaves a model that thinks before it answers room to do so.

import type { ChatRequest, ChatResponse, ProviderSession } from '@tensorpass/aiconnect';

export const ANSWER_TOKEN_CAP = 2048;

export class CappedSession implements ProviderSession {
  private readonly inner: ProviderSession;

  constructor(inner: ProviderSession) {
    this.inner = inner;
  }

  get providerId(): string {
    return this.inner.providerId;
  }

  get model(): string {
    return this.inner.model;
  }

  chat(request: ChatRequest): Promise<ChatResponse> {
    const maxTokens = request.options?.maxTokens ?? ANSWER_TOKEN_CAP;
    return this.inner.chat({ ...request, options: { ...request.options, maxTokens } });
  }
}
