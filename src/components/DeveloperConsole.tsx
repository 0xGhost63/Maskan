import React, { useState } from 'react';
import { Activity, KeyRound, Lock, RefreshCw, ShieldAlert, ShieldCheck } from 'lucide-react';
import { LiquidButton } from '@/components/ui/liquid-glass-button';
import { MaskanState } from '../data/seedData';
import { CommandResult } from '../hooks/useMaskanStore';

interface DeveloperConsoleProps {
  state: MaskanState;
  onNotify: (res: CommandResult) => void;
  actions: {
    toggleHostelStatus: (hostelId: string, reason: string) => CommandResult;
    retryJob: (jobId: string) => CommandResult;
    approveOrRevokeGrant: (grantId: string, action: 'approve' | 'revoke') => CommandResult;
  };
}

export const DeveloperConsole: React.FC<DeveloperConsoleProps> = ({ state, onNotify, actions }) => {
  const [suspendReason, setSuspendReason] = useState('BILLING_REVIEW');

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-3 rounded-xl border border-indigo-500/30 bg-indigo-500/10 p-4 text-xs text-foreground">
        <Lock className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-400" />
        <div>
          <strong>Restricted Platform Boundary:</strong> Platform operators see only redacted tenant aggregates, job
          diagnostics, support grants, and audit trails. Student CNICs, private notes, and raw financial ledger entries
          remain blocked at the boundary.
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-4">
        <div className="rounded-xl border border-border bg-card/85 p-4 backdrop-blur-sm">
          <div className="text-xs text-muted-foreground">Registered Hostels</div>
          <div className="mt-1 text-2xl font-bold text-foreground">{state.hostels.length}</div>
        </div>
        <div className="rounded-xl border border-border bg-card/85 p-4 backdrop-blur-sm">
          <div className="text-xs text-muted-foreground">Active Residents (Aggregate)</div>
          <div className="mt-1 text-2xl font-bold text-emerald-700 dark:text-emerald-400">
            {state.students.filter((s) => s.registrationState === 'verified').length}
          </div>
        </div>
        <div className="rounded-xl border border-border bg-card/85 p-4 backdrop-blur-sm">
          <div className="text-xs text-muted-foreground">Failed Background Jobs</div>
          <div className="mt-1 text-2xl font-bold text-rose-600 dark:text-rose-400">
            {state.jobs.filter((j) => j.status === 'failed').length}
          </div>
        </div>
        <div className="rounded-xl border border-border bg-card/85 p-4 backdrop-blur-sm">
          <div className="text-xs text-muted-foreground">Audit Events</div>
          <div className="mt-1 text-2xl font-bold text-foreground">{state.platformAudit.length}</div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-4 rounded-xl border border-border bg-card/85 p-5 backdrop-blur-sm">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-base font-bold tracking-tight text-foreground">Tenant Lifecycle Operations</h3>
            <input
              value={suspendReason}
              onChange={(e) => setSuspendReason(e.target.value)}
              placeholder="Reason code"
              className="w-40 rounded-lg border border-border bg-background px-2.5 py-1 font-mono text-xs text-foreground"
            />
          </div>
          {state.hostels.map((h) => {
            const count = state.students.filter((s) => s.hostelId === h.id).length;
            return (
              <div
                key={h.id}
                className="flex items-center justify-between rounded-lg border border-border bg-muted/35 p-3 text-xs"
              >
                <div>
                  <div className="font-semibold text-foreground">
                    {h.name} <span className="font-mono text-muted-foreground">({h.id})</span>
                  </div>
                  <div className="text-muted-foreground">
                    {h.city} · Residents: {count} · Status:{' '}
                    <strong
                      className={
                        h.status === 'active'
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-rose-700 dark:text-rose-400'
                      }
                    >
                      {h.status}
                    </strong>
                  </div>
                </div>
                <LiquidButton
                  variant={h.status === 'active' ? 'destructive' : 'default'}
                  size="sm"
                  onClick={() => onNotify(actions.toggleHostelStatus(h.id, suspendReason))}
                  className={h.status === 'active' ? '' : 'text-foreground'}
                >
                  {h.status === 'active' ? 'Suspend' : 'Resume'}
                </LiquidButton>
              </div>
            );
          })}
        </div>

        <div className="space-y-4 rounded-xl border border-border bg-card/85 p-5 backdrop-blur-sm">
          <div className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-muted-foreground" />
            <h3 className="text-base font-bold tracking-tight text-foreground">
              Redacted Job Diagnostics &amp; Recovery
            </h3>
          </div>
          {state.jobs.map((job) => (
            <div
              key={job.id}
              className="flex items-center justify-between rounded-lg border border-border bg-muted/35 p-3 text-xs"
            >
              <div>
                <div className="font-semibold text-foreground">{job.name}</div>
                <div className="text-muted-foreground">
                  Tenant: <code>{job.hostelId}</code> · Attempts: {job.attempts} · {job.lastRunAt}
                </div>
                {job.redactedError && (
                  <div className="mt-1 font-mono text-rose-700 dark:text-rose-400">{job.redactedError}</div>
                )}
              </div>
              {job.status === 'failed' ? (
                <LiquidButton variant="default" size="sm" onClick={() => onNotify(actions.retryJob(job.id))} className="text-foreground">
                  <RefreshCw className="h-3 w-3" /> Retry
                </LiquidButton>
              ) : (
                <span className="inline-flex items-center gap-1 font-medium text-emerald-700 dark:text-emerald-400">
                  <ShieldCheck className="h-3.5 w-3.5" /> Healthy
                </span>
              )}
            </div>
          ))}
        </div>

        <div className="space-y-3 rounded-xl border border-border bg-card/85 p-5 backdrop-blur-sm">
          <div className="flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-muted-foreground" />
            <h3 className="text-base font-bold tracking-tight text-foreground">
              Scoped Support Access Grants (Dual-Control)
            </h3>
          </div>
          {state.supportGrants.map((g) => (
            <div key={g.id} className="space-y-2 rounded-lg border border-border bg-muted/35 p-3 text-xs">
              <div className="flex justify-between font-semibold text-foreground">
                <span>
                  {g.caseId} · {g.requestedBy}
                </span>
                <span className="uppercase text-indigo-600 dark:text-indigo-400">{g.status.replace('_', ' ')}</span>
              </div>
              <div className="text-muted-foreground">{g.purpose}</div>
              <div className="text-muted-foreground">Expires: {g.expiresAt}</div>
              <div className="flex gap-2">
                {g.status === 'pending_approval' && (
                  <LiquidButton variant="default" size="sm" onClick={() => onNotify(actions.approveOrRevokeGrant(g.id, 'approve'))} className="text-foreground">
                    Approve (Independent)
                  </LiquidButton>
                )}
                {g.status === 'active' && (
                  <LiquidButton
                    variant="destructive"
                    size="sm"
                    onClick={() => onNotify(actions.approveOrRevokeGrant(g.id, 'revoke'))}
                  >
                    Revoke Grant
                  </LiquidButton>
                )}
              </div>
            </div>
          ))}
        </div>

        <div className="space-y-3 rounded-xl border border-border bg-card/85 p-5 backdrop-blur-sm">
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 text-muted-foreground" />
            <h3 className="text-base font-bold tracking-tight text-foreground">Immutable Platform Audit Log</h3>
          </div>
          <div className="max-h-72 space-y-2 overflow-y-auto">
            {state.platformAudit.map((ev) => (
              <div
                key={ev.id}
                className={`rounded-lg border p-2.5 text-xs ${
                  ev.outcome === 'denied'
                    ? 'border-rose-500/30 bg-rose-500/10'
                    : 'border-border bg-muted/45'
                }`}
              >
                <div className="flex justify-between font-mono font-semibold text-foreground">
                  <span>{ev.action}</span>
                  <span
                    className={
                      ev.outcome === 'denied'
                        ? 'text-rose-700 dark:text-rose-400'
                        : 'text-emerald-700 dark:text-emerald-400'
                    }
                  >
                    {ev.outcome.toUpperCase()}
                  </span>
                </div>
                <div className="mt-1 text-muted-foreground">
                  Actor: <code>{ev.actor}</code> · Reason: <code>{ev.reasonCode}</code> · {ev.timestamp}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
