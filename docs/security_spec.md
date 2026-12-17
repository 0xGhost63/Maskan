# Maskan Security Specification (Phases 1–6 Payload-First TDD)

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
10. **Temporal Integrity:** All `createdAt`, `updatedAt`, `startAt`, `endAt`, `issuedAt`, `verifiedAt`, `reversedAt`, `consumedAt`, `revokedAt`, `acknowledgedAt`, `readAt`, and `grantedAt` timestamps must match `request.time`.
11. **Verified Auth Gate:** All writes require `request.auth != null && request.auth.token.email_verified == true`.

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
