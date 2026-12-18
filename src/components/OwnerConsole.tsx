import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  BedDouble,
  Bike,
  Building2,
  CheckCircle2,
  CreditCard,
  FileCheck2,
  MessageSquareWarning,
  QrCode,
  Receipt,
  ShieldAlert,
  UserCheck,
  Users,
  Wallet,
} from 'lucide-react';
import { MaskanState } from '../data/seedData';
import { CommandResult, computeFinanceSummary } from '../hooks/useMaskanStore';
import {
  Hostel,
  MealOrder,
  RegistrationState,
  RequestStatus,
  VehicleStatus,
} from '../types/maskan';
import { formatPkrFromMinor } from '../utils/format';
import { QrCodeBadge } from './QrCodeBadge';
import { Button } from '@/components/ui/liquid-glass-button';

export type OwnerTab = 'overview' | 'onboarding' | 'housing' | 'billing' | 'mess' | 'requests' | 'finance';

interface OwnerConsoleProps {
  hostel: Hostel;
  state: MaskanState;
  onNotify: (res: CommandResult) => void;
  activeTab?: OwnerTab;
  onTabChange?: (tab: OwnerTab) => void;
  hideInternalTabs?: boolean;
  actions: {
    reviewRegistration: (uid: string, nextState: RegistrationState, reason?: string) => CommandResult;
    assignBed: (hostelId: string, studentUid: string, bedId: string) => CommandResult;
    checkoutBed: (hostelId: string, bedId: string) => CommandResult;
    reviewVehicle: (vehicleId: string, status: VehicleStatus) => CommandResult;
    recordGateEvent: (hostelId: string, rawPlate: string, direction: 'in' | 'out') => CommandResult;
    verifyPayment: (paymentId: string) => CommandResult;
    reversePayment: (paymentId: string) => CommandResult;
    generateMonthlyInvoices: (hostelId: string, period: string) => CommandResult;
    refundDeposit: (hostelId: string, studentUid: string, amountMinor: number) => CommandResult;
    redeemMealToken: (hostelId: string, tokenInput: string) => CommandResult;
    transitionRequest: (
      requestId: string,
      nextStatus: RequestStatus,
      reason?: string,
      assignedTo?: string,
    ) => CommandResult;
    publishAnnouncement: (hostelId: string, title: string, body: string) => CommandResult;
    payStaffSalary: (hostelId: string, staffId: string, period: string) => CommandResult;
    recordExpense: (hostelId: string, description: string, amountMinor: number) => CommandResult;
  };
}

