// A session that records each chat it passes on: when it started and ended, who answered, each piece of text with the
// time it came, and the response or the failure. The checks grade these recordings; the record of a run keeps only
// their verdicts. The clock is passed in, so the tests give times of their own.

import { failureCodeOf } from '@tensorpass/aiconnect';
import type { ChatRequest, ChatResponse, ProviderSession } from '@tensorpass/aiconnect';
import type { ChatFailure, RecordedChat } from './types.ts';

// What a failed chat's error says about itself, read as fields since it may come from the wallet's own copy of
// WalletRequestError.
function failureOf(error: unknown): ChatFailure {
  const status = (error as { status?: unknown } | null)?.status;
  const code = failureCodeOf(error);
  return { ...(typeof status === 'number' ? { status } : {}), ...(code ? { code } : {}) };
}

export class RecordingSession implements ProviderSession {
  readonly chats: RecordedChat[] = [];
  private readonly inner: ProviderSession;
  private readonly now: () => number;

  constructor(inner: ProviderSession, now: () => number = () => performance.now()) {
    this.inner = inner;
    this.now = now;
  }

  get providerId(): string {
    return this.inner.providerId;
  }

  get model(): string {
    return this.inner.model;
  }

  // Passes the request on with hooks that record, and still calls the caller's own hooks.
  async chat(request: ChatRequest): Promise<ChatResponse> {
    const chat: RecordedChat = { startedAt: this.now(), pieces: [] };
    this.chats.push(chat);
    try {
      chat.response = await this.inner.chat({
        ...request,
        onStart: (start) => {
          chat.start = start;
          request.onStart?.(start);
        },
        onText: (text) => {
          chat.pieces.push({ at: this.now(), text });
          request.onText?.(text);
        },
      });
      return chat.response;
    } catch (error) {
      chat.failure = failureOf(error);
      throw error;
    } finally {
      chat.endedAt = this.now();
    }
  }
}
