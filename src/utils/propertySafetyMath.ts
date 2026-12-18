export type CheckInStatus = 'confirmed' | 'unknown' | 'overdue' | 'excused_leave';
export type CheckInMethod = 'app_manual' | 'gate_event' | 'one_time_confirm' | 'evaluator';

export interface SceneRoomNode {
  roomId: string;
  meshId: string;
  buildingId: string;
  number: string;
  floor: number;
  occupiedBeds: number;
  availableBeds: number;
  totalBeds: number;
  hasActiveAlert: boolean;
  activeAlertCount: number;
}

export interface RoomIndicatorEntry {
  activeCount: number;
  hasComplaint: boolean;
  hasSuggestion: boolean;
  hasOtherRequest: boolean;
}

export interface SafetyWindowInput {
  id: string;
  cutoffTimeLocal: string; // HH:MM
  graceMinutes: number;
  active: boolean;
}

export interface SafetyConsentRecord {
  studentUid: string;
  optedIn: boolean;
  allowOneTimeConfirm: boolean;
  consentVersion: string;
  expiresAtIso: string; // YYYY-MM-DD
}

export interface ExistingCheckInState {
  id: string;
  studentUid: string;
  windowId: string;
  localDate: string;
  status: CheckInStatus;
  reminderTriggered: boolean;
}

const RESERVED_PII_TOKENS = ['cnic', 'phone', 'guardian', 'email', 'password', 'gps_lat', 'gps_lng'];

export function buildCanonicalMeshId(roomId: string): string {
  return `mesh_room_${roomId}`;
}

export function validateMeshToRoomMap(
  meshToRoomMap: Record<string, string>,
  canonicalRoomIds: string[],
): { ok: true } | { ok: false; reason: string } {
  const validSet = new Set(canonicalRoomIds);
  for (const [meshId, roomId] of Object.entries(meshToRoomMap)) {
    const lowerMesh = meshId.toLowerCase();
    const lowerRoom = String(roomId).toLowerCase();
    if (
      RESERVED_PII_TOKENS.some((tok) => lowerMesh.includes(tok) || lowerRoom.includes(tok))
    ) {
      return { ok: false, reason: `Unsafe PII token in mesh mapping (${meshId})` };
    }
    if (!validSet.has(roomId)) {
      return { ok: false, reason: `Dangling roomId "${roomId}" not found in canonical hostel rooms` };
    }
  }
  return { ok: true };
}

export function sanitizeSceneRoomsPayload(input: {
  rooms: Array<{ id: string; buildingId: string; number: string; floor: number }>;
  beds: Array<{ roomId: string; status: string }>;
  indicatorsByRoom: Record<string, RoomIndicatorEntry>;
  meshToRoomMap?: Record<string, string>;
  includeAdminAlerts: boolean;
}): SceneRoomNode[] {
  const reverseMeshLookup = new Map<string, string>();
  if (input.meshToRoomMap) {
    for (const [meshId, roomId] of Object.entries(input.meshToRoomMap)) {
      if (!reverseMeshLookup.has(roomId)) {
        reverseMeshLookup.set(roomId, meshId);
      }
    }
  }

  return input.rooms.map((r) => {
    const roomBeds = input.beds.filter((b) => b.roomId === r.id);
    const occupiedBeds = roomBeds.filter((b) => b.status === 'occupied').length;
    const availableBeds = roomBeds.filter((b) => b.status === 'available').length;
    const indicator = input.indicatorsByRoom[r.id];
    const activeAlertCount = input.includeAdminAlerts ? (indicator?.activeCount ?? 0) : 0;

    return {
      roomId: r.id,
      meshId: reverseMeshLookup.get(r.id) ?? buildCanonicalMeshId(r.id),
      buildingId: r.buildingId,
      number: r.number,
      floor: r.floor,
      occupiedBeds,
      availableBeds,
      totalBeds: roomBeds.length,
      hasActiveAlert: input.includeAdminAlerts && activeAlertCount > 0,
      activeAlertCount,
    };
  });
}

export function detectWebGlSupport(): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    return Boolean(gl);
  } catch {
    return false;
  }
}

export function buildDeterministicCheckInId(
  studentUid: string,
  localDate: string,
  windowId: string,
): string {
  return `chk_${studentUid}_${localDate}_${windowId}`;
}

export function isSafetyConsentValid(
  consent: SafetyConsentRecord | null | undefined,
  todayIso: string,
): boolean {
  if (!consent || !consent.optedIn) return false;
  return consent.expiresAtIso >= todayIso;
}

export function hasApprovedLeaveForDate(
  requests: Array<{ studentUid: string; type: string; status: string }>,
  studentUid: string,
): boolean {
  return requests.some(
    (r) => r.studentUid === studentUid && r.type === 'leave' && r.status === 'approved',
  );
}

export function evaluateCheckInWindowDecision(input: {
  studentUid: string;
  studentDisplayName: string;
  window: SafetyWindowInput;
  localDate: string;
  currentTimeLocalHHMM: string;
  consent: SafetyConsentRecord | null | undefined;
  approvedLeavePresent: boolean;
  networkOrSensorUnavailable?: boolean;
  existingCheckIn?: ExistingCheckInState | null;
}): {
  eventId: string;
  status: CheckInStatus;
  shouldEmitNewReminder: boolean;
  note: string;
} {
  const eventId = buildDeterministicCheckInId(input.studentUid, input.localDate, input.window.id);

  if (input.existingCheckIn?.status === 'confirmed') {
    return {
      eventId,
      status: 'confirmed',
      shouldEmitNewReminder: false,
      note: 'Already confirmed by resident or gate check-in.',
    };
  }

  if (!isSafetyConsentValid(input.consent, input.localDate)) {
    return {
      eventId,
      status: 'unknown',
      shouldEmitNewReminder: false,
      note: 'Opt-in consent missing or expired; status remains unknown without penalty.',
    };
  }

  if (input.approvedLeavePresent) {
    return {
      eventId,
      status: 'excused_leave',
      shouldEmitNewReminder: false,
      note: 'Approved leave suppresses curfew reminder.',
    };
  }

  if (input.networkOrSensorUnavailable) {
    return {
      eventId,
      status: 'unknown',
      shouldEmitNewReminder: false,
      note: 'Network or location unavailable — marked unknown, never penalized as absent.',
    };
  }

  const [cutH, cutM] = input.window.cutoffTimeLocal.split(':').map(Number);
  const [curH, curM] = input.currentTimeLocalHHMM.split(':').map(Number);
  const graceEndMinutes = cutH * 60 + cutM + Math.max(0, input.window.graceMinutes);
  const currentMinutes = curH * 60 + curM;

  if (currentMinutes <= graceEndMinutes) {
    return {
      eventId,
      status: 'unknown',
      shouldEmitNewReminder: false,
      note: 'Within check-in grace window.',
    };
  }

  const alreadyReminded = Boolean(input.existingCheckIn?.reminderTriggered);
  return {
    eventId,
    status: 'overdue',
    shouldEmitNewReminder: !alreadyReminded,
    note: alreadyReminded
      ? 'Neutral safety reminder already logged for this window (duplicate suppressed).'
      : 'No check-in received past grace time; neutral safety staff follow-up queued.',
  };
}
