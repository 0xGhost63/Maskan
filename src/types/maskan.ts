export type ConsoleRole = 'owner' | 'student' | 'developer' | 'docs';

export type TenantStatus = 'active' | 'suspended';

export interface Hostel {
  id: string;
  name: string;
  city: string;
  address?: string;
  category?: 'boys' | 'girls' | 'coed';
  floorsCount?: number;
  totalRoomsCapacity?: number;
  curfewTime?: string;
  facilities?: string[];
  adminName?: string;
  adminEmail?: string;
  adminPhone?: string;
  payoutAccount?: string;
  status: TenantStatus;
  timezone: 'Asia/Karachi';
  currency: 'PKR';
  monthlyRentMinor: number; // integer paisa
  dailyMessRateMinor: number;
  monthlyMessRateMinor: number;
  defaultDepositMinor: number;
}

export type RegistrationState = 'pending' | 'needs_correction' | 'verified' | 'rejected';

export interface StudentProfile {
  uid: string;
  hostelId: string;
  displayName: string;
  email?: string;
  phone: string;
  cnicMasked: string;
  cnicValidFormat: boolean;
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
  consentVersion: string;
  registrationState: RegistrationState;
  decisionReason?: string;
  directoryOptIn: boolean;
  submittedAt: string;
}

export interface Building {
  id: string;
  hostelId: string;
  name: string;
  floors: number;
}

export interface Room {
  id: string;
  hostelId: string;
  buildingId: string;
  number: string;
  floor: number;
  baseRateMinor: number;
}

export type BedStatus = 'available' | 'reserved' | 'occupied' | 'unavailable';

export interface Bed {
  id: string;
  hostelId: string;
  roomId: string;
  label: string;
  status: BedStatus;
  studentUid?: string;
  reservedUntil?: string;
}

export type VehicleStatus = 'pending' | 'approved' | 'rejected' | 'revoked';

export interface Vehicle {
  id: string;
  hostelId: string;
  studentUid: string;
  normalizedPlate: string;
  type: 'motorcycle' | 'car' | 'bicycle';
  status: VehicleStatus;
}

export interface GateEvent {
  id: string;
  hostelId: string;
  vehicleId?: string;
  plate: string;
  direction: 'in' | 'out';
  flaggedUnknown: boolean;
  observedAt: string;
  staffName: string;
}

export type InvoiceState = 'open' | 'partial' | 'paid' | 'void';

export interface InvoiceLine {
  label: string;
  amountMinor: number;
  category: 'rent' | 'mess' | 'fine';
}

export interface Invoice {
  id: string;
  hostelId: string;
  studentUid: string;
  period: string; // YYYY-MM or YYYY-MM-DD
  lines: InvoiceLine[];
  totalMinor: number;
  paidMinor: number;
  dueAt: string;
  state: InvoiceState;
}

export type PaymentState = 'submitted' | 'verified' | 'rejected' | 'reversed';

export interface Payment {
  id: string;
  hostelId: string;
  invoiceId: string;
  studentUid: string;
  method: 'bank_transfer' | 'cash' | 'easypaisa_manual' | 'jazzcash_manual' | 'safepay_sandbox';
  amountMinor: number;
  referenceKey: string;
  proofNote: string;
  state: PaymentState;
  createdAt: string;
  verifiedAt?: string;
  receiptSerial?: string;
}

export interface DepositAccount {
  studentUid: string;
  hostelId: string;
  requiredMinor: number;
  heldMinor: number;
  deductedMinor: number;
  refundedMinor: number;
}

export interface LedgerPosting {
  account:
    | 'Accounts Receivable'
    | 'Cash'
    | 'Rent Revenue'
    | 'Mess Revenue'
    | 'Deposit Liability'
    | 'Salary Expense'
    | 'Payroll Payable'
    | 'Operating Expense';
  debitMinor: number;
  creditMinor: number;
}

export interface LedgerEntry {
  id: string;
  hostelId: string;
  sourceType: 'invoice' | 'payment' | 'deposit' | 'payroll' | 'expense' | 'reversal';
  sourceId: string;
  description: string;
  effectiveAt: string;
  postings: LedgerPosting[];
  reversalOf?: string;
}

export interface MessSubscription {
  id: string;
  hostelId: string;
  studentUid: string;
  planName: string;
  state: 'active' | 'paused';
  rateMinor: number;
}

export interface MealOrder {
  id: string;
  hostelId: string;
  studentUid: string;
  localDate: string;
  slot: 'breakfast' | 'lunch' | 'dinner';
  entitlementSource: 'subscription' | 'daily_paid';
  amountMinor: number;
  tokenCode: string;
  paymentReference?: string;
  state: 'issued' | 'redeemed' | 'expired' | 'cancelled';
  redeemedAt?: string;
}

export type RequestType =
  | 'leave'
  | 'guest'
  | 'complaint'
  | 'staff_complaint'
  | 'suggestion'
  | 'cleaning'
  | 'query';

export type RequestStatus = 'submitted' | 'in_review' | 'assigned' | 'approved' | 'rejected' | 'resolved' | 'closed';

export interface HostelRequest {
  id: string;
  hostelId: string;
  studentUid: string;
  roomId?: string;
  type: RequestType;
  title: string;
  details: string;
  confidential: boolean;
  assignedTo?: string;
  status: RequestStatus;
  version: number;
  decisionReason?: string;
  createdAt: string;
}

export interface HostelRule {
  versionId: string;
  hostelId: string;
  title: string;
  summary: string;
  effectiveAt: string;
  acknowledgedByUids: string[];
}

export interface Announcement {
  id: string;
  hostelId: string;
  title: string;
  body: string;
  createdAt: string;
}

export interface StaffMember {
  id: string;
  hostelId: string;
  name: string;
  role: 'manager' | 'accountant' | 'gate_staff' | 'mess_staff' | 'cleaning_staff';
  salaryMinor: number;
  active: boolean;
  lastPaidPeriod?: string;
}

export interface SafetyCheckIn {
  id: string;
  hostelId: string;
  studentUid: string;
  windowLabel: string;
  status: 'confirmed' | 'unknown' | 'overdue';
  optedIn: boolean;
  updatedAt: string;
}

export interface PlatformAuditEvent {
  id: string;
  actor: string;
  action: string;
  targetHostelId?: string;
  reasonCode: string;
  outcome: 'allowed' | 'denied';
  timestamp: string;
}

export interface PlatformSupportGrant {
  id: string;
  caseId: string;
  hostelId: string;
  requestedBy: string;
  approvedBy?: string;
  purpose: string;
  status: 'pending_approval' | 'active' | 'revoked' | 'expired';
  expiresAt: string;
}

export interface BackgroundJob {
  id: string;
  name: string;
  hostelId: string;
  status: 'healthy' | 'failed' | 'retrying';
  attempts: number;
  lastRunAt: string;
  redactedError?: string;
}
