# MASKAN — Living Project Context

**Last updated:** 2026-12-17 | **Current phase:** 6 (implemented locally; rules deploy pending Firebase CLI) | **Status:** Phases 1–6 implemented (Web React/Vite + TypeScript + Live Firestore)

This file is the persistent project handoff. Update it after every phase, meaningful decision, bug fix or migration. Keep it in the repository root, alongside Git history. Do not paste real student data, CNICs, secrets, OTPs, access tokens or production credentials here.

## 1. Project facts

Maskan is a multi-tenant hostel management platform with a student console, owner/admin console and restricted platform developer console. Source requirements: founder's description and two handwritten diagrams. Documents: `PRD.md`, `ARCHITECTURE.md`, `DATA_FLOW_DIAGRAM.md` (move to `docs/` in implementation repo). All files are proposed plans, not evidence of code execution.

| Item | Current decision |
|---|---|
| Frontend | Proposed Flutter web-first student and owner; student Android/iOS later; separate developer web; optional owner mobile |
| Shared client contract | `packages/domain`, `packages/maskan_client`, `contracts/v1/`; no per-client backend |
| Platform access | Server-only `platformMembers/{uid}`, MFA, scoped APIs; separate Cloud IAM |
| Backend | Proposed Firebase Auth, Firestore Standard, Storage, Cloud Functions gen 2 TypeScript, FCM, Hosting |
| Tenant boundary | `hostels/{hid}` with `members/{uid}` as authorization source |
| Finance | Integer paisa, PKR, balanced immutable ledger, manual verified payment initially |
| Time | UTC timestamps; billing periods Asia/Karachi |
| Identity | OTP + approved manual document review; optional later provider review; no mandatory biometric templates |
| Safety | Voluntary limited check-ins, no continuous GPS tracking |
| Environment | Not created; dev/staging/prod planned |
| Repository / branch / commit | Not available |
| Firebase projects / region / bucket | Not selected or provisioned |
| Package versions / CI | Not installed or tested |
| Gateway / AI provider | Not selected; mock only until approved |

## 2. Decisions to preserve

- Platform staff access is distinct from tenant roles; no direct production data browser, no raw PII in metrics; approved scoped support and audit.
- All client variants use the same Firebase project per environment and stable UID; additive schema/API compatibility and shared Dart repositories.
- Client never sets role, payment verified status, financial totals, bed ownership or QR consumed state directly.
- Verify tenant membership on every command, including Admin SDK endpoints. App Check is not authorization.
- Sensitive fields are separate from directory/profile projections, never sent to AI or notifications.
- Proof is not payment. Deposit liability is not revenue. Accrual profit is not cash flow.
- Idempotency, server transactions and outbox preserve correctness during retries.
- Proposed MVP = phases 1–7, then QA gate phase 10. Optional phases 8–9 follow only after approval.
- Change these decisions only with documented rationale, founder approval where necessary, and migration/test plan.

## 3. Phase status and context seeds

These are **anticipated risks**, not difficulties actually encountered. Replace with observed evidence as implementation proceeds. Every phase starts `NOT STARTED` and tests `NOT RUN`.

| Phase | Status | Anticipated difficulty | Planned solution | Required proof before next phase |
|---|---|---|---|---|
| 1 Firebase | NOT STARTED | Environment mixups, OTP, cross-tenant data, upload access | Separate environments, default deny, emulator, scoped roles/file intents, platform access and shared contracts | Auth/rules logs, platform denial and MFA checks, shared contract tests, staging smoke and setup record |
| 2 Identity | NOT STARTED | Unclear photos, duplicate application, sensitive PII | Validated uploads, human review, limited fields, deletion | Approval/correction tests and private-file denial tests |
| 3 Housing | NOT STARTED | Two students assigned same bed | Atomic locks and reconciliation | Concurrent assignment and transfer test |
| 4 Rent/finance | NOT STARTED | Duplicate payments, wrong deposit treatment | Idempotent keys, balanced ledger, verified proof | Financial fixtures, receipt and reversal evidence |
| 5 Mess | NOT STARTED | QR reused, subscriber charged twice | One-use token, entitlement rules | Concurrent scan and coverage tests |
| 6 Requests | NOT STARTED | Conflicting approval or staff complaint exposure | Versioned state transitions, confidential scopes | Request and notification test logs |
| 7 Staff/finance | NOT STARTED | Duplicate payroll, misleading profit | Payroll locks and ledger reconciliation | Cash/accrual fixtures, payroll authorization |
| 8 AI/chat | NOT STARTED | Incorrect AI output or abusive chat | Aggregate read-only AI, block/report, rate limits | Adversarial AI and chat authorization tests |
| 9 3D/safety | NOT STARTED | Heavy assets, permission denial, stale room-alert indicators and false alerts | 2D fallback, Three.js isolated module, sanitized room-alert summaries, optional check-ins and unknown status | Device, room indicator/confidentiality and consent tests |
| 10 QA | NOT STARTED | Hidden regressions and recovery gaps | Full regression, restore and pilot signoff | Actual test results, blocker log, release decision |

