import { AIError, LLMMessage } from 'syzygy-ai-rn';
import type { LLMProvider, LLMResponse } from 'syzygy-ai-rn';
import { StateStore } from 'syzygy-core-rn';
import type { SyzygyError } from 'syzygy-foundation-rn';

import type { AppearanceChoice } from '../settings/AppSettings';

import type { AssistantConfiguration } from './AssistantConfiguration';
import { runTool, SET_THEME_TOOL } from './setThemeTool';

export const MAX_TOOL_ROUNDS = 5;

export interface ChatMessage {
  readonly id: number;
  readonly isFromUser: boolean;
  readonly text: string;
}

export interface AssistantState {
  readonly messages: readonly ChatMessage[];
  readonly isReplying: boolean;
  readonly error?: SyzygyError;
}

const EMPTY: AssistantState = { messages: [], isReplying: false };

/** The chat. Messages are kept in memory only. */
export class AssistantStore {
  readonly state = new StateStore<AssistantState, Partial<AssistantState>>(
    EMPTY,
    (state, change) => ({ ...state, ...change }),
  );
  /** What the provider is sent. It also holds the tool calls and results, which are not shown. */
  private history: LLMMessage[] = [];
  private nextId = 1;
  /** The id of the message that is arriving. */
  private arriving?: number;
  /** Stops the reply that is running. Each reply has its own. */
  private controller?: AbortController;

  constructor(
    private readonly configuration: AssistantConfiguration,
    private readonly setAppearance: (choice: AppearanceChoice) => void,
  ) {}

  /** Resolves when the reply is over. Never rejects: a failure is part of the state. */
  async send(input: string): Promise<void> {
    const text = input.trim();
    if (!text || this.state.state.isReplying) {
      return;
    }
    this.show(text, true);
    this.history.push(new LLMMessage('user', text));
    await this.run();
  }

  /** Sends the last message again, without repeating it in the list. */
  async retry(): Promise<void> {
    const { messages, isReplying } = this.state.state;
    const shown = messages.map((message) => message.isFromUser).lastIndexOf(true);
    const sent = this.history.map((message) => message.role).lastIndexOf('user');
    if (isReplying || shown < 0 || sent < 0) {
      return;
    }
    this.state.dispatch({ messages: messages.slice(0, shown + 1) });
    this.history = this.history.slice(0, sent + 1);
    await this.run();
  }

  /** Stops the reply and keeps what arrived. */
  readonly stop = (): void => {
    if (!this.state.state.isReplying) {
      return;
    }
    this.controller?.abort();
    const partial = this.state.state.messages.find(({ id }) => id === this.arriving);
    if (partial) {
      this.history.push(new LLMMessage('assistant', partial.text));
    }
    this.state.dispatch({ isReplying: false });
  };

  readonly clear = (): void => {
    this.controller?.abort();
    this.history = [];
    this.state.dispatch({ ...EMPTY, error: undefined });
  };

  private async run(): Promise<void> {
    const controller = new AbortController();
    this.controller = controller;
    this.state.dispatch({ isReplying: true, error: undefined });
    let failure: AIError | undefined;
    try {
      await this.reply(controller.signal);
    } catch (error) {
      failure =
        error instanceof AIError
          ? error
          : new AIError('provider', 'The assistant could not reply.');
    }
    // After a stop the list belongs to the next message.
    if (!controller.signal.aborted) {
      this.state.dispatch({ isReplying: false, error: failure?.toSyzygyError() });
    }
  }

  /** Streams the answer. Each round of tool calls is run and its results are sent back. */
  private async reply(signal: AbortSignal): Promise<void> {
    const provider = this.configuration.makeProvider();
    for (let round = 0; ; round += 1) {
      const response = await this.stream(provider, signal);
      if (!response) {
        return;
      }
      const { content, parts, toolCalls } = response;
      if (toolCalls.length === 0) {
        if (content) {
          this.history.push(new LLMMessage('assistant', parts));
        } else if (round === 0) {
          throw new AIError('invalid_response', 'The assistant sent an empty reply.');
        }
        return;
      }
      if (round === MAX_TOOL_ROUNDS) {
        throw new AIError('invalid_response', 'The assistant used too many tools for one message.');
      }
      this.history.push(
        new LLMMessage('assistant', parts, { toolCalls }),
        ...toolCalls.map((call) => LLMMessage.toolResult(runTool(call, this.setAppearance))),
      );
    }
  }

  /** Shows the text as it arrives. `undefined` when the reply was stopped. */
  private async stream(
    provider: LLMProvider,
    signal: AbortSignal,
  ): Promise<LLMResponse | undefined> {
    this.arriving = undefined;
    const choice = this.configuration.choice;
    const events = provider.stream({
      messages: [...this.history],
      model: choice.provider === 'demo' ? 'demo' : choice.model,
      tools: choice.provider === 'custom' ? undefined : [SET_THEME_TOOL],
      signal,
    });
    for await (const event of events) {
      if (signal.aborted) {
        return undefined;
      }
      if (event.type === 'textDelta') {
        this.append(event.text);
      } else if (event.type === 'done') {
        return event.response;
      }
    }
    return undefined;
  }

  private append(piece: string): void {
    if (this.arriving === undefined) {
      this.arriving = this.show(piece, false);
      return;
    }
    this.state.dispatch({
      messages: this.state.state.messages.map((message) =>
        message.id === this.arriving ? { ...message, text: message.text + piece } : message,
      ),
    });
  }

  private show(text: string, isFromUser: boolean): number {
    const id = this.nextId++;
    this.state.dispatch({ messages: [...this.state.state.messages, { id, isFromUser, text }] });
    return id;
  }
}
