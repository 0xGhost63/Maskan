import React, { useEffect, useMemo, useState } from 'react';
import {
  BedDouble,
  Bell,
  Bike,
  CheckCircle2,
  ClipboardList,
  CreditCard,
  FileText,
  Home,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserPlus,
  Utensils,
} from 'lucide-react';
import { MaskanState } from '../data/seedData';
import { CommandResult } from '../hooks/useMaskanStore';
import { Hostel, MealOrder, Payment, RequestType } from '../types/maskan';
import { formatPkrFromMinor } from '../utils/format';
import { SafepayGatewayTarget } from '../utils/safepayClient';
import { LiquidButton } from '@/components/ui/liquid-glass-button';

export type StudentTab = 'home' | 'onboarding' | 'payments' | 'mess' | 'requests';

interface StudentConsoleProps {
  hostel: Hostel;
  state: MaskanState;
  onNotify: (res: CommandResult) => void;
  activeTab?: StudentTab;
  onTabChange?: (tab: StudentTab) => void;
  hideInternalTabs?: boolean;
  showResidentSwitcher?: boolean;
  lockedStudentUid?: string | null;
  onStudentRegistered?: (studentUid: string) => void;
  onOpenSafepay?: (target: SafepayGatewayTarget) => void;
  actions: {
    registerStudent: (payload: {
      hostelId: string;
      displayName: string;
      email?: string;
      phone: string;
      cnic: string;
      institute?: string;
      rollNumber?: string;
      guardianName: string;
      guardianRelation?: string;
      guardianPhone: string;
      guardianOccupation: string;
      address: string;
      bloodGroup?: string;
      preferredRoomType?: 'single' | 'double' | 'shared';
      moveInDate?: string;
      accessibilityNote?: string;
      directoryOptIn?: boolean;
    }) => CommandResult & { studentUid?: string };
    submitPaymentProof: (payload: {
      hostelId: string;
      invoiceId: string;
      studentUid: string;
      amountMinor: number;
      method: Payment['method'];
      referenceKey: string;
      proofNote: string;
    }) => CommandResult;
    orderMeal: (
      hostelId: string,
      studentUid: string,
      slot: MealOrder['slot'],
      paidOverride?: { amountMinor: number; paymentReference: string },
    ) => CommandResult;
    deleteMealOrder: (hostelId: string, orderId: string) => CommandResult;
    createRequest: (payload: {
      hostelId: string;
      studentUid: string;
      roomId?: string;
      type: RequestType;
      title: string;
      details: string;
    }) => CommandResult;
    acknowledgeRule: (versionId: string, studentUid: string) => CommandResult;
    submitVehicle: (
      hostelId: string,
      studentUid: string,
      rawPlate: string,
      type: 'motorcycle' | 'car',
    ) => CommandResult;
    updateSafetyCheckIn: (
      hostelId: string,
      studentUid: string,
      status: 'confirmed' | 'unknown',
      optedIn: boolean,
    ) => CommandResult;
  };
}

