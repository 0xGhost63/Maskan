# MASKAN — System Architecture

Version 2.0 | 2026-12-16 | Proposed architecture, not deployed

## 1. Architecture overview

A modular serverless, multi-tenant architecture is recommended. Start with one codebase and separate frontend apps, not microservices for every feature. All consoles use the same canonical data and business functions. Firebase handles identity, data storage, file storage and messaging. Cloud Functions handles privileged business operations. External integrations are adapters, not sources of internal authority.

![Architecture overview](architecture.svg)

```mermaid
flowchart TD
  S[Student Flutter web and mobile] --> A[Firebase Auth]
  O[Owner Flutter web and future mobile] --> A
  S --> C[Cloud Functions API]
  O --> C
  S --> R[Firestore rules-scoped reads]
  O --> R
  S --> U[Storage staging upload]
  O --> U
  A -. ID token .-> C
  C --> D[(Cloud Firestore)]
  R --> D
  U --> W[File validation worker]
  W --> F[(Private Storage)]
  W --> D
  C --> F
  C --> X[Outbox and scheduled jobs]
  X --> D
  X --> N[FCM]
  N --> S
  N --> O
  C --> P[Optional payment adapter]
  C --> I[Optional aggregate AI adapter]
```

**Roman Urdu:** Student, owner aur developer consoles aik environment ka backend use karenge; developer ka access alag permissions se control hoga. Firebase Auth user ko pehchanega, Firestore data rakhega, Storage photos rakhega, aur Cloud Functions business rules check kar ke data change karega.

## 2. Stack and responsibility boundaries

| Layer | Recommended implementation | Why |
|---|---|---|
| Student UI | Flutter Web first; Android/iOS later | Shared Dart code and platform adapters |
| Developer UI | Separate Flutter Web Hosting site | Platform-only operational console |
| Owner UI | Flutter Web on Firebase Hosting; mobile later | Desktop-friendly dashboard and shared Dart models |
| Client state | Riverpod (proposed), repository pattern | Testable state and clear separation |
| Business API | Cloud Functions gen 2, TypeScript, schema validation | Trusted server; no role or money manipulation by clients |
| Database | Firestore Standard | Realtime scoped reads, transactions |
| File store | Cloud Storage private objects | Binary files separated from metadata |
| Auth | Firebase Authentication, App Check | Identity and app attestation are separate |
| Async | Scheduler, event triggers and Firestore outbox | Retry-safe notifications and recurring jobs |
| Observability | Cloud Logging/Monitoring, optional Crashlytics | Operational evidence, scrubbed telemetry |
| Extensions | Provider adapters, Three.js module | Isolate payment/AI/3D dependencies (admin whole-hostel 3D view + room indicator overlays) |

Not using Realtime Database or SQL initially avoids two sources of truth. Firestore is not a relational database: ledger validation and cross-document consistency must be enforced in server transactions. If transaction volume, complex reports or statutory accounting requirements exceed its fit, evaluate SQL later with a deliberate migration, not dual unsynchronized writes.

## 3. Code structure

```text
apps/student_app/lib/
  core/ auth/ registration/ housing/ billing/ mess/ requests/ chat/ safety/
apps/developer_web/lib/
  auth/ overview/ tenants/ diagnostics/ support/ audit/ ai_ops/ releases/
apps/owner_web/lib/
  core/ auth/ dashboard/ residents/ housing/ vehicles/ billing/ mess/
  requests/ staff/ finance/ announcements/ properties/ # properties/ hosts whole-hostel photo upload + Three.js 3D view adapter
packages/domain/                 # shared Dart DTOs, enums, formatting
packages/maskan_client/          # shared repository interfaces and Firebase adapters
contracts/v1/                    # command schemas and cross-client fixtures
functions/src/
  index.ts                      # exported triggers
  core/                         # authz, validation, errors, money, audit
  modules/
    platform/ tenancy/ identity/ housing/ vehicles/ billing/ ledger/ mess/
    requests/ staff/ finance/ notices/ chat/ property/ safety/
  adapters/                     # storage scan, payment, notifications, AI
  jobs/                         # recurring billing, outbox, retention, reconciliation
  tests/
tests/rules/
```

