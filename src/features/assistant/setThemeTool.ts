import { JSONValue } from 'syzygy-ai-rn';
import type { ToolCall, ToolCallResult, ToolDefinition } from 'syzygy-ai-rn';

import { APPEARANCES } from '../settings/AppSettings';
import type { AppearanceChoice } from '../settings/AppSettings';

/** The one tool of the assistant: it changes the app's appearance. */
export const SET_THEME_TOOL: ToolDefinition = {
  name: 'set_theme',
  description: 'Changes the appearance of this app.',
  inputSchema: {
    type: 'object',
    properties: { theme: { type: 'string', enum: [...APPEARANCES] } },
    required: ['theme'],
    additionalProperties: false,
  },
};

/** An unknown tool or a bad argument changes nothing and says so to the model. */
export function runTool(
  call: ToolCall,
  setAppearance: (choice: AppearanceChoice) => void,
): ToolCallResult {
  const toolCallId = call.id;
  if (call.name !== SET_THEME_TOOL.name) {
    return { toolCallId, content: 'There is no such tool.', isError: true };
  }
  const wanted = JSONValue.string(call.arguments.theme);
  const theme = APPEARANCES.find((choice) => choice === wanted);
  if (!theme) {
    return { toolCallId, content: 'theme must be dark, light or system.', isError: true };
  }
  setAppearance(theme);
  return { toolCallId, content: `The theme is now ${theme}.` };
}
