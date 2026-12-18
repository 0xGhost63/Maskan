import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { formatPkrFromMinor, isValidCnicFormat, normalizePlate } from '../src/utils/format.ts';
import {
  computeProratedRentMinor,
  normalizePaymentReference,
  validateAndSumPostings,
} from '../src/utils/billingMath.ts';
import {
  evaluateMessEntitlement,
  generateOpaqueMealToken,
  sha256Hex,
  validateTokenRedemption,
} from '../src/utils/messMath.ts';
import {
  computeRoomRequestIndicators,
  validateRequestTransition,
} from '../src/utils/requestMath.ts';
import {
  buildFinanceExportCsv,
  computeFinanceReportFromLedger,
} from '../src/utils/financeMath.ts';
import {
  generateAiInsightWithGuardrails,
  sanitizeAiFinancialPayload,
} from '../src/utils/aiChatMath.ts';
import {
  evaluateCheckInWindowDecision,
  sanitizeSceneRoomsPayload,
} from '../src/utils/propertySafetyMath.ts';
import type { LedgerEntry } from '../src/types/maskan.ts';

test('Phases 1-3 baseline formatting & validation invariants hold', () => {
  assert.equal(formatPkrFromMinor(1250000), 'PKR 12,500');
  assert.equal(formatPkrFromMinor(-50000), '-PKR 500');

  assert.equal(isValidCnicFormat('35202-1234567-1'), true);
  assert.equal(isValidCnicFormat('3520212345671'), true);
  assert.equal(isValidCnicFormat('35202-123456'), false);

  assert.equal(normalizePlate('lea 22-4910'), 'LEA224910');
});

test('Phase 10 static security rules audit verifies critical Firestore invariants across Phases 1-9', () => {
  const rulesPath = path.resolve(process.cwd(), 'firestore.rules');
  const rules = fs.readFileSync(rulesPath, 'utf8');

  // Default deny & verified email auth gate
  assert.match(rules, /match \/\{document=\*\*\}[\s\S]*allow read, write: if false;/);
  assert.match(rules, /request\.auth != null && request\.auth\.token\.email_verified == true/);

  // Immutable append-only audit logs, consents, and ledger
  assert.match(rules, /match \/ledger\/\{entryId\}[\s\S]*allow update, delete: if false;/);
  assert.match(rules, /match \/platformAudit\/\{eventId\}[\s\S]*allow update, delete: if false;/);

  // Atomic locks & dual-control & confidentiality guards
  assert.ok(rules.includes('occupancyLocks/'), 'Missing Phase 3 occupancyLocks rule');
  assert.ok(rules.includes('paymentRefs/'), 'Missing Phase 4 paymentRefs rule');
  assert.ok(rules.includes('mealTokens/'), 'Missing Phase 5 mealTokens rule');
  assert.ok(rules.includes('requestPrivate/'), 'Missing Phase 6 confidential complaint rule');
  assert.ok(rules.includes('accusedStaffUid'), 'Missing accused staff denial check');
  assert.ok(rules.includes('approvedByUid != existing().requestedByUid'), 'Missing Phase 7 dual-control guard');

  // Phase 8 read-only AI kill switch + member-scoped chat + DM blocks
  assert.ok(rules.includes('!isGlobalAiKilled()'), 'Missing Phase 8 AI kill switch rule');
  assert.ok(rules.includes('request.auth.uid in existing().memberUids'), 'Missing Phase 8 chat membership rule');
  assert.ok(rules.includes('/blocks/'), 'Missing Phase 8 user block enforcement');

  // Phase 9 property map & consent-gated deterministic checkIns
  assert.ok(rules.includes('match /properties/{assetId}'), 'Missing Phase 9 property asset rule');
  assert.ok(rules.includes('match /checkIns/{eventId}'), 'Missing Phase 9 safety check-in rule');
  assert.ok(rules.includes('.optedIn == true'), 'Missing Phase 9 opt-in consent check');
});