Presentation → state controller → repository → Firebase SDK or callable → domain service → datastore. Domain logic does not import UI. DTOs versioned; TypeScript validators authoritative, Dart validation for convenience. All client commands use stable request IDs. Each module has tests and no direct mutations of another module's canonical data except via shared domain service and transaction boundaries.

## 4. Tenancy and permissions

`hid` = opaque hostel ID; `uid` = Firebase Auth UID; every tenant-owned document lives under `hostels/{hid}`. `members/{uid}` is authoritative per-hostel role and status. `users/{uid}` contains minimal account preferences, not tenant role. Tenant status must be active for operations. A separate server-controlled membership discovery index maps UID to hostel refs; it is never the authorization source. Role grant/revoke and tenant bootstrap are trusted commands with audit records. Pending registrations only access their own onboarding status and allowed upload intents. Suspended/left members cannot access operations. Retain access to historical personal receipts via a separately authorized support/export workflow if policy requires.

| Resource | Student | Owner | Delegated staff |
|---|---|---|---|
| Membership/profile | Own, limited | Own tenant; scoped fields | Minimum assigned fields |
| CNIC/guardian/health | Own via private endpoint | Approved reviewer/emergency role only | Denied unless explicit necessity |
| Rooms/beds | Own assignment and safe roommate cards | Read/manage | Assigned operation |
| Vehicles | Own | Approve/manage | Gate lookup/entry only |
| Invoices/deposits | Own read, submit proof | Finance role manage | Accountant only |
| Requests | Own | Scope by permissions | Assigned tickets only; confidential excluded |
| Staff/payroll | None | Authorized finance/HR | Own payslip or delegated finance |
| Chat | Conversation member | No routine private chat access | Reported item moderation only |
| AI finance | None | Authorized owner/accountant | Explicit finance permission |
| Property & 3D view | Permitted non-sensitive property view only | Upload hostel photos, whole-hostel 3D view, blinking room alert icons & click-to-view request details | Assigned/non-confidential room requests only |
| Check-in | Own voluntary status | Authorized safety staff, minimal status | Assigned safety duties |

All business writes through callable commands except constrained staging uploads. Firestore direct reads only explicitly allowed sanitized documents and own records. Private sensitive data via backend. Rules and IAM protect different paths. Admin SDK bypasses Firestore/Storage rules; Functions must check authorization and validate every resource within `hid`. Never trust client-submitted amount, UID, role, tenant or status. Firebase App Check is additional abuse defense, not a permission system. Use custom claims only for coarse platform roles if required. No global super-admin account in public client.

## 5. Canonical Firestore data model

Every document includes `schemaVersion`, `createdAt`, `updatedAt` where mutable; audit events/ledger immutable with `createdAt`, actor ID and correlation ID. IDs random unless deterministic uniqueness needed. Money is integer `amountMinor` (PKR paisa), never float. Dates: UTC server timestamps; billing period local `YYYY-MM`, local daily date `YYYY-MM-DD`.

### Global collections (restricted)

| Path | Main fields / purpose |
|---|---|
| `users/{uid}` | display preference, status, default hostel ref; own read only, server writes |
| `userHostels/{uid}/refs/{hid}` | membership discovery, server-maintained |
| `platformAudit/{eventId}` | platform actions, no raw PII |
| `platformMembers/{uid}` | active status, permissions, approval metadata; server-only |
| `platformMetrics/{metricId}` | sanitized aggregates, window, updatedAt, status; server-only |
| `platformSupportCases/{caseId}` | tenant ref, reason code, status, assigned staff; minimal metadata |
| `platformAccessGrants/{grantId}` | caseId, actorUid, hostelId, allowed actions, approvedBy, expiresAt, revokedAt |
| `platformOperations/{operationId}` | action, target ref, approval state, idempotency key, outcome |
| `platformConfig/{configId}` | server-enforced platform feature switches, version |

### Tenant collections (all paths below relative to `hostels/{hid}`)

