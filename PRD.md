# MASKAN — Product Requirements Document

**Version:** 2.0 | **Date:** 2026-12-16 | **Status:** Proposed, not implemented

**Product:** Multi-tenant hostel management SaaS for Pakistan. **Language:** English, with Roman Urdu phase summaries. **Audience:** Founders, developers, designers, QA, and AI coding agents.

## 1. Product vision and scope

Maskan connects student, owner and restricted platform/developer consoles to a single secure backend per environment. Web-first delivery and later Android/iOS clients use the same backend contracts. Owners manage accommodation, finances, staff and services; students manage their stay, payments, requests and community. A hostel is not a separate app installation; it is an isolated tenant within Maskan. A user can belong to more than one hostel but must explicitly select the active one.

Goals: reduce manual registers, avoid missed payments, show accurate occupancy, shorten request resolution time, and provide trustworthy financial reports. Initial pilot targets (proposed, not measured): one hostel, 20–100 residents; 100% of verified receipts reconciled; zero cross-tenant access; 90% of requests recorded digitally; dashboard p95 load under 3 seconds on a representative connection. Establish baseline before claiming improvement.

### 1.1 Roles

| Role | Responsibilities |
|---|---|
| Platform administrator | Approve platform operator access, tenant provisioning/suspension and feature rollout; no routine student data access |
| Platform developer / SRE | Inspect redacted diagnostics, releases, health, usage and failed jobs; limited scoped recovery actions |
| Platform support / auditor | Support cases and masked operational metadata; read-only audit scope; sensitive access only through approved, expiring grants |
| Owner | Manage own hostel, membership, rates, deposits, staff, finance, approvals, announcements |
| Manager | Delegated operations permissions, no payroll or sensitive ID access unless explicitly granted |
| Accountant | Invoices, receipts, ledger, reconciliation, authorized refunds |
| Gate / mess / cleaning staff | Only assigned duties and minimum needed data |
| Student | Own data, room, invoices, payment history, requests, mess, bike, notices and opt-in chat |

Owner onboarding is approved by Maskan; student joins through an expiring invitation. Staff permissions are granted only by authorized owners. Guardian is an emergency contact, not an account role in MVP. A hostel can have multiple buildings and rooms. No user can assign their own role.

### 1.2 Requirements inventory and phase map

| ID | Requirement | Phase |
|---|---|---|
| F01 | Firebase setup, authentication, permissions, private photos/files, notification infrastructure | 1 |
| F02 | Student registration: phone, profile photo, CNIC, guardian name/phone/occupation, residential address, optional blood group/disability; verification and consent | 2 |
| F03 | Owner dashboard: room and bed totals, reserved/occupied/free/unavailable, arrivals/departures, overflow review, roommate display | 3 |
| F04 | Student bike/vehicle registration, owner approval and gate validation | 3 |
| F05 | Rent schedules, due/overdue, paid/unpaid/partial, optional fines and waivers; receipts; advance/security deposits and refund/damage deduction | 4 |
| F06 | Monthly mess subscriptions, separate or combined rent invoice, daily mess purchase, one-use QR redemption | 5 |
| F07 | Leave, overnight guest/visitor requests, complaints including staff complaints, suggestions, queries, cleaning requests, owner approvals and responses | 6 |
| F08 | Rules and regulations with acknowledgement, announcements, alerts and student Q&A | 6 |
| F09 | Staff identity, hiring date, job, payroll and payment recording | 7 |
| F10 | Total revenue, expenses, profit, AI-assisted analysis and recommendations | 7–8 |
| F11 | Real-time hostel student chat with block/report | 8 |
| F12 | Whole-hostel pictures and admin 3D view (Three.js): blinking room icons for student complaints/suggestions/requests and click-to-view details | 9 |
| F13 | Optional curfew safety/check-in, no compulsory continuous student location tracking | 9 |
| F14 | End-to-end testing, QA, pilot and release | 10 |
| F15 | Developer console, platform access, operational metrics, support and audit | 1 foundation; 7 operational completion; 8 AI telemetry |
| F16 | Shared backend and reusable client SDK, future student/owner Android/iOS clients | 1 foundation; 10 mobile release gate |

### 1.3 Product decisions and boundaries

- Recommended stack: Flutter Web for owner and student web-first MVP (proposed), Flutter Android/iOS from shared student code later, separate Flutter Web developer console and optional owner mobile client, TypeScript Cloud Functions gen 2, Firestore Standard, Firebase Auth, Cloud Storage, FCM, Hosting. Three.js isolated web module later for the admin 3D hostel view. This is a proposed greenfield design, not a review of any existing source code.
- PKR currency, integer paisa, server timestamps UTC; present dates and calculate billing periods in `Asia/Karachi` per hostel setting. No arbitrary floating-point money calculations.
- MVP = phases 1–7 core features and phase 10 release gates; phases 8–9 are separately gated enhancements. Apply QA in every phase, not just at release.
- Firebase does not itself transfer money, verify a Pakistani CNIC against NADRA, compare faces, or provide continuous GPS. External providers need separate approval and integration; no fake integrations. Start with manual cash/bank transfer verification. Maskan does not hold customer funds.
- Biometric request: device biometric app unlock is optional (OS handles templates). CNIC-to-selfie one-to-one identity verification is an optional future provider evaluation with informed consent, liveness, accuracy/fairness review, deletion, and human fallback. MVP uses restricted human document review; no face search or mandatory biometric enrollment. A visual match is not proof of CNIC authenticity. Under-18 onboarding needs a separately approved safeguarding process; initial pilot adult-only.
- GPS request revised to voluntary, time-limited safety check-in or gate records; owner receives overdue check-in status, not a continuous map of every student's movements. Missing permission/network does not prove misconduct. No automatic fine, lockout or punishment. Do not require location sharing for hostel services.
- Founder approvals before launch: tenant definition, owner onboarding process, actual fees/late policy, payment provider and settlement, CNIC necessity and retention, age policy, hosting region, support and incident contacts, pilot budget. Until approved, use synthetic data only for sensitive modules.

## 2. Phase-by-phase delivery plan

Each phase has a goal, implementation sequence, anticipated difficulties (not observed bugs), acceptance criteria, and model handoff prompt. After each phase, update `context.md` and record the real test evidence before proceeding. See `ARCHITECTURE.md` for canonical paths and API contracts and `DATA_FLOW_DIAGRAM.md` for flows.

## Phase 1 — Firebase foundation (F01)

**Goal:** secure, deployable skeleton with student/owner routes and a separate restricted developer console skeleton and role-based authorization. No business modules before rules and tenant isolation pass.

### 1A. Firebase project provisioning (console)

