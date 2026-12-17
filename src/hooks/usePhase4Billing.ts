import { useCallback, useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  Timestamp,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  BillingInvoiceState,
  BillingLedgerSourceType,
  BillingPaymentMethod,
  BillingPaymentState,
  BillingPosting,
  buildReceiptSerial,
  computeCappedLateFeeMinor,
  computeDueAndGraceDates,
  computeProratedRentMinor,
  deriveDepositState,
  deriveInvoiceState,
  getTodayKarachiIso,
  isValidPeriod,
  normalizePaymentReference,
  validateAndSumPostings,
} from '../utils/billingMath';
import { CommandResult } from './useMaskanStore';
import { LiveHostel } from './usePhase1Firebase';
import { LiveAssignment, LiveBed } from './usePhase3Housing';

export interface LiveBillingPolicy {
  id: string;
  hostelId: string;
  version: number;
  billingDay: number;
  dueDay: number;
  graceDays: number;
  lateFeeMode: 'fixed' | 'capped_percent';
  lateFeeMinor: number;
  lateFeeCapMinor: number;
  prorationEnabled: boolean;
  defaultDepositMinor: number;
  active: boolean;
  actorUid: string;
  updatedAt?: Timestamp;
}

export interface LiveInvoiceLine {
  id: string;
  label: string;
  category: 'rent' | 'fine' | 'mess' | 'adjustment';
  amountMinor: number;
}

