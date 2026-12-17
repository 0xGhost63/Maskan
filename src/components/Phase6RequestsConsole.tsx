import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  BookOpenCheck,
  CheckCircle2,
  ClipboardList,
  Lock,
  LogIn,
  Megaphone,
  MessageSquare,
  Plus,
  RefreshCw,
  Send,
  ShieldAlert,
  UserCheck,
} from 'lucide-react';
import { signInWithGoogle } from '../firebase';
import { CommandResult } from '../hooks/useMaskanStore';
import { usePhase1Firebase } from '../hooks/usePhase1Firebase';
import { usePhase3Housing } from '../hooks/usePhase3Housing';
import { usePhase6Requests } from '../hooks/usePhase6Requests';
import {
  evaluateSlaStatus,
  isAnnouncementVisibleToMember,
  isPermissionRequestType,
  isRoomLinkedRequestType,
  Phase6RequestType,
} from '../utils/requestMath';

interface Phase6RequestsConsoleProps {
  fb: ReturnType<typeof usePhase1Firebase>;
  housing: ReturnType<typeof usePhase3Housing>;
  reqStore: ReturnType<typeof usePhase6Requests>;
  onNotify: (res: CommandResult) => void;
  onGoToPhase1: () => void;
  onGoToPhase2: () => void;
}

const REQUEST_TYPES: { id: Phase6RequestType; label: string }[] = [
  { id: 'leave', label: 'Leave Request' },
  { id: 'guest', label: 'Guest / Visitor' },
  { id: 'complaint', label: 'General / Room Complaint' },
  { id: 'staff_complaint', label: 'Confidential Staff Complaint' },
  { id: 'suggestion', label: 'Suggestion' },
  { id: 'cleaning', label: 'Room Cleaning Request' },
  { id: 'query', label: 'Ask a Thing / Query' },
];