1. Install Git, Flutter stable, Android Studio/SDK, supported Node.js (22 recommended), npm, and a supported Java runtime for Emulator Suite. Run `flutter doctor`, `node --version`, `java -version`. Record versions and lockfiles in context. Use macOS/Xcode for iOS later.
2. Open https://console.firebase.google.com/ and create separate dev, staging, prod projects (unique project IDs). Use organization-owned accounts, MFA, least privilege IAM, separate CI deployment identities. Avoid personal shared passwords. Select analytics off initially to minimize collection.
3. Link billing for cloud deployment, phone SMS and Storage. Current Firebase Storage requires Blaze; a billing account is needed for SMS. Local emulators avoid live charges. Set budgets, alert thresholds (e.g. 50/80/100%), usage alerts and function instance caps; budgets are not a hard spending limit. Check actual rates, quotas, SMS availability and tax before enabling production.
4. Firestore: create Standard edition default database in production/locked mode. Choose region only after latency, data governance and availability review; shortlist nearby supported Asia regions and co-locate Functions/Storage when supported. Record exact region and bucket in context. Region selection is difficult to change later. Storage: provision default bucket, start locked. Do not assume bucket suffix; copy actual config. Set private access and retention.
5. Authentication: enable email/password (owner/manager) with verified email; enable phone sign-in for students after testing Pakistan carrier delivery and enabling appropriate SMS region policy. Configure password policy, email templates, authorized domains, test phone numbers. For owner MFA, evaluate Identity Platform and supported second factors; require strong account protection before prod. Phone OTP proves phone access only. Obtain consent for Google processing phone numbers.
6. Register student Android app with real application ID; add debug/release SHA-1/SHA-256, including Play App Signing certificate where applicable. Register student, owner and developer Web apps and authorized hosting domains. Later register iOS bundle, APNs key, push/background capabilities and URL scheme as documented. Do not use production signing credentials in dev.
7. Create Cloud Functions gen 2 TypeScript, Firebase Hosting for student, owner and developer web sites, FCM, App Check. Optional Remote Config for non-security flags, Crashlytics for mobile with scrubbed logs, Performance Monitoring after consent review. Use Cloud Logging and Monitoring for backend. Do not enable Realtime Database, AI, Analytics or other services merely because available.

### 1B. Repository and CLI setup

From a new `maskan/` repository (commands illustrative; record versions selected at install):

```bash
npm install -g firebase-tools
firebase login
firebase projects:list
firebase use --add                 # assign dev, staging, prod aliases
firebase init firestore storage functions hosting emulators
# functions: TypeScript; select supported Node runtime 22 in package.json
# hosting: apps/owner_web/build/web; SPA rewrite to index.html
# emulators: Auth, Firestore, Functions, Storage, Hosting
flutter create --platforms=web,android,ios apps/student_app
flutter create --platforms=web apps/developer_web
flutter create --platforms=web apps/owner_web
cd apps/student_app
dart pub global activate flutterfire_cli
flutterfire configure --project=YOUR_DEV_PROJECT --platforms=web,android,ios
flutter pub add firebase_core firebase_auth cloud_firestore firebase_storage cloud_functions firebase_messaging firebase_app_check
cd ../owner_web
flutterfire configure --project=YOUR_DEV_PROJECT --platforms=web
flutter pub add firebase_core firebase_auth cloud_firestore firebase_storage cloud_functions firebase_app_check
cd ../developer_web
flutterfire configure --project=YOUR_DEV_PROJECT --platforms=web
flutter pub add firebase_core firebase_auth cloud_functions firebase_app_check
cd ../..
```

Configure three distinct Hosting targets (`student`, `owner`, `developer`) in `firebase.json`, each with its own Flutter `build/web` directory and SPA rewrite. Create sites in each approved environment and map them with `firebase target:apply hosting <target> <site-id> --project <alias>`. Separate sites are not a security boundary; platform endpoints still enforce permissions. Run `firebase init` in repo root after explicitly selecting dev project; if prompted for Hosting files, use the build path above and avoid overwriting Flutter output. `flutterfire configure` creates platform configuration; repeat for each environment with separate generated options and platform flavors/build targets. Ensure app ID/bundle ID matches registered app. Public Firebase config identifies project, not an admin secret; access is protected by Rules, Auth, App Check, IAM. Never commit service account JSON, provider keys, signing passwords, or `.secret.local`. Commit `firebase.json`, rules, indexes, `.firebaserc` aliases (no secrets), lockfiles. Use Application Default Credentials/managed service identities in Functions. Use Secret Manager for external keys, e.g. `firebase functions:secrets:set PAYMENT_WEBHOOK_SECRET --project staging` after provider approval; bind secret only to the relevant function. Prefer CI Workload Identity Federation instead of long-lived keys.

Suggested tree:

```text
maskan/
  apps/student_app/       # Flutter web + future Android/iOS
  apps/developer_web/     # restricted platform operations
  apps/owner_web/         # Flutter web
  packages/domain/        # shared Dart types and validation
  packages/maskan_client/ # reusable repositories, API wrappers, auth and DTO mapping
  contracts/v1/          # versioned schemas and compatibility fixtures
  functions/src/         # TypeScript modules and adapters
  tests/rules/            # Firestore and Storage rule tests
  firebase.json
  firestore.rules
  firestore.indexes.json
  storage.rules
  .firebaserc
  docs/PRD.md
  docs/ARCHITECTURE.md
  docs/DATA_FLOW_DIAGRAM.md
  context.md
```

### 1C. Initialize and connect

```dart
// Example startup; generate firebase_options.dart for selected environment.
Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  await Firebase.initializeApp(options: DefaultFirebaseOptions.currentPlatform);
  // Configure App Check and emulator clients before using Firebase services.
  runApp(const MaskanApp());
}
```

Import Flutter widgets, firebase_core and generated options. `MaskanApp` is your own root widget. Select environment at build time, not via a user-facing toggle. Ensure Functions client calls the selected region (`FirebaseFunctions.instanceFor(region: configuredRegion)`). Build Auth repository with `authStateChanges()`, then load authorized memberships and route to owner, student, pending, or suspended screen. UI role guards are convenience only; server enforces every action. On logout clear app caches and unregister device token. Disable persistent web Firestore cache for shared admin computers; avoid caching CNIC/health records on devices. Protect sensitive reads with backend endpoints and no-store response policies.

### 1D. Authentication workflow

Owner: platform-approved invite → email signup → verify email → redeem one-time invite → server creates membership → select hostel → dashboard. Student: invite + consent → normalize phone to E.164 (+92...) → `verifyPhoneNumber` mobile callbacks → `PhoneAuthProvider.credential` + `signInWithCredential` → redeem invite → pending registration. Web phone uses `signInWithPhoneNumber` and reCAPTCHA (not required for owner email flow). Handle timeout, resend cooldown, invalid code, quota, network failure and account recovery; test numbers only dev/staging. Do not log OTPs. Use email password reset and anti-enumeration behavior. Account recovery/phone change requires reauthentication and support procedure; never merge by phone or email alone. Auth UID is stable identity, not CNIC or phone.

