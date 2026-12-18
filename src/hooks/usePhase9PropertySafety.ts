import { useCallback, useEffect, useState } from 'react';
import { User } from 'firebase/auth';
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
  Timestamp,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { getTodayKarachiIso } from '../utils/billingMath';
import {
  buildCanonicalMeshId,
  buildDeterministicCheckInId,
  CheckInMethod,
  CheckInStatus,
  evaluateCheckInWindowDecision,
  hasApprovedLeaveForDate,
  isSafetyConsentValid,
  SafetyConsentRecord,
  validateMeshToRoomMap,
} from '../utils/propertySafetyMath';
import { CommandResult } from './useMaskanStore';
import { LiveDirectoryEntry, LiveHostel } from './usePhase1Firebase';
import { LiveRoom } from './usePhase3Housing';
import { LiveRequest } from './usePhase6Requests';

export interface LivePropertyAsset {
  id: string;
  hostelId: string;
  title: string;
  assetType: 'whole_hostel_photo' | 'building_photo' | 'room_photo' | 'gltf_scene' | 'parametric_layout';
  buildingId?: string;
  roomId?: string;
  uploadIntentId?: string;
  storagePath: string;
  meshToRoomMap: Record<string, string>;
  publicationState: 'draft' | 'published' | 'archived';
  version: number;
  createdByUid: string;
  updatedAt?: string;
}

export interface LiveSafetyWindow {
  id: string;
  hostelId: string;
  title: string;
  cutoffTimeLocal: string;
  graceMinutes: number;
  active: boolean;
  createdByUid: string;
}

export interface LiveSafetyCheckIn {
  id: string;
  hostelId: string;
  studentUid: string;
  studentDisplayName: string;
  windowId: string;
  localDate: string;
  status: CheckInStatus;
  method: CheckInMethod;
  consentVersion: string;
  expiresAtIso: string;
  reminderTriggered: boolean;
  note?: string;
  updatedAt?: string;
}

function tsToIso(val: unknown): string {
  if (val instanceof Timestamp) return val.toDate().toISOString().slice(0, 19).replace('T', ' ');
  return '';
}

function addDaysIso(baseIso: string, days: number): string {
  const dt = new Date(`${baseIso}T00:00:00Z`);
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().slice(0, 10);
}