export const StudentConsole: React.FC<StudentConsoleProps> = ({
  hostel,
  state,
  onNotify,
  activeTab,
  onTabChange,
  hideInternalTabs = false,
  showResidentSwitcher = true,
  lockedStudentUid,
  onStudentRegistered,
  onOpenSafepay,
  actions,
}) => {
  const hostelStudents = useMemo(
    () => state.students.filter((s) => s.hostelId === hostel.id),
    [state.students, hostel.id],
  );
  const [internalTab, setInternalTab] = useState<StudentTab>('home');
  const tab = activeTab ?? internalTab;
  const setTab = (next: StudentTab) => {
    setInternalTab(next);
    onTabChange?.(next);
  };

  const lockedToAccount = lockedStudentUid !== undefined;
  const [activeUid, setActiveUid] = useState<string>(lockedStudentUid ?? hostelStudents[0]?.uid ?? '');
  useEffect(() => {
    if (lockedToAccount) setActiveUid(lockedStudentUid ?? '');
  }, [lockedToAccount, lockedStudentUid]);
  const activeStudent = lockedToAccount
    ? hostelStudents.find((s) => s.uid === activeUid)
    : hostelStudents.find((s) => s.uid === activeUid) ?? hostelStudents[0];

  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPhone, setRegPhone] = useState('+923');
  const [regCnic, setRegCnic] = useState('');
  const [regBloodGroup, setRegBloodGroup] = useState('O+');
  const [regInstitute, setRegInstitute] = useState('');
  const [regRollNumber, setRegRollNumber] = useState('');
  const [regGuardian, setRegGuardian] = useState('');
  const [regGuardianRelation, setRegGuardianRelation] = useState('Father');
  const [regGuardianPhone, setRegGuardianPhone] = useState('+923');
  const [regGuardianOcc, setRegGuardianOcc] = useState('');
  const [regAddress, setRegAddress] = useState('');
  const [regRoomType, setRegRoomType] = useState<'single' | 'double' | 'shared'>('double');
  const [regMoveInDate, setRegMoveInDate] = useState('');
  const [regAccessibility, setRegAccessibility] = useState('');
  const [regDirectoryOptIn, setRegDirectoryOptIn] = useState(true);
  const [regConsentAccepted, setRegConsentAccepted] = useState(true);

  const [payRef, setPayRef] = useState('');
  const [payAmountPkr, setPayAmountPkr] = useState('');
  const [reqType, setReqType] = useState<RequestType>('complaint');
  const [reqTitle, setReqTitle] = useState('');
  const [reqDetails, setReqDetails] = useState('');
  const [plateInput, setPlateInput] = useState('');

  const submitStudentRegistration = () => {
    if (!regConsentAccepted) {
      onNotify({ ok: false, message: 'Please accept Consent v1.2 and hostel rules before submitting.' });
      return;
    }
    const res = actions.registerStudent({
      hostelId: hostel.id,
      displayName: regName,
      email: regEmail,
      phone: regPhone,
      cnic: regCnic,
      institute: regInstitute,
      rollNumber: regRollNumber,
      guardianName: regGuardian,
      guardianRelation: regGuardianRelation,
      guardianPhone: regGuardianPhone,
      guardianOccupation: regGuardianOcc,
      address: regAddress,
      bloodGroup: regBloodGroup,
      preferredRoomType: regRoomType,
      moveInDate: regMoveInDate,
      accessibilityNote: regAccessibility,
      directoryOptIn: regDirectoryOptIn,
    });
    onNotify(res);
    if (res.ok) {
      if (res.studentUid) {
        setActiveUid(res.studentUid);
        onStudentRegistered?.(res.studentUid);
      }
      setRegName('');
      setRegEmail('');
      setRegCnic('');
      setRegInstitute('');
      setRegRollNumber('');
      setRegAddress('');
      setRegAccessibility('');
    }
  };

  if (!activeStudent) {
    return (
      <div className="space-y-6">
        <div className="rounded-2xl border border-border bg-card/85 p-5 backdrop-blur-md">
          <h3 className="text-base font-bold tracking-tight text-foreground">
            Student Registration · {hostel.name} ({hostel.city})
          </h3>
          <p className="mt-1 text-xs text-muted-foreground">
            {lockedToAccount
              ? 'Welcome to Maskan. Complete your hostel application below to set up your resident profile.'
              : 'No students are enrolled in this hostel yet. Complete the application below to register as the first resident.'}
          </p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <input
              value={regName}
              onChange={(e) => setRegName(e.target.value)}
              placeholder="Full Name *"
              className="rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground"
            />
            <input
              value={regEmail}
              onChange={(e) => setRegEmail(e.target.value)}
              type="email"
              placeholder="Email Address"
              className="rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground"
            />
            <input
              value={regPhone}
              onChange={(e) => setRegPhone(e.target.value)}
              placeholder="Mobile Phone (+923001234567) *"
              className="rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground"
            />
            <input
              value={regCnic}
              onChange={(e) => setRegCnic(e.target.value)}
              placeholder="13-Digit CNIC (e.g. 3520212345671) *"
              className="rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground"
            />
            <input
              value={regInstitute}
              onChange={(e) => setRegInstitute(e.target.value)}
              placeholder="University / Institute"
              className="rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground"
            />
            <input
              value={regRollNumber}
              onChange={(e) => setRegRollNumber(e.target.value)}
              placeholder="Student Roll No / ID"
              className="rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground"
            />
            <input
              value={regGuardian}
              onChange={(e) => setRegGuardian(e.target.value)}
              placeholder="Guardian Full Name *"
              className="rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground"
            />
            <input
              value={regGuardianPhone}
              onChange={(e) => setRegGuardianPhone(e.target.value)}
              placeholder="Guardian Phone *"
              className="rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground"
            />
            <input
              value={regGuardianOcc}
              onChange={(e) => setRegGuardianOcc(e.target.value)}
              placeholder="Guardian Occupation"
              className="rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground"
            />
            <input
              value={regAddress}
              onChange={(e) => setRegAddress(e.target.value)}
              placeholder="Permanent Residential Address *"
              className="rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground sm:col-span-2 lg:col-span-3"
            />
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <label className="flex items-center gap-2 text-xs text-muted-foreground">
              <input
                type="checkbox"
                checked={regConsentAccepted}
                onChange={(e) => setRegConsentAccepted(e.target.checked)}
                className="rounded border-border"
              />
              Accept Maskan Consent v1.2 &amp; Hostel Verification Terms
            </label>
            <LiquidButton size="sm" onClick={submitStudentRegistration} className="text-foreground">
              Submit Student Application
            </LiquidButton>
          </div>
        </div>
      </div>
    );
  }

  const myBed = state.beds.find((b) => b.hostelId === hostel.id && b.studentUid === activeStudent.uid);
  const myRoom = myBed ? state.rooms.find((r) => r.id === myBed.roomId) : undefined;
  const roommates = myRoom
    ? state.beds
        .filter((b) => b.roomId === myRoom.id && b.studentUid && b.studentUid !== activeStudent.uid)
        .map((b) => state.students.find((s) => s.uid === b.studentUid))
        .filter((s) => s && s.directoryOptIn)
    : [];

  const myInvoices = state.invoices.filter(
    (i) => i.hostelId === hostel.id && i.studentUid === activeStudent.uid,
  );
  const myPayments = state.payments.filter(
    (p) => p.hostelId === hostel.id && p.studentUid === activeStudent.uid,
  );
  const myMealOrders = state.mealOrders.filter(
    (m) => m.hostelId === hostel.id && m.studentUid === activeStudent.uid,
  );
  const myMessSub = state.messSubscriptions.find(
    (m) => m.hostelId === hostel.id && m.studentUid === activeStudent.uid && m.state === 'active',
  );
  const myRequests = state.requests.filter(
    (r) => r.hostelId === hostel.id && r.studentUid === activeStudent.uid,
  );
  const myVehicles = state.vehicles.filter(
    (v) => v.hostelId === hostel.id && v.studentUid === activeStudent.uid,
  );
  const myCheckIn = state.checkIns.find(
    (c) => c.hostelId === hostel.id && c.studentUid === activeStudent.uid,
  );
  const rules = state.rules.filter((r) => r.hostelId === hostel.id);
  const announcements = state.announcements.filter((a) => a.hostelId === hostel.id);

  const isPending = activeStudent.registrationState !== 'verified';
  const totalRemainingMinor = myInvoices.reduce(
    (acc, inv) => acc + Math.max(0, inv.totalMinor - inv.paidMinor),
    0,
  );

  const tabs: { id: StudentTab; label: string; icon: React.ReactNode }[] = [
    { id: 'home', label: 'My Home', icon: <Home className="size-4" /> },
    { id: 'onboarding', label: 'Onboarding', icon: <UserCheck className="size-4" /> },
    { id: 'payments', label: 'Payments', icon: <CreditCard className="size-4" /> },
    { id: 'mess', label: 'Mess & Dining', icon: <Utensils className="size-4" /> },
    { id: 'requests', label: 'Requests', icon: <ClipboardList className="size-4" /> },
  ];

  return (
    <div className="space-y-6">
      {/* Top Student Profile Banner */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-card/85 p-5 backdrop-blur-md">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-bold tracking-tight text-foreground">{activeStudent.displayName}</h2>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold uppercase ${
                activeStudent.registrationState === 'verified'
                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                  : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
              }`}
            >
              {activeStudent.registrationState}
            </span>
          </div>
          <p className="text-xs text-muted-foreground">
            {hostel.name} ({hostel.city}) · {myRoom && myBed ? `Room ${myRoom.number} / Bed ${myBed.label}` : 'Awaiting bed assignment'}
          </p>
        </div>

        {showResidentSwitcher && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
              Preview Resident
            </span>
            <select
              value={activeStudent.uid}
              onChange={(e) => setActiveUid(e.target.value)}
              className="rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-medium text-foreground"
            >
              {hostelStudents.map((s) => (
                <option key={s.uid} value={s.uid}>
                  {s.displayName} ({s.registrationState})
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <button
          type="button"
          onClick={() => setTab('home')}
          className="rounded-xl border border-border bg-card/85 p-4 text-left backdrop-blur-md transition hover:border-foreground/30"
        >
          <div className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Assigned Bed</div>
          <div className="mt-1 text-lg font-bold text-foreground">
            {myRoom && myBed ? `${myRoom.number} · ${myBed.label}` : 'Unassigned'}
          </div>
          <div className="mt-1 text-xs text-muted-foreground">
            {myRoom ? `Floor ${myRoom.floor}` : 'Pending owner allocation'}
          </div>
        </button>

        <button
          type="button"
          onClick={() => setTab('payments')}
          className="rounded-xl border border-border bg-card/85 p-4 text-left backdrop-blur-md transition hover:border-foreground/30"
        >
          <div className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Balance Due</div>
          <div className="mt-1 font-mono text-lg font-bold text-foreground">
            {formatPkrFromMinor(totalRemainingMinor)}
          </div>
          <div className="mt-1 text-xs text-muted-foreground">
            {myInvoices.filter((i) => i.state !== 'paid').length} open invoice(s)
          </div>
        </button>

        <button
          type="button"
          onClick={() => setTab('mess')}
          className="rounded-xl border border-border bg-card/85 p-4 text-left backdrop-blur-md transition hover:border-foreground/30"
        >
          <div className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Mess Plan</div>
          <div className="mt-1 text-lg font-bold text-emerald-700 dark:text-emerald-400">
            {myMessSub ? 'Active' : 'Pay-per-meal'}
          </div>
          <div className="mt-1 text-xs text-muted-foreground">{myMealOrders.length} QR pass(es)</div>
        </button>

        <button
          type="button"
          onClick={() => setTab('requests')}
          className="rounded-xl border border-border bg-card/85 p-4 text-left backdrop-blur-md transition hover:border-foreground/30"
        >
          <div className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Open Requests</div>
          <div className="mt-1 text-lg font-bold text-foreground">
            {myRequests.filter((r) => r.status !== 'resolved' && r.status !== 'closed').length}
          </div>
          <div className="mt-1 text-xs text-muted-foreground">{myVehicles.length} vehicle(s)</div>
        </button>
      </div>

      {!hideInternalTabs && (
        <div className="flex flex-wrap gap-2 border-b border-border pb-3">
          {tabs.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-medium transition ${
                tab === t.id
                  ? 'bg-primary text-primary-foreground shadow-xs'
                  : 'border border-border bg-card/85 text-muted-foreground hover:bg-accent hover:text-foreground'
              }`}
            >
              {t.icon}
              {t.label}
            </button>
          ))}
        </div>
      )}

      {/* Gate notice when pending verification */}
      {isPending && tab !== 'onboarding' && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-5 text-xs backdrop-blur-md">
          <div className="space-y-1">
            <div className="text-sm font-bold text-amber-800 dark:text-amber-300">
              Onboarding Status: {activeStudent.registrationState.toUpperCase()}
            </div>
            <p className="text-foreground/85">
              Room access, invoices, and meal booking unlock once the hostel owner verifies your profile.
            </p>
          </div>
          <LiquidButton size="sm" onClick={() => setTab('onboarding')} className="text-foreground">
            View Onboarding
          </LiquidButton>
        </div>
      )}

      {/* TAB 1: MY HOME */}
      {tab === 'home' && !isPending && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="space-y-4 rounded-2xl border border-border bg-card/85 p-5 backdrop-blur-md">
            <div className="flex items-center gap-2">
              <BedDouble className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
              <h3 className="text-base font-bold tracking-tight text-foreground">My Room &amp; Opt-In Roommates</h3>
            </div>
            {myRoom && myBed ? (
              <div className="rounded-xl border border-border bg-muted/45 p-4 text-sm space-y-2">
                <div className="font-semibold text-foreground">
                  Room {myRoom.number} (Floor {myRoom.floor}) · Bed {myBed.label}
                </div>
                <div className="text-xs text-muted-foreground">
                  Monthly Rate: {formatPkrFromMinor(myRoom.baseRateMinor)}
                </div>
                <div className="border-t border-border pt-2 text-xs text-muted-foreground">
                  Opt-in roommates (names only, CNIC/phone isolated):{' '}
                  <strong className="text-foreground">
                    {roommates.length > 0 ? roommates.map((r) => r?.displayName).join(', ') : 'None opted in'}
                  </strong>
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-border bg-muted/45 p-4 text-xs text-muted-foreground">
                Verified resident, awaiting bed assignment from hostel admin.
              </div>
            )}

            <div className="space-y-3 border-t border-border pt-4">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                <h4 className="text-sm font-bold tracking-tight text-foreground">Voluntary Safety Check-In</h4>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-muted/45 p-3 text-xs">
                <span className="text-foreground">
                  Status: <strong className="uppercase">{myCheckIn?.status ?? 'not opted in'}</strong>
                </span>
                <div className="flex gap-2">
                  <LiquidButton
                    size="sm"
                    onClick={() => onNotify(actions.updateSafetyCheckIn(hostel.id, activeStudent.uid, 'confirmed', true))}
                    className="text-foreground"
                  >
                    Confirm Safe Return
                  </LiquidButton>
                  <LiquidButton
                    variant="outline"
                    size="sm"
                    onClick={() => onNotify(actions.updateSafetyCheckIn(hostel.id, activeStudent.uid, 'unknown', false))}
                    className="text-foreground"
                  >
                    Revoke
                  </LiquidButton>
                </div>
              </div>
            </div>
          </div>

          <div className="space-y-4 rounded-2xl border border-border bg-card/85 p-5 backdrop-blur-md">
            <div className="flex items-center gap-2">
              <Bell className="h-4 w-4 text-muted-foreground" />
              <h3 className="text-base font-bold tracking-tight text-foreground">Hostel Rules &amp; Notices</h3>
            </div>
            {rules.map((rule) => {
              const acked = rule.acknowledgedByUids.includes(activeStudent.uid);
              return (
                <div key={rule.versionId} className="space-y-2 rounded-xl border border-border bg-muted/35 p-3.5 text-xs">
                  <div className="font-semibold text-foreground">{rule.title}</div>
                  <p className="text-muted-foreground">{rule.summary}</p>
                  {acked ? (
                    <div className="inline-flex items-center gap-1 font-medium text-emerald-700 dark:text-emerald-400">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Acknowledged ({rule.versionId})
                    </div>
                  ) : (
                    <LiquidButton
                      size="sm"
                      onClick={() => onNotify(actions.acknowledgeRule(rule.versionId, activeStudent.uid))}
                      className="text-foreground"
                    >
                      Acknowledge Rules
                    </LiquidButton>
                  )}
                </div>
              );
            })}

            {announcements.map((a) => (
              <div key={a.id} className="rounded-xl border border-indigo-500/30 bg-indigo-500/10 p-3.5 text-xs">
                <div className="font-semibold text-foreground">{a.title}</div>
                <p className="mt-1 text-muted-foreground">{a.body}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 2: ONBOARDING */}
      {tab === 'onboarding' && (
        <div className="grid gap-6 lg:grid-cols-[340px_1fr]">
          <div className="space-y-3 rounded-2xl border border-border bg-card/85 p-5 backdrop-blur-md">
            <h3 className="text-base font-bold tracking-tight text-foreground">My Registration Profile</h3>
            <div className="space-y-2 rounded-xl border border-border bg-muted/40 p-4 text-xs">
              <div className="flex justify-between gap-2">
                <span className="text-muted-foreground">Full Name</span>
                <strong className="text-right text-foreground">{activeStudent.displayName}</strong>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-muted-foreground">Status</span>
                <strong className="uppercase text-foreground">{activeStudent.registrationState}</strong>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-muted-foreground">Phone</span>
                <span className="font-mono text-foreground">{activeStudent.phone}</span>
              </div>
              {activeStudent.email && (
                <div className="flex justify-between gap-2">
                  <span className="text-muted-foreground">Email</span>
                  <span className="text-right text-foreground">{activeStudent.email}</span>
                </div>
              )}
              {(activeStudent.institute || activeStudent.rollNumber) && (
                <div className="flex justify-between gap-2">
                  <span className="text-muted-foreground">Institute / ID</span>
                  <span className="text-right text-foreground">
                    {[activeStudent.institute, activeStudent.rollNumber].filter(Boolean).join(' · ')}
                  </span>
                </div>
              )}
              <div className="flex justify-between gap-2">
                <span className="text-muted-foreground">Guardian</span>
                <span className="text-right text-foreground">
                  {activeStudent.guardianName}
                  {activeStudent.guardianRelation ? ` (${activeStudent.guardianRelation})` : ''}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-muted-foreground">Guardian Phone</span>
                <span className="font-mono text-foreground">{activeStudent.guardianPhone}</span>
              </div>
              {activeStudent.preferredRoomType && (
                <div className="flex justify-between gap-2">
                  <span className="text-muted-foreground">Preferred Room</span>
                  <span className="capitalize text-foreground">{activeStudent.preferredRoomType}</span>
                </div>
              )}
              {activeStudent.bloodGroup && (
                <div className="flex justify-between gap-2">
                  <span className="text-muted-foreground">Blood Group</span>
                  <span className="font-mono text-foreground">{activeStudent.bloodGroup}</span>
                </div>
              )}
              <div className="flex justify-between gap-2">
                <span className="text-muted-foreground">Consent Version</span>
                <span className="font-mono text-foreground">{activeStudent.consentVersion}</span>
              </div>
              <div className="border-t border-border pt-2 text-[11px] text-muted-foreground">
                Address: {activeStudent.address}
              </div>
            </div>
          </div>

          <div className="space-y-4 rounded-2xl border border-border bg-card/85 p-5 backdrop-blur-md">
            <div className="flex items-center gap-2">
              <UserPlus className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
              <h3 className="text-base font-bold tracking-tight text-foreground">
                Student Registration Form (Consent v1.2, 13-Digit CNIC)
              </h3>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <label className="space-y-1 text-xs">
                <span className="font-medium text-muted-foreground">Full Name *</span>
                <input
                  value={regName}
                  onChange={(e) => setRegName(e.target.value)}
                  placeholder="Ayesha / Hamza Khan"
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground"
                />
              </label>
              <label className="space-y-1 text-xs">
                <span className="font-medium text-muted-foreground">Email Address</span>
                <input
                  value={regEmail}
                  onChange={(e) => setRegEmail(e.target.value)}
                  type="email"
                  placeholder="student@university.edu.pk"
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground"
                />
              </label>
              <label className="space-y-1 text-xs">
                <span className="font-medium text-muted-foreground">Mobile Phone *</span>
                <input
                  value={regPhone}
                  onChange={(e) => setRegPhone(e.target.value)}
                  placeholder="+923001234567"
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground"
                />
              </label>
              <label className="space-y-1 text-xs">
                <span className="font-medium text-muted-foreground">13-Digit CNIC *</span>
                <input
                  value={regCnic}
                  onChange={(e) => setRegCnic(e.target.value)}
                  placeholder="3520212345671"
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 font-mono text-xs text-foreground"
                />
              </label>
              <label className="space-y-1 text-xs">
                <span className="font-medium text-muted-foreground">University / Institute</span>
                <input
                  value={regInstitute}
                  onChange={(e) => setRegInstitute(e.target.value)}
                  placeholder="NUST / FAST / UET / LUMS"
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground"
                />
              </label>
              <label className="space-y-1 text-xs">
                <span className="font-medium text-muted-foreground">Roll No / Student ID</span>
                <input
                  value={regRollNumber}
                  onChange={(e) => setRegRollNumber(e.target.value)}
                  placeholder="BSCS-2026-041"
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 font-mono text-xs text-foreground"
                />
              </label>
              <label className="space-y-1 text-xs">
                <span className="font-medium text-muted-foreground">Guardian Full Name *</span>
                <input
                  value={regGuardian}
                  onChange={(e) => setRegGuardian(e.target.value)}
                  placeholder="Tariq Mahmood"
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground"
                />
              </label>
              <label className="space-y-1 text-xs">
                <span className="font-medium text-muted-foreground">Relationship</span>
                <select
                  value={regGuardianRelation}
                  onChange={(e) => setRegGuardianRelation(e.target.value)}
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground"
                >
                  <option value="Father">Father</option>
                  <option value="Mother">Mother</option>
                  <option value="Brother">Brother</option>
                  <option value="Legal Guardian">Legal Guardian</option>
                </select>
              </label>
              <label className="space-y-1 text-xs">
                <span className="font-medium text-muted-foreground">Guardian Phone *</span>
                <input
                  value={regGuardianPhone}
                  onChange={(e) => setRegGuardianPhone(e.target.value)}
                  placeholder="+923007654321"
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground"
                />
              </label>
              <label className="space-y-1 text-xs">
                <span className="font-medium text-muted-foreground">Guardian Occupation</span>
                <input
                  value={regGuardianOcc}
                  onChange={(e) => setRegGuardianOcc(e.target.value)}
                  placeholder="Engineer / Business / Civil Service"
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground"
                />
              </label>
              <label className="space-y-1 text-xs">
                <span className="font-medium text-muted-foreground">Preferred Room Type</span>
                <select
                  value={regRoomType}
                  onChange={(e) => setRegRoomType(e.target.value as 'single' | 'double' | 'shared')}
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground"
                >
                  <option value="single">Single Private</option>
                  <option value="double">2-Bed Shared</option>
                  <option value="shared">3+ Bed Shared</option>
                </select>
              </label>
              <label className="space-y-1 text-xs">
                <span className="font-medium text-muted-foreground">Blood Group</span>
                <select
                  value={regBloodGroup}
                  onChange={(e) => setRegBloodGroup(e.target.value)}
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground"
                >
                  {['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'].map((bg) => (
                    <option key={bg} value={bg}>
                      {bg}
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-1 text-xs">
                <span className="font-medium text-muted-foreground">Expected Move-In Date</span>
                <input
                  type="date"
                  value={regMoveInDate}
                  onChange={(e) => setRegMoveInDate(e.target.value)}
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground"
                />
              </label>
              <label className="space-y-1 text-xs sm:col-span-2">
                <span className="font-medium text-muted-foreground">Permanent Residential Address *</span>
                <input
                  value={regAddress}
                  onChange={(e) => setRegAddress(e.target.value)}
                  placeholder="House, Street, Sector/Town, City"
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground"
                />
              </label>
              <label className="space-y-1 text-xs sm:col-span-2 lg:col-span-3">
                <span className="font-medium text-muted-foreground">Accessibility / Dietary / Medical Note (Optional)</span>
                <input
                  value={regAccessibility}
                  onChange={(e) => setRegAccessibility(e.target.value)}
                  placeholder="Ground floor request, allergies, emergency instructions"
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground"
                />
              </label>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
              <div className="flex flex-col gap-1.5 text-xs text-muted-foreground">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={regDirectoryOptIn}
                    onChange={(e) => setRegDirectoryOptIn(e.target.checked)}
                    className="rounded border-border"
                  />
                  Show my name in roommate opt-in directory (CNIC &amp; phone remain private)
                </label>
                <label className="flex items-center gap-2 font-medium text-foreground">
                  <input
                    type="checkbox"
                    checked={regConsentAccepted}
                    onChange={(e) => setRegConsentAccepted(e.target.checked)}
                    className="rounded border-border"
                  />
                  I accept Maskan Privacy Notice &amp; Hostel Onboarding Terms (Consent v1.2)
                </label>
              </div>
              <LiquidButton size="default" onClick={submitStudentRegistration} className="text-foreground">
                Submit Student Application
              </LiquidButton>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: PAYMENTS */}
      {tab === 'payments' && !isPending && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="space-y-4 rounded-2xl border border-border bg-card/85 p-5 backdrop-blur-md">
            <div className="flex items-center gap-2">
              <FileText className="h-4 w-4 text-muted-foreground" />
              <h3 className="text-base font-bold tracking-tight text-foreground">My Rent &amp; Mess Invoices</h3>
            </div>
            {myInvoices.length === 0 ? (
              <p className="text-xs text-muted-foreground">No invoices generated yet.</p>
            ) : (
              myInvoices.map((inv) => {
                const remaining = Math.max(0, inv.totalMinor - inv.paidMinor);
                return (
                  <div key={inv.id} className="space-y-3 rounded-xl border border-border bg-muted/35 p-4 text-xs">
                    <div className="flex justify-between font-semibold text-foreground">
                      <span>Period {inv.period}</span>
                      <span className="uppercase text-emerald-700 dark:text-emerald-400">{inv.state}</span>
                    </div>
                    <div className="text-muted-foreground">
                      Total {formatPkrFromMinor(inv.totalMinor)} · Paid {formatPkrFromMinor(inv.paidMinor)} · Remaining{' '}
                      <strong className="text-foreground">{formatPkrFromMinor(remaining)}</strong>
                    </div>
                    {inv.state !== 'paid' && (
                      <div className="space-y-2 border-t border-border pt-3">
                        <div className="flex flex-wrap gap-2">
                          <LiquidButton
                            size="sm"
                            onClick={() =>
                              onOpenSafepay?.({
                                mode: 'demo',
                                kind: 'invoice',
                                hostelId: hostel.id,
                                hostelName: hostel.name,
                                invoiceId: inv.id,
                                period: inv.period,
                                studentUid: activeStudent.uid,
                                studentName: activeStudent.displayName,
                                remainingMinor: remaining,
                              })
                            }
                            className="text-foreground"
                          >
                            <CreditCard className="h-3.5 w-3.5" />
                            Pay with Safepay
                          </LiquidButton>
                        </div>
                        <div className="flex flex-wrap gap-2 pt-1">
                          <input
                            value={payAmountPkr}
                            onChange={(e) => setPayAmountPkr(e.target.value)}
                            type="number"
                            placeholder="PKR amount"
                            className="w-28 rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs text-foreground"
                          />
                          <input
                            value={payRef}
                            onChange={(e) => setPayRef(e.target.value)}
                            placeholder="Manual Bank / EasyPaisa Ref"
                            className="flex-1 rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs text-foreground"
                          />
                          <LiquidButton
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              const pkr = Number(payAmountPkr);
                              if (!pkr || !payRef.trim()) return;
                              onNotify(
                                actions.submitPaymentProof({
                                  hostelId: hostel.id,
                                  invoiceId: inv.id,
                                  studentUid: activeStudent.uid,
                                  amountMinor: Math.round(pkr * 100),
                                  method: 'bank_transfer',
                                  referenceKey: payRef,
                                  proofNote: 'Submitted from Student Portal',
                                }),
                              );
                              setPayAmountPkr('');
                              setPayRef('');
                            }}
                            className="text-foreground"
                          >
                            Submit Proof
                          </LiquidButton>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>

          <div className="space-y-4 rounded-2xl border border-border bg-card/85 p-5 backdrop-blur-md">
            <h3 className="text-base font-bold tracking-tight text-foreground">Payment History &amp; Receipts</h3>
            {myPayments.length === 0 ? (
              <p className="text-xs text-muted-foreground">No payments submitted yet.</p>
            ) : (
              <div className="space-y-2.5">
                {myPayments.map((p) => (
                  <div key={p.id} className="rounded-xl border border-border bg-muted/35 p-3.5 text-xs space-y-1">
                    <div className="flex items-center justify-between font-semibold text-foreground">
                      <span>{formatPkrFromMinor(p.amountMinor)}</span>
                      <span className="uppercase text-indigo-600 dark:text-indigo-400">{p.state}</span>
                    </div>
                    <div className="font-mono text-[11px] text-muted-foreground">
                      {p.method} · Ref {p.referenceKey}
                    </div>
                    {p.receiptSerial && (
                      <div className="font-mono text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                        Receipt #{p.receiptSerial}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: MESS & DINING PAYMENTS */}
      {tab === 'mess' && !isPending && (
        <div className="space-y-6">
          <div className="space-y-4 rounded-2xl border border-border bg-card/85 p-5 backdrop-blur-md">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Utensils className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
                <h3 className="text-base font-bold tracking-tight text-foreground">
                  Mess &amp; Meal Checkout (Safepay Gateway)
                </h3>
              </div>
              {myMessSub ? (
                <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-medium text-emerald-800 dark:text-emerald-300">
                  Monthly Plan Active ({formatPkrFromMinor(hostel.monthlyMessRateMinor)}/mo)
                </span>
              ) : (
                <LiquidButton
                  size="sm"
                  onClick={() =>
                    onOpenSafepay?.({
                      mode: 'demo',
                      kind: 'mess_plan',
                      hostelId: hostel.id,
                      hostelName: hostel.name,
                      invoiceId: `mess_plan_${activeStudent.uid}`,
                      period: 'Monthly Mess Subscription',
                      studentUid: activeStudent.uid,
                      studentName: activeStudent.displayName,
                      remainingMinor: hostel.monthlyMessRateMinor,
                    })
                  }
                  className="text-foreground"
                >
                  <CreditCard className="h-3.5 w-3.5" />
                  Pay Monthly Plan ({formatPkrFromMinor(hostel.monthlyMessRateMinor)})
                </LiquidButton>
              )}
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              {(['breakfast', 'lunch', 'dinner'] as const).map((slot) => (
                <div
                  key={slot}
                  className="flex items-center justify-between rounded-xl border border-border bg-muted/35 p-4 text-xs"
                >
                  <div>
                    <div className="font-semibold capitalize text-foreground">{slot}</div>
                    <div className="text-muted-foreground">
                      {formatPkrFromMinor(hostel.dailyMessRateMinor)} per meal
                    </div>
                  </div>
                  <LiquidButton
                    size="sm"
                    onClick={() =>
                      onOpenSafepay?.({
                        mode: 'demo',
                        kind: 'mess_order',
                        messSlot: slot,
                        hostelId: hostel.id,
                        hostelName: hostel.name,
                        invoiceId: `mess_${slot}_${activeStudent.uid}_${new Date().toISOString().slice(0, 10)}`,
                        period: `Daily Mess · ${slot.charAt(0).toUpperCase() + slot.slice(1)}`,
                        studentUid: activeStudent.uid,
                        studentName: activeStudent.displayName,
                        remainingMinor: hostel.dailyMessRateMinor,
                      })
                    }
                    className="text-foreground"
                  >
                    <CreditCard className="h-3.5 w-3.5" /> Pay
                  </LiquidButton>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-4 rounded-2xl border border-border bg-card/85 p-5 backdrop-blur-md">
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-sm font-bold tracking-tight text-foreground">Generated Mess Payments</h4>
              <span className="text-xs text-muted-foreground">{myMealOrders.length} record(s)</span>
            </div>
            {myMealOrders.length === 0 ? (
              <p className="text-xs text-muted-foreground">No mess payments generated yet. Click Pay on any meal slot above.</p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {myMealOrders.map((m) => (
                  <div
                    key={m.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-border bg-muted/35 p-3.5 text-xs"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="font-semibold capitalize text-foreground">
                        {m.slot} · {m.localDate}
                      </div>
                      <div className="truncate font-mono text-[11px] text-muted-foreground">
                        Ref: {m.paymentReference || m.tokenCode}
                      </div>
                      <div className="text-muted-foreground">
                        {m.entitlementSource === 'subscription'
                          ? 'Covered by plan'
                          : formatPkrFromMinor(m.amountMinor)}{' '}
                        · <span className="font-medium uppercase text-emerald-700 dark:text-emerald-400">{m.state}</span>
                      </div>
                    </div>
                    <LiquidButton
                      variant="destructive"
                      size="sm"
                      onClick={() => onNotify(actions.deleteMealOrder(hostel.id, m.id))}
                      className="shrink-0"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Delete
                    </LiquidButton>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 5: REQUESTS & VEHICLES */}
      {tab === 'requests' && !isPending && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="space-y-3 rounded-2xl border border-border bg-card/85 p-5 backdrop-blur-md">
            <h3 className="text-base font-bold tracking-tight text-foreground">
              Submit Request / Complaint / Suggestion
            </h3>
            <div className="grid gap-2 sm:grid-cols-3">
              <select
                value={reqType}
                onChange={(e) => setReqType(e.target.value as RequestType)}
                className="rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground"
              >
                <option value="complaint">Room Complaint</option>
                <option value="suggestion">Suggestion</option>
                <option value="cleaning">Cleaning Request</option>
                <option value="leave">Leave Request</option>
                <option value="guest">Overnight Guest</option>
                <option value="staff_complaint">Confidential Staff Complaint</option>
              </select>
              <input
                value={reqTitle}
                onChange={(e) => setReqTitle(e.target.value)}
                placeholder="Short title"
                className="rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground sm:col-span-2"
              />
            </div>
            <textarea
              value={reqDetails}
              onChange={(e) => setReqDetails(e.target.value)}
              rows={3}
              placeholder="Details..."
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground"
            />
            <LiquidButton
              size="sm"
              onClick={() => {
                if (!reqTitle.trim()) return;
                onNotify(
                  actions.createRequest({
                    hostelId: hostel.id,
                    studentUid: activeStudent.uid,
                    roomId: myRoom?.id,
                    type: reqType,
                    title: reqTitle,
                    details: reqDetails,
                  }),
                );
                setReqTitle('');
                setReqDetails('');
              }}
              className="text-foreground"
            >
              Submit Request
            </LiquidButton>

            <div className="space-y-2 border-t border-border pt-3">
              {myRequests.map((r) => (
                <div key={r.id} className="rounded-xl border border-border bg-muted/45 p-3 text-xs">
                  <div className="flex justify-between font-semibold text-foreground">
                    <span>{r.title}</span>
                    <span className="uppercase text-emerald-700 dark:text-emerald-400">{r.status}</span>
                  </div>
                  {r.decisionReason && (
                    <div className="mt-1 text-muted-foreground">Owner Note: {r.decisionReason}</div>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-4 rounded-2xl border border-border bg-card/85 p-5 backdrop-blur-md">
            <div className="flex items-center gap-2">
              <Bike className="h-4 w-4 text-muted-foreground" />
              <h3 className="text-base font-bold tracking-tight text-foreground">My Registered Vehicles</h3>
            </div>
            <div className="flex gap-2">
              <input
                value={plateInput}
                onChange={(e) => setPlateInput(e.target.value)}
                placeholder="Plate (e.g. LHR-9901)"
                className="flex-1 rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground"
              />
              <LiquidButton
                size="sm"
                onClick={() => {
                  onNotify(actions.submitVehicle(hostel.id, activeStudent.uid, plateInput, 'motorcycle'));
                  setPlateInput('');
                }}
                className="text-foreground"
              >
                Register Plate
              </LiquidButton>
            </div>
            <div className="space-y-2">
              {myVehicles.length === 0 ? (
                <p className="text-xs text-muted-foreground">No vehicles registered yet.</p>
              ) : (
                myVehicles.map((v) => (
                  <div
                    key={v.id}
                    className="flex items-center justify-between rounded-xl border border-border bg-muted/35 px-3 py-2.5 text-xs"
                  >
                    <span className="font-mono font-medium text-foreground">
                      {v.normalizedPlate} ({v.type})
                    </span>
                    <strong className="uppercase text-emerald-700 dark:text-emerald-400">{v.status}</strong>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
