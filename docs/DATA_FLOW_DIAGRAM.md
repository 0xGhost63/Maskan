# MASKAN — Data Flow Diagrams (DFD)

Version 2.0 | Proposed design | English with Roman Urdu explanations

DFDs show **what information moves between external actors, processes and stores**. They are distinct from architecture (which technology runs a process) and sequence diagrams (which step happens first). Arrows below are named data flows, not network routes. The system boundary is Maskan; students (web/mobile), owners/staff (web/mobile), platform developers and optional external service providers are outside the logical boundary. Read/write stores are inside.

## Level 0 — Context diagram

![Level 0 context diagram](dfd_level0.svg)

```mermaid
flowchart LR
  S[Student web or mobile] -->|Registration, payments, requests, messages| P((0 Maskan System))
  P -->|Status, invoices, receipts, alerts, replies| S
  O[Owner or authorized staff web or mobile] -->|Rates, decisions, allocations, expenses, rules| P
  P -->|Occupancy, queues, financial reports, alerts| O
  V[Platform developer] -->|Authenticated support and operations requests| P
  P -->|Redacted health, audit and action outcome| V
  P -->|Payment intent if enabled| G[Payment provider]
  G -->|Verified payment event and settlement data| P
  P -->|Aggregated finance context if enabled| A[AI provider]
  A -->|Suggested insights| P
  P -->|Delivery payload| N[Notification delivery service]
  N -->|Delivery response| P
```

**Roman Urdu:** Student apni information aur requests bhejta hai. Owner rates, approvals aur finance deta hai. Maskan dono ko updated data dikhata hai. External payment aur AI services sirf optional adapters hain.

## Level 1 — Main data processes

![Level 1 data flow](dfd_level1.svg)

```mermaid
flowchart LR
  S[Student web or mobile] -->|Credentials and application| P1((1 Identity and access))
  O[Owner or staff web or mobile] -->|Credentials and verification| P1
  P1 -->|Membership and profile| D1[(D1 Users and identity)]
  D1 -->|Authorized profile| P1
  P1 -->|Validated file metadata| D2[(D2 Private files)]
  P1 -->|Login and review status| S
  P1 -->|Application status| O
  S -->|Vehicle or housing request| P2((2 Housing and vehicles))
  O -->|Assignment and vehicle decision| P2
  D1 -->|Active member info| P2
  P2 <-->|Bed, assignment and vehicle records| D3[(D3 Housing and vehicles)]
  P2 -->|Room, roommate, vehicle status| S
  P2 -->|Occupancy and gate reports| O
  S -->|Payment proof and meal order| P3((3 Billing and mess))
  O -->|Rates and payment approval| P3
  D3 -->|Eligible assignment and rent terms| P3
  P3 <-->|Invoices, payments, receipts, meal state| D4[(D4 Billing and mess)]
  P3 -->|Posted financial entries| D6[(D6 Ledger and reports)]
  P3 -->|Receipt file| D2
  P3 -->|Payment intent optional| G[Payment provider]
  G -->|Signed payment and settlement data| P3
  P3 -->|Balance, receipt, meal token| S
  P3 -->|Rent and mess status| O
  S -->|Leave, guest, complaint, cleaning, query, acknowledgement| P4((4 Requests and notices))
  O -->|Decision, reply, rules and announcement| P4
  P4 <-->|Request history and rules| D5[(D5 Requests and notices)]
  P4 -->|Decision and notices| S
  P4 -->|Queue and acknowledgement| O
  O -->|Staff, payroll and expenses| P5((5 Staff and finance))
  P5 <-->|Staff and payroll records| D7[(D7 Staff)]
  P5 <-->|Ledger and report data| D6
  P5 -->|Reports and payroll status| O
  P5 -->|Aggregate finance data optional| A[AI provider]
  A -->|Insights| P5
  S -->|Chat and voluntary check-in| P6((6 Community and safety))
  O -->|Property layout and check-in policy| P6
  P6 <-->|Messages, reports, property, check-in records| D8[(D8 Community and property)]
  P6 -->|Chat, layout, check-in status| S
  P6 -->|Property and limited safety status| O
  P1 -->|Review event| P7((7 Notification delivery))
  P3 -->|Payment and meal event| P7
  P4 -->|Request and announcement event| P7
  P6 -->|Message or check-in event| P7
  P7 <-->|Inbox, outbox, tokens| D9[(D9 Notification records)]
  P7 -->|Generic payload| N[Notification delivery service]
  N -->|Delivery response| P7
  P7 -->|Alert and inbox| S
  P7 -->|Alert and inbox| O
  V[Platform developer] -->|Scoped operation or diagnostic query| P8((8 Platform operations))
  P8 -->|Masked metrics and outcome| V
  P8 <-->|Membership, grants and metrics| D11[(D11 Platform control data)]
  P8 -->|Audit event| D10[(D10 Audit and jobs)]
  P8 -->|Approved domain command| P1
```