Backend `redeemInvite` hashes token, checks expiry, intended role/recipient, tenant status, replay and authenticated identity; writes membership and audit atomically. `bootstrapOwner` is platform-only (trusted provisioning workflow). Canonical role in Firestore membership; custom claims optional for coarse platform role only, never use a stale claim as sole hostel authorization. Revocation: disable membership immediately, revoke sessions/disable account where appropriate, and stop listeners/clear data. A former member cannot read new data.

### 1E. Database and access control

Create canonical collections in Architecture; initialize only via admin seed script/functions, not public client writes. Use default-deny Firestore rules, tenant path + active membership, field-separated documents, and ownership checks. Sensitive data and finance writes go via Functions. Firestore rules are not filters: client queries must satisfy ownership restrictions. Admin SDK bypasses Rules, so validate auth, membership, role, resource IDs and schema again on every endpoint. Use emulator negative tests for all paths. Example starting point (intentionally denies everything except own membership; expand explicitly after tests):

```javascript
rules_version = '2';
service cloud.firestore {
 match /databases/{database}/documents {
  match /hostels/{hid}/members/{uid} {
   allow get: if request.auth != null && request.auth.uid == uid;
   allow list, create, update, delete: if false;
  }
  match /{document=**} { allow read, write: if false; }
 }
}
```

A minimal self-membership read supports pending/suspended routing without granting access to operational data. Membership discovery uses server `listMyHostels`, querying server-controlled membership references. For every operational read check active tenant and appropriate active membership; explicitly allow pending user access only to own registration status. Use separate safe directory docs for roommate/chat. Configure indexes in version control: invoices `(studentUid, dueAt)`, `(status, dueAt)`; requests `(studentUid, createdAt)`, `(status, createdAt)`; ledger `(effectiveAt, type)`; room status, mess records and chat as needed. Index field exemptions for large descriptions and encrypted fields. Query one hostel, paginate, avoid unrestricted collection-group queries. Server timestamps and transaction retries, unique deterministic keys for allocation and invoices.

### 1F. Pictures and private files

Use Cloud Storage for binary files, Firestore for metadata only. Suggested paths:

```text
hostels/{hid}/uploads/{uid}/{uploadId}/original
hostels/{hid}/identity/{uid}/{fileId}
hostels/{hid}/avatars/{uid}/{fileId}
hostels/{hid}/receipts/{receiptId}/{fileId}
hostels/{hid}/expenses/{expenseId}/{fileId}
hostels/{hid}/properties/{assetId}/{fileId}
```

1. User chooses camera/gallery via platform permission and explains purpose. Backend `createUploadIntent` checks tenant, role, type, quota and consent, creates one-time intent and server-generated object path. Store expected max size (proposed photo 5 MB; PDF 10 MB), allowed type and expiry.
2. Upload using authenticated SDK (`putFile` mobile, `putData` web). For identity/evidence enforce create-only staging rules that verify UID, pending/active membership as appropriate, matching unexpired intent via Firestore rules and size/type. No client listing or reading of staging. Rules MIME checks alone do not establish file safety.
3. Storage finalize handler validates actual magic bytes, size, image decoding and malware scan; strips EXIF (including GPS), re-encodes accepted photos, quarantines or deletes rejected objects, promotes to private final path via server. Make processing idempotent using object generation; ignore final-path triggers to prevent loops. Metadata: ownerUid, purpose, storagePath, size, contentType, scanStatus, createdAt, retentionUntil, source generation. Cleanup stale staging objects and orphan metadata. Do not store raw image base64 in Firestore.
4. For sensitive identity files deny direct client reads/writes on final paths, deliver via authenticated backend proxy with authorization, audit and `Cache-Control: no-store`. Do not issue persistent token download URLs for CNICs; revoke any accidentally issued token. Ordinary avatars and property photos may use authenticated SDK reads with tenant rules; share public listing photos only via explicit publication process. Never expose CNIC/receipt file paths in directory docs.
5. Separate sensitive identity records and optional medical/accessibility fields; restrict staff access, encrypt highly sensitive fields with managed keys if retained, audit access, document deletion schedules and backups. Default proposed retention: raw selfie/CNIC delete within 30 days of verification unless documented need and approved policy; keep verification outcome/minimum necessary evidence. Honor correction/deletion requests with documented exceptions. No real ID uploads until policies and access tests approved.

Storage initial locked template (expand staging rules only after intent contract is implemented):

```javascript
rules_version = '2';
service firebase.storage {
 match /b/{bucket}/o {
  match /{allPaths=**} { allow read, write: if false; }
 }
}
```

### 1G. Cloud Functions, FCM and App Check

- Callable `onCall` functions with `enforceAppCheck: true` in deployed apps after provider setup. Validate token/context and active permissions; use typed input schema (e.g. Zod), reject unknown fields, `HttpsError` codes, audit identifiers, rate limits, and idempotency keys. Scheduled jobs use `onSchedule`; event handlers may repeat, so use deterministic job/event IDs. Webhooks are separate HTTP endpoints, verify provider signature over raw body and replay protections, not App Check.
- FCM: request permission, register tokens per UID and device after auth, rotate on refresh, remove at logout and invalid-token responses. Android notification channel; iOS APNs and permissions; owner web uses in-app inbox first (push later with service worker/VAPID). Write notification record first, then outbox worker sends generic payload with record ID; never send CNIC, complaint text or health data to lock screen. FCM is best-effort, inbox is source of truth. No sensitive topic broadcasts.
- App Check: register Android Play Integrity, web reCAPTCHA supported provider, iOS App Attest/DeviceCheck as supported. Use debug provider only on local/dev builds, protect debug tokens, monitor metrics before enforcement, verify staging clients and callable tests. App Check does not replace user auth or rules.
- Remote Config is optional for rollout flags only; server verifies feature permissions. Logging: structured IDs and error code, no PII, OTP, auth token or raw request payload. Separate service accounts and minimum IAM for jobs, file worker, payment and AI adapters.

### 1H. Local development, CI, deployment and backups

```bash
firebase emulators:start --project demo-maskan
# Configure SDKs before first use: Auth 9099, Firestore 8080,
# Functions 5001, Storage 9199 (confirm actual firebase.json ports).
# Android emulator host 10.0.2.2, web/desktop localhost; physical device LAN as appropriate.
firebase emulators:exec --project demo-maskan "npm --prefix tests/rules test"
# After project scripts/tests exist:
npm --prefix functions ci
npm --prefix functions run build
cd apps/owner_web && flutter analyze && flutter test && flutter build web
cd ../student_app && flutter analyze && flutter test && flutter build web
cd ../developer_web && flutter analyze && flutter test && flutter build web
cd ../..
firebase deploy --only firestore:rules,firestore:indexes,storage,functions,hosting --project staging
```

