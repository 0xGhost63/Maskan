# Maskan (Android)

Native **Kotlin + Jetpack Compose** Android client for the **Maskan** multi-tenant hostel operations and resident ledger platform ([`0xGhost63/Maskan`](https://github.com/0xGhost63/Maskan)).

> Looking for the web app? See the [root README](../README.md).

## Download

Pre-built APKs and SHA-256 checksums are automatically published to [**GitHub Releases**](https://github.com/0xGhost63/Maskan/releases/latest) by [`.github/workflows/android-release.yml`](../.github/workflows/android-release.yml).

## What's Included

- **Editorial Architectural Design System**: Light & Dark theme toggle, custom geometric `MaskanMark` logo, bundled **Plus Jakarta Sans**, **Playfair Display**, and **JetBrains Mono** fonts, subtle architectural grid backdrop, and custom adaptive launcher icon.
- **Role-Based Portals & Local Auth**: Sign up or log in across **Student**, **Hostel Admin (Owner)**, and **Developer** roles with instant demo login presets:
  - Student: `student@maskan.demo` / `student123`
  - Hostel Admin: `admin@maskan.demo` / `admin123`
  - Developer: `dev@maskan.demo` / `dev123`
- **Hostel Admin Console (9 Tabs)**:
  - **Overview**: KPI cards (Occupancy, Receivables, Held Deposits, Accrual Profit) + interactive floor-by-floor room occupancy & alert model.
  - **Onboarding**: Student application triage with masked 13-digit CNIC and guardian review.
  - **Housing**: Atomic bed assignments, checkouts (auto-revoking vehicle gate passes), vehicle approvals, and gate desk plate flagging.
  - **Billing**: Idempotent monthly invoice generation, payment proof verification with serial receipts, payment reversal with compensating ledger entries, and deposit liability refunds.
  - **Register**: Enroll new students (live 13-digit CNIC check) or provision new hostel properties with auto-generated rooms and beds.
  - **Mess**: Single-use dining pass verification and meal payment undo.
  - **Requests**: Maintenance, leave, guest, and confidential owner-only staff complaint triage plus hostel announcements.
  - **Finance**: Balanced double-entry trial balance, staff payroll runner (blocks duplicate employee-period runs), operating expenses, and immutable ledger feed.
  - **Analytics**: Deterministic Kotlin port of **Holt damped-trend expense forecasting**, z-score billing spike detection, stacked Canvas monthly spend chart, cost breakdown bars, health score, and savings recommendations.
- **Student Console (5 Tabs)**:
  - **Home**, **Profile & Vehicle**, **Payments** (Safepay Pakistan Sandbox checkout + manual proof upload), **Mess** (daily meal orders, monthly subscription, Safepay dining badge), and **Requests**.
- **Developer Console**: Restricted platform boundary view with aggregate counts, tenant suspend/resume with audit reason codes, redacted job retries, dual-control support grants, and immutable platform audit log.
- **Local Persistence**: All state mutations persist locally on-device via `kotlinx.serialization.json` in `filesDir`.

## Build Locally

Prerequisites: **JDK 17** and **Android SDK** (`compileSdk 36`, `minSdk 26`, Gradle 9.3.1 wrapper included).

```bash
# Debug APK
./gradlew assembleDebug
# Output: app/build/outputs/apk/debug/app-debug.apk

# Release APK
./gradlew assembleRelease
# Output: app/build/outputs/apk/release/app-release.apk
```

### Release Signing (Optional)

If no custom keystore is provided, builds automatically fall back to a local `debug.keystore` (if present in `android/`) or AGP's default debug signing config so local and CI builds remain installable.

For production release signing in CI, configure these GitHub repository secrets:

| Secret | Description |
| :--- | :--- |
| `ANDROID_KEYSTORE_BASE64` | Base64-encoded `.jks` or `.keystore` file |
| `ANDROID_KEYSTORE_PASSWORD` | Keystore password |
| `ANDROID_KEY_ALIAS` | Key alias inside the keystore |
| `ANDROID_KEY_PASSWORD` | Password for the key alias |

## CI / Release Workflow

The workflow at [`.github/workflows/android-release.yml`](../.github/workflows/android-release.yml) runs on:

- Pushes to `main` modifying `android/**` or the workflow file
- Tags matching `v*` or `android-v*`
- Manual dispatch from the **Actions** tab (with an optional custom `release_tag`)

Each run builds `assembleRelease`, attaches a SHA-256 checksum, uploads a workflow artifact (30-day retention), and publishes/updates the GitHub Release.

## Notes & Known Limitations

- Cloud Firebase Auth/Firestore sync and live backend `/api/safepay/*` serverless routes from the original web app are replaced with local JSON-persisted demo storage and a clearly labeled **Safepay Sandbox Simulation** checkout screen.
- The Three.js 3D building viewport is implemented natively as an interactive drag-to-orbit isometric 3D Compose Canvas room occupancy & alert model.
