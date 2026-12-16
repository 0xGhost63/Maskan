# Maskan Security Specification (Phases 1–3 Payload-First TDD)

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
7. **Temporal Integrity:** All `createdAt`, `updatedAt`, `startAt`, `endAt`, and `grantedAt` timestamps must match `request.time`.
8. **Verified Auth Gate:** All writes require `request.auth != null && request.auth.token.email_verified == true`.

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