Set emulator host explicitly for Auth, Firestore, Functions and Storage (`useAuthEmulator`, `useFirestoreEmulator`, `useFunctionsEmulator`, `useStorageEmulator`). Add a demo-project guard to prevent tests hitting production. Mock FCM, OCR, payments, AI and scheduling; validate those real integrations separately in staging. CI: lint, format, unit tests, rule tests, integration tests, build, dependency/secret scan, manual approval then deploy rules/indexes, Functions, client in compatible order. Roll back Hosting release or redeploy previous compatible Functions/rules; never blindly downgrade data schema. Set backup/PITR options based on paid plan and retention approval; Storage files and Auth users require separate recovery procedures (Firestore backup alone is insufficient). Test restore into isolated environment. Provisional RPO 24h/RTO 4h subject to tested budget and design. Budget: estimate Auth SMS, Firestore reads/writes/indexes, Storage GB/egress, Functions CPU/network, scheduler, logs/backups and AI. Monitor usage per tenant; limit listener scope, image size and jobs. No fixed cost promised.

### 1I. Developer view — platform control plane (F15)

**Roman Urdu:** Hostel owner sirf apna hostel manage karega. Maskan ki apni team alag developer console se system ki health, errors, tenant status, AI usage aur releases dekhegi. Production database ka unrestricted access rozana ka kaam nahi hoga.

1. Create organization-owned Firebase/Google Cloud projects. In Google Cloud IAM, grant named founder accounts administrative access only as needed; require MFA, separate personal identities, protected recovery and at least two trusted administrators. No shared super-admin password. Engineers get dev/staging access; production monitoring via selected IAM roles (e.g. `roles/monitoring.viewer` or restricted log views), not project Editor. Data access through a separate, approved time-limited IAM grant where strictly necessary. Firebase Console shows Auth, Firestore, Storage, Functions; Cloud Console shows logs, quotas, billing, IAM and backups. IAM console privileges are not limited by Firebase Security Rules.
2. Create `apps/developer_web` and a distinct Hosting site (e.g. `ops.example.com`, illustrative only). Register it as a Web app inside each matching Firebase environment. Use email sign-in with verified identity and mandatory MFA for platform roles; select an MFA provider/Identity Platform configuration and prove it in staging before real access. No public developer signup. Bootstrap first platform admin using an approved audited server-side provisioning script with ADC, not a client endpoint. Use named staff accounts distinct from owner/student accounts.
3. Store current platform permissions in server-only `platformMembers/{uid}`. Optional custom claim `platformStaff` is a coarse hint only. Every platform API checks active account, current permission and required recent MFA-backed authentication on the server; high-risk operations require a second authorized approver. Separate role grants from tenant roles. Disable access immediately on revocation; revoke sessions and remove IAM grants independently. No platform permission granted through hostel owner flow.
4. Build dashboard routes: overview (active hostels, counts, health, freshness), tenants (provision, suspend, resume with reason and impact preview), diagnostics (redacted error code, correlation ID, function latency, retry queue), usage/billing (aggregates, budget alerts), support (case ID and masked tenant metadata), audit and releases (read-only deployment status), AI operations (phase 8; model/config version, token use, cost estimate, latency, failure count, kill switch). Do not show fake figures for features not implemented. Each screen calls scoped platform functions; no raw Firestore browser, arbitrary queries, credentials, private chat, CNIC, medical data or GPS feed.
5. Add separate callable operations in architecture section 7A. Use server-maintained aggregate projections, pagination and explicit retention. Do not call provider APIs from browsers or expose API keys. Developer console can inspect AI performance and disable AI; hostel owner alone gets their authorized finance insight. Platform access to tenant records requires a documented support case, purpose, minimal fields, independent approval and expiry. Sensitive identity/health and private chat are excluded from ordinary support grants. Every action/attempt is audited with safe metadata; no impersonation or password/OTP disclosure. Repair via vetted domain commands, not manual ledger mutation.
6. Configure monitoring alerts, budget notifications and incident runbooks. A failed job can be retried only by named allowed job type, with idempotency, approval for financial side effects and audit. Releases through reviewed CI/CD; dashboard is not an arbitrary code execution or production deploy interface.

**Phase 1 acceptance extension:** platform admin and developer authenticate with synthetic accounts; owner/student calling any platform endpoint denied; developer cannot grant roles or export raw records; revoked platform access denied even with stale claims; expired support grants denied; audit evidence and masked metrics verified; direct Firestore reads of platform collections denied. MFA enforcement and real environment access checked in staging; no real student records.

### 1J. Shared backend and future mobile readiness (F16)

**Roman Urdu:** Web, Android aur iPhone ke liye alag database nahi banana. Same environment mein sab apps ko register karo. UI change hogi, lekin rent, payment, requests aur permissions ki logic Cloud Functions mein aik hi rahegi.

- Web-first decision: implement responsive student web and owner web first; keep Android/iOS scaffolding in `apps/student_app` and add mobile owner shell only if approved. Platform developer console remains web-only. All clients in one environment share its Auth, Firestore, Storage, Functions and existing tenant IDs. Dev/staging/prod never share data or credentials.
- Keep `packages/domain` pure Dart DTOs and `packages/maskan_client` reusable repositories: auth/session, hostel selection, billing, requests, files, chat and notification interfaces. Separate web/mobile adapters for camera, file picker, device biometric unlock, notification permissions and secure local storage. No `dart:html` or mobile-only imports in shared domain/client interfaces. Browser and mobile use same canonical Firestore read paths and existing callable names, not copied business logic.
- Document callable request/response, error codes, versioned schemas, query constraints and indexes in `contracts/v1/`; retain existing `{ hostelId, requestId, payload }` envelope and command names. The server calculates amount, fine, occupancy, authorization and state. Add contract tests to replay identical fixtures from web and mobile clients. Use stable Firebase UID; sign in with same linked credential, do not create duplicate accounts by matching phone/email.
- For a later app, register Android package/iOS bundle in the existing dev/staging/prod projects, generate FlutterFire options for correct target, configure signing fingerprints, App Check, APNs/FCM and deep links. Set Functions region to the already deployed region; reuse client package. Platform-specific configuration and security registration may change; do not rewrite the backend, create duplicate collections or migrate existing data merely to add a client. New functionality can still require additive backend changes.
- Test Android/iOS builds against staging with same accounts and tenant fixtures. In phase 1 use harmless representative commands; after phases 4 and 6, test web-created invoices and mobile-submitted requests with owner approval. Offline drafts may queue safely; money/QR/bed commands require server confirmation. Retry same request ID; never display unverified success.

**Phase 1 acceptance extension:** shared Dart package compiles for web and Android, contract fixtures pass, staging app registrations are documented, old clients retain compatibility. iOS build/signing verification may wait until macOS/Xcode is available; record NOT RUN until then. A mobile release cannot pass with untested target platforms.


### Phase 1 anticipated challenges / solutions

