import { useCallback, useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import {
  collection,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  Timestamp,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  BillingPosting,
  getTodayKarachiIso,
  isValidPeriod,
  normalizePaymentReference,
  validateAndSumPostings,
} from '../utils/billingMath';
import {
  buildFinanceExportCsv,
  computeFinanceReportFromLedger,
  reconcileRegisterVsLedger,
} from '../utils/financeMath';
import { CommandResult } from './useMaskanStore';
import { LiveHostel } from './usePhase1Firebase';
import { LiveLedgerEntry } from './usePhase4Billing';

export type StaffJobRole =
  | 'manager'
  | 'accountant'
  | 'gate_staff'
  | 'mess_staff'
  | 'cleaning_staff'
  | 'maintenance';

export type ExpenseCategory =
  | 'utilities'
  | 'maintenance'
  | 'mess_supplies'
  | 'cleaning'
  | 'security'
  | 'other';

export interface LiveStaffMember {
  id: string;
  hostelId: string;
  uid?: string;
  displayName: string;
  jobRole: StaffJobRole;
  salaryMinor: number;
  schedule: 'monthly' | 'biweekly';
  delegatedPermissions: string[];
  startDate: string;
  endDate?: string;
  status: 'active' | 'terminated';
  actorUid: string;
  createdAt?: Timestamp;
}

export interface LiveStaffPrivate {
  id: string;
  hostelId: string;
  staffId: string;
  uid?: string;
  phone: string;
  cnicMasked: string;
  bankIbanMasked?: string;
  address?: string;
}

export interface LivePayrollRun {
  id: string;
  hostelId: string;
  staffId: string;
  staffUid?: string;
  staffName: string;
  jobRole: string;
  period: string;
  salaryMinor: number;
  state: 'draft' | 'approved' | 'rejected' | 'paid' | 'reversed';
  payoutRef?: string;
  payoutMethod?: 'cash' | 'bank_transfer_manual';
  approvedByUid?: string;
  paidByUid?: string;
  ledgerAccrualId?: string;
  ledgerPayoutId?: string;
  rejectionReason?: string;
  createdAt?: Timestamp;
}

export interface LiveExpenseRecord {
  id: string;
  hostelId: string;
  category: ExpenseCategory;
  vendor: string;
  description: string;
  incurredDate: string;
  amountMinor: number;
  proofNote: string;
  referenceKey: string;
  state: 'approved' | 'reversed';
  ledgerEntryId: string;
  reversalLedgerId?: string;
  reversalReason?: string;
  actorUid: string;
  createdAt?: Timestamp;
}

export interface LiveFinanceReportSnapshot {
  id: string;
  hostelId: string;
  period: string;
  accrualRevenueMinor: number;
  accrualExpenseMinor: number;
  operatingProfitMinor: number;
  cashInflowMinor: number;
  cashOutflowMinor: number;
  cashNetFlowMinor: number;
  receivableMinor: number;
  depositLiabilityMinor: number;
  registerCashMinor: number;
  discrepancyMinor: number;
  reconciliationState: 'matched' | 'discrepancy';
  computedAt?: Timestamp;
}

export interface LivePlatformAccessGrant {
  id: string;
  caseId: string;
  targetHostelId: string;
  purpose: string;
  requestedByUid: string;
  approvedByUid?: string;
  status: 'pending_approval' | 'active' | 'revoked';
  expiresAtIso: string;
  createdAt?: Timestamp;
}

interface UsePhase7FinanceParams {
  authReady: boolean;
  user: User | null;
  activeHostel: LiveHostel | null;
  canReviewActiveHostel: boolean;
  isPlatformAdmin: boolean;
  ownMemberRole: string;
  ownMemberStatus: string;
  ledger: LiveLedgerEntry[];
  onRefreshParent?: () => Promise<void>;
}

function makeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 7);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

