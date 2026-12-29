import { createNetworkRequest, SyzygyErrorCode, SyzygyErrorSeverity } from 'syzygy-foundation-rn';
import type { NetworkClientProtocol, SyzygyError } from 'syzygy-foundation-rn';
import { NetworkError, utf8Decode } from 'syzygy-services-rn';

export const OFFLINE_MESSAGE = 'You appear to be offline. Check your connection and try again.';
export const SERVER_MESSAGE = 'The server had a problem. Please try again later.';

const MESSAGES = new Map([
  [SyzygyErrorCode.networkUnavailable.rawValue, OFFLINE_MESSAGE],
  [SyzygyErrorCode.timeout.rawValue, 'The server took too long to answer. Please try again.'],
  [SyzygyErrorCode.unauthenticated.rawValue, 'Your session has ended. Please sign in again.'],
]);

/** The same failure with a message to show on screen. */
function toScreenError(error: unknown): SyzygyError {
  if (!(error instanceof NetworkError)) {
    return new NetworkError(
      "The server's answer could not be read.",
      SyzygyErrorCode.decodingFailed,
      SyzygyErrorSeverity.Error,
      error as Error,
    );
  }
  const message = MESSAGES.get(error.code.rawValue);
  return message
    ? new NetworkError(message, error.code, error.severity, error)
    : new NetworkError(SERVER_MESSAGE, SyzygyErrorCode.serverError, error.severity, error);
}

/**
 * `GET url`, with the JSON answer passed through `parse`, which throws when a
 * field is missing. @throws a {@link SyzygyError} whose message can be shown.
 */
export async function getJson<T>(
  client: NetworkClientProtocol,
  url: string,
  parse: (json: Record<string, unknown>) => T,
): Promise<T> {
  try {
    const response = await client.execute(
      createNetworkRequest({ url, method: 'GET', headers: { Accept: 'application/json' } }),
    );
    return parse(JSON.parse(utf8Decode(response.data)));
  } catch (error) {
    throw toScreenError(error);
  }
}