export interface LiveInvoice {
  id: string;
  hostelId: string;
  studentUid: string;
  studentDisplayName: string;
  assignmentId?: string;
  roomNumber?: string;
  bedLabel?: string;
  period: string;
  lines: LiveInvoiceLine[];
  rentMinor: number;
  messMinor?: number;
  fineMinor: number;
  waivedMinor: number;
  totalMinor: number;
  paidMinor: number;
  dueDate: string;
  graceEndsDate: string;
  state: BillingInvoiceState;
  policyVersion: number;
  voidReason?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface LivePayment {
  id: string;
  hostelId: string;
  invoiceId: string;
  studentUid: string;
  studentDisplayName: string;
  method: BillingPaymentMethod;
  amountMinor: number;
  currency: 'PKR';
  referenceKey: string;
  proofNote: string;
  uploadIntentId?: string;
  state: BillingPaymentState;
  submittedByUid: string;
  verifiedByUid?: string;
  verifiedAt?: Timestamp;
  rejectionReason?: string;
  reversedByUid?: string;
  reversedAt?: Timestamp;
  reversalReason?: string;
  receiptId?: string;
  receiptSerial?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface LiveReceipt {
  id: string;
  hostelId: string;
  paymentId: string;
  invoiceId: string;
  studentUid: string;
  studentDisplayName: string;
  serial: string;
  amountMinor: number;
  currency: 'PKR';
  method: BillingPaymentMethod;
  documentState: 'issued' | 'superseded';
  kind: 'payment_receipt' | 'correction_receipt';
  correctionOfReceiptId?: string;
  issuedByUid: string;
  issuedAt?: Timestamp;
}

export interface LiveDepositAccount {
  uid: string;
  hostelId: string;
  studentDisplayName: string;
  requiredMinor: number;
  receivedMinor: number;
  heldMinor: number;
  deductedMinor: number;
  refundedMinor: number;
  state: 'unpaid' | 'partial' | 'held' | 'disputed' | 'settled';
  disputeNote?: string;
  updatedAt?: Timestamp;
}

export interface LiveDepositEvent {
  id: string;
  hostelId: string;
  studentUid: string;
  kind: 'receipt' | 'deduction' | 'refund' | 'dispute';
  amountMinor: number;
  reason: string;
  evidenceRef?: string;
  ledgerEntryId?: string;
  approvedByUid: string;
  createdAt?: Timestamp;
}

export interface LiveLedgerEntry {
  id: string;
  hostelId: string;
  sourceType: BillingLedgerSourceType;
  sourceId: string;
  description: string;
  currency: 'PKR';
  effectiveDate: string;
  postings: BillingPosting[];
  totalDebitMinor: number;
  totalCreditMinor: number;
  reversalOfEntryId?: string;
  actorUid: string;
  createdAt?: Timestamp;
}

export interface LiveOutboxEvent {
  id: string;
  hostelId: string;
  type: 'INVOICE_ISSUED' | 'RECEIPT_READY' | 'PAYMENT_REVERSED' | 'DEPOSIT_SETTLED';
  targetUid: string;
  resourceRef: string;
  state: 'pending' | 'processed';
  attempts: number;
  createdAt?: Timestamp;
}

export interface LiveBillingSummary {
  hostelId: string;
  nextReceiptNumber: number;
  totalInvoicedMinor: number;
  totalCollectedMinor: number;
  totalDepositHeldMinor: number;
}

interface UsePhase4BillingParams {
  authReady: boolean;
  user: User | null;
  activeHostel: LiveHostel | null;
  canReviewActiveHostel: boolean;
  ownMemberRole: string;
  ownMemberStatus: string;
  beds: LiveBed[];
  assignments: LiveAssignment[];
  onRefreshParent?: () => Promise<void>;
}

const DEFAULT_POLICY_VALUES = {
  version: 1,
  billingDay: 1,
  dueDay: 10,
  graceDays: 5,
  lateFeeMode: 'fixed' as const,
  lateFeeMinor: 50000, // PKR 500
  lateFeeCapMinor: 150000, // PKR 1,500
  prorationEnabled: true,
  defaultDepositMinor: 500000, // PKR 5,000
};

function makeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 7);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

function toKarachiDateString(ts?: Timestamp): string | undefined {
  if (!ts || typeof ts.toDate !== 'function') return undefined;
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Karachi',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(ts.toDate());
}

export function usePhase4Billing({
  authReady,
  user,
  activeHostel,
  canReviewActiveHostel,
  ownMemberRole,
  ownMemberStatus,
  beds,
  assignments,
  onRefreshParent,
}: UsePhase4BillingParams) {
  const [loadingBilling, setLoadingBilling] = useState(false);
  const [policy, setPolicy] = useState<LiveBillingPolicy | null>(null);
  const [invoices, setInvoices] = useState<LiveInvoice[]>([]);
  const [payments, setPayments] = useState<LivePayment[]>([]);
  const [receipts, setReceipts] = useState<LiveReceipt[]>([]);
  const [deposits, setDeposits] = useState<LiveDepositAccount[]>([]);
  const [depositEvents, setDepositEvents] = useState<LiveDepositEvent[]>([]);
  const [ledger, setLedger] = useState<LiveLedgerEntry[]>([]);
  const [outbox, setOutbox] = useState<LiveOutboxEvent[]>([]);
  const [billingSummary, setBillingSummary] = useState<LiveBillingSummary | null>(null);

  const canManageFinance = Boolean(
    authReady &&
      user &&
      activeHostel &&
      (canReviewActiveHostel ||
        activeHostel.ownerUid === user.uid ||
        (ownMemberStatus === 'active' && ownMemberRole === 'accountant')),
  );

  const canReadBilling = Boolean(
    authReady && user && activeHostel && (canManageFinance || ownMemberStatus === 'active'),
  );

  const loadBillingData = useCallback(async () => {
    if (!authReady || !user || !activeHostel || !canReadBilling) {
      setPolicy(null);
      setInvoices([]);
      setPayments([]);
      setReceipts([]);
      setDeposits([]);
      setDepositEvents([]);
      setLedger([]);
      setOutbox([]);
      setBillingSummary(null);
      return;
    }

    const hid = activeHostel.id;
    setLoadingBilling(true);
    try {
      try {
        const polSnap = await getDoc(doc(db, 'hostels', hid, 'billingPolicies', 'default'));
        setPolicy(
          polSnap.exists()
            ? { id: polSnap.id, ...(polSnap.data() as Omit<LiveBillingPolicy, 'id'>) }
            : null,
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, `hostels/${hid}/billingPolicies/default`);
      }

      if (canManageFinance) {
        try {
          const [invSnap, paySnap, recSnap, depSnap, depEvtSnap, ledSnap, outSnap, sumSnap] =
            await Promise.all([
              getDocs(
                query(collection(db, `hostels/${hid}/invoices`), orderBy('createdAt', 'desc'), limit(60)),
              ),
              getDocs(
                query(collection(db, `hostels/${hid}/payments`), orderBy('createdAt', 'desc'), limit(60)),
              ),
              getDocs(
                query(collection(db, `hostels/${hid}/receipts`), orderBy('createdAt', 'desc'), limit(60)),
              ),
              getDocs(query(collection(db, `hostels/${hid}/deposits`), limit(60))),
              getDocs(
                query(
                  collection(db, `hostels/${hid}/depositEvents`),
                  orderBy('createdAt', 'desc'),
                  limit(40),
                ),
              ),
              getDocs(
                query(collection(db, `hostels/${hid}/ledger`), orderBy('createdAt', 'desc'), limit(80)),
              ),
              getDocs(
                query(collection(db, `hostels/${hid}/outbox`), orderBy('createdAt', 'desc'), limit(30)),
              ),
              getDoc(doc(db, 'hostels', hid, 'summaries', 'billing')),
            ]);

          setInvoices(invSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<LiveInvoice, 'id'>) })));
          setPayments(paySnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<LivePayment, 'id'>) })));
          setReceipts(recSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<LiveReceipt, 'id'>) })));
          setDeposits(depSnap.docs.map((d) => d.data() as LiveDepositAccount));
          setDepositEvents(
            depEvtSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<LiveDepositEvent, 'id'>) })),
          );
          setLedger(ledSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<LiveLedgerEntry, 'id'>) })));
          setOutbox(outSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<LiveOutboxEvent, 'id'>) })));
          setBillingSummary(sumSnap.exists() ? (sumSnap.data() as LiveBillingSummary) : null);
        } catch (err) {
          handleFirestoreError(err, OperationType.LIST, `hostels/${hid}/invoices`);
        }
      } else {
        try {
          const [invSnap, paySnap, recSnap, ownDepSnap, depEvtSnap] = await Promise.all([
            getDocs(
              query(
                collection(db, `hostels/${hid}/invoices`),
                where('studentUid', '==', user.uid),
                limit(30),
              ),
            ),
            getDocs(
              query(
                collection(db, `hostels/${hid}/payments`),
                where('studentUid', '==', user.uid),
                limit(30),
              ),
            ),
            getDocs(
              query(
                collection(db, `hostels/${hid}/receipts`),
                where('studentUid', '==', user.uid),
                limit(30),
              ),
            ),
            getDoc(doc(db, 'hostels', hid, 'deposits', user.uid)),
            getDocs(
              query(
                collection(db, `hostels/${hid}/depositEvents`),
                where('studentUid', '==', user.uid),
                limit(25),
              ),
            ),
          ]);

          setInvoices(
            invSnap.docs
              .map((d) => ({ id: d.id, ...(d.data() as Omit<LiveInvoice, 'id'>) }))
              .sort((a, b) => b.period.localeCompare(a.period)),
          );
          setPayments(
            paySnap.docs
              .map((d) => ({ id: d.id, ...(d.data() as Omit<LivePayment, 'id'>) }))
              .sort((a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0)),
          );
          setReceipts(
            recSnap.docs
              .map((d) => ({ id: d.id, ...(d.data() as Omit<LiveReceipt, 'id'>) }))
              .sort((a, b) => (b.issuedAt?.toMillis() ?? 0) - (a.issuedAt?.toMillis() ?? 0)),
          );
          setDeposits(ownDepSnap.exists() ? [ownDepSnap.data() as LiveDepositAccount] : []);
          setDepositEvents(
            depEvtSnap.docs
              .map((d) => ({ id: d.id, ...(d.data() as Omit<LiveDepositEvent, 'id'>) }))
              .sort((a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0)),
          );
          setLedger([]);
          setOutbox([]);
          setBillingSummary(null);
        } catch (err) {
          handleFirestoreError(err, OperationType.GET, `hostels/${hid}/invoices`);
        }
      }
    } finally {
      setLoadingBilling(false);
    }
  }, [authReady, user, activeHostel, canReadBilling, canManageFinance]);

  useEffect(() => {
    void loadBillingData();
  }, [loadBillingData]);

  const saveBillingPolicy = useCallback(
    async (input: {
      billingDay: number;
      dueDay: number;
      graceDays: number;
      lateFeeMode: 'fixed' | 'capped_percent';
      lateFeePkr: number;
      lateFeeCapPkr: number;
      prorationEnabled: boolean;
      defaultDepositPkr: number;
    }): Promise<CommandResult> => {
      if (!user || !activeHostel) return { ok: false, message: 'Sign in and select an active hostel first.' };
      const billingDay = Math.trunc(input.billingDay);
      const dueDay = Math.trunc(input.dueDay);
      const graceDays = Math.trunc(input.graceDays);
      const lateFeeMinor = Math.round(input.lateFeePkr) * 100;
      const lateFeeCapMinor = Math.round(input.lateFeeCapPkr) * 100;
      const defaultDepositMinor = Math.round(input.defaultDepositPkr) * 100;

      if (billingDay < 1 || billingDay > 28 || dueDay < 1 || dueDay > 28) {
        return { ok: false, message: 'Billing day and due day must be between 1 and 28.' };
      }
      if (graceDays < 0 || graceDays > 30) {
        return { ok: false, message: 'Grace period must be between 0 and 30 days.' };
      }
      if (lateFeeMinor < 0 || lateFeeCapMinor < lateFeeMinor || defaultDepositMinor < 0) {
        return { ok: false, message: 'Fee cap must be >= late fee, and amounts must be non-negative.' };
      }

      const hid = activeHostel.id;
      const polRef = doc(db, 'hostels', hid, 'billingPolicies', 'default');
      const auditRef = doc(db, 'hostels', hid, 'audit', makeId('aud'));
      try {
        const nextVersion = await runTransaction(db, async (tx) => {
          const snap = await tx.get(polRef);
          const prevVersion = snap.exists() ? Number(snap.data().version || 0) : 0;
          const version = prevVersion + 1;
          const payload = {
            hostelId: hid,
            version,
            billingDay,
            dueDay,
            graceDays,
            lateFeeMode: input.lateFeeMode,
            lateFeeMinor,
            lateFeeCapMinor,
            prorationEnabled: Boolean(input.prorationEnabled),
            defaultDepositMinor,
            active: true,
            actorUid: user.uid,
            updatedAt: serverTimestamp(),
          };
          if (snap.exists()) {
            tx.update(polRef, payload);
          } else {
            tx.set(polRef, { ...payload, createdAt: serverTimestamp() });
          }
          tx.set(auditRef, {
            actorUid: user.uid,
            hostelId: hid,
            action: 'UPDATE_BILLING_POLICY',
            resourceRef: `billingPolicies/default (v${version})`,
            outcome: 'allowed',
            createdAt: serverTimestamp(),
          });
          return version;
        });
        await loadBillingData();
        if (onRefreshParent) await onRefreshParent();
        return { ok: true, message: `Saved billing policy v${nextVersion} in Firestore.` };
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `hostels/${hid}/billingPolicies/default`);
      }
    },
    [user, activeHostel, loadBillingData, onRefreshParent],
  );

  const generateMonthlyInvoices = useCallback(
    async (period: string): Promise<CommandResult> => {
      if (!user || !activeHostel) return { ok: false, message: 'Sign in first.' };
      if (!isValidPeriod(period)) return { ok: false, message: 'Enter period as YYYY-MM (e.g. 2026-12).' };
      const occupiedBeds = beds.filter((b) => b.status === 'occupied' && b.occupantUid);
      if (occupiedBeds.length === 0) {
        return { ok: false, message: 'No occupied beds found in Phase 3. Assign a student to a bed first.' };
      }

      const hid = activeHostel.id;
      const effectivePol = policy ?? { id: 'default', hostelId: hid, actorUid: user.uid, active: true, ...DEFAULT_POLICY_VALUES };
      const { dueDate, graceEndsDate } = computeDueAndGraceDates(
        period,
        effectivePol.dueDay,
        effectivePol.graceDays,
      );
      const todayIso = getTodayKarachiIso();

      let createdCount = 0;
      let skippedCount = 0;

      for (const bed of occupiedBeds) {
        const studentUid = bed.occupantUid!;
        const studentName = (bed.occupantDisplayName || 'Verified Resident').slice(0, 100);
        const invoiceId = `rent_${studentUid}_${period}`;
        const invRef = doc(db, 'hostels', hid, 'invoices', invoiceId);
        const sumRef = doc(db, 'hostels', hid, 'summaries', 'billing');
        const ledId = `led_${invoiceId}`;
        const ledRef = doc(db, 'hostels', hid, 'ledger', ledId);
        const outRef = doc(db, 'hostels', hid, 'outbox', makeId('out'));
        const audRef = doc(db, 'hostels', hid, 'audit', makeId('aud'));
        const regRef = doc(db, 'hostels', hid, 'registrations', studentUid);
        const messSubRef = doc(db, 'hostels', hid, 'messSubscriptions', `sub_${studentUid}`);

        const activeAsg = assignments.find(
          (a) => a.studentUid === studentUid && a.status === 'active',
        );
        const moveInDate = toKarachiDateString(activeAsg?.startAt);
        const proration = computeProratedRentMinor(
          bed.rateMinor,
          period,
          moveInDate,
          effectivePol.prorationEnabled,
        );
        const rentMinor = proration.amountMinor;

        try {
          const outcome = await runTransaction(db, async (tx) => {
            const [invSnap, sumSnap, regSnap, messSubSnap] = await Promise.all([
              tx.get(invRef),
              tx.get(sumRef),
              tx.get(regRef),
              tx.get(messSubRef),
            ]);
            if (invSnap.exists()) return 'skipped';
            if (!regSnap.exists() || regSnap.data().state !== 'verified') return 'unverified';

            const messSubActive =
              messSubSnap.exists() && messSubSnap.data().state === 'active'
                ? (messSubSnap.data() as { planName: string; rateSnapshotMinor: number })
                : null;
            const messMinor = messSubActive ? Math.max(0, Math.trunc(messSubActive.rateSnapshotMinor || 0)) : 0;
            const totalMinor = rentMinor + messMinor;

            const lines: LiveInvoiceLine[] = [
              {
                id: 'line_rent',
                label: proration.prorated
                  ? `Prorated Rent (${proration.activeDays}/${proration.totalDays} days · Rm ${bed.roomNumber})`
                  : `Monthly Rent (Rm ${bed.roomNumber} · ${bed.label})`,
                category: 'rent',
                amountMinor: rentMinor,
              },
              ...(messMinor > 0 && messSubActive
                ? [
                    {
                      id: 'line_mess',
                      label: `Monthly Mess: ${messSubActive.planName} (${period})`,
                      category: 'mess' as const,
                      amountMinor: messMinor,
                    },
                  ]
                : []),
            ];

            const postings: BillingPosting[] = [
              { account: 'Accounts Receivable', debitMinor: totalMinor, creditMinor: 0 },
              ...(rentMinor > 0 ? [{ account: 'Rent Revenue', debitMinor: 0, creditMinor: rentMinor }] : []),
              ...(messMinor > 0 ? [{ account: 'Mess Revenue', debitMinor: 0, creditMinor: messMinor }] : []),
            ];
            const totals = validateAndSumPostings(postings);

            const prevSum: LiveBillingSummary = sumSnap.exists()
              ? (sumSnap.data() as LiveBillingSummary)
              : {
                  hostelId: hid,
                  nextReceiptNumber: 1,
                  totalInvoicedMinor: 0,
                  totalCollectedMinor: 0,
                  totalDepositHeldMinor: 0,
                };

            tx.set(invRef, {
              hostelId: hid,
              studentUid,
              studentDisplayName: studentName,
              ...(bed.assignmentId ? { assignmentId: bed.assignmentId } : {}),
              roomNumber: bed.roomNumber,
              bedLabel: bed.label,
              period,
              lines,
              rentMinor,
              ...(messMinor > 0 ? { messMinor } : {}),
              fineMinor: 0,
              waivedMinor: 0,
              totalMinor,
              paidMinor: 0,
              dueDate,
              graceEndsDate,
              state: 'open',
              policyVersion: effectivePol.version,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });

            tx.set(ledRef, {
              hostelId: hid,
              sourceType: 'invoice',
              sourceId: invoiceId,
              description:
                messMinor > 0
                  ? `Rent + Mess invoice ${period} for ${studentName}`
                  : `Rent invoice ${period} for ${studentName}`,
              currency: 'PKR',
              effectiveDate: todayIso,
              postings,
              totalDebitMinor: totals.totalDebitMinor,
              totalCreditMinor: totals.totalCreditMinor,
              actorUid: user.uid,
              createdAt: serverTimestamp(),
            });

            tx.set(outRef, {
              hostelId: hid,
              type: 'INVOICE_ISSUED',
              targetUid: studentUid,
              resourceRef: `invoices/${invoiceId}`,
              state: 'pending',
              attempts: 0,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });

            tx.set(sumRef, {
              hostelId: hid,
              nextReceiptNumber: prevSum.nextReceiptNumber,
              totalInvoicedMinor: prevSum.totalInvoicedMinor + totalMinor,
              totalCollectedMinor: prevSum.totalCollectedMinor,
              totalDepositHeldMinor: prevSum.totalDepositHeldMinor,
              updatedAt: serverTimestamp(),
            });

            tx.set(audRef, {
              actorUid: user.uid,
              hostelId: hid,
              action: 'GENERATE_INVOICE',
              resourceRef: `invoices/${invoiceId}`,
              outcome: 'allowed',
              createdAt: serverTimestamp(),
            });

            return 'created';
          });

          if (outcome === 'created') createdCount += 1;
          else skippedCount += 1;
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, `hostels/${hid}/invoices/${invoiceId}`);
        }
      }

      await loadBillingData();
      if (onRefreshParent) await onRefreshParent();
      return {
        ok: true,
        message:
          createdCount > 0
            ? `Generated ${createdCount} deterministic invoice(s) for ${period} (${skippedCount} already billed / skipped).`
            : `All ${skippedCount} occupied resident(s) already have ${period} invoices (idempotent skip).`,
      };
    },
    [user, activeHostel, beds, assignments, policy, loadBillingData, onRefreshParent],
  );

  const applyFineToInvoice = useCallback(
    async (
      invoiceId: string,
      input: { mode: 'late_fee' | 'custom_fine'; amountPkr?: number; reason?: string },
    ): Promise<CommandResult> => {
      if (!user || !activeHostel) return { ok: false, message: 'Sign in first.' };
      const hid = activeHostel.id;
      const effectivePol = policy ?? { id: 'default', hostelId: hid, actorUid: user.uid, active: true, ...DEFAULT_POLICY_VALUES };
      const invRef = doc(db, 'hostels', hid, 'invoices', invoiceId);
      const sumRef = doc(db, 'hostels', hid, 'summaries', 'billing');
      const ledId = makeId('led_fine');
      const ledRef = doc(db, 'hostels', hid, 'ledger', ledId);
      const audRef = doc(db, 'hostels', hid, 'audit', makeId('aud'));
      const todayIso = getTodayKarachiIso();

      try {
        const res = await runTransaction(db, async (tx) => {
          const [invSnap, sumSnap] = await Promise.all([tx.get(invRef), tx.get(sumRef)]);
          if (!invSnap.exists()) return { ok: false, message: 'Invoice not found.' };
          const inv = invSnap.data() as LiveInvoice;
          if (inv.state === 'void') return { ok: false, message: 'Cannot add fine to a voided invoice.' };

          let addMinor = 0;
          let label = '';
          if (input.mode === 'late_fee') {
            const calc = computeCappedLateFeeMinor(inv.rentMinor, inv.fineMinor, effectivePol);
            if (calc.cappedOut || calc.feeToAddMinor <= 0) {
              return {
                ok: false,
                message: `Late fee cap (PKR ${Math.round(effectivePol.lateFeeCapMinor / 100)}) already reached on this invoice.`,
              };
            }
            addMinor = calc.feeToAddMinor;
            label = `Late Fee (Policy v${effectivePol.version})`;
          } else {
            addMinor = Math.round(Number(input.amountPkr) || 0) * 100;
            const reason = (input.reason || 'Hostel fine').trim().slice(0, 60);
            if (addMinor <= 0) return { ok: false, message: 'Fine amount must be greater than PKR 0.' };
            label = `Fine: ${reason}`;
          }

          const nextFine = inv.fineMinor + addMinor;
          const nextTotal = inv.rentMinor + (inv.messMinor ?? 0) + nextFine - inv.waivedMinor;
          const nextState = deriveInvoiceState(nextTotal, inv.paidMinor, inv.state);
          const nextLines: LiveInvoiceLine[] = [
            ...inv.lines,
            { id: makeId('ln'), label, category: 'fine' as const, amountMinor: addMinor },
          ].slice(0, 20);

          const postings: BillingPosting[] = [
            { account: 'Accounts Receivable', debitMinor: addMinor, creditMinor: 0 },
            { account: 'Fine Revenue', debitMinor: 0, creditMinor: addMinor },
          ];
          const totals = validateAndSumPostings(postings);

          const prevSum: LiveBillingSummary = sumSnap.exists()
            ? (sumSnap.data() as LiveBillingSummary)
            : {
                hostelId: hid,
                nextReceiptNumber: 1,
                totalInvoicedMinor: 0,
                totalCollectedMinor: 0,
                totalDepositHeldMinor: 0,
              };

          tx.update(invRef, {
            fineMinor: nextFine,
            totalMinor: nextTotal,
            lines: nextLines,
            state: nextState,
            updatedAt: serverTimestamp(),
          });
          tx.set(ledRef, {
            hostelId: hid,
            sourceType: 'fine',
            sourceId: invoiceId,
            description: `${label} (${inv.studentDisplayName})`,
            currency: 'PKR',
            effectiveDate: todayIso,
            postings,
            totalDebitMinor: totals.totalDebitMinor,
            totalCreditMinor: totals.totalCreditMinor,
            actorUid: user.uid,
            createdAt: serverTimestamp(),
          });
          tx.set(sumRef, {
            ...prevSum,
            hostelId: hid,
            totalInvoicedMinor: prevSum.totalInvoicedMinor + addMinor,
            updatedAt: serverTimestamp(),
          });
          tx.set(audRef, {
            actorUid: user.uid,
            hostelId: hid,
            action: 'APPLY_INVOICE_FINE',
            resourceRef: `invoices/${invoiceId}`,
            outcome: 'allowed',
            createdAt: serverTimestamp(),
          });
          return { ok: true, message: `Added ${label} (PKR ${Math.round(addMinor / 100)}) to invoice.` };
        });

        if (res.ok) {
          await loadBillingData();
          if (onRefreshParent) await onRefreshParent();
        }
        return res;
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `hostels/${hid}/invoices/${invoiceId}`);
      }
    },
    [user, activeHostel, policy, loadBillingData, onRefreshParent],
  );

  const waiveInvoiceFine = useCallback(
    async (invoiceId: string, waivePkr: number, reason: string): Promise<CommandResult> => {
      if (!user || !activeHostel) return { ok: false, message: 'Sign in first.' };
      const cleanReason = reason.trim().slice(0, 60) || 'Approved fine waiver';
      const reqWaiveMinor = Math.round(waivePkr) * 100;
      if (reqWaiveMinor <= 0) return { ok: false, message: 'Waiver amount must be positive.' };

      const hid = activeHostel.id;
      const invRef = doc(db, 'hostels', hid, 'invoices', invoiceId);
      const sumRef = doc(db, 'hostels', hid, 'summaries', 'billing');
      const ledRef = doc(db, 'hostels', hid, 'ledger', makeId('led_waive'));
      const audRef = doc(db, 'hostels', hid, 'audit', makeId('aud'));
      const todayIso = getTodayKarachiIso();

      try {
        const res = await runTransaction(db, async (tx) => {
          const [invSnap, sumSnap] = await Promise.all([tx.get(invRef), tx.get(sumRef)]);
          if (!invSnap.exists()) return { ok: false, message: 'Invoice not found.' };
          const inv = invSnap.data() as LiveInvoice;
          if (inv.state === 'void') return { ok: false, message: 'Invoice is void.' };

          const waivable = inv.fineMinor - inv.waivedMinor;
          if (waivable <= 0) return { ok: false, message: 'No unwaived fine balance on this invoice.' };
          const waiveMinor = Math.min(waivable, reqWaiveMinor);
          const nextWaived = inv.waivedMinor + waiveMinor;
          const nextTotal = inv.rentMinor + (inv.messMinor ?? 0) + inv.fineMinor - nextWaived;
          if (inv.paidMinor > nextTotal) {
            return { ok: false, message: 'Cannot waive below already paid amount without payment reversal.' };
          }
          const nextState = deriveInvoiceState(nextTotal, inv.paidMinor, inv.state);
          const nextLines: LiveInvoiceLine[] = [
            ...inv.lines,
            { id: makeId('ln'), label: `Waiver: ${cleanReason}`, category: 'adjustment' as const, amountMinor: -waiveMinor },
          ].slice(0, 20);

          const postings: BillingPosting[] = [
            { account: 'Fine Revenue', debitMinor: waiveMinor, creditMinor: 0 },
            { account: 'Accounts Receivable', debitMinor: 0, creditMinor: waiveMinor },
          ];
          const totals = validateAndSumPostings(postings);

          const prevSum: LiveBillingSummary = sumSnap.exists()
            ? (sumSnap.data() as LiveBillingSummary)
            : {
                hostelId: hid,
                nextReceiptNumber: 1,
                totalInvoicedMinor: 0,
                totalCollectedMinor: 0,
                totalDepositHeldMinor: 0,
              };

          tx.update(invRef, {
            waivedMinor: nextWaived,
            totalMinor: nextTotal,
            lines: nextLines,
            state: nextState,
            updatedAt: serverTimestamp(),
          });
          tx.set(ledRef, {
            hostelId: hid,
            sourceType: 'waiver',
            sourceId: invoiceId,
            description: `Fine waiver: ${cleanReason} (${inv.studentDisplayName})`,
            currency: 'PKR',
            effectiveDate: todayIso,
            postings,
            totalDebitMinor: totals.totalDebitMinor,
            totalCreditMinor: totals.totalCreditMinor,
            actorUid: user.uid,
            createdAt: serverTimestamp(),
          });
          tx.set(sumRef, {
            ...prevSum,
            hostelId: hid,
            totalInvoicedMinor: Math.max(0, prevSum.totalInvoicedMinor - waiveMinor),
            updatedAt: serverTimestamp(),
          });
          tx.set(audRef, {
            actorUid: user.uid,
            hostelId: hid,
            action: 'WAIVE_INVOICE_FINE',
            resourceRef: `invoices/${invoiceId}`,
            outcome: 'allowed',
            createdAt: serverTimestamp(),
          });
          return { ok: true, message: `Waived PKR ${Math.round(waiveMinor / 100)} from invoice.` };
        });

        if (res.ok) {
          await loadBillingData();
          if (onRefreshParent) await onRefreshParent();
        }
        return res;
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `hostels/${hid}/invoices/${invoiceId}`);
      }
    },
    [user, activeHostel, loadBillingData, onRefreshParent],
  );

  const voidInvoice = useCallback(
    async (invoiceId: string, reason: string): Promise<CommandResult> => {
      if (!user || !activeHostel) return { ok: false, message: 'Sign in first.' };
      const cleanReason = reason.trim().slice(0, 200);
      if (cleanReason.length < 3) return { ok: false, message: 'Provide a brief reason to void invoice.' };

      const hid = activeHostel.id;
      const invRef = doc(db, 'hostels', hid, 'invoices', invoiceId);
      const sumRef = doc(db, 'hostels', hid, 'summaries', 'billing');
      const ledRef = doc(db, 'hostels', hid, 'ledger', makeId('led_void'));
      const audRef = doc(db, 'hostels', hid, 'audit', makeId('aud'));
      const todayIso = getTodayKarachiIso();

      try {
        const res = await runTransaction(db, async (tx) => {
          const [invSnap, sumSnap] = await Promise.all([tx.get(invRef), tx.get(sumRef)]);
          if (!invSnap.exists()) return { ok: false, message: 'Invoice not found.' };
          const inv = invSnap.data() as LiveInvoice;
          if (inv.state === 'void') return { ok: false, message: 'Invoice is already void.' };
          if (inv.paidMinor > 0) {
            return { ok: false, message: 'Cannot void an invoice with verified payments. Reverse payments first.' };
          }

          if (inv.totalMinor > 0) {
            const postings: BillingPosting[] = [
              ...(inv.rentMinor > 0 ? [{ account: 'Rent Revenue', debitMinor: inv.rentMinor, creditMinor: 0 }] : []),
              ...((inv.messMinor ?? 0) > 0
                ? [{ account: 'Mess Revenue', debitMinor: inv.messMinor ?? 0, creditMinor: 0 }]
                : []),
              ...(inv.fineMinor - inv.waivedMinor > 0
                ? [{ account: 'Fine Revenue', debitMinor: inv.fineMinor - inv.waivedMinor, creditMinor: 0 }]
                : []),
              { account: 'Accounts Receivable', debitMinor: 0, creditMinor: inv.totalMinor },
            ].filter((p) => p.debitMinor > 0 || p.creditMinor > 0);
            const totals = validateAndSumPostings(postings);
            tx.set(ledRef, {
              hostelId: hid,
              sourceType: 'reversal',
              sourceId: invoiceId,
              description: `Void invoice ${inv.period} (${cleanReason})`,
              currency: 'PKR',
              effectiveDate: todayIso,
              postings,
              totalDebitMinor: totals.totalDebitMinor,
              totalCreditMinor: totals.totalCreditMinor,
              actorUid: user.uid,
              createdAt: serverTimestamp(),
            });
          }

          const prevSum: LiveBillingSummary = sumSnap.exists()
            ? (sumSnap.data() as LiveBillingSummary)
            : {
                hostelId: hid,
                nextReceiptNumber: 1,
                totalInvoicedMinor: 0,
                totalCollectedMinor: 0,
                totalDepositHeldMinor: 0,
              };

          tx.update(invRef, {
            state: 'void',
            voidReason: cleanReason,
            updatedAt: serverTimestamp(),
          });
          tx.set(sumRef, {
            ...prevSum,
            hostelId: hid,
            totalInvoicedMinor: Math.max(0, prevSum.totalInvoicedMinor - inv.totalMinor),
            updatedAt: serverTimestamp(),
          });
          tx.set(audRef, {
            actorUid: user.uid,
            hostelId: hid,
            action: 'VOID_INVOICE',
            resourceRef: `invoices/${invoiceId}`,
            outcome: 'allowed',
            createdAt: serverTimestamp(),
          });
          return { ok: true, message: `Voided invoice ${inv.period} with compensating ledger reversal.` };
        });

        if (res.ok) {
          await loadBillingData();
          if (onRefreshParent) await onRefreshParent();
        }
        return res;
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `hostels/${hid}/invoices/${invoiceId}`);
      }
    },
    [user, activeHostel, loadBillingData, onRefreshParent],
  );

  const submitPaymentProof = useCallback(
    async (input: {
      invoiceId: string;
      method: BillingPaymentMethod;
      amountPkr: number;
      referenceKey: string;
      proofNote: string;
      uploadIntentId?: string;
    }): Promise<CommandResult> => {
      if (!user || !activeHostel) return { ok: false, message: 'Sign in first.' };
      const cleanRef = normalizePaymentReference(input.referenceKey);
      const amountMinor = Math.round(input.amountPkr) * 100;
      const proofNote = input.proofNote.trim().slice(0, 240);

      if (cleanRef.length < 3) {
        return { ok: false, message: 'Payment reference must be at least 3 alphanumeric characters.' };
      }
      if (amountMinor <= 0) return { ok: false, message: 'Payment amount must be greater than PKR 0.' };
      if (proofNote.length < 2) return { ok: false, message: 'Enter transfer proof note or bank details.' };

      const hid = activeHostel.id;
      const paymentId = makeId('pay');
      const invRef = doc(db, 'hostels', hid, 'invoices', input.invoiceId);
      const payRef = doc(db, 'hostels', hid, 'payments', paymentId);
      const lockRef = doc(db, 'hostels', hid, 'paymentRefs', cleanRef);
      const audRef = doc(db, 'hostels', hid, 'audit', makeId('aud'));

      try {
        const res = await runTransaction(db, async (tx) => {
          const [invSnap, lockSnap] = await Promise.all([tx.get(invRef), tx.get(lockRef)]);
          if (!invSnap.exists()) return { ok: false, message: 'Target invoice not found.' };
          const inv = invSnap.data() as LiveInvoice;
          if (inv.state === 'void') return { ok: false, message: 'Cannot pay a voided invoice.' };
          const remaining = inv.totalMinor - inv.paidMinor;
          if (amountMinor > remaining) {
            return {
              ok: false,
              message: `Overpayment blocked: amount exceeds remaining balance (PKR ${Math.round(remaining / 100)}).`,
            };
          }
          if (lockSnap.exists()) {
            return {
              ok: false,
              message: `Duplicate payment reference "${cleanRef}" blocked (idempotency lock).`,
            };
          }

          tx.set(payRef, {
            hostelId: hid,
            invoiceId: input.invoiceId,
            studentUid: inv.studentUid,
            studentDisplayName: inv.studentDisplayName,
            method: input.method,
            amountMinor,
            currency: 'PKR',
            referenceKey: cleanRef,
            proofNote,
            ...(input.uploadIntentId ? { uploadIntentId: input.uploadIntentId } : {}),
            state: 'submitted',
            submittedByUid: user.uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          tx.set(lockRef, {
            hostelId: hid,
            referenceKey: cleanRef,
            paymentId,
            invoiceId: input.invoiceId,
            studentUid: inv.studentUid,
            amountMinor,
            createdAt: serverTimestamp(),
          });
          tx.set(audRef, {
            actorUid: user.uid,
            hostelId: hid,
            action: 'SUBMIT_PAYMENT_PROOF',
            resourceRef: `payments/${paymentId}`,
            outcome: 'allowed',
            createdAt: serverTimestamp(),
          });
          return {
            ok: true,
            message: `Payment proof ${cleanRef} submitted for review. Invoice stays open until verified.`,
          };
        });

        if (res.ok) {
          await loadBillingData();
          if (onRefreshParent) await onRefreshParent();
        }
        return res;
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `hostels/${hid}/payments/${paymentId}`);
      }
    },
    [user, activeHostel, loadBillingData, onRefreshParent],
  );

  const verifyPayment = useCallback(
    async (paymentId: string): Promise<CommandResult> => {
      if (!user || !activeHostel) return { ok: false, message: 'Sign in first.' };
      const hid = activeHostel.id;
      const payRef = doc(db, 'hostels', hid, 'payments', paymentId);
      const sumRef = doc(db, 'hostels', hid, 'summaries', 'billing');
      const allocRef = doc(db, 'hostels', hid, 'paymentAllocations', makeId('alloc'));
      const receiptId = makeId('rcpt');
      const rcptRef = doc(db, 'hostels', hid, 'receipts', receiptId);
      const ledRef = doc(db, 'hostels', hid, 'ledger', makeId('led_pay'));
      const outRef = doc(db, 'hostels', hid, 'outbox', makeId('out'));
      const audRef = doc(db, 'hostels', hid, 'audit', makeId('aud'));
      const todayIso = getTodayKarachiIso();
      const year = Number(todayIso.slice(0, 4));

      try {
        const res = await runTransaction(db, async (tx) => {
          const [paySnap, sumSnap] = await Promise.all([tx.get(payRef), tx.get(sumRef)]);
          if (!paySnap.exists()) return { ok: false, message: 'Payment record not found.' };
          const pay = paySnap.data() as LivePayment;
          if (pay.state !== 'submitted' && pay.state !== 'under_review') {
            return { ok: false, message: `Payment already ${pay.state} (idempotent skip).` };
          }

          const invRef = doc(db, 'hostels', hid, 'invoices', pay.invoiceId);
          const mealOrderRef = pay.invoiceId.startsWith('meal_')
            ? doc(db, 'hostels', hid, 'mealOrders', pay.invoiceId)
            : null;
          const [invSnap, mealOrderSnap] = await Promise.all([
            tx.get(invRef),
            mealOrderRef ? tx.get(mealOrderRef) : Promise.resolve(null),
          ]);
          if (!invSnap.exists()) return { ok: false, message: 'Linked invoice not found.' };
          const inv = invSnap.data() as LiveInvoice;
          if (inv.state === 'void') return { ok: false, message: 'Linked invoice is void.' };

          const remaining = inv.totalMinor - inv.paidMinor;
          if (pay.amountMinor > remaining) {
            return {
              ok: false,
              message: `Overpayment blocked: payment PKR ${Math.round(pay.amountMinor / 100)} exceeds remaining balance PKR ${Math.round(remaining / 100)}.`,
            };
          }

          const prevSum: LiveBillingSummary = sumSnap.exists()
            ? (sumSnap.data() as LiveBillingSummary)
            : {
                hostelId: hid,
                nextReceiptNumber: 1,
                totalInvoicedMinor: inv.totalMinor,
                totalCollectedMinor: 0,
                totalDepositHeldMinor: 0,
              };

          const serial = buildReceiptSerial(year, prevSum.nextReceiptNumber);
          const newPaid = inv.paidMinor + pay.amountMinor;
          const newInvState = deriveInvoiceState(inv.totalMinor, newPaid, inv.state);

          const isFirstDailyMealSettlement = pay.invoiceId.startsWith('meal_') && inv.paidMinor === 0;
          const postings: BillingPosting[] = isFirstDailyMealSettlement
            ? [
                { account: 'Accounts Receivable', debitMinor: inv.totalMinor, creditMinor: 0 },
                { account: 'Mess Revenue', debitMinor: 0, creditMinor: inv.totalMinor },
                { account: 'Cash', debitMinor: pay.amountMinor, creditMinor: 0 },
                { account: 'Accounts Receivable', debitMinor: 0, creditMinor: pay.amountMinor },
              ]
            : [
                { account: 'Cash', debitMinor: pay.amountMinor, creditMinor: 0 },
                { account: 'Accounts Receivable', debitMinor: 0, creditMinor: pay.amountMinor },
              ];
          const totals = validateAndSumPostings(postings);

          tx.set(rcptRef, {
            hostelId: hid,
            paymentId,
            invoiceId: pay.invoiceId,
            studentUid: pay.studentUid,
            studentDisplayName: pay.studentDisplayName,
            serial,
            amountMinor: pay.amountMinor,
            currency: 'PKR',
            method: pay.method,
            documentState: 'issued',
            kind: 'payment_receipt',
            issuedByUid: user.uid,
            issuedAt: serverTimestamp(),
            createdAt: serverTimestamp(),
          });

          tx.set(allocRef, {
            hostelId: hid,
            paymentId,
            invoiceId: pay.invoiceId,
            studentUid: pay.studentUid,
            amountMinor: pay.amountMinor,
            kind: 'payment',
            actorUid: user.uid,
            createdAt: serverTimestamp(),
          });

          tx.update(payRef, {
            state: 'verified',
            verifiedByUid: user.uid,
            verifiedAt: serverTimestamp(),
            receiptId,
            receiptSerial: serial,
            updatedAt: serverTimestamp(),
          });

          tx.update(invRef, {
            paidMinor: newPaid,
            state: newInvState,
            updatedAt: serverTimestamp(),
          });

          if (
            mealOrderRef &&
            mealOrderSnap &&
            mealOrderSnap.exists() &&
            newInvState === 'paid' &&
            mealOrderSnap.data().state === 'awaiting_payment'
          ) {
            tx.update(mealOrderRef, {
              paymentVerified: true,
              state: 'ready',
              updatedAt: serverTimestamp(),
            });
          }

          tx.set(ledRef, {
            hostelId: hid,
            sourceType: 'payment',
            sourceId: paymentId,
            description: `Verified ${pay.method} (${serial}) · ${pay.studentDisplayName}`,
            currency: 'PKR',
            effectiveDate: todayIso,
            postings,
            totalDebitMinor: totals.totalDebitMinor,
            totalCreditMinor: totals.totalCreditMinor,
            actorUid: user.uid,
            createdAt: serverTimestamp(),
          });

          tx.set(outRef, {
            hostelId: hid,
            type: 'RECEIPT_READY',
            targetUid: pay.studentUid,
            resourceRef: `receipts/${receiptId}`,
            state: 'pending',
            attempts: 0,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });

          tx.set(sumRef, {
            hostelId: hid,
            nextReceiptNumber: prevSum.nextReceiptNumber + 1,
            totalInvoicedMinor: prevSum.totalInvoicedMinor,
            totalCollectedMinor: prevSum.totalCollectedMinor + pay.amountMinor,
            totalDepositHeldMinor: prevSum.totalDepositHeldMinor,
            updatedAt: serverTimestamp(),
          });

          tx.set(audRef, {
            actorUid: user.uid,
            hostelId: hid,
            action: 'VERIFY_PAYMENT',
            resourceRef: `payments/${paymentId} -> ${serial}`,
            outcome: 'allowed',
            createdAt: serverTimestamp(),
          });

          return {
            ok: true,
            message: `Payment verified! Receipt ${serial} issued, invoice marked ${newInvState}, and balanced ledger posted.`,
          };
        });

        if (res.ok) {
          await loadBillingData();
          if (onRefreshParent) await onRefreshParent();
        }
        return res;
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `hostels/${hid}/payments/${paymentId}`);
      }
    },
    [user, activeHostel, loadBillingData, onRefreshParent],
  );

  const rejectPayment = useCallback(
    async (paymentId: string, reason: string): Promise<CommandResult> => {
      if (!user || !activeHostel) return { ok: false, message: 'Sign in first.' };
      const cleanReason = reason.trim().slice(0, 200);
      if (cleanReason.length < 3) return { ok: false, message: 'Provide a rejection reason (min 3 chars).' };

      const hid = activeHostel.id;
      const payRef = doc(db, 'hostels', hid, 'payments', paymentId);
      const audRef = doc(db, 'hostels', hid, 'audit', makeId('aud'));
      try {
        const res = await runTransaction(db, async (tx) => {
          const snap = await tx.get(payRef);
          if (!snap.exists()) return { ok: false, message: 'Payment not found.' };
          const pay = snap.data() as LivePayment;
          if (pay.state !== 'submitted' && pay.state !== 'under_review') {
            return { ok: false, message: 'Only submitted payments can be rejected.' };
          }
          tx.update(payRef, {
            state: 'rejected',
            verifiedByUid: user.uid,
            verifiedAt: serverTimestamp(),
            rejectionReason: cleanReason,
            updatedAt: serverTimestamp(),
          });
          tx.set(audRef, {
            actorUid: user.uid,
            hostelId: hid,
            action: 'REJECT_PAYMENT',
            resourceRef: `payments/${paymentId}`,
            outcome: 'allowed',
            createdAt: serverTimestamp(),
          });
          return { ok: true, message: 'Payment proof rejected; invoice balance unchanged.' };
        });
        if (res.ok) {
          await loadBillingData();
          if (onRefreshParent) await onRefreshParent();
        }
        return res;
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `hostels/${hid}/payments/${paymentId}`);
      }
    },
    [user, activeHostel, loadBillingData, onRefreshParent],
  );

  const recordDirectPayment = useCallback(
    async (input: {
      invoiceId: string;
      method: BillingPaymentMethod;
      amountPkr: number;
      referenceKey: string;
      proofNote: string;
    }): Promise<CommandResult> => {
      if (!user || !activeHostel) return { ok: false, message: 'Sign in first.' };
      const cleanRef = normalizePaymentReference(input.referenceKey);
      const amountMinor = Math.round(input.amountPkr) * 100;
      const proofNote = input.proofNote.trim().slice(0, 240) || `Direct ${input.method} recorded at desk`;
      if (cleanRef.length < 3) return { ok: false, message: 'Reference key must be at least 3 chars.' };
      if (amountMinor <= 0) return { ok: false, message: 'Amount must be greater than PKR 0.' };

      const hid = activeHostel.id;
      const paymentId = makeId('pay');
      const receiptId = makeId('rcpt');
      const invRef = doc(db, 'hostels', hid, 'invoices', input.invoiceId);
      const payRef = doc(db, 'hostels', hid, 'payments', paymentId);
      const lockRef = doc(db, 'hostels', hid, 'paymentRefs', cleanRef);
      const rcptRef = doc(db, 'hostels', hid, 'receipts', receiptId);
      const allocRef = doc(db, 'hostels', hid, 'paymentAllocations', makeId('alloc'));
      const ledRef = doc(db, 'hostels', hid, 'ledger', makeId('led_pay'));
      const outRef = doc(db, 'hostels', hid, 'outbox', makeId('out'));
      const sumRef = doc(db, 'hostels', hid, 'summaries', 'billing');
      const audRef = doc(db, 'hostels', hid, 'audit', makeId('aud'));
      const todayIso = getTodayKarachiIso();
      const year = Number(todayIso.slice(0, 4));

      try {
        const res = await runTransaction(db, async (tx) => {
          const mealOrderRef = input.invoiceId.startsWith('meal_')
            ? doc(db, 'hostels', hid, 'mealOrders', input.invoiceId)
            : null;
          const [invSnap, lockSnap, sumSnap, mealOrderSnap] = await Promise.all([
            tx.get(invRef),
            tx.get(lockRef),
            tx.get(sumRef),
            mealOrderRef ? tx.get(mealOrderRef) : Promise.resolve(null),
          ]);
          if (!invSnap.exists()) return { ok: false, message: 'Invoice not found.' };
          const inv = invSnap.data() as LiveInvoice;
          if (inv.state === 'void') return { ok: false, message: 'Cannot pay voided invoice.' };
          if (lockSnap.exists()) {
            return { ok: false, message: `Duplicate reference "${cleanRef}" blocked.` };
          }
          const remaining = inv.totalMinor - inv.paidMinor;
          if (amountMinor > remaining) {
            return { ok: false, message: `Overpayment blocked: remaining balance is PKR ${Math.round(remaining / 100)}.` };
          }

          const prevSum: LiveBillingSummary = sumSnap.exists()
            ? (sumSnap.data() as LiveBillingSummary)
            : {
                hostelId: hid,
                nextReceiptNumber: 1,
                totalInvoicedMinor: inv.totalMinor,
                totalCollectedMinor: 0,
                totalDepositHeldMinor: 0,
              };
          const serial = buildReceiptSerial(year, prevSum.nextReceiptNumber);
          const newPaid = inv.paidMinor + amountMinor;
          const newState = deriveInvoiceState(inv.totalMinor, newPaid, inv.state);
          const isFirstDailyMealSettlement = input.invoiceId.startsWith('meal_') && inv.paidMinor === 0;
          const postings: BillingPosting[] = isFirstDailyMealSettlement
            ? [
                { account: 'Accounts Receivable', debitMinor: inv.totalMinor, creditMinor: 0 },
                { account: 'Mess Revenue', debitMinor: 0, creditMinor: inv.totalMinor },
                { account: 'Cash', debitMinor: amountMinor, creditMinor: 0 },
                { account: 'Accounts Receivable', debitMinor: 0, creditMinor: amountMinor },
              ]
            : [
                { account: 'Cash', debitMinor: amountMinor, creditMinor: 0 },
                { account: 'Accounts Receivable', debitMinor: 0, creditMinor: amountMinor },
              ];
          const totals = validateAndSumPostings(postings);

          tx.set(rcptRef, {
            hostelId: hid,
            paymentId,
            invoiceId: input.invoiceId,
            studentUid: inv.studentUid,
            studentDisplayName: inv.studentDisplayName,
            serial,
            amountMinor,
            currency: 'PKR',
            method: input.method,
            documentState: 'issued',
            kind: 'payment_receipt',
            issuedByUid: user.uid,
            issuedAt: serverTimestamp(),
            createdAt: serverTimestamp(),
          });

          tx.set(lockRef, {
            hostelId: hid,
            referenceKey: cleanRef,
            paymentId,
            invoiceId: input.invoiceId,
            studentUid: inv.studentUid,
            amountMinor,
            createdAt: serverTimestamp(),
          });

          tx.set(payRef, {
            hostelId: hid,
            invoiceId: input.invoiceId,
            studentUid: inv.studentUid,
            studentDisplayName: inv.studentDisplayName,
            method: input.method,
            amountMinor,
            currency: 'PKR',
            referenceKey: cleanRef,
            proofNote,
            state: 'verified',
            submittedByUid: user.uid,
            verifiedByUid: user.uid,
            verifiedAt: serverTimestamp(),
            receiptId,
            receiptSerial: serial,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });

          tx.set(allocRef, {
            hostelId: hid,
            paymentId,
            invoiceId: input.invoiceId,
            studentUid: inv.studentUid,
            amountMinor,
            kind: 'payment',
            actorUid: user.uid,
            createdAt: serverTimestamp(),
          });

          tx.update(invRef, {
            paidMinor: newPaid,
            state: newState,
            updatedAt: serverTimestamp(),
          });

          if (
            mealOrderRef &&
            mealOrderSnap &&
            mealOrderSnap.exists() &&
            newState === 'paid' &&
            mealOrderSnap.data().state === 'awaiting_payment'
          ) {
            tx.update(mealOrderRef, {
              paymentVerified: true,
              state: 'ready',
              updatedAt: serverTimestamp(),
            });
          }

          tx.set(ledRef, {
            hostelId: hid,
            sourceType: 'payment',
            sourceId: paymentId,
            description: `Direct ${input.method} (${serial}) · ${inv.studentDisplayName}`,
            currency: 'PKR',
            effectiveDate: todayIso,
            postings,
            totalDebitMinor: totals.totalDebitMinor,
            totalCreditMinor: totals.totalCreditMinor,
            actorUid: user.uid,
            createdAt: serverTimestamp(),
          });

          tx.set(outRef, {
            hostelId: hid,
            type: 'RECEIPT_READY',
            targetUid: inv.studentUid,
            resourceRef: `receipts/${receiptId}`,
            state: 'pending',
            attempts: 0,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });

          tx.set(sumRef, {
            hostelId: hid,
            nextReceiptNumber: prevSum.nextReceiptNumber + 1,
            totalInvoicedMinor: prevSum.totalInvoicedMinor,
            totalCollectedMinor: prevSum.totalCollectedMinor + amountMinor,
            totalDepositHeldMinor: prevSum.totalDepositHeldMinor,
            updatedAt: serverTimestamp(),
          });

          tx.set(audRef, {
            actorUid: user.uid,
            hostelId: hid,
            action: 'RECORD_DIRECT_PAYMENT',
            resourceRef: `payments/${paymentId} -> ${serial}`,
            outcome: 'allowed',
            createdAt: serverTimestamp(),
          });

          return { ok: true, message: `Recorded verified payment (${serial}) and balanced ledger entry.` };
        });

        if (res.ok) {
          await loadBillingData();
          if (onRefreshParent) await onRefreshParent();
        }
        return res;
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `hostels/${hid}/payments/${paymentId}`);
      }
    },
    [user, activeHostel, loadBillingData, onRefreshParent],
  );

  const reversePayment = useCallback(
    async (paymentId: string, reason: string): Promise<CommandResult> => {
      if (!user || !activeHostel) return { ok: false, message: 'Sign in first.' };
      const cleanReason = reason.trim().slice(0, 200) || 'Accountant reversal';

      const hid = activeHostel.id;
      const payRef = doc(db, 'hostels', hid, 'payments', paymentId);
      const sumRef = doc(db, 'hostels', hid, 'summaries', 'billing');
      const corrRcptId = makeId('rcpt_corr');
      const corrRcptRef = doc(db, 'hostels', hid, 'receipts', corrRcptId);
      const revAllocRef = doc(db, 'hostels', hid, 'paymentAllocations', makeId('alloc_rev'));
      const ledRef = doc(db, 'hostels', hid, 'ledger', makeId('led_rev'));
      const outRef = doc(db, 'hostels', hid, 'outbox', makeId('out'));
      const audRef = doc(db, 'hostels', hid, 'audit', makeId('aud'));
      const todayIso = getTodayKarachiIso();
      const year = Number(todayIso.slice(0, 4));

      try {
        const res = await runTransaction(db, async (tx) => {
          const [paySnap, sumSnap] = await Promise.all([tx.get(payRef), tx.get(sumRef)]);
          if (!paySnap.exists()) return { ok: false, message: 'Payment not found.' };
          const pay = paySnap.data() as LivePayment;
          if (pay.state !== 'verified') {
            return { ok: false, message: 'Only verified payments can be reversed.' };
          }

          const invRef = doc(db, 'hostels', hid, 'invoices', pay.invoiceId);
          const invSnap = await tx.get(invRef);
          if (!invSnap.exists()) return { ok: false, message: 'Linked invoice not found.' };
          const inv = invSnap.data() as LiveInvoice;

          let origRcptSnap = null;
          if (pay.receiptId) {
            origRcptSnap = await tx.get(doc(db, 'hostels', hid, 'receipts', pay.receiptId));
          }

          const prevSum: LiveBillingSummary = sumSnap.exists()
            ? (sumSnap.data() as LiveBillingSummary)
            : {
                hostelId: hid,
                nextReceiptNumber: 1,
                totalInvoicedMinor: inv.totalMinor,
                totalCollectedMinor: pay.amountMinor,
                totalDepositHeldMinor: 0,
              };

          const corrSerial = `${buildReceiptSerial(year, prevSum.nextReceiptNumber)}-CORR`;
          const newPaid = Math.max(0, inv.paidMinor - pay.amountMinor);
          const newInvState = deriveInvoiceState(inv.totalMinor, newPaid, inv.state);

          const postings: BillingPosting[] = [
            { account: 'Accounts Receivable', debitMinor: pay.amountMinor, creditMinor: 0 },
            { account: 'Cash', debitMinor: 0, creditMinor: pay.amountMinor },
          ];
          const totals = validateAndSumPostings(postings);

          tx.update(payRef, {
            state: 'reversed',
            reversedByUid: user.uid,
            reversedAt: serverTimestamp(),
            reversalReason: cleanReason,
            updatedAt: serverTimestamp(),
          });

          if (origRcptSnap && origRcptSnap.exists() && origRcptSnap.data().documentState === 'issued') {
            tx.update(origRcptSnap.ref, { documentState: 'superseded' });
          }

          tx.set(corrRcptRef, {
            hostelId: hid,
            paymentId,
            invoiceId: pay.invoiceId,
            studentUid: pay.studentUid,
            studentDisplayName: pay.studentDisplayName,
            serial: corrSerial,
            amountMinor: pay.amountMinor,
            currency: 'PKR',
            method: pay.method,
            documentState: 'issued',
            kind: 'correction_receipt',
            ...(pay.receiptId ? { correctionOfReceiptId: pay.receiptId } : {}),
            issuedByUid: user.uid,
            issuedAt: serverTimestamp(),
            createdAt: serverTimestamp(),
          });

          tx.set(revAllocRef, {
            hostelId: hid,
            paymentId,
            invoiceId: pay.invoiceId,
            studentUid: pay.studentUid,
            amountMinor: pay.amountMinor,
            kind: 'reversal',
            actorUid: user.uid,
            createdAt: serverTimestamp(),
          });

          tx.update(invRef, {
            paidMinor: newPaid,
            state: newInvState,
            updatedAt: serverTimestamp(),
          });

          tx.set(ledRef, {
            hostelId: hid,
            sourceType: 'reversal',
            sourceId: paymentId,
            description: `Reversal of ${pay.receiptSerial ?? pay.referenceKey}: ${cleanReason}`,
            currency: 'PKR',
            effectiveDate: todayIso,
            postings,
            totalDebitMinor: totals.totalDebitMinor,
            totalCreditMinor: totals.totalCreditMinor,
            actorUid: user.uid,
            createdAt: serverTimestamp(),
          });

          tx.set(outRef, {
            hostelId: hid,
            type: 'PAYMENT_REVERSED',
            targetUid: pay.studentUid,
            resourceRef: `receipts/${corrRcptId}`,
            state: 'pending',
            attempts: 0,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });

          tx.set(sumRef, {
            hostelId: hid,
            nextReceiptNumber: prevSum.nextReceiptNumber + 1,
            totalInvoicedMinor: prevSum.totalInvoicedMinor,
            totalCollectedMinor: Math.max(0, prevSum.totalCollectedMinor - pay.amountMinor),
            totalDepositHeldMinor: prevSum.totalDepositHeldMinor,
            updatedAt: serverTimestamp(),
          });

          tx.set(audRef, {
            actorUid: user.uid,
            hostelId: hid,
            action: 'REVERSE_PAYMENT',
            resourceRef: `payments/${paymentId} -> ${corrSerial}`,
            outcome: 'allowed',
            createdAt: serverTimestamp(),
          });

          return {
            ok: true,
            message: `Payment reversed with compensating ledger entry, correction receipt ${corrSerial}, and invoice balance reopened (${newInvState}).`,
          };
        });

        if (res.ok) {
          await loadBillingData();
          if (onRefreshParent) await onRefreshParent();
        }
        return res;
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `hostels/${hid}/payments/${paymentId}`);
      }
    },
    [user, activeHostel, loadBillingData, onRefreshParent],
  );

  const recordDepositReceipt = useCallback(
    async (input: {
      studentUid: string;
      studentDisplayName: string;
      requiredPkr?: number;
      amountPkr: number;
      reason?: string;
    }): Promise<CommandResult> => {
      if (!user || !activeHostel) return { ok: false, message: 'Sign in first.' };
      const amountMinor = Math.round(input.amountPkr) * 100;
      if (amountMinor <= 0) return { ok: false, message: 'Deposit receipt amount must be positive.' };

      const hid = activeHostel.id;
      const effectivePol = policy ?? { id: 'default', hostelId: hid, actorUid: user.uid, active: true, ...DEFAULT_POLICY_VALUES };
      const depRef = doc(db, 'hostels', hid, 'deposits', input.studentUid);
      const evtRef = doc(db, 'hostels', hid, 'depositEvents', makeId('depevt'));
      const ledId = makeId('led_dep');
      const ledRef = doc(db, 'hostels', hid, 'ledger', ledId);
      const sumRef = doc(db, 'hostels', hid, 'summaries', 'billing');
      const audRef = doc(db, 'hostels', hid, 'audit', makeId('aud'));
      const todayIso = getTodayKarachiIso();
      const reason = (input.reason || 'Security deposit received').trim().slice(0, 240);

      const postings: BillingPosting[] = [
        { account: 'Cash', debitMinor: amountMinor, creditMinor: 0 },
        { account: 'Deposit Liability', debitMinor: 0, creditMinor: amountMinor },
      ];
      const totals = validateAndSumPostings(postings);

      try {
        await runTransaction(db, async (tx) => {
          const [depSnap, sumSnap] = await Promise.all([tx.get(depRef), tx.get(sumRef)]);
          const prev = depSnap.exists() ? (depSnap.data() as LiveDepositAccount) : null;
          const requiredMinor =
            input.requiredPkr !== undefined
              ? Math.max(0, Math.round(input.requiredPkr) * 100)
              : prev?.requiredMinor ?? effectivePol.defaultDepositMinor;
          const receivedMinor = (prev?.receivedMinor ?? 0) + amountMinor;
          const deductedMinor = prev?.deductedMinor ?? 0;
          const refundedMinor = prev?.refundedMinor ?? 0;
          const heldMinor = receivedMinor - deductedMinor - refundedMinor;
          const state = deriveDepositState({
            requiredMinor,
            receivedMinor,
            deductedMinor,
            refundedMinor,
            disputed: prev?.state === 'disputed',
          });

          const payload = {
            hostelId: hid,
            uid: input.studentUid,
            studentDisplayName: input.studentDisplayName.slice(0, 100),
            requiredMinor,
            receivedMinor,
            heldMinor,
            deductedMinor,
            refundedMinor,
            state,
            updatedAt: serverTimestamp(),
          };
          if (depSnap.exists()) {
            tx.update(depRef, payload);
          } else {
            tx.set(depRef, { ...payload, createdAt: serverTimestamp() });
          }

          tx.set(evtRef, {
            hostelId: hid,
            studentUid: input.studentUid,
            kind: 'receipt',
            amountMinor,
            reason,
            ledgerEntryId: ledId,
            approvedByUid: user.uid,
            createdAt: serverTimestamp(),
          });

          tx.set(ledRef, {
            hostelId: hid,
            sourceType: 'deposit',
            sourceId: input.studentUid,
            description: `Security deposit held (${input.studentDisplayName})`,
            currency: 'PKR',
            effectiveDate: todayIso,
            postings,
            totalDebitMinor: totals.totalDebitMinor,
            totalCreditMinor: totals.totalCreditMinor,
            actorUid: user.uid,
            createdAt: serverTimestamp(),
          });

          const prevSum: LiveBillingSummary = sumSnap.exists()
            ? (sumSnap.data() as LiveBillingSummary)
            : {
                hostelId: hid,
                nextReceiptNumber: 1,
                totalInvoicedMinor: 0,
                totalCollectedMinor: 0,
                totalDepositHeldMinor: 0,
              };
          tx.set(sumRef, {
            ...prevSum,
            hostelId: hid,
            totalDepositHeldMinor: prevSum.totalDepositHeldMinor + amountMinor,
            updatedAt: serverTimestamp(),
          });

          tx.set(audRef, {
            actorUid: user.uid,
            hostelId: hid,
            action: 'DEPOSIT_RECEIPT',
            resourceRef: `deposits/${input.studentUid}`,
            outcome: 'allowed',
            createdAt: serverTimestamp(),
          });
        });

        await loadBillingData();
        if (onRefreshParent) await onRefreshParent();
        return {
          ok: true,
          message: `Security deposit PKR ${Math.round(amountMinor / 100)} recorded in Deposit Liability (not revenue).`,
        };
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `hostels/${hid}/deposits/${input.studentUid}`);
      }
    },
    [user, activeHostel, policy, loadBillingData, onRefreshParent],
  );

  const settleDeposit = useCallback(
    async (input: {
      studentUid: string;
      kind: 'deduction' | 'refund';
      amountPkr: number;
      reason: string;
      evidenceRef?: string;
    }): Promise<CommandResult> => {
      if (!user || !activeHostel) return { ok: false, message: 'Sign in first.' };
      const amountMinor = Math.round(input.amountPkr) * 100;
      const reason = input.reason.trim().slice(0, 240);
      const evidenceRef = input.evidenceRef?.trim().slice(0, 160);
      if (amountMinor <= 0) return { ok: false, message: 'Amount must be greater than PKR 0.' };
      if (reason.length < 3) return { ok: false, message: 'Provide a clear reason.' };
      if (input.kind === 'deduction' && (!evidenceRef || evidenceRef.length < 3)) {
        return { ok: false, message: 'Damage deduction requires an evidence reference / inspection note.' };
      }

      const hid = activeHostel.id;
      const depRef = doc(db, 'hostels', hid, 'deposits', input.studentUid);
      const evtRef = doc(db, 'hostels', hid, 'depositEvents', makeId('depevt'));
      const ledId = makeId('led_dep');
      const ledRef = doc(db, 'hostels', hid, 'ledger', ledId);
      const outRef = doc(db, 'hostels', hid, 'outbox', makeId('out'));
      const sumRef = doc(db, 'hostels', hid, 'summaries', 'billing');
      const audRef = doc(db, 'hostels', hid, 'audit', makeId('aud'));
      const todayIso = getTodayKarachiIso();

      const postings: BillingPosting[] =
        input.kind === 'refund'
          ? [
              { account: 'Deposit Liability', debitMinor: amountMinor, creditMinor: 0 },
              { account: 'Cash', debitMinor: 0, creditMinor: amountMinor },
            ]
          : [
              { account: 'Deposit Liability', debitMinor: amountMinor, creditMinor: 0 },
              { account: 'Damage Recovery', debitMinor: 0, creditMinor: amountMinor },
            ];
      const totals = validateAndSumPostings(postings);

      try {
        const res = await runTransaction(db, async (tx) => {
          const [depSnap, sumSnap] = await Promise.all([tx.get(depRef), tx.get(sumRef)]);
          if (!depSnap.exists()) return { ok: false, message: 'Deposit account not found.' };
          const dep = depSnap.data() as LiveDepositAccount;
          if (amountMinor > dep.heldMinor) {
            return {
              ok: false,
              message: `Amount exceeds held deposit liability (PKR ${Math.round(dep.heldMinor / 100)}).`,
            };
          }

          const deductedMinor = dep.deductedMinor + (input.kind === 'deduction' ? amountMinor : 0);
          const refundedMinor = dep.refundedMinor + (input.kind === 'refund' ? amountMinor : 0);
          const heldMinor = dep.receivedMinor - deductedMinor - refundedMinor;
          const state = deriveDepositState({
            requiredMinor: dep.requiredMinor,
            receivedMinor: dep.receivedMinor,
            deductedMinor,
            refundedMinor,
            disputed: false,
          });

          tx.update(depRef, {
            heldMinor,
            deductedMinor,
            refundedMinor,
            state,
            updatedAt: serverTimestamp(),
          });

          tx.set(evtRef, {
            hostelId: hid,
            studentUid: input.studentUid,
            kind: input.kind,
            amountMinor,
            reason,
            ...(evidenceRef ? { evidenceRef } : {}),
            ledgerEntryId: ledId,
            approvedByUid: user.uid,
            createdAt: serverTimestamp(),
          });

          tx.set(ledRef, {
            hostelId: hid,
            sourceType: 'deposit',
            sourceId: input.studentUid,
            description:
              input.kind === 'refund'
                ? `Deposit refund (${dep.studentDisplayName})`
                : `Approved deposit damage deduction (${dep.studentDisplayName})`,
            currency: 'PKR',
            effectiveDate: todayIso,
            postings,
            totalDebitMinor: totals.totalDebitMinor,
            totalCreditMinor: totals.totalCreditMinor,
            actorUid: user.uid,
            createdAt: serverTimestamp(),
          });

          tx.set(outRef, {
            hostelId: hid,
            type: 'DEPOSIT_SETTLED',
            targetUid: input.studentUid,
            resourceRef: `deposits/${input.studentUid}`,
            state: 'pending',
            attempts: 0,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });

          const prevSum: LiveBillingSummary = sumSnap.exists()
            ? (sumSnap.data() as LiveBillingSummary)
            : {
                hostelId: hid,
                nextReceiptNumber: 1,
                totalInvoicedMinor: 0,
                totalCollectedMinor: 0,
                totalDepositHeldMinor: dep.heldMinor,
              };
          tx.set(sumRef, {
            ...prevSum,
            hostelId: hid,
            totalDepositHeldMinor: Math.max(0, prevSum.totalDepositHeldMinor - amountMinor),
            updatedAt: serverTimestamp(),
          });

          tx.set(audRef, {
            actorUid: user.uid,
            hostelId: hid,
            action: input.kind === 'refund' ? 'DEPOSIT_REFUND' : 'DEPOSIT_DEDUCTION',
            resourceRef: `deposits/${input.studentUid}`,
            outcome: 'allowed',
            createdAt: serverTimestamp(),
          });

          return {
            ok: true,
            message:
              input.kind === 'refund'
                ? `Refunded PKR ${Math.round(amountMinor / 100)} from Deposit Liability.`
                : `Approved PKR ${Math.round(amountMinor / 100)} damage deduction from Deposit Liability.`,
          };
        });

        if (res.ok) {
          await loadBillingData();
          if (onRefreshParent) await onRefreshParent();
        }
        return res;
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `hostels/${hid}/deposits/${input.studentUid}`);
      }
    },
    [user, activeHostel, loadBillingData, onRefreshParent],
  );

  const disputeDeposit = useCallback(
    async (note: string): Promise<CommandResult> => {
      if (!user || !activeHostel) return { ok: false, message: 'Sign in first.' };
      const cleanNote = note.trim().slice(0, 240);
      if (cleanNote.length < 4) return { ok: false, message: 'Enter dispute details (min 4 characters).' };

      const hid = activeHostel.id;
      const depRef = doc(db, 'hostels', hid, 'deposits', user.uid);
      const evtRef = doc(db, 'hostels', hid, 'depositEvents', makeId('depevt'));
      const audRef = doc(db, 'hostels', hid, 'audit', makeId('aud'));
      try {
        const res = await runTransaction(db, async (tx) => {
          const depSnap = await tx.get(depRef);
          if (!depSnap.exists()) return { ok: false, message: 'Deposit account not found.' };
          const dep = depSnap.data() as LiveDepositAccount;
          if (dep.deductedMinor <= 0) {
            return { ok: false, message: 'Disputes apply only when a deduction has been posted.' };
          }
          tx.update(depRef, {
            state: 'disputed',
            disputeNote: cleanNote,
            updatedAt: serverTimestamp(),
          });
          tx.set(evtRef, {
            hostelId: hid,
            studentUid: user.uid,
            kind: 'dispute',
            amountMinor: 0,
            reason: cleanNote,
            approvedByUid: user.uid,
            createdAt: serverTimestamp(),
          });
          tx.set(audRef, {
            actorUid: user.uid,
            hostelId: hid,
            action: 'DISPUTE_DEPOSIT_DEDUCTION',
            resourceRef: `deposits/${user.uid}`,
            outcome: 'allowed',
            createdAt: serverTimestamp(),
          });
          return { ok: true, message: 'Deposit deduction dispute submitted to hostel owner.' };
        });
        if (res.ok) {
          await loadBillingData();
          if (onRefreshParent) await onRefreshParent();
        }
        return res;
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `hostels/${hid}/deposits/${user.uid}`);
      }
    },
    [user, activeHostel, loadBillingData, onRefreshParent],
  );

  return {
    loadingBilling,
    canManageFinance,
    canReadBilling,
    policy,
    invoices,
    payments,
    receipts,
    deposits,
    depositEvents,
    ledger,
    outbox,
    billingSummary,
    loadBillingData,
    saveBillingPolicy,
    generateMonthlyInvoices,
    applyFineToInvoice,
    waiveInvoiceFine,
    voidInvoice,
    submitPaymentProof,
    verifyPayment,
    rejectPayment,
    recordDirectPayment,
    reversePayment,
    recordDepositReceipt,
    settleDeposit,
    disputeDeposit,
  };
}
