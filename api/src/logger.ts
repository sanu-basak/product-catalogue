import { pino, type Logger as PinoLogger } from 'pino';

/** The slice of a logger the app depends on, so tests can pass a stub. */
export type Logger = Pick<PinoLogger, 'info' | 'warn' | 'error'>;

export function createLogger(level: string): Logger {
  return pino({ level, base: undefined });
}

/** For tests. */
export const silentLogger: Logger = pino({ level: 'silent' });
