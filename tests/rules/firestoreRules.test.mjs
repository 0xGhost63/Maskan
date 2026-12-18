import test, { after, before, beforeEach } from 'node:test';
import fs from 'node:fs';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
} from '@firebase/rules-unit-testing';
import { deleteDoc, doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';

const PROJECT_ID = 'gen-lang-client-0536677432';
let testEnv;

before(async () => {
  const rules = fs.readFileSync('firestore.rules', 'utf8');
  testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: {
      rules,
      host: '127.0.0.1',
      port: 8080,
    },
  });
});

beforeEach(async () => {
  await testEnv.clearFirestore();
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, 'hostels/h1'), {
      name: 'Al-Noor Residency',
      city: 'Lahore',
      ownerUid: 'owner1',
      status: 'active',
      timezone: 'Asia/Karachi',
      currency: 'PKR',
      configVersion: 1,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await setDoc(doc(db, 'hostels/h1/members/owner1'), {
      uid: 'owner1',
      hostelId: 'h1',
      role: 'owner',
      status: 'active',
      displayName: 'Tariq Owner',
      joinedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await setDoc(doc(db, 'hostels/h1/members/stu1'), {
      uid: 'stu1',
      hostelId: 'h1',
      role: 'student',
      status: 'active',
      displayName: 'Hamza Student',
      joinedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await setDoc(doc(db, 'hostels/h1/members/stu2'), {
      uid: 'stu2',
      hostelId: 'h1',
      role: 'student',
      status: 'active',
      displayName: 'Bilal Student',
      joinedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await setDoc(doc(db, 'hostels/h2'), {
      name: 'Margalla Hostel',
      city: 'Islamabad',
      ownerUid: 'owner2',
      status: 'active',
      timezone: 'Asia/Karachi',
      currency: 'PKR',
      configVersion: 1,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await setDoc(doc(db, 'hostels/h2/identityRecords/stu_h2'), {
      uid: 'stu_h2',
      hostelId: 'h2',
      cnicMasked: '35202-***-1',
      cnicFormatValid: true,
      verificationState: 'verified',
      retentionDays: 90,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await setDoc(doc(db, 'hostels/h1/identityRecords/stu2'), {
      uid: 'stu2',
      hostelId: 'h1',
      cnicMasked: '35202-***-2',
      cnicFormatValid: true,
      verificationState: 'verified',
      retentionDays: 90,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await setDoc(doc(db, 'hostels/h1/audit/e1'), {
      actorUid: 'owner1',
      hostelId: 'h1',
      action: 'CREATE_HOSTEL',
      resourceRef: 'hostels/h1',
      outcome: 'allowed',
      createdAt: serverTimestamp(),
    });
    await setDoc(doc(db, 'hostels/h1/conversations/dm_stu1_stu2'), {
      hostelId: 'h1',
      type: 'direct',
      title: 'Hamza & Bilal',
      directKey: 'dm_stu1_stu2',
      memberUids: ['stu1', 'stu2'],
      createdByUid: 'stu1',
      status: 'active',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await setDoc(doc(db, 'platformAiPolicy/global'), {
      killSwitchActive: true,
      reason: 'Emulator test kill switch',
      activeModelVersion: 'mock-advisor-v1',
      updatedByUid: 'admin1',
      updatedAt: serverTimestamp(),
    });
  });
});

after(async () => {
  if (testEnv) await testEnv.cleanup();
});

test('Dirty Dozen #1 & #2: Unauthenticated and unverified-email requests are denied', async () => {
  const unauth = testEnv.unauthenticatedContext().firestore();
  await assertFails(getDoc(doc(unauth, 'hostels/h1')));

  const unverified = testEnv
    .authenticatedContext('stu1', { email: 'stu1@example.com', email_verified: false })
    .firestore();
  await assertFails(
    setDoc(doc(unverified, 'hostels/h1/directory/stu1'), {
      uid: 'stu1',
      hostelId: 'h1',
      displayName: 'Hamza Student',
      optIn: true,
      active: true,
      updatedAt: serverTimestamp(),
    }),
  );
});

test('Dirty Dozen #3 & #12: Self-role elevation to owner and platformMembers write are denied', async () => {
  const stu1 = testEnv
    .authenticatedContext('stu1', { email: 'stu1@example.com', email_verified: true })
    .firestore();

  await assertFails(
    setDoc(doc(stu1, 'hostels/h1/members/stu1'), {
      uid: 'stu1',
      hostelId: 'h1',
      role: 'owner',
      status: 'active',
      displayName: 'Hacker',
      joinedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    }),
  );

  const owner1 = testEnv
    .authenticatedContext('owner1', { email: 'owner1@example.com', email_verified: true })
    .firestore();
  await assertFails(
    setDoc(doc(owner1, 'platformMembers/owner1'), {
      uid: 'owner1',
      role: 'platform_admin',
      active: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    }),
  );
});

test('Dirty Dozen #4, #5 & #6: Cross-tenant read, other student PII scraping, and shadow fields denied', async () => {
  const owner1 = testEnv
    .authenticatedContext('owner1', { email: 'owner1@example.com', email_verified: true })
    .firestore();
  const stu1 = testEnv
    .authenticatedContext('stu1', { email: 'stu1@example.com', email_verified: true })
    .firestore();

  // Cross-tenant read
  await assertFails(getDoc(doc(stu1, 'hostels/h2/identityRecords/stu_h2')));

  // Other student identity scraping in same hostel
  await assertFails(getDoc(doc(stu1, 'hostels/h1/identityRecords/stu2')));

  // Student cannot bypass reviewer to create directory entry directly (nor inject shadow CNIC field)
  await assertFails(
    setDoc(doc(stu1, 'hostels/h1/directory/stu1'), {
      uid: 'stu1',
      hostelId: 'h1',
      displayName: 'Hamza',
      optIn: true,
      active: true,
      cnicMasked: '35202-1234567-1',
      updatedAt: serverTimestamp(),
    }),
  );

  // Reviewer creates valid directory entry on approval; student can toggle own optIn but not inject shadow fields
  await assertSucceeds(
    setDoc(doc(owner1, 'hostels/h1/directory/stu1'), {
      uid: 'stu1',
      hostelId: 'h1',
      displayName: 'Hamza Student',
      optIn: true,
      active: true,
      updatedAt: serverTimestamp(),
    }),
  );
  await assertFails(
    updateDoc(doc(stu1, 'hostels/h1/directory/stu1'), {
      cnicMasked: '35202-1234567-1',
      updatedAt: serverTimestamp(),
    }),
  );
  await assertSucceeds(
    updateDoc(doc(stu1, 'hostels/h1/directory/stu1'), {
      optIn: false,
      updatedAt: serverTimestamp(),
    }),
  );
});

test('Dirty Dozen #9: Immutable audit log mutation/deletion is denied', async () => {
  const owner1 = testEnv
    .authenticatedContext('owner1', { email: 'owner1@example.com', email_verified: true })
    .firestore();
  await assertFails(updateDoc(doc(owner1, 'hostels/h1/audit/e1'), { outcome: 'denied' }));
  await assertFails(deleteDoc(doc(owner1, 'hostels/h1/audit/e1')));
});

test('Phase 8 Rules: Owner cannot read private student chat; blocked sender denied; killed AI blocked', async () => {
  const owner1 = testEnv
    .authenticatedContext('owner1', { email: 'owner1@example.com', email_verified: true })
    .firestore();
  const stu1 = testEnv
    .authenticatedContext('stu1', { email: 'stu1@example.com', email_verified: true })
    .firestore();
  const stu2 = testEnv
    .authenticatedContext('stu2', { email: 'stu2@example.com', email_verified: true })
    .firestore();

  // Owner cannot browse private student conversations
  await assertFails(getDoc(doc(owner1, 'hostels/h1/conversations/dm_stu1_stu2')));

  // Participant stu2 can send visible message before block
  await assertSucceeds(
    setDoc(doc(stu2, 'hostels/h1/conversations/dm_stu1_stu2/messages/m_ok'), {
      hostelId: 'h1',
      conversationId: 'dm_stu1_stu2',
      senderUid: 'stu2',
      senderDisplayName: 'Bilal Student',
      text: 'Salam roommate!',
      clientRequestId: 'req_001',
      moderationState: 'visible',
      sentAt: serverTimestamp(),
    }),
  );

  // stu1 blocks stu2 -> stu2 message send fails at Firestore rule boundary
  await assertSucceeds(
    setDoc(doc(stu1, 'hostels/h1/blocks/stu1_stu2'), {
      hostelId: 'h1',
      blockerUid: 'stu1',
      blockedUid: 'stu2',
      blockedDisplayName: 'Bilal Student',
      createdAt: serverTimestamp(),
    }),
  );
  await assertFails(
    setDoc(doc(stu2, 'hostels/h1/conversations/dm_stu1_stu2/messages/m_blocked'), {
      hostelId: 'h1',
      conversationId: 'dm_stu1_stu2',
      senderUid: 'stu2',
      senderDisplayName: 'Bilal Student',
      text: 'Are you there?',
      clientRequestId: 'req_002',
      moderationState: 'visible',
      sentAt: serverTimestamp(),
    }),
  );

  // Global AI kill switch blocks aiInsights creation by owner
  await assertFails(
    setDoc(doc(owner1, 'hostels/h1/aiInsights/ins_blocked'), {
      hostelId: 'h1',
      period: '2026-12',
      sourceReportId: 'rep_1',
      providerMode: 'mock_ai',
      modelVersion: 'mock-advisor-v1',
      summaryText: 'Test summary',
      observations: ['Obs'],
      suggestions: [],
      caveats: ['Caveat'],
      citedRevenueMinor: 0,
      citedExpenseMinor: 0,
      citedProfitMinor: 0,
      citedDepositLiabilityMinor: 0,
      tokensUsed: 100,
      status: 'pending_review',
      actorUid: 'owner1',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    }),
  );
});

test('Phase 9 Rules: Voluntary safety check-in requires explicit opt-in consent', async () => {
  const stu1 = testEnv
    .authenticatedContext('stu1', { email: 'stu1@example.com', email_verified: true })
    .firestore();

  // Without consent -> checkIn fails
  await assertFails(
    setDoc(doc(stu1, 'hostels/h1/checkIns/chk_stu1_2026-12-18_w1'), {
      hostelId: 'h1',
      studentUid: 'stu1',
      studentDisplayName: 'Hamza Student',
      windowId: 'w1',
      localDate: '2026-12-18',
      status: 'confirmed',
      method: 'app_manual',
      consentVersion: 'safety-v1',
      expiresAtIso: '2027-01-01',
      reminderTriggered: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    }),
  );

  // Grant consent -> checkIn succeeds
  await assertSucceeds(
    setDoc(doc(stu1, 'hostels/h1/safetyConsents/stu1'), {
      hostelId: 'h1',
      studentUid: 'stu1',
      optedIn: true,
      allowOneTimeConfirm: false,
      consentVersion: 'safety-v1',
      expiresAtIso: '2027-01-01',
      updatedAt: serverTimestamp(),
    }),
  );
  await assertSucceeds(
    setDoc(doc(stu1, 'hostels/h1/checkIns/chk_stu1_2026-12-18_w1'), {
      hostelId: 'h1',
      studentUid: 'stu1',
      studentDisplayName: 'Hamza Student',
      windowId: 'w1',
      localDate: '2026-12-18',
      status: 'confirmed',
      method: 'app_manual',
      consentVersion: 'safety-v1',
      expiresAtIso: '2027-01-01',
      reminderTriggered: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    }),
  );
});