export function usePhase9PropertySafety(params: {
  authReady: boolean;
  user: User | null;
  activeHostel: LiveHostel | null;
  canReviewActiveHostel: boolean;
  isPlatformAdmin: boolean;
  ownMemberRole: string;
  ownMemberStatus: string;
  rooms: LiveRoom[];
  directoryEntries: LiveDirectoryEntry[];
  requests: LiveRequest[];
  onRefreshParent: () => Promise<void>;
}) {
  const {
    authReady,
    user,
    activeHostel,
    canReviewActiveHostel,
    isPlatformAdmin,
    ownMemberRole,
    ownMemberStatus,
    rooms,
    directoryEntries,
    requests,
    onRefreshParent,
  } = params;

  const isSafetyStaff =
    canReviewActiveHostel ||
    isPlatformAdmin ||
    (ownMemberStatus === 'active' && (ownMemberRole === 'owner' || ownMemberRole === 'manager' || ownMemberRole === 'staff'));

  const isActiveMember = Boolean(activeHostel && ownMemberStatus === 'active');

  const [propertyAssets, setPropertyAssets] = useState<LivePropertyAsset[]>([]);
  const [safetyWindows, setSafetyWindows] = useState<LiveSafetyWindow[]>([]);
  const [ownConsent, setOwnConsent] = useState<SafetyConsentRecord | null>(null);
  const [consents, setConsents] = useState<SafetyConsentRecord[]>([]);
  const [checkIns, setCheckIns] = useState<LiveSafetyCheckIn[]>([]);
  const [loadingPhase9, setLoadingPhase9] = useState(false);

  const todayIso = getTodayKarachiIso();

  const loadPhase9Data = useCallback(async () => {
    if (!authReady || !user || !activeHostel || !isActiveMember) {
      setPropertyAssets([]);
      setSafetyWindows([]);
      setOwnConsent(null);
      setConsents([]);
      setCheckIns([]);
      return;
    }

    const hid = activeHostel.id;
    setLoadingPhase9(true);
    try {
      const propQuery =
        canReviewActiveHostel || isPlatformAdmin
          ? query(collection(db, `hostels/${hid}/properties`), orderBy('updatedAt', 'desc'), limit(40))
          : query(
              collection(db, `hostels/${hid}/properties`),
              where('publicationState', '==', 'published'),
              limit(40),
            );
      const [propSnap, winSnap, ownConsentSnap] = await Promise.all([
        getDocs(propQuery),
        getDocs(query(collection(db, `hostels/${hid}/safetyWindows`), limit(20))),
        getDoc(doc(db, `hostels/${hid}/safetyConsents`, user.uid)),
      ]);

      setPropertyAssets(
        propSnap.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            hostelId: hid,
            title: String(d.title),
            assetType: d.assetType as LivePropertyAsset['assetType'],
            buildingId: d.buildingId ? String(d.buildingId) : undefined,
            roomId: d.roomId ? String(d.roomId) : undefined,
            uploadIntentId: d.uploadIntentId ? String(d.uploadIntentId) : undefined,
            storagePath: String(d.storagePath),
            meshToRoomMap:
              d.meshToRoomMap && typeof d.meshToRoomMap === 'object'
                ? (d.meshToRoomMap as Record<string, string>)
                : {},
            publicationState: d.publicationState as LivePropertyAsset['publicationState'],
            version: Number(d.version ?? 1),
            createdByUid: String(d.createdByUid),
            updatedAt: tsToIso(d.updatedAt),
          };
        }),
      );

      setSafetyWindows(
        winSnap.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            hostelId: hid,
            title: String(d.title),
            cutoffTimeLocal: String(d.cutoffTimeLocal),
            graceMinutes: Number(d.graceMinutes ?? 30),
            active: Boolean(d.active),
            createdByUid: String(d.createdByUid),
          };
        }),
      );

      if (ownConsentSnap.exists()) {
        const d = ownConsentSnap.data();
        setOwnConsent({
          studentUid: user.uid,
          optedIn: Boolean(d.optedIn),
          allowOneTimeConfirm: Boolean(d.allowOneTimeConfirm),
          consentVersion: String(d.consentVersion ?? 'safety-v1'),
          expiresAtIso: String(d.expiresAtIso ?? addDaysIso(todayIso, 30)),
        });
      } else {
        setOwnConsent(null);
      }

      if (isSafetyStaff) {
        const [allConsentSnap, checkInSnap] = await Promise.all([
          getDocs(query(collection(db, `hostels/${hid}/safetyConsents`), limit(80))),
          getDocs(query(collection(db, `hostels/${hid}/checkIns`), orderBy('updatedAt', 'desc'), limit(80))),
        ]);
        setConsents(
          allConsentSnap.docs.map((docSnap) => {
            const d = docSnap.data();
            return {
              studentUid: String(d.studentUid),
              optedIn: Boolean(d.optedIn),
              allowOneTimeConfirm: Boolean(d.allowOneTimeConfirm),
              consentVersion: String(d.consentVersion ?? 'safety-v1'),
              expiresAtIso: String(d.expiresAtIso ?? addDaysIso(todayIso, 30)),
            };
          }),
        );
        setCheckIns(
          checkInSnap.docs.map((docSnap) => {
            const d = docSnap.data();
            return {
              id: docSnap.id,
              hostelId: hid,
              studentUid: String(d.studentUid),
              studentDisplayName: String(d.studentDisplayName),
              windowId: String(d.windowId),
              localDate: String(d.localDate),
              status: d.status as CheckInStatus,
              method: d.method as CheckInMethod,
              consentVersion: String(d.consentVersion),
              expiresAtIso: String(d.expiresAtIso),
              reminderTriggered: Boolean(d.reminderTriggered),
              note: d.note ? String(d.note) : undefined,
              updatedAt: tsToIso(d.updatedAt),
            };
          }),
        );
      } else {
        setConsents([]);
        const ownCheckSnap = await getDocs(
          query(collection(db, `hostels/${hid}/checkIns`), where('studentUid', '==', user.uid), limit(30)),
        );
        setCheckIns(
          ownCheckSnap.docs.map((docSnap) => {
            const d = docSnap.data();
            return {
              id: docSnap.id,
              hostelId: hid,
              studentUid: String(d.studentUid),
              studentDisplayName: String(d.studentDisplayName),
              windowId: String(d.windowId),
              localDate: String(d.localDate),
              status: d.status as CheckInStatus,
              method: d.method as CheckInMethod,
              consentVersion: String(d.consentVersion),
              expiresAtIso: String(d.expiresAtIso),
              reminderTriggered: Boolean(d.reminderTriggered),
              note: d.note ? String(d.note) : undefined,
              updatedAt: tsToIso(d.updatedAt),
            };
          }),
        );
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, `hostels/${hid}/phase9`);
    } finally {
      setLoadingPhase9(false);
    }
  }, [authReady, user, activeHostel, isActiveMember, canReviewActiveHostel, isPlatformAdmin, isSafetyStaff, todayIso]);

  useEffect(() => {
    void loadPhase9Data();
  }, [loadPhase9Data]);

  const publishPropertyLayout = async (payload: {
    title: string;
    assetType: LivePropertyAsset['assetType'];
    storagePath?: string;
    meshToRoomMap?: Record<string, string>;
    publicationState: 'draft' | 'published';
    contentType?: 'image/jpeg' | 'image/png' | 'model/gltf-binary';
  }): Promise<CommandResult> => {
    if (!user || !activeHostel || !(canReviewActiveHostel || isPlatformAdmin)) {
      return { ok: false, message: 'Hostel owner/manager permission required to publish property layouts.' };
    }
    const hid = activeHostel.id;
    const autoMap: Record<string, string> = {};
    for (const rm of rooms) {
      autoMap[buildCanonicalMeshId(rm.id)] = rm.id;
    }
    const meshMap = payload.meshToRoomMap && Object.keys(payload.meshToRoomMap).length > 0 ? payload.meshToRoomMap : autoMap;
    const validMap = validateMeshToRoomMap(
      meshMap,
      rooms.map((r) => r.id),
    );
    if (!validMap.ok) {
      return { ok: false, message: validMap.reason };
    }

    const assetId = `prop_${Date.now()}`;
    const intentId = `up_${assetId}`;
    const expectedPath = payload.storagePath?.trim() || `hostels/${hid}/properties/${assetId}/layout.glb`;

    const batch = writeBatch(db);
    batch.set(doc(db, `hostels/${hid}/uploadIntents`, intentId), {
      uid: user.uid,
      hostelId: hid,
      purpose: 'property_photo',
      expectedPath,
      contentType: payload.contentType ?? 'image/png',
      maxBytes: 8 * 1024 * 1024,
      status: 'uploaded',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, `hostels/${hid}/properties`, assetId), {
      hostelId: hid,
      title: payload.title.trim() || 'Whole-Hostel 3D Layout',
      assetType: payload.assetType,
      uploadIntentId: intentId,
      storagePath: expectedPath,
      meshToRoomMap: meshMap,
      publicationState: payload.publicationState,
      version: 1,
      createdByUid: user.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, `hostels/${hid}/audit`, `aud_${Date.now()}`), {
      actorUid: user.uid,
      hostelId: hid,
      action: 'PUBLISH_PROPERTY_LAYOUT',
      resourceRef: `hostels/${hid}/properties/${assetId}`,
      outcome: 'allowed',
      createdAt: serverTimestamp(),
    });

    await batch.commit();
    await loadPhase9Data();
    await onRefreshParent();
    return {
      ok: true,
      message: `Property layout "${payload.title}" (${payload.publicationState}) saved with ${Object.keys(meshMap).length} room mesh link(s).`,
    };
  };

  const saveSafetyWindow = async (payload: {
    title: string;
    cutoffTimeLocal: string;
    graceMinutes: number;
  }): Promise<CommandResult> => {
    if (!user || !activeHostel || !isSafetyStaff) {
      return { ok: false, message: 'Authorized hostel reviewer or safety staff required.' };
    }
    const hid = activeHostel.id;
    const windowId = `win_${Date.now()}`;
    await setDoc(doc(db, `hostels/${hid}/safetyWindows`, windowId), {
      hostelId: hid,
      title: payload.title.trim() || 'Evening Curfew Check-In',
      cutoffTimeLocal: payload.cutoffTimeLocal,
      graceMinutes: Math.max(0, Math.min(240, Math.round(payload.graceMinutes))),
      active: true,
      createdByUid: user.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await loadPhase9Data();
    return {
      ok: true,
      message: `Safety check-in window "${payload.title}" (${payload.cutoffTimeLocal} + ${payload.graceMinutes}m grace) saved.`,
    };
  };

  const updateSafetyConsent = async (
    optedIn: boolean,
    allowOneTimeConfirm: boolean,
    expiresAtIso?: string,
  ): Promise<CommandResult> => {
    if (!user || !activeHostel || !isActiveMember) {
      return { ok: false, message: 'Active hostel membership required.' };
    }
    const hid = activeHostel.id;
    const expiry = expiresAtIso && /^\d{4}-\d{2}-\d{2}$/.test(expiresAtIso)
      ? expiresAtIso
      : addDaysIso(todayIso, 30);

    await setDoc(doc(db, `hostels/${hid}/safetyConsents`, user.uid), {
      hostelId: hid,
      studentUid: user.uid,
      optedIn,
      allowOneTimeConfirm,
      consentVersion: 'safety-v1',
      expiresAtIso: expiry,
      updatedAt: serverTimestamp(),
    });
    await loadPhase9Data();
    return {
      ok: true,
      message: optedIn
        ? `Voluntary safety check-in consent enabled (expires ${expiry}, zero continuous GPS).`
        : 'Voluntary safety check-in consent revoked; core hostel features remain unaffected.',
    };
  };

  const recordCheckIn = async (payload: {
    windowId: string;
    method: 'app_manual' | 'one_time_confirm';
    note?: string;
    simulateOffline?: boolean;
  }): Promise<CommandResult> => {
    if (!user || !activeHostel || !isActiveMember) {
      return { ok: false, message: 'Active hostel membership required.' };
    }
    if (!isSafetyConsentValid(ownConsent, todayIso)) {
      return {
        ok: false,
        message: 'Voluntary opt-in consent is off or expired. Enable consent above to check in.',
      };
    }

    const hid = activeHostel.id;
    const eventId = buildDeterministicCheckInId(user.uid, todayIso, payload.windowId);
    const nextStatus: CheckInStatus = payload.simulateOffline ? 'unknown' : 'confirmed';
    const studentName =
      directoryEntries.find((d) => d.uid === user.uid)?.displayName ?? user.displayName ?? 'Resident';

    await setDoc(doc(db, `hostels/${hid}/checkIns`, eventId), {
      hostelId: hid,
      studentUid: user.uid,
      studentDisplayName: studentName,
      windowId: payload.windowId,
      localDate: todayIso,
      status: nextStatus,
      method: payload.method,
      consentVersion: ownConsent?.consentVersion ?? 'safety-v1',
      expiresAtIso: ownConsent?.expiresAtIso ?? addDaysIso(todayIso, 30),
      reminderTriggered: false,
      note: payload.simulateOffline
        ? 'Offline/network error — recorded as unknown without penalty'
        : (payload.note?.trim() || 'Manual return confirmation (no GPS history stored)').slice(0, 200),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await loadPhase9Data();
    return {
      ok: true,
      message: payload.simulateOffline
        ? 'Network/sensor unavailable recorded as "unknown" (never penalized as overdue).'
        : 'Safety return confirmed for today without continuous location tracking.',
    };
  };

  const staffConfirmGateReturn = async (
    studentUid: string,
    studentDisplayName: string,
    windowId: string,
  ): Promise<CommandResult> => {
    if (!user || !activeHostel || !isSafetyStaff) {
      return { ok: false, message: 'Safety staff or owner permission required.' };
    }
    const hid = activeHostel.id;
    const consent = consents.find((c) => c.studentUid === studentUid);
    const eventId = buildDeterministicCheckInId(studentUid, todayIso, windowId);
    await setDoc(doc(db, `hostels/${hid}/checkIns`, eventId), {
      hostelId: hid,
      studentUid,
      studentDisplayName,
      windowId,
      localDate: todayIso,
      status: 'confirmed',
      method: 'gate_event',
      consentVersion: consent?.consentVersion ?? 'safety-v1',
      expiresAtIso: consent?.expiresAtIso ?? addDaysIso(todayIso, 30),
      reminderTriggered: false,
      note: 'Confirmed via hostel gate return record',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await loadPhase9Data();
    return { ok: true, message: `Marked ${studentDisplayName} confirmed via gate return record.` };
  };

  const evaluateCheckInWindow = async (
    windowId: string,
    currentTimeLocalHHMM: string,
    networkUnavailable = false,
  ): Promise<CommandResult> => {
    if (!user || !activeHostel || !isSafetyStaff) {
      return { ok: false, message: 'Safety staff or owner permission required.' };
    }
    const win = safetyWindows.find((w) => w.id === windowId);
    if (!win) {
      return { ok: false, message: 'Select a valid safety check-in window first.' };
    }
    const hid = activeHostel.id;
    const batch = writeBatch(db);
    let remindersCreated = 0;
    let excusedCount = 0;
    let unknownCount = 0;

    for (const c of consents) {
      const displayName =
        directoryEntries.find((d) => d.uid === c.studentUid)?.displayName ?? c.studentUid;
      const existing = checkIns.find(
        (ev) => ev.studentUid === c.studentUid && ev.windowId === windowId && ev.localDate === todayIso,
      );
      const leaveApproved = hasApprovedLeaveForDate(requests, c.studentUid);
      const decision = evaluateCheckInWindowDecision({
        studentUid: c.studentUid,
        studentDisplayName: displayName,
        window: win,
        localDate: todayIso,
        currentTimeLocalHHMM,
        consent: c,
        approvedLeavePresent: leaveApproved,
        networkOrSensorUnavailable: networkUnavailable,
        existingCheckIn: existing
          ? {
              id: existing.id,
              studentUid: existing.studentUid,
              windowId: existing.windowId,
              localDate: existing.localDate,
              status: existing.status,
              reminderTriggered: existing.reminderTriggered,
            }
          : null,
      });

      if (decision.status === 'excused_leave') excusedCount += 1;
      if (decision.status === 'unknown') unknownCount += 1;
      if (decision.shouldEmitNewReminder) remindersCreated += 1;

      const docRef = doc(db, `hostels/${hid}/checkIns`, decision.eventId);
      if (existing) {
        batch.update(docRef, {
          status: decision.status,
          method: 'evaluator',
          reminderTriggered: existing.reminderTriggered || decision.shouldEmitNewReminder,
          note: decision.note.slice(0, 200),
          updatedAt: serverTimestamp(),
        });
      } else {
        batch.set(docRef, {
          hostelId: hid,
          studentUid: c.studentUid,
          studentDisplayName: displayName,
          windowId,
          localDate: todayIso,
          status: decision.status,
          method: 'evaluator',
          consentVersion: c.consentVersion,
          expiresAtIso: c.expiresAtIso,
          reminderTriggered: decision.shouldEmitNewReminder,
          note: decision.note.slice(0, 200),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    }

    await batch.commit();
    await loadPhase9Data();
    return {
      ok: true,
      message: `Evaluated window ${win.title}: ${remindersCreated} new neutral reminder(s), ${excusedCount} approved-leave suppressed, ${unknownCount} unknown.`,
    };
  };

  const deleteExpiredCheckIn = async (eventId: string): Promise<CommandResult> => {
    if (!user || !activeHostel) {
      return { ok: false, message: 'No active hostel session.' };
    }
    await deleteDoc(doc(db, `hostels/${activeHostel.id}/checkIns`, eventId));
    await loadPhase9Data();
    return { ok: true, message: 'Check-in record deleted.' };
  };

  return {
    propertyAssets,
    safetyWindows,
    ownConsent,
    consents,
    checkIns,
    loadingPhase9,
    loadPhase9Data,
    publishPropertyLayout,
    saveSafetyWindow,
    updateSafetyConsent,
    recordCheckIn,
    staffConfirmGateReturn,
    evaluateCheckInWindow,
    deleteExpiredCheckIn,
  };
}