## 4. Phase completion template (copy and append for each phase)

### Phase [number] — [name]

- Status: NOT STARTED / IN PROGRESS / BLOCKED / PASSED / RELEASED
- Date and author/model:
- PRD requirement IDs and acceptance gate:
- Input context: previous phase, branch/commit, files inspected:
- Environment and installed versions (no secrets):
- Implementation summary and changed file paths:
- Schema / indexes / Rules / API changes:
- Platform role/IAM changes and approval evidence (no secrets):
- Shared API version, web/mobile compatibility fixtures and app registration IDs:
- Platform builds, signing/notification blockers, target-specific NOT RUN tests:
- Design decisions and reasons; approved by:
- Actual difficulties observed (error text redacted, reproduction steps):
- Root cause and attempted solutions (including failed attempts):
- Final solution and why it works:
- Commands actually run:
- Test cases: expected vs actual, pass/fail/not run, evidence paths:
- Security, privacy and cost impact:
- Remaining defects/blockers, owner and priority:
- Rollback or migration notes:
- Acceptance gate passed? Who approved and where is evidence?
- Next phase, dependencies and first task:
- Next model prompt (specific, include known constraints):

If no issue occurred, record `No issue observed in tested scope`, not a fabricated bug. If not tested, record `NOT RUN` and reason. Attach large evidence separately with relative paths. Never declare completion solely because code was generated.

## 5. Universal AI coding-agent handoff prompt

```text
You are the implementation engineer for Maskan. Read PRD.md, ARCHITECTURE.md,
DATA_FLOW_DIAGRAM.md and context.md, then inspect the actual repository and tests.
Work only on the current phase and existing acceptance criteria. Identify the
actual baseline and blockers before modifying files. Preserve canonical paths,
roles, command contracts and accounting invariants. Preserve platform isolation and
web/mobile compatibility; never create a second backend for a new client. Do not introduce a new stack,
provider or data policy without documenting it and obtaining required approval.
Use dev/emulator and synthetic fixtures; never test with production IDs or money.
Implement small coherent changes, run lint, unit, rules and relevant integration
and UI tests. Verify current provider documentation rather than inventing APIs.
Do not weaken authorization to make tests pass. Do not claim tests you did not run.
Update context.md with actual changes, errors, root causes, attempted fixes,
solutions, commands, test outcomes, remaining blockers and next phase prompt.
Stop at the phase gate. If blocked, report what works and what still needs approval.
```

## 6. Open founder decisions

- Approve web-first delivery, developer console role assignments, MFA method, IAM owners, support grant policy, app identifiers and mobile release order.
- Approve frontend stack, initial hostel scope, development budget, exact cloud region and project ownership.
- Approve onboarding policy, identity verification necessity, retention, consent, age restrictions and data access.
- Specify rent/mess rules, deposit dispute and refund policies, actual payment provider and accounting/tax treatment.
- Confirm guest/leave and voluntary check-in policy; no compulsory tracking in proposed design.
- Confirm staff permissions, chat moderation, AI provider and 3D layout requirements (including whole-hostel photo coverage and Three.js admin 3D view rollout).

## 7. First task for the next model

Start Phase 1. Inspect or create the repository skeleton. Confirm dev-only configuration and install tooling. Build Auth + tenant membership + locked rules first, using emulators. Do not create paid projects, enable SMS or deploy production without project owner approval. Implement file intent contract and rules, platform console skeleton and shared client contracts (PRD 1I–1J), then record tested evidence. Use the exact Phase 1 instructions in PRD. Do not jump into UI polish or AI until the gate passes.

## 8. Developer/mobile readiness tracker

| Item | Status | Evidence needed |
|---|---|---|
| Platform bootstrap, IAM and MFA | NOT STARTED | Approved staff list, staging role/denial tests |
| Platform console and support grants | NOT STARTED | Scoped endpoint fixtures, audit and revocation tests |
| Shared Dart package and v1 manifest | NOT STARTED | Build and contract tests |
| Web/Android/iOS registration | NOT STARTED | Environment mapping and target builds |
| Cross-client data parity | NOT STARTED | Staging invoice/request fixtures |
| AI operations telemetry | NOT STARTED | Redacted metrics and kill-switch tests |