| Collection / ID | Core fields and invariants |
|---|---|
| root hostel doc | name, status, timezone, currency, configVersion |
| `members/{uid}` | role, permissions, status pending/active/suspended/left, joinedAt |
| `invites/{tokenHash}` | role, intended recipient binding, expiresAt, usedAt; server-only |
| `registrations/{uid}` | state, consentVersion, reviewerUid, decision reason, submittedAt |
| `profiles/{uid}` | name, contact, student number, own profile fields; private |
| `identityRecords/{uid}` | encrypted CNIC if necessary, document metadata refs, verification state, retentionUntil; server-only |
| `emergencyProfiles/{uid}` | guardian name/phone/occupation if justified, address, optional blood group/accessibility; server-only |
| `directory/{uid}` | safe displayName, avatarRef, optIn, active; no phone/CNIC |
| `consents/{uid}/versions/{consentId}` | scope, version, grantedAt, revokedAt, expiry |
| `buildings/{buildingId}` | name, floors, status |
| `rooms/{roomId}` | buildingId, number, floor, capacity derived from beds, baseRateMinor |
| `beds/{bedId}` | roomId, status available/reserved/occupied/unavailable, assignmentId, reservedUntil |
| `occupancyLocks/{uid}` | currentAssignmentId, bedId; unique active assignment per student |
| `assignments/{assignmentId}` | studentUid, roomId, bedId, startAt, endAt, rateSnapshot, status |
| `vehicles/{vehicleId}` | studentUid, normalizedPlate, type, status, imageRef |
| `vehicleLocks/{plateKey}` | unique active plate → vehicleId; server-only |
| `gateEvents/{eventId}` | vehicleId or visit ref, direction, observedAt, staffUid |
| `billingPolicies/{versionId}` | rent terms, due day, grace, fine cap, proration, effectiveAt |
| `invoices/{invoiceId}` | studentUid, period, lines (bounded), totalMinor, paidMinor, dueAt, state, policyVersion |
| `payments/{paymentId}` | studentUid, method, amountMinor, referenceKey, proofRef, state, verifiedBy, verifiedAt |
| `paymentAllocations/{allocationId}` | paymentId, invoiceId, amountMinor, reversalRef; immutable posted records |
| `paymentRefs/{referenceKey}` | unique normalized provider/method/reference lock; server-only |
| `receipts/{receiptId}` | paymentId, serial, studentUid, fileRef, documentState, correctionRef |
| `deposits/{uid}` | requiredMinor, heldMinor, state; derived balance reconciled to ledger |
| `depositEvents/{eventId}` | receipt/refund/deduction, amountMinor, evidenceRef, approval, ledgerId |
| `messPlans/{planId}` | type, rateMinor, slot, cutoff, capacity, policyVersion |
| `messSubscriptions/{subId}` | studentUid, planId, effective start/end, state |
| `mealOrders/{orderId}` | studentUid, localDate, slot, invoiceId, entitlement source, state |
| `mealTokens/{tokenHash}` | orderId, expiresAt, consumedAt, revokedAt; server-only |
| `requests/{requestId}` | studentUid, roomId (linked/derived), type (leave/guest/complaint/staff_complaint/suggestion/cleaning/query), status, assignedTo, confidentiality, version, dates, reason; split confidential details to server-only `requestPrivate/{requestId}` |
| `requests/{requestId}/events/{eventId}` | actor, transition, student-visible reply or redacted status only |
| `rules/{versionId}` | content, effectiveAt, publishedBy, state |
| `ruleAcks/{uid_versionId}` | studentUid, ruleVersion, acknowledgedAt |
| `announcements/{id}` | title, body, audience, effective/expiry timestamps |
| `staff/{staffId}` | optional uid, role, start/end, status; separate private identity `staffPrivate/{staffId}` |
| `payroll/{staffId_period}` | staffId, salaryMinor, period, state, approval, payoutRef |
| `expenses/{expenseId}` | category, vendor, amountMinor, incurredAt, proofRef, status, ledgerId |
| `ledger/{entryId}` | sourceType/sourceId, effectiveAt, currency, balanced bounded postings, reversalOf |
| `financeReports/{period_basis}` | revenue, expenses, profit/cashFlow, liability, computedAt, reconciliationState |
| `aiInsights/{insightId}` | reportId, observations, suggestions, assumptions, provider/model version, status |
| `conversations/{conversationId}` | type, member UIDs (bounded), lastMessageAt, status; large groups use separate member docs if needed |
| `conversations/{cid}/messages/{messageId}` | senderUid, text, sentAt, clientRequestId, moderationState |
| `blocks/{blocker_blocked}` | blockerUid, blockedUid, createdAt; private |
| `chatReports/{reportId}` | reporterUid, messageRef, reason, status; restricted |
| `properties/{assetId}` | room/building ref, fileRef, asset type (whole-hostel photo, room photo, 3D glTF/GLB scene), `meshToRoomMap` (`meshId -> roomId`), publication state, version |
| `checkIns/{eventId}` | studentUid, windowId, status confirmed/unknown/overdue, eventAt, consentRef; no location history |
| `uploadIntents/{uploadId}` | uid, purpose, expectedPath, type, maxBytes, expiresAt, status |
| `files/{fileId}` | path, ownerUid, purpose, scanState, generation, retentionUntil |
| `notifications/{uid}/items/{id}` | generic type, resourceRef, readAt, createdAt |
| `devices/{uid}/tokens/{deviceId}` | fcmToken, platform, lastSeenAt; server-only |
| `outbox/{eventId}` | type, target, resourceRef, state, attempts, nextAttemptAt |
| `operationKeys/{key}` | actor, command, input hash, result ref, expiry (non-financial only after safe retry window) |
| `audit/{eventId}` | actor, action, resourceRef, outcome, correlationId; no raw sensitive payload |
| `jobs/{jobId}` | run state, cursor, leaseUntil, result, retryCount |
| `summaries/occupancy` | counts by bed state, computedAt, version; derived |
| `summaries/roomRequestIndicators` | server-derived per-`roomId` open complaint/suggestion/request flags and counts for admin 3D blinking indicators (no raw text or PII) |