All processes validate membership and permissions from D1 before access; every privileged action writes an audit event to D10 (omitted from the dense diagram for readability). D2 private files also supports payment proof, expenses, request attachments and property pictures via validated metadata. D4 is billing/mess operational data, D6 is accounting source of truth for posted finance, so no double counting. Logical D1–D10 map to Firestore/Storage collections in Architecture.

| Store | Implementation mapping |
|---|---|
| D1 | Firebase Auth + users, members, registration, private identity/emergency, consents |
| D2 | Cloud Storage + uploadIntents, files |
| D3 | buildings, rooms, beds, assignments, occupancyLocks, vehicles, gateEvents |
| D4 | invoices, payments, allocations, receipts, deposits/events, mess plans/subscriptions/orders/tokens |
| D5 | requests/events/private, rules/acks, announcements |
| D6 | ledger, expenses, financeReports, aiInsights |
| D7 | staff/private, payroll |
| D8 | conversations/messages, blocks, chatReports, properties, `summaries/roomRequestIndicators`, checkIns |
| D9 | notifications, devices, outbox |
| D10 | audit, operationKeys, jobs, platformAudit |
| D11 | platformMembers, platformMetrics, platformSupportCases, platformAccessGrants, platformOperations, platformConfig |

## Level 2 — Decomposition of critical processes

### 1. Student identity and onboarding

```mermaid
flowchart TD
 S[Student web or mobile] -->|Invite and phone| P11((1.1 Authenticate and redeem invite))
 P11 <-->|UID and pending membership| D1[(D1 Identity)]
 S -->|Form and consent| P12((1.2 Submit registration))
 S -->|Photo or approved ID evidence| P13((1.3 Validate file))
 P13 <-->|Private object and metadata| D2[(D2 Files)]
 P13 -->|Scan result| P12
 P12 -->|Pending application| D1
 D1 -->|Application and restricted file reference| P14((1.4 Human review))
 O[Authorized reviewer] -->|Decision or correction| P14
 P14 -->|Review state and membership| D1
 P14 -->|Review event| D9[(D9 Notifications)]
 P14 -->|Decision| S
```

Validation: phone OTP != identity proof. Raw CNIC photo only after policy approval, file review and deletion. In MVP human approval; no automated matching required. If file rejected, student corrects and resubmits. Pending user sees onboarding only.

### 2. Room assignment and vehicle registration

```mermaid
flowchart TD
 O[Owner] -->|Selected student and bed| P21((2.1 Validate and allocate))
 D1[(D1 Membership)] -->|Eligibility| P21
 D3[(D3 Housing)] -->|Bed and student lock state| P21
 P21 -->|Atomic allocation and history| D3
 P21 -->|Assignment result| O
 P21 -->|Room status| S[Student web or mobile]
 S -->|Plate and type| P22((2.2 Submit vehicle))
 P22 -->|Pending vehicle| D3
 O -->|Approval or rejection| P23((2.3 Review vehicle))
 D3 -->|Vehicle and plate lock| P23
 P23 -->|Approved record or reason| D3
 P23 -->|Vehicle status| S
```

If two owners select same bed, transaction only allows one assignment. Vehicle approval checks active student and duplicate plate. Checkout updates assignment and membership and initiates deposit settlement through billing.

### 3. Rent, receipt, deposit and mess

![Payment flow](dfd_payment.svg)

