export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

const SENSITIVE_KEY_PATTERN =
  /(password|passphrase|secret|token|authorization|cookie|credential)/i;

function sanitizeValue(value: unknown, depth = 0): unknown {
  if (depth > 5) {
    return '[MAX_DEPTH]';
  }

  if (typeof value === 'bigint') {
    return value.toString();
  }

  if (value instanceof Error) {
    return {
      name: value.name,
      message: value.message,
    };
  }

  if (value instanceof Date) {
    return value.toISOString();
  }

  if (Array.isArray(value)) {
    return value.map((item) => sanitizeValue(item, depth + 1));
  }

  if (value !== null && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value)) {
      if (SENSITIVE_KEY_PATTERN.test(key)) {
        out[key] = '[REDACTED]';
      } else {
        out[key] = sanitizeValue(item, depth + 1);
      }
    }
    return out;
  }

  return value;
}

function writeLog(level: LogLevel, message: string, context?: Record<string, unknown>): void {
  const payload = {
    timestamp: new Date().toISOString(),
    level,
    message,
    ...(context ? { context: sanitizeValue(context) } : {}),
  };

  const serialized = JSON.stringify(payload);
  if (level === 'error') {
    console.error(serialized);
  } else if (level === 'warn') {
    console.warn(serialized);
  } else {
    console.info(serialized);
  }
}

export const logger = {
  debug(message: string, context?: Record<string, unknown>): void {
    if (process.env.NODE_ENV !== 'production') {
      writeLog('debug', message, context);
    }
  },
  info(message: string, context?: Record<string, unknown>): void {
    writeLog('info', message, context);
  },
  warn(message: string, context?: Record<string, unknown>): void {
    writeLog('warn', message, context);
  },
  error(message: string, context?: Record<string, unknown>): void {
    writeLog('error', message, context);
  },
};

