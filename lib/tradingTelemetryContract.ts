// Stage 0 only: read-only validation contract. Not connected to a broker, database or HTTP endpoint.
// Authorization, signed transport and durable sequence checks belong to the future bridge.
export type TelemetryMode = 'demo' | 'dry_run' | 'backtest';
export type TelemetryStatus = 'healthy' | 'degraded' | 'halted' | 'offline';
export type BotTelemetry = {
  schema_version: 'rp-telemetry-v1';
  workspace_id: string;
  mode: TelemetryMode;
  emitted_at: string;
  sequence: number;
  status: TelemetryStatus;
  broker_connected: boolean;
  dry_run: boolean;
  order_execution_enabled: false;
};
const fields = new Set(['schema_version','workspace_id','mode','emitted_at','sequence','status','broker_connected','dry_run','order_execution_enabled']);
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export function validateBotTelemetry(
  payload: unknown, expectedWorkspaceId: string, lastSequence: number, nowMs: number = Date.now()
): BotTelemetry | null {
  if (!uuid.test(expectedWorkspaceId) || !Number.isSafeInteger(lastSequence) || lastSequence < -1 || !Number.isFinite(nowMs)) return null;
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return null;
  const p = payload as Record<string, unknown>;
  if (Object.keys(p).length !== fields.size || !Object.keys(p).every(k => fields.has(k))) return null;
  if (p.schema_version !== 'rp-telemetry-v1' || p.workspace_id !== expectedWorkspaceId) return null;
  if (p.mode !== 'demo' && p.mode !== 'dry_run' && p.mode !== 'backtest') return null;
  if (typeof p.emitted_at !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{3})?Z$/.test(p.emitted_at)) return null;
  const emitted = Date.parse(p.emitted_at);
  if (!Number.isFinite(emitted) || emitted > nowMs + 30_000 || emitted < nowMs - 120_000) return null;
  if (typeof p.sequence !== 'number' || !Number.isSafeInteger(p.sequence) || p.sequence < 0 || p.sequence <= lastSequence) return null;
  if (p.status !== 'healthy' && p.status !== 'degraded' && p.status !== 'halted' && p.status !== 'offline') return null;
  if (typeof p.broker_connected !== 'boolean' || typeof p.dry_run !== 'boolean' || p.order_execution_enabled !== false) return null;
  // Offline fixture runs cannot claim a broker connection or enabled execution.
  if ((p.mode === 'dry_run' || p.mode === 'backtest') && (p.broker_connected || !p.dry_run)) return null;
  return {
    schema_version:p.schema_version, workspace_id:p.workspace_id, mode:p.mode, emitted_at:p.emitted_at,
    sequence:p.sequence,status:p.status,broker_connected:p.broker_connected,dry_run:p.dry_run,order_execution_enabled:false,
  };
}
