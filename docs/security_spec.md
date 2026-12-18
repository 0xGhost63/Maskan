# Maskan Security Specification (Phases 1–7 Payload-First TDD)

## 1. Core Data Invariants
1. **Tenant Isolation (`hostels/{hid}`):** Every tenant subcollection document must belong to `hid` and match `data.hostelId == hid`. A member of Hostel A can never read or write Hostel B.
2. **No Self-Role Elevation:** A user cannot create or update their own `hostels/{hid}/members/{uid}` to `owner`, `manager`, or `active` without either being the hostel's `ownerUid` or being an authorized reviewer/platform admin.
3. **Hostel Creation Integrity:** A newly created `hostels/{hid}` document must set `ownerUid == request.auth.uid`, `status == 'active'`, `currency == 'PKR'`, and `timezone == 'Asia/Karachi'`.
4. **Immutable Audit Logs & Consents:** `hostels/{hid}/audit/{eventId}`, `platformAudit/{eventId}`, and `hostels/{hid}/consents/{uid}/versions/{consentId}` are append-only (`allow update, delete: if false`).
5. **Phase 2 Split-Collection PII Isolation:**
   - `hostels/{hid}/identityRecords/{uid}` and `hostels/{hid}/emergencyProfiles/{uid}` can ONLY be read by the student (`request.auth.uid == uid`), an authorized hostel reviewer (`owner`/`manager`), or `platformAdmin`. Other students are strictly denied.
   - `hostels/{hid}/directory/{uid}` exposes only `displayName`, `optIn`, and `active` to active members of the same hostel—never CNIC, phone, guardian, or health notes.
   - Rejected applicants may submit an `appealNote` on `registrations/{uid}` (`rejected -> pending`), while reviewers alone can transition to `verified`, `needs_correction`, or `rejected`.
   - Students or reviewers may delete `identityRecords/{uid}` (or mark it `purged`) to satisfy the Phase 2 retention/deletion requirement.
6. **Phase 3 Housing & Atomic Occupancy Invariants:**
   - Only hostel reviewers (`owner`/`manager` on active hostel) or `platformAdmin` can create/update `buildings`, `rooms`, `beds`, `occupancyLocks`, `assignments`, and `summaries/occupancy`.
   - Direct bed assignment only: `beds.status` is strictly `'available' | 'occupied' | 'unavailable'` (no `reserved` timer state).
   - Assigning or transferring a bed requires a corresponding atomic `occupancyLocks/{uid}` write verified via `existsAfter` / `getAfter`, and `occupancyLocks/{uid}` creation requires `registrations/{uid}.state == 'verified'`.
   - Terminal lock on `assignments/{assignmentId}`: only `'active'` assignments may transition once to `'transferred'` or `'checked_out'` with server `endAt == request.time`.
   - Default roommate visibility without PII: active verified hostel members may read `buildings`, `rooms`, `beds` (containing safe `occupantDisplayName` + `occupantUid` only), and `summaries/occupancy`, while `assignments` and `occupancyLocks` are restricted to own `uid` or reviewers.
7. **Phase 4 Billing, Receipts, Deposits & Double-Entry Ledger Invariants:**
   - Integer minor units (PKR paisa) only; all money fields are integers `>= 0`.
   - Invoice IDs are deterministic (`rent_{studentUid}_{period}`) for monthly rent runs and require a verified student registration. Only `owner` / `manager` / `accountant` (`isHostelFinance`) or `platformAdmin` can create or update `invoices`, `billingPolicies`, `paymentAllocations`, `receipts`, `ledger`, `outbox`, and `summaries/billing`.
   - Proof upload never marks an invoice paid: students may only create `payments/{paymentId}` with `state == 'submitted'`, `studentUid == request.auth.uid`, and an atomic `paymentRefs/{referenceKey}` idempotency lock (`existsAfter`). Students can never set `verified` or `reversed`, modify invoices, or write ledger entries.
   - `verifyPayment` and `recordCashPayment` require `isHostelFinance`, verify `amountMinor <= remainingInvoiceBalance`, and atomically create a unique `receipts/{receiptId}` (`existsAfter`), `paymentAllocations/{allocationId}`, balanced `ledger/{entryId}`, and `outbox/{eventId}`.
   - Reversals never edit posted ledger entries or receipts: `reversePayment` marks the payment `'reversed'`, supersedes the original receipt, issues a linked `'correction_receipt'`, appends a compensating `paymentAllocations` record and compensating `ledger` entry, and reopens the invoice balance.
   - Security deposits (`deposits/{uid}` and `depositEvents/{eventId}`) are tracked as a separate `Deposit Liability` (`heldMinor == receivedMinor - deductedMinor - refundedMinor >= 0`) and never recognized as rent revenue. Students may only submit a `disputeNote` (`state: 'disputed'`) on their own deposit when `deductedMinor > 0`.
   - Every `ledger/{entryId}` is strictly append-only (`allow update, delete: if false`) with `totalDebitMinor == totalCreditMinor > 0`.