| Challenge | Solution |
|---|---|
| Wrong Firebase environment | Build-time selection, explicit CLI project, emulator guard |
| OTP not received | Verify SHA, SMS region, billing, carrier tests, cooldown, supported recovery |
| Public files or cross-tenant reads | Default deny, intent-based uploads, private proxy, negative tests |
| Duplicate events | Idempotency and transactions |
| Unexpected charges | Budgets and monitoring, quotas/rate limits, no production tests |
| Developer privilege leak | Separate platform membership, MFA, scoped API, deny direct data reads, audit |
| Web/mobile contract drift | Shared Dart package, versioned schemas, cross-client integration fixtures |

**Acceptance gate:** owner/student authentication works with synthetic users; pending student cannot read other data; hostel A cannot access hostel B; role changes immediately enforced; invalid uploads rejected; valid staging photo processed once; device token registration works; CI rules tests green; staging project smoke test passed. No production IDs before policy approval. Deliver repo skeleton, security rules/tests, emulator config, screenshots of synthetic login, deploy runbook and actual context entry.

**Roman Urdu:** Pehle Firebase ki bunyaad secure banao. Login, hostel permissions aur private photos sahi chalain; phir asal features shuru karo. Sirf UI par role check kaafi nahi.

**AI handoff prompt:** Read PRD phase 1, Architecture and context. Inspect existing repo first. Configure only dev/emulator unless authorized. Implement and test auth, membership, file intents, rules, developer access and shared client contracts (1I–1J); report exact commands, failures and fixes. Update context with verified evidence, then stop at gate.

## Phase 2 — Student registration and identity (F02)

**Goal:** student onboarding with minimal necessary private data and human approval. Depends on phase 1.

- Screens: join invitation, consent, phone OTP, basic profile, CNIC details and photo if approved, guardian contact, residence, optional blood group/accessibility, review/status, correction and appeal. Owner sees pending applications, approves or requests correction. Separate emergency-only fields and restricted ID views. Explain why guardian occupation/residence is requested; do not require unless justified.
- Validate normalized phone, CNIC 13 digits format only (not authenticity), required fields, file status and consent version. Use encrypted CNIC if necessary and a server-keyed HMAC only where deduplication is justified, scoped to tenant. No global identity tracking. MVP manual in-person confirmation; show `pending`, `needs_correction`, `verified`, `rejected` with reason. Human review and appeal. Device biometric unlock does not establish identity. Optional future provider must use 1:1 comparison only, consent and manual alternative; never auto-reject based on score; do not retain biometric templates in Maskan.
- Functions: `submitRegistration`, `reviewRegistration`, `getPrivateProfile`, `requestProfileCorrection`, `recordConsent`. Write review audit, notify student. Membership remains pending until approved; approved does not mean assigned a bed. Separate `identityRecords` and `emergencyProfiles` from `directory`.
- Challenge: poor photos, duplicate submissions, sensitive data exposure. Solution: file validation, idempotent submit, limited reviewer permissions, human correction, deletion job. Do not fabricate completed biometric verification.
- Acceptance: pending access restricted; valid application approved once; wrong tenant rejected; optional fields can be skipped; other students cannot read CNIC/guardian/health; deletion workflow tested; rejected applicant can appeal.

**Roman Urdu:** Student apna form aur photo deta hai; admin verify karta hai. CNIC number ka format check asal identity verification nahi. Sensitive information sirf authorized reviewer dekhe.

**AI handoff:** Implement phase 2 on phase 1 contracts. Use fake documents, no live biometric provider. Test pending/approved/denied and file deletion; log actual obstacles and decisions in context; stop at gate.

## Phase 3 — Rooms, seats, dashboard and vehicles (F03–F04)

**Goal:** accurate occupancy and authorized vehicle records. Depends on 2.

- Owner creates buildings, rooms, individual beds, rates, maintenance status. Dashboard totals: total physical beds = available + reserved + occupied + unavailable; total rooms, room occupancy, arrivals/departures, pending applicants, overflow/unassigned separately. Never silently overbook. Student views own room and roommate safe display name/avatar where opted in.
- Assign/transfer/check-out via server transaction: read student occupancy lock, target bed and current assignment; verify capacity and active membership, update old/new bed and assignment history atomically. Reservation has expiry; check-out frees bed after authorized action, triggers deposit settlement separately. Maintain counters transactionally or recompute, reconciliation job compares canonical beds vs summaries. Do not calculate availability from number of users alone.
- Vehicles: student submits type, plate, optional picture; admin approves/rejects; unique active normalized plate per hostel (server lock); gate staff can lookup vehicle and limited student identity, record entry/exit, flag unknown vehicle; revoke on checkout. No automated plate surveillance required.
- Functions: `createRoom`, `assignBed`, `transferBed`, `checkoutStudent`, `submitVehicle`, `reviewVehicle`, `recordGateEvent`. UI screens with pagination, filters, empty and loading states.
- Challenge: two admins assign last bed simultaneously; solve using transactional lock and retry. Duplicate plate/overflow flagged, not hidden.
- Acceptance: concurrent last-bed assignment produces one winner; transfer releases old bed; counters match source; reserved expiry frees bed; cross-hostel access blocked; roommate data minimal; unknown plate flagged; departed student's active privileges end.

**Roman Urdu:** Har bed ka alag record rakho. Jab ek bed fill ho, doosra admin usi bed ko assign na kar sake. Student ki bike uske account se link hogi.

**AI handoff:** Implement phase 3 transactions and dashboard from canonical beds; simulate concurrency, transfers and checkout; update context with schema/index changes and test results.

## Phase 4 — Rent, receipts, fines and security deposits (F05)

**Goal:** auditable monthly billing and manual payment reconciliation. Depends on 3.

- Owner configures rent, billing day, due date, grace period, fixed/capped late fee, waiver authority and prorating policy; snapshot terms on invoice. Student sees amount, line items, due date, paid balance, status and receipts. Generate invoice with deterministic `studentUid_period` key; scheduled job handles eligible active assignments, effective dates and retry. Phase 5 will add mess line items without duplicate charge. For move-in/out define prorating and final settlement policy before pilot.
- State: invoice `open/partial/paid/void` plus derived overdue flag; payment `submitted/under_review/verified/rejected/reversed`. Owner can record cash/bank transfer, student can upload proof, accountant reviews against actual bank/cash record. Proof upload never marks paid. Payment must reference amount, currency, source, invoice allocation, verifier and unique reference. Reject overpayment unless approved credit flow. Separate partial allocations, credits and refund entries. Online payment gateway optional after contract and sandbox; use provider checkout, signed webhook and reconciliation; no card credentials in Maskan.
- Transaction `verifyPayment` checks permission, reference/idempotency, invoice balance, creates immutable payment and balanced ledger postings, updates invoice, creates receipt record + outbox. Receipt PDF generated asynchronously from verified data, serial unique within hostel, download private; failure retries without charging again. Reversal creates compensating entries and linked correction receipt, never edit posted payment.
- Security deposit: separate liability account. Track required, received, outstanding, held, deductions, refunded. Damage deduction requires evidence, notice and owner approval with dispute process. Deposit receipt: debit cash, credit deposit liability. Refund: debit liability, credit cash; approved deduction reclassifies liability to appropriate recovery account per accounting policy. Deposit is not ordinary rent revenue.
- Example: rent PKR 12,000, fine 500 approved, paid 10,000 => balance 2,500. Deposit PKR 5,000 held separately. No double-counting of invoice and payment. Ledger examples and dashboard basis in Architecture.
- Challenge: repeated scheduler/webhook, fake screenshot, simultaneous payment approvals, refund mismatch. Solution: deterministic ID + transaction + signed webhook where applicable + human reconciliation + append-only ledger.
- Acceptance: duplicate invoice/payment creates no extra balance; partial/late/waived/void cases correct; receipt only after verification; reversed payment reopens appropriate balance; deposit not revenue; ledger balances; unauthorized finance edits denied.

