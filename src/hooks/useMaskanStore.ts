import { useCallback, useEffect, useState } from 'react';
import { INITIAL_MASKAN_STATE, MaskanState } from '../data/seedData';
import {
  Bed,
  HostelRequest,
  InvoiceLine,
  LedgerEntry,
  MealOrder,
  Payment,
  RegistrationState,
  RequestStatus,
  RequestType,
  Room,
  VehicleStatus,
} from '../types/maskan';
import { isValidCnicFormat, normalizePlate } from '../utils/format';

const STORAGE_KEY = 'maskan_v2_state';

export interface CommandResult {
  ok: boolean;
  message: string;
}

export interface FinanceSummary {
  accrualRevenueMinor: number;
  totalExpensesMinor: number;
  accrualProfitMinor: number;
  receivableMinor: number;
  depositLiabilityMinor: number;
  cashNetMinor: number;
  totalDebitsMinor: number;
  totalCreditsMinor: number;
  isBalanced: boolean;
}

export function computeFinanceSummary(ledger: LedgerEntry[]): FinanceSummary {
  let rentAndMessCredit = 0;
  let rentAndMessDebit = 0;
  let expenseDebit = 0;
  let expenseCredit = 0;
  let arDebit = 0;
  let arCredit = 0;
  let depCredit = 0;
  let depDebit = 0;
  let cashDebit = 0;
  let cashCredit = 0;
  let totalDebitsMinor = 0;
  let totalCreditsMinor = 0;

  for (const entry of ledger) {
    for (const p of entry.postings) {
      totalDebitsMinor += p.debitMinor;
      totalCreditsMinor += p.creditMinor;
      switch (p.account) {
        case 'Rent Revenue':
        case 'Mess Revenue':
          rentAndMessCredit += p.creditMinor;
          rentAndMessDebit += p.debitMinor;
          break;
        case 'Operating Expense':
        case 'Salary Expense':
          expenseDebit += p.debitMinor;
          expenseCredit += p.creditMinor;
          break;
        case 'Accounts Receivable':
          arDebit += p.debitMinor;
          arCredit += p.creditMinor;
          break;
        case 'Deposit Liability':
          depCredit += p.creditMinor;
          depDebit += p.debitMinor;
          break;
        case 'Cash':
          cashDebit += p.debitMinor;
          cashCredit += p.creditMinor;
          break;
      }
    }
  }

  const accrualRevenueMinor = rentAndMessCredit - rentAndMessDebit;
  const totalExpensesMinor = expenseDebit - expenseCredit;
  return {
    accrualRevenueMinor,
    totalExpensesMinor,
    accrualProfitMinor: accrualRevenueMinor - totalExpensesMinor,
    receivableMinor: arDebit - arCredit,
    depositLiabilityMinor: depCredit - depDebit,
    cashNetMinor: cashDebit - cashCredit,
    totalDebitsMinor,
    totalCreditsMinor,
    isBalanced: totalDebitsMinor === totalCreditsMinor,
  };
}

function loadInitialState(): MaskanState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return INITIAL_MASKAN_STATE;
    const parsed = JSON.parse(raw) as MaskanState;
    if (!parsed.hostels || !parsed.beds) return INITIAL_MASKAN_STATE;
    return parsed;
  } catch {
    return INITIAL_MASKAN_STATE;
  }
}