8. **Phase 5 Mess Plans, Subscriptions & One-Use Hashed QR Tokens:**
   - Only `owner` / `manager` (`isHostelReviewer`) or `platformAdmin` can create/update `messPlans` (`monthly` or `daily`, slot capacities, cutoffs, menus, cancellation policy).
   - Active verified students may request a `messSubscriptions/sub_{uid}` (`pending_approval`), pause, or cancel their own subscription, while only `isHostelReviewer` can approve (`active`). Monthly invoices include active mess plans once (`Mess Revenue`) without double-charging covered daily meals.
   - `mealOrders` use deterministic ID `meal_{uid}_{localDate}_{slot}` preventing duplicate orders for the same student/date/slot. Daily non-subscribers require a paid/verified daily meal invoice before `issueMealToken` is permitted.
   - `mealTokens/{tokenHash}` stores only the SHA-256 hash of the opaque QR token (no CNIC/phone). Atomic `redeemMealToken` requires `isHostelMessStaff` (`owner`, `manager`, `staff`), validates `state == 'issued'`, unexpired window, and atomically updates `mealTokens` + `mealOrders` via `getAfter` so concurrent scans yield at most one winner.
   - Regenerating an expired/unused QR revokes the previous `mealTokens` entry (`issued -> revoked`) before issuing the new hash.
9. **Phase 6 Requests, Confidential Complaints, Rules & Durable Inbox:**
   - `requests/{requestId}` uses strict versioned state transitions (`version == existing.version + 1`) across permission requests (`submitted -> in_review -> approved | rejected`) and service/complaint workflows (`submitted -> in_review -> assigned -> resolved -> closed` with reopen/escalate).
   - `staff_complaint` enforces `confidential == true`, stores sensitive details in `requestPrivate/{requestId}`, cannot be assigned to staff (`assignedToUid` blocked), and denies read access to any `accusedStaffUid`.
   - Assigned staff may only read/resolve non-confidential requests explicitly assigned to them (`assignedToUid == request.auth.uid`).
   - `rules/{versionId}` is immutable once published (no retroactive edits); `ruleAcks/{uid}_{versionId}` is append-only per student (`uid == request.auth.uid`).
   - `announcements` and `notifications/{uid}/items` provide a durable inbox decoupled from FCM delivery, and `summaries/roomRequestIndicators` is restricted to `isHostelReviewer` / `isPlatformAdmin`.
10. **Phase 7 Staff, Payroll, Expenses, Accrual/Cash Reports & F15 Platform Ops:**
   - `staff/{staffId}` and `staffPrivate/{staffId}` separate operational role/salary schedules from restricted phone/CNIC/bank details; unrelated staff cannot view other employees' salaries or payslips. Terminating staff revokes active member access.
   - `payroll/{staffId}_{period}` enforces one obligation per employee-period. `approvePayroll` posts `DR Salary Expense / CR Payroll Payable`; `recordSalaryPayout` posts `DR Payroll Payable / CR Cash` (never double-counting salary as expense on payout).
   - `expenses/{expenseId}` posts balanced `DR Operating Expense / CR Cash` and reversals append compensating ledger entries without editing originals.
   - `financeReports/{reportId}` computes Accrual Operating Profit separately from Cash Net Flow and excludes held `Deposit Liability` from profit. CSV exports neutralize formula-injection prefixes (`=`, `+`, `-`, `@`, `\t`, `\r`) and write an audit log.
   - F15 platform operations (`platformSupportCases`, `platformAccessGrants`) enforce `isPlatformStaff()` / `isPlatformAdmin()`, prevent self-approval of access grants, and never expose raw ledger or student PII.
11. **Phase 8 AI Financial Assistant, Privacy-Preserving Chat & AI Telemetry (F10, F11, F15):**
   - **Read-Only Sanitized AI (`aiConfigs`, `aiInsights`):** AI receives only authorized aggregated financial figures by category/period — never CNICs, phone numbers, chat content, student names, or raw receipts. Every generated insight cites numeric report metrics verified against `FinanceReportSnapshot`; mismatched figures are rejected and replaced with a deterministic fallback report. AI cannot mutate ledger, payroll, prices, or payments; owner/accountant accepts or ignores insights manually.
   - **Kill Switch & Redacted AI Telemetry (`platformAiPolicy`, `platformAiTelemetry`):** Platform admin controls global AI kill switches and views redacted latency/request/fallback/cost metrics with zero prompts, PII, or hostel financial rows.
   - **Privacy-Preserving Hostel Chat (`conversations`, `messages`, `blocks`, `chatReports`):** Conversations and messages are readable ONLY by listed active hostel members; owners/managers cannot browse private student chats by default. 1:1 chats use deterministic `dm_{minUid}_{maxUid}` IDs and Firestore Rules block message creation if either participant has a `blocks/{blocker}_{blocked}` record. Message IDs include `clientRequestId` deduplication and rate limiting. Moderators (`owner`/`manager`) may review and hide ONLY explicitly reported message snippets (`chatReports`), generating an audit log.
