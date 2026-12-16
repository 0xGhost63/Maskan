import {
  Announcement,
  BackgroundJob,
  Bed,
  Building,
  DepositAccount,
  GateEvent,
  Hostel,
  HostelRequest,
  HostelRule,
  Invoice,
  LedgerEntry,
  MealOrder,
  MessSubscription,
  Payment,
  PlatformAuditEvent,
  PlatformSupportGrant,
  Room,
  SafetyCheckIn,
  StaffMember,
  StudentProfile,
  Vehicle,
} from '../types/maskan';

export interface MaskanState {
  hostels: Hostel[];
  students: StudentProfile[];
  buildings: Building[];
  rooms: Room[];
  beds: Bed[];
  vehicles: Vehicle[];
  gateEvents: GateEvent[];
  invoices: Invoice[];
  payments: Payment[];
  deposits: DepositAccount[];
  ledger: LedgerEntry[];
  messSubscriptions: MessSubscription[];
  mealOrders: MealOrder[];
  requests: HostelRequest[];
  rules: HostelRule[];
  announcements: Announcement[];
  staff: StaffMember[];
  checkIns: SafetyCheckIn[];
  platformAudit: PlatformAuditEvent[];
  supportGrants: PlatformSupportGrant[];
  jobs: BackgroundJob[];
}

