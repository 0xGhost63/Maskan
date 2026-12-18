import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import { isValidCnicFormat } from '../utils/format';

export interface LiveHostelRef {
  hostelId: string;
  hostelName: string;
  role: 'owner' | 'manager' | 'accountant' | 'staff' | 'student';
  status: 'pending' | 'active' | 'suspended' | 'left';
}

export interface LiveHostel {
  id: string;
  name: string;
  city: string;
  ownerUid: string;
  status: 'active' | 'suspended';
  timezone: string;
  currency: string;
}

export interface LiveMember {
  uid: string;
  hostelId: string;
  role: string;
  status: string;
  displayName: string;
}

export interface LiveInvite {
  id: string;
  hostelId: string;
  role: string;
  intendedEmail: string;
  status: string;
}

export interface LiveRegistration {
  uid: string;
  hostelId: string;
  displayName: string;
  phone: string;
  cnicMasked: string;
  guardianName: string;
  guardianPhone: string;
  address: string;
  consentVersion: string;
  directoryOptIn?: boolean;
  state: 'pending' | 'needs_correction' | 'verified' | 'rejected';
  decisionReason?: string;
  appealNote?: string;
}

export interface LiveIdentityRecord {
  uid: string;
  hostelId: string;
  cnicMasked: string;
  cnicFormatValid: boolean;
  docUploadIntentId?: string;
  verificationState: 'pending' | 'needs_correction' | 'verified' | 'rejected' | 'purged';
  retentionDays: number;
}

export interface LiveEmergencyProfile {
  uid: string;
  hostelId: string;
  guardianName: string;
  guardianPhone: string;
  guardianOccupation?: string;
  address: string;
  bloodGroup?: string;
  accessibilityNote?: string;
}

export interface LiveDirectoryEntry {
  uid: string;
  hostelId: string;
  displayName: string;
  optIn: boolean;
  active: boolean;
}

export interface LiveConsentRecord {
  id: string;
  uid: string;
  hostelId: string;
  scope: string;
  version: string;
  granted: boolean;
}

export interface LiveUploadIntent {
  id: string;
  uid: string;
  hostelId: string;
  purpose: string;
  expectedPath: string;
  contentType: string;
  maxBytes: number;
  status: string;
}

export interface LiveAudit {
  id: string;
  actorUid: string;
  action: string;
  resourceRef?: string;
  targetHostelId?: string;
  reasonCode?: string;
  outcome: string;
}

