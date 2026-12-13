// Streams: the answer reaches the page in pieces while the model writes it. A site's chat shows the text as it comes,
// so an account that holds the whole answer until the end makes every answer feel slow. The timing kept is the time
// to the first piece.

import type { Check, RecordedChat, Verdict } from '../types.ts';
import { failedVerdict } from '../verdicts.ts';

// A fixed paragraph whose summary takes a few sentences, so a streaming account sends it in many pieces.
const PARAGRAPH = 'A chat on a website shows each answer while the model writes it. The text arrives in small pieces, '
  + 'often a few words at a time, and the page adds each piece as it comes. A reader can start reading before the '
  + 'answer is finished, and can stop it early when it goes the wrong way. When the pieces do not arrive, the reader '
  + 'sees nothing until the whole answer is ready, which can take many seconds.';

export function gradeStreams(chat: RecordedChat): Verdict {
  if (chat.failure) {
    return failedVerdict(chat.failure);
  }
  const pieces = chat.pieces.filter(({ text }) => text.length > 0);
  if (pieces.length === 0) {
    return { status: 'fail', reason: chat.response?.message.content ? 'not-streamed' : 'no-text' };
  }
  const ms = Math.round(pieces[0].at - chat.startedAt);
  return pieces.length > 1 ? { status: 'pass', ms } : { status: 'fail', reason: 'one-piece', ms };
}

export const streams: Check = {
  id: 'streams',
  title: 'Streams the answer',
  async run({ session, signal }) {
    await session.chat({
      messages: [
        { role: 'system', content: 'Answer in plain sentences.' },
        { role: 'user', content: `Summarise this paragraph in three sentences.\n\n${PARAGRAPH}` },
      ],
      signal,
    }).catch(() => undefined); // The recording keeps the failure, which the grade reads.
    return gradeStreams(session.chats[0]);
  },
};
