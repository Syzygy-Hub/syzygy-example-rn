/**
 * A template for a service that no built-in provider covers. Copy it and change
 * the request and the two readers to what your service expects. It sends no tools.
 *
 * - Request: `POST` with `{"model","messages":[{"role","content"}],"stream"}`.
 * - Reply: `{"text"}`. Streamed: lines of `data: {"text"}`, then `data: [DONE]`.
 */
import { AIError, JSONValue } from 'syzygy-ai-rn';
import type { CustomProviderSpec, LLMResponse } from 'syzygy-ai-rn';

function readText(json: string): string {
  const text = JSONValue.string(JSONValue.object(JSONValue.parse(json))?.text);
  if (text === undefined) {
    throw new AIError('invalid_response', 'The reply has no text');
  }
  return text;
}

const response = (content: string): LLMResponse => ({
  content,
  parts: content ? [{ type: 'text', text: content }] : [],
  toolCalls: [],
  finishReason: 'stop',
});

export function customService(
  url: string,
  readKey: () => Promise<string | undefined>,
): CustomProviderSpec {
  return {
    async buildRequest({ model, messages }, { stream }) {
      const key = await readKey().catch((cause) => {
        throw new AIError('authentication', 'The API key could not be read', { cause });
      });
      return {
        url,
        headers: { Authorization: `Bearer ${key ?? ''}` },
        body: JSON.stringify({
          model,
          messages: messages.map(({ role, text }) => ({ role, content: text })),
          stream,
        }),
      };
    },
    parseResponse: (body) => response(readText(body)),
    streamReader: () => (line) => {
      if (!line.startsWith('data:')) {
        return [];
      }
      const data = line.slice('data:'.length).trim();
      // The provider fills an empty `done` with the text that came before it.
      return data === '[DONE]'
        ? [{ type: 'done', response: response('') }]
        : [{ type: 'textDelta', text: readText(data) }];
    },
  };
}
