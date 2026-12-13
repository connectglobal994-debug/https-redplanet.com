export type TradingConnectionRequestInput = {
  brokerName: string;
  brokerServer: string | null;
  notes: string | null;
  requestedEnvironment: 'demo';
};

export type TradingConnectionRequestParseResult =
  | { ok: true; value: TradingConnectionRequestInput }
  | { ok: false; error: string };

const ALLOWED_FIELDS = new Set(['brokerName', 'brokerServer', 'notes']);
const CONTROL_CHARACTERS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;

function clean(value: string): string {
  return value.replace(CONTROL_CHARACTERS, '').replace(/\s+/g, ' ').trim();
}

export function parseTradingConnectionRequest(input: unknown): TradingConnectionRequestParseResult {
  if (typeof input !== 'object' || input === null || Array.isArray(input)) {
    return { ok: false, error: 'Request body must be a JSON object.' };
  }

  const body = input as Record<string, unknown>;
  const unexpectedFields = Object.keys(body).filter((key) => !ALLOWED_FIELDS.has(key));
  if (unexpectedFields.length) {
    return {
      ok: false,
      error: 'Only broker name, MT5 server and notes are accepted. Never submit passwords, tokens or account credentials.',
    };
  }

  if (typeof body.brokerName !== 'string') {
    return { ok: false, error: 'Enter the broker or brokerage name.' };
  }
  if (body.brokerName.length > 160) {
    return { ok: false, error: 'Broker name is too long.' };
  }
  const brokerName = clean(body.brokerName);
  if (brokerName.length < 2 || brokerName.length > 120) {
    return { ok: false, error: 'Broker name must be between 2 and 120 characters.' };
  }

  let brokerServer: string | null = null;
  if (body.brokerServer !== undefined && body.brokerServer !== null) {
    if (typeof body.brokerServer !== 'string' || body.brokerServer.length > 200) {
      return { ok: false, error: 'MT5 server name must be 160 characters or fewer.' };
    }
    brokerServer = clean(body.brokerServer) || null;
    if (brokerServer && brokerServer.length > 160) {
      return { ok: false, error: 'MT5 server name must be 160 characters or fewer.' };
    }
  }

  let notes: string | null = null;
  if (body.notes !== undefined && body.notes !== null) {
    if (typeof body.notes !== 'string' || body.notes.length > 1200) {
      return { ok: false, error: 'Additional notes must be 1,000 characters or fewer.' };
    }
    notes = clean(body.notes) || null;
    if (notes && notes.length > 1000) {
      return { ok: false, error: 'Additional notes must be 1,000 characters or fewer.' };
    }
  }

  return {
    ok: true,
    value: {
      brokerName,
      brokerServer,
      notes,
      requestedEnvironment: 'demo',
    },
  };
}
