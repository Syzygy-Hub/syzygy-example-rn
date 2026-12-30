/**
 * One entry per public AI feature. `covers` names the exports an entry shows.
 * No key and no real server.
 */
import React from 'react';
import {
  Agent,
  ContentPart,
  DEFAULT_MAX_RESULTS,
  DEFAULT_MAX_STEPS,
  DEFAULT_REQUEST_TIMEOUT_MS,
  DEFAULT_TOOL_TIMEOUT_MS,
  FakeLLMProvider,
  InMemoryMemoryManager,
  InMemoryRAGProvider,
  LLMMessage,
  resolveMaxResults,
  resolveMaxSteps,
  SYZYGY_AI_VERSION,
} from 'syzygy-ai-rn';
import type {
  AgentOptions,
  AgentProtocol,
  AgentRequest,
  AgentResult,
  AgentStep,
  AgentTool,
  Embedding,
  EmbeddingProvider,
  LLMProvider,
  LLMRequest,
  MemoryEntry,
  MemoryManager,
  NamespacedMemoryManager,
  RAGChunk,
  RAGDocument,
  RAGOptions,
  RAGProvider,
  ToolResult,
} from 'syzygy-ai-rn';
import { SyzygyTimestamp } from 'syzygy-foundation-rn';

import type { ShowcaseEntry } from '../ShowcaseEntry';

import { ChatDemo } from './ChatDemo';
import { claude, custom, openAIStyle } from './connectors';
import { ErrorDemo } from './ErrorDemo';

async function askBoth(provider: LLMProvider): Promise<string> {
  const request: LLMRequest = { model: 'demo', messages: [new LLMMessage('user', 'Hello')] };
  const whole = await provider.complete(request);
  let streamed = '';
  for await (const event of provider.stream(request)) {
    if (event.type === 'textDelta') streamed += event.text;
  }
  return `Reply: ${whole.content}\nStreamed: ${streamed}`;
}

const THEME_TOOL: AgentTool = {
  name: 'set_theme',
  description: 'Sets a theme',
  inputSchema: { type: 'object' },
  execute: async ({ theme }): Promise<ToolResult> => ({ output: `The theme is ${theme}` }),
};

const describeStep = ({ toolCall, status, result }: AgentStep): string =>
  `${toolCall.name}: ${status}, "${result.output}"`;

/** Runs the agent; `approve` decides about tools that need approval. */
async function runAgent(tool: AgentTool, approve: AgentOptions['approve']): Promise<string> {
  const options: AgentOptions = {
    provider: new FakeLLMProvider({ delayMs: 0 }),
    model: 'fake',
    approve,
  };
  const agent: AgentProtocol = new Agent(options);
  const request: AgentRequest = { input: 'dark mode', tools: [tool] };
  const result: AgentResult = await agent.run(request);
  return `${result.steps.map(describeStep).join('\n')}\n${result.stopReason}: ${
    result.finalAnswer
  }`;
}

/** Counts letters: enough to show the contract. The library ships no embedding provider. */
const letterCounts: EmbeddingProvider = {
  embed: async (text): Promise<Embedding> => {
    const values = [...'aeiou'].map((letter) => text.split(letter).length - 1);
    return { values, dimensions: values.length };
  },
};

const fact = (id: string, content: string): MemoryEntry => ({
  id,
  content,
  type: 'fact',
  timestamp: SyzygyTimestamp.now(),
});

const DOCUMENTS: RAGDocument[] = [
  { id: 'password', text: 'Reset your password in Settings' },
  { id: 'theme', text: 'Change the theme in Settings' },
];

async function search(provider: RAGProvider, options?: RAGOptions): Promise<string> {
  const chunks: RAGChunk[] = await provider.retrieve('reset password settings', options);
  return chunks.map((chunk) => `${chunk.id} ${chunk.score.toFixed(2)}`).join(' · ');
}

