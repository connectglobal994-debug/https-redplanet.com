// Conditional database writes keep approval and callback processing replay-safe.
type RunStatus = 'awaiting_approval' | 'queued' | 'running' | 'succeeded' | 'failed' | 'blocked' | 'cancelled';
export type CallbackStatus = 'running' | 'succeeded' | 'failed' | 'blocked';
export type RunSnapshot = { id: string; status: RunStatus; external_execution_id: string | null };
type AdminRequest = <T>(path: string, init?: RequestInit) => Promise<T>;

const rowPath = (id: string) => 'rp_automation_runs?id=eq.' + id;
const selection = '&select=id,status,external_execution_id';

export async function readRun(admin: AdminRequest, id: string): Promise<RunSnapshot | null> {
  const rows = await admin<RunSnapshot[]>(rowPath(id) + selection + '&limit=1');
  return rows[0] ?? null;
}

async function patchRun(admin: AdminRequest, id: string, filter: string, values: Record<string, unknown>) {
  const rows = await admin<RunSnapshot[]>(rowPath(id) + filter + selection, {
    method: 'PATCH',
    headers: { Prefer: 'return=representation' },
    body: JSON.stringify(values),
  });
  return rows[0] ?? null;
}

// Only one simultaneous approver can move a run from awaiting_approval to queued.
// Claim BEFORE contacting n8n. On uncertain delivery never automatically resend.
export function claimApprovedRun(admin: AdminRequest, id: string, now: string) {
  return patchRun(admin, id, '&status=eq.awaiting_approval', {
    status: 'queued', started_at: now,
  });
}

export function recordDispatchAcknowledgement(admin: AdminRequest, id: string, executionId: string) {
  // A fast callback may already have set status or the provider execution ID.
  return patchRun(admin, id, '&external_execution_id=is.null', {
    external_execution_id: executionId.slice(0, 200),
  });
}

export function recordUnconfirmedDispatch(admin: AdminRequest, id: string) {
  return patchRun(admin, id, '&status=eq.queued', {
    error_summary: 'Delivery not confirmed. Reconcile this run ID in n8n before retrying any external action.',
  });
}

export type N8nCallbackUpdate = {
  runId: string;
  status: CallbackStatus;
  result: Record<string, unknown>;
  errorSummary: string | null;
  externalExecutionId: string | null;
};

export async function applyN8nCallback(
  admin: AdminRequest,
  update: N8nCallbackUpdate,
  now: string,
): Promise<'updated' | 'duplicate' | 'not_found' | 'conflict'> {
  // Recheck once if a concurrent callback changed the row before the conditional update.
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const current = await readRun(admin, update.runId);
    if (!current) return 'not_found';
    if (current.external_execution_id && update.externalExecutionId &&
        current.external_execution_id !== update.externalExecutionId) return 'conflict';
    if (current.status === update.status) return 'duplicate';
    // Never accept callbacks for an unapproved/cancelled/terminal run.
    if (current.status !== 'queued' && current.status !== 'running') return 'conflict';

    const updated = await patchRun(admin, update.runId, '&status=eq.' + current.status + 
      (update.externalExecutionId && !current.external_execution_id ? '&external_execution_id=is.null' : ''), {
      status: update.status,
      result: update.result,
      error_summary: update.errorSummary,
      ...(update.externalExecutionId && !current.external_execution_id
        ? { external_execution_id: update.externalExecutionId } : {}),
      ...(update.status === 'running' ? { started_at: now } : { finished_at: now }),
    });
    if (updated) return 'updated';
  }
  return 'conflict';
}

// Compete atomically with approval. A reviewer can decline a pending request
// even when external execution is paused or the provider is unavailable.
export function declinePendingRun(admin:AdminRequest,id:string,now:string,reviewer:string){
  return patchRun(admin,id,'&status=eq.awaiting_approval',{
    status:'cancelled',finished_at:now,result:{decision:'declined',reviewedBy:reviewer},
  });
}
