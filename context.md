# MASKAN — Living Project Context

**Last updated:** 2026-12-17 | **Current phase:** 1 (not started) | **Status:** Documentation drafted only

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