**Roman Urdu:** Rent, fine aur advance deposit alag records hain. Screenshot se payment paid nahi hoti; verify honay ke baad receipt banti hai. Deposit ko profit mein count mat karo.

**AI handoff:** Build phase 4 manual payments first, using integer paisa and transaction tests. Mock gateway; no live money. Reconcile sample ledger and record exact evidence in context.

## Phase 5 — Mess management and QR (F06)

**Goal:** monthly mess subscription and one-day meals. Depends on 4.

- Owner defines plans (monthly/daily), rates, meal slots, cutoffs, capacity, menus, start/end, cancellation rules. Student enables plan (owner policy approval), sees pricing, requests daily meal and pays. Monthly invoice includes mess only if active/eligible; price snapshot and explicit charge period. Daily order separate invoice or line item, no double charge for meals covered by subscription. Cancellation/refund policy before purchase.
- Daily flow: create order -> reserve slot if needed -> create charge -> payment verified -> issue short-lived opaque QR token (store hash, no CNIC/phone) -> authorized mess staff scans -> server transaction validates tenant, slot, paid/covered status, expiry and unused state -> redeemed. Offline scan cannot promise acceptance; offer audited manual fallback and later reconciliation. QR can be regenerated after expiry only for valid unused entitlement; revoke previous token.
- Functions: `setMessPlan`, `subscribeMess`, `orderDailyMeal`, `issueMealToken`, `redeemMealToken`, `cancelMeal`. Dashboard monthly subscribers, daily orders, paid/served/unserved. Use same ledger/payment service.
- Challenge: QR screenshots shared, duplicate scans, monthly/day overlap. Solution: one-use atomic redemption, slot/expiry constraints, staff identity confirmation as needed, plan coverage logic.
- Acceptance: paid daily meal issued once; two simultaneous scans one success; unpaid/expired denied; covered subscriber not billed twice; canceled order handled per policy; daily counts reconcile.

**Roman Urdu:** Monthly mess walay ko monthly bill, daily walay ko us din ka charge. Payment verify ho to QR mile, aur ek QR sirf aik dafa redeem ho.

**AI handoff:** Implement phase 5 using existing billing service. Test plan changes, entitlement overlap and concurrent QR redemption; record context evidence.

## Phase 6 — Requests, complaints, rules and alerts (F07–F08)

**Goal:** replace informal WhatsApp requests with auditable workflows. Depends on 2; guest capacity uses 3.

- Student creates leave (dates/return), guest/visitor (date, overnight, minimum visitor details), complaint including staff, suggestion, cleaning request (room/slot), or general query/Ask a Thing (free-text Q&A). Room-related requests, complaints, and suggestions link to the relevant `roomId` (derived from active assignment or selected room) so authorized admin views and the Phase 9 3D hostel map can surface room-level indicators. Owner reviews queue, assigns appropriate staff, approves/rejects with reason, or replies/resolves. Guest approval respects capacity/roommate consent when relevant, never auto-assigns a bed; record gate visit check-in/out separately. Leave status does not prove live location.
- Request lifecycle `submitted -> in_review -> approved/rejected` for permission requests; service/complaint `submitted -> in_review -> assigned -> resolved -> closed` with reopen/escalate. Student may cancel before decision under policy. Confidential staff complaint restricted to independent owner/manager, never routed automatically to accused staff. Attachments private. Student can track status and reply.
- Rules publish version and effective date; students acknowledge exact version, no retroactive edits. Announcements targeted by hostel/room as authorized; send durable inbox record then FCM. Notification deep-link rechecks access. Avoid sensitive payloads.
- Functions: `createRequest`, `transitionRequest`, `replyToRequest`, `publishRules`, `acknowledgeRules`, `publishAnnouncement`. Staff task queue only assigned information. Set SLA targets (proposed 24h acknowledgement, 72h resolution) and escalation, not guarantees.
- Challenge: conflicting decisions and sensitive complaint disclosure. Solution: allowed state transitions, version checks, scoped roles and audit.
- Acceptance: student sees own request only; owner decision reason visible; accused staff denied; rules version acknowledgement retained; push failure leaves inbox intact; guest/leave approved and expired correctly.

**Roman Urdu:** Student request bhejta hai, admin decision deta hai, aur status dono taraf update hota hai. Staff ki complaint usi staff ko automatically nahi dikhani.

**AI handoff:** Implement typed request workflows and notification outbox; test each transition and confidentiality case; update context with failures and fixes.

## Phase 7 — Staff management and finance dashboard (F09–F10 core)

**Goal:** manage employees, salaries, expenses and accurate financial reporting. Depends on 4–5 for billing data.

- Owner adds staff ID, contact, job, start/end dates, active status, salary schedule and delegated permissions; sensitive identity data separately restricted. Payroll run creates period-specific obligations; owner approves, accountant records manual payout and reconciliation, staff sees own payslip if account provided. Real bank payout later via approved provider; no direct transfer merely by marking paid. Termination revokes access. Record expenses with category, vendor, date, amount, proof, approval and reversal; salaries should not be double-counted as expense when paid.
- Dashboard: billed rent/mess, verified receipts, pending receivables, actual cash inflow/outflow, deposit liabilities, salary and expense breakdown, occupancy, profit. Display cash and accrual basis separately. Accrual revenue minus recognized expenses gives operating profit (before taxes/other items unless included); cash net flow is not profit. Finance summary generated from balanced ledger, not AI. Export scoped CSV with formula injection protection and audit. Monthly reconciliation compares provider/bank/cash register vs ledger and highlights discrepancies.
- Functions: `createStaff`, `updateStaff`, `createPayrollRun`, `approvePayroll`, `recordSalaryPayout`, `recordExpense`, `reverseEntry`, `getFinanceReport`, `exportFinanceReport`. Owner only sees own hostel data; accountant restricted to finance. Audit corrections.
- Challenge: salary paid twice or cash/invoice double counting. Solution: period locks, payment reference uniqueness, ledger reconciliation, separate liability/revenue accounts.
- Acceptance: one payroll obligation per employee-period; rejected/approved/payout states correct; profit excludes held deposit; totals reconcile to fixtures; unrelated staff cannot view salary; exports protected.

