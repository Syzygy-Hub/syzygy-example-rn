/** A fake OpenAI-compatible server: streams a fixed answer, one word at a time. */
import type { HttpTransport } from 'syzygy-ai-rn';

export const FAKE_ANSWER =
  'This answer is streamed by an in-app fake server, one word at a time, ' +
  'through the real OpenAI-compatible provider. No key and no network are needed.';

const event = (payload: object): string => `data: ${JSON.stringify(payload)}\n\n`;

export function createFakeChatTransport(intervalMs = 120): HttpTransport {
  return {
    send(_request, handlers) {
      const words = FAKE_ANSWER.split(/(?<= )/);
      let index = 0;
      let headSent = false;
      const timer = setInterval(() => {
        if (!headSent) {
          headSent = true;
          handlers.onHead(200, { 'content-type': 'text/event-stream' });
        }
        if (index < words.length) {
          handlers.onText(event({ choices: [{ delta: { content: words[index++] } }] }));
          return;
        }
        clearInterval(timer);
        handlers.onText(event({ choices: [{ delta: {}, finish_reason: 'stop' }] }));
        handlers.onText('data: [DONE]\n\n');
        handlers.onComplete();
      }, intervalMs);
      return () => clearInterval(timer);
    },
  };
}