export const Phase6RequestsConsole: React.FC<Phase6RequestsConsoleProps> = ({
  fb,
  housing,
  reqStore,
  onNotify,
  onGoToPhase1,
  onGoToPhase2,
}) => {
  const [submitting, setSubmitting] = useState(false);

  // Create Request Form (Student)
  const [reqType, setReqType] = useState<Phase6RequestType>('leave');
  const [reqTitle, setReqTitle] = useState('');
  const [reqDetails, setReqDetails] = useState('');
  const [reqRoomId, setReqRoomId] = useState('');
  const [reqStartDate, setReqStartDate] = useState(reqStore.todayDate);
  const [reqEndDate, setReqEndDate] = useState(reqStore.todayDate);
  const [reqOvernight, setReqOvernight] = useState(false);
  const [reqVisitorName, setReqVisitorName] = useState('');
  const [reqCleaningSlot, setReqCleaningSlot] = useState('Morning (10:00–12:00)');
  const [reqAccusedUid, setReqAccusedUid] = useState('');

  // Filters & Thread Expansion
  const [typeFilter, setTypeFilter] = useState<'all' | Phase6RequestType>('all');
  const [expandedReqId, setExpandedReqId] = useState<string | null>(null);
  const [replyDraft, setReplyDraft] = useState('');
  const [decisionDraftByReq, setDecisionDraftByReq] = useState<Record<string, string>>({});
  const [assigneeDraftByReq, setAssigneeDraftByReq] = useState<Record<string, string>>({});

  // Rules Publisher
  const [ruleTitle, setRuleTitle] = useState('Hostel Conduct, Quiet Hours & Visitor Policy');
  const [ruleContent, setRuleContent] = useState(
    '1. Quiet hours 23:00–06:00. 2. Overnight guests require prior approval. 3. Gate entry logged via security.',
  );
  const [ruleEffectiveDate, setRuleEffectiveDate] = useState(reqStore.todayDate);

  // Announcement Publisher
  const [annTitle, setAnnTitle] = useState('');
  const [annBody, setAnnBody] = useState('');
  const [annAudience, setAnnAudience] = useState<'all' | 'room' | 'staff'>('all');
  const [annTargetRoomId, setAnnTargetRoomId] = useState('');
  const [annEffectiveDate, setAnnEffectiveDate] = useState(reqStore.todayDate);
  const [annExpiresDate, setAnnExpiresDate] = useState(() => {
    const d = new Date();
    d.setUTCDate(d.getUTCDate() + 14);
    return d.toISOString().slice(0, 10);
  });

  const runAction = async (fn: () => Promise<CommandResult>, onSuccess?: () => void) => {
    setSubmitting(true);
    try {
      const res = await fn();
      onNotify(res);
      if (res.ok && onSuccess) onSuccess();
    } catch (err) {
      onNotify({
        ok: false,
        message: err instanceof Error ? err.message : 'Request operation failed.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const staffMembers = useMemo(
    () =>
      fb.members.filter(
        (m) => m.status === 'active' && (m.role === 'staff' || m.role === 'manager'),
      ),
    [fb.members],
  );

  const ownRoomLock = useMemo(
    () => housing.occupancyLocks.find((l) => l.uid === fb.user?.uid) ?? null,
    [housing.occupancyLocks, fb.user?.uid],
  );

  const visibleAnnouncements = useMemo(
    () =>
      reqStore.announcements.filter((a) =>
        isAnnouncementVisibleToMember({
          audience: a.audience,
          targetRoomId: a.targetRoomId,
          effectiveDate: a.effectiveDate,
          expiresDate: a.expiresDate,
          todayIso: reqStore.todayDate,
          isReviewerOrOwner: reqStore.isReviewer,
          isStaff: reqStore.isStaff,
          studentRoomId: ownRoomLock?.roomId,
        }),
      ),
    [reqStore.announcements, reqStore.todayDate, reqStore.isReviewer, reqStore.isStaff, ownRoomLock?.roomId],
  );

  const filteredRequests = useMemo(() => {
    if (typeFilter === 'all') return reqStore.requests;
    return reqStore.requests.filter((r) => r.type === typeFilter);
  }, [reqStore.requests, typeFilter]);

  const queueStats = useMemo(() => {
    let open = 0;
    let confidential = 0;
    let slaOverdue = 0;
    for (const r of reqStore.requests) {
      if (r.status === 'submitted' || r.status === 'in_review' || r.status === 'assigned') {
        open += 1;
      }
      if (r.confidential) confidential += 1;
      const sla = evaluateSlaStatus(r);
      if (sla === 'ack_overdue' || sla === 'resolve_overdue') slaOverdue += 1;
    }
    const unreadNotifs = reqStore.notifications.filter((n) => !n.read).length;
    return { open, confidential, slaOverdue, unreadNotifs };
  }, [reqStore.requests, reqStore.notifications]);

  const toggleExpandThread = (reqId: string) => {
    if (expandedReqId === reqId) {
      setExpandedReqId(null);
    } else {
      setExpandedReqId(reqId);
      void reqStore.loadRequestEvents(reqId);
    }
  };

  // 1. Auth Gate
  if (!fb.authReady || !fb.user) {
    return (
      <div className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-8 text-center space-y-4">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
          <ClipboardList className="h-6 w-6" />
        </div>
        <h2 className="text-lg font-bold text-slate-900">Phase 6: Requests, Rules &amp; Alerts</h2>
        <p className="text-sm text-slate-600">
          Sign in with your verified Google account to submit or review leave/guest permissions, room-linked
          complaints, confidential staff reports, hostel rules acknowledgements, and announcements.
        </p>
        <button
          onClick={() => void signInWithGoogle()}
          className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800"
        >
          <LogIn className="h-4 w-4" /> Sign in with Google
        </button>
      </div>
    );
  }

  // 2. No Hostel Gate
  if (!fb.activeHostel) {
    return (
      <div className="mx-auto max-w-2xl rounded-2xl border border-amber-200 bg-amber-50/70 p-7 space-y-4">
        <div className="flex items-center gap-2 text-amber-900 font-bold text-base">
          <AlertTriangle className="h-5 w-5 text-amber-700" />
          No Hostel Selected Yet
        </div>
        <p className="text-sm text-amber-900/80">
          Provision a hostel or redeem an invite in Phase 1 before using Phase 6 Requests &amp; Notices.
        </p>
        <button
          onClick={onGoToPhase1}
          className="rounded-lg bg-amber-800 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-900"
        >
          Go to Phase 1 (Firebase Setup)
        </button>
      </div>
    );
  }

  // 3. Pending Gate
  if (!reqStore.isReviewer && fb.ownMemberStatus !== 'active') {
    return (
      <div className="mx-auto max-w-2xl rounded-2xl border border-amber-300 bg-amber-50 p-7 space-y-4">
        <div className="flex items-center gap-2 text-amber-900 font-bold text-base">
          <ShieldAlert className="h-5 w-5 text-amber-700" />
          Requests &amp; Notices Locked Until Approval
        </div>
        <p className="text-sm text-amber-900/85">
          Your membership for <strong>{fb.activeHostel.name}</strong> is{' '}
          <span className="font-mono font-bold uppercase">{fb.ownMemberStatus || 'pending'}</span>. Complete
          Phase 2 verification before submitting requests or acknowledging hostel rules.
        </p>
        <button
          onClick={onGoToPhase2}
          className="rounded-lg bg-amber-800 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-900"
        >
          Go to Phase 2 (Identity &amp; Onboarding)
        </button>
      </div>
    );
  }

  const latestRule = reqStore.rules[0] ?? null;
  const ownAckForLatest = latestRule
    ? reqStore.ruleAcks.find((a) => a.uid === fb.user?.uid && a.versionId === latestRule.id)
    : null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5">
        <div>
          <div className="flex items-center gap-2">
            <span className="rounded bg-emerald-100 px-2 py-0.5 text-[11px] font-bold uppercase text-emerald-800">
              Phase 6 · Live Firestore
            </span>
            <h2 className="text-base font-bold text-slate-900">
              {fb.activeHostel.name} — Requests, Rules &amp; Durable Inbox
            </h2>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Versioned request lifecycles, confidential staff-complaint isolation, room-linked indicators,
            immutable rule versions, and targeted announcements.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {reqStore.isReviewer && (
            <button
              disabled={submitting}
              onClick={() => void runAction(() => reqStore.reconcileRoomIndicators())}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Sync 3D Room Indicators ({reqStore.roomIndicators?.totalOpen ?? 0})
            </button>
          )}
          <button
            onClick={() => void reqStore.loadPhase6Data()}
            disabled={reqStore.loadingRequests}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${reqStore.loadingRequests ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            {reqStore.isStaff ? 'Assigned Tasks' : 'Open Tickets'}
          </div>
          <div className="mt-1 font-mono text-xl font-bold text-slate-900 tabular-nums">{queueStats.open}</div>
          <div className="mt-0.5 text-[11px] text-slate-500">24h ack / 72h resolve SLA</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            Confidential Reports
          </div>
          <div className="mt-1 font-mono text-xl font-bold text-amber-700 tabular-nums">
            {queueStats.confidential}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">Accused staff strictly denied</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            Published Rules Version
          </div>
          <div className="mt-1 font-mono text-xl font-bold text-emerald-700 tabular-nums">
            {latestRule ? `v${latestRule.version}` : 'None'}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">
            {reqStore.isReviewer
              ? `${reqStore.ruleAcks.filter((a) => a.versionId === latestRule?.id).length} acknowledgement(s)`
              : ownAckForLatest
                ? 'Acknowledged'
                : 'Acknowledgement pending'}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            Durable Inbox Unread
          </div>
          <div className="mt-1 font-mono text-xl font-bold text-indigo-700 tabular-nums">
            {queueStats.unreadNotifs}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">
            {visibleAnnouncements.length} active notice(s)
          </div>
        </div>
      </div>

      {/* Student Request Submission Form */}
      {!reqStore.isReviewer && !reqStore.isStaff && (
        <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-slate-900">
              Submit Request, Complaint, Suggestion or Ask a Thing
            </h3>
            {ownRoomLock && (
              <span className="rounded bg-slate-100 px-2.5 py-0.5 font-mono text-xs text-slate-700">
                Linked Room: Rm {ownRoomLock.roomNumber}
              </span>
            )}
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 text-xs">
            <label className="space-y-1">
              <span className="font-medium text-slate-700">Request Category</span>
              <select
                value={reqType}
                onChange={(e) => setReqType(e.target.value as Phase6RequestType)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              >
                {REQUEST_TYPES.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1 sm:col-span-2">
              <span className="font-medium text-slate-700">Subject / Summary Title</span>
              <input
                value={reqTitle}
                onChange={(e) => setReqTitle(e.target.value)}
                placeholder="e.g. Weekend home leave / Room AC maintenance / Ask about laundry"
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </label>

            {(reqType === 'leave' || reqType === 'guest') && (
              <>
                <label className="space-y-1">
                  <span className="font-medium text-slate-700">Start Date</span>
                  <input
                    type="date"
                    value={reqStartDate}
                    onChange={(e) => setReqStartDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-medium text-slate-700">Return / End Date</span>
                  <input
                    type="date"
                    value={reqEndDate}
                    onChange={(e) => setReqEndDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  />
                </label>
              </>
            )}

            {reqType === 'guest' && (
              <>
                <label className="space-y-1">
                  <span className="font-medium text-slate-700">Visitor Name (Minimal Details)</span>
                  <input
                    value={reqVisitorName}
                    onChange={(e) => setReqVisitorName(e.target.value)}
                    placeholder="Visitor full name"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  />
                </label>
                <label className="flex items-center gap-2 pt-5">
                  <input
                    type="checkbox"
                    checked={reqOvernight}
                    onChange={(e) => setReqOvernight(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300"
                  />
                  <span className="font-medium text-slate-700">Overnight stay (never auto-assigns bed)</span>
                </label>
              </>
            )}

            {reqType === 'cleaning' && (
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Preferred Cleaning Slot</span>
                <select
                  value={reqCleaningSlot}
                  onChange={(e) => setReqCleaningSlot(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                >
                  <option value="Morning (10:00–12:00)">Morning (10:00–12:00)</option>
                  <option value="Afternoon (14:00–16:00)">Afternoon (14:00–16:00)</option>
                  <option value="Evening (17:00–19:00)">Evening (17:00–19:00)</option>
                </select>
              </label>
            )}

            {isRoomLinkedRequestType(reqType) && housing.rooms.length > 0 && (
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Room Link (for Admin / 3D Indicator)</span>
                <select
                  value={reqRoomId || ownRoomLock?.roomId || ''}
                  onChange={(e) => setReqRoomId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                >
                  <option value="">Use assigned room / none</option>
                  {housing.rooms.map((rm) => (
                    <option key={rm.id} value={rm.id}>
                      Rm {rm.number} ({rm.buildingName})
                    </option>
                  ))}
                </select>
              </label>
            )}

            {reqType === 'staff_complaint' && (
              <label className="space-y-1">
                <span className="font-medium text-amber-900">
                  Accused Staff/Manager UID (optional, strictly isolated)
                </span>
                <input
                  value={reqAccusedUid}
                  onChange={(e) => setReqAccusedUid(e.target.value)}
                  placeholder="Optional staff UID to block from viewing"
                  className="w-full rounded-lg border border-amber-300 bg-amber-50/40 px-3 py-2 font-mono"
                />
              </label>
            )}

            <label className="space-y-1 sm:col-span-2 lg:col-span-3">
              <span className="font-medium text-slate-700">
                {reqType === 'staff_complaint'
                  ? 'Confidential Details (Stored in restricted requestPrivate; never routed to staff)'
                  : 'Details'}
              </span>
              <textarea
                rows={2}
                value={reqDetails}
                onChange={(e) => setReqDetails(e.target.value)}
                placeholder="Describe your request clearly..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </label>
          </div>
          <button
            disabled={submitting}
            onClick={() => {
              const selectedRoom = housing.rooms.find(
                (r) => r.id === (reqRoomId || ownRoomLock?.roomId),
              );
              void runAction(
                () =>
                  reqStore.createRequest({
                    type: reqType,
                    title: reqTitle,
                    details: reqDetails,
                    roomId: selectedRoom?.id,
                    roomNumber: selectedRoom?.number,
                    startDate: reqType === 'leave' || reqType === 'guest' ? reqStartDate : undefined,
                    endDate: reqType === 'leave' || reqType === 'guest' ? reqEndDate : undefined,
                    overnight: reqType === 'guest' ? reqOvernight : undefined,
                    visitorName: reqType === 'guest' ? reqVisitorName : undefined,
                    cleaningSlot: reqType === 'cleaning' ? reqCleaningSlot : undefined,
                    accusedStaffUid: reqType === 'staff_complaint' && reqAccusedUid.trim() ? reqAccusedUid.trim() : undefined,
                  }),
                () => {
                  setReqTitle('');
                  setReqDetails('');
                  setReqVisitorName('');
                  setReqAccusedUid('');
                },
              );
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
          >
            <Plus className="h-3.5 w-3.5" /> Submit Request
          </button>
        </section>
      )}

      {/* Main 2-Column Workspace: Requests Queue + Rules/Announcements/Inbox */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Left 2 cols: Request Queue & Confidential Threads */}
        <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4 lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-slate-900">
              {reqStore.isReviewer
                ? 'Hostel Requests & Complaints Queue'
                : reqStore.isStaff
                  ? 'Assigned Staff Tasks (Non-Confidential Only)'
                  : 'My Requests & Ticket Timeline'}
            </h3>
            <div className="flex flex-wrap gap-1">
              <button
                onClick={() => setTypeFilter('all')}
                className={`rounded px-2 py-1 text-[11px] font-semibold ${
                  typeFilter === 'all' ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600'
                }`}
              >
                All ({reqStore.requests.length})
              </button>
              {REQUEST_TYPES.map((t) => (
                <button
                  key={t.id}
                  onClick={() => setTypeFilter(t.id)}
                  className={`rounded px-2 py-1 text-[11px] font-semibold ${
                    typeFilter === t.id ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {t.id.replace('_', ' ')}
                </button>
              ))}
            </div>
          </div>

          {filteredRequests.length === 0 ? (
            <p className="rounded-lg bg-slate-50 p-4 text-xs text-slate-500">
              No requests match this filter yet.
            </p>
          ) : (
            <div className="space-y-3">
              {filteredRequests.map((r) => {
                const priv = reqStore.privateDetailsMap[r.id];
                const sla = evaluateSlaStatus(r);
                const events = reqStore.eventsByRequest[r.id] ?? [];
                const decisionNote = decisionDraftByReq[r.id] ?? '';
                const assigneeId = assigneeDraftByReq[r.id] ?? '';

                return (
                  <div key={r.id} className="rounded-lg border border-slate-200 p-4 text-xs space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded bg-slate-100 px-2 py-0.5 font-semibold uppercase text-slate-700">
                          {r.type.replace('_', ' ')}
                        </span>
                        <span className="font-bold text-slate-900 text-sm">{r.title}</span>
                        {r.confidential && (
                          <span className="inline-flex items-center gap-1 rounded bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-900">
                            <Lock className="h-3 w-3" /> Confidential
                          </span>
                        )}
                        {r.roomNumber && (
                          <span className="rounded bg-indigo-50 px-2 py-0.5 font-mono text-[10px] font-semibold text-indigo-800">
                            Rm {r.roomNumber}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5">
                        {(sla === 'ack_overdue' || sla === 'resolve_overdue') && (
                          <span className="rounded bg-rose-100 px-2 py-0.5 text-[10px] font-bold uppercase text-rose-800">
                            {sla.replace('_', ' ')}
                          </span>
                        )}
                        <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 font-semibold text-emerald-800 ring-1 ring-emerald-200">
                          {r.status} · v{r.version}
                        </span>
                      </div>
                    </div>

                    <div className="text-slate-600">
                      From: <strong>{r.studentDisplayName}</strong>
                      {r.startDate && ` · ${r.startDate} → ${r.endDate}`}
                      {r.visitorName && ` · Visitor: ${r.visitorName} (${r.overnight ? 'Overnight' : 'Day'})`}
                      {r.cleaningSlot && ` · Slot: ${r.cleaningSlot}`}
                      {r.assignedToName && ` · Assigned: ${r.assignedToName}`}
                    </div>

                    <p className="rounded bg-slate-50 p-2.5 text-slate-800">
                      {priv ? priv.confidentialDetails : r.details}
                    </p>

                    {r.decisionReason && (
                      <div className="rounded bg-emerald-50/70 px-2.5 py-1.5 text-emerald-900">
                        <strong>Decision / Note:</strong> {r.decisionReason}
                      </div>
                    )}

                    {/* Action Controls */}
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        onClick={() => toggleExpandThread(r.id)}
                        className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-50"
                      >
                        <MessageSquare className="h-3 w-3" />
                        {expandedReqId === r.id ? 'Hide Thread' : 'Thread & Replies'}
                      </button>

                      {/* Reviewer Transitions */}
                      {reqStore.isReviewer &&
                        (r.status === 'submitted' || r.status === 'in_review' || r.status === 'assigned') && (
                          <>
                            <input
                              value={decisionNote}
                              onChange={(e) =>
                                setDecisionDraftByReq((p) => ({ ...p, [r.id]: e.target.value }))
                              }
                              placeholder="Reason / note..."
                              className="rounded border border-slate-300 px-2 py-1 text-xs"
                            />
                            {r.status === 'submitted' && (
                              <button
                                disabled={submitting}
                                onClick={() =>
                                  void runAction(() =>
                                    reqStore.transitionRequest({
                                      requestId: r.id,
                                      expectedVersion: r.version,
                                      toStatus: 'in_review',
                                      reason: decisionNote || 'Moved to review',
                                    }),
                                  )
                                }
                                className="rounded bg-slate-200 px-2.5 py-1 font-semibold text-slate-800"
                              >
                                In Review
                              </button>
                            )}
                            {isPermissionRequestType(r.type) ? (
                              <>
                                <button
                                  disabled={submitting}
                                  onClick={() =>
                                    void runAction(() =>
                                      reqStore.transitionRequest({
                                        requestId: r.id,
                                        expectedVersion: r.version,
                                        toStatus: 'approved',
                                        reason: decisionNote || 'Approved per hostel policy (no bed auto-assigned)',
                                      }),
                                    )
                                  }
                                  className="rounded bg-emerald-700 px-2.5 py-1 font-semibold text-white hover:bg-emerald-800"
                                >
                                  Approve
                                </button>
                                <button
                                  disabled={submitting}
                                  onClick={() =>
                                    void runAction(() =>
                                      reqStore.transitionRequest({
                                        requestId: r.id,
                                        expectedVersion: r.version,
                                        toStatus: 'rejected',
                                        reason: decisionNote || 'Denied per hostel policy',
                                      }),
                                    )
                                  }
                                  className="rounded bg-rose-100 px-2.5 py-1 font-semibold text-rose-800"
                                >
                                  Reject
                                </button>
                              </>
                            ) : (
                              <>
                                {!r.confidential && staffMembers.length > 0 && (
                                  <div className="inline-flex items-center gap-1">
                                    <select
                                      value={assigneeId}
                                      onChange={(e) =>
                                        setAssigneeDraftByReq((p) => ({ ...p, [r.id]: e.target.value }))
                                      }
                                      className="rounded border border-slate-300 px-2 py-1"
                                    >
                                      <option value="">Assign staff...</option>
                                      {staffMembers.map((m) => (
                                        <option key={m.uid} value={m.uid}>
                                          {m.displayName} ({m.role})
                                        </option>
                                      ))}
                                    </select>
                                    <button
                                      disabled={submitting || !assigneeId}
                                      onClick={() => {
                                        const st = staffMembers.find((m) => m.uid === assigneeId);
                                        if (!st) return;
                                        void runAction(() =>
                                          reqStore.transitionRequest({
                                            requestId: r.id,
                                            expectedVersion: r.version,
                                            toStatus: 'assigned',
                                            assigneeUid: st.uid,
                                            assigneeName: st.displayName,
                                            reason: decisionNote || `Assigned to ${st.displayName}`,
                                          }),
                                        );
                                      }}
                                      className="rounded bg-indigo-700 px-2.5 py-1 font-semibold text-white disabled:opacity-40"
                                    >
                                      Assign
                                    </button>
                                  </div>
                                )}
                                <button
                                  disabled={submitting}
                                  onClick={() =>
                                    void runAction(() =>
                                      reqStore.transitionRequest({
                                        requestId: r.id,
                                        expectedVersion: r.version,
                                        toStatus: 'resolved',
                                        reason: decisionNote || 'Resolved by hostel management',
                                      }),
                                    )
                                  }
                                  className="rounded bg-emerald-700 px-2.5 py-1 font-semibold text-white"
                                >
                                  Resolve
                                </button>
                              </>
                            )}
                          </>
                        )}

                      {reqStore.isReviewer && r.status === 'resolved' && (
                        <button
                          disabled={submitting}
                          onClick={() =>
                            void runAction(() =>
                              reqStore.transitionRequest({
                                requestId: r.id,
                                expectedVersion: r.version,
                                toStatus: 'closed',
                                reason: 'Closed after resolution',
                              }),
                            )
                          }
                          className="rounded bg-slate-800 px-2.5 py-1 font-semibold text-white"
                        >
                          Close
                        </button>
                      )}

                      {/* Assigned Staff Action */}
                      {reqStore.isStaff && r.status === 'assigned' && r.assignedToUid === fb.user?.uid && (
                        <button
                          disabled={submitting}
                          onClick={() =>
                            void runAction(() =>
                              reqStore.transitionRequest({
                                requestId: r.id,
                                expectedVersion: r.version,
                                toStatus: 'resolved',
                                reason: 'Completed by assigned staff',
                              }),
                            )
                          }
                          className="rounded bg-emerald-700 px-2.5 py-1 font-semibold text-white"
                        >
                          Mark Resolved
                        </button>
                      )}

                      {/* Student Actions */}
                      {r.studentUid === fb.user?.uid &&
                        (r.status === 'submitted' || r.status === 'in_review') && (
                          <button
                            disabled={submitting}
                            onClick={() =>
                              void runAction(() =>
                                reqStore.transitionRequest({
                                  requestId: r.id,
                                  expectedVersion: r.version,
                                  toStatus: 'cancelled',
                                  reason: 'Cancelled by student before decision',
                                }),
                              )
                            }
                            className="rounded border border-rose-200 bg-rose-50 px-2.5 py-1 font-semibold text-rose-800"
                          >
                            Cancel Request
                          </button>
                        )}
                      {r.studentUid === fb.user?.uid &&
                        !isPermissionRequestType(r.type) &&
                        (r.status === 'resolved' || r.status === 'closed') && (
                          <button
                            disabled={submitting}
                            onClick={() =>
                              void runAction(() =>
                                reqStore.transitionRequest({
                                  requestId: r.id,
                                  expectedVersion: r.version,
                                  toStatus: 'in_review',
                                  escalated: true,
                                  reason: 'Reopened / escalated by student',
                                }),
                              )
                            }
                            className="rounded border border-amber-300 bg-amber-50 px-2.5 py-1 font-semibold text-amber-900"
                          >
                            Reopen / Escalate
                          </button>
                        )}
                    </div>

                    {/* Expanded Thread */}
                    {expandedReqId === r.id && (
                      <div className="mt-2 space-y-2 rounded-lg border border-slate-200 bg-slate-50/70 p-3">
                        <div className="font-semibold text-slate-700">Audit &amp; Reply Timeline</div>
                        {events.length === 0 ? (
                          <div className="text-slate-500">Loading events...</div>
                        ) : (
                          <div className="space-y-1.5">
                            {events.map((ev) => (
                              <div key={ev.id} className="rounded bg-white px-2.5 py-1.5 text-slate-700">
                                <span className="font-semibold text-slate-900">{ev.actorName}</span>{' '}
                                <span className="text-[10px] uppercase text-slate-500">({ev.kind})</span>:{' '}
                                {ev.message}
                              </div>
                            ))}
                          </div>
                        )}
                        <div className="flex gap-2 pt-1">
                          <input
                            value={replyDraft}
                            onChange={(e) => setReplyDraft(e.target.value)}
                            placeholder="Write a reply..."
                            className="flex-1 rounded border border-slate-300 bg-white px-2.5 py-1.5"
                          />
                          <button
                            disabled={submitting}
                            onClick={() =>
                              void runAction(
                                () => reqStore.replyToRequest(r.id, replyDraft),
                                () => setReplyDraft(''),
                              )
                            }
                            className="inline-flex items-center gap-1 rounded bg-slate-900 px-3 py-1.5 font-semibold text-white"
                          >
                            <Send className="h-3 w-3" /> Send
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Right Col: Hostel Rules, Announcements & Durable Inbox */}
        <div className="space-y-6">
          {/* Hostel Rules */}
          <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
            <div className="flex items-center gap-2">
              <BookOpenCheck className="h-4 w-4 text-emerald-700" />
              <h3 className="text-sm font-bold text-slate-900">Versioned Hostel Rules</h3>
            </div>

            {latestRule ? (
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-900">
                    v{latestRule.version}: {latestRule.title}
                  </span>
                  <span className="font-mono text-[11px] text-slate-500">{latestRule.effectiveDate}</span>
                </div>
                <p className="whitespace-pre-wrap text-slate-700">{latestRule.content}</p>
                {!reqStore.isReviewer && !reqStore.isStaff && (
                  <div className="pt-1">
                    {ownAckForLatest ? (
                      <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                        <UserCheck className="h-3.5 w-3.5" /> Acknowledged v{latestRule.version}
                      </span>
                    ) : (
                      <button
                        disabled={submitting}
                        onClick={() =>
                          void runAction(() =>
                            reqStore.acknowledgeRules(latestRule.id, latestRule.version),
                          )
                        }
                        className="rounded bg-emerald-700 px-3 py-1.5 font-semibold text-white hover:bg-emerald-800"
                      >
                        Acknowledge Rules v{latestRule.version}
                      </button>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <p className="text-xs text-slate-500">No rules published yet.</p>
            )}

            {reqStore.isReviewer && (
              <div className="space-y-2 border-t border-slate-200 pt-3 text-xs">
                <div className="font-semibold text-slate-800">Publish New Immutable Version</div>
                <input
                  value={ruleTitle}
                  onChange={(e) => setRuleTitle(e.target.value)}
                  placeholder="Rules title"
                  className="w-full rounded border border-slate-300 px-2.5 py-1.5"
                />
                <input
                  type="date"
                  value={ruleEffectiveDate}
                  onChange={(e) => setRuleEffectiveDate(e.target.value)}
                  className="w-full rounded border border-slate-300 px-2.5 py-1.5"
                />
                <textarea
                  rows={2}
                  value={ruleContent}
                  onChange={(e) => setRuleContent(e.target.value)}
                  className="w-full rounded border border-slate-300 px-2.5 py-1.5"
                />
                <button
                  disabled={submitting}
                  onClick={() =>
                    void runAction(() => reqStore.publishRules(ruleTitle, ruleContent, ruleEffectiveDate))
                  }
                  className="w-full rounded-lg bg-slate-900 py-2 font-semibold text-white hover:bg-slate-800"
                >
                  Publish Rules v{(latestRule?.version ?? 0) + 1}
                </button>
              </div>
            )}
          </section>

          {/* Announcements */}
          <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
            <div className="flex items-center gap-2">
              <Megaphone className="h-4 w-4 text-emerald-700" />
              <h3 className="text-sm font-bold text-slate-900">Targeted Announcements</h3>
            </div>
            {reqStore.isReviewer && (
              <div className="space-y-2 rounded-lg bg-slate-50 p-3 text-xs">
                <input
                  value={annTitle}
                  onChange={(e) => setAnnTitle(e.target.value)}
                  placeholder="Announcement title"
                  className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5"
                />
                <textarea
                  rows={2}
                  value={annBody}
                  onChange={(e) => setAnnBody(e.target.value)}
                  placeholder="Notice message (no sensitive PII)..."
                  className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5"
                />
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={annAudience}
                    onChange={(e) => setAnnAudience(e.target.value as 'all' | 'room' | 'staff')}
                    className="rounded border border-slate-300 bg-white px-2 py-1.5"
                  >
                    <option value="all">All Residents &amp; Staff</option>
                    <option value="room">Specific Room</option>
                    <option value="staff">Staff Only</option>
                  </select>
                  {annAudience === 'room' && (
                    <select
                      value={annTargetRoomId}
                      onChange={(e) => setAnnTargetRoomId(e.target.value)}
                      className="rounded border border-slate-300 bg-white px-2 py-1.5"
                    >
                      <option value="">Select room...</option>
                      {housing.rooms.map((rm) => (
                        <option key={rm.id} value={rm.id}>
                          Rm {rm.number}
                        </option>
                      ))}
                    </select>
                  )}
                  <input
                    type="date"
                    value={annEffectiveDate}
                    onChange={(e) => setAnnEffectiveDate(e.target.value)}
                    className="rounded border border-slate-300 bg-white px-2 py-1.5"
                  />
                  <input
                    type="date"
                    value={annExpiresDate}
                    onChange={(e) => setAnnExpiresDate(e.target.value)}
                    className="rounded border border-slate-300 bg-white px-2 py-1.5"
                  />
                </div>
                <button
                  disabled={submitting}
                  onClick={() => {
                    const targetRoom = housing.rooms.find((r) => r.id === annTargetRoomId);
                    void runAction(
                      () =>
                        reqStore.publishAnnouncement({
                          title: annTitle,
                          body: annBody,
                          audience: annAudience,
                          targetRoomId: targetRoom?.id,
                          targetRoomNumber: targetRoom?.number,
                          effectiveDate: annEffectiveDate,
                          expiresDate: annExpiresDate,
                        }),
                      () => {
                        setAnnTitle('');
                        setAnnBody('');
                      },
                    );
                  }}
                  className="w-full rounded-lg bg-emerald-700 py-1.5 font-semibold text-white hover:bg-emerald-800"
                >
                  Publish &amp; Notify Inbox
                </button>
              </div>
            )}
            <div className="space-y-2">
              {visibleAnnouncements.length === 0 ? (
                <p className="text-xs text-slate-500">No active announcements.</p>
              ) : (
                visibleAnnouncements.slice(0, 8).map((a) => (
                  <div key={a.id} className="rounded-lg border border-slate-200 p-3 text-xs space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-900">{a.title}</span>
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] uppercase text-slate-600">
                        {a.audience === 'room' ? `Rm ${a.targetRoomNumber}` : a.audience}
                      </span>
                    </div>
                    <p className="text-slate-700">{a.body}</p>
                    <div className="text-[10px] text-slate-400">
                      {a.effectiveDate} → {a.expiresDate}
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>

          {/* Durable Inbox */}
          <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
            <div className="flex items-center gap-2">
              <Bell className="h-4 w-4 text-indigo-700" />
              <h3 className="text-sm font-bold text-slate-900">Durable Notification Inbox</h3>
            </div>
            {reqStore.notifications.length === 0 ? (
              <p className="text-xs text-slate-500">Inbox is empty.</p>
            ) : (
              <div className="space-y-2 max-h-60 overflow-y-auto">
                {reqStore.notifications.map((n) => (
                  <div
                    key={n.id}
                    className={`flex items-center justify-between gap-2 rounded-lg border p-2.5 text-xs ${
                      n.read ? 'border-slate-200 bg-white text-slate-500' : 'border-indigo-200 bg-indigo-50/50 text-slate-900'
                    }`}
                  >
                    <div>
                      <div className="font-semibold">{n.title}</div>
                      <div className="text-[10px] uppercase text-slate-400">{n.type}</div>
                    </div>
                    {!n.read && (
                      <button
                        disabled={submitting}
                        onClick={() => void runAction(() => reqStore.markNotificationRead(n.id))}
                        className="inline-flex items-center gap-1 rounded bg-indigo-700 px-2 py-1 text-[10px] font-semibold text-white"
                      >
                        <CheckCircle2 className="h-3 w-3" /> Read
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