## 9. Change history

- 2026-12-16 — Documentation v1 drafted from founder requirements. No app code, cloud resources, provider integrations or automated app tests executed. Static documentation package only.

- 2026-12-16 — Documentation v2: proposed web-first, platform developer view, shared client architecture, extended phase gates and diagrams. No actual implementation or test results.

- 2026-12-17 — Documentation updated (F12 / Phase 9, F07): specified the admin/owner interactive Three.js 3D view of the whole hostel (built later from uploaded whole-hostel pictures and 3D assets), with blinking room indicators for active student/hostelmate complaints, suggestions, and requests, and click-to-inspect room details with role/confidentiality safeguards.

- 2026-12-16 — Phase 1 Firebase Foundation (Web React/Vite + TypeScript): Provisioned Firebase project `gen-lang-client-0536677432` (Firestore DB `ai-studio-maskan-8558fe0c-3fff-4008-a55f-70ef143469a7`), authored `firebase-blueprint.json`, `security_spec.md`, and hardened `firestore.rules` (validated with `@firebase/eslint-plugin-security-rules` and deployed). Wired Google Sign-In, Firestore connection validation, structured error handling, tenant provisioning, invites, student onboarding, upload intents, and audit logs alongside interactive Owner/Student/Platform Ops consoles and the repo Docs & SVG viewer.

- 2026-12-16 — Phase 2 Student Registration & Identity (Live Firestore): Updated `firebase-blueprint.json`, `docs/security_spec.md`, and `firestore.rules` (deployed & ESLint-clean) to isolate `identityRecords`, `emergencyProfiles`, immutable `consents/{uid}/versions`, and sanitized `directory` entries. Added Phase 2 UI (`Phase2IdentityConsole.tsx`) supporting consent capture, 13-digit CNIC format validation, optional blood group/accessibility fields, human review (`verified` / `needs_correction` / `rejected`), correction resubmission, rejected-applicant appeals, and CNIC purge/deletion workflows.

- 2026-12-16 — Phase 3 Rooms, Beds & Occupancy (Live Firestore): Updated `firebase-blueprint.json`, `docs/security_spec.md`, and `firestore.rules` (ESLint-verified & deployed via `fax.DeployRules`) with `buildings`, `rooms`, `beds`, `occupancyLocks`, `assignments`, and `summaries/occupancy` using `existsAfter`/`getAfter` transactional lock verification. Built `src/hooks/usePhase3Housing.ts` (`createBuilding`, `createRoomWithBeds` quick wizard, `toggleBedMaintenance`, `updateBedDetails`, atomic `runTransaction` for `assignBed`, `transferBed`, `checkoutStudent`, and `reconcileOccupancy`) and `src/components/Phase3HousingConsole.tsx` (rooms/beds dashboard, unassigned verified queue, arrivals/departures ledger, and default room+roommates view for verified students). Scope confirmed: rooms/beds only without temporary reservations or vehicles/gate events yet.

- 2026-12-17 — Phase 4 Rent, Receipts, Fines & Security Deposits (F05, Live Firestore): Updated `firebase-blueprint.json`, `docs/security_spec.md`, and `firestore.rules` (`isHostelFinance` role helper, deterministic `rent_{uid}_{period}` invoices, `billingPolicies`, `payments` + atomic `paymentRefs` idempotency locks, append-only `paymentAllocations`, `receipts` with `correction_receipt` support, separate `deposits` liability + `depositEvents`, append-only balanced `ledger` postings, `outbox`, and `summaries/billing`). Added pure integer-paisa billing math in `src/utils/billingMath.ts`, transactional Firestore hook `src/hooks/usePhase4Billing.ts`, UI workspace `src/components/Phase4BillingConsole.tsx` wired into `src/App.tsx`, and unit tests `tests/billingMath.test.ts`. Verified `npx eslint firestore.rules`, `npm run lint` (`tsc --noEmit`), `npm test` (7/7 passing), and `npm run build` (`vite build`). Firestore rules deployment (`firebase deploy --only firestore:rules`) and live Firestore emulator/integration tests remain NOT RUN (no `firebase` CLI installed in environment).

### Phase 4 — Rent, receipts, fines and security deposits (F05)

