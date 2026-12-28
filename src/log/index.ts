import { GrammyError, HttpError } from 'grammy';
import { LOG_ERROR_CODES, type LOG_EVENTS } from '../constants/index.ts';

export interface LogFields {
  event: typeof LOG_EVENTS[keyof typeof LOG_EVENTS];
  region?: string;
  source?: 'primary' | 'mirror';
  status?: number;
  retryAfterSeconds?: number;
  durationMs?: number;
  outcome?: string;
  action?: string;
  chatType?: string;
  hasMessage?: boolean;
  hasInlineMessageId?: boolean;
  hasData?: boolean;
  hasFrom?: boolean;
  count?: number;
}

// Messages, stacks and Telegram payloads can contain URLs or private messages.
function errorFields(error: unknown) {
  if (error instanceof GrammyError) {
    return {
      error: 'telegram', method: error.method, status: error.error_code,
      retryAfterSeconds: error.parameters.retry_after,
    };
  }
  if (error instanceof Error && 'status' in error && typeof error.status === 'number') {
    return { error: 'http', status: error.status };
  }
  const cause = error instanceof HttpError ? error.error : error;
  if (cause instanceof Error && cause.name === 'TimeoutError') return { error: 'timeout' };
  if (cause instanceof SyntaxError) return { error: 'invalid_json' };
  const reason = cause instanceof Error ? cause.cause ?? cause : cause;
  if (reason instanceof Error && 'code' in reason && typeof reason.code === 'string' && LOG_ERROR_CODES.has(reason.code)) {
    return { error: reason.code };
  }
  return { error: error instanceof HttpError ? 'telegram_network' : 'unknown' };
}

export function log(fields: LogFields) {
  console.log(JSON.stringify({ time: new Date().toISOString(), level: 'info', ...fields }));
}

export function logError(fields: LogFields, error: unknown) {
  console.error(JSON.stringify({ time: new Date().toISOString(), level: 'error', ...fields, ...errorFields(error) }));
}
