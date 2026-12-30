/**
 * A web server inside the app, on this device only, with one picture. The image
 * view loads `http` and `https` only, and the showcase asks nothing of the network.
 */
import { NativeModules } from 'react-native';

interface NativeImageServer {
  /** Starts it and resolves to its port. It serves `/photo.png`; anything else is a 404. */
  start(pngBase64: string): Promise<number>;
  stop(): void;
}

/** A 48 by 48 picture: a green disc on purple. */
const PICTURE =
  'iVBORw0KGgoAAAANSUhEUgAAADAAAAAwCAMAAABg3Am1AAAABlBMVEVbUsRf06htKnCKAAAATUlEQVR42u3U' +
  'oRIAIAgEUfb/f9pisugyg0G5zEvARXQ+DjNy/JCwxM7vBDgBToAUFoAUFoAUDUpA/aYvXKt/IP+ivgR8zfgi' +
  'S1Rl58kMF5UCaYqKolwAAAAASUVORK5CYII=';

const server = NativeModules.ShowcaseImageServer as NativeImageServer;

/** Resolves to the base address, for example `http://127.0.0.1:50123`. */
export async function startImageServer(): Promise<string> {
  return `http://127.0.0.1:${await server.start(PICTURE)}`;
}

export const stopImageServer = (): void => server.stop();