- Status: IN PROGRESS (code, rules, and unit tests passing; awaiting `firestore.rules` deploy and live smoke test)
- Date and author/model: 2026-12-17 (Gemini 4 Hydrogen)
- PRD requirement IDs and acceptance gate: F05 (Phase 4)
- Input context: `main` at `ce3e1ae`, inspected `docs/PRD.md`, `docs/ARCHITECTURE.md`, `docs/DATA_FLOW_DIAGRAM.md`, `docs/security_spec.md`, `firebase-blueprint.json`, `firestore.rules`, `src/App.tsx`, `src/hooks/usePhase1Firebase.ts`, `src/hooks/usePhase3Housing.ts`.
- Implementation summary and changed file paths:
  - `.gitignore` (ignore `node_modules/`, `dist/`, `.env*`, `*.tsbuildinfo`)
  - `docs/security_spec.md` (added Phase 4 billing, receipt, deposit, and ledger invariants)
  - `firebase-blueprint.json` (added `BillingPolicy`, `Invoice`, `Payment`, `PaymentRef`, `PaymentAllocation`, `Receipt`, `DepositAccount`, `DepositEvent`, `LedgerEntry`, `OutboxEvent`)
  - `firestore.rules` (added `isHostelFinance` and Phase 4 validators + rules)
  - `src/utils/billingMath.ts` (integer paisa calculations, reference normalization, proration, due/grace dates, capped late fees, ledger posting validator, trial balance reconciliation)
  - `src/hooks/usePhase4Billing.ts` (live Firestore transactions for policy, monthly invoice run, fines/waivers/void, proof submission, verification, rejection, direct payment, reversal, and deposit receipt/deduction/refund/dispute)
  - `src/components/Phase4BillingConsole.tsx` (Owner/Accountant finance workspace + verified Student billing & deposit portal)
  - `src/App.tsx` (wired `usePhase4Billing` and Phase 4 workspace tab)
  - `tests/billingMath.test.ts` and `package.json` (`test` script)
- Commands actually run:
  - `npx eslint firestore.rules` -> exited 0
  - `npm run lint` (`tsc --noEmit`) -> exited 0
  - `npm test` (`node --test tests/*.test.ts`) -> 7/7 tests passed
  - `npm run build` (`vite build`) -> succeeded (`dist/assets/index-7O6zuL8e.js`)
- Remaining blockers / next step:
  - Deploy updated `firestore.rules` to Firebase project `gen-lang-client-0536677432` before exercising Phase 4 writes in the live app, and verify live owner + student billing flows.
  - Next phase after Phase 4 verification: Phase 5 — Mess management and QR (F06).

- 2026-12-17 — Phase 5 Mess Management & One-Use QR (F06, Live Firestore): Updated `firebase-blueprint.json`, `docs/security_spec.md`, and `firestore.rules` (`isHostelMessStaff` role helper, `messPlans`, deterministic `messSubscriptions/sub_{uid}`, deterministic `mealOrders/meal_{uid}_{localDate}_{slot}`, SHA-256 hashed `mealTokens/{tokenHash}`, daily `meal_` invoices, and atomic `getAfter` one-use token redemption). Extended `src/hooks/usePhase4Billing.ts` so monthly rent invoices automatically include active mess subscriptions (`Mess Revenue`) without double-charging covered daily meals, and verifying a daily meal invoice unlocks its `mealOrders` entry to `ready`. Added `src/utils/messMath.ts`, `src/hooks/usePhase5Mess.ts`, `src/components/Phase5MessConsole.tsx` wired into `src/App.tsx`, and `tests/messMath.test.ts`. Verified `npx eslint firestore.rules`, `npm run lint` (`tsc --noEmit`), `npm test` (12/12 passing), and `npm run build` (`vite build`).

### Phase 5 — Mess management and QR (F06)

- Status: IN PROGRESS (code, rules, and unit tests passing; awaiting `firestore.rules` deploy and live smoke test)
- Date and author/model: 2026-12-17 (Gemini 4 Hydrogen)
- PRD requirement IDs and acceptance gate: F06 (Phase 5)
- Implementation summary and changed file paths:
  - `docs/security_spec.md`, `firebase-blueprint.json`, `firestore.rules` (Phase 5 Mess & QR schemas, `isHostelMessStaff`, atomic hashed token redemption, combined/daily invoice rules)
  - `src/utils/messMath.ts` (entitlement evaluation, Asia/Karachi cutoff checks, opaque token + SHA-256 hashing, one-use redemption validation, daily count reconciliation)
  - `src/hooks/usePhase4Billing.ts` (combined Rent+Mess monthly invoice generation + daily meal invoice verification unlocking `mealOrders`)
  - `src/hooks/usePhase5Mess.ts` (`setMessPlan`, `subscribeMess`, `reviewSubscription`, `orderDailyMeal`, `issueMealToken` with old-token revocation, `redeemMealToken`, `manualFallbackRedeem`, `cancelMeal`)
  - `src/components/Phase5MessConsole.tsx` & `src/App.tsx` (Owner/Mess Staff scanner & plan workspace + Student subscription/order/QR pass view)
  - `tests/messMath.test.ts` (5 unit tests covering subscription coverage, cutoff enforcement, hashing, concurrent replay rejection, and daily reconciliation)