```mermaid
flowchart TD
 O[Owner] -->|Rate and due policy| P31((3.1 Generate invoice))
 D3[(D3 Assignments)] -->|Eligible students and rates| P31
 P31 -->|Invoice and accrual posting| D4[(D4 Billing)]
 P31 -->|Balanced invoice entry| D6[(D6 Ledger)]
 P31 -->|Bill| S[Student web or mobile]
 S -->|Payment proof| P32((3.2 Record submitted payment))
 P32 -->|Proof metadata| D2[(D2 Files)]
 P32 -->|Pending payment| D4
 O -->|Manual verified evidence| P33((3.3 Verify and reconcile))
 G[Optional gateway] -->|Signed callback| P33
 D4 -->|Expected amount and payment state| P33
 P33 -->|Payment, allocation, invoice update| D4
 P33 -->|Balanced payment or deposit entry| D6
 P33 -->|Receipt event| P34((3.4 Produce receipt))
 P34 -->|Receipt PDF| D2
 P34 -->|Receipt metadata| D4
 P34 -->|Receipt and status| S
 S -->|Meal request| P35((3.5 Validate mess entitlement))
 D4 -->|Subscription and payment state| P35
 P35 -->|Daily charge or covered order| D4
 P35 -->|One-use token when eligible| S
 M[Mess staff] -->|QR token and slot| P36((3.6 Redeem meal))
 D4 -->|Token and entitlement state| P36
 P36 -->|Atomic consumed status| D4
 P36 -->|Accept or deny| M
```

Payment intent creation and gateway redirect if enabled occurs from P32; callback is verified before P33. Manual payment proof is evidence, not settlement. Invoice, payment allocation, ledger and receipt record written transactionally; PDF file is async. Deposit/refund/deduction separate liability flow uses same P33 accounting service. Fine/waiver updates use controlled posting or reversal.

### 4. Requests and rules

```mermaid
flowchart LR
 S[Student web or mobile] -->|Request and attachment reference| P41((4.1 Submit))
 P41 -->|Submitted ticket| D5[(D5 Requests)]
 D5 -->|Authorized queue| P42((4.2 Review))
 O[Owner or assigned staff] -->|Decision or reply| P42
 P42 -->|Versioned status and history| D5
 P42 -->|Decision event| D9[(D9 Inbox and outbox)]
 P42 -->|Status and reason| S
 O -->|Rules and announcements| P43((4.3 Publish))
 P43 -->|Versioned content| D5
 P43 -->|Notification event| D9
 P43 -->|Rules and notice| S
 S -->|Acknowledgement| P44((4.4 Record acknowledgement))
 P44 -->|Versioned acknowledgement| D5
```

### 5. Finance and AI

```mermaid
flowchart LR
 O[Owner or accountant] -->|Expense and payroll details| P51((5.1 Validate and post))
 P51 -->|Staff and payroll state| D7[(D7 Staff)]
 P51 -->|Balanced postings| D6[(D6 Ledger)]
 D6 -->|Period postings| P52((5.2 Calculate finance report))
 P52 -->|Report with basis and source IDs| D6
 P52 -->|Verified numbers| O
 P52 -->|Aggregate numbers and categories| P53((5.3 AI advisory adapter))
 P53 -->|Minimized financial context| A[Optional AI provider]
 A -->|Structured suggestion| P53
 P53 -->|Validated insight| D6
 P53 -->|Advice and assumptions| O
```

AI never writes ledger or determines profit. No PII sent. Owner gets report even if AI fails.

### 6. Chat, property and safety

```mermaid
flowchart LR
 S[Student web or mobile] -->|Message or block/report| P61((6.1 Authorized chat))
 P61 <-->|Conversation and message records| D8[(D8 Community)]
 P61 -->|Allowed message event| D9[(D9 Notifications)]
 P61 -->|Realtime messages| S
 O[Owner] -->|Whole-hostel photos and 3D layout| P62((6.2 Publish and view 3D property))
 P62 <-->|Validated asset refs| D2[(D2 Files)]
 P62 -->|3D layout and mesh-to-room metadata| D8
 D5[(D5 Requests)] -->|Room complaint/suggestion indicators and scoped details| P62
 P62 -->|Admin 3D hostel view, blinking room icons and room details on click| O
 P62 -->|Permitted property view without complaints| S
 S -->|Voluntary check-in or revoke| P63((6.3 Safety check-in))
 O -->|Check-in window| P63
 D5[(D5 Leave requests)] -->|Approved leave| P63
 P63 <-->|Minimal status and consent ref| D8
 P63 -->|Neutral overdue status if applicable| D9
 P63 -->|Status only| O
```

