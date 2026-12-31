/** One chat turn with the fake provider, including the `set_theme` tool round trip. */
import { JSONValue, LLMMessage } from 'syzygy-ai-rn';
import type { CancellationSignal, LLMProvider, LLMResponse } from 'syzygy-ai-rn';

export type DemoTheme = 'dark' | 'light';

export interface ChatHandlers {
  /** The whole reply so far. */
  onReply: (text: string) => void;
  onTheme: (theme: DemoTheme) => void;
}

/** Streams the reply to `said`. A tool call is run and its result sent back. */
export async function chatTurn(
  provider: LLMProvider,
  said: string,
  { onReply, onTheme }: ChatHandlers,
  signal?: CancellationSignal,
): Promise<string> {
  const messages = [new LLMMessage('user', said)];
  let reply = '';

  const ask = async (): Promise<LLMResponse | undefined> => {
    for await (const event of provider.stream({ model: 'fake', messages, signal })) {
      if (event.type === 'textDelta') {
        reply += event.text;
        onReply(reply);
      }
      if (event.type === 'done') return event.response;
    }
    return undefined;
  };

  const first = await ask();
  const call = first?.toolCalls.find((c) => c.name === 'set_theme');
  if (first && call) {
    const theme = JSONValue.string(call.arguments.theme) === 'dark' ? 'dark' : 'light';
    onTheme(theme);
    messages.push(
      new LLMMessage('assistant', first.content, { toolCalls: first.toolCalls }),
      LLMMessage.toolResult({ toolCallId: call.id, content: `Theme is now ${theme}` }),
    );
    reply += ' ';
    await ask();
  }
  return reply;
}