export function usePhase7Finance({
  authReady,
  user,
  activeHostel,
  canReviewActiveHostel,
  isPlatformAdmin,
  ownMemberRole,
  ownMemberStatus,
  ledger,
  onRefreshParent,
}: UsePhase7FinanceParams) {
  const [loadingPhase7, setLoadingPhase7] = useState(false);
  const [staffList, setStaffList] = useState<LiveStaffMember[]>([]);
  const [staffPrivateMap, setStaffPrivateMap] = useState<Record<string, LiveStaffPrivate>>({});
  const [payrollRuns, setPayrollRuns] = useState<LivePayrollRun[]>([]);
  const [expenses, setExpenses] = useState<LiveExpenseRecord[]>([]);
  const [reports, setReports] = useState<LiveFinanceReportSnapshot[]>([]);
  const [platformGrants, setPlatformGrants] = useState<LivePlatformAccessGrant[]>([]);

  const isOwnerOrReviewer = Boolean(
    authReady && user && activeHostel && (canReviewActiveHostel || activeHostel.ownerUid === user.uid),
  );
  const isFinance = Boolean(
    authReady &&
      user &&
      activeHostel &&
      (isOwnerOrReviewer || (ownMemberStatus === 'active' && ownMemberRole === 'accountant')),
  );
  const canReadOwnPayslips = Boolean(
    authReady && user && activeHostel && ownMemberStatus === 'active' && !isFinance,
  );

  const loadPhase7Data = useCallback(async () => {
    if (!authReady || !user) {
      setStaffList([]);
      setStaffPrivateMap({});
      setPayrollRuns([]);
      setExpenses([]);
      setReports([]);
      setPlatformGrants([]);
      return;
    }

    setLoadingPhase7(true);
    try {
      if (isPlatformAdmin) {
        try {
          const gSnap = await getDocs(
            query(collection(db, 'platformAccessGrants'), orderBy('createdAt', 'desc'), limit(30)),
          );
          setPlatformGrants(
            gSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<LivePlatformAccessGrant, 'id'>) })),
          );
        } catch (err) {
          handleFirestoreError(err, OperationType.LIST, 'platformAccessGrants');
        }
      } else {
        setPlatformGrants([]);
      }

      if (!activeHostel) {
        setStaffList([]);
        setStaffPrivateMap({});
        setPayrollRuns([]);
        setExpenses([]);
        setReports([]);
        return;
      }

      const hid = activeHostel.id;
      if (isFinance) {
        try {
          const [stSnap, paySnap, expSnap, repSnap] = await Promise.all([
            getDocs(query(collection(db, `hostels/${hid}/staff`), limit(60))),
            getDocs(
              query(collection(db, `hostels/${hid}/payroll`), orderBy('createdAt', 'desc'), limit(80)),
            ),
            getDocs(
              query(collection(db, `hostels/${hid}/expenses`), orderBy('createdAt', 'desc'), limit(60)),
            ),
            getDocs(query(collection(db, `hostels/${hid}/financeReports`), limit(20))),
          ]);

          setStaffList(
            stSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<LiveStaffMember, 'id'>) })),
          );
          setPayrollRuns(
            paySnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<LivePayrollRun, 'id'>) })),
          );
          setExpenses(
            expSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<LiveExpenseRecord, 'id'>) })),
          );
          setReports(
            repSnap.docs.map((d) => ({
              id: d.id,
              ...(d.data() as Omit<LiveFinanceReportSnapshot, 'id'>),
            })),
          );

          if (isOwnerOrReviewer) {
            const privSnap = await getDocs(query(collection(db, `hostels/${hid}/staffPrivate`), limit(60)));
            const pMap: Record<string, LiveStaffPrivate> = {};
            for (const d of privSnap.docs) {
              const item = { id: d.id, ...(d.data() as Omit<LiveStaffPrivate, 'id'>) };
              pMap[item.staffId] = item;
            }
            setStaffPrivateMap(pMap);
          } else {
            setStaffPrivateMap({});
          }
        } catch (err) {
          handleFirestoreError(err, OperationType.LIST, `hostels/${hid}/payroll`);
        }
      } else if (canReadOwnPayslips) {
        try {
          const [ownStSnap, ownPaySnap] = await Promise.all([
            getDocs(query(collection(db, `hostels/${hid}/staff`), where('uid', '==', user.uid), limit(5))),
            getDocs(
              query(collection(db, `hostels/${hid}/payroll`), where('staffUid', '==', user.uid), limit(24)),
            ),
          ]);
          setStaffList(
            ownStSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<LiveStaffMember, 'id'>) })),
          );
          setPayrollRuns(
            ownPaySnap.docs
              .map((d) => ({ id: d.id, ...(d.data() as Omit<LivePayrollRun, 'id'>) }))
              .sort((a, b) => b.period.localeCompare(a.period)),
          );
          setStaffPrivateMap({});
          setExpenses([]);
          setReports([]);
        } catch (err) {
          handleFirestoreError(err, OperationType.GET, `hostels/${hid}/payroll`);
        }
      } else {
        setStaffList([]);
        setStaffPrivateMap({});
        setPayrollRuns([]);
        setExpenses([]);
        setReports([]);
      }
    } finally {
      setLoadingPhase7(false);
    }
  }, [authReady, user, activeHostel, isPlatformAdmin, isFinance, isOwnerOrReviewer, canReadOwnPayslips]);

  useEffect(() => {
    void loadPhase7Data();
  }, [loadPhase7Data]);

  const createStaff = useCallback(
    async (input: {
      uid?: string;
      displayName: string;
      jobRole: StaffJobRole;
      salaryPkr: number;
      schedule: 'monthly' | 'biweekly';
      delegatedPermissions: string[];
      startDate: string;
      phone: string;
      cnicMasked: string;
      bankIbanMasked?: string;
      address?: string;
    }): Promise<CommandResult> => {
      if (!user || !activeHostel) return { ok: false, message: 'Sign in first.' };
      const displayName = input.displayName.trim().slice(0, 100);
      const salaryMinor = Math.round(input.salaryPkr) * 100;
      const phone = input.phone.trim().slice(0, 20);
      const cnicMasked = input.cnicMasked.trim().slice(0, 24);
      if (displayName.length < 2) return { ok: false, message: 'Staff name is required.' };
      if (salaryMinor < 0) return { ok: false, message: 'Salary must be non-negative.' };
      if (phone.length < 7 || cnicMasked.length < 5) {
        return { ok: false, message: 'Staff contact phone and masked CNIC are required.' };
      }

      const hid = activeHostel.id;
      const staffId = makeId('stf');
      const cleanUid = input.uid?.trim() || undefined;

      try {
        const batch = writeBatch(db);
        batch.set(doc(db, 'hostels', hid, 'staff', staffId), {
          hostelId: hid,
          ...(cleanUid ? { uid: cleanUid } : {}),
          displayName,
          jobRole: input.jobRole,
          salaryMinor,
          schedule: input.schedule,
          delegatedPermissions: input.delegatedPermissions.slice(0, 10),
          startDate: input.startDate || getTodayKarachiIso(),
          status: 'active',
          actorUid: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        batch.set(doc(db, 'hostels', hid, 'staffPrivate', staffId), {
          hostelId: hid,
          staffId,
          ...(cleanUid ? { uid: cleanUid } : {}),
          phone,
          cnicMasked,
          ...(input.bankIbanMasked?.trim() ? { bankIbanMasked: input.bankIbanMasked.trim().slice(0, 40) } : {}),
          ...(input.address?.trim() ? { address: input.address.trim().slice(0, 240) } : {}),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        batch.set(doc(db, 'hostels', hid, 'audit', makeId('aud')), {
          actorUid: user.uid,
          hostelId: hid,
          action: 'CREATE_STAFF',
          resourceRef: `staff/${staffId}`,
          outcome: 'allowed',
          createdAt: serverTimestamp(),
        });
        await batch.commit();
        await loadPhase7Data();
        return { ok: true, message: `Added staff member ${displayName} (${input.jobRole}).` };
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `hostels/${hid}/staff/${staffId}`);
      }
    },
    [user, activeHostel, loadPhase7Data],
  );

  const terminateStaff = useCallback(
    async (staffId: string): Promise<CommandResult> => {
      if (!user || !activeHostel) return { ok: false, message: 'Sign in first.' };
      const hid = activeHostel.id;
      const stRef = doc(db, 'hostels', hid, 'staff', staffId);
      const todayIso = getTodayKarachiIso();

      try {
        const res = await runTransaction(db, async (tx) => {
          const stSnap = await tx.get(stRef);
          if (!stSnap.exists()) return { ok: false, message: 'Staff record not found.' };
          const st = stSnap.data() as LiveStaffMember;
          if (st.status === 'terminated') {
            return { ok: false, message: `${st.displayName} is already terminated.` };
          }

          let memSnap = null;
          let refSnap = null;
          if (st.uid) {
            memSnap = await tx.get(doc(db, 'hostels', hid, 'members', st.uid));
            refSnap = await tx.get(doc(db, 'userHostels', st.uid, 'refs', hid));
          }

          tx.update(stRef, {
            status: 'terminated',
            endDate: todayIso,
            actorUid: user.uid,
            updatedAt: serverTimestamp(),
          });

          if (st.uid && memSnap && memSnap.exists()) {
            tx.update(memSnap.ref, { status: 'left', updatedAt: serverTimestamp() });
          }
          if (st.uid && refSnap && refSnap.exists()) {
            tx.update(refSnap.ref, { status: 'left', updatedAt: serverTimestamp() });
          }

          tx.set(doc(db, 'hostels', hid, 'audit', makeId('aud')), {
            actorUid: user.uid,
            hostelId: hid,
            action: 'TERMINATE_STAFF_REVOKE_ACCESS',
            resourceRef: `staff/${staffId}`,
            outcome: 'allowed',
            createdAt: serverTimestamp(),
          });

          return {
            ok: true,
            message: `Terminated ${st.displayName} and revoked hostel access.`,
          };
        });
        if (res.ok) {
          await loadPhase7Data();
          if (onRefreshParent) await onRefreshParent();
        }
        return res;
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `hostels/${hid}/staff/${staffId}`);
      }
    },
    [user, activeHostel, loadPhase7Data, onRefreshParent],
  );

  const createPayrollRun = useCallback(
    async (period: string): Promise<CommandResult> => {
      if (!user || !activeHostel) return { ok: false, message: 'Sign in first.' };
      if (!isValidPeriod(period)) return { ok: false, message: 'Enter valid YYYY-MM period.' };
      const activeStaff = staffList.filter((s) => s.status === 'active' && s.salaryMinor > 0);
      if (activeStaff.length === 0) {
        return { ok: false, message: 'No active salaried staff found. Add staff first.' };
      }

      const hid = activeHostel.id;
      let created = 0;
      let skipped = 0;

      for (const st of activeStaff) {
        const payrollId = `${st.id}_${period}`;
        const payRef = doc(db, 'hostels', hid, 'payroll', payrollId);
        try {
          const outcome = await runTransaction(db, async (tx) => {
            const snap = await tx.get(payRef);
            if (snap.exists()) return 'skipped';
            tx.set(payRef, {
              hostelId: hid,
              staffId: st.id,
              ...(st.uid ? { staffUid: st.uid } : {}),
              staffName: st.displayName,
              jobRole: st.jobRole,
              period,
              salaryMinor: st.salaryMinor,
              state: 'draft',
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
            tx.set(doc(db, 'hostels', hid, 'audit', makeId('aud')), {
              actorUid: user.uid,
              hostelId: hid,
              action: 'CREATE_PAYROLL_RUN',
              resourceRef: `payroll/${payrollId}`,
              outcome: 'allowed',
              createdAt: serverTimestamp(),
            });
            return 'created';
          });
          if (outcome === 'created') created += 1;
          else skipped += 1;
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, `hostels/${hid}/payroll/${payrollId}`);
        }
      }

      await loadPhase7Data();
      return {
        ok: true,
        message:
          created > 0
            ? `Created ${created} payroll obligation(s) for ${period} (${skipped} already existed).`
            : `All ${skipped} active staff already have ${period} payroll obligations (1 per employee-period lock).`,
      };
    },
    [user, activeHostel, staffList, loadPhase7Data],
  );

  const approvePayroll = useCallback(
    async (
      payrollId: string,
      decision: 'approved' | 'rejected',
      rejectionReason?: string,
    ): Promise<CommandResult> => {
      if (!user || !activeHostel) return { ok: false, message: 'Sign in first.' };
      const hid = activeHostel.id;
      const payRef = doc(db, 'hostels', hid, 'payroll', payrollId);
      const ledId = makeId('led_sal');
      const ledRef = doc(db, 'hostels', hid, 'ledger', ledId);
      const todayIso = getTodayKarachiIso();

      try {
        const res = await runTransaction(db, async (tx) => {
          const snap = await tx.get(payRef);
          if (!snap.exists()) return { ok: false, message: 'Payroll record not found.' };
          const p = snap.data() as LivePayrollRun;
          if (p.state !== 'draft') {
            return { ok: false, message: `Payroll already ${p.state}.` };
          }

          if (decision === 'rejected') {
            tx.update(payRef, {
              state: 'rejected',
              approvedByUid: user.uid,
              rejectionReason: (rejectionReason || 'Rejected during owner review').trim().slice(0, 200),
              updatedAt: serverTimestamp(),
            });
          } else {
            const postings: BillingPosting[] = [
              { account: 'Salary Expense', debitMinor: p.salaryMinor, creditMinor: 0 },
              { account: 'Payroll Payable', debitMinor: 0, creditMinor: p.salaryMinor },
            ];
            const totals = validateAndSumPostings(postings);
            tx.set(ledRef, {
              hostelId: hid,
              sourceType: 'payroll',
              sourceId: payrollId,
              description: `Approved salary ${p.period} (${p.staffName})`,
              currency: 'PKR',
              effectiveDate: todayIso,
              postings,
              totalDebitMinor: totals.totalDebitMinor,
              totalCreditMinor: totals.totalCreditMinor,
              actorUid: user.uid,
              createdAt: serverTimestamp(),
            });
            tx.update(payRef, {
              state: 'approved',
              approvedByUid: user.uid,
              ledgerAccrualId: ledId,
              updatedAt: serverTimestamp(),
            });
          }

          tx.set(doc(db, 'hostels', hid, 'audit', makeId('aud')), {
            actorUid: user.uid,
            hostelId: hid,
            action: `PAYROLL_${decision.toUpperCase()}`,
            resourceRef: `payroll/${payrollId}`,
            outcome: 'allowed',
            createdAt: serverTimestamp(),
          });

          return {
            ok: true,
            message:
              decision === 'approved'
                ? `Approved payroll for ${p.staffName} and posted Salary Expense -> Payroll Payable.`
                : `Rejected payroll for ${p.staffName}.`,
          };
        });
        if (res.ok) {
          await loadPhase7Data();
          if (onRefreshParent) await onRefreshParent();
        }
        return res;
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `hostels/${hid}/payroll/${payrollId}`);
      }
    },
    [user, activeHostel, loadPhase7Data, onRefreshParent],
  );

  const recordSalaryPayout = useCallback(
    async (
      payrollId: string,
      payoutMethod: 'cash' | 'bank_transfer_manual',
      rawRef: string,
    ): Promise<CommandResult> => {
      if (!user || !activeHostel) return { ok: false, message: 'Sign in first.' };
      const cleanRef = normalizePaymentReference(rawRef);
      if (cleanRef.length < 3) return { ok: false, message: 'Enter unique payout reference (min 3 chars).' };
      if (payrollRuns.some((r) => r.payoutRef === cleanRef && r.state === 'paid')) {
        return { ok: false, message: `Duplicate payout reference "${cleanRef}" blocked.` };
      }

      const hid = activeHostel.id;
      const payRef = doc(db, 'hostels', hid, 'payroll', payrollId);
      const ledId = makeId('led_payout');
      const ledRef = doc(db, 'hostels', hid, 'ledger', ledId);
      const todayIso = getTodayKarachiIso();

      try {
        const res = await runTransaction(db, async (tx) => {
          const snap = await tx.get(payRef);
          if (!snap.exists()) return { ok: false, message: 'Payroll record not found.' };
          const p = snap.data() as LivePayrollRun;
          if (p.state !== 'approved') {
            return {
              ok: false,
              message:
                p.state === 'paid'
                  ? 'Salary already paid (duplicate payout blocked).'
                  : `Payroll must be approved first (current: ${p.state}).`,
            };
          }

          const postings: BillingPosting[] = [
            { account: 'Payroll Payable', debitMinor: p.salaryMinor, creditMinor: 0 },
            { account: 'Cash', debitMinor: 0, creditMinor: p.salaryMinor },
          ];
          const totals = validateAndSumPostings(postings);

          tx.set(ledRef, {
            hostelId: hid,
            sourceType: 'payroll',
            sourceId: payrollId,
            description: `Manual salary payout ${p.period} (${p.staffName} · ${cleanRef})`,
            currency: 'PKR',
            effectiveDate: todayIso,
            postings,
            totalDebitMinor: totals.totalDebitMinor,
            totalCreditMinor: totals.totalCreditMinor,
            actorUid: user.uid,
            createdAt: serverTimestamp(),
          });

          tx.update(payRef, {
            state: 'paid',
            paidByUid: user.uid,
            payoutMethod,
            payoutRef: cleanRef,
            ledgerPayoutId: ledId,
            updatedAt: serverTimestamp(),
          });

          tx.set(doc(db, 'hostels', hid, 'audit', makeId('aud')), {
            actorUid: user.uid,
            hostelId: hid,
            action: 'RECORD_SALARY_PAYOUT',
            resourceRef: `payroll/${payrollId} (${cleanRef})`,
            outcome: 'allowed',
            createdAt: serverTimestamp(),
          });

          return {
            ok: true,
            message: `Recorded manual salary payout (${cleanRef}); Payroll Payable cleared against Cash (no double expense).`,
          };
        });
        if (res.ok) {
          await loadPhase7Data();
          if (onRefreshParent) await onRefreshParent();
        }
        return res;
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `hostels/${hid}/payroll/${payrollId}`);
      }
    },
    [user, activeHostel, payrollRuns, loadPhase7Data, onRefreshParent],
  );

  const recordExpense = useCallback(
    async (input: {
      category: ExpenseCategory;
      vendor: string;
      description: string;
      incurredDate: string;
      amountPkr: number;
      proofNote: string;
      referenceKey: string;
    }): Promise<CommandResult> => {
      if (!user || !activeHostel) return { ok: false, message: 'Sign in first.' };
      const vendor = input.vendor.trim().slice(0, 100);
      const description = input.description.trim().slice(0, 200);
      const proofNote = input.proofNote.trim().slice(0, 200) || 'Manual voucher recorded';
      const cleanRef = normalizePaymentReference(input.referenceKey);
      const amountMinor = Math.round(input.amountPkr) * 100;

      if (vendor.length < 2 || description.length < 2) {
        return { ok: false, message: 'Vendor and description are required.' };
      }
      if (cleanRef.length < 3) return { ok: false, message: 'Reference key must be at least 3 chars.' };
      if (amountMinor <= 0) return { ok: false, message: 'Expense amount must be positive.' };
      if (expenses.some((e) => e.referenceKey === cleanRef && e.state !== 'reversed')) {
        return { ok: false, message: `Duplicate expense reference "${cleanRef}" blocked.` };
      }

      const hid = activeHostel.id;
      const expenseId = makeId('exp');
      const ledId = makeId('led_exp');
      const postings: BillingPosting[] = [
        { account: 'Operating Expense', debitMinor: amountMinor, creditMinor: 0 },
        { account: 'Cash', debitMinor: 0, creditMinor: amountMinor },
      ];
      const totals = validateAndSumPostings(postings);
      const incurredDate = input.incurredDate || getTodayKarachiIso();

      try {
        const batch = writeBatch(db);
        batch.set(doc(db, 'hostels', hid, 'ledger', ledId), {
          hostelId: hid,
          sourceType: 'expense',
          sourceId: expenseId,
          description: `${input.category}: ${vendor} (${description})`.slice(0, 200),
          currency: 'PKR',
          effectiveDate: incurredDate,
          postings,
          totalDebitMinor: totals.totalDebitMinor,
          totalCreditMinor: totals.totalCreditMinor,
          actorUid: user.uid,
          createdAt: serverTimestamp(),
        });
        batch.set(doc(db, 'hostels', hid, 'expenses', expenseId), {
          hostelId: hid,
          category: input.category,
          vendor,
          description,
          incurredDate,
          amountMinor,
          proofNote,
          referenceKey: cleanRef,
          state: 'approved',
          ledgerEntryId: ledId,
          actorUid: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        batch.set(doc(db, 'hostels', hid, 'audit', makeId('aud')), {
          actorUid: user.uid,
          hostelId: hid,
          action: 'RECORD_EXPENSE',
          resourceRef: `expenses/${expenseId}`,
          outcome: 'allowed',
          createdAt: serverTimestamp(),
        });
        await batch.commit();
        await loadPhase7Data();
        if (onRefreshParent) await onRefreshParent();
        return {
          ok: true,
          message: `Recorded expense PKR ${Math.round(amountMinor / 100)} (${input.category}) and balanced ledger entry.`,
        };
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `hostels/${hid}/expenses/${expenseId}`);
      }
    },
    [user, activeHostel, expenses, loadPhase7Data, onRefreshParent],
  );

  const reverseExpense = useCallback(
    async (expenseId: string, reason: string): Promise<CommandResult> => {
      if (!user || !activeHostel) return { ok: false, message: 'Sign in first.' };
      const cleanReason = reason.trim().slice(0, 200) || 'Expense correction';
      const hid = activeHostel.id;
      const expRef = doc(db, 'hostels', hid, 'expenses', expenseId);
      const revLedId = makeId('led_exprev');
      const revLedRef = doc(db, 'hostels', hid, 'ledger', revLedId);
      const todayIso = getTodayKarachiIso();

      try {
        const res = await runTransaction(db, async (tx) => {
          const snap = await tx.get(expRef);
          if (!snap.exists()) return { ok: false, message: 'Expense not found.' };
          const exp = snap.data() as LiveExpenseRecord;
          if (exp.state === 'reversed') return { ok: false, message: 'Expense already reversed.' };

          const postings: BillingPosting[] = [
            { account: 'Cash', debitMinor: exp.amountMinor, creditMinor: 0 },
            { account: 'Operating Expense', debitMinor: 0, creditMinor: exp.amountMinor },
          ];
          const totals = validateAndSumPostings(postings);

          tx.set(revLedRef, {
            hostelId: hid,
            sourceType: 'reversal',
            sourceId: expenseId,
            description: `Reversal of expense ${exp.referenceKey}: ${cleanReason}`.slice(0, 200),
            currency: 'PKR',
            effectiveDate: todayIso,
            postings,
            totalDebitMinor: totals.totalDebitMinor,
            totalCreditMinor: totals.totalCreditMinor,
            reversalOfEntryId: exp.ledgerEntryId,
            actorUid: user.uid,
            createdAt: serverTimestamp(),
          });

          tx.update(expRef, {
            state: 'reversed',
            reversalLedgerId: revLedId,
            reversalReason: cleanReason,
            updatedAt: serverTimestamp(),
          });

          tx.set(doc(db, 'hostels', hid, 'audit', makeId('aud')), {
            actorUid: user.uid,
            hostelId: hid,
            action: 'REVERSE_EXPENSE',
            resourceRef: `expenses/${expenseId}`,
            outcome: 'allowed',
            createdAt: serverTimestamp(),
          });
          return { ok: true, message: 'Expense reversed with compensating ledger entry.' };
        });

        if (res.ok) {
          await loadPhase7Data();
          if (onRefreshParent) await onRefreshParent();
        }
        return res;
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `hostels/${hid}/expenses/${expenseId}`);
      }
    },
    [user, activeHostel, loadPhase7Data, onRefreshParent],
  );

  const saveFinanceReportSnapshot = useCallback(
    async (period: string, registerCashPkr: number): Promise<CommandResult> => {
      if (!user || !activeHostel) return { ok: false, message: 'Sign in first.' };
      const metrics = computeFinanceReportFromLedger(ledger, period);
      const registerCashMinor = Math.round((registerCashPkr || 0) * 100);
      const recon = reconcileRegisterVsLedger(metrics.cashNetFlowMinor, registerCashMinor);
      const hid = activeHostel.id;
      const reportId = `${period || 'all'}_combined`;

      try {
        await runTransaction(db, async (tx) => {
          tx.set(doc(db, 'hostels', hid, 'financeReports', reportId), {
            hostelId: hid,
            period: period || 'all',
            accrualRevenueMinor: metrics.accrualRevenueMinor,
            accrualExpenseMinor: metrics.accrualExpenseMinor,
            operatingProfitMinor: metrics.operatingProfitMinor,
            cashInflowMinor: metrics.cashInflowMinor,
            cashOutflowMinor: metrics.cashOutflowMinor,
            cashNetFlowMinor: metrics.cashNetFlowMinor,
            receivableMinor: metrics.receivableMinor,
            depositLiabilityMinor: metrics.depositLiabilityMinor,
            registerCashMinor,
            discrepancyMinor: recon.discrepancyMinor,
            reconciliationState: recon.reconciliationState,
            actorUid: user.uid,
            computedAt: serverTimestamp(),
          });
          tx.set(doc(db, 'hostels', hid, 'audit', makeId('aud')), {
            actorUid: user.uid,
            hostelId: hid,
            action: 'RECONCILE_FINANCE_REPORT',
            resourceRef: `financeReports/${reportId} (${recon.reconciliationState})`,
            outcome: 'allowed',
            createdAt: serverTimestamp(),
          });
        });
        await loadPhase7Data();
        return {
          ok: true,
          message:
            recon.reconciliationState === 'matched'
              ? `Finance report ${reportId} reconciled cleanly (0 discrepancy).`
              : `Finance report ${reportId} saved with discrepancy of PKR ${Math.round(recon.discrepancyMinor / 100)}.`,
        };
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `hostels/${hid}/financeReports/${reportId}`);
      }
    },
    [user, activeHostel, ledger, loadPhase7Data],
  );

  const exportFinanceCsv = useCallback(
    async (period: string): Promise<{ res: CommandResult; csv?: string }> => {
      if (!user || !activeHostel) {
        return { res: { ok: false, message: 'Sign in first.' } };
      }
      const metrics = computeFinanceReportFromLedger(ledger, period);
      const filtered = ledger.filter(
        (e) => !period || period === 'all' || e.effectiveDate.startsWith(period),
      );
      const csv = buildFinanceExportCsv({
        hostelName: activeHostel.name,
        period: period || 'all',
        metrics,
        entries: filtered,
      });

      const hid = activeHostel.id;
      try {
        await runTransaction(db, async (tx) => {
          tx.set(doc(db, 'hostels', hid, 'audit', makeId('aud')), {
            actorUid: user.uid,
            hostelId: hid,
            action: 'EXPORT_FINANCE_CSV',
            resourceRef: `financeReports/${period || 'all'} (${filtered.length} rows)`,
            outcome: 'allowed',
            createdAt: serverTimestamp(),
          });
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `hostels/${hid}/audit`);
      }

      return {
        res: { ok: true, message: `Exported formula-safe CSV (${filtered.length} ledger rows) and logged audit.` },
        csv,
      };
    },
    [user, activeHostel, ledger],
  );

  // F15 Platform Ops Support Grants
  const requestSupportGrant = useCallback(
    async (targetHostelId: string, caseId: string, purpose: string): Promise<CommandResult> => {
      if (!user || !isPlatformAdmin) return { ok: false, message: 'Platform staff access required.' };
      if (!targetHostelId.trim() || caseId.trim().length < 2 || purpose.trim().length < 4) {
        return { ok: false, message: 'Provide target hostel, case ID, and purpose.' };
      }
      const grantId = makeId('grt');
      const expiresAtIso = new Date(Date.now() + 2 * 3600000).toISOString();
      try {
        const batch = writeBatch(db);
        batch.set(doc(db, 'platformAccessGrants', grantId), {
          caseId: caseId.trim().slice(0, 64),
          targetHostelId: targetHostelId.trim(),
          purpose: purpose.trim().slice(0, 200),
          requestedByUid: user.uid,
          status: 'pending_approval',
          expiresAtIso,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        batch.set(doc(db, 'platformAudit', makeId('paud')), {
          actorUid: user.uid,
          action: 'REQUEST_SUPPORT_GRANT',
          targetHostelId: targetHostelId.trim(),
          reasonCode: caseId.trim().slice(0, 80),
          outcome: 'allowed',
          createdAt: serverTimestamp(),
        });
        await batch.commit();
        await loadPhase7Data();
        return { ok: true, message: `Support grant ${grantId} requested (requires independent approver).` };
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `platformAccessGrants/${grantId}`);
      }
    },
    [user, isPlatformAdmin, loadPhase7Data],
  );

  const approveOrRevokeGrant = useCallback(
    async (grantId: string, action: 'active' | 'revoked'): Promise<CommandResult> => {
      if (!user || !isPlatformAdmin) return { ok: false, message: 'Platform admin access required.' };
      const gRef = doc(db, 'platformAccessGrants', grantId);
      try {
        const res = await runTransaction(db, async (tx) => {
          const snap = await tx.get(gRef);
          if (!snap.exists()) return { ok: false, message: 'Grant not found.' };
          const g = snap.data() as LivePlatformAccessGrant;
          if (action === 'active' && g.requestedByUid === user.uid) {
            return {
              ok: false,
              message: 'Denied: requester cannot self-approve a support access grant.',
            };
          }
          tx.update(gRef, {
            status: action,
            ...(action === 'active' ? { approvedByUid: user.uid } : {}),
            updatedAt: serverTimestamp(),
          });
          tx.set(doc(db, 'platformAudit', makeId('paud')), {
            actorUid: user.uid,
            action: action === 'active' ? 'APPROVE_SUPPORT_GRANT' : 'REVOKE_SUPPORT_GRANT',
            targetHostelId: g.targetHostelId,
            reasonCode: g.caseId,
            outcome: 'allowed',
            createdAt: serverTimestamp(),
          });
          return { ok: true, message: `Support grant marked ${action}.` };
        });
        if (res.ok) await loadPhase7Data();
        return res;
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `platformAccessGrants/${grantId}`);
      }
    },
    [user, isPlatformAdmin, loadPhase7Data],
  );

  return {
    loadingPhase7,
    isOwnerOrReviewer,
    isFinance,
    canReadOwnPayslips,
    staffList,
    staffPrivateMap,
    payrollRuns,
    expenses,
    reports,
    platformGrants,
    loadPhase7Data,
    createStaff,
    terminateStaff,
    createPayrollRun,
    approvePayroll,
    recordSalaryPayout,
    recordExpense,
    reverseExpense,
    saveFinanceReportSnapshot,
    exportFinanceCsv,
    requestSupportGrant,
    approveOrRevokeGrant,
  };
}