/** A fresh set of entries with their own state. */
export function createAIEntries(): ShowcaseEntry[] {
  const store = new InMemoryMemoryManager();
  const memory: MemoryManager = store;
  const spaces: NamespacedMemoryManager = store;
  const rag = new InMemoryRAGProvider();
  const ready = (async () => {
    await memory.add(fact('1', 'Likes tea in the morning'));
    await memory.add(fact('2', 'Lives near the sea'));
    await memory.add(fact('3', 'Drinks green tea'));
    await spaces.addToNamespace(fact('1', 'Prefers green'), 'design');
    for (const document of DOCUMENTS) {
      await rag.add(document);
    }
  })();

  return [
    {
      title: 'Chat',
      description:
        'FakeLLMProvider streams an LLMMessage; “dark mode” calls a tool for this panel.',
      covers: ['FakeLLMProvider', 'LLMMessage', 'LLMStreamEvent', 'ContentPart', 'JSONValue'],
      render: () => <ChatDemo />,
      actions: [
        {
          label: 'Build a message with a picture',
          run: () => {
            const message = new LLMMessage('user', [
              ContentPart.text('What is this?'),
              ContentPart.imageUrl('https://made-up.example/photo.png'),
            ]);
            return `${message.role}: ${message.parts.map((part) => part.type).join(' + ')}`;
          },
        },
      ],
    },
    {
      title: 'Errors',
      description: 'AIError in the Foundation error view. Retry shows only if it can help.',
      covers: ['AIError', 'AIErrorCode'],
      render: () => <ErrorDemo />,
    },
    {
      title: 'Memory',
      description: 'InMemoryMemoryManager ranks each MemoryEntry by the words it shares.',
      covers: ['InMemoryMemoryManager', 'MemoryManager', 'NamespacedMemoryManager', 'MemoryEntry'],
      actions: [
        {
          label: 'Recall “green tea”',
          run: async () => {
            await ready;
            return (await memory.retrieve('green tea', 5)).map((e) => e.content).join(' · ');
          },
        },
        {
          label: 'Recall “green” in “design”',
          run: async () => {
            await ready;
            const found = await spaces.retrieveFromNamespace('green', 'design');
            return found.map((entry) => entry.content).join(' · ');
          },
        },
      ],
    },
    {
      title: 'Search',
      description:
        'InMemoryRAGProvider finds a RAGChunk by keywords; the score is the share found.',
      covers: [
        'InMemoryRAGProvider',
        'RAGProvider',
        'RAGDocument',
        'RAGChunk',
        'RAGOptions',
        'resolveMaxResults',
        'DEFAULT_MAX_RESULTS',
        'EmbeddingProvider',
        'Embedding',
      ],
      actions: [
        {
          label: 'Search “reset password settings”',
          run: async () => {
            await ready;
            return search(rag);
          },
        },
        {
          label: 'Only good matches',
          run: async () => {
            await ready;
            return search(rag, { scoreThreshold: 0.5 });
          },
        },
        {
          label: 'Show the limits',
          run: () =>
            `by default ${DEFAULT_MAX_RESULTS} results · asked for 0: ${resolveMaxResults(0)}`,
        },
        {
          label: 'Embed a text',
          run: async () => {
            const { values, dimensions } = await letterCounts.embed('green tea');
            return `${dimensions} numbers: ${values.join(', ')}`;
          },
        },
      ],
    },
    {
      title: 'OpenAI-style connector',
      description: 'OpenAICompatibleProvider over XhrTransport, against a made-up reply.',
      covers: [
        'OpenAICompatibleProvider',
        'OpenAICompatibleConfig',
        'XhrTransport',
        'XhrLike',
        'DEFAULT_REQUEST_TIMEOUT_MS',
      ],
      actions: [
        { label: 'Ask and stream', run: () => askBoth(openAIStyle()) },
        {
          label: 'Show the time limit',
          run: () => `Gives up after ${DEFAULT_REQUEST_TIMEOUT_MS / 1000} s without an answer`,
        },
      ],
    },
    {
      title: 'Claude connector',
      description: 'ClaudeProvider over your own HttpTransport, against a made-up reply.',
      covers: [
        'ClaudeProvider',
        'ClaudeConfig',
        'HttpTransport',
        'TransportRequest',
        'TransportHandlers',
      ],
      actions: [{ label: 'Ask and stream', run: () => askBoth(claude()) }],
    },
    {
      title: 'Custom connector',
      description: 'CustomLLMProvider: a CustomProviderSpec describes the request and the reply.',
      covers: ['CustomLLMProvider', 'CustomProviderSpec', 'CustomProviderOptions', 'CustomRequest'],
      actions: [{ label: 'Ask and stream', run: () => askBoth(custom()) }],
    },
    {
      title: 'Agent',
      description: 'Agent runs each AgentTool the model asks for, then answers.',
      covers: [
        'Agent',
        'AgentProtocol',
        'AgentOptions',
        'AgentRequest',
        'AgentResult',
        'AgentStep',
        'AgentTool',
        'ToolResult',
        'resolveMaxSteps',
        'DEFAULT_MAX_STEPS',
        'DEFAULT_TOOL_TIMEOUT_MS',
        'SYZYGY_AI_VERSION',
      ],
      actions: [
        { label: 'Ask for dark mode', run: () => runAgent(THEME_TOOL, undefined) },
        {
          label: 'Refuse the tool',
          run: () => runAgent({ ...THEME_TOOL, requiresApproval: true }, async () => false),
        },
        {
          label: 'Show the limits',
          run: () =>
            `AI ${SYZYGY_AI_VERSION} · ${DEFAULT_MAX_STEPS} steps by default · ` +
            `asked for 0: ${resolveMaxSteps(0)} · a tool may take ${
              DEFAULT_TOOL_TIMEOUT_MS / 1000
            } s`,
        },
      ],
    },
  ];
}