**Roman Urdu:** Staff ki salary aur hostel ke kharchay ledger mein record hon. Profit actual accounting data se niklay, AI se guess na karwao.

**AI handoff:** Implement finance and payroll with balanced posting fixtures; compare expected vs actual cash and accrual reports; record reconciliation evidence in context.

### Phase 7 operational extension (F15)
Complete developer dashboard with redacted job health, tenant aggregates, reconciliation mismatch counts, safe support grants and audited recovery commands. No new privileged access to raw ledger or student profiles. Test role denial, stale metrics, failed jobs and approval workflow. Update context with permission matrix, metric definitions, tests and incident runbook. Roman Urdu: developer ko problem ka pata chale, magar woh bina approval data ya payments change na kar sake.

## Phase 8 — AI financial assistant and in-app chat (F10 advanced, F11)

**Goal:** optional financial insights and student community. Depends on 7 for AI, 2–3 for chat.

- AI receives only authorized, aggregated hostel financial data by category/period, no CNIC, chats, student names, or raw receipts. Server calculates totals and trend; AI explains expense changes, suggests savings and flags uncertainty. Output schema: period, source report ID, observations, suggestions, estimated effect with assumptions, caveats. Owner manually accepts or ignores; AI cannot change ledger, salaries, prices or make payments. Treat expense labels/user text as untrusted, no tools for writes. Validate output; fallback deterministic report when provider unavailable. Cost cap per tenant, opt-in feature flag, provider contract and retention review.
- Chat: student opt-in discoverability within same hostel, 1:1 and hostel groups. Safe names/avatar only. `createConversation`, `sendMessage`, `markRead`, `blockUser`, `reportMessage`. Conversation membership enforced; paginated realtime listeners, timestamp + messageId ordering, dedup, rate limits, block/report and moderation process. Owner cannot browse private chats by default; only narrowly scoped reported content for designated moderator, audited. No claim of end-to-end encryption; Firebase TLS/at-rest protections do not equal E2EE. Start text-only, later scanned media. Define retention/deletion and leave-hostel policy.
- Challenge: hallucinated profit, prompt injection, spam and harassment. Solution: deterministic inputs, schema validation, read-only AI, blocked-user enforcement, moderation and cost cap.
- Acceptance: AI figures match report or response rejected; no sensitive info sent; provider failure shows report; blocked sender denied; another tenant cannot see chat; messages not duplicated; report workflow tested.

**Roman Urdu:** AI sirf hisaab samjhay aur suggestions de, paisay khud change na kare. Chat apne hostel tak limited ho, block/report zaroor ho.

**AI handoff:** Build opt-in adapters, use mock provider, test malformed output and adversarial input, chat authorization and abuse; log actual tests and unresolved risks.

### Phase 8 AI operations extension (F15)
Add AI adapter telemetry to platform console: model version, aggregate requests, latency, errors, estimated token charges and server-enforced disable/enable action (approved platform admin only). No raw prompts, student PII or owner financial records in platform telemetry. AI remains advisory and tenant-scoped. Test kill switch, redaction, failure fallback and access denial; update context.

## Phase 9 — Property visualization and optional safety check-ins (F12–F13)

**Goal:** useful visual property layout and proportionate safety workflow. Depends on 3 and 6.

- **Admin/Owner 3D Hostel View (Three.js, deferred implementation):** As a visual ("beauty") enhancement to the admin/owner web console (`apps/owner_web`), the owner/admin uploads pictures of the whole hostel (exterior, buildings, floors, and rooms) via the validated Storage upload workflow (`createUploadIntent` -> `hostels/{hid}/properties/{assetId}/{fileId}`) along with configurable floor-plan/3D geometry (optimized glTF/GLB or parametric geometry). An isolated Three.js web module renders an interactive 3D view of the entire hostel and maps each 3D room mesh (`meshId`) to its canonical `roomId` (`hostels/{hid}/rooms/{roomId}`) and safe availability status.
- **Room Complaint, Suggestion & Request Indicators (Admin View):** Whenever a hostelmate/student submits a complaint, suggestion, cleaning request, or other room-linked request that remains active/open (`submitted`, `in_review`, `assigned`), the 3D hostel view renders a blinking/pulsing indicator icon (or visual alert badge) on that room. Indicator state comes from sanitized room-level counts/flags (`summaries/roomRequestIndicators`), keeping raw text and confidential data out of the 3D scene payload.
- **Click-to-Inspect Room Details:** Clicking any room in the admin 3D view opens an authorized room detail panel/drawer displaying the room's summary and the detailed complaints, suggestions, and requests for that room (with quick actions to review, assign, reply, or resolve via the Phase 6 workflow). Confidential staff complaints remain restricted to the owner or authorized independent manager and are never exposed to accused staff or unauthorized roles.
- **Student Boundary & Fallback:** Asset validation, versioning, photo permission, and caching apply only to non-sensitive assets; no student names, CNICs, or personal info appear in public/shared 3D layouts. Students see only permitted general property/room views—never other students' complaints, suggestions, or personal locations. Provide an accessible 2D room list and request queue fallback for low-end devices or WebGL failure.
- Safety: owner sets documented check-in window, student can opt in to a limited check-in session and confirm return via app or gate record. Optional one-time location confirmation only when knowingly initiated by student, with clear purpose, permission and deletion; default off, revocable. Prefer storing `confirmed/unknown/overdue` and timestamp instead of coordinates. If no check-in by grace time and no approved leave, create neutral reminder/alert for authorized safety staff; manual follow-up, no inference of location or automatic penalty. Provide no-location alternative. Continuous live tracking of every student is excluded from proposed scope; any expansion needs fresh safety, legal and safeguarding review.
- Functions: `publishPropertyLayout`, `recordCheckIn`, `evaluateCheckInWindow`, `revokeSafetyConsent`. Store consent version and expiry, restrict access, audit and delete expired events. GPS failure, inaccurate location or no network means unknown, not absent.
- Challenge: heavy 3D assets, inaccurate GPS, coercive monitoring. Solution: optimized meshes, fallback UI, limited voluntary checks, no background tracking, explicit uncertainty.
- Acceptance: 3D view of the whole hostel renders from uploaded hostel assets on representative low-end device or falls back cleanly to 2D; mesh-to-room IDs align; rooms with active student complaints/suggestions/requests show blinking indicators in admin view; clicking a room displays authorized complaint/suggestion details while preserving confidential complaint scopes; no sensitive info in public layouts; denied/revoked location permission does not block core app; approved leave suppresses reminder; duplicate scheduler no duplicate alert.

**Roman Urdu:** Admin view mein poore hostel ka interactive 3D map hoga (baad mein Three.js mein implement hoga, upload ki hui hostel pictures aur 3D assets se). Jis kamray mein kisi student/hostelmate ki complaint, suggestion ya request active hogi, us kamray par blinking icon dikhega, aur kamray par click karne se poori detail khulegi. Safety check-in optional ho; student ki har waqt live location owner ko dena zaroori nahi. Internet band ho to usay violation na samjho.

