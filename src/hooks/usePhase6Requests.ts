import { useCallback, useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  Timestamp,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { getTodayKarachiIso } from '../utils/billingMath';
import {
  computeRoomRequestIndicators,
  computeSlaTargets,
  Phase6RequestStatus,
  Phase6RequestType,
  RoomIndicatorSummary,
  validateRequestTransition,
} from '../utils/requestMath';
import { CommandResult } from './useMaskanStore';
import { LiveHostel, LiveMember } from './usePhase1Firebase';
import { LiveOccupancyLock } from './usePhase3Housing';

export interface LiveRequest {
  id: string;
  hostelId: string;
  studentUid: string;
  studentDisplayName: string;
  roomId?: string;
  roomNumber?: string;
  type: Phase6RequestType;
  title: string;
  details: string;
  confidential: boolean;
  accusedStaffUid?: string;
  assignedToUid?: string;
  assignedToName?: string;
  startDate?: string;
  endDate?: string;
  overnight?: boolean;
  visitorName?: string;
  cleaningSlot?: string;
  status: Phase6RequestStatus;
  version: number;
  decisionReason?: string;
  escalated: boolean;
  slaAckDueAtIso: string;
  slaResolveDueAtIso: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface LiveRequestPrivate {
  id: string;
  hostelId: string;
  requestId: string;
  studentUid: string;
  accusedStaffUid?: string;
  accusedStaffLabel?: string;
  confidentialDetails: string;
}

export interface LiveRequestEvent {
  id: string;
  hostelId: string;
  requestId: string;
  actorUid: string;
  actorName: string;
  kind: 'transition' | 'reply' | 'escalation';
  fromStatus?: string;
  toStatus?: string;
  message: string;
  createdAt?: Timestamp;
}

export interface LiveHostelRule {
  id: string;
  hostelId: string;
  version: number;
  title: string;
  content: string;
  effectiveDate: string;
  state: 'published';
  publishedByUid: string;
  createdAt?: Timestamp;
}

export interface LiveRuleAck {
  id: string;
  hostelId: string;
  uid: string;
  studentDisplayName: string;
  versionId: string;
  ruleVersion: number;
  acknowledgedAt?: Timestamp;
}

export interface LiveAnnouncement {
  id: string;
  hostelId: string;
  title: string;
  body: string;
  audience: 'all' | 'room' | 'staff';
  targetRoomId?: string;
  targetRoomNumber?: string;
  effectiveDate: string;
  expiresDate: string;
  publishedByUid: string;
  createdAt?: Timestamp;
}

export interface LiveNotificationItem {
  id: string;
  hostelId: string;
  uid: string;
  type: 'REQUEST_UPDATE' | 'ANNOUNCEMENT' | 'RULES_PUBLISHED';
  title: string;
  resourceRef: string;
  read: boolean;
  createdAt?: Timestamp;
}

export interface LiveRoomIndicatorsDoc {
  hostelId: string;
  rooms: Record<string, RoomIndicatorSummary>;
  totalOpen: number;
}

interface UsePhase6RequestsParams {
  authReady: boolean;
  user: User | null;
  activeHostel: LiveHostel | null;
  canReviewActiveHostel: boolean;
  ownMemberRole: string;
  ownMemberStatus: string;
  members: LiveMember[];
  occupancyLocks: LiveOccupancyLock[];
  onRefreshParent?: () => Promise<void>;
}

function makeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 7);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

export function usePhase6Requests({
  authReady,
  user,
  activeHostel,
  canReviewActiveHostel,
  ownMemberRole,
  ownMemberStatus,
  members,
  occupancyLocks,
  onRefreshParent,
}: UsePhase6RequestsParams) {
  const [loadingRequests, setLoadingRequests] = useState(false);
  const [requests, setRequests] = useState<LiveRequest[]>([]);
  const [privateDetailsMap, setPrivateDetailsMap] = useState<Record<string, LiveRequestPrivate>>({});
  const [eventsByRequest, setEventsByRequest] = useState<Record<string, LiveRequestEvent[]>>({});
  const [rules, setRules] = useState<LiveHostelRule[]>([]);
  const [ruleAcks, setRuleAcks] = useState<LiveRuleAck[]>([]);
  const [announcements, setAnnouncements] = useState<LiveAnnouncement[]>([]);
  const [notifications, setNotifications] = useState<LiveNotificationItem[]>([]);
  const [roomIndicators, setRoomIndicators] = useState<LiveRoomIndicatorsDoc | null>(null);

  const isHostelOwner = Boolean(authReady && user && activeHostel && activeHostel.ownerUid === user.uid);
  const isReviewer = Boolean(authReady && user && activeHostel && (canReviewActiveHostel || isHostelOwner));
  const isStaff = Boolean(authReady && user && activeHostel && ownMemberStatus === 'active' && ownMemberRole === 'staff');
  const canAccessPhase6 = Boolean(
    authReady && user && activeHostel && (isReviewer || ownMemberStatus === 'active'),
  );

  const loadPhase6Data = useCallback(async () => {
    if (!authReady || !user || !activeHostel || !canAccessPhase6) {
      setRequests([]);
      setPrivateDetailsMap({});
      setRules([]);
      setRuleAcks([]);
      setAnnouncements([]);
      setNotifications([]);
      setRoomIndicators(null);
      return;
    }

    const hid = activeHostel.id;
    setLoadingRequests(true);
    try {
      // Shared rules, announcements, and own durable inbox
      try {
        const [rulesSnap, annSnap, notifSnap] = await Promise.all([
          getDocs(query(collection(db, `hostels/${hid}/rules`), orderBy('version', 'desc'), limit(20))),
          getDocs(
            query(collection(db, `hostels/${hid}/announcements`), orderBy('createdAt', 'desc'), limit(30)),
          ),
          getDocs(
            query(
              collection(db, `hostels/${hid}/notifications/${user.uid}/items`),
              orderBy('createdAt', 'desc'),
              limit(30),
            ),
          ),
        ]);
        setRules(rulesSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<LiveHostelRule, 'id'>) })));
        setAnnouncements(
          annSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<LiveAnnouncement, 'id'>) })),
        );
        setNotifications(
          notifSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<LiveNotificationItem, 'id'>) })),
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, `hostels/${hid}/rules`);
      }

      if (isReviewer) {
        try {
          const [reqSnap, privSnap, ackSnap, indSnap] = await Promise.all([
            getDocs(
              query(collection(db, `hostels/${hid}/requests`), orderBy('createdAt', 'desc'), limit(80)),
            ),
            getDocs(query(collection(db, `hostels/${hid}/requestPrivate`), limit(50))),
            getDocs(query(collection(db, `hostels/${hid}/ruleAcks`), limit(100))),
            getDoc(doc(db, 'hostels', hid, 'summaries', 'roomRequestIndicators')),
          ]);

          const visibleReqs = reqSnap.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<LiveRequest, 'id'>) }))
            .filter((r) => isHostelOwner || r.accusedStaffUid !== user.uid);
          setRequests(visibleReqs);

          const privMap: Record<string, LiveRequestPrivate> = {};
          for (const d of privSnap.docs) {
            const p = { id: d.id, ...(d.data() as Omit<LiveRequestPrivate, 'id'>) };
            if (isHostelOwner || p.accusedStaffUid !== user.uid) {
              privMap[p.requestId] = p;
            }
          }
          setPrivateDetailsMap(privMap);
          setRuleAcks(ackSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<LiveRuleAck, 'id'>) })));
          setRoomIndicators(indSnap.exists() ? (indSnap.data() as LiveRoomIndicatorsDoc) : null);
        } catch (err) {
          handleFirestoreError(err, OperationType.LIST, `hostels/${hid}/requests`);
        }
      } else if (isStaff) {
        try {
          const reqSnap = await getDocs(
            query(
              collection(db, `hostels/${hid}/requests`),
              where('assignedToUid', '==', user.uid),
              where('confidential', '==', false),
              limit(40),
            ),
          );
          setRequests(
            reqSnap.docs
              .map((d) => ({ id: d.id, ...(d.data() as Omit<LiveRequest, 'id'>) }))
              .sort((a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0)),
          );
          setPrivateDetailsMap({});
          setRuleAcks([]);
          setRoomIndicators(null);
        } catch (err) {
          handleFirestoreError(err, OperationType.LIST, `hostels/${hid}/requests`);
        }
      } else {
        try {
          const [reqSnap, privSnap, ackSnap] = await Promise.all([
            getDocs(
              query(
                collection(db, `hostels/${hid}/requests`),
                where('studentUid', '==', user.uid),
                limit(40),
              ),
            ),
            getDocs(
              query(
                collection(db, `hostels/${hid}/requestPrivate`),
                where('studentUid', '==', user.uid),
                limit(30),
              ),
            ),
            getDocs(
              query(
                collection(db, `hostels/${hid}/ruleAcks`),
                where('uid', '==', user.uid),
                limit(30),
              ),
            ),
          ]);
          setRequests(
            reqSnap.docs
              .map((d) => ({ id: d.id, ...(d.data() as Omit<LiveRequest, 'id'>) }))
              .sort((a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0)),
          );
          const privMap: Record<string, LiveRequestPrivate> = {};
          for (const d of privSnap.docs) {
            const p = { id: d.id, ...(d.data() as Omit<LiveRequestPrivate, 'id'>) };
            privMap[p.requestId] = p;
          }
          setPrivateDetailsMap(privMap);
          setRuleAcks(ackSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<LiveRuleAck, 'id'>) })));
          setRoomIndicators(null);
        } catch (err) {
          handleFirestoreError(err, OperationType.GET, `hostels/${hid}/requests`);
        }
      }
    } finally {
      setLoadingRequests(false);
    }
  }, [authReady, user, activeHostel, canAccessPhase6, isReviewer, isHostelOwner, isStaff]);

  useEffect(() => {
    void loadPhase6Data();
  }, [loadPhase6Data]);

  const loadRequestEvents = useCallback(
    async (requestId: string) => {
      if (!user || !activeHostel) return;
      const hid = activeHostel.id;
      try {
        const snap = await getDocs(
          query(
            collection(db, `hostels/${hid}/requests/${requestId}/events`),
            orderBy('createdAt', 'asc'),
            limit(40),
          ),
        );
        setEventsByRequest((prev) => ({
          ...prev,
          [requestId]: snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<LiveRequestEvent, 'id'>) })),
        }));
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, `hostels/${hid}/requests/${requestId}/events`);
      }
    },
    [user, activeHostel],
  );

  const createRequest = useCallback(
    async (input: {
      type: Phase6RequestType;
      title: string;
      details: string;
      roomId?: string;
      roomNumber?: string;
      accusedStaffUid?: string;
      accusedStaffLabel?: string;
      startDate?: string;
      endDate?: string;
      overnight?: boolean;
      visitorName?: string;
      cleaningSlot?: string;
    }): Promise<CommandResult> => {
      if (!user || !activeHostel) return { ok: false, message: 'Sign in first.' };
      const title = input.title.trim().slice(0, 120);
      const details = input.details.trim().slice(0, 1200);
      if (title.length < 3 || details.length < 3) {
        return { ok: false, message: 'Title and details must each be at least 3 characters.' };
      }

      if (input.type === 'leave' || input.type === 'guest') {
        if (!input.startDate || !input.endDate || input.endDate < input.startDate) {
          return { ok: false, message: 'Valid start and return dates are required for leave/guest requests.' };
        }
      }
      if (input.type === 'guest' && (!input.visitorName || input.visitorName.trim().length < 2)) {
        return { ok: false, message: 'Visitor name is required for guest requests.' };
      }

      const hid = activeHostel.id;
      const requestId = makeId('req');
      const confidential = input.type === 'staff_complaint';
      const sla = computeSlaTargets();
      const ownLock = occupancyLocks.find((l) => l.uid === user.uid);
      const resolvedRoomId = input.roomId || ownLock?.roomId;
      const resolvedRoomNumber = input.roomNumber || ownLock?.roomNumber;
      const studentName = (user.displayName || 'Verified Resident').slice(0, 100);

      try {
        const batch = writeBatch(db);
        batch.set(doc(db, 'hostels', hid, 'requests', requestId), {
          hostelId: hid,
          studentUid: user.uid,
          studentDisplayName: studentName,
          ...(resolvedRoomId ? { roomId: resolvedRoomId } : {}),
          ...(resolvedRoomNumber ? { roomNumber: resolvedRoomNumber } : {}),
          type: input.type,
          title,
          details: confidential
            ? 'Confidential staff complaint (restricted to independent owner/manager).'
            : details.slice(0, 1000),
          confidential,
          ...(confidential && input.accusedStaffUid ? { accusedStaffUid: input.accusedStaffUid } : {}),
          ...(input.startDate ? { startDate: input.startDate } : {}),
          ...(input.endDate ? { endDate: input.endDate } : {}),
          ...(input.type === 'guest' ? { overnight: Boolean(input.overnight) } : {}),
          ...(input.visitorName ? { visitorName: input.visitorName.trim().slice(0, 100) } : {}),
          ...(input.cleaningSlot ? { cleaningSlot: input.cleaningSlot.trim().slice(0, 40) } : {}),
          status: 'submitted',
          version: 1,
          escalated: false,
          slaAckDueAtIso: sla.slaAckDueAtIso,
          slaResolveDueAtIso: sla.slaResolveDueAtIso,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        if (confidential) {
          batch.set(doc(db, 'hostels', hid, 'requestPrivate', requestId), {
            hostelId: hid,
            requestId,
            studentUid: user.uid,
            ...(input.accusedStaffUid ? { accusedStaffUid: input.accusedStaffUid } : {}),
            ...(input.accusedStaffLabel
              ? { accusedStaffLabel: input.accusedStaffLabel.trim().slice(0, 100) }
              : {}),
            confidentialDetails: details,
            createdAt: serverTimestamp(),
          });
        }

        batch.set(doc(db, 'hostels', hid, 'requests', requestId, 'events', makeId('evt')), {
          hostelId: hid,
          requestId,
          actorUid: user.uid,
          actorName: studentName,
          kind: 'transition',
          toStatus: 'submitted',
          message: confidential
            ? 'Submitted confidential staff complaint (isolated from accused staff).'
            : `Submitted ${input.type.replace('_', ' ')} request.`,
          createdAt: serverTimestamp(),
        });

        batch.set(doc(db, 'hostels', hid, 'notifications', user.uid, 'items', makeId('ntf')), {
          hostelId: hid,
          uid: user.uid,
          type: 'REQUEST_UPDATE',
          title: `Request submitted: ${title}`,
          resourceRef: `requests/${requestId}`,
          read: false,
          createdAt: serverTimestamp(),
        });

        batch.set(doc(db, 'hostels', hid, 'audit', makeId('aud')), {
          actorUid: user.uid,
          hostelId: hid,
          action: confidential ? 'CREATE_CONFIDENTIAL_STAFF_COMPLAINT' : 'CREATE_REQUEST',
          resourceRef: `requests/${requestId}`,
          outcome: 'allowed',
          createdAt: serverTimestamp(),
        });

        await batch.commit();
        await loadPhase6Data();
        if (onRefreshParent) await onRefreshParent();
        return {
          ok: true,
          message: confidential
            ? 'Confidential staff complaint submitted (owner/manager restricted; accused staff blocked).'
            : `Request "${title}" submitted (24h ack / 72h resolve SLA target).`,
        };
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `hostels/${hid}/requests/${requestId}`);
      }
    },
    [user, activeHostel, occupancyLocks, loadPhase6Data, onRefreshParent],
  );

  const transitionRequest = useCallback(
    async (input: {
      requestId: string;
      expectedVersion: number;
      toStatus: Phase6RequestStatus;
      reason?: string;
      assigneeUid?: string;
      assigneeName?: string;
      escalated?: boolean;
    }): Promise<CommandResult> => {
      if (!user || !activeHostel) return { ok: false, message: 'Sign in first.' };
      const hid = activeHostel.id;
      const reqRef = doc(db, 'hostels', hid, 'requests', input.requestId);
      const evtRef = doc(db, 'hostels', hid, 'requests', input.requestId, 'events', makeId('evt'));
      const audRef = doc(db, 'hostels', hid, 'audit', makeId('aud'));
      const actorName = (user.displayName || 'Maskan User').slice(0, 100);
      const actorKind: 'owner' | 'manager' | 'staff' | 'student' = isHostelOwner
        ? 'owner'
        : isReviewer
          ? 'manager'
          : isStaff
            ? 'staff'
            : 'student';

      try {
        const res = await runTransaction(db, async (tx) => {
          const snap = await tx.get(reqRef);
          if (!snap.exists()) return { ok: false, message: 'Request not found.' };
          const req = { id: snap.id, ...(snap.data() as Omit<LiveRequest, 'id'>) };

          if (req.version !== input.expectedVersion) {
            return {
              ok: false,
              message: `Version conflict: expected v${input.expectedVersion}, found v${req.version}. Refresh and retry.`,
            };
          }

          const check = validateRequestTransition({
            type: req.type,
            fromStatus: req.status,
            toStatus: input.toStatus,
            confidential: req.confidential,
            actorKind,
            isStudentOwner: req.studentUid === user.uid,
            isAssignedStaff: req.assignedToUid === user.uid,
            isAccusedActor: req.accusedStaffUid === user.uid,
            hasAssignee: Boolean(input.assigneeUid),
          });
          if (!check.ok) return { ok: false, message: check.reason || 'Transition denied.' };

          const reason = input.reason?.trim().slice(0, 240);
          const updateFields: Record<string, unknown> = {
            status: input.toStatus,
            version: req.version + 1,
            updatedAt: serverTimestamp(),
          };
          if (reason) updateFields.decisionReason = reason;
          if (input.toStatus === 'assigned' && input.assigneeUid) {
            updateFields.assignedToUid = input.assigneeUid;
            updateFields.assignedToName = (input.assigneeName || 'Assigned Staff').slice(0, 100);
          }
          if (input.escalated !== undefined) {
            updateFields.escalated = input.escalated;
          }

          tx.update(reqRef, updateFields);
          tx.set(evtRef, {
            hostelId: hid,
            requestId: input.requestId,
            actorUid: user.uid,
            actorName,
            kind: input.escalated ? 'escalation' : 'transition',
            fromStatus: req.status,
            toStatus: input.toStatus,
            message:
              reason ||
              (input.toStatus === 'assigned'
                ? `Assigned to ${input.assigneeName || 'staff'}`
                : `Status transitioned ${req.status} → ${input.toStatus}`),
            createdAt: serverTimestamp(),
          });

          if (isReviewer || isStaff) {
            tx.set(doc(db, 'hostels', hid, 'notifications', req.studentUid, 'items', makeId('ntf')), {
              hostelId: hid,
              uid: req.studentUid,
              type: 'REQUEST_UPDATE',
              title: `${req.title}: ${input.toStatus.replace('_', ' ')}`,
              resourceRef: `requests/${input.requestId}`,
              read: false,
              createdAt: serverTimestamp(),
            });
          }

          if (isReviewer) {
            tx.set(doc(db, 'hostels', hid, 'outbox', makeId('out')), {
              hostelId: hid,
              type: 'REQUEST_NOTIFICATION',
              targetUid: req.studentUid,
              resourceRef: `requests/${input.requestId}`,
              state: 'pending',
              attempts: 0,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }

          tx.set(audRef, {
            actorUid: user.uid,
            hostelId: hid,
            action: `REQUEST_${input.toStatus.toUpperCase()}`,
            resourceRef: `requests/${input.requestId} (v${req.version + 1})`,
            outcome: 'allowed',
            createdAt: serverTimestamp(),
          });

          return {
            ok: true,
            message: `Request updated to ${input.toStatus} (v${req.version + 1}).`,
          };
        });

        if (res.ok) {
          await loadPhase6Data();
          await loadRequestEvents(input.requestId);
          if (onRefreshParent) await onRefreshParent();
        }
        return res;
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `hostels/${hid}/requests/${input.requestId}`);
      }
    },
    [
      user,
      activeHostel,
      isHostelOwner,
      isReviewer,
      isStaff,
      loadPhase6Data,
      loadRequestEvents,
      onRefreshParent,
    ],
  );

  const replyToRequest = useCallback(
    async (requestId: string, message: string): Promise<CommandResult> => {
      if (!user || !activeHostel) return { ok: false, message: 'Sign in first.' };
      const cleanMsg = message.trim().slice(0, 400);
      if (cleanMsg.length < 2) return { ok: false, message: 'Reply cannot be empty.' };

      const hid = activeHostel.id;
      const reqObj = requests.find((r) => r.id === requestId);
      const actorName = (user.displayName || 'Maskan User').slice(0, 100);

      try {
        const batch = writeBatch(db);
        batch.set(doc(db, 'hostels', hid, 'requests', requestId, 'events', makeId('evt')), {
          hostelId: hid,
          requestId,
          actorUid: user.uid,
          actorName,
          kind: 'reply',
          message: cleanMsg,
          createdAt: serverTimestamp(),
        });
        if (reqObj && reqObj.studentUid !== user.uid && (isReviewer || isStaff)) {
          batch.set(doc(db, 'hostels', hid, 'notifications', reqObj.studentUid, 'items', makeId('ntf')), {
            hostelId: hid,
            uid: reqObj.studentUid,
            type: 'REQUEST_UPDATE',
            title: `New reply on "${reqObj.title}"`,
            resourceRef: `requests/${requestId}`,
            read: false,
            createdAt: serverTimestamp(),
          });
        }
        await batch.commit();
        await loadRequestEvents(requestId);
        return { ok: true, message: 'Reply added to ticket timeline.' };
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `hostels/${hid}/requests/${requestId}/events`);
      }
    },
    [user, activeHostel, requests, isReviewer, isStaff, loadRequestEvents],
  );

  const publishRules = useCallback(
    async (title: string, content: string, effectiveDate: string): Promise<CommandResult> => {
      if (!user || !activeHostel) return { ok: false, message: 'Sign in first.' };
      const cleanTitle = title.trim().slice(0, 120);
      const cleanContent = content.trim().slice(0, 2000);
      if (cleanTitle.length < 3 || cleanContent.length < 5) {
        return { ok: false, message: 'Rules title (min 3) and content (min 5) required.' };
      }
      const nextVersion = (rules[0]?.version ?? 0) + 1;
      const versionId = `rules_v${nextVersion}`;
      const hid = activeHostel.id;

      try {
        const batch = writeBatch(db);
        batch.set(doc(db, 'hostels', hid, 'rules', versionId), {
          hostelId: hid,
          version: nextVersion,
          title: cleanTitle,
          content: cleanContent,
          effectiveDate: effectiveDate || getTodayKarachiIso(),
          state: 'published',
          publishedByUid: user.uid,
          createdAt: serverTimestamp(),
        });

        const activeStudents = members.filter((m) => m.status === 'active' && m.role === 'student');
        for (const stu of activeStudents.slice(0, 50)) {
          batch.set(doc(db, 'hostels', hid, 'notifications', stu.uid, 'items', makeId('ntf')), {
            hostelId: hid,
            uid: stu.uid,
            type: 'RULES_PUBLISHED',
            title: `Hostel Rules v${nextVersion}: ${cleanTitle}`,
            resourceRef: `rules/${versionId}`,
            read: false,
            createdAt: serverTimestamp(),
          });
        }

        batch.set(doc(db, 'hostels', hid, 'outbox', makeId('out')), {
          hostelId: hid,
          type: 'RULES_PUBLISHED',
          targetUid: activeHostel.ownerUid,
          resourceRef: `rules/${versionId}`,
          state: 'pending',
          attempts: 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        batch.set(doc(db, 'hostels', hid, 'audit', makeId('aud')), {
          actorUid: user.uid,
          hostelId: hid,
          action: 'PUBLISH_HOSTEL_RULES',
          resourceRef: `rules/${versionId}`,
          outcome: 'allowed',
          createdAt: serverTimestamp(),
        });

        await batch.commit();
        await loadPhase6Data();
        return { ok: true, message: `Published immutable Rules v${nextVersion} (${versionId}).` };
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `hostels/${hid}/rules/${versionId}`);
      }
    },
    [user, activeHostel, rules, members, loadPhase6Data],
  );

  const acknowledgeRules = useCallback(
    async (versionId: string, ruleVersion: number): Promise<CommandResult> => {
      if (!user || !activeHostel) return { ok: false, message: 'Sign in first.' };
      const hid = activeHostel.id;
      const ackId = `${user.uid}_${versionId}`;
      const ackRef = doc(db, 'hostels', hid, 'ruleAcks', ackId);
      const studentName = (user.displayName || 'Verified Student').slice(0, 100);

      try {
        const res = await runTransaction(db, async (tx) => {
          const snap = await tx.get(ackRef);
          if (snap.exists()) {
            return { ok: false, message: `You already acknowledged Rules v${ruleVersion}.` };
          }
          tx.set(ackRef, {
            hostelId: hid,
            uid: user.uid,
            studentDisplayName: studentName,
            versionId,
            ruleVersion,
            acknowledgedAt: serverTimestamp(),
          });
          tx.set(doc(db, 'hostels', hid, 'audit', makeId('aud')), {
            actorUid: user.uid,
            hostelId: hid,
            action: 'ACKNOWLEDGE_RULES',
            resourceRef: `ruleAcks/${ackId}`,
            outcome: 'allowed',
            createdAt: serverTimestamp(),
          });
          return { ok: true, message: `Acknowledged Hostel Rules v${ruleVersion}.` };
        });
        if (res.ok) await loadPhase6Data();
        return res;
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `hostels/${hid}/ruleAcks/${ackId}`);
      }
    },
    [user, activeHostel, loadPhase6Data],
  );

  const publishAnnouncement = useCallback(
    async (input: {
      title: string;
      body: string;
      audience: 'all' | 'room' | 'staff';
      targetRoomId?: string;
      targetRoomNumber?: string;
      effectiveDate: string;
      expiresDate: string;
    }): Promise<CommandResult> => {
      if (!user || !activeHostel) return { ok: false, message: 'Sign in first.' };
      const cleanTitle = input.title.trim().slice(0, 120);
      const cleanBody = input.body.trim().slice(0, 1000);
      if (cleanTitle.length < 3 || cleanBody.length < 3) {
        return { ok: false, message: 'Announcement title and message are required.' };
      }
      if (input.audience === 'room' && !input.targetRoomId) {
        return { ok: false, message: 'Select target room for room-scoped announcement.' };
      }

      const hid = activeHostel.id;
      const annId = makeId('ann');
      try {
        const batch = writeBatch(db);
        batch.set(doc(db, 'hostels', hid, 'announcements', annId), {
          hostelId: hid,
          title: cleanTitle,
          body: cleanBody,
          audience: input.audience,
          ...(input.audience === 'room' && input.targetRoomId ? { targetRoomId: input.targetRoomId } : {}),
          ...(input.audience === 'room' && input.targetRoomNumber
            ? { targetRoomNumber: input.targetRoomNumber }
            : {}),
          effectiveDate: input.effectiveDate || getTodayKarachiIso(),
          expiresDate: input.expiresDate || getTodayKarachiIso(),
          publishedByUid: user.uid,
          createdAt: serverTimestamp(),
        });

        const recipients = members.filter((m) => {
          if (m.status !== 'active') return false;
          if (input.audience === 'all') return true;
          if (input.audience === 'staff') return m.role === 'staff' || m.role === 'manager';
          if (input.audience === 'room') {
            return occupancyLocks.some((l) => l.uid === m.uid && l.roomId === input.targetRoomId);
          }
          return false;
        });

        for (const rec of recipients.slice(0, 50)) {
          batch.set(doc(db, 'hostels', hid, 'notifications', rec.uid, 'items', makeId('ntf')), {
            hostelId: hid,
            uid: rec.uid,
            type: 'ANNOUNCEMENT',
            title: cleanTitle,
            resourceRef: `announcements/${annId}`,
            read: false,
            createdAt: serverTimestamp(),
          });
        }

        batch.set(doc(db, 'hostels', hid, 'outbox', makeId('out')), {
          hostelId: hid,
          type: 'ANNOUNCEMENT_PUSH',
          targetUid: activeHostel.ownerUid,
          resourceRef: `announcements/${annId}`,
          state: 'pending',
          attempts: 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        batch.set(doc(db, 'hostels', hid, 'audit', makeId('aud')), {
          actorUid: user.uid,
          hostelId: hid,
          action: 'PUBLISH_ANNOUNCEMENT',
          resourceRef: `announcements/${annId}`,
          outcome: 'allowed',
          createdAt: serverTimestamp(),
        });

        await batch.commit();
        await loadPhase6Data();
        return {
          ok: true,
          message: `Published announcement "${cleanTitle}" with durable inbox delivery to ${recipients.length} member(s).`,
        };
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `hostels/${hid}/announcements/${annId}`);
      }
    },
    [user, activeHostel, members, occupancyLocks, loadPhase6Data],
  );

  const markNotificationRead = useCallback(
    async (itemId: string): Promise<CommandResult> => {
      if (!user || !activeHostel) return { ok: false, message: 'Sign in first.' };
      const hid = activeHostel.id;
      try {
        await runTransaction(db, async (tx) => {
          const ref = doc(db, 'hostels', hid, 'notifications', user.uid, 'items', itemId);
          const snap = await tx.get(ref);
          if (snap.exists() && snap.data().read === false) {
            tx.update(ref, { read: true, readAt: serverTimestamp() });
          }
        });
        await loadPhase6Data();
        return { ok: true, message: 'Notification marked read.' };
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `hostels/${hid}/notifications/${user.uid}/items/${itemId}`);
      }
    },
    [user, activeHostel, loadPhase6Data],
  );

  const reconcileRoomIndicators = useCallback(async (): Promise<CommandResult> => {
    if (!user || !activeHostel) return { ok: false, message: 'Sign in first.' };
    const hid = activeHostel.id;
    const summary = computeRoomRequestIndicators(requests);
    try {
      await runTransaction(db, async (tx) => {
        const ref = doc(db, 'hostels', hid, 'summaries', 'roomRequestIndicators');
        tx.set(ref, {
          hostelId: hid,
          rooms: summary.rooms,
          totalOpen: summary.totalOpen,
          updatedAt: serverTimestamp(),
        });
      });
      await loadPhase6Data();
      return {
        ok: true,
        message: `Synced roomRequestIndicators (${summary.totalOpen} open room-linked ticket(s) across ${Object.keys(summary.rooms).length} room(s)).`,
      };
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `hostels/${hid}/summaries/roomRequestIndicators`);
    }
  }, [user, activeHostel, requests, loadPhase6Data]);

  return {
    loadingRequests,
    isHostelOwner,
    isReviewer,
    isStaff,
    canAccessPhase6,
    requests,
    privateDetailsMap,
    eventsByRequest,
    rules,
    ruleAcks,
    announcements,
    notifications,
    roomIndicators,
    todayDate: getTodayKarachiIso(),
    loadPhase6Data,
    loadRequestEvents,
    createRequest,
    transitionRequest,
    replyToRequest,
    publishRules,
    acknowledgeRules,
    publishAnnouncement,
    markNotificationRead,
    reconcileRoomIndicators,
  };
}