Avoid storing ever-growing arrays. Split unbounded history into separate docs. For combined monthly rent/mess invoice use deterministic `rent_{uid}_{period}`; daily meal invoice `meal_{orderId}`. Reservation/order uniqueness uses deterministic IDs/locks. Finance idempotency records retained per accounting policy, not short TTL. Queries paginated and ordered by timestamp plus ID. Indexes specified in PRD; create additional composite indexes from tested query shapes. For chat query conversations by array membership for bounded groups; Rules require membership and active tenant. For large groups use member docs and scoped server lookup. Request list returns sanitized summary only; confidential text accessed through authorized endpoint. Firestore reads are document-level, not field-level.

## 6. Logical entity relationship diagram

```mermaid
erDiagram
  HOSTEL ||--o{ MEMBER : includes
  USER ||--o{ MEMBER : joins
  MEMBER ||--o{ ASSIGNMENT : receives
  HOSTEL ||--o{ BUILDING : contains
  BUILDING ||--o{ ROOM : contains
  ROOM ||--o{ BED : contains
  BED ||--o{ ASSIGNMENT : history
  MEMBER ||--o{ VEHICLE : registers
  MEMBER ||--o{ INVOICE : owes
  MEMBER ||--o{ PAYMENT : submits
  INVOICE ||--o{ PAYMENT_ALLOCATION : receives
  PAYMENT ||--o{ PAYMENT_ALLOCATION : allocated
  PAYMENT ||--o{ RECEIPT : documents
  MEMBER ||--o{ DEPOSIT_EVENT : has
  MEMBER ||--o{ MEAL_ORDER : orders
  MESS_PLAN ||--o{ MEAL_ORDER : defines
  MEMBER ||--o{ REQUEST : creates
  HOSTEL ||--o{ STAFF : employs
  STAFF ||--o{ PAYROLL : earns
  HOSTEL ||--o{ LEDGER_ENTRY : posts
  CONVERSATION ||--o{ MESSAGE : contains
  MEMBER ||--o{ MESSAGE : sends
```

This is a logical relationship model, not a SQL schema. Actual paths are defined above. A bed and student each have at most one active assignment; historical assignments are many. Ledger sources include invoices, payments, expenses, payroll and deposit events.

## 7. Command contract (shared for AI developers)

