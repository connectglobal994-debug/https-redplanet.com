/** Inert, deterministic contract for the research → strategy → creative pilot.
 * This is not an authenticated endpoint or a persistence/dispatch implementation.
 * Server integrations must supply verified actor, tenant, reservation and event IDs.
 */
export type PilotStage = 'research' | 'strategy' | 'creative' | 'awaiting_approval' | 'approved' | 'rejected';
export type PilotRun = {
  runId: string; workspaceId: string; revision: number; stage: PilotStage;
  spentMicros: number; sourceCount: number; briefVersion: string | null;
};
export type EngineResult = {
  runId: string; workspaceId: string; expectedRevision: number;
  engine: 'research' | 'strategy' | 'creative'; costMicros: number;
  sourceCount?: number; briefVersion?: string;
};
export type PilotControl = {
  paused: boolean; monthlyLimitMicros: number; committedMicros: number;
  reservedMicros: number; // reservation for this result, included in committedMicros
};
type Outcome = { ok: true; run: PilotRun } | { ok: false; reason: string };
const deny = (reason: string): Outcome => ({ ok: false, reason });
const nonnegative = (v: number) => Number.isSafeInteger(v) && v >= 0;
const positive = (v: number) => nonnegative(v) && v > 0;
const validId = (v: string) => /^[A-Za-z0-9_-]{1,128}$/.test(v);

/** One result per matching revision. The persistence layer must commit via CAS. */
export function acceptPilotResult(run: PilotRun, result: EngineResult, control: PilotControl): Outcome {
  if (control.paused !== false) return deny('paused');
  if (!validId(run.runId) || !validId(run.workspaceId) || result.runId !== run.runId ||
      result.workspaceId !== run.workspaceId || !nonnegative(run.revision) ||
      result.expectedRevision !== run.revision || run.stage !== result.engine) return deny('scope_or_revision_conflict');
  if (!positive(control.monthlyLimitMicros) || !nonnegative(control.committedMicros) ||
      !nonnegative(control.reservedMicros) || control.reservedMicros > control.committedMicros ||
      control.committedMicros > control.monthlyLimitMicros || !nonnegative(result.costMicros) ||
      result.costMicros > control.reservedMicros || !nonnegative(run.spentMicros) ||
      !nonnegative(run.spentMicros + result.costMicros)) return deny('budget_or_reservation_invalid');

  const next = { ...run, revision: run.revision + 1, spentMicros: run.spentMicros + result.costMicros };
  switch (result.engine) {
    case 'research':
      if (typeof result.sourceCount !== 'number' || !positive(result.sourceCount)) return deny('sources_required');
      return { ok: true, run: { ...next, stage: 'strategy', sourceCount: result.sourceCount } };
    case 'strategy':
      if (!positive(run.sourceCount)) return deny('sources_required');
      return { ok: true, run: { ...next, stage: 'creative' } };
    case 'creative':
      if (!positive(run.sourceCount) || typeof result.briefVersion !== 'string' || !validId(result.briefVersion)) return deny('versioned_brief_required');
      return { ok: true, run: { ...next, stage: 'awaiting_approval', briefVersion: result.briefVersion } };
    default:
      return deny('unsupported_engine');
  }
}

/** A verified reviewer can approve only the current version of the brief.
 * Approval records a decision; it does not publish or send anything.
 */
export function decidePilotBrief(run: PilotRun, decision: {
  workspaceId: string; runId: string; expectedRevision: number; briefVersion: string;
  approve: boolean;
}, actor: { workspaceId: string; verifiedReviewer: boolean }, paused: boolean): Outcome {
  if (paused !== false) return deny('paused');
  if (actor.verifiedReviewer !== true || actor.workspaceId !== run.workspaceId) return deny('reviewer_required');
  if (decision.workspaceId !== run.workspaceId || decision.runId !== run.runId ||
      decision.expectedRevision !== run.revision || run.stage !== 'awaiting_approval' ||
      !run.briefVersion || decision.briefVersion !== run.briefVersion || typeof decision.approve !== 'boolean') return deny('scope_or_revision_conflict');
  return { ok: true, run: { ...run, revision: run.revision + 1, stage: decision.approve ? 'approved' : 'rejected' } };
}
