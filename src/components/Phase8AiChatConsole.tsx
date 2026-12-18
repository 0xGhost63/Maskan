import React, { useMemo, useState } from 'react';
import {
  Activity,
  Ban,
  Bot,
  Check,
  Flag,
  Lock,
  MessageSquare,
  Plus,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/liquid-glass-button';
import PipeRunner from '@/components/ui/motion-orbit';
import { CommandResult } from '../hooks/useMaskanStore';
import { usePhase1Firebase } from '../hooks/usePhase1Firebase';
import { usePhase8AiChat } from '../hooks/usePhase8AiChat';
import { AiAdapterScenario } from '../utils/aiChatMath';
import { formatPkrFromMinor } from '../utils/format';

interface Phase8AiChatConsoleProps {
  mode: 'ai' | 'chat';
  fb: ReturnType<typeof usePhase1Firebase>;
  aiChat: ReturnType<typeof usePhase8AiChat>;
  onNotify: (res: CommandResult) => void;
  onGoToSetup: () => void;
}

export const Phase8AiChatConsole: React.FC<Phase8AiChatConsoleProps> = ({
  mode,
  fb,
  aiChat,
  onNotify,
  onGoToSetup,
}) => {
  const [periodInput, setPeriodInput] = useState('all');
  const [scenario, setScenario] = useState<AiAdapterScenario>('normal');
  const [budgetInput, setBudgetInput] = useState('20000');
  const [killReason, setKillReason] = useState('Scheduled AI maintenance');
  const [busyAction, setBusyAction] = useState(false);

  const [peerSelectUid, setPeerSelectUid] = useState('');
  const [groupTitle, setGroupTitle] = useState('');
  const [groupMembers, setGroupMembers] = useState<string[]>([]);
  const [showGroupBuilder, setShowGroupBuilder] = useState(false);
  const [messageText, setMessageText] = useState('');
  const [reportTargetId, setReportTargetId] = useState<string | null>(null);
  const [reportReason, setReportReason] = useState<'harassment' | 'spam' | 'scam' | 'inappropriate' | 'other'>(
    'inappropriate',
  );
  const [reportDetails, setReportDetails] = useState('');
  const [modNotes, setModNotes] = useState<Record<string, string>>({});

  const optInPeers = useMemo(
    () =>
      fb.directoryEntries.filter(
        (d) => d.optIn && d.active && d.uid !== fb.user?.uid,
      ),
    [fb.directoryEntries, fb.user?.uid],
  );

  const activeConversation = useMemo(
    () => aiChat.conversations.find((c) => c.id === aiChat.activeConversationId) ?? null,
    [aiChat.conversations, aiChat.activeConversationId],
  );

  const runAction = async (fn: () => Promise<CommandResult>) => {
    setBusyAction(true);
    try {
      const res = await fn();
      onNotify(res);
    } catch (err) {
      onNotify({ ok: false, message: err instanceof Error ? err.message : 'Operation failed.' });
    } finally {
      setBusyAction(false);
    }
  };

  if (!fb.activeHostel && !(mode === 'ai' && fb.isPlatformAdmin)) {
    return (
      <div className="space-y-4 rounded-xl border border-border bg-card/85 p-6 text-sm backdrop-blur-sm">
        <div className="font-bold text-foreground">No Active Hostel Selected</div>
        <p className="text-xs text-muted-foreground">
          Create or join a hostel in Setup before using {mode === 'ai' ? 'AI Financial Insights' : 'Hostel Chat'}.
        </p>
        <Button variant="cool" size="sm" onClick={onGoToSetup}>
          Go to Hostel Setup
        </Button>
      </div>
    );
  }

  if (mode === 'ai') {
    const canSeeFinanceAi = aiChat.isFinance;
    const canSeePlatformTelemetry = fb.isPlatformAdmin;

    if (!canSeeFinanceAi && !canSeePlatformTelemetry) {
      return (
        <div className="flex items-start gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-5 text-xs text-foreground">
          <Lock className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
          <div>
            <strong>Restricted Financial Advisory Boundary:</strong> Only authorized hostel owners, managers, or
            accountants can inspect aggregated financial AI insights.
          </div>
        </div>
      );
    }

    const totalTelRequests = aiChat.aiTelemetry.length;
    const fallbackCount = aiChat.aiTelemetry.filter((t) => t.outcome !== 'success').length;
    const avgLatency =
      totalTelRequests > 0
        ? Math.round(aiChat.aiTelemetry.reduce((acc, t) => acc + t.latencyMs, 0) / totalTelRequests)
        : 0;
    const totalMicroUsd = aiChat.aiTelemetry.reduce((acc, t) => acc + t.estimatedCostMicrosUsd, 0);

    return (
      <div className="space-y-6">
        {aiChat.aiPolicy.killSwitchActive && (
          <div className="flex items-start gap-3 rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-xs text-foreground">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
            <div>
              <strong>Platform AI Kill Switch Active:</strong> {aiChat.aiPolicy.reason}. Live AI adapters are paused
              globally; deterministic local financial reports remain available.
            </div>
          </div>
        )}

        {canSeeFinanceAi && fb.activeHostel && (
          <>
            <div className="grid gap-6 lg:grid-cols-3">
              <div className="space-y-4 rounded-xl border border-border bg-card/85 p-5 backdrop-blur-sm lg:col-span-2">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <Sparkles className="h-4 w-4 text-primary" />
                      <h3 className="text-base font-bold tracking-tight text-foreground">
                        AI Financial Assistant (Read-Only Grounded)
                      </h3>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Receives only sanitized period totals &amp; expense category buckets, never CNICs, phone numbers,
                      private chats, student names, or raw receipts. Verified against canonical ledger numbers.
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                      aiChat.aiConfig?.enabled && !aiChat.aiPolicy.killSwitchActive
                        ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                        : 'bg-secondary text-secondary-foreground'
                    }`}
                  >
                    {aiChat.aiPolicy.killSwitchActive
                      ? 'Killed by Platform'
                      : aiChat.aiConfig?.enabled
                        ? 'Opted-In'
                        : 'Opted-Out'}
                  </span>
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-muted-foreground">
                      Report Scope (Period)
                    </label>
                    <input
                      value={periodInput}
                      onChange={(e) => setPeriodInput(e.target.value)}
                      placeholder="all or YYYY-MM"
                      className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-muted-foreground">
                      Adapter Simulation Mode
                    </label>
                    <select
                      value={scenario}
                      onChange={(e) => setScenario(e.target.value as AiAdapterScenario)}
                      className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground"
                    >
                      <option value="normal">Verified Advisor Run (Mock)</option>
                      <option value="hallucinated_numbers">Test Mismatched Figures (Reject)</option>
                      <option value="provider_unavailable">Test Provider Outage (Fallback)</option>
                      <option value="prompt_injection_echo">Test Prompt Injection Filter</option>
                    </select>
                  </div>
                  <div className="flex items-end">
                    <Button
                      variant="cool"
                      disabled={busyAction}
                      onClick={() => void runAction(() => aiChat.generateFinancialInsight(periodInput, scenario))}
                      className="w-full"
                    >
                      {busyAction ? (
                        <div className="size-4">
                          <PipeRunner background="transparent" speed={45} distance={8} />
                        </div>
                      ) : (
                        <Bot className="h-4 w-4" />
                      )}
                      Analyze Financials
                    </Button>
                  </div>
                </div>
              </div>

              <div className="space-y-3 rounded-xl border border-border bg-card/85 p-5 backdrop-blur-sm">
                <h4 className="text-sm font-bold tracking-tight text-foreground">Opt-In &amp; Monthly Cost Cap</h4>
                <div className="text-xs text-muted-foreground">
                  Usage ({aiChat.aiConfig?.budgetPeriod ?? 'current'}):{' '}
                  <span className="font-mono font-semibold text-foreground">
                    {(aiChat.aiConfig?.usedTokensCurrentMonth ?? 0).toLocaleString()} /{' '}
                    {(aiChat.aiConfig?.monthlyTokenBudget ?? 20000).toLocaleString()}
                  </span>{' '}
                  tokens
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    value={budgetInput}
                    onChange={(e) => setBudgetInput(e.target.value)}
                    className="w-full rounded-lg border border-border bg-background px-3 py-1.5 font-mono text-xs text-foreground"
                  />
                  <Button
                    variant={aiChat.aiConfig?.enabled ? 'outline' : 'cool'}
                    size="sm"
                    disabled={busyAction}
                    onClick={() =>
                      void runAction(() =>
                        aiChat.toggleTenantAiOptIn(!aiChat.aiConfig?.enabled, Number(budgetInput) || 20000),
                      )
                    }
                  >
                    {aiChat.aiConfig?.enabled ? 'Disable AI' : 'Enable AI'}
                  </Button>
                </div>
                <p className="text-[11px] text-muted-foreground">
                  AI can never mutate ledger rows, payroll salaries, invoices, or room rates.
                </p>
              </div>
            </div>

            <div className="space-y-3 rounded-xl border border-border bg-card/85 p-5 backdrop-blur-sm">
              <h3 className="text-base font-bold tracking-tight text-foreground">
                Generated Financial Insights ({aiChat.aiInsights.length})
              </h3>
              {aiChat.aiInsights.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  No financial insights generated yet. Run &ldquo;Analyze Financials&rdquo; above to generate a
                  ledger-verified analysis.
                </p>
              ) : (
                <div className="space-y-4">
                  {aiChat.aiInsights.map((ins) => (
                    <div
                      key={ins.id}
                      className="space-y-3 rounded-xl border border-border bg-muted/35 p-4 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-foreground">
                            Period {ins.period} · {ins.sourceReportId}
                          </span>
                          <span className="rounded bg-secondary px-2 py-0.5 font-mono text-[11px] text-secondary-foreground">
                            {ins.providerMode} ({ins.modelVersion})
                          </span>
                        </div>
                        <span
                          className={`rounded-full px-2.5 py-0.5 font-semibold uppercase ${
                            ins.status === 'accepted'
                              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                              : ins.status === 'ignored'
                                ? 'bg-secondary text-muted-foreground'
                                : 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
                          }`}
                        >
                          {ins.status.replace('_', ' ')}
                        </span>
                      </div>

                      <p className="text-sm font-medium text-foreground">{ins.summaryText}</p>

                      <div className="grid gap-2 rounded-lg border border-border bg-background/70 p-3 font-mono sm:grid-cols-4">
                        <div>
                          <div className="text-[10px] text-muted-foreground">Verified Revenue</div>
                          <div className="font-bold text-foreground">
                            {formatPkrFromMinor(ins.citedRevenueMinor)}
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] text-muted-foreground">Verified Expenses</div>
                          <div className="font-bold text-rose-600 dark:text-rose-400">
                            {formatPkrFromMinor(ins.citedExpenseMinor)}
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] text-muted-foreground">Verified Profit</div>
                          <div className="font-bold text-emerald-700 dark:text-emerald-400">
                            {formatPkrFromMinor(ins.citedProfitMinor)}
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] text-muted-foreground">Deposit Liability</div>
                          <div className="font-bold text-indigo-600 dark:text-indigo-400">
                            {formatPkrFromMinor(ins.citedDepositLiabilityMinor)}
                          </div>
                        </div>
                      </div>

                      <div className="grid gap-3 md:grid-cols-2">
                        <div className="space-y-1">
                          <div className="font-semibold text-foreground">Observations</div>
                          <ul className="list-disc space-y-1 pl-4 text-muted-foreground">
                            {ins.observations.map((obs, idx) => (
                              <li key={idx}>{obs}</li>
                            ))}
                          </ul>
                        </div>
                        <div className="space-y-1">
                          <div className="font-semibold text-foreground">Suggestions (With Assumptions)</div>
                          <ul className="space-y-1.5 text-muted-foreground">
                            {ins.suggestions.map((sug, idx) => (
                              <li key={idx} className="rounded border border-border bg-background/60 p-2">
                                <div className="font-semibold text-foreground">
                                  {sug.title}{' '}
                                  {sug.estimatedEffectMinor > 0 && (
                                    <span className="font-mono text-emerald-700 dark:text-emerald-400">
                                      (+{formatPkrFromMinor(sug.estimatedEffectMinor)})
                                    </span>
                                  )}
                                </div>
                                <div>{sug.rationale}</div>
                                <div className="mt-0.5 text-[11px] italic">{sug.assumptions}</div>
                              </li>
                            ))}
                          </ul>
                        </div>
                      </div>

                      <div className="text-[11px] text-muted-foreground">
                        <strong>Caveats:</strong> {ins.caveats.join(' · ')}
                      </div>

                      {ins.status === 'pending_review' && (
                        <div className="flex gap-2 pt-1">
                          <Button
                            variant="cool"
                            size="sm"
                            disabled={busyAction}
                            onClick={() => void runAction(() => aiChat.reviewAiInsight(ins.id, 'accepted'))}
                          >
                            <Check className="h-3.5 w-3.5" /> Accept Note
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={busyAction}
                            onClick={() => void runAction(() => aiChat.reviewAiInsight(ins.id, 'ignored'))}
                          >
                            <X className="h-3.5 w-3.5" /> Ignore
                          </Button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}

        {canSeePlatformTelemetry && (
          <div className="space-y-4 rounded-xl border border-indigo-500/30 bg-card/85 p-5 backdrop-blur-sm">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Activity className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                <div>
                  <h3 className="text-base font-bold tracking-tight text-foreground">
                    Platform AI Adapter Telemetry &amp; Kill Switch
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    Redacted request/latency/cost counts only. Zero raw prompts, student PII, or owner ledger records.
                  </p>
                </div>
              </div>
              {fb.isPlatformAdmin && (
                <div className="flex items-center gap-2">
                  <input
                    value={killReason}
                    onChange={(e) => setKillReason(e.target.value)}
                    placeholder="Kill switch audit reason"
                    className="w-48 rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs text-foreground"
                  />
                  <Button
                    variant={aiChat.aiPolicy.killSwitchActive ? 'cool' : 'destructive'}
                    size="sm"
                    disabled={busyAction}
                    onClick={() =>
                      void runAction(() =>
                        aiChat.toggleGlobalAiKillSwitch(!aiChat.aiPolicy.killSwitchActive, killReason),
                      )
                    }
                  >
                    {aiChat.aiPolicy.killSwitchActive ? 'Resume Global AI' : 'Activate Kill Switch'}
                  </Button>
                </div>
              )}
            </div>

            <div className="grid gap-3 sm:grid-cols-4">
              <div className="rounded-lg border border-border bg-muted/45 p-3">
                <div className="text-[11px] text-muted-foreground">Aggregate Requests</div>
                <div className="mt-1 font-mono text-xl font-bold text-foreground">{totalTelRequests}</div>
              </div>
              <div className="rounded-lg border border-border bg-muted/45 p-3">
                <div className="text-[11px] text-muted-foreground">Fallbacks / Rejections</div>
                <div className="mt-1 font-mono text-xl font-bold text-amber-600 dark:text-amber-400">
                  {fallbackCount}
                </div>
              </div>
              <div className="rounded-lg border border-border bg-muted/45 p-3">
                <div className="text-[11px] text-muted-foreground">Avg Adapter Latency</div>
                <div className="mt-1 font-mono text-xl font-bold text-foreground">{avgLatency} ms</div>
              </div>
              <div className="rounded-lg border border-border bg-muted/45 p-3">
                <div className="text-[11px] text-muted-foreground">Est. Adapter Spend</div>
                <div className="mt-1 font-mono text-xl font-bold text-emerald-700 dark:text-emerald-400">
                  ${(totalMicroUsd / 1_000_000).toFixed(4)}
                </div>
              </div>
            </div>

            <div className="max-h-56 space-y-1.5 overflow-y-auto pr-1">
              {aiChat.aiTelemetry.map((tel) => (
                <div
                  key={tel.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-muted/35 px-3 py-2 font-mono text-xs"
                >
                  <span className="text-foreground">
                    {tel.modelVersion} · {tel.providerMode} · {tel.latencyMs}ms · {tel.tokenEstimate} tok
                  </span>
                  <span
                    className={
                      tel.outcome === 'success'
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-amber-700 dark:text-amber-400'
                    }
                  >
                    {tel.outcome}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  // mode === 'chat': Hostel Community Chat & Moderator Reports
  if (!aiChat.isActiveMember) {
    return (
      <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-5 text-xs text-foreground">
        <strong>Chat Access Requires Active Membership:</strong> Pending, suspended, or departed members cannot access
        hostel conversations.
      </div>
    );
  }

  const peerForDirect =
    activeConversation?.type === 'direct'
      ? activeConversation.memberUids.find((uid) => uid !== fb.user?.uid) ?? ''
      : '';

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-3 rounded-xl border border-border bg-card/85 p-4 text-xs backdrop-blur-sm">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400" />
        <div className="text-muted-foreground">
          <strong className="text-foreground">Privacy-Preserving Hostel Chat:</strong> Conversations stay strictly within{' '}
          <span className="font-semibold text-foreground">{fb.activeHostel?.name}</span> using opt-in directory display
          names only. Owners/managers cannot browse private student threads; moderation access is strictly limited to
          explicitly reported messages. Transport is TLS + Firestore encrypted at rest (not end-to-end encrypted).
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Left column: Opt-in Start + Conversations + Blocks */}
        <div className="space-y-4">
          <div className="space-y-3 rounded-xl border border-border bg-card/85 p-4 backdrop-blur-sm">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold tracking-tight text-foreground">Start Conversation</h3>
              <button
                onClick={() => setShowGroupBuilder((v) => !v)}
                className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground"
              >
                <Users className="h-3.5 w-3.5" /> {showGroupBuilder ? '1:1 Mode' : 'New Group'}
              </button>
            </div>

            {!showGroupBuilder ? (
              <div className="flex gap-2">
                <select
                  value={peerSelectUid}
                  onChange={(e) => setPeerSelectUid(e.target.value)}
                  className="flex-1 rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs text-foreground"
                >
                  <option value="">Select opt-in resident…</option>
                  {optInPeers.map((p) => (
                    <option key={p.uid} value={p.uid}>
                      {p.displayName}
                    </option>
                  ))}
                </select>
                <Button
                  variant="cool"
                  size="sm"
                  disabled={!peerSelectUid || busyAction}
                  onClick={() => {
                    const peer = optInPeers.find((p) => p.uid === peerSelectUid);
                    if (!peer) return;
                    void runAction(() => aiChat.startDirectConversation(peer.uid, peer.displayName));
                  }}
                >
                  <Plus className="h-3.5 w-3.5" /> Chat
                </Button>
              </div>
            ) : (
              <div className="space-y-2">
                <input
                  value={groupTitle}
                  onChange={(e) => setGroupTitle(e.target.value)}
                  placeholder="Group title (e.g. Floor 2 Study)"
                  className="w-full rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs text-foreground"
                />
                <div className="max-h-28 space-y-1 overflow-y-auto rounded-lg border border-border bg-background/60 p-2 text-xs">
                  {optInPeers.length === 0 ? (
                    <span className="text-muted-foreground">No other opt-in residents available.</span>
                  ) : (
                    optInPeers.map((p) => (
                      <label key={p.uid} className="flex items-center gap-2 text-foreground">
                        <input
                          type="checkbox"
                          checked={groupMembers.includes(p.uid)}
                          onChange={(e) =>
                            setGroupMembers((prev) =>
                              e.target.checked ? [...prev, p.uid] : prev.filter((id) => id !== p.uid),
                            )
                          }
                        />
                        <span>{p.displayName}</span>
                      </label>
                    ))
                  )}
                </div>
                <Button
                  variant="cool"
                  size="sm"
                  disabled={busyAction}
                  onClick={() => {
                    const chosen = optInPeers
                      .filter((p) => groupMembers.includes(p.uid))
                      .map((p) => ({ uid: p.uid, displayName: p.displayName }));
                    void runAction(() => aiChat.createGroupConversation(groupTitle, chosen));
                    setGroupTitle('');
                    setGroupMembers([]);
                    setShowGroupBuilder(false);
                  }}
                  className="w-full"
                >
                  Create Group
                </Button>
              </div>
            )}
          </div>

          <div className="space-y-2 rounded-xl border border-border bg-card/85 p-4 backdrop-blur-sm">
            <h3 className="text-sm font-bold tracking-tight text-foreground">
              My Threads ({aiChat.conversations.length})
            </h3>
            {aiChat.conversations.length === 0 ? (
              <p className="text-xs text-muted-foreground">No conversations yet.</p>
            ) : (
              <div className="space-y-1.5">
                {aiChat.conversations.map((c) => {
                  const active = c.id === aiChat.activeConversationId;
                  return (
                    <button
                      key={c.id}
                      onClick={() => aiChat.setActiveConversationId(c.id)}
                      className={`w-full rounded-lg border p-2.5 text-left text-xs transition ${
                        active
                          ? 'border-primary bg-accent/60 text-foreground'
                          : 'border-border bg-muted/35 text-muted-foreground hover:bg-muted/70 hover:text-foreground'
                      }`}
                    >
                      <div className="flex items-center justify-between font-semibold text-foreground">
                        <span className="truncate">{c.title}</span>
                        <span className="rounded bg-secondary px-1.5 py-0.5 text-[10px] uppercase">
                          {c.type}
                        </span>
                      </div>
                      {c.lastMessagePreview && (
                        <div className="mt-1 truncate text-[11px]">{c.lastMessagePreview}</div>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {aiChat.blocks.length > 0 && (
            <div className="space-y-2 rounded-xl border border-border bg-card/85 p-4 backdrop-blur-sm">
              <h4 className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
                Blocked Users ({aiChat.blocks.length})
              </h4>
              {aiChat.blocks.map((b) => (
                <div
                  key={b.id}
                  className="flex items-center justify-between rounded-lg border border-border bg-muted/35 px-2.5 py-1.5 text-xs"
                >
                  <span className="text-foreground">{b.blockedDisplayName || b.blockedUid}</span>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => void runAction(() => aiChat.unblockHostelMember(b.blockedUid))}
                  >
                    Unblock
                  </Button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right column: Active Message Stream */}
        <div className="flex min-h-[420px] flex-col justify-between rounded-xl border border-border bg-card/85 p-5 backdrop-blur-sm lg:col-span-2">
          {!activeConversation ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-2 text-center text-xs text-muted-foreground">
              <MessageSquare className="h-8 w-8 opacity-40" />
              <div>Select a conversation or start a 1:1 / group chat with an opt-in resident.</div>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
                <div>
                  <h3 className="text-base font-bold tracking-tight text-foreground">{activeConversation.title}</h3>
                  <p className="text-[11px] text-muted-foreground">
                    {activeConversation.memberUids.length} participant(s) · Deduplicated &amp; rate-limited (10 msg/min)
                  </p>
                </div>
                {peerForDirect && (
                  <Button
                    variant="destructive"
                    size="sm"
                    disabled={busyAction}
                    onClick={() =>
                      void runAction(() =>
                        aiChat.blockHostelMember(
                          peerForDirect,
                          activeConversation.memberNames[peerForDirect] ?? 'Resident',
                        ),
                      )
                    }
                  >
                    <Ban className="h-3.5 w-3.5" /> Block User
                  </Button>
                )}
              </div>

              <div className="my-4 max-h-80 flex-1 space-y-2.5 overflow-y-auto pr-1">
                {aiChat.messages.length === 0 ? (
                  <p className="text-xs text-muted-foreground">No messages in this thread yet.</p>
                ) : (
                  aiChat.messages.map((m) => {
                    const isMine = m.senderUid === fb.user?.uid;
                    const isHidden = m.moderationState === 'hidden';
                    return (
                      <div
                        key={m.id}
                        className={`rounded-xl border p-3 text-xs ${
                          isMine
                            ? 'ml-8 border-primary/30 bg-primary/10'
                            : 'mr-8 border-border bg-muted/45'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-foreground">{m.senderDisplayName}</span>
                          <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
                            <span>{m.sentAtLabel || 'Just now'}</span>
                            {!isMine && !isHidden && (
                              <button
                                onClick={() => setReportTargetId(reportTargetId === m.id ? null : m.id)}
                                title="Report abusive message"
                                className="inline-flex items-center gap-1 hover:text-rose-600"
                              >
                                <Flag className="h-3 w-3" /> Report
                              </button>
                            )}
                          </div>
                        </div>
                        <p className={`mt-1 text-sm ${isHidden ? 'italic text-muted-foreground' : 'text-foreground'}`}>
                          {isHidden ? '[Message hidden by hostel moderator]' : m.text}
                        </p>
                        {m.moderationState === 'reported' && (
                          <span className="mt-1 inline-block rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-medium text-amber-800 dark:text-amber-300">
                            Reported for review
                          </span>
                        )}

                        {reportTargetId === m.id && (
                          <div className="mt-2 space-y-2 rounded-lg border border-rose-500/30 bg-background p-2.5">
                            <div className="flex gap-2">
                              <select
                                value={reportReason}
                                onChange={(e) => setReportReason(e.target.value as typeof reportReason)}
                                className="rounded border border-border bg-background px-2 py-1 text-xs"
                              >
                                <option value="harassment">Harassment</option>
                                <option value="spam">Spam</option>
                                <option value="scam">Scam</option>
                                <option value="inappropriate">Inappropriate</option>
                                <option value="other">Other</option>
                              </select>
                              <input
                                value={reportDetails}
                                onChange={(e) => setReportDetails(e.target.value)}
                                placeholder="Moderation context"
                                className="flex-1 rounded border border-border bg-background px-2 py-1 text-xs"
                              />
                            </div>
                            <Button
                              variant="destructive"
                              size="sm"
                              disabled={busyAction}
                              onClick={() => {
                                void runAction(() =>
                                  aiChat.reportChatMessage({
                                    conversationId: activeConversation.id,
                                    messageId: m.id,
                                    reportedSenderUid: m.senderUid,
                                    reportedTextSnapshot: m.text,
                                    reason: reportReason,
                                    details: reportDetails,
                                  }),
                                );
                                setReportTargetId(null);
                                setReportDetails('');
                              }}
                            >
                              Submit Report
                            </Button>
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>

              <div className="flex gap-2 border-t border-border pt-3">
                <input
                  value={messageText}
                  onChange={(e) => setMessageText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey && messageText.trim()) {
                      e.preventDefault();
                      const textToSend = messageText;
                      setMessageText('');
                      void runAction(() => aiChat.sendChatMessage(activeConversation.id, textToSend));
                    }
                  }}
                  placeholder="Write a text-only message..."
                  className="flex-1 rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground"
                />
                <Button
                  variant="cool"
                  size="sm"
                  disabled={busyAction || !messageText.trim()}
                  onClick={() => {
                    const textToSend = messageText;
                    setMessageText('');
                    void runAction(() => aiChat.sendChatMessage(activeConversation.id, textToSend));
                  }}
                >
                  <Send className="h-3.5 w-3.5" /> Send
                </Button>
              </div>
            </>
          )}
        </div>
      </div>

      {(fb.canReviewActiveHostel || fb.isPlatformAdmin) && (
        <div className="space-y-3 rounded-xl border border-border bg-card/85 p-5 backdrop-blur-sm">
          <h3 className="text-base font-bold tracking-tight text-foreground">
            Reported Content Moderation Queue ({aiChat.chatReports.length})
          </h3>
          <p className="text-xs text-muted-foreground">
            Only reported message snapshots appear here; unreported private messages cannot be browsed. All moderator
            decisions append an immutable audit log entry.
          </p>
          {aiChat.chatReports.length === 0 ? (
            <p className="text-xs text-muted-foreground">No reported chat messages awaiting moderation.</p>
          ) : (
            <div className="space-y-2.5">
              {aiChat.chatReports.map((rep) => (
                <div key={rep.id} className="space-y-2 rounded-lg border border-border bg-muted/35 p-3 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold uppercase text-rose-600 dark:text-rose-400">
                      {rep.reason} · Message {rep.messageId}
                    </span>
                    <span className="rounded bg-secondary px-2 py-0.5 font-medium text-secondary-foreground">
                      {rep.status}
                    </span>
                  </div>
                  <div className="rounded border border-border bg-background/70 p-2 font-mono text-foreground">
                    &ldquo;{rep.reportedTextSnapshot}&rdquo;
                  </div>
                  {rep.details && <div className="text-muted-foreground">Reporter note: {rep.details}</div>}
                  {rep.status === 'open' && (
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <input
                        value={modNotes[rep.id] ?? ''}
                        onChange={(e) => setModNotes((prev) => ({ ...prev, [rep.id]: e.target.value }))}
                        placeholder="Moderator audit note"
                        className="flex-1 rounded border border-border bg-background px-2.5 py-1 text-xs text-foreground"
                      />
                      <Button
                        variant="destructive"
                        size="sm"
                        disabled={busyAction}
                        onClick={() =>
                          void runAction(() =>
                            aiChat.moderateChatReport(rep.id, 'reviewed_hidden', modNotes[rep.id] ?? ''),
                          )
                        }
                      >
                        Hide Message
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={busyAction}
                        onClick={() =>
                          void runAction(() =>
                            aiChat.moderateChatReport(rep.id, 'dismissed', modNotes[rep.id] ?? ''),
                          )
                        }
                      >
                        Dismiss
                      </Button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