Callable envelope: `{ hostelId, requestId, payload }`. Auth UID from verified context, not body. Server verifies active tenant/member, permission, input schema, resource ownership, business invariants; pending exceptions for onboarding documented. Return `{ ok: true, resourceId, state, version }` or typed `HttpsError` (`unauthenticated`, `permission-denied`, `invalid-argument`, `failed-precondition`, `already-exists`, `resource-exhausted`, `internal`). Do not expose sensitive error details. Repeated same key+payload returns original result; same key with changed payload rejects. Unique business IDs also prevent duplicates across different keys. Audit and outbox committed with transaction where possible. External side effects happen after commit, never inside retryable Firestore transaction.

| Module | Commands | Permission / invariant |
|---|---|---|
| Tenancy | bootstrapOwner, redeemInvite, listMyHostels, grantRole, revokeRole | trusted provisioning, invite one-use, owner cannot elevate to platform |
| Identity | createUploadIntent, submitRegistration, reviewRegistration, getPrivateProfile, recordConsent, requestProfileCorrection | own/pending or approved reviewer; file validation |
| Housing | createRoom, assignBed, transferBed, checkoutStudent | housing manage; bed and student lock |
| Vehicle | submitVehicle, reviewVehicle, recordGateEvent | own, authorized reviewer, gate lookup only |
| Billing | generateInvoice (job), submitPaymentProof, verifyPayment, recordCashPayment, waiveFine, reversePayment, settleDeposit | server-derived balance and ledger, finance permissions |
| Mess | setMessPlan, subscribeMess, orderDailyMeal, issueMealToken, redeemMealToken, cancelMeal | eligibility, slot, token single-use |
| Requests | createRequest, transitionRequest, replyToRequest | own/assigned or authorized manager, state + version |
| Notices | publishRules, acknowledgeRules, publishAnnouncement, registerDevice | publish permission or own acknowledgement/token |
| Staff/finance | createStaff, updateStaff, createPayrollRun, approvePayroll, recordSalaryPayout, recordExpense, reverseEntry, getFinanceReport, exportFinanceReport | HR/finance scopes; immutable ledger |
| AI/chat | generateInsights, createConversation, sendMessage, markRead, blockUser, reportMessage | aggregate only, conversation membership, rate limits |
| Property/safety | publishPropertyLayout, getRoomRequestSummary (or scoped `requests` query), recordCheckIn, evaluateCheckInWindow (job), revokeSafetyConsent | property manage, whole-hostel 3D mesh mapping & blinking room indicators (owner/authorized staff only), own voluntary check-in, limited safety view |

Example `assignBed` payload `{studentUid, bedId, startAt}`; server obtains actual rate, verifies eligibility, reads lock and bed, writes atomic assignment. `verifyPayment` payload `{paymentId, verifiedReference}`; server reads submitted amount and invoices, checks actual evidence via accountant workflow, allocates, posts ledger and creates receipt/outbox. Example `transitionRequest` payload `{requestId: resourceId, expectedVersion, targetState, reason}`; outer requestId is distinct command idempotency key.

## 7A. Platform developer console contract

Platform callable functions are a separate authorization namespace, not tenant endpoints with a magic hostel ID. Envelope `{ requestId, payload }`, with optional hostelId inside payload only for tenant-scoped operations; validate explicit scope. Use Firebase Auth + App Check, server-only platform membership, current permissions and recent MFA-backed login for platform access. Require independent approver for high-risk actions; approval record binds target/action/parameters and expiry. No arbitrary DB queries or generic patch endpoints. Re-check grant at execution. Audit actor, action, target reference, result, reason code, request ID and server timestamp; never record raw request body or credentials. Use separate function service identity and minimum IAM; the Admin SDK bypasses Rules so server authorization is mandatory.

| Callable | Permission | Behavior |
|---|---|---|
| `platformGetOverview`, `platformListTenants` | platform.metrics.read | Paginated aggregate and status, freshness included |
| `platformGetDiagnostics`, `platformGetAiUsage` | platform.diagnostics.read | Redacted error IDs, job state, aggregate AI metrics; no raw payload |
| `platformCreateSupportCase`, `platformRequestGrant` | platform.support.manage | Reason, scoped case, expiry; cannot self-approve |
| `platformApproveGrant`, `platformRevokeGrant` | platform.grants.approve | Independent approver; immutable audit |
| `platformReadCaseProjection` | platform.support.read + active grant | Only explicit safe fields for assigned tenant/case |
| `platformProposeOperation`, `platformApproveOperation`, `platformExecuteOperation` | separate propose/approve/execute scopes | Allowlisted provision/suspend/resume, job retry, AI switch; idempotent; high-risk requires independent approval |
| `platformListAudit` | platform.audit.read | Redacted audit metadata, filtered, paginated |