export const INITIAL_MASKAN_STATE: MaskanState = {
  hostels: [
    {
      id: 'hst_alnoor_lhr',
      name: 'Al-Noor Residency',
      city: 'Lahore (Johar Town)',
      status: 'active',
      timezone: 'Asia/Karachi',
      currency: 'PKR',
      monthlyRentMinor: 1200000, // PKR 12,000
      dailyMessRateMinor: 35000, // PKR 350
      monthlyMessRateMinor: 750000, // PKR 7,500
      defaultDepositMinor: 500000, // PKR 5,000
    },
    {
      id: 'hst_margalla_isb',
      name: 'Margalla Scholars Lodge',
      city: 'Islamabad (H-11)',
      status: 'active',
      timezone: 'Asia/Karachi',
      currency: 'PKR',
      monthlyRentMinor: 1500000, // PKR 15,000
      dailyMessRateMinor: 40000, // PKR 400
      monthlyMessRateMinor: 850000, // PKR 8,500
      defaultDepositMinor: 1000000, // PKR 10,000
    },
  ],
  students: [
    {
      uid: 'stu_hamza',
      hostelId: 'hst_alnoor_lhr',
      displayName: 'Hamza Tariq',
      phone: '+923001112233',
      cnicMasked: '35202-****412-1',
      cnicValidFormat: true,
      guardianName: 'Tariq Mahmood',
      guardianPhone: '+923214445566',
      guardianOccupation: 'School Teacher',
      address: 'Satellite Town, Gujranwala',
      bloodGroup: 'O+',
      consentVersion: 'v1.2',
      registrationState: 'verified',
      directoryOptIn: true,
      submittedAt: '2026-11-02',
    },
    {
      uid: 'stu_bilal',
      hostelId: 'hst_alnoor_lhr',
      displayName: 'Bilal Ahmed',
      phone: '+923339998877',
      cnicMasked: '37405-****891-3',
      cnicValidFormat: true,
      guardianName: 'Nisar Ahmed',
      guardianPhone: '+923015556677',
      guardianOccupation: 'Retired Civil Servant',
      address: 'Chaklala Scheme III, Rawalpindi',
      bloodGroup: 'B+',
      consentVersion: 'v1.2',
      registrationState: 'verified',
      directoryOptIn: true,
      submittedAt: '2026-11-05',
    },
    {
      uid: 'stu_usman',
      hostelId: 'hst_alnoor_lhr',
      displayName: 'Usman Raza',
      phone: '+923451234567',
      cnicMasked: '33100-****334-7',
      cnicValidFormat: true,
      guardianName: 'Razaullah Khan',
      guardianPhone: '+923007778899',
      guardianOccupation: 'Textile Supervisor',
      address: 'Peoples Colony, Faisalabad',
      consentVersion: 'v1.2',
      registrationState: 'pending',
      directoryOptIn: false,
      submittedAt: '2026-12-15',
    },
    {
      uid: 'stu_saad_isb',
      hostelId: 'hst_margalla_isb',
      displayName: 'Saad Farooq',
      phone: '+923128889900',
      cnicMasked: '61101-****221-5',
      cnicValidFormat: true,
      guardianName: 'Farooq Iqbal',
      guardianPhone: '+923002223344',
      guardianOccupation: 'Engineer',
      address: 'Hayatabad Phase 4, Peshawar',
      bloodGroup: 'A+',
      consentVersion: 'v1.2',
      registrationState: 'verified',
      directoryOptIn: true,
      submittedAt: '2026-10-18',
    },
  ],
  buildings: [
    { id: 'bld_main_lhr', hostelId: 'hst_alnoor_lhr', name: 'Block A (Main)', floors: 2 },
    { id: 'bld_isb', hostelId: 'hst_margalla_isb', name: 'North Wing', floors: 2 },
  ],
  rooms: [
    { id: 'rm_101', hostelId: 'hst_alnoor_lhr', buildingId: 'bld_main_lhr', number: '101', floor: 1, baseRateMinor: 1200000 },
    { id: 'rm_102', hostelId: 'hst_alnoor_lhr', buildingId: 'bld_main_lhr', number: '102', floor: 1, baseRateMinor: 1200000 },
    { id: 'rm_201', hostelId: 'hst_alnoor_lhr', buildingId: 'bld_main_lhr', number: '201', floor: 2, baseRateMinor: 1400000 },
    { id: 'rm_202', hostelId: 'hst_alnoor_lhr', buildingId: 'bld_main_lhr', number: '202', floor: 2, baseRateMinor: 1400000 },
    { id: 'rm_isb_1', hostelId: 'hst_margalla_isb', buildingId: 'bld_isb', number: 'A-01', floor: 1, baseRateMinor: 1500000 },
  ],
  beds: [
    { id: 'bed_101_a', hostelId: 'hst_alnoor_lhr', roomId: 'rm_101', label: '101-A', status: 'occupied', studentUid: 'stu_hamza' },
    { id: 'bed_101_b', hostelId: 'hst_alnoor_lhr', roomId: 'rm_101', label: '101-B', status: 'occupied', studentUid: 'stu_bilal' },
    { id: 'bed_102_a', hostelId: 'hst_alnoor_lhr', roomId: 'rm_102', label: '102-A', status: 'available' },
    { id: 'bed_102_b', hostelId: 'hst_alnoor_lhr', roomId: 'rm_102', label: '102-B', status: 'reserved', reservedUntil: '2026-12-20' },
    { id: 'bed_201_a', hostelId: 'hst_alnoor_lhr', roomId: 'rm_201', label: '201-A', status: 'available' },
    { id: 'bed_201_b', hostelId: 'hst_alnoor_lhr', roomId: 'rm_201', label: '201-B', status: 'unavailable' },
    { id: 'bed_202_a', hostelId: 'hst_alnoor_lhr', roomId: 'rm_202', label: '202-A', status: 'available' },
    { id: 'bed_isb_1a', hostelId: 'hst_margalla_isb', roomId: 'rm_isb_1', label: 'A01-A', status: 'occupied', studentUid: 'stu_saad_isb' },
    { id: 'bed_isb_1b', hostelId: 'hst_margalla_isb', roomId: 'rm_isb_1', label: 'A01-B', status: 'available' },
  ],
  vehicles: [
    { id: 'veh_1', hostelId: 'hst_alnoor_lhr', studentUid: 'stu_hamza', normalizedPlate: 'LEA224910', type: 'motorcycle', status: 'approved' },
    { id: 'veh_2', hostelId: 'hst_alnoor_lhr', studentUid: 'stu_bilal', normalizedPlate: 'RIK241122', type: 'motorcycle', status: 'pending' },
  ],
  gateEvents: [
    { id: 'gate_1', hostelId: 'hst_alnoor_lhr', vehicleId: 'veh_1', plate: 'LEA224910', direction: 'in', flaggedUnknown: false, observedAt: '2026-12-16 09:15', staffName: 'Aslam (Gate)' },
  ],
  invoices: [
    {
      id: 'rent_stu_hamza_2026-12',
      hostelId: 'hst_alnoor_lhr',
      studentUid: 'stu_hamza',
      period: '2026-12',
      lines: [
        { label: 'Monthly Rent (Room 101)', amountMinor: 1200000, category: 'rent' },
        { label: 'Late Fee (Approved)', amountMinor: 50000, category: 'fine' },
      ],
      totalMinor: 1250000,
      paidMinor: 1000000,
      dueAt: '2026-12-10',
      state: 'partial',
    },
    {
      id: 'rent_stu_bilal_2026-12',
      hostelId: 'hst_alnoor_lhr',
      studentUid: 'stu_bilal',
      period: '2026-12',
      lines: [
        { label: 'Monthly Rent (Room 101)', amountMinor: 1200000, category: 'rent' },
        { label: 'Monthly Mess Plan', amountMinor: 750000, category: 'mess' },
      ],
      totalMinor: 1950000,
      paidMinor: 0,
      dueAt: '2026-12-10',
      state: 'open',
    },
    {
      id: 'rent_stu_saad_2026-12',
      hostelId: 'hst_margalla_isb',
      studentUid: 'stu_saad_isb',
      period: '2026-12',
      lines: [{ label: 'Monthly Rent (A-01)', amountMinor: 1500000, category: 'rent' }],
      totalMinor: 1500000,
      paidMinor: 1500000,
      dueAt: '2026-12-10',
      state: 'paid',
    },
  ],
  payments: [
    {
      id: 'pay_1',
      hostelId: 'hst_alnoor_lhr',
      invoiceId: 'rent_stu_hamza_2026-12',
      studentUid: 'stu_hamza',
      method: 'bank_transfer',
      amountMinor: 1000000,
      referenceKey: 'MEEZAN-20261208-9912',
      proofNote: 'Meezan Bank transfer slip verified against statement',
      state: 'verified',
      createdAt: '2026-12-08',
      verifiedAt: '2026-12-08',
      receiptSerial: 'ALN-2026-0041',
    },
    {
      id: 'pay_2',
      hostelId: 'hst_alnoor_lhr',
      invoiceId: 'rent_stu_bilal_2026-12',
      studentUid: 'stu_bilal',
      method: 'easypaisa_manual',
      amountMinor: 1950000,
      referenceKey: 'EP-20261215-4410',
      proofNote: 'Student uploaded EasyPaisa transfer screenshot (awaiting bank check)',
      state: 'submitted',
      createdAt: '2026-12-15',
    },
  ],
  deposits: [
    { studentUid: 'stu_hamza', hostelId: 'hst_alnoor_lhr', requiredMinor: 500000, heldMinor: 500000, deductedMinor: 0, refundedMinor: 0 },
    { studentUid: 'stu_bilal', hostelId: 'hst_alnoor_lhr', requiredMinor: 500000, heldMinor: 500000, deductedMinor: 0, refundedMinor: 0 },
    { studentUid: 'stu_saad_isb', hostelId: 'hst_margalla_isb', requiredMinor: 1000000, heldMinor: 1000000, deductedMinor: 0, refundedMinor: 0 },
  ],
  ledger: [
    {
      id: 'led_1',
      hostelId: 'hst_alnoor_lhr',
      sourceType: 'invoice',
      sourceId: 'rent_stu_hamza_2026-12',
      description: 'Dec 2026 Rent + Approved Fine (Hamza Tariq)',
      effectiveAt: '2026-12-01',
      postings: [
        { account: 'Accounts Receivable', debitMinor: 1250000, creditMinor: 0 },
        { account: 'Rent Revenue', debitMinor: 0, creditMinor: 1250000 },
      ],
    },
    {
      id: 'led_2',
      hostelId: 'hst_alnoor_lhr',
      sourceType: 'payment',
      sourceId: 'pay_1',
      description: 'Verified Partial Rent Payment (ALN-2026-0041)',
      effectiveAt: '2026-12-08',
      postings: [
        { account: 'Cash', debitMinor: 1000000, creditMinor: 0 },
        { account: 'Accounts Receivable', debitMinor: 0, creditMinor: 1000000 },
      ],
    },
    {
      id: 'led_3',
      hostelId: 'hst_alnoor_lhr',
      sourceType: 'deposit',
      sourceId: 'dep_hamza',
      description: 'Security Deposit Held (Hamza Tariq — Liability)',
      effectiveAt: '2026-11-02',
      postings: [
        { account: 'Cash', debitMinor: 500000, creditMinor: 0 },
        { account: 'Deposit Liability', debitMinor: 0, creditMinor: 500000 },
      ],
    },
    {
      id: 'led_4',
      hostelId: 'hst_alnoor_lhr',
      sourceType: 'invoice',
      sourceId: 'rent_stu_bilal_2026-12',
      description: 'Dec 2026 Rent + Mess (Bilal Ahmed)',
      effectiveAt: '2026-12-01',
      postings: [
        { account: 'Accounts Receivable', debitMinor: 1950000, creditMinor: 0 },
        { account: 'Rent Revenue', debitMinor: 0, creditMinor: 1200000 },
        { account: 'Mess Revenue', debitMinor: 0, creditMinor: 750000 },
      ],
    },
    {
      id: 'led_5',
      hostelId: 'hst_alnoor_lhr',
      sourceType: 'expense',
      sourceId: 'exp_wapda_dec',
      description: 'LESCO / Generator Diesel Expense',
      effectiveAt: '2026-12-11',
      postings: [
        { account: 'Operating Expense', debitMinor: 420000, creditMinor: 0 },
        { account: 'Cash', debitMinor: 0, creditMinor: 420000 },
      ],
    },
  ],
  messSubscriptions: [
    { id: 'msub_1', hostelId: 'hst_alnoor_lhr', studentUid: 'stu_bilal', planName: 'Full Monthly Mess (2 Meals)', state: 'active', rateMinor: 750000 },
  ],
  mealOrders: [
    {
      id: 'meal_1',
      hostelId: 'hst_alnoor_lhr',
      studentUid: 'stu_hamza',
      localDate: '2026-12-16',
      slot: 'dinner',
      entitlementSource: 'daily_paid',
      amountMinor: 35000,
      tokenCode: 'MSK-QR-8841-D',
      state: 'issued',
    },
    {
      id: 'meal_2',
      hostelId: 'hst_alnoor_lhr',
      studentUid: 'stu_bilal',
      localDate: '2026-12-16',
      slot: 'dinner',
      entitlementSource: 'subscription',
      amountMinor: 0,
      tokenCode: 'MSK-QR-5190-D',
      state: 'issued',
    },
  ],
  requests: [
    {
      id: 'req_1',
      hostelId: 'hst_alnoor_lhr',
      studentUid: 'stu_hamza',
      roomId: 'rm_101',
      type: 'complaint',
      title: 'Water heater pressure low in Room 101',
      details: 'Geyser hot water pressure drops sharply after 8 PM.',
      confidential: false,
      assignedTo: 'Kamran (Maintenance)',
      status: 'assigned',
      version: 2,
      createdAt: '2026-12-15',
    },
    {
      id: 'req_2',
      hostelId: 'hst_alnoor_lhr',
      studentUid: 'stu_bilal',
      roomId: 'rm_201',
      type: 'suggestion',
      title: 'Add study lamp socket near Floor 2 corridor',
      details: 'Extra UPS-backed power strip for exam week.',
      confidential: false,
      status: 'submitted',
      version: 1,
      createdAt: '2026-12-16',
    },
    {
      id: 'req_3',
      hostelId: 'hst_alnoor_lhr',
      studentUid: 'stu_hamza',
      roomId: 'rm_101',
      type: 'staff_complaint',
      title: 'Confidential conduct report (Owner-only)',
      details: 'Reported late-night gate rudeness — restricted to Owner/Independent Manager.',
      confidential: true,
      status: 'in_review',
      version: 1,
      createdAt: '2026-12-16',
    },
  ],
  rules: [
    {
      versionId: 'rules_v2_2026',
      hostelId: 'hst_alnoor_lhr',
      title: 'Hostel Conduct, Gate & Quiet Hours Policy (v2.0)',
      summary: 'Main gate closes at 11:30 PM (voluntary check-in available). Guests require prior owner approval. Rent due on the 10th of each month.',
      effectiveAt: '2026-12-01',
      acknowledgedByUids: ['stu_hamza'],
    },
  ],
  announcements: [
    {
      id: 'ann_1',
      hostelId: 'hst_alnoor_lhr',
      title: 'Generator Maintenance Window',
      body: 'Backup generator servicing scheduled Thursday 2:00 PM – 3:30 PM.',
      createdAt: '2026-12-15',
    },
  ],
  staff: [
    { id: 'stf_1', hostelId: 'hst_alnoor_lhr', name: 'Aslam Khan', role: 'gate_staff', salaryMinor: 3200000, active: true, lastPaidPeriod: '2026-11' },
    { id: 'stf_2', hostelId: 'hst_alnoor_lhr', name: 'Tariq Chef', role: 'mess_staff', salaryMinor: 4000000, active: true, lastPaidPeriod: '2026-11' },
    { id: 'stf_3', hostelId: 'hst_alnoor_lhr', name: 'Sajid Ali', role: 'accountant', salaryMinor: 4800000, active: true, lastPaidPeriod: '2026-11' },
  ],
  checkIns: [
    { id: 'chk_1', hostelId: 'hst_alnoor_lhr', studentUid: 'stu_hamza', windowLabel: 'Night Curfew (23:30 PKT)', status: 'confirmed', optedIn: true, updatedAt: '2026-12-15 23:10' },
    { id: 'chk_2', hostelId: 'hst_alnoor_lhr', studentUid: 'stu_bilal', windowLabel: 'Night Curfew (23:30 PKT)', status: 'unknown', optedIn: true, updatedAt: '2026-12-15 23:35' },
  ],
  platformAudit: [
    {
      id: 'pa_1',
      actor: 'platform_admin_01',
      action: 'PROVISION_HOSTEL',
      targetHostelId: 'hst_alnoor_lhr',
      reasonCode: 'PILOT_ONBOARDING',
      outcome: 'allowed',
      timestamp: '2026-11-01 10:00 UTC',
    },
    {
      id: 'pa_2',
      actor: 'owner_alnoor',
      action: 'CALL_PLATFORM_LIST_TENANTS',
      reasonCode: 'ROLE_BOUNDARY_CHECK',
      outcome: 'denied',
      timestamp: '2026-12-14 08:22 UTC',
    },
  ],
  supportGrants: [
    {
      id: 'gr_1',
      caseId: 'CASE-1042',
      hostelId: 'hst_alnoor_lhr',
      requestedBy: 'support_agent_02',
      purpose: 'Verify failed receipt PDF generation metadata (no CNIC/chat access)',
      status: 'pending_approval',
      expiresAt: '2026-12-17 18:00 UTC',
    },
  ],
  jobs: [
    { id: 'job_inv_dec', name: 'generateMonthlyInvoices (2026-12)', hostelId: 'hst_alnoor_lhr', status: 'healthy', attempts: 1, lastRunAt: '2026-12-01 00:05 PKT' },
    { id: 'job_rcpt_42', name: 'renderReceiptPdf (outbox)', hostelId: 'hst_alnoor_lhr', status: 'failed', attempts: 2, lastRunAt: '2026-12-15 16:40 PKT', redactedError: 'STORAGE_TRANSIENT_TIMEOUT (redacted)' },
  ],
};
