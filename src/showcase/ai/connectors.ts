/**
 * The network connectors, each answered by a made-up server inside the app. No
 * request leaves the device and no key is used.
 */
import {
  ClaudeProvider,
  CustomLLMProvider,
  OpenAICompatibleProvider,
  XhrTransport,
} from 'syzygy-ai-rn';
import type {
  ClaudeConfig,
  CustomProviderOptions,
  CustomProviderSpec,
  CustomRequest,
  HttpTransport,
  LLMProvider,
  LLMResponse,
  LLMStreamEvent,
  OpenAICompatibleConfig,
  TransportHandlers,
  TransportRequest,
  XhrLike,
} from 'syzygy-ai-rn';

/** Answers each request with `complete`, or with the `stream` lines when a stream is asked. */
function madeUpServer(complete: object | string, stream: string[]): HttpTransport {
  return {
    send(request: TransportRequest, handlers: TransportHandlers) {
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

/** Stands in for the `XMLHttpRequest` that `XhrTransport`, the default, is built on. */
function madeUpXhr(complete: object, stream: string[]): XhrLike {
  let accept = '';
  let timer: ReturnType<typeof setTimeout> | undefined;
  const xhr: XhrLike = {
    readyState: 0,
    status: 0,
    responseText: '',
    onreadystatechange: null,
    onprogress: null,
    onload: null,
    onerror: null,
    ontimeout: null,
    open: () => {},
    setRequestHeader: (name, value) => {
      if (name.toLowerCase() === 'accept') accept = value;
    },
    getAllResponseHeaders: () => '',
    send: () => {
      timer = setTimeout(() => {
        const isStream = accept === 'text/event-stream';
        xhr.status = 200;
        xhr.responseText = isStream ? `${stream.join('\n\n')}\n\n` : JSON.stringify(complete);
        xhr.onload?.();
      }, 0);
    },
    abort: () => clearTimeout(timer),
  };
  return xhr;
}

const data = (value: object): string => `data: ${JSON.stringify(value)}`;

export function openAIStyle(): LLMProvider {
  const text = 'Hello from a made-up OpenAI-style server.';
  const complete = { choices: [{ message: { content: text }, finish_reason: 'stop' }] };
  const stream = [
    data({ choices: [{ delta: { content: text }, finish_reason: 'stop' }] }),
    'data: [DONE]',
  ];
  const config: OpenAICompatibleConfig = {
    baseUrl: 'https://made-up.example/v1',
    transport: new XhrTransport(() => madeUpXhr(complete, stream)),
  };
  return new OpenAICompatibleProvider(config);
}

export function claude(): LLMProvider {
  const text = 'Hello from a made-up Claude server.';
  const config: ClaudeConfig = {
    apiKey: async () => null,
    transport: madeUpServer({ content: [{ type: 'text', text }], stop_reason: 'end_turn' }, [
      data({ type: 'content_block_start', index: 0, content_block: { type: 'text', text: '' } }),
      data({ type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text } }),
      data({ type: 'message_delta', delta: { stop_reason: 'end_turn' } }),
      data({ type: 'message_stop' }),
    ]),
  };
  return new ClaudeProvider(config);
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
  const spec: CustomProviderSpec = {
    buildRequest: (request, { stream }): CustomRequest => ({
      url: 'https://made-up.example/generate',
      headers: { accept: stream ? 'text/event-stream' : 'text/plain' },
      body: JSON.stringify({ prompt: request.messages.map((m) => m.text).join('\n') }),
    }),
    parseResponse: reply,
    streamReader: () => {
      let said = '';
      return (line): LLMStreamEvent[] => {
        if (line === 'end') return [{ type: 'done', response: reply(said) }];
        if (!line.startsWith('say:')) return [];
        said += line.slice(4);
        return [{ type: 'textDelta', text: line.slice(4) }];
      };
    },
  };
  const options: CustomProviderOptions = {
    transport: madeUpServer(text, [`say:${text}`, 'end']),
  };
  return new CustomLLMProvider(spec, options);
}
