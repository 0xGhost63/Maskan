import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRightLeft,
  BedDouble,
  Building2,
  CheckCircle2,
  DoorOpen,
  Layers,
  LogIn,
  LogOut,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  Sparkles,
  Users,
  Wrench,
} from 'lucide-react';
import { signInWithGoogle } from '../firebase';
import { CommandResult } from '../hooks/useMaskanStore';
import { usePhase1Firebase } from '../hooks/usePhase1Firebase';
import { buildBedSuffix, LiveBed, usePhase3Housing } from '../hooks/usePhase3Housing';
import { formatPkrFromMinor } from '../utils/format';

interface Phase3HousingConsoleProps {
  fb: ReturnType<typeof usePhase1Firebase>;
  housing: ReturnType<typeof usePhase3Housing>;
  onNotify: (res: CommandResult) => void;
  onGoToPhase1: () => void;
  onGoToPhase2: () => void;
}

type BedStatusFilter = 'all' | 'available' | 'occupied' | 'unavailable';

function formatKarachiTimestamp(ts?: { toDate?: () => Date }): string {
  if (!ts || typeof ts.toDate !== 'function') return 'Just now';
  return ts.toDate().toLocaleString('en-PK', {
    timeZone: 'Asia/Karachi',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const Phase3HousingConsole: React.FC<Phase3HousingConsoleProps> = ({
  fb,
  housing,
  onNotify,
  onGoToPhase1,
  onGoToPhase2,
}) => {
  // Wizard & Building State
  const [showWizard, setShowWizard] = useState(false);
  const [showBuildingForm, setShowBuildingForm] = useState(false);
  const [buildingName, setBuildingName] = useState('');
  const [buildingFloors, setBuildingFloors] = useState('3');

  const [wizBuildingId, setWizBuildingId] = useState('');
  const [wizRoomNumber, setWizRoomNumber] = useState('');
  const [wizFloor, setWizFloor] = useState('1');
  const [wizRatePkr, setWizRatePkr] = useState('12000');
  const [wizBedCount, setWizBedCount] = useState('4');
  const [wizBedPrefix, setWizBedPrefix] = useState('');
  const [wizInitialStatus, setWizInitialStatus] = useState<'available' | 'unavailable'>('available');

  // Filter & Search State
  const [searchQuery, setSearchQuery] = useState('');
  const [buildingFilter, setBuildingFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<BedStatusFilter>('all');

  // Action State
  const [assignStudentUid, setAssignStudentUid] = useState('');
  const [assignBedId, setAssignBedId] = useState('');
  const [transferTargetStudentUid, setTransferTargetStudentUid] = useState<string | null>(null);
  const [transferTargetBedId, setTransferTargetBedId] = useState('');
  const [editingBed, setEditingBed] = useState<{ id: string; label: string; ratePkr: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const selectedWizardBuildingId = wizBuildingId || housing.buildings[0]?.id || '';

  const previewBedLabels = useMemo(() => {
    const count = Math.min(16, Math.max(1, Math.trunc(Number(wizBedCount) || 1)));
    const prefix = (wizBedPrefix.trim() || wizRoomNumber.trim() || '101').slice(0, 24);
    return Array.from({ length: count }, (_, idx) => `${prefix}-${buildBedSuffix(idx)}`);
  }, [wizBedCount, wizBedPrefix, wizRoomNumber]);

  const canonicalTotals = useMemo(() => {
    const available = housing.beds.filter((b) => b.status === 'available').length;
    const occupied = housing.beds.filter((b) => b.status === 'occupied').length;
    const unavailable = housing.beds.filter((b) => b.status === 'unavailable').length;
    return {
      totalRooms: housing.rooms.length,
      totalBeds: housing.beds.length,
      availableBeds: available,
      occupiedBeds: occupied,
      unavailableBeds: unavailable,
      activeStudents: housing.occupancyLocks.length,
    };
  }, [housing.rooms.length, housing.beds, housing.occupancyLocks.length]);

  const summaryMismatch = useMemo(() => {
    if (!housing.summary) return housing.beds.length > 0;
    return (
      housing.summary.totalRooms !== canonicalTotals.totalRooms ||
      housing.summary.totalBeds !== canonicalTotals.totalBeds ||
      housing.summary.availableBeds !== canonicalTotals.availableBeds ||
      housing.summary.occupiedBeds !== canonicalTotals.occupiedBeds ||
      housing.summary.unavailableBeds !== canonicalTotals.unavailableBeds
    );
  }, [housing.summary, housing.beds.length, canonicalTotals]);

  const unassignedVerifiedStudents = useMemo(() => {
    const lockedUids = new Set(housing.occupancyLocks.map((l) => l.uid));
    return fb.registrations.filter((r) => r.state === 'verified' && !lockedUids.has(r.uid));
  }, [fb.registrations, housing.occupancyLocks]);

  const availableBeds = useMemo(
    () => housing.beds.filter((b) => b.status === 'available'),
    [housing.beds],
  );

  const buildingMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const b of housing.buildings) map.set(b.id, b.name);
    return map;
  }, [housing.buildings]);

  const roomMap = useMemo(() => {
    const map = new Map<string, (typeof housing.rooms)[number]>();
    for (const r of housing.rooms) map.set(r.id, r);
    return map;
  }, [housing.rooms]);

  const filteredBeds = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return housing.beds.filter((bed) => {
      if (buildingFilter !== 'all' && bed.buildingId !== buildingFilter) return false;
      if (statusFilter !== 'all' && bed.status !== statusFilter) return false;
      if (!q) return true;
      const bName = (buildingMap.get(bed.buildingId) || '').toLowerCase();
      return (
        bed.label.toLowerCase().includes(q) ||
        bed.roomNumber.toLowerCase().includes(q) ||
        bName.includes(q) ||
        (bed.occupantDisplayName || '').toLowerCase().includes(q)
      );
    });
  }, [housing.beds, buildingFilter, statusFilter, searchQuery, buildingMap]);

  const myLock = useMemo(
    () => housing.occupancyLocks.find((l) => l.uid === fb.user?.uid) || null,
    [housing.occupancyLocks, fb.user?.uid],
  );

  const myRoom = myLock ? roomMap.get(myLock.roomId) || null : null;

  const myRoommates = useMemo(() => {
    if (!myLock) return [];
    return housing.beds.filter((b) => b.roomId === myLock.roomId && b.status === 'occupied');
  }, [housing.beds, myLock]);

  const overflowShortage = Math.max(0, unassignedVerifiedStudents.length - availableBeds.length);

  if (!fb.authReady) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
        Loading Firebase session...
      </div>
    );
  }

  if (!fb.user) {
    return (
      <div className="mx-auto max-w-2xl rounded-xl border border-slate-200 bg-white p-8 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200">
          <BedDouble className="h-6 w-6" />
        </div>
        <h2 className="mt-4 text-xl font-bold text-slate-900">Phase 3 — Rooms, Beds &amp; Occupancy</h2>
        <p className="mt-2 text-sm text-slate-600">
          Sign in with Google to configure buildings and rooms with the Quick Room Wizard, assign beds atomically to
          verified students, or inspect your assigned room and roommates.
        </p>
        <button
          onClick={async () => {
            try {
              await signInWithGoogle();
              onNotify({ ok: true, message: 'Signed in with Google.' });
            } catch (err) {
              onNotify({ ok: false, message: err instanceof Error ? err.message : 'Sign-in failed.' });
            }
          }}
          className="mt-6 inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 whitespace-nowrap"
        >
          <LogIn className="h-4 w-4" /> Sign in with Google
        </button>
      </div>
    );
  }

  if (!fb.activeHostel) {
    return (
      <div className="mx-auto max-w-2xl rounded-xl border border-slate-200 bg-white p-8 text-center">
        <h2 className="text-lg font-bold text-slate-900">No Active Hostel Selected</h2>
        <p className="mt-2 text-sm text-slate-600">
          Provision a hostel or redeem an invitation in Phase 1 first to manage or view rooms and beds.
        </p>
        <button
          onClick={onGoToPhase1}
          className="mt-5 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
        >
          Go to Phase 1 (Firebase)
        </button>
      </div>
    );
  }

  if (!housing.canReadHousing) {
    return (
      <div className="mx-auto max-w-2xl rounded-xl border border-amber-200 bg-white p-8 text-center space-y-3">
        <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-amber-50 text-amber-700 border border-amber-200">
          <ShieldAlert className="h-5 w-5" />
        </div>
        <h2 className="text-lg font-bold text-slate-900">Active Verified Membership Required</h2>
        <p className="text-sm text-slate-600">
          Your membership status in <strong>{fb.activeHostel.name}</strong> is currently{' '}
          <span className="font-mono font-semibold">{fb.ownMemberStatus || 'pending'}</span>. Complete Phase 2 onboarding
          and wait for owner/manager verification before accessing room assignments and roommates.
        </p>
        <button
          onClick={onGoToPhase2}
          className="mt-2 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
        >
          Go to Phase 2 (Identity &amp; Verification)
        </button>
      </div>
    );
  }

  const runAction = async (fn: () => Promise<CommandResult>, afterOk?: () => void) => {
    setSubmitting(true);
    try {
      const res = await fn();
      onNotify(res);
      if (res.ok && afterOk) afterOk();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Top Bar Contract: Breadcrumb on Left, <= 2 Single-Line Primary Actions on Right */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white px-5 py-3.5">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5 text-xs font-medium text-slate-500">
            <span>Maskan</span>
            <span>/</span>
            <span className="text-slate-800 font-semibold">{fb.activeHostel.name}</span>
            <span>/</span>
            <span className="text-emerald-700 font-semibold">Rooms &amp; Beds</span>
          </div>
          <div className="mt-0.5 flex flex-wrap items-center gap-3 text-xs text-slate-500">
            <span>Direct verified-student placement &middot; PKR integer paisa rates</span>
            {fb.hostelRefs.length > 1 && (
              <select
                value={fb.selectedHostelId}
                onChange={(e) => fb.setSelectedHostelId(e.target.value)}
                className="rounded border border-slate-300 bg-white px-2 py-0.5 text-xs font-medium text-slate-800"
              >
                {fb.hostelRefs.map((ref) => (
                  <option key={ref.hostelId} value={ref.hostelId}>
                    {ref.hostelName} ({ref.role})
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {fb.canReviewActiveHostel && (
            <>
              <button
                disabled={submitting || housing.loadingHousing}
                onClick={() => void runAction(() => housing.reconcileOccupancy())}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 disabled:opacity-50"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${housing.loadingHousing ? 'animate-spin' : ''}`} />
                Reconcile Counts
              </button>
              <button
                onClick={() => {
                  setShowWizard((prev) => !prev);
                  if (housing.buildings.length === 0) setShowBuildingForm(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800 whitespace-nowrap shrink-0"
              >
                <Sparkles className="h-3.5 w-3.5" />
                {showWizard ? 'Close Room Wizard' : 'New Room Wizard'}
              </button>
            </>
          )}
        </div>
      </div>

      {/* Student Assigned Room & Default Roommates Card (shown for non-reviewers, or if reviewer also has a bed) */}
      {(!fb.canReviewActiveHostel || myLock) && (
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <DoorOpen className="h-4 w-4 text-emerald-700" />
              <h2 className="text-sm font-bold text-slate-900">My Room &amp; Roommates</h2>
            </div>
            <span
              className={`inline-flex items-center rounded px-2 py-0.5 text-xs font-semibold ${
                myLock ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-amber-50 text-amber-800 border border-amber-200'
              }`}
            >
              {myLock ? 'Assigned' : 'Awaiting Bed Placement'}
            </span>
          </div>

          {!myLock ? (
            <div className="py-6 text-center text-sm text-slate-600">
              Your verification is active, and you are queued for room placement. Once an owner or manager assigns you a
              bed, your room number, monthly PKR rate, and roommates will appear here automatically.
            </div>
          ) : (
            <div className="mt-4 grid gap-6 lg:grid-cols-2">
              <div className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-3">
                <div className="rounded-lg border border-slate-200 p-3">
                  <div className="text-slate-500">Building</div>
                  <div className="mt-1 font-semibold text-slate-900">
                    {buildingMap.get(myLock.buildingId) || 'Hostel Building'}
                  </div>
                </div>
                <div className="rounded-lg border border-slate-200 p-3">
                  <div className="text-slate-500">Room &amp; Floor</div>
                  <div className="mt-1 font-mono font-semibold text-slate-900 tabular-nums">
                    Rm {myLock.roomNumber} &middot; F{myRoom?.floor ?? '-'}
                  </div>
                </div>
                <div className="rounded-lg border border-slate-200 p-3">
                  <div className="text-slate-500">Assigned Bed</div>
                  <div className="mt-1 font-mono font-semibold text-emerald-700 tabular-nums">
                    {myLock.bedLabel}
                  </div>
                </div>
                <div className="rounded-lg border border-slate-200 p-3 col-span-2 sm:col-span-3 flex items-center justify-between">
                  <span className="text-slate-500">Monthly Bed Rate</span>
                  <span className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                    {formatPkrFromMinor(myLock.rateMinor)}
                  </span>
                </div>
              </div>

              <div className="rounded-lg border border-slate-200 p-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
                    <Users className="h-3.5 w-3.5 text-emerald-700" />
                    Room {myLock.roomNumber} Residents ({myRoommates.length})
                  </div>
                  <span className="text-[11px] text-slate-500">Non-PII display names only</span>
                </div>
                <div className="mt-3 divide-y divide-slate-100">
                  {myRoommates.map((mate) => {
                    const isMe = mate.occupantUid === fb.user?.uid;
                    return (
                      <div key={mate.id} className="flex items-center justify-between py-2 text-xs">
                        <span className="font-medium text-slate-900">
                          {mate.occupantDisplayName || 'Resident'}{' '}
                          {isMe && <span className="text-emerald-700 font-semibold">(You)</span>}
                        </span>
                        <span className="font-mono text-slate-600 tabular-nums">{mate.label}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {housing.assignments.filter((a) => a.studentUid === fb.user?.uid).length > 0 && (
            <div className="mt-4 border-t border-slate-100 pt-3">
              <div className="text-xs font-semibold text-slate-700 mb-2">My Assignment History</div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="py-2 pr-3">Room / Bed</th>
                      <th className="py-2 pr-3">Status</th>
                      <th className="py-2 pr-3">Move-In</th>
                      <th className="py-2 text-right">Monthly Rate</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {housing.assignments
                      .filter((a) => a.studentUid === fb.user?.uid)
                      .map((a) => (
                        <tr key={a.id} className="h-9">
                          <td className="pr-3 font-mono text-slate-800 tabular-nums">
                            Rm {a.roomNumber} &middot; {a.bedLabel}
                          </td>
                          <td className="pr-3">
                            <span
                              className={`inline-flex rounded px-1.5 py-0.5 text-[11px] font-semibold ${
                                a.status === 'active'
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : 'bg-slate-100 text-slate-600'
                              }`}
                            >
                              {a.status}
                            </span>
                          </td>
                          <td className="pr-3 text-slate-500 tabular-nums">{formatKarachiTimestamp(a.startAt)}</td>
                          <td className="text-right font-mono text-slate-900 tabular-nums">
                            {formatPkrFromMinor(a.rateSnapshotMinor)}
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>
      )}

      {/* Owner / Manager Housing Workspace */}
      {fb.canReviewActiveHostel && (
        <>
          {/* Canonical Occupancy Metric Strip */}
          {housing.loadingHousing && housing.beds.length === 0 ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="h-20 animate-pulse rounded-xl border border-slate-200 bg-white p-4">
                  <div className="h-3 w-20 rounded bg-slate-200" />
                  <div className="mt-3 h-6 w-12 rounded bg-slate-200" />
                </div>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <div className="text-xs font-medium text-slate-500">Rooms</div>
                <div className="mt-1 font-mono text-2xl font-bold text-slate-900 tabular-nums">
                  {canonicalTotals.totalRooms}
                </div>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <div className="text-xs font-medium text-slate-500">Total Beds</div>
                <div className="mt-1 font-mono text-2xl font-bold text-slate-900 tabular-nums">
                  {canonicalTotals.totalBeds}
                </div>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <div className="text-xs font-medium text-slate-500">Available</div>
                <div className="mt-1 font-mono text-2xl font-bold text-emerald-700 tabular-nums">
                  {canonicalTotals.availableBeds}
                </div>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <div className="text-xs font-medium text-slate-500">Occupied</div>
                <div className="mt-1 font-mono text-2xl font-bold text-slate-900 tabular-nums">
                  {canonicalTotals.occupiedBeds}
                </div>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <div className="text-xs font-medium text-slate-500">Unavailable</div>
                <div className="mt-1 font-mono text-2xl font-bold text-amber-600 tabular-nums">
                  {canonicalTotals.unavailableBeds}
                </div>
              </div>
              <div
                className={`rounded-xl border bg-white p-4 ${
                  overflowShortage > 0 ? 'border-rose-300' : 'border-slate-200'
                }`}
              >
                <div className="text-xs font-medium text-slate-500">Verified Queue</div>
                <div
                  className={`mt-1 font-mono text-2xl font-bold tabular-nums ${
                    overflowShortage > 0 ? 'text-rose-600' : 'text-slate-900'
                  }`}
                >
                  {unassignedVerifiedStudents.length}
                </div>
              </div>
            </div>
          )}

          {/* Overflow / Summary Drift Alerts */}
          {(overflowShortage > 0 || summaryMismatch) && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-950">
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-amber-700 shrink-0" />
                <span>
                  {overflowShortage > 0 && (
                    <>
                      <strong>Overflow notice:</strong> {unassignedVerifiedStudents.length} verified student(s) await
                      placement, but only {availableBeds.length} bed(s) are currently available ({overflowShortage}{' '}
                      short).{' '}
                    </>
                  )}
                  {summaryMismatch && (
                    <>
                      <strong>Summary drift detected:</strong> Run Reconcile Counts to sync{' '}
                      <code>summaries/occupancy</code> with canonical bed records.
                    </>
                  )}
                </span>
              </div>
              {summaryMismatch && (
                <button
                  disabled={submitting}
                  onClick={() => void runAction(() => housing.reconcileOccupancy())}
                  className="rounded-lg bg-amber-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-800 whitespace-nowrap"
                >
                  Sync Summary
                </button>
              )}
            </div>
          )}

          {/* Building & Quick Room Wizard Panel */}
          {(showWizard || housing.rooms.length === 0) && (
            <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2">
                  <Layers className="h-4 w-4 text-emerald-700" />
                  <h2 className="text-sm font-bold text-slate-900">
                    Quick Room &amp; Bed Generator Wizard
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setShowBuildingForm((prev) => !prev)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {showBuildingForm ? 'Hide Building Form' : 'Add Building'}
                </button>
              </div>

              {(showBuildingForm || housing.buildings.length === 0) && (
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                  <div className="text-xs font-semibold text-slate-800 mb-2">
                    Step 1 — Create Hostel Building / Wing
                  </div>
                  <div className="grid gap-3 sm:grid-cols-3">
                    <input
                      value={buildingName}
                      onChange={(e) => setBuildingName(e.target.value)}
                      placeholder="Building name (e.g. Iqbal Block)"
                      className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                    />
                    <input
                      type="number"
                      min={1}
                      max={50}
                      value={buildingFloors}
                      onChange={(e) => setBuildingFloors(e.target.value)}
                      placeholder="Floors (e.g. 3)"
                      className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-mono text-slate-900 tabular-nums"
                    />
                    <button
                      disabled={submitting}
                      onClick={() =>
                        void runAction(
                          () => housing.createBuilding(buildingName, Number(buildingFloors) || 1),
                          () => {
                            setBuildingName('');
                            setShowBuildingForm(false);
                          },
                        )
                      }
                      className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                    >
                      <Building2 className="h-3.5 w-3.5" /> Save Building
                    </button>
                  </div>
                </div>
              )}

              {housing.buildings.length > 0 && (
                <div className="space-y-4">
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">Building</label>
                      <select
                        value={selectedWizardBuildingId}
                        onChange={(e) => setWizBuildingId(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                      >
                        {housing.buildings.map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.name} ({b.floors}F)
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">Room Number</label>
                      <input
                        value={wizRoomNumber}
                        onChange={(e) => setWizRoomNumber(e.target.value)}
                        placeholder="e.g. 101"
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-mono text-slate-900"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">Floor</label>
                      <input
                        type="number"
                        min={0}
                        max={50}
                        value={wizFloor}
                        onChange={(e) => setWizFloor(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-mono text-slate-900 tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">Monthly Rate (PKR)</label>
                      <input
                        type="number"
                        min={0}
                        step={500}
                        value={wizRatePkr}
                        onChange={(e) => setWizRatePkr(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-mono text-slate-900 tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">Beds to Generate</label>
                      <input
                        type="number"
                        min={1}
                        max={16}
                        value={wizBedCount}
                        onChange={(e) => setWizBedCount(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-mono text-slate-900 tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">Initial Bed Status</label>
                      <select
                        value={wizInitialStatus}
                        onChange={(e) => setWizInitialStatus(e.target.value as 'available' | 'unavailable')}
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                      >
                        <option value="available">Available</option>
                        <option value="unavailable">Unavailable (Maintenance)</option>
                      </select>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 text-xs">
                        <span className="font-semibold text-slate-700">Bed Prefix (optional):</span>
                        <input
                          value={wizBedPrefix}
                          onChange={(e) => setWizBedPrefix(e.target.value)}
                          placeholder={wizRoomNumber.trim() || '101'}
                          className="w-28 rounded border border-slate-300 bg-white px-2 py-1 text-xs font-mono text-slate-900"
                        />
                      </div>
                      <div className="text-[11px] text-slate-600">
                        Preview:{' '}
                        <span className="font-mono text-slate-900">{previewBedLabels.join(', ')}</span>
                      </div>
                    </div>
                    <button
                      disabled={submitting}
                      onClick={() =>
                        void runAction(
                          () =>
                            housing.createRoomWithBeds({
                              buildingId: selectedWizardBuildingId,
                              roomNumber: wizRoomNumber,
                              floor: Number(wizFloor) || 0,
                              baseRatePkr: Number(wizRatePkr) || 0,
                              bedCount: Number(wizBedCount) || 1,
                              bedPrefix: wizBedPrefix,
                              initialStatus: wizInitialStatus,
                            }),
                          () => {
                            setWizRoomNumber('');
                            setWizBedPrefix('');
                          },
                        )
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50 whitespace-nowrap"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Create Room &amp; {previewBedLabels.length} Bed(s)
                    </button>
                  </div>
                </div>
              )}
            </section>
          )}

          {/* Direct Verified Student Placement Bar */}
          <section className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div>
                <h2 className="text-sm font-bold text-slate-900">Direct Bed Assignment (Verified Students Only)</h2>
                <p className="text-xs text-slate-500">
                  Atomic Firestore transaction enforces a single active bed per student and prevents last-bed race
                  double-booking.
                </p>
              </div>
              <span className="font-mono text-xs text-slate-600 tabular-nums">
                {unassignedVerifiedStudents.length} verified waiting &middot; {availableBeds.length} open bed(s)
              </span>
            </div>

            {unassignedVerifiedStudents.length === 0 ? (
              <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600">
                All currently verified students already hold a bed, or no registrations have been verified in Phase 2
                yet.{' '}
                <button onClick={onGoToPhase2} className="font-semibold text-emerald-700 underline">
                  Review applications in Phase 2
                </button>
              </div>
            ) : (
              <div className="grid gap-3 sm:grid-cols-3">
                <select
                  value={assignStudentUid}
                  onChange={(e) => setAssignStudentUid(e.target.value)}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                >
                  <option value="">Select verified unassigned student...</option>
                  {unassignedVerifiedStudents.map((stu) => (
                    <option key={stu.uid} value={stu.uid}>
                      {stu.displayName} ({stu.cnicMasked})
                    </option>
                  ))}
                </select>
                <select
                  value={assignBedId}
                  onChange={(e) => setAssignBedId(e.target.value)}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                >
                  <option value="">Select available bed...</option>
                  {availableBeds.map((bed) => (
                    <option key={bed.id} value={bed.id}>
                      {buildingMap.get(bed.buildingId) || 'Building'} &middot; Rm {bed.roomNumber} &middot; {bed.label}{' '}
                      ({formatPkrFromMinor(bed.rateMinor)})
                    </option>
                  ))}
                </select>
                <button
                  disabled={submitting || !assignStudentUid || !assignBedId}
                  onClick={() =>
                    void runAction(
                      () => housing.assignBed(assignStudentUid, assignBedId),
                      () => {
                        setAssignStudentUid('');
                        setAssignBedId('');
                      },
                    )
                  }
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
                >
                  <BedDouble className="h-3.5 w-3.5" /> Assign Bed Atomically
                </button>
              </div>
            )}
          </section>

          {/* Inline Transfer Drawer */}
          {transferTargetStudentUid && (
            <section className="rounded-xl border border-indigo-200 bg-indigo-50/50 p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs text-indigo-950">
                <strong>Transfer Resident:</strong>{' '}
                {housing.beds.find((b) => b.occupantUid === transferTargetStudentUid)?.occupantDisplayName ||
                  transferTargetStudentUid}{' '}
                (from{' '}
                <span className="font-mono">
                  {housing.beds.find((b) => b.occupantUid === transferTargetStudentUid)?.label}
                </span>
                )
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={transferTargetBedId}
                  onChange={(e) => setTransferTargetBedId(e.target.value)}
                  className="rounded-lg border border-indigo-300 bg-white px-3 py-1.5 text-xs text-slate-900"
                >
                  <option value="">Pick target available bed...</option>
                  {availableBeds.map((bed) => (
                    <option key={bed.id} value={bed.id}>
                      Rm {bed.roomNumber} &middot; {bed.label} ({formatPkrFromMinor(bed.rateMinor)})
                    </option>
                  ))}
                </select>
                <button
                  disabled={submitting || !transferTargetBedId}
                  onClick={() =>
                    void runAction(
                      () => housing.transferBed(transferTargetStudentUid, transferTargetBedId),
                      () => {
                        setTransferTargetStudentUid(null);
                        setTransferTargetBedId('');
                      },
                    )
                  }
                  className="rounded-lg bg-indigo-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-800 disabled:opacity-50"
                >
                  Confirm Transfer
                </button>
                <button
                  onClick={() => {
                    setTransferTargetStudentUid(null);
                    setTransferTargetBedId('');
                  }}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
              </div>
            </section>
          )}

          {/* Rooms & Beds Inventory Grid */}
          <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
                  <input
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search room, bed, or resident..."
                    className="w-56 rounded-lg border border-slate-300 bg-white pl-8 pr-3 py-1.5 text-xs text-slate-900"
                  />
                </div>
                <select
                  value={buildingFilter}
                  onChange={(e) => setBuildingFilter(e.target.value)}
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800"
                >
                  <option value="all">All Buildings</option>
                  {housing.buildings.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs">
                {(['all', 'available', 'occupied', 'unavailable'] as BedStatusFilter[]).map((st) => (
                  <button
                    key={st}
                    onClick={() => setStatusFilter(st)}
                    className={`rounded-md px-2.5 py-1 font-medium capitalize transition ${
                      statusFilter === st ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>

            {filteredBeds.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-300 py-10 text-center text-xs text-slate-500">
                {housing.beds.length === 0
                  ? 'No rooms or beds configured yet. Use the Quick Room Wizard above to create your first room and physical beds.'
                  : 'No beds match the current search or status filter.'}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="py-2.5 pr-3">Bed</th>
                      <th className="py-2.5 pr-3">Room / Floor</th>
                      <th className="py-2.5 pr-3">Building</th>
                      <th className="py-2.5 pr-3">Status</th>
                      <th className="py-2.5 pr-3">Resident</th>
                      <th className="py-2.5 pr-3 text-right">Monthly Rate</th>
                      <th className="py-2.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredBeds.map((bed: LiveBed) => {
                      const room = roomMap.get(bed.roomId);
                      const isEditing = editingBed?.id === bed.id;
                      return (
                        <tr key={bed.id} className="h-10 hover:bg-slate-50/80">
                          <td className="py-1.5 pr-3 font-mono font-semibold text-slate-900 tabular-nums">
                            {isEditing ? (
                              <input
                                value={editingBed.label}
                                onChange={(e) => setEditingBed({ ...editingBed, label: e.target.value })}
                                className="w-24 rounded border border-slate-300 px-2 py-0.5 text-xs font-mono"
                              />
                            ) : (
                              bed.label
                            )}
                          </td>
                          <td className="py-1.5 pr-3 font-mono text-slate-700 tabular-nums">
                            Rm {bed.roomNumber} &middot; F{room?.floor ?? '-'}
                          </td>
                          <td className="py-1.5 pr-3 text-slate-600">
                            {buildingMap.get(bed.buildingId) || room?.buildingName || '-'}
                          </td>
                          <td className="py-1.5 pr-3">
                            <span
                              className={`inline-flex rounded px-1.5 py-0.5 text-[11px] font-semibold ${
                                bed.status === 'available'
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : bed.status === 'occupied'
                                    ? 'bg-slate-100 text-slate-800'
                                    : 'bg-amber-50 text-amber-800'
                              }`}
                            >
                              {bed.status}
                            </span>
                          </td>
                          <td className="py-1.5 pr-3 text-slate-800">
                            {bed.occupantDisplayName ? (
                              <span className="font-medium">{bed.occupantDisplayName}</span>
                            ) : (
                              <span className="text-slate-400">—</span>
                            )}
                          </td>
                          <td className="py-1.5 pr-3 text-right font-mono font-medium text-slate-900 tabular-nums">
                            {isEditing ? (
                              <input
                                type="number"
                                value={editingBed.ratePkr}
                                onChange={(e) => setEditingBed({ ...editingBed, ratePkr: e.target.value })}
                                className="w-24 rounded border border-slate-300 px-2 py-0.5 text-right text-xs font-mono"
                              />
                            ) : (
                              formatPkrFromMinor(bed.rateMinor)
                            )}
                          </td>
                          <td className="py-1.5 text-right whitespace-nowrap">
                            {isEditing ? (
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  disabled={submitting}
                                  onClick={() =>
                                    void runAction(
                                      () =>
                                        housing.updateBedDetails(
                                          bed.id,
                                          editingBed.label,
                                          Number(editingBed.ratePkr) || 0,
                                        ),
                                      () => setEditingBed(null),
                                    )
                                  }
                                  className="rounded bg-emerald-700 px-2 py-1 text-[11px] font-semibold text-white hover:bg-emerald-800"
                                >
                                  Save
                                </button>
                                <button
                                  onClick={() => setEditingBed(null)}
                                  className="rounded border border-slate-300 px-2 py-1 text-[11px] text-slate-600"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <div className="inline-flex items-center gap-1.5">
                                {bed.status === 'occupied' && bed.occupantUid ? (
                                  <>
                                    <button
                                      disabled={submitting || availableBeds.length === 0}
                                      onClick={() => {
                                        setTransferTargetStudentUid(bed.occupantUid!);
                                        setTransferTargetBedId('');
                                      }}
                                      className="inline-flex items-center gap-1 rounded border border-indigo-200 bg-indigo-50 px-2 py-1 text-[11px] font-semibold text-indigo-800 hover:bg-indigo-100 disabled:opacity-40"
                                    >
                                      <ArrowRightLeft className="h-3 w-3" /> Transfer
                                    </button>
                                    <button
                                      disabled={submitting}
                                      onClick={() => void runAction(() => housing.checkoutStudent(bed.occupantUid!))}
                                      className="inline-flex items-center gap-1 rounded border border-rose-200 bg-rose-50 px-2 py-1 text-[11px] font-semibold text-rose-800 hover:bg-rose-100 disabled:opacity-40"
                                    >
                                      <LogOut className="h-3 w-3" /> Check Out
                                    </button>
                                  </>
                                ) : (
                                  <>
                                    <button
                                      disabled={submitting}
                                      onClick={() =>
                                        void runAction(() =>
                                          housing.toggleBedMaintenance(
                                            bed.id,
                                            bed.status === 'available' ? 'unavailable' : 'available',
                                          ),
                                        )
                                      }
                                      className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                                    >
                                      <Wrench className="h-3 w-3" />
                                      {bed.status === 'available' ? 'Maintenance' : 'Mark Available'}
                                    </button>
                                    <button
                                      onClick={() =>
                                        setEditingBed({
                                          id: bed.id,
                                          label: bed.label,
                                          ratePkr: String(Math.round(bed.rateMinor / 100)),
                                        })
                                      }
                                      className="rounded border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-50"
                                    >
                                      Edit
                                    </button>
                                  </>
                                )}
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Arrivals, Transfers & Departures Log */}
          <section className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-bold text-slate-900">Arrivals, Transfers &amp; Departures</h2>
              <span className="font-mono text-xs text-slate-500 tabular-nums">
                {housing.assignments.length} record(s)
              </span>
            </div>
            {housing.assignments.length === 0 ? (
              <div className="py-4 text-xs text-slate-500">
                No bed assignments recorded yet. Assign a verified student to an available bed to populate move-in and
                departure logs.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="py-2 pr-3">Resident</th>
                      <th className="py-2 pr-3">Room / Bed</th>
                      <th className="py-2 pr-3">State</th>
                      <th className="py-2 pr-3">Start</th>
                      <th className="py-2 pr-3">End</th>
                      <th className="py-2 text-right">Rate Snapshot</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {housing.assignments.slice(0, 20).map((asg) => (
                      <tr key={asg.id} className="h-9">
                        <td className="pr-3 font-medium text-slate-900">{asg.studentDisplayName}</td>
                        <td className="pr-3 font-mono text-slate-700 tabular-nums">
                          Rm {asg.roomNumber} &middot; {asg.bedLabel}
                        </td>
                        <td className="pr-3">
                          <span
                            className={`inline-flex rounded px-1.5 py-0.5 text-[11px] font-semibold ${
                              asg.status === 'active'
                                ? 'bg-emerald-50 text-emerald-700'
                                : asg.status === 'transferred'
                                  ? 'bg-indigo-50 text-indigo-700'
                                  : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {asg.status}
                          </span>
                        </td>
                        <td className="pr-3 text-slate-500 tabular-nums">{formatKarachiTimestamp(asg.startAt)}</td>
                        <td className="pr-3 text-slate-500 tabular-nums">
                          {asg.endAt ? formatKarachiTimestamp(asg.endAt) : '—'}
                        </td>
                        <td className="text-right font-mono text-slate-900 tabular-nums">
                          {formatPkrFromMinor(asg.rateSnapshotMinor)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
};
