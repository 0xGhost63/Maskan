import React, { useMemo, useState } from 'react';
import {
  BedDouble,
  Bell,
  Bike,
  CheckCircle2,
  FileText,
  QrCode,
  ShieldCheck,
  UserPlus,
  Utensils,
} from 'lucide-react';
import { MaskanState } from '../data/seedData';
import { CommandResult } from '../hooks/useMaskanStore';
import { Hostel, MealOrder, Payment, RequestType } from '../types/maskan';
import { formatPkrFromMinor } from '../utils/format';
import { QrCodeBadge } from './QrCodeBadge';
import { Button } from '@/components/ui/liquid-glass-button';

interface StudentConsoleProps {
  hostel: Hostel;
  state: MaskanState;
  onNotify: (res: CommandResult) => void;
  actions: {
    registerStudent: (payload: {
      hostelId: string;
      displayName: string;
      phone: string;
      cnic: string;
      guardianName: string;
      guardianPhone: string;
      guardianOccupation: string;
      address: string;
      bloodGroup?: string;
    }) => CommandResult;
    submitPaymentProof: (payload: {
      hostelId: string;
      invoiceId: string;
      studentUid: string;
      amountMinor: number;
      method: Payment['method'];
      referenceKey: string;
      proofNote: string;
    }) => CommandResult;
    orderMeal: (hostelId: string, studentUid: string, slot: MealOrder['slot']) => CommandResult;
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
      type: 'motorcycle' | 'car' | 'bicycle',
    ) => CommandResult;
    updateSafetyCheckIn: (
      hostelId: string,
      studentUid: string,
      status: 'confirmed' | 'unknown',
      optedIn: boolean,
    ) => CommandResult;
  };
}