In `6.2`, whole-hostel pictures and 3D scene assets are stored in `D2`, published with mesh-to-room mappings in `D8`, and combined in the admin Three.js view with sanitized room-level complaint/suggestion/request indicators from `D5`. Clicking a room fetches only authorized request/complaint/suggestion details for that room (preserving confidential staff complaint restrictions). Students never see room complaint indicators or other students' request details.

## Sequence view — payment retry (supplemental, not DFD)

```mermaid
sequenceDiagram
 participant S as Student
 participant A as Authenticated API
 participant D as Firestore
 participant O as Accountant
 participant W as Receipt worker
 S->>A: Submit proof with requestId
 A->>D: Store pending payment
 A-->>S: Under review
 O->>A: Verify payment and reference
 A->>D: Transaction: check lock, balance, post ledger, receipt, outbox
 D-->>A: Commit
 A-->>O: Verified
 O->>A: Retry same requestId
 A-->>O: Existing result, no duplicate charge
 D->>W: Receipt outbox event
 W->>D: Save generated receipt metadata
 D-->>S: Scoped realtime receipt status
```

## Level 2 — Platform developer operations and cross-client flows

![Developer control and shared mobile backend](developer_mobile_flow.svg)

```mermaid
flowchart TD
 V[Developer web] -->|Auth and App Check token plus request| P((8.1 Verify platform role and MFA))
 P <-->|Current permissions| D11[(D11 Platform control data)]
 P -->|Allowed query| Q((8.2 Redact and aggregate))
 Q <-->|Approved projections only| D11
 Q -->|Metrics and freshness| V
 P -->|Proposed recovery or tenant action| A((8.3 Check independent approval and expiry))
 A <-->|Grant or operation status| D11
 A -->|Allowlisted command| C((8.4 Existing domain service))
 C -->|Result| V
 P -->|Attempt metadata| D10[(D10 Audit and jobs)]
 A -->|Decision metadata| D10
 C -->|Outcome metadata| D10
```

```mermaid
sequenceDiagram
 participant W as Owner web
 participant B as Existing Firebase backend
 participant D as Firestore
 participant M as Student mobile
 W->>B: Authorized billing or request command
 B->>D: Validate and commit once
 B-->>W: Confirmed result
 D-->>M: Rules-scoped realtime projection
 M->>B: submitPaymentProof or createRequest (same v1 contract)
 B->>D: Validate membership and commit
 D-->>W: Updated owner queue
 W->>B: verifyPayment or transitionRequest
 B->>D: Commit verified state and outbox
 D-->>M: Receipt or decision
```

Roman Urdu: Developer ka request pehle platform permission se verify hota hai. Usay sirf zaroori masked data milta hai. Web par jo invoice ya request change hoti hai wohi mobile ko same Firestore aur API se milti hai; naya database nahi banta. App Check aur Auth har registered client ke liye configured honge.

## Data flow checks (QA)

- Platform direct data access denied; expired grants, owner-to-platform escalation and unauthorized retry rejected. Web/mobile cross-client fixture parity and old client contract tests required.
- Every external actor interacts through a process, never an unrestricted data store.
- Each privileged write validates tenant and role; D1 authorization and D10 audit are cross-cutting.
- No student can change own invoice paid state, role, another student's record or ledger directly.
- Payment/QR/bed changes commit atomically; asynchronous receipt and notifications can retry independently.
- No identity or health files enter AI or chat flows. No continuous GPS path.
- A failed notification does not erase the source transaction. A failed AI request does not erase the finance report.
- Verify Mermaid rendering in your editor; separately supplied SVGs are rendered static diagrams for quick viewing.
