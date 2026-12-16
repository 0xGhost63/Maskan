import React, { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  HeartPulse,
  LogIn,
  RotateCcw,
  ShieldCheck,
  Trash2,
  UserCheck,
  Users,
} from 'lucide-react';
import { signInWithGoogle } from '../firebase';
import { CommandResult } from '../hooks/useMaskanStore';
import { usePhase1Firebase } from '../hooks/usePhase1Firebase';

interface Phase2IdentityConsoleProps {
  fb: ReturnType<typeof usePhase1Firebase>;
  onNotify: (res: CommandResult) => void;
  onGoToPhase1: () => void;
}

export const Phase2IdentityConsole: React.FC<Phase2IdentityConsoleProps> = ({
  fb,
  onNotify,
  onGoToPhase1,
}) => {
  const [displayName, setDisplayName] = useState(fb.user?.displayName || '');
  const [phone, setPhone] = useState('+923');
  const [cnic, setCnic] = useState('');
  const [guardianName, setGuardianName] = useState('');
  const [guardianPhone, setGuardianPhone] = useState('+923');
  const [guardianOccupation, setGuardianOccupation] = useState('');
  const [address, setAddress] = useState('');
  const [bloodGroup, setBloodGroup] = useState('');
  const [accessibilityNote, setAccessibilityNote] = useState('');
  const [directoryOptIn, setDirectoryOptIn] = useState(true);
  const [consentAccepted, setConsentAccepted] = useState(false);
  const [attachCnicIntent, setAttachCnicIntent] = useState(true);

  const [reviewReason, setReviewReason] = useState('');
  const [appealNote, setAppealNote] = useState('');

  if (!fb.authReady) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
        Loading Firebase session...
      </div>
    );
  }

  if (!fb.user) {
    return (
      <div className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
          <UserCheck className="h-6 w-6" />
        </div>
        <h2 className="mt-4 text-xl font-bold text-slate-900">Phase 2 — Student Registration & Identity (F02)</h2>
        <p className="mt-2 text-sm text-slate-600">
          Sign in with Google to submit or review student onboarding applications backed by split-collection Firestore
          security rules (<code>registrations</code>, <code>identityRecords</code>, <code>emergencyProfiles</code>,{' '}
          <code>consents</code>, and sanitized <code>directory</code>).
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
          className="mt-6 inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800"
        >
          <LogIn className="h-4 w-4" /> Sign in with Google
        </button>
      </div>
    );
  }

  if (!fb.activeHostel) {
    return (
      <div className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-8 text-center">
        <h2 className="text-lg font-bold text-slate-900">No Active Hostel Selected</h2>
        <p className="mt-2 text-sm text-slate-600">
          Provision a new hostel or redeem an invite in Phase 1 first, then return here for Phase 2 onboarding and
          identity review.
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

  const myRegistration = fb.registrations.find((r) => r.uid === fb.user?.uid);
  const myIdentity = fb.identityRecords.find((i) => i.uid === fb.user?.uid);
  const isNeedsCorrection = myRegistration?.state === 'needs_correction';
  const isRejected = myRegistration?.state === 'rejected';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4">
        <div>
          <div className="text-sm font-bold text-slate-900">
            Phase 2 Identity & Onboarding — {fb.activeHostel.name} ({fb.activeHostel.city})
          </div>
          <div className="text-xs text-slate-500">
            PII is isolated into <code>identityRecords</code> &amp; <code>emergencyProfiles</code> (owner/reviewer &amp;
            own UID only). Roommate <code>directory</code> contains display name &amp; opt-in status only.
          </div>
        </div>
        {fb.hostelRefs.length > 0 && (
          <select
            value={fb.selectedHostelId}
            onChange={(e) => fb.setSelectedHostelId(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-900"
          >
            {fb.hostelRefs.map((ref) => (
              <option key={ref.hostelId} value={ref.hostelId}>
                {ref.hostelName} ({ref.role} · {ref.status})
              </option>
            ))}
          </select>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-emerald-700" />
              <h3 className="text-base font-semibold text-slate-900">
                {isNeedsCorrection
                  ? 'Correct & Resubmit Application'
                  : 'Student Onboarding Application (Consent v1.2)'}
              </h3>
            </div>
            {myRegistration && (
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                  myRegistration.state === 'verified'
                    ? 'bg-emerald-100 text-emerald-800'
                    : myRegistration.state === 'rejected'
                      ? 'bg-rose-100 text-rose-800'
                      : 'bg-amber-100 text-amber-800'
                }`}
              >
                {myRegistration.state}
              </span>
            )}
          </div>

          {myRegistration && (
            <div className="rounded-lg bg-slate-50 p-3 text-xs space-y-1">
              <div>
                <strong>Current Status:</strong> {myRegistration.state}{' '}
                {myRegistration.decisionReason ? `— "${myRegistration.decisionReason}"` : ''}
              </div>
              {myRegistration.appealNote && (
                <div className="text-indigo-700">
                  <strong>Submitted Appeal:</strong> {myRegistration.appealNote}
                </div>
              )}
              {myIdentity && (
                <div className="text-slate-600">
                  Identity Record: <code>{myIdentity.cnicMasked}</code> ({myIdentity.verificationState}, retention{' '}
                  {myIdentity.retentionDays}d)
                </div>
              )}
            </div>
          )}

          {isRejected && (
            <div className="rounded-lg border border-rose-200 bg-rose-50/70 p-4 space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-rose-900">
                <AlertCircle className="h-4 w-4" /> Submit Appeal for Human Re-Review
              </div>
              <input
                value={appealNote}
                onChange={(e) => setAppealNote(e.target.value)}
                placeholder="Explain correction or reason for appeal..."
                className="w-full rounded-lg border border-rose-200 bg-white px-3 py-2 text-xs"
              />
              <button
                onClick={async () => {
                  const res = await fb.appealRejectedRegistration(fb.activeHostel!.id, appealNote);
                  onNotify(res);
                  if (res.ok) setAppealNote('');
                }}
                className="rounded-lg bg-rose-700 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-rose-800"
              >
                Submit Appeal
              </button>
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <input
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Full Name *"
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
            <input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Phone (+923001234567) *"
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
            <input
              value={cnic}
              onChange={(e) => setCnic(e.target.value)}
              placeholder="13-Digit CNIC (format check only) *"
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
            <input
              value={guardianName}
              onChange={(e) => setGuardianName(e.target.value)}
              placeholder="Guardian Name *"
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
            <input
              value={guardianPhone}
              onChange={(e) => setGuardianPhone(e.target.value)}
              placeholder="Guardian Phone (+923...) *"
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
            <input
              value={guardianOccupation}
              onChange={(e) => setGuardianOccupation(e.target.value)}
              placeholder="Guardian Occupation (optional)"
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
            <input
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Residential Address *"
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs sm:col-span-2"
            />
            <input
              value={bloodGroup}
              onChange={(e) => setBloodGroup(e.target.value)}
              placeholder="Blood Group (optional, e.g. O+)"
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
            <input
              value={accessibilityNote}
              onChange={(e) => setAccessibilityNote(e.target.value)}
              placeholder="Accessibility / Medical Note (optional)"
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
          </div>

          <div className="space-y-2 rounded-lg bg-slate-50 p-3 text-xs text-slate-700">
            <label className="flex items-start gap-2">
              <input
                type="checkbox"
                checked={directoryOptIn}
                onChange={(e) => setDirectoryOptIn(e.target.checked)}
                className="mt-0.5"
              />
              <span>Opt in to safe roommate directory (shares display name only; never phone, CNIC, or medical info)</span>
            </label>
            {!isNeedsCorrection && (
              <>
                <label className="flex items-start gap-2">
                  <input
                    type="checkbox"
                    checked={attachCnicIntent}
                    onChange={(e) => setAttachCnicIntent(e.target.checked)}
                    className="mt-0.5"
                  />
                  <span>Generate private CNIC upload intent (30-day retention after human verification)</span>
                </label>
                <label className="flex items-start gap-2 font-medium text-slate-900">
                  <input
                    type="checkbox"
                    checked={consentAccepted}
                    onChange={(e) => setConsentAccepted(e.target.checked)}
                    className="mt-0.5"
                  />
                  <span>
                    I consent (v1.2) to Maskan storing my onboarding profile, emergency contact, and CNIC format record
                    for manual hostel verification. (Guardian occupation &amp; blood group are optional.)
                  </span>
                </label>
              </>
            )}
          </div>

          <button
            onClick={async () => {
              const res = isNeedsCorrection
                ? await fb.resubmitAfterCorrection(fb.activeHostel!.id, {
                    displayName,
                    phone,
                    cnic,
                    guardianName,
                    guardianPhone,
                    guardianOccupation,
                    address,
                    bloodGroup,
                    accessibilityNote,
                    directoryOptIn,
                  })
                : await fb.submitLiveRegistration(fb.activeHostel!.id, {
                    displayName,
                    phone,
                    cnic,
                    guardianName,
                    guardianPhone,
                    guardianOccupation,
                    address,
                    bloodGroup,
                    accessibilityNote,
                    directoryOptIn,
                    consentAccepted,
                    attachCnicIntent,
                  });
              onNotify(res);
            }}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
          >
            {isNeedsCorrection ? (
              <>
                <RotateCcw className="h-3.5 w-3.5" /> Resubmit Correction
              </>
            ) : (
              <>
                <CheckCircle2 className="h-3.5 w-3.5" /> Submit Onboarding Application
              </>
            )}
          </button>

          {fb.consents.length > 0 && (
            <div className="border-t border-slate-200 pt-3 text-xs">
              <div className="font-semibold text-slate-700">Recorded Consents ({fb.consents.length})</div>
              {fb.consents.map((c) => (
                <div key={c.id} className="mt-1 font-mono text-[11px] text-slate-600">
                  {c.scope} · {c.version} · granted={String(c.granted)}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-6">
          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Eye className="h-4 w-4 text-indigo-700" />
                <h3 className="text-base font-semibold text-slate-900">
                  Restricted Identity &amp; Emergency Review
                </h3>
              </div>
              <span className="text-[11px] font-medium text-slate-500">
                {fb.canReviewActiveHostel ? 'Reviewer View' : 'Own Record Only'}
              </span>
            </div>

            {fb.canReviewActiveHostel && (
              <input
                value={reviewReason}
                onChange={(e) => setReviewReason(e.target.value)}
                placeholder="Optional decision reason (e.g. Clear CNIC verified in person)"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
            )}

            {fb.registrations.length === 0 ? (
              <p className="text-xs text-slate-500">No applications visible for your role in this hostel yet.</p>
            ) : (
              <div className="space-y-3">
                {fb.registrations.map((r) => {
                  const idRec = fb.identityRecords.find((i) => i.uid === r.uid);
                  const emRec = fb.emergencyProfiles.find((e) => e.uid === r.uid);
                  return (
                    <div key={r.uid} className="rounded-xl border border-slate-200 p-4 text-xs space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-semibold text-slate-900">{r.displayName}</span>
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-semibold text-slate-800">
                          {r.state}
                        </span>
                      </div>
                      <div className="text-slate-600">
                        Phone: {r.phone} · Consent: {r.consentVersion} · Directory Opt-In:{' '}
                        {r.directoryOptIn ? 'Yes' : 'No'}
                      </div>
                      {idRec && (
                        <div className="rounded bg-indigo-50/60 p-2 text-indigo-950">
                          <strong>Identity Record:</strong> CNIC {idRec.cnicMasked} · Format Valid:{' '}
                          {idRec.cnicFormatValid ? 'Yes' : 'No'} · State: <strong>{idRec.verificationState}</strong>
                        </div>
                      )}
                      {emRec && (
                        <div className="rounded bg-rose-50/50 p-2 text-slate-800">
                          <div className="flex items-center gap-1 font-semibold text-rose-900">
                            <HeartPulse className="h-3.5 w-3.5" /> Emergency Profile (Restricted)
                          </div>
                          <div>
                            Guardian: {emRec.guardianName} ({emRec.guardianPhone})
                            {emRec.guardianOccupation ? ` · ${emRec.guardianOccupation}` : ''}
                          </div>
                          <div>Address: {emRec.address}</div>
                          {(emRec.bloodGroup || emRec.accessibilityNote) && (
                            <div>
                              {emRec.bloodGroup ? `Blood: ${emRec.bloodGroup} ` : ''}
                              {emRec.accessibilityNote ? `· Note: ${emRec.accessibilityNote}` : ''}
                            </div>
                          )}
                        </div>
                      )}
                      {r.appealNote && (
                        <div className="rounded bg-amber-50 p-2 text-amber-900">
                          <strong>Applicant Appeal:</strong> {r.appealNote}
                        </div>
                      )}

                      <div className="flex flex-wrap gap-2 pt-1">
                        {fb.canReviewActiveHostel && r.state !== 'verified' && (
                          <>
                            <button
                              onClick={async () =>
                                onNotify(
                                  await fb.reviewLiveRegistration(
                                    fb.activeHostel!.id,
                                    r.uid,
                                    'verified',
                                    reviewReason || 'Identity visually confirmed',
                                  ),
                                )
                              }
                              className="rounded-lg bg-emerald-700 px-3 py-1.5 font-medium text-white hover:bg-emerald-800"
                            >
                              Verify &amp; Activate
                            </button>
                            <button
                              onClick={async () =>
                                onNotify(
                                  await fb.reviewLiveRegistration(
                                    fb.activeHostel!.id,
                                    r.uid,
                                    'needs_correction',
                                    reviewReason || 'Please correct guardian/CNIC details',
                                  ),
                                )
                              }
                              className="rounded-lg bg-amber-100 px-3 py-1.5 font-medium text-amber-900 hover:bg-amber-200"
                            >
                              Needs Correction
                            </button>
                            <button
                              onClick={async () =>
                                onNotify(
                                  await fb.reviewLiveRegistration(
                                    fb.activeHostel!.id,
                                    r.uid,
                                    'rejected',
                                    reviewReason || 'Verification policy mismatch',
                                  ),
                                )
                              }
                              className="rounded-lg bg-rose-100 px-3 py-1.5 font-medium text-rose-900 hover:bg-rose-200"
                            >
                              Reject
                            </button>
                          </>
                        )}
                        {idRec && (
                          <>
                            <button
                              onClick={async () =>
                                onNotify(await fb.purgeOrDeleteIdentity(fb.activeHostel!.id, r.uid, 'purge'))
                              }
                              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-medium text-slate-700 hover:bg-slate-50"
                            >
                              Purge CNIC
                            </button>
                            <button
                              onClick={async () =>
                                onNotify(await fb.purgeOrDeleteIdentity(fb.activeHostel!.id, r.uid, 'delete'))
                              }
                              className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-2.5 py-1.5 font-medium text-rose-700 hover:bg-rose-50"
                            >
                              <Trash2 className="h-3 w-3" /> Delete ID Doc
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-emerald-700" />
              <h3 className="text-base font-semibold text-slate-900">
                Sanitized Resident Directory ({fb.directoryEntries.length})
              </h3>
            </div>
            <p className="text-xs text-slate-500">
              Only verified, opted-in residents appear here with display name only—strictly isolated from CNIC, phone,
              guardian, and medical records.
            </p>
            {fb.directoryEntries.length === 0 ? (
              <p className="text-xs text-slate-500">No opted-in verified residents in directory yet.</p>
            ) : (
              <div className="grid gap-2 sm:grid-cols-2">
                {fb.directoryEntries.map((d) => (
                  <div key={d.uid} className="rounded-lg bg-slate-50 px-3 py-2 text-xs">
                    <div className="font-semibold text-slate-900">{d.displayName}</div>
                    <div className="text-slate-500">Opt-in: {d.optIn ? 'Yes' : 'No'} · Active: {String(d.active)}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