export const StudentConsole: React.FC<StudentConsoleProps> = ({ hostel, state, onNotify, actions }) => {
  const hostelStudents = useMemo(
    () => state.students.filter((s) => s.hostelId === hostel.id),
    [state.students, hostel.id],
  );
  const [activeUid, setActiveUid] = useState<string>(hostelStudents[0]?.uid ?? '');
  const activeStudent = hostelStudents.find((s) => s.uid === activeUid) ?? hostelStudents[0];

  const [showRegForm, setShowRegForm] = useState(false);
  const [regName, setRegName] = useState('');
  const [regPhone, setRegPhone] = useState('+923');
  const [regCnic, setRegCnic] = useState('');
  const [regGuardian, setRegGuardian] = useState('');
  const [regGuardianPhone, setRegGuardianPhone] = useState('+923');
  const [regGuardianOcc, setRegGuardianOcc] = useState('');
  const [regAddress, setRegAddress] = useState('');

  const [payRef, setPayRef] = useState('');
  const [payAmountPkr, setPayAmountPkr] = useState('');
  const [reqType, setReqType] = useState<RequestType>('complaint');
  const [reqTitle, setReqTitle] = useState('');
  const [reqDetails, setReqDetails] = useState('');
  const [plateInput, setPlateInput] = useState('');

  if (!activeStudent) {
    return (
      <div className="rounded-xl border border-border bg-card/85 p-6 text-sm text-muted-foreground backdrop-blur-sm">
        No students in this hostel yet.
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

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border bg-card/85 p-4 backdrop-blur-sm">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Active Student</span>
          <select
            value={activeStudent.uid}
            onChange={(e) => setActiveUid(e.target.value)}
            className="rounded-lg border border-border bg-background px-3 py-1.5 text-sm font-medium text-foreground"
          >
            {hostelStudents.map((s) => (
              <option key={s.uid} value={s.uid}>
                {s.displayName} ({s.registrationState})
              </option>
            ))}
          </select>
        </div>
        <Button variant="default" size="sm" onClick={() => setShowRegForm((v) => !v)}>
          <UserPlus className="h-3.5 w-3.5" />
          {showRegForm ? 'Close Onboarding Form' : 'New Student Onboarding'}
        </Button>
      </div>

      {showRegForm && (
        <div className="space-y-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-5 backdrop-blur-sm">
          <h3 className="text-sm font-bold tracking-tight text-foreground">
            Student Join &amp; Onboarding Form (Consent v1.2, 13-Digit CNIC Format)
          </h3>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <input
              value={regName}
              onChange={(e) => setRegName(e.target.value)}
              placeholder="Full Name"
              className="rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground"
            />
            <input
              value={regPhone}
              onChange={(e) => setRegPhone(e.target.value)}
              placeholder="Phone (+923001234567)"
              className="rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground"
            />
            <input
              value={regCnic}
              onChange={(e) => setRegCnic(e.target.value)}
              placeholder="13-digit CNIC (e.g. 3520212345671)"
              className="rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground"
            />
            <input
              value={regGuardian}
              onChange={(e) => setRegGuardian(e.target.value)}
              placeholder="Guardian Name"
              className="rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground"
            />
            <input
              value={regGuardianPhone}
              onChange={(e) => setRegGuardianPhone(e.target.value)}
              placeholder="Guardian Phone"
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
              placeholder="Residential Address"
              className="rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground sm:col-span-2"
            />
            <Button
              variant="cool"
              size="sm"
              onClick={() => {
                const res = actions.registerStudent({
                  hostelId: hostel.id,
                  displayName: regName,
                  phone: regPhone,
                  cnic: regCnic,
                  guardianName: regGuardian,
                  guardianPhone: regGuardianPhone,
                  guardianOccupation: regGuardianOcc,
                  address: regAddress,
                });
                onNotify(res);
                if (res.ok) setShowRegForm(false);
              }}
            >
              Submit Application
            </Button>
          </div>
        </div>
      )}

      {isPending ? (
        <div className="space-y-2 rounded-xl border border-amber-500/30 bg-amber-500/10 p-6 backdrop-blur-sm">
          <div className="text-base font-bold text-amber-800 dark:text-amber-300">
            Onboarding Status: {activeStudent.registrationState.toUpperCase()}
          </div>
          <p className="text-sm text-foreground/85">
            Pending applicants can only view their own registration status until an authorized owner reviews and
            approves their profile. Switch to the Owner perspective to approve{' '}
            <strong>{activeStudent.displayName}</strong>.
          </p>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="space-y-4 rounded-xl border border-border bg-card/85 p-5 backdrop-blur-sm">
            <div className="flex items-center gap-2">
              <BedDouble className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
              <h3 className="text-base font-bold tracking-tight text-foreground">My Room &amp; Safe Roommates</h3>
            </div>
            {myRoom && myBed ? (
              <div className="rounded-lg border border-border bg-muted/45 p-4 text-sm">
                <div className="font-semibold text-foreground">
                  Room {myRoom.number} (Floor {myRoom.floor}) · Bed {myBed.label}
                </div>
                <div className="mt-2 text-xs text-muted-foreground">
                  Roommates (directory opt-in only, no CNIC/phone shared):{' '}
                  {roommates.length > 0 ? roommates.map((r) => r?.displayName).join(', ') : 'None'}
                </div>
              </div>
            ) : (
              <div className="rounded-lg border border-border bg-muted/45 p-4 text-xs text-muted-foreground">
                Verified, awaiting bed assignment from hostel owner.
              </div>
            )}

            <div className="space-y-3 border-t border-border pt-4">
              <div className="flex items-center gap-2">
                <FileText className="h-4 w-4 text-muted-foreground" />
                <h4 className="text-sm font-bold tracking-tight text-foreground">My Rent &amp; Mess Invoices</h4>
              </div>
              {myInvoices.map((inv) => (
                <div key={inv.id} className="space-y-2 rounded-lg border border-border bg-muted/35 p-3 text-xs">
                  <div className="flex justify-between font-semibold text-foreground">
                    <span>Period {inv.period}</span>
                    <span className="uppercase text-emerald-700 dark:text-emerald-400">{inv.state}</span>
                  </div>
                  <div className="text-muted-foreground">
                    Total {formatPkrFromMinor(inv.totalMinor)} · Paid {formatPkrFromMinor(inv.paidMinor)} · Remaining{' '}
                    {formatPkrFromMinor(inv.totalMinor - inv.paidMinor)}
                  </div>
                  {inv.state !== 'paid' && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      <input
                        value={payAmountPkr}
                        onChange={(e) => setPayAmountPkr(e.target.value)}
                        type="number"
                        placeholder="PKR amount"
                        className="w-28 rounded-lg border border-border bg-background px-2.5 py-1 text-xs text-foreground"
                      />
                      <input
                        value={payRef}
                        onChange={(e) => setPayRef(e.target.value)}
                        placeholder="Bank / EasyPaisa Ref"
                        className="flex-1 rounded-lg border border-border bg-background px-2.5 py-1 text-xs text-foreground"
                      />
                      <Button
                        variant="cool"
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
                      >
                        Submit Proof
                      </Button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-6">
            <div className="space-y-3 rounded-xl border border-border bg-card/85 p-5 backdrop-blur-sm">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Utensils className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
                  <h3 className="text-base font-bold tracking-tight text-foreground">Mess &amp; One-Use QR Pass</h3>
                </div>
                {myMessSub && (
                  <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-medium text-emerald-800 dark:text-emerald-300">
                    Monthly Plan Active
                  </span>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                {(['breakfast', 'lunch', 'dinner'] as const).map((slot) => (
                  <Button
                    key={slot}
                    variant="default"
                    size="sm"
                    onClick={() => onNotify(actions.orderMeal(hostel.id, activeStudent.uid, slot))}
                  >
                    <QrCode className="h-3.5 w-3.5" /> Issue {slot} QR
                  </Button>
                ))}
              </div>
              <div className="space-y-2">
                {myMealOrders.map((m) => (
                  <div
                    key={m.id}
                    className="flex items-center gap-3 rounded-lg border border-border bg-muted/35 p-3 text-xs"
                  >
                    <QrCodeBadge value={m.tokenCode} size={52} />
                    <div>
                      <div className="font-mono font-semibold text-foreground">{m.tokenCode}</div>
                      <div className="text-muted-foreground">
                        {m.slot} ·{' '}
                        {m.entitlementSource === 'subscription'
                          ? 'Covered by plan'
                          : formatPkrFromMinor(m.amountMinor)}
                      </div>
                      <div className="font-medium text-emerald-700 dark:text-emerald-400">Status: {m.state}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-3 rounded-xl border border-border bg-card/85 p-5 backdrop-blur-sm">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                <h3 className="text-base font-bold tracking-tight text-foreground">Voluntary Safety Check-In</h3>
              </div>
              <p className="text-xs text-muted-foreground">
                Optional check-in only — Maskan never tracks continuous student GPS location.
              </p>
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-muted/45 p-3 text-xs">
                <span className="text-foreground">
                  Current: <strong>{myCheckIn?.status ?? 'not opted in'}</strong>
                </span>
                <div className="flex gap-2">
                  <Button
                    variant="cool"
                    size="sm"
                    onClick={() => onNotify(actions.updateSafetyCheckIn(hostel.id, activeStudent.uid, 'confirmed', true))}
                  >
                    Confirm Check-In
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => onNotify(actions.updateSafetyCheckIn(hostel.id, activeStudent.uid, 'unknown', false))}
                  >
                    Revoke Consent
                  </Button>
                </div>
              </div>
            </div>
          </div>

          <div className="space-y-3 rounded-xl border border-border bg-card/85 p-5 backdrop-blur-sm">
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
              rows={2}
              placeholder="Details..."
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground"
            />
            <Button
              variant="cool"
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
            >
              Submit Request
            </Button>
            <div className="space-y-2 pt-2">
              {myRequests.map((r) => (
                <div key={r.id} className="rounded-lg border border-border bg-muted/45 p-3 text-xs">
                  <div className="flex justify-between font-semibold text-foreground">
                    <span>{r.title}</span>
                    <span className="text-emerald-700 dark:text-emerald-400">{r.status}</span>
                  </div>
                  {r.decisionReason && (
                    <div className="mt-1 text-muted-foreground">Owner Note: {r.decisionReason}</div>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-4 rounded-xl border border-border bg-card/85 p-5 backdrop-blur-sm">
            <div className="flex items-center gap-2">
              <Bell className="h-4 w-4 text-muted-foreground" />
              <h3 className="text-base font-bold tracking-tight text-foreground">Rules, Notices &amp; Vehicle</h3>
            </div>
            {rules.map((rule) => {
              const acked = rule.acknowledgedByUids.includes(activeStudent.uid);
              return (
                <div key={rule.versionId} className="space-y-2 rounded-lg border border-border bg-muted/35 p-3 text-xs">
                  <div className="font-semibold text-foreground">{rule.title}</div>
                  <p className="text-muted-foreground">{rule.summary}</p>
                  {acked ? (
                    <div className="inline-flex items-center gap-1 font-medium text-emerald-700 dark:text-emerald-400">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Acknowledged ({rule.versionId})
                    </div>
                  ) : (
                    <Button
                      variant="default"
                      size="sm"
                      onClick={() => onNotify(actions.acknowledgeRule(rule.versionId, activeStudent.uid))}
                    >
                      Acknowledge Rules
                    </Button>
                  )}
                </div>
              );
            })}

            {announcements.map((a) => (
              <div
                key={a.id}
                className="rounded-lg border border-sky-500/30 bg-sky-500/10 p-3 text-xs text-foreground"
              >
                <div className="font-semibold">{a.title}</div>
                <div className="mt-0.5 text-muted-foreground">{a.body}</div>
              </div>
            ))}

            <div className="space-y-2 border-t border-border pt-3">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                <Bike className="h-3.5 w-3.5" /> Register Bike / Vehicle
              </div>
              <div className="flex gap-2">
                <input
                  value={plateInput}
                  onChange={(e) => setPlateInput(e.target.value)}
                  placeholder="Plate (e.g. LHR-9901)"
                  className="flex-1 rounded-lg border border-border bg-background px-3 py-1.5 text-xs text-foreground"
                />
                <Button
                  variant="default"
                  size="sm"
                  onClick={() => {
                    onNotify(actions.submitVehicle(hostel.id, activeStudent.uid, plateInput, 'motorcycle'));
                    setPlateInput('');
                  }}
                >
                  Submit
                </Button>
              </div>
              {myVehicles.map((v) => (
                <div key={v.id} className="text-xs text-muted-foreground">
                  <span className="font-mono font-medium text-foreground">{v.normalizedPlate}</span> ({v.type}) —{' '}
                  <strong>{v.status}</strong>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