export function usePhase1Firebase() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(false);
  const [hostelRefs, setHostelRefs] = useState<LiveHostelRef[]>([]);
  const [selectedHostelId, setSelectedHostelId] = useState<string>('');
  const [activeHostel, setActiveHostel] = useState<LiveHostel | null>(null);
  const [members, setMembers] = useState<LiveMember[]>([]);
  const [invites, setInvites] = useState<LiveInvite[]>([]);
  const [registrations, setRegistrations] = useState<LiveRegistration[]>([]);
  const [identityRecords, setIdentityRecords] = useState<LiveIdentityRecord[]>([]);
  const [emergencyProfiles, setEmergencyProfiles] = useState<LiveEmergencyProfile[]>([]);
  const [directoryEntries, setDirectoryEntries] = useState<LiveDirectoryEntry[]>([]);
  const [consents, setConsents] = useState<LiveConsentRecord[]>([]);
  const [uploadIntents, setUploadIntents] = useState<LiveUploadIntent[]>([]);
  const [tenantAudit, setTenantAudit] = useState<LiveAudit[]>([]);
  const [platformAudit, setPlatformAudit] = useState<LiveAudit[]>([]);
  const [allPlatformHostels, setAllPlatformHostels] = useState<LiveHostel[]>([]);
  const [isPlatformAdmin, setIsPlatformAdmin] = useState(false);
  const [canReviewActiveHostel, setCanReviewActiveHostel] = useState(false);
  const [ownMemberRole, setOwnMemberRole] = useState('');
  const [ownMemberStatus, setOwnMemberStatus] = useState('');

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setAuthReady(true);
      if (!u) {
        setHostelRefs([]);
        setSelectedHostelId('');
        setActiveHostel(null);
        setMembers([]);
        setInvites([]);
        setRegistrations([]);
        setIdentityRecords([]);
        setEmergencyProfiles([]);
        setDirectoryEntries([]);
        setConsents([]);
        setUploadIntents([]);
        setTenantAudit([]);
        setPlatformAudit([]);
        setAllPlatformHostels([]);
        setIsPlatformAdmin(false);
        setCanReviewActiveHostel(false);
        setOwnMemberRole('');
        setOwnMemberStatus('');
      }
    });
    return unsub;
  }, []);

  const syncUserAndRefs = useCallback(async (currentUser: User) => {
    setLoading(true);
    try {
      const userRef = doc(db, 'users', currentUser.uid);
      try {
        const snap = await getDoc(userRef);
        if (!snap.exists()) {
          await setDoc(userRef, {
            uid: currentUser.uid,
            displayName: (currentUser.displayName || 'Maskan User').slice(0, 100),
            email: (currentUser.email || '').slice(0, 160),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `users/${currentUser.uid}`);
      }

      const refsPath = `userHostels/${currentUser.uid}/refs`;
      try {
        const q = query(collection(db, refsPath), limit(25));
        const snaps = await getDocs(q);
        const list = snaps.docs.map((d) => d.data() as LiveHostelRef);
        setHostelRefs(list);
        if (list.length > 0) {
          setSelectedHostelId((prev) => prev || list[0].hostelId);
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, refsPath);
      }

      const isBootstrappedEmail =
        currentUser.email === 'maskanappofficial@gmail.com' && currentUser.emailVerified;
      let platformStaff = isBootstrappedEmail;
      if (!platformStaff) {
        const pmPath = `platformMembers/${currentUser.uid}`;
        try {
          const pmSnap = await getDoc(doc(db, 'platformMembers', currentUser.uid));
          if (pmSnap.exists() && pmSnap.data().active === true) {
            platformStaff = true;
          }
        } catch (err) {
          handleFirestoreError(err, OperationType.GET, pmPath);
        }
      }
      setIsPlatformAdmin(platformStaff);

      if (platformStaff) {
        try {
          const hSnap = await getDocs(query(collection(db, 'hostels'), limit(25)));
          setAllPlatformHostels(
            hSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<LiveHostel, 'id'>) })),
          );
          const paSnap = await getDocs(
            query(collection(db, 'platformAudit'), orderBy('createdAt', 'desc'), limit(20)),
          );
          setPlatformAudit(
            paSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<LiveAudit, 'id'>) })),
          );
        } catch (err) {
          handleFirestoreError(err, OperationType.LIST, 'platformAudit');
        }
      }
    } finally {
      setLoading(false);
    }
  }, []);

  const loadHostelData = useCallback(
    async (hid: string, currentUser: User) => {
      if (!hid) return;
      setLoading(true);
      try {
        const hPath = `hostels/${hid}`;
        let hostelData: LiveHostel | null = null;
        try {
          const hSnap = await getDoc(doc(db, 'hostels', hid));
          if (hSnap.exists()) {
            hostelData = { id: hSnap.id, ...(hSnap.data() as Omit<LiveHostel, 'id'>) };
            setActiveHostel(hostelData);
          }
        } catch (err) {
          handleFirestoreError(err, OperationType.GET, hPath);
        }

        const isOwnerOrAdmin =
          hostelData?.ownerUid === currentUser.uid || isPlatformAdmin;

        const ownMemberPath = `hostels/${hid}/members/${currentUser.uid}`;
        let ownRole = '';
        let ownStatus = '';
        try {
          const mSnap = await getDoc(doc(db, 'hostels', hid, 'members', currentUser.uid));
          if (mSnap.exists()) {
            ownRole = mSnap.data().role as string;
            ownStatus = mSnap.data().status as string;
          }
        } catch (err) {
          handleFirestoreError(err, OperationType.GET, ownMemberPath);
        }

        const canReview =
          isOwnerOrAdmin || (ownStatus === 'active' && (ownRole === 'owner' || ownRole === 'manager'));
        setCanReviewActiveHostel(canReview);
        setOwnMemberRole(ownRole || (hostelData?.ownerUid === currentUser.uid ? 'owner' : ''));
        setOwnMemberStatus(ownStatus || (hostelData?.ownerUid === currentUser.uid ? 'active' : ''));

        if (canReview) {
          try {
            const mList = await getDocs(query(collection(db, `hostels/${hid}/members`), limit(50)));
            setMembers(mList.docs.map((d) => d.data() as LiveMember));

            const rList = await getDocs(
              query(collection(db, `hostels/${hid}/registrations`), limit(25)),
            );
            setRegistrations(rList.docs.map((d) => d.data() as LiveRegistration));

            const idList = await getDocs(
              query(collection(db, `hostels/${hid}/identityRecords`), limit(25)),
            );
            setIdentityRecords(idList.docs.map((d) => d.data() as LiveIdentityRecord));

            const emList = await getDocs(
              query(collection(db, `hostels/${hid}/emergencyProfiles`), limit(25)),
            );
            setEmergencyProfiles(emList.docs.map((d) => d.data() as LiveEmergencyProfile));

            const dirList = await getDocs(
              query(collection(db, `hostels/${hid}/directory`), limit(50)),
            );
            setDirectoryEntries(dirList.docs.map((d) => d.data() as LiveDirectoryEntry));

            const iList = await getDocs(query(collection(db, `hostels/${hid}/invites`), limit(25)));
            setInvites(
              iList.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<LiveInvite, 'id'>) })),
            );

            const uList = await getDocs(
              query(collection(db, `hostels/${hid}/uploadIntents`), limit(25)),
            );
            setUploadIntents(
              uList.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<LiveUploadIntent, 'id'>) })),
            );

            const aList = await getDocs(
              query(collection(db, `hostels/${hid}/audit`), orderBy('createdAt', 'desc'), limit(20)),
            );
            setTenantAudit(
              aList.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<LiveAudit, 'id'>) })),
            );
          } catch (err) {
            handleFirestoreError(err, OperationType.LIST, `hostels/${hid}`);
          }
        } else {
          try {
            const ownReg = await getDoc(
              doc(db, 'hostels', hid, 'registrations', currentUser.uid),
            );
            setRegistrations(ownReg.exists() ? [ownReg.data() as LiveRegistration] : []);

            const ownIdentity = await getDoc(
              doc(db, 'hostels', hid, 'identityRecords', currentUser.uid),
            );
            setIdentityRecords(
              ownIdentity.exists() ? [ownIdentity.data() as LiveIdentityRecord] : [],
            );

            const ownEmergency = await getDoc(
              doc(db, 'hostels', hid, 'emergencyProfiles', currentUser.uid),
            );
            setEmergencyProfiles(
              ownEmergency.exists() ? [ownEmergency.data() as LiveEmergencyProfile] : [],
            );

            const ownConsents = await getDocs(
              query(collection(db, `hostels/${hid}/consents/${currentUser.uid}/versions`), limit(10)),
            );
            setConsents(
              ownConsents.docs.map((d) => ({
                id: d.id,
                ...(d.data() as Omit<LiveConsentRecord, 'id'>),
              })),
            );

            if (ownStatus === 'active') {
              const dirSnap = await getDocs(
                query(
                  collection(db, `hostels/${hid}/directory`),
                  where('optIn', '==', true),
                  where('active', '==', true),
                  limit(50),
                ),
              );
              setDirectoryEntries(dirSnap.docs.map((d) => d.data() as LiveDirectoryEntry));
            } else {
              setDirectoryEntries([]);
            }

            const ownIntents = await getDocs(
              query(
                collection(db, `hostels/${hid}/uploadIntents`),
                where('uid', '==', currentUser.uid),
                limit(25),
              ),
            );
            setUploadIntents(
              ownIntents.docs.map((d) => ({
                id: d.id,
                ...(d.data() as Omit<LiveUploadIntent, 'id'>),
              })),
            );

            if (currentUser.email) {
              const myInv = await getDocs(
                query(
                  collection(db, `hostels/${hid}/invites`),
                  where('intendedEmail', '==', currentUser.email),
                  limit(10),
                ),
              );
              setInvites(
                myInv.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<LiveInvite, 'id'>) })),
              );
            }
          } catch (err) {
            handleFirestoreError(err, OperationType.GET, `hostels/${hid}/registrations/${currentUser.uid}`);
          }
        }
      } finally {
        setLoading(false);
      }
    },
    [isPlatformAdmin],
  );

  useEffect(() => {
    if (authReady && user) {
      void syncUserAndRefs(user);
    }
  }, [authReady, user, syncUserAndRefs]);

  useEffect(() => {
    if (authReady && user && selectedHostelId) {
      void loadHostelData(selectedHostelId, user);
    }
  }, [authReady, user, selectedHostelId, loadHostelData]);

  const provisionHostel = useCallback(
    async (
      name: string,
      city: string,
      extra?: {
        address?: string;
        category?: 'boys' | 'girls' | 'coed';
        floorsCount?: number;
        totalRoomsCapacity?: number;
        monthlyRentRateMinor?: number;
        securityDepositMinor?: number;
        monthlyMessRateMinor?: number;
        dailyMessRateMinor?: number;
        curfewTime?: string;
        facilities?: string[];
        adminName?: string;
        adminEmail?: string;
        adminPhone?: string;
        payoutAccount?: string;
      },
    ) => {
      if (!user) return { ok: false, message: 'Sign in with Google first.' };
      const cleanName = name.trim().slice(0, 120);
      const cleanCity = city.trim().slice(0, 80);
      if (cleanName.length < 2 || cleanCity.length < 2) {
        return { ok: false, message: 'Hostel name and city must be at least 2 characters.' };
      }
      const hid = `hst_${Date.now().toString(36)}`;
      const auditId = `aud_${Date.now().toString(36)}`;
      const hostelDoc: Record<string, unknown> = {
        name: cleanName,
        city: cleanCity,
        ownerUid: user.uid,
        status: 'active',
        timezone: 'Asia/Karachi',
        currency: 'PKR',
        configVersion: 1,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (extra?.address?.trim()) hostelDoc.address = extra.address.trim().slice(0, 240);
      if (extra?.category) hostelDoc.category = extra.category;
      if (extra?.floorsCount && extra.floorsCount >= 1) hostelDoc.floorsCount = Math.min(20, Math.round(extra.floorsCount));
      if (extra?.totalRoomsCapacity && extra.totalRoomsCapacity >= 1) hostelDoc.totalRoomsCapacity = Math.min(500, Math.round(extra.totalRoomsCapacity));
      if (typeof extra?.monthlyRentRateMinor === 'number' && extra.monthlyRentRateMinor >= 0) hostelDoc.monthlyRentRateMinor = Math.round(extra.monthlyRentRateMinor);
      if (typeof extra?.securityDepositMinor === 'number' && extra.securityDepositMinor >= 0) hostelDoc.securityDepositMinor = Math.round(extra.securityDepositMinor);
      if (typeof extra?.monthlyMessRateMinor === 'number' && extra.monthlyMessRateMinor >= 0) hostelDoc.monthlyMessRateMinor = Math.round(extra.monthlyMessRateMinor);
      if (typeof extra?.dailyMessRateMinor === 'number' && extra.dailyMessRateMinor >= 0) hostelDoc.dailyMessRateMinor = Math.round(extra.dailyMessRateMinor);
      if (extra?.curfewTime?.trim()) hostelDoc.curfewTime = extra.curfewTime.trim().slice(0, 20);
      if (extra?.facilities?.length) hostelDoc.facilities = extra.facilities;
      if (extra?.adminName?.trim()) hostelDoc.adminName = extra.adminName.trim().slice(0, 100);
      if (extra?.adminEmail?.trim()) hostelDoc.adminEmail = extra.adminEmail.trim().slice(0, 160);
      if (extra?.adminPhone?.trim()) hostelDoc.adminPhone = extra.adminPhone.trim().slice(0, 30);
      if (extra?.payoutAccount?.trim()) hostelDoc.payoutAccount = extra.payoutAccount.trim().slice(0, 120);

      try {
        const batch = writeBatch(db);
        batch.set(doc(db, 'hostels', hid), hostelDoc);
        batch.set(doc(db, 'hostels', hid, 'members', user.uid), {
          uid: user.uid,
          hostelId: hid,
          role: 'owner',
          status: 'active',
          displayName: (user.displayName || 'Hostel Owner').slice(0, 100),
          joinedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        batch.set(doc(db, 'userHostels', user.uid, 'refs', hid), {
          hostelId: hid,
          hostelName: cleanName,
          role: 'owner',
          status: 'active',
          updatedAt: serverTimestamp(),
        });
        batch.set(doc(db, 'hostels', hid, 'audit', auditId), {
          actorUid: user.uid,
          hostelId: hid,
          action: 'PROVISION_HOSTEL',
          resourceRef: `hostels/${hid}`,
          outcome: 'allowed',
          createdAt: serverTimestamp(),
        });
        await batch.commit();
        setSelectedHostelId(hid);
        await syncUserAndRefs(user);
        await loadHostelData(hid, user);
        return { ok: true, message: `Provisioned hostel "${cleanName}" (${hid}) in Firestore.` };
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `hostels/${hid}`);
      }
    },
    [user, syncUserAndRefs, loadHostelData],
  );

  const createInvite = useCallback(
    async (hid: string, intendedEmail: string, role: 'student' | 'manager' | 'accountant' | 'staff') => {
      if (!user) return { ok: false, message: 'Sign in first.' };
      const email = intendedEmail.trim().slice(0, 160);
      if (email.length < 3 || !email.includes('@')) {
        return { ok: false, message: 'Enter a valid recipient email.' };
      }
      const inviteId = `inv_${Date.now().toString(36)}`;
      try {
        await setDoc(doc(db, 'hostels', hid, 'invites', inviteId), {
          hostelId: hid,
          role,
          intendedEmail: email,
          createdByUid: user.uid,
          status: 'active',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        await loadHostelData(hid, user);
        return { ok: true, message: `Invite ${inviteId} created for ${email}.` };
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `hostels/${hid}/invites/${inviteId}`);
      }
    },
    [user, loadHostelData],
  );

  const redeemInvite = useCallback(
    async (hid: string, inviteId: string) => {
      if (!user) return { ok: false, message: 'Sign in first.' };
      const cleanHid = hid.trim();
      const cleanInvite = inviteId.trim();
      if (!cleanHid || !cleanInvite) return { ok: false, message: 'Hostel ID and Invite ID required.' };
      try {
        const invRef = doc(db, 'hostels', cleanHid, 'invites', cleanInvite);
        await updateDoc(invRef, {
          status: 'redeemed',
          redeemedByUid: user.uid,
          updatedAt: serverTimestamp(),
        });
        const hostelName = cleanHid;
        const batch = writeBatch(db);
        batch.set(doc(db, 'hostels', cleanHid, 'members', user.uid), {
          uid: user.uid,
          hostelId: cleanHid,
          role: 'student',
          status: 'pending',
          displayName: (user.displayName || 'Student').slice(0, 100),
          joinedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        batch.set(doc(db, 'userHostels', user.uid, 'refs', cleanHid), {
          hostelId: cleanHid,
          hostelName: hostelName.slice(0, 120),
          role: 'student',
          status: 'pending',
          updatedAt: serverTimestamp(),
        });
        await batch.commit();
        setSelectedHostelId(cleanHid);
        await syncUserAndRefs(user);
        await loadHostelData(cleanHid, user);
        return { ok: true, message: 'Invite redeemed! Pending student membership created.' };
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `hostels/${cleanHid}/invites/${cleanInvite}`);
      }
    },
    [user, syncUserAndRefs, loadHostelData],
  );

  const submitLiveRegistration = useCallback(
    async (
      hid: string,
      payload: {
        displayName: string;
        email?: string;
        phone: string;
        cnic: string;
        institute?: string;
        rollNumber?: string;
        guardianName: string;
        guardianRelation?: string;
        guardianPhone: string;
        guardianOccupation?: string;
        address: string;
        preferredRoomType?: string;
        moveInDate?: string;
        bloodGroup?: string;
        accessibilityNote?: string;
        directoryOptIn?: boolean;
        consentAccepted?: boolean;
        attachCnicIntent?: boolean;
      },
    ) => {
      if (!user) return { ok: false, message: 'Sign in first.' };
      if (payload.consentAccepted === false) {
        return { ok: false, message: 'Consent acknowledgment is required before submitting.' };
      }
      if (!isValidCnicFormat(payload.cnic)) {
        return { ok: false, message: 'CNIC must be exactly 13 digits.' };
      }
      const cleanName = payload.displayName.trim().slice(0, 100);
      const cleanPhone = payload.phone.trim().slice(0, 20);
      const cleanGuardian = payload.guardianName.trim().slice(0, 100);
      const cleanGuardianPhone = payload.guardianPhone.trim().slice(0, 20);
      const cleanAddress = payload.address.trim().slice(0, 240);
      if (
        cleanName.length < 2 ||
        cleanPhone.length < 7 ||
        cleanGuardian.length < 2 ||
        cleanGuardianPhone.length < 7 ||
        cleanAddress.length < 4
      ) {
        return { ok: false, message: 'Complete all required name, phone, guardian, and address fields.' };
      }

      const digits = payload.cnic.replace(/\D/g, '');
      const cnicMasked = `${digits.slice(0, 5)}-****${digits.slice(9, 12)}-${digits.slice(12)}`;
      const consentId = `onboarding_v1_2_${Date.now().toString(36)}`;
      const intentId = payload.attachCnicIntent ? `upl_${Date.now().toString(36)}` : undefined;

      try {
        const batch = writeBatch(db);

        batch.set(doc(db, 'hostels', hid, 'consents', user.uid, 'versions', consentId), {
          uid: user.uid,
          hostelId: hid,
          scope: 'onboarding_identity',
          version: 'v1.2',
          granted: true,
          grantedAt: serverTimestamp(),
        });

        const regDoc: Record<string, unknown> = {
          uid: user.uid,
          hostelId: hid,
          displayName: cleanName,
          phone: cleanPhone,
          cnicMasked,
          guardianName: cleanGuardian,
          guardianPhone: cleanGuardianPhone,
          address: cleanAddress,
          consentVersion: 'v1.2',
          directoryOptIn: payload.directoryOptIn ?? true,
          state: 'pending',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        if (payload.email?.trim()) regDoc.email = payload.email.trim().slice(0, 160);
        if (payload.institute?.trim()) regDoc.institute = payload.institute.trim().slice(0, 120);
        if (payload.rollNumber?.trim()) regDoc.rollNumber = payload.rollNumber.trim().slice(0, 40);
        if (payload.guardianRelation?.trim()) regDoc.guardianRelation = payload.guardianRelation.trim().slice(0, 40);
        if (payload.preferredRoomType?.trim()) regDoc.preferredRoomType = payload.preferredRoomType.trim().slice(0, 60);
        if (payload.moveInDate?.trim()) regDoc.moveInDate = payload.moveInDate.trim().slice(0, 20);

        batch.set(doc(db, 'hostels', hid, 'registrations', user.uid), regDoc);

        const identityPayload: Record<string, unknown> = {
          uid: user.uid,
          hostelId: hid,
          cnicMasked,
          cnicFormatValid: true,
          verificationState: 'pending',
          retentionDays: 30,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        if (intentId) {
          identityPayload.docUploadIntentId = intentId;
          batch.set(doc(db, 'hostels', hid, 'uploadIntents', intentId), {
            uid: user.uid,
            hostelId: hid,
            purpose: 'cnic_review',
            expectedPath: `hostels/${hid}/uploads/${user.uid}/${intentId}/original`,
            contentType: 'image/jpeg',
            maxBytes: 5242880,
            status: 'pending',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        batch.set(doc(db, 'hostels', hid, 'identityRecords', user.uid), identityPayload);

        const emergencyPayload: Record<string, unknown> = {
          uid: user.uid,
          hostelId: hid,
          guardianName: cleanGuardian,
          guardianPhone: cleanGuardianPhone,
          address: cleanAddress,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        if (payload.guardianOccupation?.trim()) {
          emergencyPayload.guardianOccupation = payload.guardianOccupation.trim().slice(0, 80);
        }
        if (payload.bloodGroup?.trim()) {
          emergencyPayload.bloodGroup = payload.bloodGroup.trim().slice(0, 10);
        }
        if (payload.accessibilityNote?.trim()) {
          emergencyPayload.accessibilityNote = payload.accessibilityNote.trim().slice(0, 200);
        }
        batch.set(doc(db, 'hostels', hid, 'emergencyProfiles', user.uid), emergencyPayload);

        await batch.commit();
        await loadHostelData(hid, user);
        return {
          ok: true,
          message: 'Registration, consent, separated identityRecord, and emergencyProfile saved to Firestore.',
        };
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `hostels/${hid}/registrations/${user.uid}`);
      }
    },
    [user, loadHostelData],
  );

  const resubmitAfterCorrection = useCallback(
    async (
      hid: string,
      payload: {
        displayName: string;
        phone: string;
        cnic: string;
        guardianName: string;
        guardianPhone: string;
        guardianOccupation?: string;
        address: string;
        bloodGroup?: string;
        accessibilityNote?: string;
        directoryOptIn?: boolean;
      },
    ) => {
      if (!user) return { ok: false, message: 'Sign in first.' };
      if (!isValidCnicFormat(payload.cnic)) {
        return { ok: false, message: 'CNIC must be exactly 13 digits.' };
      }
      const digits = payload.cnic.replace(/\D/g, '');
      const cnicMasked = `${digits.slice(0, 5)}-****${digits.slice(9, 12)}-${digits.slice(12)}`;

      try {
        const batch = writeBatch(db);
        batch.update(doc(db, 'hostels', hid, 'registrations', user.uid), {
          displayName: payload.displayName.trim().slice(0, 100),
          phone: payload.phone.trim().slice(0, 20),
          cnicMasked,
          guardianName: payload.guardianName.trim().slice(0, 100),
          guardianPhone: payload.guardianPhone.trim().slice(0, 20),
          address: payload.address.trim().slice(0, 240),
          directoryOptIn: payload.directoryOptIn ?? true,
          state: 'pending',
          updatedAt: serverTimestamp(),
        });
        batch.update(doc(db, 'hostels', hid, 'identityRecords', user.uid), {
          cnicMasked,
          cnicFormatValid: true,
          verificationState: 'pending',
          updatedAt: serverTimestamp(),
        });
        const emergencyUpdate: Record<string, unknown> = {
          guardianName: payload.guardianName.trim().slice(0, 100),
          guardianPhone: payload.guardianPhone.trim().slice(0, 20),
          address: payload.address.trim().slice(0, 240),
          updatedAt: serverTimestamp(),
        };
        if (payload.guardianOccupation?.trim()) {
          emergencyUpdate.guardianOccupation = payload.guardianOccupation.trim().slice(0, 80);
        }
        if (payload.bloodGroup?.trim()) {
          emergencyUpdate.bloodGroup = payload.bloodGroup.trim().slice(0, 10);
        }
        if (payload.accessibilityNote?.trim()) {
          emergencyUpdate.accessibilityNote = payload.accessibilityNote.trim().slice(0, 200);
        }
        batch.update(doc(db, 'hostels', hid, 'emergencyProfiles', user.uid), emergencyUpdate);
        await batch.commit();
        await loadHostelData(hid, user);
        return { ok: true, message: 'Correction submitted; application returned to pending review.' };
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `hostels/${hid}/registrations/${user.uid}`);
      }
    },
    [user, loadHostelData],
  );

  const appealRejectedRegistration = useCallback(
    async (hid: string, appealNote: string) => {
      if (!user) return { ok: false, message: 'Sign in first.' };
      const cleanAppeal = appealNote.trim().slice(0, 240);
      if (cleanAppeal.length < 3) {
        return { ok: false, message: 'Please provide an appeal reason (at least 3 characters).' };
      }
      try {
        const batch = writeBatch(db);
        batch.update(doc(db, 'hostels', hid, 'registrations', user.uid), {
          appealNote: cleanAppeal,
          state: 'pending',
          updatedAt: serverTimestamp(),
        });
        batch.update(doc(db, 'hostels', hid, 'identityRecords', user.uid), {
          verificationState: 'pending',
          updatedAt: serverTimestamp(),
        });
        await batch.commit();
        await loadHostelData(hid, user);
        return { ok: true, message: 'Appeal submitted for human re-review.' };
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `hostels/${hid}/registrations/${user.uid}`);
      }
    },
    [user, loadHostelData],
  );

  const reviewLiveRegistration = useCallback(
    async (
      hid: string,
      targetUid: string,
      state: 'verified' | 'needs_correction' | 'rejected',
      reason: string,
    ) => {
      if (!user) return { ok: false, message: 'Sign in first.' };
      const targetReg = registrations.find((r) => r.uid === targetUid);
      try {
        const batch = writeBatch(db);
        batch.update(doc(db, 'hostels', hid, 'registrations', targetUid), {
          state,
          decisionReason: reason.trim().slice(0, 240),
          reviewerUid: user.uid,
          updatedAt: serverTimestamp(),
        });

        const hasIdentity = identityRecords.some((i) => i.uid === targetUid);
        if (hasIdentity) {
          batch.update(doc(db, 'hostels', hid, 'identityRecords', targetUid), {
            verificationState: state,
            updatedAt: serverTimestamp(),
          });
        }

        if (state === 'verified') {
          const hasMember = members.some((m) => m.uid === targetUid);
          if (hasMember) {
            batch.update(doc(db, 'hostels', hid, 'members', targetUid), {
              status: 'active',
              updatedAt: serverTimestamp(),
            });
          }
          batch.set(doc(db, 'hostels', hid, 'directory', targetUid), {
            uid: targetUid,
            hostelId: hid,
            displayName: (targetReg?.displayName || 'Resident').slice(0, 100),
            optIn: targetReg?.directoryOptIn ?? true,
            active: true,
            updatedAt: serverTimestamp(),
          });
        }

        batch.set(doc(db, 'hostels', hid, 'audit', `aud_${Date.now().toString(36)}`), {
          actorUid: user.uid,
          hostelId: hid,
          action: `REVIEW_REGISTRATION:${state.toUpperCase()}`,
          resourceRef: `registrations/${targetUid}`,
          outcome: 'allowed',
          createdAt: serverTimestamp(),
        });
        await batch.commit();
        await loadHostelData(hid, user);
        return {
          ok: true,
          message:
            state === 'verified'
              ? 'Registration verified, membership activated, and safe directory entry published.'
              : `Updated registration to ${state} in Firestore.`,
        };
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `hostels/${hid}/registrations/${targetUid}`);
      }
    },
    [user, registrations, identityRecords, members, loadHostelData],
  );

  const purgeOrDeleteIdentity = useCallback(
    async (hid: string, targetUid: string, mode: 'purge' | 'delete') => {
      if (!user) return { ok: false, message: 'Sign in first.' };
      const idPath = `hostels/${hid}/identityRecords/${targetUid}`;
      try {
        if (mode === 'delete') {
          await deleteDoc(doc(db, 'hostels', hid, 'identityRecords', targetUid));
        } else {
          await updateDoc(doc(db, 'hostels', hid, 'identityRecords', targetUid), {
            cnicMasked: 'PURGED-0000',
            verificationState: 'purged',
            updatedAt: serverTimestamp(),
          });
        }
        await loadHostelData(hid, user);
        return {
          ok: true,
          message:
            mode === 'delete'
              ? 'Identity record deleted from Firestore (retention/deletion verified).'
              : 'Sensitive CNIC field purged while keeping verification status.',
        };
      } catch (err) {
        handleFirestoreError(
          err,
          mode === 'delete' ? OperationType.DELETE : OperationType.UPDATE,
          idPath,
        );
      }
    },
    [user, loadHostelData],
  );

  const createUploadIntent = useCallback(
    async (
      hid: string,
      purpose: 'avatar' | 'cnic_review' | 'payment_proof' | 'property_photo',
      contentType: 'image/jpeg' | 'image/png' | 'application/pdf',
    ) => {
      if (!user) return { ok: false, message: 'Sign in first.' };
      const uploadId = `upl_${Date.now().toString(36)}`;
      const maxBytes = contentType === 'application/pdf' ? 10485760 : 5242880;
      const expectedPath = `hostels/${hid}/uploads/${user.uid}/${uploadId}/original`;
      try {
        await setDoc(doc(db, 'hostels', hid, 'uploadIntents', uploadId), {
          uid: user.uid,
          hostelId: hid,
          purpose,
          expectedPath,
          contentType,
          maxBytes,
          status: 'pending',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        await loadHostelData(hid, user);
        return { ok: true, message: `Upload intent ${uploadId} created (${expectedPath}).` };
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `hostels/${hid}/uploadIntents/${uploadId}`);
      }
    },
    [user, loadHostelData],
  );

  const toggleLiveHostelStatus = useCallback(
    async (hid: string, nextStatus: 'active' | 'suspended', reasonCode: string) => {
      if (!user) return { ok: false, message: 'Sign in first.' };
      try {
        const batch = writeBatch(db);
        batch.update(doc(db, 'hostels', hid), {
          status: nextStatus,
          updatedAt: serverTimestamp(),
        });
        batch.set(doc(db, 'platformAudit', `pa_${Date.now().toString(36)}`), {
          actorUid: user.uid,
          action: nextStatus === 'suspended' ? 'SUSPEND_TENANT' : 'RESUME_TENANT',
          targetHostelId: hid,
          reasonCode: reasonCode.slice(0, 80) || 'PLATFORM_OPS',
          outcome: 'allowed',
          createdAt: serverTimestamp(),
        });
        await batch.commit();
        await syncUserAndRefs(user);
        await loadHostelData(hid, user);
        return { ok: true, message: `Hostel ${hid} marked ${nextStatus} and audited.` };
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `hostels/${hid}`);
      }
    },
    [user, syncUserAndRefs, loadHostelData],
  );

  return {
    authReady,
    user,
    loading,
    hostelRefs,
    selectedHostelId,
    setSelectedHostelId,
    activeHostel,
    members,
    invites,
    registrations,
    identityRecords,
    emergencyProfiles,
    directoryEntries,
    consents,
    uploadIntents,
    tenantAudit,
    platformAudit,
    allPlatformHostels,
    isPlatformAdmin,
    canReviewActiveHostel,
    ownMemberRole,
    ownMemberStatus,
    refreshHostelData: () =>
      user && selectedHostelId ? loadHostelData(selectedHostelId, user) : Promise.resolve(),
    provisionHostel,
    createInvite,
    redeemInvite,
    submitLiveRegistration,
    resubmitAfterCorrection,
    appealRejectedRegistration,
    reviewLiveRegistration,
    purgeOrDeleteIdentity,
    createUploadIntent,
    toggleLiveHostelStatus,
  };
}