**AI handoff:** Build property visualization and limited check-in behind flags; do not add continuous tracking. Test permissions, expired consent, unknown states, and low-end device fallback. Update context.

## Phase 10 — Testing, quality assurance, pilot and release (F14)

**Goal:** release only tested scope. MVP can go through this gate after phase 7; rerun for each later feature release.

| Test layer | Required evidence |
|---|---|
| Unit | Validation, money arithmetic, due dates, invoice states, deposit and mess eligibility, request state machines |
| Rules | Unauthenticated denied, A/B tenants isolated, inactive/pending roles, student own-only, staff scope, malicious field writes, storage MIME/size and intent |
| Integration | Auth→registration→bed→rent→receipt→mess→request→expense report; function retry, event replay, concurrency |
| UI / E2E | Owner/student login, loading/error/empty states, small Android screen, slow/offline network, web accessibility/keyboard, notification permission denial |
| Payment | Manual proof rejected/approved, partial/reversal, duplicate references, gateway sandbox signed invalid/valid webhooks only if enabled, reconciliation |
| Privacy/security | ID file access and deletion, logout/revocation, confidential complaint, abuse controls, secret scan, dependency scan, threat model and independent review |
| Reliability | Staging load at pilot target, p95 latency, scheduled job overlap, backup restore for database/files/auth, rollback drill, cost monitoring |
| UAT | Owner, student, gate/mess staff and accountant walk through realistic synthetic scenarios and sign off |

Release gates: no unresolved critical/high security defects, no known financial data corruption, all mandatory acceptance tests passed, privacy and retention approved, support runbook, owner onboarding/training, verified recovery drill, budget approval and pilot rollback plan. Define severity: P0 breach/financial corruption/system outage; P1 blocked core workflow; P2 degraded feature with workaround; P3 cosmetic. P0/P1 block release. Track actual coverage and defects; no fabricated test results. Suggested pilot: small controlled tenant with consent, daily reconciliation and feedback, then expand if metrics pass. Add AI/3D/check-ins only after separate signoff. Monitor crash-free sessions (target 99%+), auth failure, payment mismatch, queue failures, costs and latency. Feature flags server-enforced; rollback compatible releases and preserve immutable ledger.

**Roman Urdu:** App launch se pehle har feature ki testing karo. Agar payment galat ho, data leak ho, ya backup restore na ho, launch mat karo. Pilot se feedback lo, phir scale karo.

**AI handoff:** Run documented tests, report commands and actual results, fix blockers without weakening rules. Produce release checklist, defect log, rollback evidence, signoff status and context update. Do not declare production-ready without proof.

### Phase 10 extension — platform and mobile release gates

- Platform: verify staff MFA, revocation, least-privilege IAM, expired/foreign support grant, audit completeness, masked telemetry, retry replay and prohibited direct read/write tests. Exercise incident response and rollback with synthetic data.
- Cross-client: web and mobile use identical staging UID, tenant, invoice, receipt and request; assertions cover both directions, old API fixtures, schema compatibility, role revocation and duplicate idempotency keys. Test Android/iOS notification registration and permissions, camera/upload, secure logout, offline and slow network, deep links and accessibility. For any mobile release verify signing, store disclosures, privacy policy, account deletion process and store review requirements at release time.
- Mobile can release independently after its gates; web MVP need not wait for iOS. No backend rewrite is required for existing features, but target platform configuration, new capabilities and future compatibility changes still require tests. Record actual builds and evidence in context; if untested mark NOT RUN.

**AI handoff extension:** Read sections 1I–1J and architecture 7A/12. Implement only approved current scope, never duplicate a backend, run platform and shared contract regression tests, and record platform-specific blockers and app registration identifiers (non-secret) in context.

## 3. Context management — required `context.md`

Maintain `context.md` at repo root. It is the working handoff log, not a substitute for Git or tests. At phase start read PRD, Architecture, DFD, context, actual source and previous test evidence. At phase end update phase status, commit, changed files, schema/API changes, decisions, actual problems, root causes, attempted solutions, final fix, commands, results, remaining blockers, next prompt. Mark untested explicitly. Keep one version-controlled context file; archive large logs separately and link them. Never store credentials, CNIC, live student details or tokens in context. Any model (ChatGPT, Claude, Gemini, Codex or another agent) must preserve contracts, test before changing status, and not implement later phases silently. The starter file is provided.

## 4. Open decisions and definition of done

Founder signoff required for stack/region, identity collection, adult-only pilot, retention, payment rails/fees, guest policy, curfew/check-in alternative, payroll and accounting recognition, AI provider, and property visualization scope. The document is a blueprint; no Firebase project, live payment gateway, or code has been deployed/tested. Estimates and proposed limits are not facts about deployed system. All phases require actual test evidence and signoff before completion.

## 5. Official Firebase references (checked 2026-12-16)

- Flutter setup: https://firebase.google.com/docs/flutter/setup
- Auth: https://firebase.google.com/docs/auth/flutter/start and https://firebase.google.com/docs/auth/flutter/phone-auth
- SMS billing / delivery: https://firebase.google.com/docs/auth/faq-and-troubleshooting
- MFA: https://firebase.google.com/docs/auth/flutter/multi-factor
- Firestore: https://firebase.google.com/docs/firestore/quickstart and https://firebase.google.com/docs/firestore/security/get-started
- Transactions: https://firebase.google.com/docs/firestore/manage-data/transactions
- Storage (Blaze): https://firebase.google.com/docs/storage/flutter/start and https://firebase.google.com/docs/storage/security/rules-conditions
- Functions: https://firebase.google.com/docs/functions/get-started and https://firebase.google.com/docs/functions/callable
- Secrets: https://firebase.google.com/docs/functions/config-env
- Scheduler: https://firebase.google.com/docs/functions/schedule-functions
- App Check: https://firebase.google.com/docs/app-check/flutter/default-providers and https://firebase.google.com/docs/app-check/enable-enforcement
- FCM: https://firebase.google.com/docs/cloud-messaging/flutter/get-started and https://firebase.google.com/docs/cloud-messaging/flutter/receive-messages
- Emulator: https://firebase.google.com/docs/emulator-suite and https://firebase.google.com/docs/emulator-suite/install_and_configure
- Locations: https://firebase.google.com/docs/projects/locations and https://firebase.google.com/docs/functions/locations
- Billing: https://firebase.google.com/pricing/ and https://firebase.google.com/docs/firestore/pricing
- Backups: https://firebase.google.com/docs/firestore/backups

- Shared Firebase projects: https://firebase.google.com/docs/projects/dev-workflows/general-best-practices
- Custom claims: https://firebase.google.com/docs/auth/admin/custom-claims
- IAM logging: https://docs.cloud.google.com/logging/docs/access-control
- Monitoring IAM: https://docs.cloud.google.com/monitoring/access-control

Use official docs again when implementing; package versions, quotas and console menus may change.
