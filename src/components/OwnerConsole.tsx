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

type OwnerTab = 'overview' | 'onboarding' | 'housing' | 'billing' | 'mess' | 'requests' | 'finance';

interface OwnerConsoleProps {
  hostel: Hostel;
  state: MaskanState;
  onNotify: (res: CommandResult) => void;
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

export const OwnerConsole: React.FC<OwnerConsoleProps> = ({ hostel, state, onNotify, actions }) => {
  const [tab, setTab] = useState<OwnerTab>('overview');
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
    { id: 'onboarding', label: 'Onboarding (F02)', icon: <UserCheck className="h-4 w-4" /> },
    { id: 'housing', label: 'Beds & Vehicles', icon: <BedDouble className="h-4 w-4" /> },
    { id: 'billing', label: 'Rent & Deposits', icon: <Receipt className="h-4 w-4" /> },
    { id: 'mess', label: 'Mess & QR', icon: <QrCode className="h-4 w-4" /> },
    { id: 'requests', label: 'Requests & Rules', icon: <MessageSquareWarning className="h-4 w-4" /> },
    { id: 'finance', label: 'Staff & Ledger', icon: <Wallet className="h-4 w-4" /> },
  ];

  const isSuspended = hostel.status === 'suspended';

  return (
    <div className="space-y-5">
      {isSuspended && (
        <div className="flex items-center gap-3 rounded-lg border border-rose-300 bg-rose-50 px-4 py-3 text-sm text-rose-900">
          <ShieldAlert className="h-5 w-5 shrink-0 text-rose-600" />
          <div>
            <strong>Tenant Suspended by Platform Operations:</strong> Write operations (bed allocations, billing) are
            blocked until platform admin resumes this hostel.
          </div>
        </div>
      )}

      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {tabs.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition ${
              tab === t.id
                ? 'bg-emerald-700 text-white shadow-sm'
                : 'bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-100'
            }`}
          >
            {t.icon}
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-xs font-medium uppercase tracking-wide text-slate-500">Physical Beds</div>
              <div className="mt-1 text-2xl font-bold text-slate-900">{bedStats.total}</div>
              <div className="mt-1 text-xs text-slate-600">
                {bedStats.occupied} occupied · {bedStats.available} free · {bedStats.reserved} reserved
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-xs font-medium uppercase tracking-wide text-slate-500">Pending Applicants</div>
              <div className="mt-1 text-2xl font-bold text-amber-600">
                {students.filter((s) => s.registrationState === 'pending').length}
              </div>
              <div className="mt-1 text-xs text-slate-600">Requires human ID review</div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-xs font-medium uppercase tracking-wide text-slate-500">Receivables</div>
              <div className="mt-1 text-2xl font-bold text-slate-900">
                {formatPkrFromMinor(financeSummary.receivableMinor)}
              </div>
              <div className="mt-1 text-xs text-slate-600">
                {payments.filter((p) => p.state === 'submitted').length} proof(s) awaiting verification
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-xs font-medium uppercase tracking-wide text-slate-500">Deposit Liability</div>
              <div className="mt-1 text-2xl font-bold text-indigo-700">
                {formatPkrFromMinor(financeSummary.depositLiabilityMinor)}
              </div>
              <div className="mt-1 text-xs text-slate-600">Held separately from rent revenue</div>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-2">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h3 className="text-base font-semibold text-slate-900">
                    Hostel Blueprint & Room Alert Indicators (F12 / Phase 9 Preview)
                  </h3>
                  <p className="text-xs text-slate-500">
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
                          ? 'border-emerald-600 bg-emerald-50/50 ring-2 ring-emerald-600/20'
                          : 'border-slate-200 bg-slate-50/60 hover:border-slate-300 hover:bg-white'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div>
                          <span className="text-sm font-semibold text-slate-900">Room {room.number}</span>
                          <span className="ml-2 text-xs text-slate-500">Floor {room.floor}</span>
                        </div>
                        {roomAlerts.length > 0 && (
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-semibold text-rose-700">
                            <span className="h-2 w-2 animate-ping rounded-full bg-rose-600" />
                            {roomAlerts.length} active
                          </span>
                        )}
                      </div>
                      <div className="mt-2 text-xs text-slate-600">
                        Base Rate: {formatPkrFromMinor(room.baseRateMinor)}/mo
                      </div>
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {roomBeds.map((b) => (
                          <span
                            key={b.id}
                            className={`rounded px-2 py-0.5 text-xs font-medium ${
                              b.status === 'occupied'
                                ? 'bg-emerald-100 text-emerald-800'
                                : b.status === 'available'
                                  ? 'bg-sky-100 text-sky-800'
                                  : b.status === 'reserved'
                                    ? 'bg-amber-100 text-amber-800'
                                    : 'bg-slate-200 text-slate-600'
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

            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <h3 className="text-base font-semibold text-slate-900">Room Inspector</h3>
              {selectedRoomId ? (
                <div className="mt-3 space-y-3">
                  <div className="text-sm font-medium text-slate-700">
                    Room {rooms.find((r) => r.id === selectedRoomId)?.number} — Active Requests & Complaints
                  </div>
                  {(openRequestsByRoom.get(selectedRoomId) ?? []).length === 0 ? (
                    <p className="rounded-lg bg-slate-50 p-3 text-xs text-slate-500">
                      No open complaints, suggestions, or requests for this room.
                    </p>
                  ) : (
                    (openRequestsByRoom.get(selectedRoomId) ?? []).map((req) => (
                      <div key={req.id} className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
                        <div className="flex items-center justify-between font-semibold text-slate-900">
                          <span className="uppercase text-rose-700">{req.type.replace('_', ' ')}</span>
                          <span className="rounded bg-white px-1.5 py-0.5 text-[11px] text-slate-600 ring-1 ring-slate-200">
                            {req.status}
                          </span>
                        </div>
                        <div className="mt-1 font-medium text-slate-800">{req.title}</div>
                        <div className="mt-1 text-slate-600">{req.details}</div>
                        {req.confidential && (
                          <div className="mt-1.5 font-medium text-amber-700">
                            Confidential scope: Owner / Independent Manager only
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>
              ) : (
                <p className="mt-3 text-xs text-slate-500">
                  Select any room card on the blueprint to inspect beds, occupants, and active room-linked requests.
                </p>
              )}

              <div className="mt-6 border-t border-slate-200 pt-4">
                <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Voluntary Safety Check-In Status (F13)
                </h4>
                <div className="mt-2 space-y-2">
                  {checkIns.map((c) => (
                    <div key={c.id} className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-xs">
                      <span className="font-medium text-slate-800">{studentName(c.studentUid)}</span>
                      <span
                        className={`rounded px-2 py-0.5 font-medium ${
                          c.status === 'confirmed'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-slate-200 text-slate-700'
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
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="mb-4">
            <h3 className="text-base font-semibold text-slate-900">Student Registrations & Human ID Review (F02)</h3>
            <p className="text-xs text-slate-500">
              CNIC format (13 digits) is validated, not NADRA-verified. Sensitive guardian/CNIC fields stay in private
              review scope.
            </p>
          </div>
          <div className="space-y-3">
            {students.map((s) => (
              <div
                key={s.uid}
                className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 p-4 md:flex-row md:items-center"
              >
                <div className="space-y-1 text-sm">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-slate-900">{s.displayName}</span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                        s.registrationState === 'verified'
                          ? 'bg-emerald-100 text-emerald-800'
                          : s.registrationState === 'pending'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-rose-100 text-rose-800'
                      }`}
                    >
                      {s.registrationState}
                    </span>
                  </div>
                  <div className="text-xs text-slate-600">
                    Phone: {s.phone} · CNIC (Masked): {s.cnicMasked} · Consent: {s.consentVersion}
                  </div>
                  <div className="text-xs text-slate-600">
                    Guardian: {s.guardianName} ({s.guardianOccupation}) · {s.guardianPhone} · Address: {s.address}
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => onNotify(actions.reviewRegistration(s.uid, 'verified', 'Documents visually verified'))}
                    className="rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-800"
                  >
                    Approve
                  </button>
                  <button
                    onClick={() =>
                      onNotify(actions.reviewRegistration(s.uid, 'needs_correction', 'Please re-upload clearer CNIC'))
                    }
                    className="rounded-lg bg-amber-100 px-3 py-1.5 text-xs font-medium text-amber-900 hover:bg-amber-200"
                  >
                    Request Correction
                  </button>
                  <button
                    onClick={() => onNotify(actions.reviewRegistration(s.uid, 'rejected', 'Policy mismatch'))}
                    className="rounded-lg bg-rose-100 px-3 py-1.5 text-xs font-medium text-rose-900 hover:bg-rose-200"
                  >
                    Reject
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'housing' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
            <h3 className="text-base font-semibold text-slate-900">Atomic Bed Allocation & Checkout (F03)</h3>
            <div className="grid gap-3 sm:grid-cols-3">
              <select
                value={assignStudentUid}
                onChange={(e) => setAssignStudentUid(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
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
                className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
              >
                <option value="">Select Bed</option>
                {beds.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.label} ({b.status})
                  </option>
                ))}
              </select>
              <button
                onClick={() => {
                  if (!assignStudentUid || !assignBedId) return;
                  onNotify(actions.assignBed(hostel.id, assignStudentUid, assignBedId));
                }}
                className="rounded-lg bg-emerald-700 px-3 py-2 text-xs font-medium text-white hover:bg-emerald-800"
              >
                Assign Bed
              </button>
            </div>
            <div className="divide-y divide-slate-100">
              {beds.map((b) => (
                <div key={b.id} className="flex items-center justify-between py-2.5 text-sm">
                  <div>
                    <span className="font-medium text-slate-900">Bed {b.label}</span>
                    <span className="ml-2 text-xs text-slate-500">
                      {b.status === 'occupied' ? `Occupied by ${studentName(b.studentUid)}` : b.status}
                    </span>
                  </div>
                  {b.status === 'occupied' && (
                    <button
                      onClick={() => onNotify(actions.checkoutBed(hostel.id, b.id))}
                      className="rounded bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-200"
                    >
                      Check Out
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
            <div className="flex items-center gap-2">
              <Bike className="h-4 w-4 text-slate-600" />
              <h3 className="text-base font-semibold text-slate-900">Student Vehicles & Gate Log (F04)</h3>
            </div>
            <div className="space-y-2">
              {vehicles.map((v) => (
                <div key={v.id} className="flex items-center justify-between rounded-lg border border-slate-200 p-3 text-xs">
                  <div>
                    <span className="font-semibold text-slate-900">{v.normalizedPlate}</span> · {v.type} ·{' '}
                    {studentName(v.studentUid)}
                    <span className="ml-2 rounded bg-slate-100 px-1.5 py-0.5 font-medium">{v.status}</span>
                  </div>
                  {v.status === 'pending' && (
                    <div className="flex gap-1.5">
                      <button
                        onClick={() => onNotify(actions.reviewVehicle(v.id, 'approved'))}
                        className="rounded bg-emerald-700 px-2 py-1 text-white"
                      >
                        Approve
                      </button>
                      <button
                        onClick={() => onNotify(actions.reviewVehicle(v.id, 'rejected'))}
                        className="rounded bg-rose-100 px-2 py-1 text-rose-800"
                      >
                        Reject
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>

            <div className="border-t border-slate-200 pt-4">
              <div className="mb-2 text-xs font-semibold uppercase text-slate-500">Gate Entry / Exit Check</div>
              <div className="flex gap-2">
                <input
                  value={gatePlate}
                  onChange={(e) => setGatePlate(e.target.value)}
                  placeholder="Enter plate (e.g. LEA-22-4910)"
                  className="flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                />
                <button
                  onClick={() => onNotify(actions.recordGateEvent(hostel.id, gatePlate, 'in'))}
                  className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white"
                >
                  Log IN
                </button>
                <button
                  onClick={() => onNotify(actions.recordGateEvent(hostel.id, gatePlate, 'out'))}
                  className="rounded-lg bg-slate-200 px-3 py-1.5 text-xs font-medium text-slate-800"
                >
                  Log OUT
                </button>
              </div>
              <div className="mt-3 space-y-1.5">
                {gateEvents.slice(0, 4).map((g) => (
                  <div
                    key={g.id}
                    className={`flex items-center justify-between rounded px-2.5 py-1.5 text-xs ${
                      g.flaggedUnknown ? 'bg-rose-50 text-rose-800' : 'bg-slate-50 text-slate-700'
                    }`}
                  >
                    <span>
                      <strong>{g.plate}</strong> ({g.direction.toUpperCase()}) {g.flaggedUnknown && '— FLAGGED UNKNOWN'}
                    </span>
                    <span>{g.observedAt}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === 'billing' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Monthly Invoice Batch (Idempotent Key)</h3>
              <p className="text-xs text-slate-500">
                Uses deterministic <code>rent_uid_period</code> key so re-running never double-bills.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={billingPeriod}
                onChange={(e) => setBillingPeriod(e.target.value)}
                className="w-28 rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
              />
              <button
                onClick={() => onNotify(actions.generateMonthlyInvoices(hostel.id, billingPeriod))}
                className="rounded-lg bg-emerald-700 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-emerald-800"
              >
                Generate Invoices
              </button>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
              <h3 className="text-base font-semibold text-slate-900">Payment Verification Queue (F05)</h3>
              <p className="text-xs text-slate-500">
                Student proof upload is evidence only; verifying posts balanced ledger entries and generates a serial
                receipt.
              </p>
              {payments.map((p) => (
                <div key={p.id} className="rounded-lg border border-slate-200 p-3 text-xs space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-900">
                      {studentName(p.studentUid)} · {formatPkrFromMinor(p.amountMinor)}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 font-medium ${
                        p.state === 'verified'
                          ? 'bg-emerald-100 text-emerald-800'
                          : p.state === 'submitted'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-slate-200 text-slate-700'
                      }`}
                    >
                      {p.state}
                    </span>
                  </div>
                  <div className="text-slate-600">
                    Ref: <code>{p.referenceKey}</code> · {p.method} · {p.proofNote}
                  </div>
                  {p.receiptSerial && <div className="font-medium text-emerald-700">Receipt: {p.receiptSerial}</div>}
                  <div className="pt-1 flex gap-2">
                    {p.state === 'submitted' && (
                      <button
                        onClick={() => onNotify(actions.verifyPayment(p.id))}
                        className="rounded bg-emerald-700 px-2.5 py-1 font-medium text-white hover:bg-emerald-800"
                      >
                        Verify & Issue Receipt
                      </button>
                    )}
                    {p.state === 'verified' && (
                      <button
                        onClick={() => onNotify(actions.reversePayment(p.id))}
                        className="rounded bg-rose-100 px-2.5 py-1 font-medium text-rose-800 hover:bg-rose-200"
                      >
                        Reverse Entry
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <div className="space-y-6">
              <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
                <h3 className="text-base font-semibold text-slate-900">Invoices</h3>
                {invoices.map((inv) => (
                  <div key={inv.id} className="flex items-center justify-between rounded-lg bg-slate-50 p-3 text-xs">
                    <div>
                      <div className="font-semibold text-slate-900">
                        {studentName(inv.studentUid)} — {inv.period}
                      </div>
                      <div className="text-slate-600">
                        Total: {formatPkrFromMinor(inv.totalMinor)} · Paid: {formatPkrFromMinor(inv.paidMinor)} ·
                        Balance: {formatPkrFromMinor(inv.totalMinor - inv.paidMinor)}
                      </div>
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-0.5 font-medium ${
                        inv.state === 'paid'
                          ? 'bg-emerald-100 text-emerald-800'
                          : inv.state === 'partial'
                            ? 'bg-sky-100 text-sky-800'
                            : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {inv.state}
                    </span>
                  </div>
                ))}
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
                <h3 className="text-base font-semibold text-slate-900">Security Deposits (Separate Liability)</h3>
                {deposits.map((d) => (
                  <div key={d.studentUid} className="flex items-center justify-between rounded-lg bg-slate-50 p-3 text-xs">
                    <div>
                      <div className="font-semibold text-slate-900">{studentName(d.studentUid)}</div>
                      <div className="text-slate-600">
                        Held: {formatPkrFromMinor(d.heldMinor)} · Refunded: {formatPkrFromMinor(d.refundedMinor)}
                      </div>
                    </div>
                    {d.heldMinor > 0 && (
                      <button
                        onClick={() => onNotify(actions.refundDeposit(hostel.id, d.studentUid, d.heldMinor))}
                        className="rounded bg-indigo-700 px-2.5 py-1 font-medium text-white hover:bg-indigo-800"
                      >
                        Refund Full Deposit
                      </button>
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
          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
            <h3 className="text-base font-semibold text-slate-900">One-Use Mess QR Redemption (F06)</h3>
            <p className="text-xs text-slate-500">
              Enter or click a token code to simulate mess staff scan. Atomic transaction ensures a token can only be
              redeemed once.
            </p>
            <div className="flex gap-2">
              <input
                value={qrInput}
                onChange={(e) => setQrInput(e.target.value)}
                placeholder="e.g. MSK-QR-8841-D"
                className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono"
              />
              <button
                onClick={() => onNotify(actions.redeemMealToken(hostel.id, qrInput))}
                className="rounded-lg bg-emerald-700 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-800"
              >
                Scan & Redeem
              </button>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
            <h3 className="text-base font-semibold text-slate-900">Issued Meal Tokens ({mealOrders.length})</h3>
            {mealOrders.map((m: MealOrder) => (
              <div key={m.id} className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 p-3">
                <div className="flex items-center gap-3">
                  <QrCodeBadge value={m.tokenCode} size={56} />
                  <div className="text-xs">
                    <div className="font-mono font-semibold text-slate-900">{m.tokenCode}</div>
                    <div className="text-slate-600">
                      {studentName(m.studentUid)} · {m.slot} ({m.entitlementSource})
                    </div>
                    <div className="text-slate-500">
                      {m.state === 'redeemed' ? `Redeemed ${m.redeemedAt}` : 'Ready for scan'}
                    </div>
                  </div>
                </div>
                <button
                  onClick={() => {
                    setQrInput(m.tokenCode);
                    onNotify(actions.redeemMealToken(hostel.id, m.tokenCode));
                  }}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium ${
                    m.state === 'redeemed'
                      ? 'bg-slate-100 text-slate-500'
                      : 'bg-emerald-700 text-white hover:bg-emerald-800'
                  }`}
                >
                  {m.state === 'redeemed' ? 'Test Replay' : 'Redeem'}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'requests' && (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3 lg:col-span-2">
            <h3 className="text-base font-semibold text-slate-900">Student Requests & Complaints Queue (F07)</h3>
            {requests.map((r) => (
              <div key={r.id} className="rounded-lg border border-slate-200 p-4 text-xs space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="rounded bg-slate-100 px-2 py-0.5 font-semibold uppercase text-slate-700">
                      {r.type.replace('_', ' ')}
                    </span>
                    <span className="font-semibold text-slate-900 text-sm">{r.title}</span>
                    {r.confidential && (
                      <span className="inline-flex items-center gap-1 rounded bg-amber-100 px-2 py-0.5 font-medium text-amber-900">
                        <AlertCircle className="h-3 w-3" /> Confidential (Owner Only)
                      </span>
                    )}
                  </div>
                  <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 font-medium text-emerald-800 ring-1 ring-emerald-200">
                    {r.status} · v{r.version}
                  </span>
                </div>
                <div className="text-slate-600">
                  From: {studentName(r.studentUid)} {r.roomId ? `· Room ${rooms.find((rm) => rm.id === r.roomId)?.number ?? ''}` : ''}
                </div>
                <p className="text-slate-700">{r.details}</p>
                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    onClick={() => onNotify(actions.transitionRequest(r.id, 'in_review', 'Reviewed by owner'))}
                    className="rounded bg-slate-100 px-2.5 py-1 font-medium text-slate-800 hover:bg-slate-200"
                  >
                    Mark In Review
                  </button>
                  <button
                    onClick={() =>
                      onNotify(actions.transitionRequest(r.id, 'resolved', 'Issue addressed and verified'))
                    }
                    className="rounded bg-emerald-700 px-2.5 py-1 font-medium text-white hover:bg-emerald-800"
                  >
                    Resolve
                  </button>
                  <button
                    onClick={() => onNotify(actions.transitionRequest(r.id, 'rejected', 'Does not meet hostel policy'))}
                    className="rounded bg-rose-100 px-2.5 py-1 font-medium text-rose-800 hover:bg-rose-200"
                  >
                    Reject
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
            <h3 className="text-base font-semibold text-slate-900">Publish Announcement (F08)</h3>
            <input
              value={announcementTitle}
              onChange={(e) => setAnnouncementTitle(e.target.value)}
              placeholder="Announcement title"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
            <textarea
              value={announcementBody}
              onChange={(e) => setAnnouncementBody(e.target.value)}
              rows={3}
              placeholder="Message for hostel residents..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
            <button
              onClick={() => {
                if (!announcementTitle.trim()) return;
                onNotify(actions.publishAnnouncement(hostel.id, announcementTitle, announcementBody));
                setAnnouncementTitle('');
                setAnnouncementBody('');
              }}
              className="w-full rounded-lg bg-emerald-700 px-3 py-2 text-xs font-medium text-white hover:bg-emerald-800"
            >
              Publish to Inbox
            </button>
          </div>
        </div>
      )}

      {tab === 'finance' && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-xs text-slate-500">Accrual Revenue</div>
              <div className="mt-1 text-lg font-bold text-slate-900">
                {formatPkrFromMinor(financeSummary.accrualRevenueMinor)}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-xs text-slate-500">Operating & Payroll Exp.</div>
              <div className="mt-1 text-lg font-bold text-rose-700">
                {formatPkrFromMinor(financeSummary.totalExpensesMinor)}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-xs text-slate-500">Accrual Operating Profit</div>
              <div className="mt-1 text-lg font-bold text-emerald-700">
                {formatPkrFromMinor(financeSummary.accrualProfitMinor)}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-xs text-slate-500">Cash Net Flow</div>
              <div className="mt-1 text-lg font-bold text-sky-700">
                {formatPkrFromMinor(financeSummary.cashNetMinor)}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-xs text-slate-500">Ledger Integrity</div>
              <div className="mt-1 flex items-center gap-1.5 text-sm font-bold text-emerald-700">
                <CheckCircle2 className="h-4 w-4" />
                {financeSummary.isBalanced ? 'Balanced (Dr = Cr)' : 'MISMATCH'}
              </div>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-slate-600" />
                <h3 className="text-base font-semibold text-slate-900">Staff & Payroll Run (F09)</h3>
              </div>
              {staff.map((st) => (
                <div key={st.id} className="flex items-center justify-between rounded-lg border border-slate-200 p-3 text-xs">
                  <div>
                    <div className="font-semibold text-slate-900">
                      {st.name} ({st.role.replace('_', ' ')})
                    </div>
                    <div className="text-slate-600">
                      Salary: {formatPkrFromMinor(st.salaryMinor)} · Last Paid: {st.lastPaidPeriod ?? 'None'}
                    </div>
                  </div>
                  <button
                    onClick={() => onNotify(actions.payStaffSalary(hostel.id, st.id, '2026-12'))}
                    className="rounded-lg bg-slate-900 px-3 py-1.5 font-medium text-white hover:bg-slate-800"
                  >
                    Pay Dec 2026
                  </button>
                </div>
              ))}

              <div className="border-t border-slate-200 pt-4 space-y-2">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase text-slate-500">
                  <CreditCard className="h-3.5 w-3.5" /> Record Hostel Expense
                </div>
                <div className="flex gap-2">
                  <input
                    value={expenseDesc}
                    onChange={(e) => setExpenseDesc(e.target.value)}
                    placeholder="Description (e.g. Water tanker)"
                    className="flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                  />
                  <input
                    value={expensePkr}
                    onChange={(e) => setExpensePkr(e.target.value)}
                    placeholder="PKR"
                    type="number"
                    className="w-24 rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                  />
                  <button
                    onClick={() => {
                      const val = Number(expensePkr);
                      if (!expenseDesc.trim() || !val) return;
                      onNotify(actions.recordExpense(hostel.id, expenseDesc, Math.round(val * 100)));
                      setExpenseDesc('');
                      setExpensePkr('');
                    }}
                    className="rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-medium text-white"
                  >
                    Post
                  </button>
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
              <div className="flex items-center gap-2">
                <FileCheck2 className="h-4 w-4 text-slate-600" />
                <h3 className="text-base font-semibold text-slate-900">Immutable Balanced Ledger (Arch §8)</h3>
              </div>
              <div className="max-h-96 space-y-2 overflow-y-auto pr-1">
                {ledger.map((entry) => (
                  <div key={entry.id} className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
                    <div className="flex items-center justify-between font-semibold text-slate-900">
                      <span>{entry.description}</span>
                      <span className="text-slate-500">{entry.effectiveAt}</span>
                    </div>
                    <div className="mt-1.5 space-y-0.5 text-slate-600">
                      {entry.postings.map((p, idx) => (
                        <div key={idx} className="flex justify-between">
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
