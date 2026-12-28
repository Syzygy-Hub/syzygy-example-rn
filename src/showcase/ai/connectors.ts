/**
 * The network connectors, each answered by a made-up reply inside the app. No
 * request leaves the device and no key is used.
 */
import { ClaudeProvider, CustomLLMProvider, OpenAICompatibleProvider } from 'syzygy-ai-rn';
import type { HttpTransport, LLMProvider, LLMResponse } from 'syzygy-ai-rn';

/** Answers each request with `complete`, or with the `stream` lines when a stream is asked. */
function madeUpServer(complete: object | string, stream: string[]): HttpTransport {
  return {
    send(request, handlers) {
      const streaming = request.headers.accept === 'text/event-stream';
      const timer = setTimeout(() => {
        handlers.onHead(200, {});
        if (streaming) stream.forEach((line) => handlers.onText(`${line}\n\n`));
        else handlers.onText(typeof complete === 'string' ? complete : JSON.stringify(complete));
        handlers.onComplete();
      }, 0);
      return () => clearTimeout(timer);
    },
  };
}

const data = (value: object): string => `data: ${JSON.stringify(value)}`;

export function openAIStyle(): LLMProvider {
  const text = 'Hello from a made-up OpenAI-style server.';
  return new OpenAICompatibleProvider({
    baseUrl: 'https://made-up.example/v1',
    transport: madeUpServer({ choices: [{ message: { content: text }, finish_reason: 'stop' }] }, [
      data({ choices: [{ delta: { content: text }, finish_reason: 'stop' }] }),
      'data: [DONE]',
    ]),
  });
}

export function claude(): LLMProvider {
  const text = 'Hello from a made-up Claude server.';
  return new ClaudeProvider({
    apiKey: async () => null,
    transport: madeUpServer({ content: [{ type: 'text', text }], stop_reason: 'end_turn' }, [
      data({ type: 'content_block_start', index: 0, content_block: { type: 'text', text: '' } }),
      data({ type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text } }),
      data({ type: 'message_delta', delta: { stop_reason: 'end_turn' } }),
      data({ type: 'message_stop' }),
    ]),
  });
}

const reply = (content: string): LLMResponse => ({
  content,
  parts: [{ type: 'text', text: content }],
  toolCalls: [],
  finishReason: 'stop',
});

/** A server of its own kind: plain text, or one `say:` line per piece and then `end`. */
export function custom(): LLMProvider {
  const text = 'Hello from a made-up custom server.';
  const transport = madeUpServer(text, [`say:${text}`, 'end']);
  return new CustomLLMProvider(
    {
      buildRequest: (request, { stream }) => ({
        url: 'https://made-up.example/generate',
        headers: { accept: stream ? 'text/event-stream' : 'text/plain' },
        body: JSON.stringify({ prompt: request.messages.map((m) => m.text).join('\n') }),
      }),
      parseResponse: reply,
      streamReader: () => {
        let said = '';
        return (line) => {
          if (line === 'end') return [{ type: 'done', response: reply(said) }];
          if (!line.startsWith('say:')) return [];
          said += line.slice(4);
          return [{ type: 'textDelta', text: line.slice(4) }];
        };
      },
    },
    { transport },
  );
}
