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
      <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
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
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Active Student</span>
          <select
            value={activeStudent.uid}
            onChange={(e) => setActiveUid(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-900"
          >
            {hostelStudents.map((s) => (
              <option key={s.uid} value={s.uid}>
                {s.displayName} ({s.registrationState})
              </option>
            ))}
          </select>
        </div>
        <button
          onClick={() => setShowRegForm((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800"
        >
          <UserPlus className="h-3.5 w-3.5" />
          {showRegForm ? 'Close Onboarding Form' : 'New Student Onboarding (F02)'}
        </button>
      </div>

      {showRegForm && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-5 space-y-3">
          <h3 className="text-sm font-semibold text-slate-900">
            Student Join & Onboarding Form (Consent v1.2, 13-Digit CNIC Format)
          </h3>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <input
              value={regName}
              onChange={(e) => setRegName(e.target.value)}
              placeholder="Full Name"
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
            />
            <input
              value={regPhone}
              onChange={(e) => setRegPhone(e.target.value)}
              placeholder="Phone (+923001234567)"
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
            />
            <input
              value={regCnic}
              onChange={(e) => setRegCnic(e.target.value)}
              placeholder="13-digit CNIC (e.g. 3520212345671)"
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
            />
            <input
              value={regGuardian}
              onChange={(e) => setRegGuardian(e.target.value)}
              placeholder="Guardian Name"
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
            />
            <input
              value={regGuardianPhone}
              onChange={(e) => setRegGuardianPhone(e.target.value)}
              placeholder="Guardian Phone"
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
            />
            <input
              value={regGuardianOcc}
              onChange={(e) => setRegGuardianOcc(e.target.value)}
              placeholder="Guardian Occupation"
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
            />
            <input
              value={regAddress}
              onChange={(e) => setRegAddress(e.target.value)}
              placeholder="Residential Address"
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs sm:col-span-2"
            />
            <button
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
              className="rounded-lg bg-emerald-700 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-800"
            >
              Submit Application
            </button>
          </div>
        </div>
      )}

      {isPending ? (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-6 space-y-2">
          <div className="text-base font-semibold text-amber-900">
            Onboarding Status: {activeStudent.registrationState.toUpperCase()}
          </div>
          <p className="text-sm text-amber-800">
            Per Maskan security rules (§1E / F02), pending applicants can only view their own registration status until an
            authorized owner reviews and approves their profile. Switch to the Owner Console to approve{' '}
            <strong>{activeStudent.displayName}</strong>.
          </p>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
            <div className="flex items-center gap-2">
              <BedDouble className="h-4 w-4 text-emerald-700" />
              <h3 className="text-base font-semibold text-slate-900">My Room & Safe Roommates</h3>
            </div>
            {myRoom && myBed ? (
              <div className="rounded-lg bg-slate-50 p-4 text-sm">
                <div className="font-semibold text-slate-900">
                  Room {myRoom.number} (Floor {myRoom.floor}) · Bed {myBed.label}
                </div>
                <div className="mt-2 text-xs text-slate-600">
                  Roommates (directory opt-in only, no CNIC/phone shared):{' '}
                  {roommates.length > 0 ? roommates.map((r) => r?.displayName).join(', ') : 'None'}
                </div>
              </div>
            ) : (
              <div className="rounded-lg bg-slate-50 p-4 text-xs text-slate-500">
                Verified, awaiting bed assignment from hostel owner.
              </div>
            )}

            <div className="border-t border-slate-200 pt-4 space-y-3">
              <div className="flex items-center gap-2">
                <FileText className="h-4 w-4 text-slate-600" />
                <h4 className="text-sm font-semibold text-slate-900">My Rent & Mess Invoices</h4>
              </div>
              {myInvoices.map((inv) => (
                <div key={inv.id} className="rounded-lg border border-slate-200 p-3 text-xs space-y-2">
                  <div className="flex justify-between font-semibold text-slate-900">
                    <span>Period {inv.period}</span>
                    <span className="uppercase text-emerald-700">{inv.state}</span>
                  </div>
                  <div className="text-slate-600">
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
                        className="w-28 rounded border border-slate-300 px-2.5 py-1 text-xs"
                      />
                      <input
                        value={payRef}
                        onChange={(e) => setPayRef(e.target.value)}
                        placeholder="Bank / EasyPaisa Ref"
                        className="flex-1 rounded border border-slate-300 px-2.5 py-1 text-xs"
                      />
                      <button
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
                              proofNote: 'Submitted from Student Console',
                            }),
                          );
                          setPayAmountPkr('');
                          setPayRef('');
                        }}
                        className="rounded bg-emerald-700 px-3 py-1 font-medium text-white hover:bg-emerald-800"
                      >
                        Submit Proof
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-6">
            <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Utensils className="h-4 w-4 text-emerald-700" />
                  <h3 className="text-base font-semibold text-slate-900">Mess & One-Use QR Pass (F06)</h3>
                </div>
                {myMessSub && (
                  <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-medium text-emerald-800">
                    Monthly Plan Active
                  </span>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                {(['breakfast', 'lunch', 'dinner'] as const).map((slot) => (
                  <button
                    key={slot}
                    onClick={() => onNotify(actions.orderMeal(hostel.id, activeStudent.uid, slot))}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
                  >
                    <QrCode className="h-3.5 w-3.5" /> Issue {slot} QR
                  </button>
                ))}
              </div>
              <div className="space-y-2">
                {myMealOrders.map((m) => (
                  <div key={m.id} className="flex items-center gap-3 rounded-lg border border-slate-200 p-3 text-xs">
                    <QrCodeBadge value={m.tokenCode} size={52} />
                    <div>
                      <div className="font-mono font-semibold text-slate-900">{m.tokenCode}</div>
                      <div className="text-slate-600">
                        {m.slot} · {m.entitlementSource === 'subscription' ? 'Covered by plan' : formatPkrFromMinor(m.amountMinor)}
                      </div>
                      <div className="font-medium text-emerald-700">Status: {m.state}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-indigo-700" />
                <h3 className="text-base font-semibold text-slate-900">Voluntary Safety Check-In (F13)</h3>
              </div>
              <p className="text-xs text-slate-500">
                Optional check-in only — Maskan never tracks continuous student GPS location.
              </p>
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 p-3 text-xs">
                <span>
                  Current: <strong>{myCheckIn?.status ?? 'not opted in'}</strong>
                </span>
                <div className="flex gap-2">
                  <button
                    onClick={() => onNotify(actions.updateSafetyCheckIn(hostel.id, activeStudent.uid, 'confirmed', true))}
                    className="rounded bg-emerald-700 px-3 py-1 font-medium text-white"
                  >
                    Confirm Check-In
                  </button>
                  <button
                    onClick={() => onNotify(actions.updateSafetyCheckIn(hostel.id, activeStudent.uid, 'unknown', false))}
                    className="rounded bg-slate-200 px-3 py-1 font-medium text-slate-800"
                  >
                    Revoke Consent
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
            <h3 className="text-base font-semibold text-slate-900">Submit Request / Complaint / Suggestion (F07)</h3>
            <div className="grid gap-2 sm:grid-cols-3">
              <select
                value={reqType}
                onChange={(e) => setReqType(e.target.value as RequestType)}
                className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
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
                className="rounded-lg border border-slate-300 px-3 py-2 text-xs sm:col-span-2"
              />
            </div>
            <textarea
              value={reqDetails}
              onChange={(e) => setReqDetails(e.target.value)}
              rows={2}
              placeholder="Details..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
            <button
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
              className="rounded-lg bg-emerald-700 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-800"
            >
              Submit Request
            </button>
            <div className="space-y-2 pt-2">
              {myRequests.map((r) => (
                <div key={r.id} className="rounded-lg bg-slate-50 p-3 text-xs">
                  <div className="flex justify-between font-semibold text-slate-900">
                    <span>{r.title}</span>
                    <span className="text-emerald-700">{r.status}</span>
                  </div>
                  {r.decisionReason && <div className="mt-1 text-slate-600">Owner Note: {r.decisionReason}</div>}
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
            <div className="flex items-center gap-2">
              <Bell className="h-4 w-4 text-slate-600" />
              <h3 className="text-base font-semibold text-slate-900">Rules, Notices & Vehicle (F04, F08)</h3>
            </div>
            {rules.map((rule) => {
              const acked = rule.acknowledgedByUids.includes(activeStudent.uid);
              return (
                <div key={rule.versionId} className="rounded-lg border border-slate-200 p-3 text-xs space-y-2">
                  <div className="font-semibold text-slate-900">{rule.title}</div>
                  <p className="text-slate-600">{rule.summary}</p>
                  {acked ? (
                    <div className="inline-flex items-center gap-1 font-medium text-emerald-700">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Acknowledged ({rule.versionId})
                    </div>
                  ) : (
                    <button
                      onClick={() => onNotify(actions.acknowledgeRule(rule.versionId, activeStudent.uid))}
                      className="rounded bg-slate-900 px-3 py-1 font-medium text-white"
                    >
                      Acknowledge Rules
                    </button>
                  )}
                </div>
              );
            })}

            {announcements.map((a) => (
              <div key={a.id} className="rounded-lg bg-sky-50 p-3 text-xs text-sky-900">
                <div className="font-semibold">{a.title}</div>
                <div className="mt-0.5">{a.body}</div>
              </div>
            ))}

            <div className="border-t border-slate-200 pt-3 space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                <Bike className="h-3.5 w-3.5" /> Register Bike / Vehicle
              </div>
              <div className="flex gap-2">
                <input
                  value={plateInput}
                  onChange={(e) => setPlateInput(e.target.value)}
                  placeholder="Plate (e.g. LHR-9901)"
                  className="flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                />
                <button
                  onClick={() => {
                    onNotify(actions.submitVehicle(hostel.id, activeStudent.uid, plateInput, 'motorcycle'));
                    setPlateInput('');
                  }}
                  className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white"
                >
                  Submit
                </button>
              </div>
              {myVehicles.map((v) => (
                <div key={v.id} className="text-xs text-slate-600">
                  {v.normalizedPlate} ({v.type}) — <strong>{v.status}</strong>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