Founder/platform administrator grants roles through separate audited provisioning workflow; developers get diagnostics and approved job retry, support gets scoped case data, auditors get read-only audit. Ordinary tenant roles have none of these permissions. Direct client access to global platform collections denied. IAM access for infrastructure is a separate boundary: named team identity + MFA, restricted prod roles/log views, temporary approvals for exceptional access, separate CI deployment identity. Database Viewer can read database content; do not grant merely to view charts. Never store service account keys in frontend or Git. Use Firebase/GCP Console for infrastructure and developer console for product operations.

Roman Urdu: Developer ko health aur errors dikhte hain; owner ka raw financial data ya student CNIC nahi. Admin ka approved action backend validate karta hai aur audit mein record hota hai.

## 8. Financial design and examples

Adopt accrual ledger for operating reports, separate cash flow. Define recognition and tax treatment with accountant before prod. Each immutable ledger entry contains balanced postings `{account, debitMinor, creditMinor}` in one currency, source ID and reversal link. Amounts nonnegative and safe integers; debits equal credits. Example below in PKR (persist x100):

| Event | Debit | Credit |
|---|---|---|
| Rent invoice 12,000 | Accounts receivable 12,000 | Rent revenue 12,000 |
| Verified partial rent 10,000 | Cash 10,000 | Receivable 10,000 |
| Security deposit 5,000 | Cash 5,000 | Deposit liability 5,000 |
| Salary earned 3,000 | Salary expense 3,000 | Payroll payable 3,000 |
| Salary paid 3,000 | Payroll payable 3,000 | Cash 3,000 |
| Expense paid 2,000 | Operating expense 2,000 | Cash 2,000 |
| Deposit refunded 5,000 | Deposit liability 5,000 | Cash 5,000 |

Result: accrual operating profit 7,000; receivable 2,000; deposit liability 0; cash net inflow 5,000. Cash net flow differs from profit. Revenue and expense corrections reverse and repost, never edit original entry. If rent is invoiced before earned, use deferred revenue and recognize per policy rather than immediate revenue (example assumes earned rent). Late fee only if policy permits, waiver reverses charge. Cash report includes deposits separately. Period close and re-open authority, reconciliation, unique receipt serial and payout locks must be tested. Owner records manual payment, not fund custody. Future gateway callback is signed and validated against expected currency, amount, merchant and payment intent; retries idempotent, provider reconciliation before settlement claims.

## 9. Asynchronous workflows and consistency

Scheduler scans eligible invoices/late fees, expired reservations, check-in windows, file retention and report reconciliation in bounded pages; job IDs deterministic by tenant/period and task, lease to avoid overlap. Retry with backoff and dead-letter/failed state. Event triggers can arrive more than once or out of order; compare resource version/generation and idempotency. Outbox event written atomically with business change; worker claims lease, attempts FCM/receipt generation, records result. FCM duplicates tolerated by notification ID; durable inbox canonical. Storage upload is not in Firestore transaction; use intent → scan → promotion → metadata → cleanup reconciliation. No external network call inside transaction callback.

## 10. Security, privacy and operations

Threats: role escalation, tenant leakage, guessed IDs, payment replay, QR replay, malicious uploads, prompt injection, chat abuse, device theft and over-collection. Defenses: default deny, per-resource auth, App Check, input schemas, idempotency, verified file content, private file proxy, no secrets in client, audit, rate limits, MFA, least privilege, backup/restore, secure SDLC. Sensitive profile fields separated; encrypted where approved; no sensitive data in notifications, logs, analytics, AI or public directories. Temporary file access logged and no persistent token links. Retention and lawful basis/consent approved by counsel and founders before real data; clear incident response and deletion policy. No covert student tracking; check-ins voluntary and minimal. No face search; optional consent-based identity provider only after independent review. Firebase Auth not NADRA verification. Device biometrics local only.