export const OwnerConsole: React.FC<OwnerConsoleProps> = ({
  hostel,
  state,
  onNotify,
  activeTab,
  onTabChange,
  hideInternalTabs = false,
  actions,
}) => {
  const [internalTab, setInternalTab] = useState<OwnerTab>('overview');
  const tab = activeTab ?? internalTab;
  const setTab = (next: OwnerTab) => {
    setInternalTab(next);
    onTabChange?.(next);
  };
  const [selectedRoomId, setSelectedRoomId] = useState<string | null>(null);
  const [assignStudentUid, setAssignStudentUid] = useState<string>('');
  const [assignBedId, setAssignBedId] = useState<string>('');
  const [gatePlate, setGatePlate] = useState<string>('');
  const [qrInput, setQrInput] = useState<string>('');
  const [billingPeriod, setBillingPeriod] = useState<string>('2026-12');
  const [announcementTitle, setAnnouncementTitle] = useState<string>('');
  const [announcementBody, setAnnouncementBody] = useState<string>('');
  const [expenseDesc, setExpenseDesc] = useState<string>('');
  const [expensePkr, setExpensePkr] = useState<string>('');

  const students = useMemo(
    () => state.students.filter((s) => s.hostelId === hostel.id),
    [state.students, hostel.id],
  );
  const rooms = useMemo(
    () => state.rooms.filter((r) => r.hostelId === hostel.id),
    [state.rooms, hostel.id],
  );
  const beds = useMemo(
    () => state.beds.filter((b) => b.hostelId === hostel.id),
    [state.beds, hostel.id],
  );
  const vehicles = useMemo(
    () => state.vehicles.filter((v) => v.hostelId === hostel.id),
    [state.vehicles, hostel.id],
  );
  const gateEvents = useMemo(
    () => state.gateEvents.filter((g) => g.hostelId === hostel.id),
    [state.gateEvents, hostel.id],
  );
  const invoices = useMemo(
    () => state.invoices.filter((i) => i.hostelId === hostel.id),
    [state.invoices, hostel.id],
  );
  const payments = useMemo(
    () => state.payments.filter((p) => p.hostelId === hostel.id),
    [state.payments, hostel.id],
  );
  const deposits = useMemo(
    () => state.deposits.filter((d) => d.hostelId === hostel.id),
    [state.deposits, hostel.id],
  );
  const ledger = useMemo(
    () => state.ledger.filter((l) => l.hostelId === hostel.id),
    [state.ledger, hostel.id],
  );
  const mealOrders = useMemo(
    () => state.mealOrders.filter((m) => m.hostelId === hostel.id),
    [state.mealOrders, hostel.id],
  );
  const requests = useMemo(
    () => state.requests.filter((r) => r.hostelId === hostel.id),
    [state.requests, hostel.id],
  );
  const staff = useMemo(
    () => state.staff.filter((s) => s.hostelId === hostel.id),
    [state.staff, hostel.id],
  );
  const checkIns = useMemo(
    () => state.checkIns.filter((c) => c.hostelId === hostel.id),
    [state.checkIns, hostel.id],
  );

  const financeSummary = useMemo(() => computeFinanceSummary(ledger), [ledger]);

  const bedStats = useMemo(() => {
    const occupied = beds.filter((b) => b.status === 'occupied').length;
    const available = beds.filter((b) => b.status === 'available').length;
    const reserved = beds.filter((b) => b.status === 'reserved').length;
    const unavailable = beds.filter((b) => b.status === 'unavailable').length;
    return { total: beds.length, occupied, available, reserved, unavailable };
  }, [beds]);

  const openRequestsByRoom = useMemo(() => {
    const map = new Map<string, typeof requests>();
    for (const req of requests) {
      if (!req.roomId) continue;
      if (req.status === 'submitted' || req.status === 'in_review' || req.status === 'assigned') {
        const list = map.get(req.roomId) ?? [];
        list.push(req);
        map.set(req.roomId, list);
      }
    }
    return map;
  }, [requests]);

  const studentName = (uid?: string) => students.find((s) => s.uid === uid)?.displayName ?? 'Unassigned';

  const tabs: { id: OwnerTab; label: string; icon: React.ReactNode }[] = [
    { id: 'overview', label: 'Overview & Room Map', icon: <Building2 className="h-4 w-4" /> },
    { id: 'onboarding', label: 'Residents & ID Review', icon: <UserCheck className="h-4 w-4" /> },
    { id: 'housing', label: 'Beds & Vehicles', icon: <BedDouble className="h-4 w-4" /> },
    { id: 'billing', label: 'Rent & Deposits', icon: <Receipt className="h-4 w-4" /> },
    { id: 'mess', label: 'Mess & QR', icon: <QrCode className="h-4 w-4" /> },
    { id: 'requests', label: 'Requests & Rules', icon: <MessageSquareWarning className="h-4 w-4" /> },
    { id: 'finance', label: 'Staff & Ledger', icon: <Wallet className="h-4 w-4" /> },
  ];

  const isSuspended = hostel.status === 'suspended';

  return (
    <div className="space-y-6">
      {isSuspended && (
        <div className="flex items-center gap-3 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-foreground">
          <ShieldAlert className="h-5 w-5 shrink-0 text-rose-500" />
          <div>
            <strong>Tenant Suspended by Platform Operations:</strong> Write operations (bed allocations, billing) are
            blocked until platform admin resumes this hostel.
          </div>
        </div>
      )}

      {!hideInternalTabs && (
        <div className="flex flex-wrap gap-2 border-b border-border pb-3">
          {tabs.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-medium transition ${
                tab === t.id
                  ? 'bg-primary text-primary-foreground shadow-sm'
                  : 'border border-border bg-card/85 text-muted-foreground hover:bg-accent hover:text-foreground'
              }`}
            >
              {t.icon}
              {t.label}
            </button>
          ))}
        </div>
      )}

      {tab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            <div className="rounded-xl border border-border bg-card/85 p-4 backdrop-blur-sm">
              <div className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Physical Beds</div>
              <div className="mt-1 text-2xl font-bold text-foreground">{bedStats.total}</div>
              <div className="mt-1 text-xs text-muted-foreground">
                {bedStats.occupied} occupied · {bedStats.available} free · {bedStats.reserved} reserved
              </div>
            </div>
            <div className="rounded-xl border border-border bg-card/85 p-4 backdrop-blur-sm">
              <div className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Pending Applicants</div>
              <div className="mt-1 text-2xl font-bold text-amber-600 dark:text-amber-400">
                {students.filter((s) => s.registrationState === 'pending').length}
              </div>
              <div className="mt-1 text-xs text-muted-foreground">Requires human ID review</div>
            </div>
            <div className="rounded-xl border border-border bg-card/85 p-4 backdrop-blur-sm">
              <div className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Receivables</div>
              <div className="mt-1 text-2xl font-bold text-foreground">
                {formatPkrFromMinor(financeSummary.receivableMinor)}
              </div>
              <div className="mt-1 text-xs text-muted-foreground">
                {payments.filter((p) => p.state === 'submitted').length} proof(s) awaiting verification
              </div>
            </div>
            <div className="rounded-xl border border-border bg-card/85 p-4 backdrop-blur-sm">
              <div className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Deposit Liability</div>
              <div className="mt-1 text-2xl font-bold text-indigo-600 dark:text-indigo-400">
                {formatPkrFromMinor(financeSummary.depositLiabilityMinor)}
              </div>
              <div className="mt-1 text-xs text-muted-foreground">Held separately from rent revenue</div>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            <div className="rounded-xl border border-border bg-card/85 p-5 backdrop-blur-sm lg:col-span-2">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h3 className="text-base font-bold tracking-tight text-foreground">
                    Hostel Blueprint &amp; Room Alert Indicators
                  </h3>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Rooms with active student complaints, suggestions, or requests show a pulsing alert badge. Click a
                    room to inspect details.
                  </p>
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {rooms.map((room) => {
                  const roomBeds = beds.filter((b) => b.roomId === room.id);
                  const roomAlerts = openRequestsByRoom.get(room.id) ?? [];
                  const isSelected = selectedRoomId === room.id;
                  return (
                    <button
                      key={room.id}
                      onClick={() => setSelectedRoomId(room.id)}
                      className={`relative rounded-xl border p-4 text-left transition ${
                        isSelected
                          ? 'border-primary bg-accent/60 ring-1 ring-primary/30'
                          : 'border-border bg-muted/45 hover:border-foreground/30 hover:bg-muted/75'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div>
                          <span className="text-sm font-bold text-foreground">Room {room.number}</span>
                          <span className="ml-2 text-xs text-muted-foreground">Floor {room.floor}</span>
                        </div>
                        {roomAlerts.length > 0 && (
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/30 bg-rose-500/15 px-2.5 py-0.5 text-xs font-semibold text-rose-700 dark:text-rose-300">
                            <span className="h-2 w-2 animate-ping rounded-full bg-rose-500" />
                            {roomAlerts.length} active
                          </span>
                        )}
                      </div>
                      <div className="mt-2 font-mono text-xs text-muted-foreground">
                        Base Rate: {formatPkrFromMinor(room.baseRateMinor)}/mo
                      </div>
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {roomBeds.map((b) => (
                          <span
                            key={b.id}
                            className={`rounded-md border px-2 py-0.5 text-xs font-medium ${
                              b.status === 'occupied'
                                ? 'border-emerald-500/30 bg-emerald-500/15 text-emerald-800 dark:text-emerald-300'
                                : b.status === 'available'
                                  ? 'border-sky-500/30 bg-sky-500/15 text-sky-800 dark:text-sky-300'
                                  : b.status === 'reserved'
                                    ? 'border-amber-500/30 bg-amber-500/15 text-amber-800 dark:text-amber-300'
                                    : 'border-border bg-secondary text-secondary-foreground'
                            }`}
                          >
                            {b.label}: {b.status === 'occupied' ? studentName(b.studentUid) : b.status}
                          </span>
                        ))}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="rounded-xl border border-border bg-card/85 p-5 backdrop-blur-sm">
              <h3 className="text-base font-bold tracking-tight text-foreground">Room Inspector</h3>
              {selectedRoomId ? (
                <div className="mt-3 space-y-3">
                  <div className="text-sm font-medium text-foreground">
                    Room {rooms.find((r) => r.id === selectedRoomId)?.number} — Active Requests &amp; Complaints
                  </div>
                  {(openRequestsByRoom.get(selectedRoomId) ?? []).length === 0 ? (
                    <p className="rounded-lg border border-border bg-muted/50 p-3 text-xs text-muted-foreground">
                      No open complaints, suggestions, or requests for this room.
                    </p>
                  ) : (
                    (openRequestsByRoom.get(selectedRoomId) ?? []).map((req) => (
                      <div key={req.id} className="rounded-lg border border-border bg-muted/50 p-3 text-xs">
                        <div className="flex items-center justify-between font-semibold text-foreground">
                          <span className="uppercase text-rose-600 dark:text-rose-400">
                            {req.type.replace('_', ' ')}
                          </span>
                          <span className="rounded border border-border bg-background px-1.5 py-0.5 text-[11px] text-muted-foreground">
                            {req.status}
                          </span>
                        </div>
                        <div className="mt-1 font-medium text-foreground">{req.title}</div>
                        <div className="mt-1 text-muted-foreground">{req.details}</div>
                        {req.confidential && (
                          <div className="mt-1.5 font-medium text-amber-600 dark:text-amber-400">
                            Confidential scope: Owner / Independent Manager only
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>
              ) : (
                <p className="mt-3 text-xs text-muted-foreground">
                  Select any room card on the blueprint to inspect beds, occupants, and active room-linked requests.
                </p>
              )}

              <div className="mt-6 border-t border-border pt-4">
                <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Voluntary Safety Check-In Status
                </h4>
                <div className="mt-2 space-y-2">
                  {checkIns.map((c) => (
                    <div
                      key={c.id}
                      className="flex items-center justify-between rounded-lg border border-border bg-muted/50 px-3 py-2 text-xs"
                    >
                      <span className="font-medium text-foreground">{studentName(c.studentUid)}</span>
                      <span
                        className={`rounded-md px-2 py-0.5 font-medium ${
                          c.status === 'confirmed'
                            ? 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-300'
                            : 'bg-secondary text-secondary-foreground'
                        }`}
                      >
                        {c.status}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === 'onboarding' && (
        <div className="rounded-xl border border-border bg-card/85 p-5 backdrop-blur-sm">
          <div className="mb-4">
            <h3 className="text-base font-bold tracking-tight text-foreground">
              Student Registrations &amp; Human ID Review
            </h3>
            <p className="mt-0.5 text-xs text-muted-foreground">
              CNIC format (13 digits) is validated before submission. Sensitive guardian/CNIC fields stay isolated in
              private review scope.
            </p>
          </div>
          <div className="space-y-3">
            {students.map((s) => (
              <div
                key={s.uid}
                className="flex flex-col justify-between gap-4 rounded-xl border border-border bg-muted/35 p-4 md:flex-row md:items-center"
              >
                <div className="space-y-1 text-sm">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-foreground">{s.displayName}</span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                        s.registrationState === 'verified'
                          ? 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-300'
                          : s.registrationState === 'pending'
                            ? 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
                            : 'bg-rose-500/15 text-rose-800 dark:text-rose-300'
                      }`}
                    >
                      {s.registrationState}
                    </span>
                  </div>
                  <div className="text-xs text-muted-foreground">
                    Phone: {s.phone} · CNIC (Masked): <span className="font-mono">{s.cnicMasked}</span> · Consent:{' '}
                    {s.consentVersion}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    Guardian: {s.guardianName} ({s.guardianOccupation}) · {s.guardianPhone} · Address: {s.address}
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="cool"
                    size="sm"
                    onClick={() => onNotify(actions.reviewRegistration(s.uid, 'verified', 'Documents visually verified'))}
                  >
                    Approve
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      onNotify(actions.reviewRegistration(s.uid, 'needs_correction', 'Please re-upload clearer CNIC'))
                    }
                  >
                    Request Correction
                  </Button>
                  <Button
                    variant="destructive"
                    size="sm"
                    onClick={() => onNotify(actions.reviewRegistration(s.uid, 'rejected', 'Policy mismatch'))}
                  >
                    Reject
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'housing' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="space-y-4 rounded-xl border border-border bg-card/85 p-5 backdrop-blur-sm">
            <h3 className="text-base font-bold tracking-tight text-foreground">Atomic Bed Allocation &amp; Checkout</h3>
            <div className="grid gap-3 sm:grid-cols-3">
              <select
                value={assignStudentUid}
                onChange={(e) => setAssignStudentUid(e.target.value)}
                className="rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground"
              >
                <option value="">Select Verified Student</option>
                {students
                  .filter((s) => s.registrationState === 'verified')
                  .map((s) => (
                    <option key={s.uid} value={s.uid}>
                      {s.displayName}
                    </option>
                  ))}
              </select>
              <select
                value={assignBedId}
                onChange={(e) => setAssignBedId(e.target.value)}
                className="rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground"
              >
                <option value="">Select Bed</option>
                {beds.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.label} ({b.status})
                  </option>
                ))}
              </select>
              <Button
                variant="cool"
                size="sm"
                onClick={() => {
                  if (!assignStudentUid || !assignBedId) return;
                  onNotify(actions.assignBed(hostel.id, assignStudentUid, assignBedId));
                }}
              >
                Assign Bed
              </Button>
            </div>
            <div className="divide-y divide-border">
              {beds.map((b) => (
                <div key={b.id} className="flex items-center justify-between py-2.5 text-sm">
                  <div>
                    <span className="font-medium text-foreground">Bed {b.label}</span>
                    <span className="ml-2 text-xs text-muted-foreground">
                      {b.status === 'occupied' ? `Occupied by ${studentName(b.studentUid)}` : b.status}
                    </span>
                  </div>
                  {b.status === 'occupied' && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => onNotify(actions.checkoutBed(hostel.id, b.id))}
                    >
                      Check Out
                    </Button>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-4 rounded-xl border border-border bg-card/85 p-5 backdrop-blur-sm">
            <div className="flex items-center gap-2">
              <Bike className="h-4 w-4 text-muted-foreground" />
              <h3 className="text-base font-bold tracking-tight text-foreground">Student Vehicles &amp; Gate Log</h3>
            </div>
            <div className="space-y-2">
              {vehicles.map((v) => (
                <div
                  key={v.id}
                  className="flex items-center justify-between rounded-lg border border-border bg-muted/35 p-3 text-xs"
                >
                  <div>
                    <span className="font-semibold text-foreground">{v.normalizedPlate}</span> · {v.type} ·{' '}
                    <span className="text-muted-foreground">{studentName(v.studentUid)}</span>
                    <span className="ml-2 rounded bg-secondary px-1.5 py-0.5 font-medium text-secondary-foreground">
                      {v.status}
                    </span>
                  </div>
                  {v.status === 'pending' && (
                    <div className="flex gap-1.5">
                      <Button variant="cool" size="sm" onClick={() => onNotify(actions.reviewVehicle(v.id, 'approved'))}>
                        Approve
                      </Button>
                      <Button
                        variant="destructive"
                        size="sm"
                        onClick={() => onNotify(actions.reviewVehicle(v.id, 'rejected'))}
                      >
                        Reject
                      </Button>
                    </div>
                  )}
                </div>
              ))}
            </div>

            <div className="border-t border-border pt-4">
              <div className="mb-2 text-xs font-semibold uppercase text-muted-foreground">Gate Entry / Exit Check</div>
              <div className="flex gap-2">
                <input
                  value={gatePlate}
                  onChange={(e) => setGatePlate(e.target.value)}
                  placeholder="Enter plate (e.g. LEA-22-4910)"
                  className="flex-1 rounded-lg border border-border bg-background px-3 py-1.5 text-xs text-foreground"
                />
                <Button
                  variant="default"
                  size="sm"
                  onClick={() => onNotify(actions.recordGateEvent(hostel.id, gatePlate, 'in'))}
                >
                  Log IN
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onNotify(actions.recordGateEvent(hostel.id, gatePlate, 'out'))}
                >
                  Log OUT
                </Button>
              </div>
              <div className="mt-3 space-y-1.5">
                {gateEvents.slice(0, 4).map((g) => (
                  <div
                    key={g.id}
                    className={`flex items-center justify-between rounded-lg px-2.5 py-1.5 text-xs ${
                      g.flaggedUnknown
                        ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                        : 'bg-muted/60 text-foreground'
                    }`}
                  >
                    <span>
                      <strong>{g.plate}</strong> ({g.direction.toUpperCase()}) {g.flaggedUnknown && '— FLAGGED UNKNOWN'}
                    </span>
                    <span className="text-muted-foreground">{g.observedAt}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === 'billing' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card/85 p-4 backdrop-blur-sm">
            <div>
              <h3 className="text-sm font-bold tracking-tight text-foreground">
                Monthly Invoice Batch (Idempotent Key)
              </h3>
              <p className="text-xs text-muted-foreground">
                Uses deterministic <code>rent_uid_period</code> key so re-running never double-bills.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={billingPeriod}
                onChange={(e) => setBillingPeriod(e.target.value)}
                className="w-28 rounded-lg border border-border bg-background px-3 py-1.5 text-xs text-foreground"
              />
              <Button
                variant="cool"
                size="sm"
                onClick={() => onNotify(actions.generateMonthlyInvoices(hostel.id, billingPeriod))}
              >
                Generate Invoices
              </Button>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <div className="space-y-3 rounded-xl border border-border bg-card/85 p-5 backdrop-blur-sm">
              <h3 className="text-base font-bold tracking-tight text-foreground">Payment Verification Queue</h3>
              <p className="text-xs text-muted-foreground">
                Student proof upload is evidence only; verifying posts balanced ledger entries and generates a serial
                receipt.
              </p>
              {payments.map((p) => (
                <div key={p.id} className="space-y-1.5 rounded-lg border border-border bg-muted/35 p-3 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-foreground">
                      {studentName(p.studentUid)} · {formatPkrFromMinor(p.amountMinor)}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 font-medium ${
                        p.state === 'verified'
                          ? 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-300'
                          : p.state === 'submitted'
                            ? 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
                            : 'bg-secondary text-secondary-foreground'
                      }`}
                    >
                      {p.state}
                    </span>
                  </div>
                  <div className="text-muted-foreground">
                    Ref: <code>{p.referenceKey}</code> · {p.method} · {p.proofNote}
                  </div>
                  {p.receiptSerial && (
                    <div className="font-medium text-emerald-700 dark:text-emerald-400">
                      Receipt: {p.receiptSerial}
                    </div>
                  )}
                  <div className="flex gap-2 pt-1">
                    {p.state === 'submitted' && (
                      <Button variant="cool" size="sm" onClick={() => onNotify(actions.verifyPayment(p.id))}>
                        Verify &amp; Issue Receipt
                      </Button>
                    )}
                    {p.state === 'verified' && (
                      <Button variant="destructive" size="sm" onClick={() => onNotify(actions.reversePayment(p.id))}>
                        Reverse Entry
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <div className="space-y-6">
              <div className="space-y-3 rounded-xl border border-border bg-card/85 p-5 backdrop-blur-sm">
                <h3 className="text-base font-bold tracking-tight text-foreground">Invoices</h3>
                {invoices.map((inv) => (
                  <div
                    key={inv.id}
                    className="flex items-center justify-between rounded-lg border border-border bg-muted/45 p-3 text-xs"
                  >
                    <div>
                      <div className="font-semibold text-foreground">
                        {studentName(inv.studentUid)} — {inv.period}
                      </div>
                      <div className="text-muted-foreground">
                        Total: {formatPkrFromMinor(inv.totalMinor)} · Paid: {formatPkrFromMinor(inv.paidMinor)} ·
                        Balance: {formatPkrFromMinor(inv.totalMinor - inv.paidMinor)}
                      </div>
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-0.5 font-medium ${
                        inv.state === 'paid'
                          ? 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-300'
                          : inv.state === 'partial'
                            ? 'bg-sky-500/15 text-sky-800 dark:text-sky-300'
                            : 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
                      }`}
                    >
                      {inv.state}
                    </span>
                  </div>
                ))}
              </div>

              <div className="space-y-3 rounded-xl border border-border bg-card/85 p-5 backdrop-blur-sm">
                <h3 className="text-base font-bold tracking-tight text-foreground">
                  Security Deposits (Separate Liability)
                </h3>
                {deposits.map((d) => (
                  <div
                    key={d.studentUid}
                    className="flex items-center justify-between rounded-lg border border-border bg-muted/45 p-3 text-xs"
                  >
                    <div>
                      <div className="font-semibold text-foreground">{studentName(d.studentUid)}</div>
                      <div className="text-muted-foreground">
                        Held: {formatPkrFromMinor(d.heldMinor)} · Refunded: {formatPkrFromMinor(d.refundedMinor)}
                      </div>
                    </div>
                    {d.heldMinor > 0 && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => onNotify(actions.refundDeposit(hostel.id, d.studentUid, d.heldMinor))}
                      >
                        Refund Full Deposit
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === 'mess' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="space-y-4 rounded-xl border border-border bg-card/85 p-5 backdrop-blur-sm">
            <h3 className="text-base font-bold tracking-tight text-foreground">One-Use Mess QR Redemption</h3>
            <p className="text-xs text-muted-foreground">
              Enter or click a token code to simulate mess staff scan. Atomic transaction ensures a token can only be
              redeemed once.
            </p>
            <div className="flex gap-2">
              <input
                value={qrInput}
                onChange={(e) => setQrInput(e.target.value)}
                placeholder="e.g. MSK-QR-8841-D"
                className="flex-1 rounded-lg border border-border bg-background px-3 py-2 font-mono text-xs text-foreground"
              />
              <Button
                variant="cool"
                size="sm"
                onClick={() => onNotify(actions.redeemMealToken(hostel.id, qrInput))}
              >
                Scan &amp; Redeem
              </Button>
            </div>
          </div>

          <div className="space-y-3 rounded-xl border border-border bg-card/85 p-5 backdrop-blur-sm">
            <h3 className="text-base font-bold tracking-tight text-foreground">
              Issued Meal Tokens ({mealOrders.length})
            </h3>
            {mealOrders.map((m: MealOrder) => (
              <div
                key={m.id}
                className="flex items-center justify-between gap-3 rounded-lg border border-border bg-muted/35 p-3"
              >
                <div className="flex items-center gap-3">
                  <QrCodeBadge value={m.tokenCode} size={56} />
                  <div className="text-xs">
                    <div className="font-mono font-semibold text-foreground">{m.tokenCode}</div>
                    <div className="text-muted-foreground">
                      {studentName(m.studentUid)} · {m.slot} ({m.entitlementSource})
                    </div>
                    <div className="text-muted-foreground">
                      {m.state === 'redeemed' ? `Redeemed ${m.redeemedAt}` : 'Ready for scan'}
                    </div>
                  </div>
                </div>
                <Button
                  variant={m.state === 'redeemed' ? 'outline' : 'cool'}
                  size="sm"
                  onClick={() => {
                    setQrInput(m.tokenCode);
                    onNotify(actions.redeemMealToken(hostel.id, m.tokenCode));
                  }}
                >
                  {m.state === 'redeemed' ? 'Test Replay' : 'Redeem'}
                </Button>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'requests' && (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="space-y-3 rounded-xl border border-border bg-card/85 p-5 backdrop-blur-sm lg:col-span-2">
            <h3 className="text-base font-bold tracking-tight text-foreground">
              Student Requests &amp; Complaints Queue
            </h3>
            {requests.map((r) => (
              <div key={r.id} className="space-y-2 rounded-lg border border-border bg-muted/35 p-4 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="rounded bg-secondary px-2 py-0.5 font-semibold uppercase text-secondary-foreground">
                      {r.type.replace('_', ' ')}
                    </span>
                    <span className="text-sm font-semibold text-foreground">{r.title}</span>
                    {r.confidential && (
                      <span className="inline-flex items-center gap-1 rounded bg-amber-500/15 px-2 py-0.5 font-medium text-amber-800 dark:text-amber-300">
                        <AlertCircle className="h-3 w-3" /> Confidential (Owner Only)
                      </span>
                    )}
                  </div>
                  <span className="rounded-full border border-emerald-500/30 bg-emerald-500/15 px-2.5 py-0.5 font-medium text-emerald-800 dark:text-emerald-300">
                    {r.status} · v{r.version}
                  </span>
                </div>
                <div className="text-muted-foreground">
                  From: {studentName(r.studentUid)}{' '}
                  {r.roomId ? `· Room ${rooms.find((rm) => rm.id === r.roomId)?.number ?? ''}` : ''}
                </div>
                <p className="text-foreground/90">{r.details}</p>
                <div className="flex flex-wrap gap-2 pt-1">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => onNotify(actions.transitionRequest(r.id, 'in_review', 'Reviewed by owner'))}
                  >
                    Mark In Review
                  </Button>
                  <Button
                    variant="cool"
                    size="sm"
                    onClick={() =>
                      onNotify(actions.transitionRequest(r.id, 'resolved', 'Issue addressed and verified'))
                    }
                  >
                    Resolve
                  </Button>
                  <Button
                    variant="destructive"
                    size="sm"
                    onClick={() => onNotify(actions.transitionRequest(r.id, 'rejected', 'Does not meet hostel policy'))}
                  >
                    Reject
                  </Button>
                </div>
              </div>
            ))}
          </div>

          <div className="space-y-4 rounded-xl border border-border bg-card/85 p-5 backdrop-blur-sm">
            <h3 className="text-base font-bold tracking-tight text-foreground">Publish Announcement</h3>
            <input
              value={announcementTitle}
              onChange={(e) => setAnnouncementTitle(e.target.value)}
              placeholder="Announcement title"
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground"
            />
            <textarea
              value={announcementBody}
              onChange={(e) => setAnnouncementBody(e.target.value)}
              rows={3}
              placeholder="Message for hostel residents..."
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground"
            />
            <Button
              variant="cool"
              onClick={() => {
                if (!announcementTitle.trim()) return;
                onNotify(actions.publishAnnouncement(hostel.id, announcementTitle, announcementBody));
                setAnnouncementTitle('');
                setAnnouncementBody('');
              }}
              className="w-full"
            >
              Publish to Inbox
            </Button>
          </div>
        </div>
      )}

      {tab === 'finance' && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <div className="rounded-xl border border-border bg-card/85 p-4 backdrop-blur-sm">
              <div className="text-xs text-muted-foreground">Accrual Revenue</div>
              <div className="mt-1 text-lg font-bold text-foreground">
                {formatPkrFromMinor(financeSummary.accrualRevenueMinor)}
              </div>
            </div>
            <div className="rounded-xl border border-border bg-card/85 p-4 backdrop-blur-sm">
              <div className="text-xs text-muted-foreground">Operating &amp; Payroll Exp.</div>
              <div className="mt-1 text-lg font-bold text-rose-600 dark:text-rose-400">
                {formatPkrFromMinor(financeSummary.totalExpensesMinor)}
              </div>
            </div>
            <div className="rounded-xl border border-border bg-card/85 p-4 backdrop-blur-sm">
              <div className="text-xs text-muted-foreground">Accrual Operating Profit</div>
              <div className="mt-1 text-lg font-bold text-emerald-700 dark:text-emerald-400">
                {formatPkrFromMinor(financeSummary.accrualProfitMinor)}
              </div>
            </div>
            <div className="rounded-xl border border-border bg-card/85 p-4 backdrop-blur-sm">
              <div className="text-xs text-muted-foreground">Cash Net Flow</div>
              <div className="mt-1 text-lg font-bold text-sky-700 dark:text-sky-400">
                {formatPkrFromMinor(financeSummary.cashNetMinor)}
              </div>
            </div>
            <div className="rounded-xl border border-border bg-card/85 p-4 backdrop-blur-sm">
              <div className="text-xs text-muted-foreground">Ledger Integrity</div>
              <div className="mt-1 flex items-center gap-1.5 text-sm font-bold text-emerald-700 dark:text-emerald-400">
                <CheckCircle2 className="h-4 w-4" />
                {financeSummary.isBalanced ? 'Balanced (Dr = Cr)' : 'MISMATCH'}
              </div>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <div className="space-y-4 rounded-xl border border-border bg-card/85 p-5 backdrop-blur-sm">
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-muted-foreground" />
                <h3 className="text-base font-bold tracking-tight text-foreground">Staff &amp; Payroll Run</h3>
              </div>
              {staff.map((st) => (
                <div
                  key={st.id}
                  className="flex items-center justify-between rounded-lg border border-border bg-muted/35 p-3 text-xs"
                >
                  <div>
                    <div className="font-semibold text-foreground">
                      {st.name} ({st.role.replace('_', ' ')})
                    </div>
                    <div className="text-muted-foreground">
                      Salary: {formatPkrFromMinor(st.salaryMinor)} · Last Paid: {st.lastPaidPeriod ?? 'None'}
                    </div>
                  </div>
                  <Button
                    variant="default"
                    size="sm"
                    onClick={() => onNotify(actions.payStaffSalary(hostel.id, st.id, '2026-12'))}
                  >
                    Pay Dec 2026
                  </Button>
                </div>
              ))}

              <div className="space-y-2 border-t border-border pt-4">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase text-muted-foreground">
                  <CreditCard className="h-3.5 w-3.5" /> Record Hostel Expense
                </div>
                <div className="flex gap-2">
                  <input
                    value={expenseDesc}
                    onChange={(e) => setExpenseDesc(e.target.value)}
                    placeholder="Description (e.g. Water tanker)"
                    className="flex-1 rounded-lg border border-border bg-background px-3 py-1.5 text-xs text-foreground"
                  />
                  <input
                    value={expensePkr}
                    onChange={(e) => setExpensePkr(e.target.value)}
                    placeholder="PKR"
                    type="number"
                    className="w-24 rounded-lg border border-border bg-background px-3 py-1.5 text-xs text-foreground"
                  />
                  <Button
                    variant="cool"
                    size="sm"
                    onClick={() => {
                      const val = Number(expensePkr);
                      if (!expenseDesc.trim() || !val) return;
                      onNotify(actions.recordExpense(hostel.id, expenseDesc, Math.round(val * 100)));
                      setExpenseDesc('');
                      setExpensePkr('');
                    }}
                  >
                    Post
                  </Button>
                </div>
              </div>
            </div>

            <div className="space-y-3 rounded-xl border border-border bg-card/85 p-5 backdrop-blur-sm">
              <div className="flex items-center gap-2">
                <FileCheck2 className="h-4 w-4 text-muted-foreground" />
                <h3 className="text-base font-bold tracking-tight text-foreground">Immutable Balanced Ledger</h3>
              </div>
              <div className="max-h-96 space-y-2 overflow-y-auto pr-1">
                {ledger.map((entry) => (
                  <div key={entry.id} className="rounded-lg border border-border bg-muted/45 p-3 text-xs">
                    <div className="flex items-center justify-between font-semibold text-foreground">
                      <span>{entry.description}</span>
                      <span className="text-muted-foreground">{entry.effectiveAt}</span>
                    </div>
                    <div className="mt-1.5 space-y-0.5 text-muted-foreground">
                      {entry.postings.map((p, idx) => (
                        <div key={idx} className="flex justify-between font-mono">
                          <span>{p.account}</span>
                          <span>
                            {p.debitMinor > 0 ? `Dr ${formatPkrFromMinor(p.debitMinor)}` : ''}
                            {p.creditMinor > 0 ? `Cr ${formatPkrFromMinor(p.creditMinor)}` : ''}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