test('End-to-end cross-phase regression walkthrough preserves all invariants (Phases 2 -> 9)', async () => {
  // Phase 2-3: Student verified CNIC & room move-in proration
  assert.equal(isValidCnicFormat('35202-7654321-9'), true);
  const proratedRent = computeProratedRentMinor(1500000, '2026-12', '2026-12-16');
  assert.equal(proratedRent.prorated, true);
  assert.ok(proratedRent.amountMinor > 0 && proratedRent.amountMinor < 1500000);

  // Phase 4 & 7: Invoice, payment ref normalization, security deposit separation, expense & payroll ledger
  const ref = normalizePaymentReference(' meezan 202612-881 ');
  assert.equal(ref, 'MEEZAN_202612-881');

  const ledger: LedgerEntry[] = [
    {
      id: 'l_inv',
      hostelId: 'h_qa',
      sourceType: 'invoice',
      sourceId: 'rent_stu1_2026-12',
      description: 'Rent + Mess',
      effectiveAt: '2026-12-01',
      postings: [
        { account: 'Accounts Receivable', debitMinor: 2000000, creditMinor: 0 },
        { account: 'Rent Revenue', debitMinor: 0, creditMinor: 1500000 },
        { account: 'Mess Revenue', debitMinor: 0, creditMinor: 500000 },
      ],
    },
    {
      id: 'l_pay',
      hostelId: 'h_qa',
      sourceType: 'payment',
      sourceId: 'pay_qa',
      description: 'Verified Rent+Mess payment',
      effectiveAt: '2026-12-05',
      postings: [
        { account: 'Cash', debitMinor: 2000000, creditMinor: 0 },
        { account: 'Accounts Receivable', debitMinor: 0, creditMinor: 2000000 },
      ],
    },
    {
      id: 'l_dep',
      hostelId: 'h_qa',
      sourceType: 'deposit',
      sourceId: 'dep_stu1',
      description: 'Security Deposit Held',
      effectiveAt: '2026-12-01',
      postings: [
        { account: 'Cash', debitMinor: 1000000, creditMinor: 0 },
        { account: 'Deposit Liability', debitMinor: 0, creditMinor: 1000000 },
      ],
    },
    {
      id: 'l_exp',
      hostelId: 'h_qa',
      sourceType: 'expense',
      sourceId: 'exp_qa',
      description: '=DANGEROUS_FORMULA_VENDOR',
      effectiveAt: '2026-12-06',
      postings: [
        { account: 'Operating Expense', debitMinor: 400000, creditMinor: 0 },
        { account: 'Cash', debitMinor: 0, creditMinor: 400000 },
      ],
    },
  ];

  for (const e of ledger) {
    const sums = validateAndSumPostings(e.postings);
    assert.equal(sums.totalDebitMinor, sums.totalCreditMinor);
  }
  const metrics = computeFinanceReportFromLedger(ledger, 'all');
  assert.equal(metrics.accrualRevenueMinor, 2000000);
  assert.equal(metrics.accrualExpenseMinor, 400000);
  assert.equal(metrics.operatingProfitMinor, 1600000); // deposit excluded!
  assert.equal(metrics.depositLiabilityMinor, 1000000);

  const csv = buildFinanceExportCsv({
    hostelName: 'QA Hostel',
    period: '2026-12',
    metrics,
    entries: ledger.map((e) => ({
      effectiveDate: e.effectiveAt,
      sourceType: e.sourceType,
      sourceId: e.sourceId,
      description: e.description,
      totalDebitMinor: e.postings.reduce((sum, p) => sum + p.debitMinor, 0),
    })),
  });
  assert.ok(csv.includes("'=DANGEROUS_FORMULA_VENDOR"));

  // Phase 5: Monthly subscriber entitlement + one-use hashed QR scan
  const ent = evaluateMessEntitlement({
    slot: 'dinner',
    dailyRateMinor: 50000,
    subscription: {
      id: 'sub_stu1',
      state: 'active',
      includedSlots: ['breakfast', 'dinner'],
      startDate: '2026-12-01',
      endDate: '2026-12-31',
    },
    localDate: '2026-12-18',
  });
  assert.equal(ent.coveredBySubscription, true);
  assert.equal(ent.amountMinor, 0);

  const opaque = generateOpaqueMealToken('dinner');
  const hash = await sha256Hex(opaque);
  assert.equal(hash.length, 64);
  const firstScan = validateTokenRedemption({
    tokenState: 'issued',
    expiresAtIso: '2099-01-01T00:00:00.000Z',
    nowIso: '2026-12-18T12:00:00.000Z',
    orderState: 'ready',
    paymentVerified: true,
  });
  assert.equal(firstScan.ok, true);
  const replayScan = validateTokenRedemption({
    tokenState: 'redeemed',
    expiresAtIso: '2099-01-01T00:00:00.000Z',
    nowIso: '2026-12-18T12:01:00.000Z',
    orderState: 'served',
    paymentVerified: true,
  });
  assert.equal(replayScan.ok, false);

  // Phase 6 & 9: Confidential request excluded from 3D room indicators, non-confidential included
  const reqCheck = validateRequestTransition({
    requestType: 'staff_complaint',
    fromStatus: 'submitted',
    toStatus: 'assigned',
    actorRole: 'owner',
    actorUid: 'owner_1',
    isConfidential: true,
    accusedStaffUid: 'staff_9',
    assigneeUid: 'staff_9',
  });
  assert.equal(reqCheck.ok, false);

  const ind = computeRoomRequestIndicators([
    { roomId: 'r101', type: 'complaint', status: 'submitted', confidential: false },
    { roomId: 'r102', type: 'staff_complaint', status: 'submitted', confidential: true },
  ]);
  const adminScene = sanitizeSceneRoomsPayload({
    rooms: [
      { id: 'r101', buildingId: 'b1', number: '101', floor: 1 },
      { id: 'r102', buildingId: 'b1', number: '102', floor: 1 },
    ],
    beds: [{ roomId: 'r101', status: 'occupied' }],
    indicatorsByRoom: {
      r101: {
        activeCount: ind.rooms.r101.openCount,
        hasComplaint: ind.rooms.r101.complaintCount > 0,
        hasSuggestion: false,
        hasOtherRequest: false,
      },
    },
    includeAdminAlerts: true,
  });
  assert.equal(adminScene[0].hasActiveAlert, true);
  assert.equal(adminScene[1].hasActiveAlert, false);

  // Phase 8: AI insight matches canonical ledger figures
  const aiPayload = sanitizeAiFinancialPayload({
    hostelId: 'h_qa',
    period: '2026-12',
    sourceReportId: 'rep_2026-12',
    occupancyRatePct: 100,
    metrics,
    expenseItems: [{ category: 'utilities', amountMinor: 400000 }],
  });
  const aiRes = generateAiInsightWithGuardrails({
    payload: aiPayload,
    tenantOptInEnabled: true,
    monthlyTokenBudget: 5000,
    usedTokensCurrentMonth: 0,
    globalKillSwitchActive: false,
    activeModelVersion: 'mock-advisor-v1',
    scenario: 'normal',
  });
  assert.equal(aiRes.insight.citedProfitMinor, 1600000);
  assert.equal(aiRes.insight.citedDepositLiabilityMinor, 1000000);

  // Phase 9 Safety: Approved leave suppresses reminder
  const safetyRes = evaluateCheckInWindowDecision({
    studentUid: 'stu_1',
    studentDisplayName: 'Hamza',
    window: { id: 'w1', cutoffTimeLocal: '22:00', graceMinutes: 30, active: true },
    localDate: '2026-12-18',
    currentTimeLocalHHMM: '23:10',
    consent: {
      studentUid: 'stu_1',
      optedIn: true,
      allowOneTimeConfirm: false,
      consentVersion: 'safety-v1',
      expiresAtIso: '2027-01-01',
    },
    approvedLeavePresent: true,
  });
  assert.equal(safetyRes.status, 'excused_leave');
  assert.equal(safetyRes.shouldEmitNewReminder, false);
});