12. **Phase 9 Whole-Hostel Property Visualization & Voluntary Safety Check-Ins (F12–F13):**
   - **Whole-Hostel Assets & 3D Mapping (`properties/{assetId}`):** Managed solely by `isHostelReviewer` / `isPlatformAdmin` via validated upload intents (`property_photo`, `gltf_scene`, `parametric_layout`). `meshToRoomMap` maps `meshId -> roomId` with zero student names, CNICs, or alert/complaint text. Only `published` assets are readable by active members.
   - **Sanitized Room Alert Indicators (`summaries/roomRequestIndicators`):** Restricted strictly to `isHostelReviewer` / `isPlatformAdmin`. Students can never view other students' complaints, suggestions, or alert badges. Clicking a room in Admin 3D View reads authorized requests while preserving Phase 6 `requestPrivate` confidential complaint isolation.
   - **Voluntary Safety Check-Ins (`safetyWindows`, `safetyConsents`, `checkIns`):** Opt-in default-off (`safetyConsents/{uid}` managed solely by the student with `consentVersion` & `expiresAtIso`); no continuous GPS tracking or coordinate history. `checkIns` store deterministic `chk_{uid}_{localDate}_{windowId}` events (`confirmed | unknown | overdue | excused_leave`) so duplicate evaluations never emit duplicate alerts, approved `leave` requests suppress overdue reminders, and students/reviewers may delete expired check-in records.
13. **Temporal Integrity:** All `createdAt`, `updatedAt`, `startAt`, `endAt`, `issuedAt`, `verifiedAt`, `reversedAt`, `consumedAt`, `revokedAt`, `acknowledgedAt`, `readAt`, `sentAt`, `recordedAt`, and `grantedAt` timestamps must match `request.time`.
14. **Verified Auth Gate:** All writes require `request.auth != null && request.auth.token.email_verified == true`.

## 2. "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Unauthenticated Read/Write:** Any read or write with `request.auth == null`.
2. **Unverified Email Spoof:** Write where `request.auth.token.email == 'maskanappofficial@gmail.com'` but `email_verified == false`.
3. **Self-Assigned Owner Membership:** Student creates `/hostels/h1/members/stu1` with `{ role: 'owner', status: 'active' }`.
4. **Cross-Tenant Read:** Active member of `h1` tries `get(/hostels/h2/identityRecords/stu2)` or `list(/hostels/h2/beds)`.
5. **Other Student PII Scraping:** Student `stu1` calls `list` or `get` on `/hostels/h1/emergencyProfiles/stu2`, `/hostels/h1/identityRecords`, or `/hostels/h1/assignments` without `studentUid == stu1`.
6. **Shadow Field Injection:** User creates `/hostels/h1/beds/b1` or `/hostels/h1/directory/stu1` with an extra ghost field (`{ cnicMasked: '35202-...' }`).
7. **ID Poisoning:** Create `/hostels/` or `/hostels/h1/rooms/` with a 200-character ID or invalid characters (`../hack`).
8. **Backdated Consent/Assignment Timestamp:** Create `/hostels/h1/consents/stu1/versions/v1` with client-forged `grantedAt`, or `/hostels/h1/assignments/a1` with forged `startAt`.
9. **Audit Log & History Tampering:** Owner tries `update` or `delete` on `/hostels/h1/audit/e1`, or mutates a `checked_out` assignment back to `active`.
10. **Hostel Suspension Bypass:** Suspended hostel owner tries to create `/hostels/h1/rooms/r1` or `/hostels/h1/invites/inv1` while hostel `status == 'suspended'`.
11. **Unverified Student Bed Lock / Orphaned Bed Occupation:** Reviewer attempts to create `occupancyLocks/unverifiedStu` for a `pending` registration, or sets `beds/b1.status = 'occupied'` without updating `occupancyLocks/{uid}` atomically.
12. **Student Housing Mutation / Platform Escalation:** Student tries to update `/hostels/h1/beds/b1` to claim a bed, or hostel owner tries to write `/platformMembers/owner1` with `{ role: 'platform_admin', active: true }`.