export function useMaskanStore() {
  const [state, setState] = useState<MaskanState>(loadInitialState);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }, [state]);

  const resetDemo = useCallback(() => {
    localStorage.removeItem(STORAGE_KEY);
    setState(INITIAL_MASKAN_STATE);
  }, []);

  const registerStudent = useCallback(
    (payload: {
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
      preferredRoomType?: string;
      moveInDate?: string;
      accessibilityNote?: string;
      directoryOptIn?: boolean;
    }): CommandResult & { studentUid?: string } => {
      const cnicValid = isValidCnicFormat(payload.cnic);
      if (!cnicValid) {
        return { ok: false, message: 'CNIC must contain exactly 13 digits (format check).' };
      }
      if (!payload.displayName.trim() || !payload.phone.trim() || !payload.guardianName.trim() || !payload.address.trim()) {
        return { ok: false, message: 'Please complete all required student and guardian fields.' };
      }
      const digits = payload.cnic.replace(/\D/g, '');
      const masked = `${digits.slice(0, 5)}-****${digits.slice(9, 12)}-${digits.slice(12)}`;
      const uid = `stu_${Date.now().toString(36)}`;
      setState((prev) => ({
        ...prev,
        students: [
          ...prev.students,
          {
            uid,
            hostelId: payload.hostelId,
            displayName: payload.displayName.trim(),
            email: payload.email?.trim() || undefined,
            phone: payload.phone.trim(),
            cnicMasked: masked,
            cnicValidFormat: true,
            institute: payload.institute?.trim() || undefined,
            rollNumber: payload.rollNumber?.trim() || undefined,
            guardianName: payload.guardianName.trim(),
            guardianRelation: payload.guardianRelation?.trim() || 'Guardian',
            guardianPhone: payload.guardianPhone.trim(),
            guardianOccupation: payload.guardianOccupation.trim() || 'Not specified',
            address: payload.address.trim(),
            bloodGroup: payload.bloodGroup?.trim() || undefined,
            preferredRoomType: payload.preferredRoomType?.trim() || undefined,
            moveInDate: payload.moveInDate?.trim() || undefined,
            accessibilityNote: payload.accessibilityNote?.trim() || undefined,
            consentVersion: 'v1.2',
            registrationState: 'pending',
            directoryOptIn: payload.directoryOptIn ?? true,
            submittedAt: new Date().toISOString().slice(0, 10),
          },
        ],
      }));
      return { ok: true, message: 'Student registration submitted (pending owner verification).', studentUid: uid };
    },
    [],
  );

  const registerHostel = useCallback(
    (payload: {
      hostelName: string;
      city: string;
      address: string;
      category: 'boys' | 'girls' | 'coed';
      floorsCount: number;
      roomsPerFloor: number;
      monthlyRentPkr: number;
      depositPkr: number;
      monthlyMessPkr: number;
      dailyMessPkr: number;
      curfewTime: string;
      facilities: string[];
      adminName: string;
      adminEmail: string;
      adminPhone: string;
      payoutAccount: string;
    }): CommandResult & { hostelId?: string } => {
      const cleanName = payload.hostelName.trim();
      const cleanCity = payload.city.trim();
      const cleanAddr = payload.address.trim();
      if (cleanName.length < 2 || cleanCity.length < 2 || cleanAddr.length < 4) {
        return { ok: false, message: 'Hostel name, city, and full address are required.' };
      }
      if (!payload.adminName.trim() || !payload.adminEmail.includes('@') || payload.adminPhone.trim().length < 7) {
        return { ok: false, message: 'Enter valid admin name, email, and contact phone.' };
      }
      const floors = Math.min(6, Math.max(1, Math.round(payload.floorsCount || 2)));
      const perFloor = Math.min(8, Math.max(1, Math.round(payload.roomsPerFloor || 4)));
      const hid = `hst_${Date.now().toString(36)}`;
      const bldId = `bld_${Date.now().toString(36)}`;
      const rentMinor = Math.max(1000, Math.round(payload.monthlyRentPkr || 14000)) * 100;
      const depMinor = Math.max(0, Math.round(payload.depositPkr || 5000)) * 100;
      const monthlyMessMinor = Math.max(500, Math.round(payload.monthlyMessPkr || 6500)) * 100;
      const dailyMessMinor = Math.max(100, Math.round(payload.dailyMessPkr || 350)) * 100;

      const newRooms: Room[] = [];
      const newBeds: Bed[] = [];
      for (let f = 1; f <= floors; f++) {
        for (let n = 1; n <= perFloor; n++) {
          const rmNum = String(f * 100 + n);
          const rmId = `rm_${hid}_${rmNum}`;
          newRooms.push({
            id: rmId,
            hostelId: hid,
            buildingId: bldId,
            number: rmNum,
            floor: f,
            baseRateMinor: rentMinor,
          });
          newBeds.push(
            { id: `bed_${rmId}_a`, hostelId: hid, roomId: rmId, label: `${rmNum}-A`, status: 'available' },
            { id: `bed_${rmId}_b`, hostelId: hid, roomId: rmId, label: `${rmNum}-B`, status: 'available' },
          );
        }
      }

      setState((prev) => ({
        ...prev,
        hostels: [
          {
            id: hid,
            name: cleanName,
            city: cleanCity,
            address: cleanAddr,
            category: payload.category,
            floorsCount: floors,
            totalRoomsCapacity: newRooms.length,
            curfewTime: payload.curfewTime || '23:00',
            facilities: payload.facilities,
            adminName: payload.adminName.trim(),
            adminEmail: payload.adminEmail.trim(),
            adminPhone: payload.adminPhone.trim(),
            payoutAccount: payload.payoutAccount.trim() || undefined,
            status: 'active',
            timezone: 'Asia/Karachi',
            currency: 'PKR',
            monthlyRentMinor: rentMinor,
            dailyMessRateMinor: dailyMessMinor,
            monthlyMessRateMinor: monthlyMessMinor,
            defaultDepositMinor: depMinor,
          },
          ...prev.hostels,
        ],
        buildings: [...prev.buildings, { id: bldId, hostelId: hid, name: 'Main Wing', floors }],
        rooms: [...prev.rooms, ...newRooms],
        beds: [...prev.beds, ...newBeds],
      }));

      return {
        ok: true,
        message: `Registered "${cleanName}" (${newRooms.length} rooms, ${newBeds.length} beds) under Admin ${payload.adminName.trim()}.`,
        hostelId: hid,
      };
    },
    [],
  );

  const reviewRegistration = useCallback(
    (uid: string, nextState: RegistrationState, reason?: string): CommandResult => {
      setState((prev) => ({
        ...prev,
        students: prev.students.map((s) =>
          s.uid === uid ? { ...s, registrationState: nextState, decisionReason: reason } : s,
        ),
      }));
      return { ok: true, message: `Application updated to ${nextState}.` };
    },
    [],
  );

  const assignBed = useCallback((hostelId: string, studentUid: string, bedId: string): CommandResult => {
    let outcome: CommandResult = { ok: false, message: 'Unable to assign bed.' };
    setState((prev) => {
      const hostel = prev.hostels.find((h) => h.id === hostelId);
      if (!hostel || hostel.status !== 'active') {
        outcome = { ok: false, message: 'Tenant is suspended or inactive.' };
        return prev;
      }
      const student = prev.students.find((s) => s.uid === studentUid && s.hostelId === hostelId);
      if (!student || student.registrationState !== 'verified') {
        outcome = { ok: false, message: 'Only verified students in this hostel can be assigned a bed.' };
        return prev;
      }
      const targetBed = prev.beds.find((b) => b.id === bedId && b.hostelId === hostelId);
      if (!targetBed || (targetBed.status !== 'available' && targetBed.status !== 'reserved')) {
        outcome = { ok: false, message: 'Bed is already occupied or unavailable (atomic lock rejected).' };
        return prev;
      }
      const updatedBeds = prev.beds.map((b) => {
        if (b.hostelId === hostelId && b.studentUid === studentUid && b.id !== bedId) {
          return { ...b, status: 'available' as const, studentUid: undefined };
        }
        if (b.id === bedId) {
          return { ...b, status: 'occupied' as const, studentUid, reservedUntil: undefined };
        }
        return b;
      });
      outcome = { ok: true, message: `Assigned ${student.displayName} to bed ${targetBed.label}.` };
      return { ...prev, beds: updatedBeds };
    });
    return outcome;
  }, []);

  const checkoutBed = useCallback((hostelId: string, bedId: string): CommandResult => {
    setState((prev) => {
      const targetBed = prev.beds.find((b) => b.id === bedId && b.hostelId === hostelId);
      const departingUid = targetBed?.studentUid;
      return {
        ...prev,
        beds: prev.beds.map((b) =>
          b.id === bedId && b.hostelId === hostelId
            ? { ...b, status: 'available', studentUid: undefined }
            : b,
        ),
        vehicles: departingUid
          ? prev.vehicles.map((v) =>
              v.hostelId === hostelId && v.studentUid === departingUid ? { ...v, status: 'revoked' } : v,
            )
          : prev.vehicles,
      };
    });
    return { ok: true, message: 'Student checked out; bed freed and vehicle gate access revoked.' };
  }, []);

  const submitVehicle = useCallback(
    (hostelId: string, studentUid: string, rawPlate: string, type: 'motorcycle' | 'car' | 'bicycle'): CommandResult => {
      const plate = normalizePlate(rawPlate);
      if (plate.length < 3) return { ok: false, message: 'Enter a valid vehicle plate number.' };
      let outcome: CommandResult = { ok: true, message: `Vehicle ${plate} submitted for approval.` };
      setState((prev) => {
        const duplicate = prev.vehicles.find(
          (v) => v.hostelId === hostelId && v.normalizedPlate === plate && v.status !== 'rejected' && v.status !== 'revoked',
        );
        if (duplicate) {
          outcome = { ok: false, message: `Duplicate active plate ${plate} detected in this hostel.` };
          return prev;
        }
        return {
          ...prev,
          vehicles: [
            ...prev.vehicles,
            {
              id: `veh_${Date.now().toString(36)}`,
              hostelId,
              studentUid,
              normalizedPlate: plate,
              type,
              status: 'pending',
            },
          ],
        };
      });
      return outcome;
    },
    [],
  );

  const reviewVehicle = useCallback((vehicleId: string, status: VehicleStatus): CommandResult => {
    setState((prev) => ({
      ...prev,
      vehicles: prev.vehicles.map((v) => (v.id === vehicleId ? { ...v, status } : v)),
    }));
    return { ok: true, message: `Vehicle marked ${status}.` };
  }, []);

  const recordGateEvent = useCallback((hostelId: string, rawPlate: string, direction: 'in' | 'out'): CommandResult => {
    const plate = normalizePlate(rawPlate);
    if (!plate) return { ok: false, message: 'Plate required for gate log.' };
    let flagged = false;
    setState((prev) => {
      const match = prev.vehicles.find(
        (v) => v.hostelId === hostelId && v.normalizedPlate === plate && v.status === 'approved',
      );
      flagged = !match;
      return {
        ...prev,
        gateEvents: [
          {
            id: `gate_${Date.now().toString(36)}`,
            hostelId,
            vehicleId: match?.id,
            plate,
            direction,
            flaggedUnknown: !match,
            observedAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
            staffName: 'Gate Desk',
          },
          ...prev.gateEvents,
        ],
      };
    });
    return {
      ok: true,
      message: flagged ? `Warning: Unregistered plate ${plate} flagged at gate.` : `Gate ${direction.toUpperCase()} recorded for ${plate}.`,
    };
  }, []);

  const submitPaymentProof = useCallback(
    (payload: {
      hostelId: string;
      invoiceId: string;
      studentUid: string;
      amountMinor: number;
      method: Payment['method'];
      referenceKey: string;
      proofNote: string;
    }): CommandResult => {
      if (payload.amountMinor <= 0) return { ok: false, message: 'Payment amount must be positive.' };
      let outcome: CommandResult = { ok: true, message: 'Payment proof submitted (under review; invoice stays open until verified).' };
      setState((prev) => {
        const dup = prev.payments.find(
          (p) => p.hostelId === payload.hostelId && p.referenceKey.toUpperCase() === payload.referenceKey.trim().toUpperCase(),
        );
        if (dup) {
          outcome = { ok: false, message: 'Duplicate payment reference key rejected (idempotency lock).' };
          return prev;
        }
        return {
          ...prev,
          payments: [
            {
              id: `pay_${Date.now().toString(36)}`,
              hostelId: payload.hostelId,
              invoiceId: payload.invoiceId,
              studentUid: payload.studentUid,
              method: payload.method,
              amountMinor: payload.amountMinor,
              referenceKey: payload.referenceKey.trim().toUpperCase(),
              proofNote: payload.proofNote.trim() || 'Transfer proof uploaded',
              state: 'submitted',
              createdAt: new Date().toISOString().slice(0, 10),
            },
            ...prev.payments,
          ],
        };
      });
      return outcome;
    },
    [],
  );

  const verifyPayment = useCallback((paymentId: string): CommandResult => {
    let outcome: CommandResult = { ok: false, message: 'Payment not found.' };
    setState((prev) => {
      const payment = prev.payments.find((p) => p.id === paymentId);
      if (!payment || payment.state !== 'submitted') {
        outcome = { ok: false, message: 'Payment already processed or invalid state.' };
        return prev;
      }
      const invoice = prev.invoices.find((i) => i.id === payment.invoiceId);
      if (!invoice) {
        outcome = { ok: false, message: 'Target invoice not found.' };
        return prev;
      }
      const remaining = invoice.totalMinor - invoice.paidMinor;
      if (payment.amountMinor > remaining) {
        outcome = { ok: false, message: 'Overpayment rejected: amount exceeds invoice balance.' };
        return prev;
      }
      const newPaid = invoice.paidMinor + payment.amountMinor;
      const newInvState = newPaid >= invoice.totalMinor ? 'paid' : 'partial';
      const serial = `MSK-${new Date().getFullYear()}-${String(prev.payments.length + 42).padStart(4, '0')}`;
      const ledgerEntry: LedgerEntry = {
        id: `led_${Date.now().toString(36)}`,
        hostelId: payment.hostelId,
        sourceType: 'payment',
        sourceId: payment.id,
        description: `Verified ${payment.method} (${serial})`,
        effectiveAt: new Date().toISOString().slice(0, 10),
        postings: [
          { account: 'Cash', debitMinor: payment.amountMinor, creditMinor: 0 },
          { account: 'Accounts Receivable', debitMinor: 0, creditMinor: payment.amountMinor },
        ],
      };
      outcome = { ok: true, message: `Payment verified. Receipt ${serial} issued and balanced ledger posted.` };
      return {
        ...prev,
        payments: prev.payments.map((p) =>
          p.id === paymentId
            ? { ...p, state: 'verified', verifiedAt: new Date().toISOString().slice(0, 10), receiptSerial: serial }
            : p,
        ),
        invoices: prev.invoices.map((i) =>
          i.id === invoice.id ? { ...i, paidMinor: newPaid, state: newInvState } : i,
        ),
        ledger: [ledgerEntry, ...prev.ledger],
      };
    });
    return outcome;
  }, []);

  const reversePayment = useCallback((paymentId: string): CommandResult => {
    let outcome: CommandResult = { ok: false, message: 'Cannot reverse payment.' };
    setState((prev) => {
      const payment = prev.payments.find((p) => p.id === paymentId);
      if (!payment || payment.state !== 'verified') {
        outcome = { ok: false, message: 'Only verified payments can be reversed.' };
        return prev;
      }
      const invoice = prev.invoices.find((i) => i.id === payment.invoiceId);
      if (!invoice) return prev;
      const newPaid = Math.max(0, invoice.paidMinor - payment.amountMinor);
      const newInvState = newPaid === 0 ? 'open' : 'partial';
      const reversalEntry: LedgerEntry = {
        id: `led_rev_${Date.now().toString(36)}`,
        hostelId: payment.hostelId,
        sourceType: 'reversal',
        sourceId: payment.id,
        description: `Reversal of receipt ${payment.receiptSerial ?? payment.id}`,
        effectiveAt: new Date().toISOString().slice(0, 10),
        postings: [
          { account: 'Accounts Receivable', debitMinor: payment.amountMinor, creditMinor: 0 },
          { account: 'Cash', debitMinor: 0, creditMinor: payment.amountMinor },
        ],
        reversalOf: payment.id,
      };
      outcome = { ok: true, message: 'Payment reversed with compensating ledger entry; invoice balance reopened.' };
      return {
        ...prev,
        payments: prev.payments.map((p) => (p.id === paymentId ? { ...p, state: 'reversed' } : p)),
        invoices: prev.invoices.map((i) =>
          i.id === invoice.id ? { ...i, paidMinor: newPaid, state: newInvState } : i,
        ),
        ledger: [reversalEntry, ...prev.ledger],
      };
    });
    return outcome;
  }, []);

  const generateMonthlyInvoices = useCallback((hostelId: string, period: string): CommandResult => {
    let createdCount = 0;
    setState((prev) => {
      const hostel = prev.hostels.find((h) => h.id === hostelId);
      if (!hostel || hostel.status !== 'active') return prev;
      const occupiedBeds = prev.beds.filter((b) => b.hostelId === hostelId && b.status === 'occupied' && b.studentUid);
      const nextInvoices = [...prev.invoices];
      const nextLedger = [...prev.ledger];

      for (const bed of occupiedBeds) {
        const uid = bed.studentUid!;
        const invId = `rent_${uid}_${period}`;
        if (nextInvoices.some((i) => i.id === invId)) continue; // Deterministic idempotency!
        const room = prev.rooms.find((r) => r.id === bed.roomId);
        const rentMinor = room?.baseRateMinor ?? hostel.monthlyRentMinor;
        const messSub = prev.messSubscriptions.find(
          (m) => m.hostelId === hostelId && m.studentUid === uid && m.state === 'active',
        );
        const lines: InvoiceLine[] = [
          { label: `Monthly Rent (Room ${room?.number ?? ''})`, amountMinor: rentMinor, category: 'rent' },
        ];
        const postings: LedgerEntry['postings'] = [
          { account: 'Accounts Receivable', debitMinor: rentMinor + (messSub ? messSub.rateMinor : 0), creditMinor: 0 },
          { account: 'Rent Revenue', debitMinor: 0, creditMinor: rentMinor },
        ];
        if (messSub) {
          lines.push({ label: messSub.planName, amountMinor: messSub.rateMinor, category: 'mess' as const });
          postings.push({ account: 'Mess Revenue', debitMinor: 0, creditMinor: messSub.rateMinor });
        }
        const totalMinor = lines.reduce((acc, l) => acc + l.amountMinor, 0);
        nextInvoices.unshift({
          id: invId,
          hostelId,
          studentUid: uid,
          period,
          lines,
          totalMinor,
          paidMinor: 0,
          dueAt: `${period}-10`,
          state: 'open',
        });
        nextLedger.unshift({
          id: `led_${invId}`,
          hostelId,
          sourceType: 'invoice',
          sourceId: invId,
          description: `Invoice ${period} (${uid})`,
          effectiveAt: `${period}-01`,
          postings,
        });
        createdCount += 1;
      }

      return { ...prev, invoices: nextInvoices, ledger: nextLedger };
    });
    return {
      ok: true,
      message: createdCount > 0 ? `Generated ${createdCount} deterministic invoice(s) for ${period}.` : `All occupied students already billed for ${period} (idempotent skip).`,
    };
  }, []);

  const refundDeposit = useCallback((hostelId: string, studentUid: string, amountMinor: number): CommandResult => {
    let outcome: CommandResult = { ok: false, message: 'Deposit record not found.' };
    setState((prev) => {
      const dep = prev.deposits.find((d) => d.hostelId === hostelId && d.studentUid === studentUid);
      if (!dep || amountMinor <= 0 || amountMinor > dep.heldMinor) {
        outcome = { ok: false, message: 'Refund amount exceeds held deposit liability.' };
        return prev;
      }
      const entry: LedgerEntry = {
        id: `led_dep_${Date.now().toString(36)}`,
        hostelId,
        sourceType: 'deposit',
        sourceId: `dep_ref_${studentUid}`,
        description: `Security Deposit Refund (${studentUid})`,
        effectiveAt: new Date().toISOString().slice(0, 10),
        postings: [
          { account: 'Deposit Liability', debitMinor: amountMinor, creditMinor: 0 },
          { account: 'Cash', debitMinor: 0, creditMinor: amountMinor },
        ],
      };
      outcome = { ok: true, message: 'Deposit refunded; Deposit Liability debited cleanly.' };
      return {
        ...prev,
        deposits: prev.deposits.map((d) =>
          d.hostelId === hostelId && d.studentUid === studentUid
            ? { ...d, heldMinor: d.heldMinor - amountMinor, refundedMinor: d.refundedMinor + amountMinor }
            : d,
        ),
        ledger: [entry, ...prev.ledger],
      };
    });
    return outcome;
  }, []);

  const orderMeal = useCallback(
    (
      hostelId: string,
      studentUid: string,
      slot: MealOrder['slot'],
      paidOverride?: { amountMinor: number; paymentReference: string },
    ): CommandResult => {
      let outcome: CommandResult = { ok: true, message: 'Mess payment recorded.' };
      setState((prev) => {
        const hostel = prev.hostels.find((h) => h.id === hostelId);
        if (!hostel) return prev;
        const sub = prev.messSubscriptions.find(
          (m) => m.hostelId === hostelId && m.studentUid === studentUid && m.state === 'active',
        );
        const tokenCode = paidOverride?.paymentReference || `MESS-${Date.now().toString(36).toUpperCase()}-${slot[0].toUpperCase()}`;
        const amountMinor = paidOverride ? paidOverride.amountMinor : sub ? 0 : hostel.dailyMessRateMinor;
        const order: MealOrder = {
          id: `meal_${Date.now().toString(36)}`,
          hostelId,
          studentUid,
          localDate: new Date().toISOString().slice(0, 10),
          slot,
          entitlementSource: paidOverride ? 'daily_paid' : sub ? 'subscription' : 'daily_paid',
          amountMinor,
          tokenCode,
          paymentReference: paidOverride?.paymentReference,
          state: 'issued',
        };
        const ledgerEntries =
          amountMinor > 0
            ? [
                {
                  id: `led_mess_${Date.now().toString(36)}`,
                  hostelId,
                  sourceType: 'payment' as const,
                  sourceId: order.id,
                  description: `Mess Payment (${slot}) · ${tokenCode}`,
                  effectiveAt: order.localDate,
                  postings: [
                    { account: 'Cash' as const, debitMinor: amountMinor, creditMinor: 0 },
                    { account: 'Mess Revenue' as const, debitMinor: 0, creditMinor: amountMinor },
                  ],
                },
                ...prev.ledger,
              ]
            : prev.ledger;
        outcome = {
          ok: true,
          message:
            amountMinor === 0
              ? `Covered by monthly mess plan! ${slot} pass ${tokenCode} recorded.`
              : `Mess payment for ${slot} (${tokenCode}) recorded.`,
        };
        return { ...prev, mealOrders: [order, ...prev.mealOrders], ledger: ledgerEntries };
      });
      return outcome;
    },
    [],
  );

  const deleteMealOrder = useCallback((hostelId: string, orderId: string): CommandResult => {
    let removed = false;
    setState((prev) => {
      const target = prev.mealOrders.find((m) => m.id === orderId && m.hostelId === hostelId);
      if (!target) return prev;
      removed = true;
      return {
        ...prev,
        mealOrders: prev.mealOrders.filter((m) => m.id !== orderId),
        ledger: prev.ledger.filter((l) => l.sourceId !== orderId),
      };
    });
    return removed
      ? { ok: true, message: 'Mess payment entry deleted and ledger entry undone.' }
      : { ok: false, message: 'Mess payment entry not found.' };
  }, []);

  const redeemMealToken = useCallback((hostelId: string, tokenInput: string): CommandResult => {
    const normalized = tokenInput.trim().toUpperCase();
    let outcome: CommandResult = { ok: false, message: 'Invalid QR token.' };
    setState((prev) => {
      const order = prev.mealOrders.find(
        (m) => m.hostelId === hostelId && m.tokenCode.toUpperCase() === normalized,
      );
      if (!order) {
        outcome = { ok: false, message: `Token "${normalized}" not found in this hostel.` };
        return prev;
      }
      if (order.state === 'redeemed') {
        outcome = { ok: false, message: `REJECTED: Token ${order.tokenCode} was already redeemed at ${order.redeemedAt}!` };
        return prev;
      }
      if (order.state !== 'issued') {
        outcome = { ok: false, message: `REJECTED: Token ${order.tokenCode} is ${order.state}.` };
        return prev;
      }
      const now = new Date().toISOString().slice(0, 16).replace('T', ' ');
      outcome = { ok: true, message: `SERVED: Token ${order.tokenCode} (${order.slot}) redeemed once.` };
      return {
        ...prev,
        mealOrders: prev.mealOrders.map((m) =>
          m.id === order.id ? { ...m, state: 'redeemed', redeemedAt: now } : m,
        ),
      };
    });
    return outcome;
  }, []);

  const createRequest = useCallback(
    (payload: {
      hostelId: string;
      studentUid: string;
      roomId?: string;
      type: RequestType;
      title: string;
      details: string;
    }): CommandResult => {
      const req: HostelRequest = {
        id: `req_${Date.now().toString(36)}`,
        hostelId: payload.hostelId,
        studentUid: payload.studentUid,
        roomId: payload.roomId,
        type: payload.type,
        title: payload.title.trim(),
        details: payload.details.trim(),
        confidential: payload.type === 'staff_complaint',
        status: 'submitted',
        version: 1,
        createdAt: new Date().toISOString().slice(0, 10),
      };
      setState((prev) => ({ ...prev, requests: [req, ...prev.requests] }));
      return { ok: true, message: 'Request submitted.' };
    },
    [],
  );

  const transitionRequest = useCallback(
    (requestId: string, nextStatus: RequestStatus, reason?: string, assignedTo?: string): CommandResult => {
      setState((prev) => ({
        ...prev,
        requests: prev.requests.map((r) =>
          r.id === requestId
            ? {
                ...r,
                status: nextStatus,
                version: r.version + 1,
                decisionReason: reason ?? r.decisionReason,
                assignedTo: assignedTo ?? r.assignedTo,
              }
            : r,
        ),
      }));
      return { ok: true, message: `Request updated to ${nextStatus}.` };
    },
    [],
  );

  const acknowledgeRule = useCallback((versionId: string, studentUid: string): CommandResult => {
    setState((prev) => ({
      ...prev,
      rules: prev.rules.map((r) =>
        r.versionId === versionId && !r.acknowledgedByUids.includes(studentUid)
          ? { ...r, acknowledgedByUids: [...r.acknowledgedByUids, studentUid] }
          : r,
      ),
    }));
    return { ok: true, message: 'Rules version acknowledged.' };
  }, []);

  const publishAnnouncement = useCallback((hostelId: string, title: string, body: string): CommandResult => {
    setState((prev) => ({
      ...prev,
      announcements: [
        {
          id: `ann_${Date.now().toString(36)}`,
          hostelId,
          title: title.trim(),
          body: body.trim(),
          createdAt: new Date().toISOString().slice(0, 10),
        },
        ...prev.announcements,
      ],
    }));
    return { ok: true, message: 'Announcement published to hostel inbox.' };
  }, []);

  const payStaffSalary = useCallback((hostelId: string, staffId: string, period: string): CommandResult => {
    let outcome: CommandResult = { ok: false, message: 'Unable to run payroll.' };
    setState((prev) => {
      const member = prev.staff.find((s) => s.id === staffId && s.hostelId === hostelId);
      if (!member) return prev;
      if (member.lastPaidPeriod === period) {
        outcome = { ok: false, message: `Duplicate payroll blocked for ${member.name} (${period}).` };
        return prev;
      }
      const entry: LedgerEntry = {
        id: `led_pay_${staffId}_${period}`,
        hostelId,
        sourceType: 'payroll',
        sourceId: `${staffId}_${period}`,
        description: `Salary Payout: ${member.name} (${period})`,
        effectiveAt: new Date().toISOString().slice(0, 10),
        postings: [
          { account: 'Salary Expense', debitMinor: member.salaryMinor, creditMinor: 0 },
          { account: 'Cash', debitMinor: 0, creditMinor: member.salaryMinor },
        ],
      };
      outcome = { ok: true, message: `Salary paid for ${member.name} (${period}) and posted to ledger.` };
      return {
        ...prev,
        staff: prev.staff.map((s) => (s.id === staffId ? { ...s, lastPaidPeriod: period } : s)),
        ledger: [entry, ...prev.ledger],
      };
    });
    return outcome;
  }, []);

  const recordExpense = useCallback((hostelId: string, description: string, amountMinor: number): CommandResult => {
    if (amountMinor <= 0) return { ok: false, message: 'Expense must be positive.' };
    const entry: LedgerEntry = {
      id: `led_exp_${Date.now().toString(36)}`,
      hostelId,
      sourceType: 'expense',
      sourceId: `exp_${Date.now().toString(36)}`,
      description: description.trim(),
      effectiveAt: new Date().toISOString().slice(0, 10),
      postings: [
        { account: 'Operating Expense', debitMinor: amountMinor, creditMinor: 0 },
        { account: 'Cash', debitMinor: 0, creditMinor: amountMinor },
      ],
    };
    setState((prev) => ({ ...prev, ledger: [entry, ...prev.ledger] }));
    return { ok: true, message: 'Operating expense recorded in balanced ledger.' };
  }, []);

  const updateSafetyCheckIn = useCallback(
    (hostelId: string, studentUid: string, status: 'confirmed' | 'unknown', optedIn: boolean): CommandResult => {
      setState((prev) => {
        const existing = prev.checkIns.find((c) => c.hostelId === hostelId && c.studentUid === studentUid);
        const now = new Date().toISOString().slice(0, 16).replace('T', ' ');
        if (existing) {
          return {
            ...prev,
            checkIns: prev.checkIns.map((c) =>
              c.id === existing.id ? { ...c, status: optedIn ? status : 'unknown', optedIn, updatedAt: now } : c,
            ),
          };
        }
        return {
          ...prev,
          checkIns: [
            ...prev.checkIns,
            {
              id: `chk_${Date.now().toString(36)}`,
              hostelId,
              studentUid,
              windowLabel: 'Night Curfew (23:30 PKT)',
              status: optedIn ? status : 'unknown',
              optedIn,
              updatedAt: now,
            },
          ],
        };
      });
      return { ok: true, message: optedIn ? `Safety check-in marked ${status}.` : 'Safety check-in consent revoked.' };
    },
    [],
  );

  const toggleHostelStatus = useCallback((hostelId: string, reason: string): CommandResult => {
    setState((prev) => {
      const target = prev.hostels.find((h) => h.id === hostelId);
      if (!target) return prev;
      const nextStatus = target.status === 'active' ? 'suspended' : 'active';
      return {
        ...prev,
        hostels: prev.hostels.map((h) => (h.id === hostelId ? { ...h, status: nextStatus } : h)),
        platformAudit: [
          {
            id: `pa_${Date.now().toString(36)}`,
            actor: 'platform_admin_01',
            action: nextStatus === 'suspended' ? 'SUSPEND_TENANT' : 'RESUME_TENANT',
            targetHostelId: hostelId,
            reasonCode: reason.trim() || 'OPS_ACTION',
            outcome: 'allowed',
            timestamp: new Date().toISOString().slice(0, 16).replace('T', ' ') + ' UTC',
          },
          ...prev.platformAudit,
        ],
      };
    });
    return { ok: true, message: 'Tenant status updated and audited.' };
  }, []);

  const retryJob = useCallback((jobId: string): CommandResult => {
    setState((prev) => {
      const job = prev.jobs.find((j) => j.id === jobId);
      if (!job) return prev;
      return {
        ...prev,
        jobs: prev.jobs.map((j) =>
          j.id === jobId
            ? { ...j, status: 'healthy', attempts: j.attempts + 1, lastRunAt: 'Just now (retried)', redactedError: undefined }
            : j,
        ),
        platformAudit: [
          {
            id: `pa_${Date.now().toString(36)}`,
            actor: 'platform_sre_01',
            action: `RETRY_JOB:${job.name}`,
            targetHostelId: job.hostelId,
            reasonCode: 'IDEMPOTENT_RECOVERY',
            outcome: 'allowed',
            timestamp: new Date().toISOString().slice(0, 16).replace('T', ' ') + ' UTC',
          },
          ...prev.platformAudit,
        ],
      };
    });
    return { ok: true, message: 'Job retried idempotently and logged to platformAudit.' };
  }, []);

  const approveOrRevokeGrant = useCallback((grantId: string, action: 'approve' | 'revoke'): CommandResult => {
    setState((prev) => ({
      ...prev,
      supportGrants: prev.supportGrants.map((g) =>
        g.id === grantId
          ? {
              ...g,
              status: action === 'approve' ? 'active' : 'revoked',
              approvedBy: action === 'approve' ? 'platform_admin_01 (independent)' : g.approvedBy,
            }
          : g,
      ),
      platformAudit: [
        {
          id: `pa_${Date.now().toString(36)}`,
          actor: 'platform_admin_01',
          action: action === 'approve' ? 'APPROVE_SUPPORT_GRANT' : 'REVOKE_SUPPORT_GRANT',
          reasonCode: 'INDEPENDENT_GRANT_WORKFLOW',
          outcome: 'allowed',
          timestamp: new Date().toISOString().slice(0, 16).replace('T', ' ') + ' UTC',
        },
        ...prev.platformAudit,
      ],
    }));
    return { ok: true, message: `Support grant ${action}d.` };
  }, []);

  return {
    state,
    resetDemo,
    registerHostel,
    registerStudent,
    reviewRegistration,
    assignBed,
    checkoutBed,
    submitVehicle,
    reviewVehicle,
    recordGateEvent,
    submitPaymentProof,
    verifyPayment,
    reversePayment,
    generateMonthlyInvoices,
    refundDeposit,
    orderMeal,
    deleteMealOrder,
    redeemMealToken,
    createRequest,
    transitionRequest,
    acknowledgeRule,
    publishAnnouncement,
    payStaffSalary,
    recordExpense,
    updateSafetyCheckIn,
    toggleHostelStatus,
    retryJob,
    approveOrRevokeGrant,
  };
}
