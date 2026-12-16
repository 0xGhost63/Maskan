import React, { useState } from 'react';
import { Activity, KeyRound, Lock, RefreshCw, ShieldAlert, ShieldCheck } from 'lucide-react';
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
      <div className="flex items-start gap-3 rounded-xl border border-indigo-200 bg-indigo-50 p-4 text-xs text-indigo-950">
        <Lock className="mt-0.5 h-4 w-4 shrink-0 text-indigo-700" />
        <div>
          <strong>Restricted Platform Boundary (§1I & §7A):</strong> Platform developers and SREs see only redacted
          aggregates, job errors, support grants, and audit trails. Student CNICs, private chats, and raw financial ledger
          rows are blocked at the server boundary.
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Registered Hostels</div>
          <div className="mt-1 text-2xl font-bold text-slate-900">{state.hostels.length}</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Active Residents (Aggregate)</div>
          <div className="mt-1 text-2xl font-bold text-emerald-700">
            {state.students.filter((s) => s.registrationState === 'verified').length}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Failed Background Jobs</div>
          <div className="mt-1 text-2xl font-bold text-rose-600">
            {state.jobs.filter((j) => j.status === 'failed').length}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Audit Events</div>
          <div className="mt-1 text-2xl font-bold text-slate-900">{state.platformAudit.length}</div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-slate-900">Tenant Lifecycle Operations</h3>
            <input
              value={suspendReason}
              onChange={(e) => setSuspendReason(e.target.value)}
              placeholder="Reason code"
              className="w-40 rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-mono"
            />
          </div>
          {state.hostels.map((h) => {
            const count = state.students.filter((s) => s.hostelId === h.id).length;
            return (
              <div key={h.id} className="flex items-center justify-between rounded-lg border border-slate-200 p-3 text-xs">
                <div>
                  <div className="font-semibold text-slate-900">
                    {h.name} <span className="font-mono text-slate-500">({h.id})</span>
                  </div>
                  <div className="text-slate-600">
                    {h.city} · Residents: {count} · Status:{' '}
                    <strong className={h.status === 'active' ? 'text-emerald-700' : 'text-rose-700'}>{h.status}</strong>
                  </div>
                </div>
                <button
                  onClick={() => onNotify(actions.toggleHostelStatus(h.id, suspendReason))}
                  className={`rounded-lg px-3 py-1.5 font-medium ${
                    h.status === 'active'
                      ? 'bg-rose-100 text-rose-800 hover:bg-rose-200'
                      : 'bg-emerald-700 text-white hover:bg-emerald-800'
                  }`}
                >
                  {h.status === 'active' ? 'Suspend' : 'Resume'}
                </button>
              </div>
            );
          })}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-slate-700" />
            <h3 className="text-base font-semibold text-slate-900">Redacted Job Diagnostics & Recovery</h3>
          </div>
          {state.jobs.map((job) => (
            <div key={job.id} className="flex items-center justify-between rounded-lg border border-slate-200 p-3 text-xs">
              <div>
                <div className="font-semibold text-slate-900">{job.name}</div>
                <div className="text-slate-600">
                  Tenant: <code>{job.hostelId}</code> · Attempts: {job.attempts} · {job.lastRunAt}
                </div>
                {job.redactedError && <div className="mt-1 font-mono text-rose-700">{job.redactedError}</div>}
              </div>
              {job.status === 'failed' ? (
                <button
                  onClick={() => onNotify(actions.retryJob(job.id))}
                  className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 font-medium text-white hover:bg-slate-800"
                >
                  <RefreshCw className="h-3 w-3" /> Retry
                </button>
              ) : (
                <span className="inline-flex items-center gap-1 font-medium text-emerald-700">
                  <ShieldCheck className="h-3.5 w-3.5" /> Healthy
                </span>
              )}
            </div>
          ))}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
          <div className="flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-slate-700" />
            <h3 className="text-base font-semibold text-slate-900">Scoped Support Access Grants (Dual-Control)</h3>
          </div>
          {state.supportGrants.map((g) => (
            <div key={g.id} className="rounded-lg border border-slate-200 p-3 text-xs space-y-2">
              <div className="flex justify-between font-semibold text-slate-900">
                <span>
                  {g.caseId} · {g.requestedBy}
                </span>
                <span className="uppercase text-indigo-700">{g.status.replace('_', ' ')}</span>
              </div>
              <div className="text-slate-600">{g.purpose}</div>
              <div className="text-slate-500">Expires: {g.expiresAt}</div>
              <div className="flex gap-2">
                {g.status === 'pending_approval' && (
                  <button
                    onClick={() => onNotify(actions.approveOrRevokeGrant(g.id, 'approve'))}
                    className="rounded bg-emerald-700 px-2.5 py-1 font-medium text-white"
                  >
                    Approve (Independent)
                  </button>
                )}
                {g.status === 'active' && (
                  <button
                    onClick={() => onNotify(actions.approveOrRevokeGrant(g.id, 'revoke'))}
                    className="rounded bg-rose-100 px-2.5 py-1 font-medium text-rose-800"
                  >
                    Revoke Grant
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 text-slate-700" />
            <h3 className="text-base font-semibold text-slate-900">Immutable Platform Audit Log</h3>
          </div>
          <div className="max-h-72 space-y-2 overflow-y-auto">
            {state.platformAudit.map((ev) => (
              <div
                key={ev.id}
                className={`rounded-lg border p-2.5 text-xs ${
                  ev.outcome === 'denied' ? 'border-rose-200 bg-rose-50' : 'border-slate-200 bg-slate-50'
                }`}
              >
                <div className="flex justify-between font-mono font-semibold text-slate-900">
                  <span>{ev.action}</span>
                  <span className={ev.outcome === 'denied' ? 'text-rose-700' : 'text-emerald-700'}>
                    {ev.outcome.toUpperCase()}
                  </span>
                </div>
                <div className="mt-1 text-slate-600">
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
