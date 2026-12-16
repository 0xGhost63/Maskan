import { useCallback, useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import {
  collection,
  deleteField,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { CommandResult } from './useMaskanStore';
import { LiveHostel } from './usePhase1Firebase';

export interface LiveBuilding {
  id: string;
  hostelId: string;
  name: string;
  floors: number;
  status: 'active' | 'inactive';
}

export interface LiveRoom {
  id: string;
  hostelId: string;
  buildingId: string;
  buildingName: string;
  number: string;
  floor: number;
  capacity: number;
  baseRateMinor: number;
}

export interface LiveBed {
  id: string;
  hostelId: string;
  buildingId: string;
  roomId: string;
  roomNumber: string;
  label: string;
  status: 'available' | 'occupied' | 'unavailable';
  rateMinor: number;
  assignmentId?: string;
  occupantUid?: string;
  occupantDisplayName?: string;
}

export interface LiveOccupancyLock {
  uid: string;
  hostelId: string;
  buildingId: string;
  roomId: string;
  roomNumber: string;
  bedId: string;
  bedLabel: string;
  assignmentId: string;
  rateMinor: number;
}

export interface LiveAssignment {
  id: string;
  hostelId: string;
  studentUid: string;
  studentDisplayName: string;
  buildingId: string;
  roomId: string;
  roomNumber: string;
  bedId: string;
  bedLabel: string;
  rateSnapshotMinor: number;
  status: 'active' | 'transferred' | 'checked_out';
  actorUid: string;
  startAt?: Timestamp;
  endAt?: Timestamp;
}

export interface LiveOccupancySummary {
  hostelId: string;
  totalRooms: number;
  totalBeds: number;
  availableBeds: number;
  occupiedBeds: number;
  unavailableBeds: number;
  activeStudents: number;
}

interface UsePhase3HousingParams {
  authReady: boolean;
  user: User | null;
  activeHostel: LiveHostel | null;
  canReviewActiveHostel: boolean;
  ownMemberStatus: string;
  onRefreshParent?: () => Promise<void>;
}

function makeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 7);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

export function buildBedSuffix(index: number): string {
  if (index < 26) {
    return String.fromCharCode(65 + index);
  }
  return String(index + 1);
}

export function usePhase3Housing({
  authReady,
  user,
  activeHostel,
  canReviewActiveHostel,
  ownMemberStatus,
  onRefreshParent,
}: UsePhase3HousingParams) {
  const [loadingHousing, setLoadingHousing] = useState(false);
  const [buildings, setBuildings] = useState<LiveBuilding[]>([]);
  const [rooms, setRooms] = useState<LiveRoom[]>([]);
  const [beds, setBeds] = useState<LiveBed[]>([]);
  const [occupancyLocks, setOccupancyLocks] = useState<LiveOccupancyLock[]>([]);
  const [assignments, setAssignments] = useState<LiveAssignment[]>([]);
  const [summary, setSummary] = useState<LiveOccupancySummary | null>(null);

  const canReadHousing = Boolean(
    authReady &&
      user &&
      activeHostel &&
      (canReviewActiveHostel || ownMemberStatus === 'active'),
  );

  const loadHousingData = useCallback(async () => {
    if (!authReady || !user || !activeHostel || !canReadHousing) {
      setBuildings([]);
      setRooms([]);
      setBeds([]);
      setOccupancyLocks([]);
      setAssignments([]);
      setSummary(null);
      return;
    }

    const hid = activeHostel.id;
    setLoadingHousing(true);
    try {
      try {
        const [bSnap, rSnap, bedSnap, sumSnap] = await Promise.all([
          getDocs(query(collection(db, `hostels/${hid}/buildings`), limit(50))),
          getDocs(query(collection(db, `hostels/${hid}/rooms`), limit(100))),
          getDocs(query(collection(db, `hostels/${hid}/beds`), limit(200))),
          getDoc(doc(db, 'hostels', hid, 'summaries', 'occupancy')),
        ]);

        const nextBuildings = bSnap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<LiveBuilding, 'id'>) }))
          .sort((a, b) => a.name.localeCompare(b.name));
        const nextRooms = rSnap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<LiveRoom, 'id'>) }))
          .sort((a, b) => a.floor - b.floor || a.number.localeCompare(b.number, undefined, { numeric: true }));
        const nextBeds = bedSnap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<LiveBed, 'id'>) }))
          .sort((a, b) => a.roomNumber.localeCompare(b.roomNumber, undefined, { numeric: true }) || a.label.localeCompare(b.label));

        setBuildings(nextBuildings);
        setRooms(nextRooms);
        setBeds(nextBeds);
        setSummary(sumSnap.exists() ? (sumSnap.data() as LiveOccupancySummary) : null);
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, `hostels/${hid}/beds`);
      }

      if (canReviewActiveHostel) {
        try {
          const [lockSnap, assignSnap] = await Promise.all([
            getDocs(query(collection(db, `hostels/${hid}/occupancyLocks`), limit(150))),
            getDocs(
              query(
                collection(db, `hostels/${hid}/assignments`),
                orderBy('createdAt', 'desc'),
                limit(60),
              ),
            ),
          ]);
          setOccupancyLocks(lockSnap.docs.map((d) => d.data() as LiveOccupancyLock));
          setAssignments(
            assignSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<LiveAssignment, 'id'>) })),
          );
        } catch (err) {
          handleFirestoreError(err, OperationType.LIST, `hostels/${hid}/assignments`);
        }
      } else {
        try {
          const [ownLockSnap, ownAssignSnap] = await Promise.all([
            getDoc(doc(db, 'hostels', hid, 'occupancyLocks', user.uid)),
            getDocs(
              query(
                collection(db, `hostels/${hid}/assignments`),
                where('studentUid', '==', user.uid),
                limit(25),
              ),
            ),
          ]);
          setOccupancyLocks(ownLockSnap.exists() ? [ownLockSnap.data() as LiveOccupancyLock] : []);
          const ownAssigns = ownAssignSnap.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<LiveAssignment, 'id'>) }))
            .sort((a, b) => (b.startAt?.toMillis() ?? 0) - (a.startAt?.toMillis() ?? 0));
          setAssignments(ownAssigns);
        } catch (err) {
          handleFirestoreError(err, OperationType.GET, `hostels/${hid}/occupancyLocks/${user.uid}`);
        }
      }
    } finally {
      setLoadingHousing(false);
    }
  }, [authReady, user, activeHostel, canReadHousing, canReviewActiveHostel]);

  useEffect(() => {
    void loadHousingData();
  }, [loadHousingData]);

  const createBuilding = useCallback(
    async (name: string, floors: number): Promise<CommandResult> => {
      if (!user || !activeHostel) return { ok: false, message: 'Sign in and select an active hostel first.' };
      const cleanName = name.trim().slice(0, 80);
      const cleanFloors = Math.trunc(floors);
      if (cleanName.length < 1) {
        return { ok: false, message: 'Building name is required.' };
      }
      if (!Number.isInteger(cleanFloors) || cleanFloors < 1 || cleanFloors > 50) {
        return { ok: false, message: 'Floors must be an integer between 1 and 50.' };
      }
      const hid = activeHostel.id;
      const buildingId = makeId('bld');
      const auditId = makeId('aud');
      try {
        const batch = writeBatch(db);
        batch.set(doc(db, 'hostels', hid, 'buildings', buildingId), {
          hostelId: hid,
          name: cleanName,
          floors: cleanFloors,
          status: 'active',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        batch.set(doc(db, 'hostels', hid, 'audit', auditId), {
          actorUid: user.uid,
          hostelId: hid,
          action: 'CREATE_BUILDING',
          resourceRef: `buildings/${buildingId}`,
          outcome: 'allowed',
          createdAt: serverTimestamp(),
        });
        await batch.commit();
        await loadHousingData();
        if (onRefreshParent) await onRefreshParent();
        return { ok: true, message: `Building "${cleanName}" created with ${cleanFloors} floor(s).` };
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `hostels/${hid}/buildings/${buildingId}`);
      }
    },
    [user, activeHostel, loadHousingData, onRefreshParent],
  );

  const createRoomWithBeds = useCallback(
    async (input: {
      buildingId: string;
      roomNumber: string;
      floor: number;
      baseRatePkr: number;
      bedCount: number;
      bedPrefix?: string;
      initialStatus?: 'available' | 'unavailable';
    }): Promise<CommandResult> => {
      if (!user || !activeHostel) return { ok: false, message: 'Sign in and select an active hostel first.' };
      const cleanRoomNum = input.roomNumber.trim().slice(0, 32);
      const cleanFloor = Math.trunc(input.floor);
      const cleanRatePkr = Math.round(input.baseRatePkr);
      const cleanBedCount = Math.trunc(input.bedCount);
      const initialStatus = input.initialStatus === 'unavailable' ? 'unavailable' : 'available';

      if (!input.buildingId) return { ok: false, message: 'Select a building first.' };
      if (cleanRoomNum.length < 1) return { ok: false, message: 'Room number is required.' };
      if (!Number.isInteger(cleanFloor) || cleanFloor < 0 || cleanFloor > 50) {
        return { ok: false, message: 'Floor must be between 0 and 50.' };
      }
      if (!Number.isFinite(cleanRatePkr) || cleanRatePkr < 0 || cleanRatePkr > 1000000) {
        return { ok: false, message: 'Monthly rate must be between PKR 0 and PKR 1,000,000.' };
      }
      if (!Number.isInteger(cleanBedCount) || cleanBedCount < 1 || cleanBedCount > 16) {
        return { ok: false, message: 'Quick Room Wizard generates between 1 and 16 beds per room.' };
      }

      const hid = activeHostel.id;
      const roomId = makeId('rm');
      const auditId = makeId('aud');
      const baseRateMinor = cleanRatePkr * 100;
      const prefix = (input.bedPrefix?.trim() || cleanRoomNum).slice(0, 24);

      try {
        await runTransaction(db, async (tx) => {
          const buildingRef = doc(db, 'hostels', hid, 'buildings', input.buildingId);
          const summaryRef = doc(db, 'hostels', hid, 'summaries', 'occupancy');
          const [bSnap, sumSnap] = await Promise.all([tx.get(buildingRef), tx.get(summaryRef)]);

          if (!bSnap.exists()) {
            throw new Error('Selected building does not exist.');
          }
          const buildingName = String(bSnap.data().name || 'Building').slice(0, 80);

          const prev = sumSnap.exists()
            ? (sumSnap.data() as LiveOccupancySummary)
            : {
                hostelId: hid,
                totalRooms: 0,
                totalBeds: 0,
                availableBeds: 0,
                occupiedBeds: 0,
                unavailableBeds: 0,
                activeStudents: 0,
              };

          tx.set(doc(db, 'hostels', hid, 'rooms', roomId), {
            hostelId: hid,
            buildingId: input.buildingId,
            buildingName,
            number: cleanRoomNum,
            floor: cleanFloor,
            capacity: cleanBedCount,
            baseRateMinor,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });

          for (let i = 0; i < cleanBedCount; i++) {
            const bedId = `${roomId}_b${i + 1}`;
            const label = `${prefix}-${buildBedSuffix(i)}`.slice(0, 40);
            tx.set(doc(db, 'hostels', hid, 'beds', bedId), {
              hostelId: hid,
              buildingId: input.buildingId,
              roomId,
              roomNumber: cleanRoomNum,
              label,
              status: initialStatus,
              rateMinor: baseRateMinor,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }

          tx.set(summaryRef, {
            hostelId: hid,
            totalRooms: prev.totalRooms + 1,
            totalBeds: prev.totalBeds + cleanBedCount,
            availableBeds:
              prev.availableBeds + (initialStatus === 'available' ? cleanBedCount : 0),
            occupiedBeds: prev.occupiedBeds,
            unavailableBeds:
              prev.unavailableBeds + (initialStatus === 'unavailable' ? cleanBedCount : 0),
            activeStudents: prev.activeStudents,
            updatedAt: serverTimestamp(),
          });

          tx.set(doc(db, 'hostels', hid, 'audit', auditId), {
            actorUid: user.uid,
            hostelId: hid,
            action: 'CREATE_ROOM_WITH_BEDS',
            resourceRef: `rooms/${roomId} (${cleanBedCount} beds)`,
            outcome: 'allowed',
            createdAt: serverTimestamp(),
          });
        });

        await loadHousingData();
        if (onRefreshParent) await onRefreshParent();
        return {
          ok: true,
          message: `Room ${cleanRoomNum} created with ${cleanBedCount} bed(s) at PKR ${cleanRatePkr.toLocaleString('en-PK')}/mo.`,
        };
      } catch (err) {
        if (err instanceof Error && err.message === 'Selected building does not exist.') {
          return { ok: false, message: err.message };
        }
        handleFirestoreError(err, OperationType.WRITE, `hostels/${hid}/rooms/${roomId}`);
      }
    },
    [user, activeHostel, loadHousingData, onRefreshParent],
  );

  const toggleBedMaintenance = useCallback(
    async (bedId: string, nextStatus: 'available' | 'unavailable'): Promise<CommandResult> => {
      if (!user || !activeHostel) return { ok: false, message: 'Sign in first.' };
      const hid = activeHostel.id;
      const bedRef = doc(db, 'hostels', hid, 'beds', bedId);
      const summaryRef = doc(db, 'hostels', hid, 'summaries', 'occupancy');
      const auditRef = doc(db, 'hostels', hid, 'audit', makeId('aud'));

      try {
        const result = await runTransaction(db, async (tx) => {
          const [bedSnap, sumSnap] = await Promise.all([tx.get(bedRef), tx.get(summaryRef)]);
          if (!bedSnap.exists()) return { ok: false, message: 'Bed not found.' };
          const bedData = bedSnap.data() as LiveBed;
          if (bedData.status === 'occupied') {
            return { ok: false, message: 'Occupied beds cannot be put in maintenance before checkout/transfer.' };
          }
          if (bedData.status === nextStatus) {
            return { ok: false, message: `Bed ${bedData.label} is already ${nextStatus}.` };
          }

          const prev = sumSnap.exists()
            ? (sumSnap.data() as LiveOccupancySummary)
            : {
                hostelId: hid,
                totalRooms: rooms.length,
                totalBeds: beds.length,
                availableBeds: beds.filter((b) => b.status === 'available').length,
                occupiedBeds: beds.filter((b) => b.status === 'occupied').length,
                unavailableBeds: beds.filter((b) => b.status === 'unavailable').length,
                activeStudents: occupancyLocks.length,
              };

          const availDelta = nextStatus === 'available' ? 1 : -1;
          const unavailDelta = nextStatus === 'unavailable' ? 1 : -1;

          tx.update(bedRef, {
            status: nextStatus,
            updatedAt: serverTimestamp(),
          });
          tx.set(summaryRef, {
            hostelId: hid,
            totalRooms: prev.totalRooms,
            totalBeds: prev.totalBeds,
            availableBeds: Math.max(0, prev.availableBeds + availDelta),
            occupiedBeds: prev.occupiedBeds,
            unavailableBeds: Math.max(0, prev.unavailableBeds + unavailDelta),
            activeStudents: prev.activeStudents,
            updatedAt: serverTimestamp(),
          });
          tx.set(auditRef, {
            actorUid: user.uid,
            hostelId: hid,
            action: nextStatus === 'unavailable' ? 'BED_MAINTENANCE_ON' : 'BED_MAINTENANCE_OFF',
            resourceRef: `beds/${bedId}`,
            outcome: 'allowed',
            createdAt: serverTimestamp(),
          });
          return {
            ok: true,
            message: `Bed ${bedData.label} marked ${nextStatus}.`,
          };
        });

        if (result.ok) {
          await loadHousingData();
          if (onRefreshParent) await onRefreshParent();
        }
        return result;
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `hostels/${hid}/beds/${bedId}`);
      }
    },
    [user, activeHostel, rooms.length, beds, occupancyLocks.length, loadHousingData, onRefreshParent],
  );

  const updateBedDetails = useCallback(
    async (bedId: string, label: string, ratePkr: number): Promise<CommandResult> => {
      if (!user || !activeHostel) return { ok: false, message: 'Sign in first.' };
      const cleanLabel = label.trim().slice(0, 40);
      const cleanRatePkr = Math.round(ratePkr);
      if (cleanLabel.length < 1) return { ok: false, message: 'Bed label cannot be empty.' };
      if (!Number.isFinite(cleanRatePkr) || cleanRatePkr < 0 || cleanRatePkr > 1000000) {
        return { ok: false, message: 'Bed rate must be between PKR 0 and PKR 1,000,000.' };
      }
      const hid = activeHostel.id;
      try {
        await runTransaction(db, async (tx) => {
          const bedRef = doc(db, 'hostels', hid, 'beds', bedId);
          const bedSnap = await tx.get(bedRef);
          if (!bedSnap.exists()) throw new Error('Bed not found.');
          tx.update(bedRef, {
            label: cleanLabel,
            rateMinor: cleanRatePkr * 100,
            updatedAt: serverTimestamp(),
          });
        });
        await loadHousingData();
        return { ok: true, message: `Updated bed ${cleanLabel} (PKR ${cleanRatePkr.toLocaleString('en-PK')}/mo).` };
      } catch (err) {
        if (err instanceof Error && err.message === 'Bed not found.') {
          return { ok: false, message: err.message };
        }
        handleFirestoreError(err, OperationType.UPDATE, `hostels/${hid}/beds/${bedId}`);
      }
    },
    [user, activeHostel, loadHousingData],
  );

  const assignBed = useCallback(
    async (studentUid: string, bedId: string): Promise<CommandResult> => {
      if (!user || !activeHostel) return { ok: false, message: 'Sign in first.' };
      if (!studentUid || !bedId) return { ok: false, message: 'Select both a verified student and an available bed.' };

      const hid = activeHostel.id;
      const regRef = doc(db, 'hostels', hid, 'registrations', studentUid);
      const lockRef = doc(db, 'hostels', hid, 'occupancyLocks', studentUid);
      const bedRef = doc(db, 'hostels', hid, 'beds', bedId);
      const summaryRef = doc(db, 'hostels', hid, 'summaries', 'occupancy');
      const assignmentId = makeId('asg');
      const assignRef = doc(db, 'hostels', hid, 'assignments', assignmentId);
      const auditRef = doc(db, 'hostels', hid, 'audit', makeId('aud'));

      try {
        const result = await runTransaction(db, async (tx) => {
          const [regSnap, lockSnap, bedSnap, sumSnap] = await Promise.all([
            tx.get(regRef),
            tx.get(lockRef),
            tx.get(bedRef),
            tx.get(summaryRef),
          ]);

          if (!regSnap.exists() || regSnap.data().state !== 'verified') {
            return {
              ok: false,
              message: 'Only verified Phase 2 students can be assigned a bed directly.',
            };
          }
          if (lockSnap.exists()) {
            return {
              ok: false,
              message: 'Student already holds an active bed assignment. Use Transfer Bed instead.',
            };
          }
          if (!bedSnap.exists()) {
            return { ok: false, message: 'Selected bed record no longer exists.' };
          }
          const bedData = bedSnap.data() as LiveBed;
          if (bedData.status !== 'available') {
            return {
              ok: false,
              message: `Conflict blocked: Bed ${bedData.label} is currently ${bedData.status}.`,
            };
          }

          const studentName = String(regSnap.data().displayName || 'Verified Student').slice(0, 100);
          const prev = sumSnap.exists()
            ? (sumSnap.data() as LiveOccupancySummary)
            : {
                hostelId: hid,
                totalRooms: rooms.length,
                totalBeds: beds.length,
                availableBeds: beds.filter((b) => b.status === 'available').length,
                occupiedBeds: beds.filter((b) => b.status === 'occupied').length,
                unavailableBeds: beds.filter((b) => b.status === 'unavailable').length,
                activeStudents: occupancyLocks.length,
              };

          tx.set(assignRef, {
            hostelId: hid,
            studentUid,
            studentDisplayName: studentName,
            buildingId: bedData.buildingId,
            roomId: bedData.roomId,
            roomNumber: bedData.roomNumber,
            bedId,
            bedLabel: bedData.label,
            rateSnapshotMinor: bedData.rateMinor,
            status: 'active',
            actorUid: user.uid,
            startAt: serverTimestamp(),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });

          tx.set(lockRef, {
            hostelId: hid,
            uid: studentUid,
            buildingId: bedData.buildingId,
            roomId: bedData.roomId,
            roomNumber: bedData.roomNumber,
            bedId,
            bedLabel: bedData.label,
            assignmentId,
            rateMinor: bedData.rateMinor,
            updatedAt: serverTimestamp(),
          });

          tx.update(bedRef, {
            status: 'occupied',
            occupantUid: studentUid,
            occupantDisplayName: studentName,
            assignmentId,
            updatedAt: serverTimestamp(),
          });

          tx.set(summaryRef, {
            hostelId: hid,
            totalRooms: prev.totalRooms,
            totalBeds: prev.totalBeds,
            availableBeds: Math.max(0, prev.availableBeds - 1),
            occupiedBeds: prev.occupiedBeds + 1,
            unavailableBeds: prev.unavailableBeds,
            activeStudents: prev.activeStudents + 1,
            updatedAt: serverTimestamp(),
          });

          tx.set(auditRef, {
            actorUid: user.uid,
            hostelId: hid,
            action: 'ASSIGN_BED',
            resourceRef: `${bedData.label} -> ${studentUid}`,
            outcome: 'allowed',
            createdAt: serverTimestamp(),
          });

          return {
            ok: true,
            message: `Assigned ${studentName} to bed ${bedData.label} (Room ${bedData.roomNumber}) atomically.`,
          };
        });

        await loadHousingData();
        if (onRefreshParent) await onRefreshParent();
        return result;
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `hostels/${hid}/beds/${bedId}`);
      }
    },
    [user, activeHostel, rooms.length, beds, occupancyLocks.length, loadHousingData, onRefreshParent],
  );

  const transferBed = useCallback(
    async (studentUid: string, targetBedId: string): Promise<CommandResult> => {
      if (!user || !activeHostel) return { ok: false, message: 'Sign in first.' };
      if (!studentUid || !targetBedId) return { ok: false, message: 'Select a resident and a target available bed.' };

      const hid = activeHostel.id;
      const lockRef = doc(db, 'hostels', hid, 'occupancyLocks', studentUid);
      const targetBedRef = doc(db, 'hostels', hid, 'beds', targetBedId);
      const summaryRef = doc(db, 'hostels', hid, 'summaries', 'occupancy');
      const newAssignmentId = makeId('asg');
      const newAssignRef = doc(db, 'hostels', hid, 'assignments', newAssignmentId);
      const auditRef = doc(db, 'hostels', hid, 'audit', makeId('aud'));

      try {
        const result = await runTransaction(db, async (tx) => {
          const [lockSnap, targetBedSnap, sumSnap] = await Promise.all([
            tx.get(lockRef),
            tx.get(targetBedRef),
            tx.get(summaryRef),
          ]);

          if (!lockSnap.exists()) {
            return { ok: false, message: 'Student has no active occupancy lock to transfer.' };
          }
          const lockData = lockSnap.data() as LiveOccupancyLock;
          if (lockData.bedId === targetBedId) {
            return { ok: false, message: 'Target bed is already assigned to this resident.' };
          }
          if (!targetBedSnap.exists()) {
            return { ok: false, message: 'Target bed not found.' };
          }
          const targetBed = targetBedSnap.data() as LiveBed;
          if (targetBed.status !== 'available') {
            return { ok: false, message: `Target bed ${targetBed.label} is ${targetBed.status}.` };
          }

          const oldBedRef = doc(db, 'hostels', hid, 'beds', lockData.bedId);
          const oldAssignRef = doc(db, 'hostels', hid, 'assignments', lockData.assignmentId);
          const [oldBedSnap, oldAssignSnap] = await Promise.all([
            tx.get(oldBedRef),
            tx.get(oldAssignRef),
          ]);

          if (!oldBedSnap.exists() || !oldAssignSnap.exists()) {
            return { ok: false, message: 'Existing bed or assignment record could not be verified.' };
          }
          const oldAssign = oldAssignSnap.data() as LiveAssignment;
          const studentName = oldAssign.studentDisplayName;

          tx.update(oldAssignRef, {
            status: 'transferred',
            endAt: serverTimestamp(),
            actorUid: user.uid,
            updatedAt: serverTimestamp(),
          });

          tx.update(oldBedRef, {
            status: 'available',
            occupantUid: deleteField(),
            occupantDisplayName: deleteField(),
            assignmentId: deleteField(),
            updatedAt: serverTimestamp(),
          });

          tx.set(newAssignRef, {
            hostelId: hid,
            studentUid,
            studentDisplayName: studentName,
            buildingId: targetBed.buildingId,
            roomId: targetBed.roomId,
            roomNumber: targetBed.roomNumber,
            bedId: targetBedId,
            bedLabel: targetBed.label,
            rateSnapshotMinor: targetBed.rateMinor,
            status: 'active',
            actorUid: user.uid,
            startAt: serverTimestamp(),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });

          tx.update(lockRef, {
            buildingId: targetBed.buildingId,
            roomId: targetBed.roomId,
            roomNumber: targetBed.roomNumber,
            bedId: targetBedId,
            bedLabel: targetBed.label,
            assignmentId: newAssignmentId,
            rateMinor: targetBed.rateMinor,
            updatedAt: serverTimestamp(),
          });

          tx.update(targetBedRef, {
            status: 'occupied',
            occupantUid: studentUid,
            occupantDisplayName: studentName,
            assignmentId: newAssignmentId,
            updatedAt: serverTimestamp(),
          });

          if (sumSnap.exists()) {
            const prev = sumSnap.data() as LiveOccupancySummary;
            tx.set(summaryRef, {
              ...prev,
              hostelId: hid,
              updatedAt: serverTimestamp(),
            });
          }

          tx.set(auditRef, {
            actorUid: user.uid,
            hostelId: hid,
            action: 'TRANSFER_BED',
            resourceRef: `${lockData.bedLabel} -> ${targetBed.label} (${studentUid})`,
            outcome: 'allowed',
            createdAt: serverTimestamp(),
          });

          return {
            ok: true,
            message: `Transferred ${studentName} from ${lockData.bedLabel} to ${targetBed.label}.`,
          };
        });

        await loadHousingData();
        if (onRefreshParent) await onRefreshParent();
        return result;
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `hostels/${hid}/occupancyLocks/${studentUid}`);
      }
    },
    [user, activeHostel, loadHousingData, onRefreshParent],
  );

  const checkoutStudent = useCallback(
    async (studentUid: string): Promise<CommandResult> => {
      if (!user || !activeHostel) return { ok: false, message: 'Sign in first.' };
      const hid = activeHostel.id;
      const lockRef = doc(db, 'hostels', hid, 'occupancyLocks', studentUid);
      const summaryRef = doc(db, 'hostels', hid, 'summaries', 'occupancy');
      const auditRef = doc(db, 'hostels', hid, 'audit', makeId('aud'));

      try {
        const result = await runTransaction(db, async (tx) => {
          const [lockSnap, sumSnap] = await Promise.all([tx.get(lockRef), tx.get(summaryRef)]);
          if (!lockSnap.exists()) {
            return { ok: false, message: 'No active occupancy lock found for this student.' };
          }
          const lockData = lockSnap.data() as LiveOccupancyLock;
          const bedRef = doc(db, 'hostels', hid, 'beds', lockData.bedId);
          const assignRef = doc(db, 'hostels', hid, 'assignments', lockData.assignmentId);
          const [bedSnap, assignSnap] = await Promise.all([tx.get(bedRef), tx.get(assignRef)]);

          if (!bedSnap.exists() || !assignSnap.exists()) {
            return { ok: false, message: 'Bed or active assignment record missing.' };
          }

          const assignData = assignSnap.data() as LiveAssignment;

          tx.update(assignRef, {
            status: 'checked_out',
            endAt: serverTimestamp(),
            actorUid: user.uid,
            updatedAt: serverTimestamp(),
          });

          tx.update(bedRef, {
            status: 'available',
            occupantUid: deleteField(),
            occupantDisplayName: deleteField(),
            assignmentId: deleteField(),
            updatedAt: serverTimestamp(),
          });

          tx.delete(lockRef);

          const prev = sumSnap.exists()
            ? (sumSnap.data() as LiveOccupancySummary)
            : {
                hostelId: hid,
                totalRooms: rooms.length,
                totalBeds: beds.length,
                availableBeds: beds.filter((b) => b.status === 'available').length,
                occupiedBeds: beds.filter((b) => b.status === 'occupied').length,
                unavailableBeds: beds.filter((b) => b.status === 'unavailable').length,
                activeStudents: occupancyLocks.length,
              };

          tx.set(summaryRef, {
            hostelId: hid,
            totalRooms: prev.totalRooms,
            totalBeds: prev.totalBeds,
            availableBeds: prev.availableBeds + 1,
            occupiedBeds: Math.max(0, prev.occupiedBeds - 1),
            unavailableBeds: prev.unavailableBeds,
            activeStudents: Math.max(0, prev.activeStudents - 1),
            updatedAt: serverTimestamp(),
          });

          tx.set(auditRef, {
            actorUid: user.uid,
            hostelId: hid,
            action: 'CHECKOUT_STUDENT',
            resourceRef: `${lockData.bedLabel} (${studentUid})`,
            outcome: 'allowed',
            createdAt: serverTimestamp(),
          });

          return {
            ok: true,
            message: `Checked out ${assignData.studentDisplayName}; bed ${lockData.bedLabel} is now available.`,
          };
        });

        await loadHousingData();
        if (onRefreshParent) await onRefreshParent();
        return result;
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `hostels/${hid}/occupancyLocks/${studentUid}`);
      }
    },
    [user, activeHostel, rooms.length, beds, occupancyLocks.length, loadHousingData, onRefreshParent],
  );

  const reconcileOccupancy = useCallback(async (): Promise<CommandResult> => {
    if (!user || !activeHostel) return { ok: false, message: 'Sign in first.' };
    const hid = activeHostel.id;
    try {
      const [roomSnap, bedSnap, lockSnap, sumSnap] = await Promise.all([
        getDocs(query(collection(db, `hostels/${hid}/rooms`), limit(200))),
        getDocs(query(collection(db, `hostels/${hid}/beds`), limit(400))),
        getDocs(query(collection(db, `hostels/${hid}/occupancyLocks`), limit(300))),
        getDoc(doc(db, 'hostels', hid, 'summaries', 'occupancy')),
      ]);

      const canonicalBeds = bedSnap.docs.map((d) => d.data() as LiveBed);
      const computed: LiveOccupancySummary = {
        hostelId: hid,
        totalRooms: roomSnap.size,
        totalBeds: canonicalBeds.length,
        availableBeds: canonicalBeds.filter((b) => b.status === 'available').length,
        occupiedBeds: canonicalBeds.filter((b) => b.status === 'occupied').length,
        unavailableBeds: canonicalBeds.filter((b) => b.status === 'unavailable').length,
        activeStudents: lockSnap.size,
      };

      const existingSum = sumSnap.exists() ? (sumSnap.data() as LiveOccupancySummary) : null;
      const drifted =
        !existingSum ||
        existingSum.totalRooms !== computed.totalRooms ||
        existingSum.totalBeds !== computed.totalBeds ||
        existingSum.availableBeds !== computed.availableBeds ||
        existingSum.occupiedBeds !== computed.occupiedBeds ||
        existingSum.unavailableBeds !== computed.unavailableBeds ||
        existingSum.activeStudents !== computed.activeStudents;

      if (drifted) {
        await setDoc(doc(db, 'hostels', hid, 'summaries', 'occupancy'), {
          ...computed,
          updatedAt: serverTimestamp(),
        });
      }

      await setDoc(doc(db, 'hostels', hid, 'audit', makeId('aud')), {
        actorUid: user.uid,
        hostelId: hid,
        action: drifted ? 'RECONCILE_OCCUPANCY_FIXED' : 'RECONCILE_OCCUPANCY_OK',
        resourceRef: `summaries/occupancy (${computed.occupiedBeds}/${computed.totalBeds})`,
        outcome: 'allowed',
        createdAt: serverTimestamp(),
      });

      await loadHousingData();
      if (onRefreshParent) await onRefreshParent();
      return {
        ok: true,
        message: drifted
          ? `Reconciled occupancy drift -> ${computed.totalBeds} beds (${computed.availableBeds} available, ${computed.occupiedBeds} occupied, ${computed.unavailableBeds} unavailable).`
          : `Occupancy verified: ${computed.totalBeds} canonical bed(s) match summary counts exactly.`,
      };
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `hostels/${hid}/summaries/occupancy`);
    }
  }, [user, activeHostel, loadHousingData, onRefreshParent]);

  return {
    loadingHousing,
    canReadHousing,
    buildings,
    rooms,
    beds,
    occupancyLocks,
    assignments,
    summary,
    loadHousingData,
    createBuilding,
    createRoomWithBeds,
    toggleBedMaintenance,
    updateBedDetails,
    assignBed,
    transferBed,
    checkoutStudent,
    reconcileOccupancy,
  };
}