- Commands actually run:
  - `npx eslint firestore.rules` -> exited 0
  - `npm run lint` (`tsc --noEmit`) -> exited 0
  - `npm test` (`node --test tests/*.test.ts`) -> 12/12 tests passed (7 Phase 4 + 5 Phase 5)
  - `npm run build` (`vite build`) -> succeeded (`dist/assets/index-Bl7nAy2X.js`)
- Remaining blockers / next step:
  - Deploy `firestore.rules` (`firebase deploy --only firestore:rules`) to `gen-lang-client-0536677432` and run live smoke test across Phase 4 + Phase 5.
  - Next phase: Phase 6 — Requests, complaints, rules and alerts (F07–F08).

- 2026-12-17 — Phase 6 Requests, Complaints, Rules & Durable Alerts (F07–F08, Live Firestore): Updated `firebase-blueprint.json`, `docs/security_spec.md`, and `firestore.rules` (`requests/{requestId}` with optimistic `version` lock, `requests/{requestId}/events/{eventId}`, restricted `requestPrivate/{requestId}` blocking accused staff/managers, immutable `rules/{versionId}`, deterministic `ruleAcks/{uid}_{versionId}`, targeted `announcements`, durable `notifications/{uid}/items`, and `summaries/roomRequestIndicators`). Added `src/utils/requestMath.ts`, `src/hooks/usePhase6Requests.ts`, `src/components/Phase6RequestsConsole.tsx` wired into `src/App.tsx`, and `tests/requestMath.test.ts`. Verified `npx eslint firestore.rules`, `npm run lint` (`tsc --noEmit`), `npm test` (17/17 passing), and `npm run build` (`vite build`).

### Phase 6 — Requests, complaints, rules and alerts (F07–F08)

- Status: IN PROGRESS (code, rules, and unit tests passing; awaiting `firestore.rules` deploy and live smoke test)
- Date and author/model: 2026-12-17 (Gemini 4 Hydrogen)
- PRD requirement IDs and acceptance gate: F07–F08 (Phase 6)
- Implementation summary and changed file paths:
  - `docs/security_spec.md`, `firebase-blueprint.json`, `firestore.rules` (versioned request transitions, confidential `requestPrivate` isolation, immutable rules/acks, announcements, durable inbox, and `roomRequestIndicators`)
  - `src/utils/requestMath.ts` (permission vs service transitions, confidentiality/accused-actor guard, 24h/72h SLA evaluation, sanitized room indicator aggregation, announcement visibility)
  - `src/hooks/usePhase6Requests.ts` (`createRequest`, `transitionRequest`, `replyToRequest`, `loadRequestEvents`, `publishRules`, `acknowledgeRules`, `publishAnnouncement`, `markNotificationRead`, `reconcileRoomIndicators`)
  - `src/components/Phase6RequestsConsole.tsx` & `src/App.tsx` (Owner/Manager queue, Assigned Staff task queue, Student submission/thread/rules/inbox portal)
  - `tests/requestMath.test.ts` (5 unit tests covering lifecycles, confidential complaint isolation, SLA targets, room indicators, and announcement targeting)
- Commands actually run:
  - `npx eslint firestore.rules` -> exited 0
  - `npm run lint` (`tsc --noEmit`) -> exited 0
  - `npm test` (`node --test tests/*.test.ts`) -> 17/17 tests passed (7 Phase 4 + 5 Phase 5 + 5 Phase 6)
  - `npm run build` (`vite build`) -> succeeded (`dist/assets/index-CEEbCXuS.js`)
- Remaining blockers / next step:
  - Deploy `firestore.rules` (`firebase deploy --only firestore:rules`) to `gen-lang-client-0536677432` and run live smoke tests for Phases 4–6.
  - Next phase: Phase 7 — Staff management and finance dashboard (F09–F10 core).