Nonfunctional targets proposed: p95 dashboard <3 sec on pilot network; paginated 25–50 items; no unbounded listeners; no offline financial writes; stale cache explicitly labeled. Mobile offline: allow draft forms locally without sensitive documents; server confirmation required for payments, QR, assignment, approvals. Web admin no persistent cache on shared device. Monitor errors, cold start, quota, costs, job backlog and reconciliation mismatch. Pilot 20–100 residents; load test synthetic data. Daily backup plus restore test (including Auth and Storage separately). No guaranteed SLA or cost until measured.

## 11. Build and migration sequence

Phase 1 tenant/auth + rules → phase 2 registration → phase 3 housing → phase 4 ledger/billing → phase 5 mess → phase 6 requests → phase 7 finance/staff → optional phase 8 AI/chat → optional phase 9 properties/safety → phase 10 release gates. Phase 10 also applies after phase 7 for MVP. Schema changes additive first, backfill idempotently, verify counts, deploy consumers, then retire fields after compatibility window. Use feature flags server-side. Record actual region, versions, schema decisions and migration proof in `context.md`.

## 12. Multi-client architecture and compatibility

One Firebase project per environment, not one per frontend. Register student web/Android/iOS, owner web/future mobile and developer web in matching project. These share Auth UIDs, Firestore, Storage and deployed Functions. Each has its own app registration/config and attestation; dev and prod stay isolated. Same UID is obtained by authenticating with the same credential or a verified linked provider, not by copying a profile. UI-specific capabilities use adapters. Shared DTOs/repositories call versioned commands; never include Admin SDK, provider secret, fee calculation or platform staff authorization in clients.

```mermaid
flowchart LR
 SW[Student web] --> SDK[Shared Dart client package]
 SM[Student Android and iOS] --> SDK
 OW[Owner web] --> SDK
 OM[Future owner mobile] --> SDK
 SDK --> AU[Firebase Auth]
 SDK --> API[Canonical callable API v1]
 SDK --> READ[Rules-scoped reads]
 API --> DB[(Same Firestore per environment)]
 READ --> DB
 API --> ST[(Same private Storage)]
 DEV[Developer web] --> OPS[Separate scoped platform API]
 OPS --> MET[(Redacted metrics and audit)]
 OPS --> API
```

`packages/maskan_client` exposes typed interfaces such as `BillingRepository`, `RequestRepository`, `AuthRepository`, `FileRepository`; implementations call existing function names (section 7) and documented read projections. Contract manifest `contracts/v1/` contains JSON schemas, response fixtures, allowed error codes, query and index requirements. Envelope remains `{ hostelId, requestId, payload }`. Add optional fields with defaults; clients tolerate unknown response fields; never silently alter money meaning or state transitions. Breaking change = new versioned function/contract, migration plan and compatibility window. Retire only after supported installed versions no longer depend on it. Keep old fixtures running in CI. Server-enforced minimum version only if needed for security, with clear update UX.

Example: an authorized scheduled/server `generateInvoice` job creates the invoice, visible on owner web; student mobile reads existing invoice using membership-scoped queries. Mobile calls `submitPaymentProof`; owner web verifies through `verifyPayment`; mobile sees receipt via same backend. New client never recalculates totals or posts ledger. No duplicate data stores. For phase 1 use representative harmless command fixtures; full scenario becomes available phase 4.

Mobile onboarding: add target platform to Flutter app; register app in correct project; regenerate options; set existing Functions region; configure signing, App Check (Play Integrity/App Attest or supported fallback), APNs/FCM, platform permissions and deep links; reuse client package; test staging end-to-end. Android build requires Android toolchain; iOS signing/build requires macOS/Xcode and Apple account for distribution. Publishing may require store setup and policies; no deployment implied. Web-first is a proposed delivery decision, not a requirement to delay native apps. Backend reuse is a design goal, not a promise of zero future changes.

Official references (verified for v2): https://firebase.google.com/docs/projects/dev-workflows/general-best-practices ; https://firebase.google.com/docs/flutter/setup ; https://firebase.google.com/docs/functions/callable ; https://firebase.google.com/docs/app-check ; https://firebase.google.com/docs/auth/admin/custom-claims ; https://docs.cloud.google.com/logging/docs/access-control .
