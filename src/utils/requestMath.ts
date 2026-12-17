export type Phase6RequestType =
  | 'leave'
  | 'guest'
  | 'complaint'
  | 'staff_complaint'
  | 'suggestion'
  | 'cleaning'
  | 'query';

export type Phase6RequestStatus =
  | 'submitted'
  | 'in_review'
  | 'assigned'
  | 'approved'
  | 'rejected'
  | 'resolved'
  | 'closed'
  | 'cancelled';

export function isPermissionRequestType(type: Phase6RequestType): boolean {
  return type === 'leave' || type === 'guest';
}

export function isRoomLinkedRequestType(type: Phase6RequestType): boolean {
  return type === 'complaint' || type === 'suggestion' || type === 'cleaning';
}

export function computeSlaTargets(now: Date = new Date()): {
  slaAckDueAtIso: string;
  slaResolveDueAtIso: string;
} {
  return {
    slaAckDueAtIso: new Date(now.getTime() + 24 * 3600000).toISOString(),
    slaResolveDueAtIso: new Date(now.getTime() + 72 * 3600000).toISOString(),
  };
}

export function evaluateSlaStatus(
  req: { status: Phase6RequestStatus; slaAckDueAtIso: string; slaResolveDueAtIso: string },
  nowIso: string = new Date().toISOString(),
): 'on_track' | 'ack_overdue' | 'resolve_overdue' | 'completed' {
  if (
    req.status === 'approved' ||
    req.status === 'rejected' ||
    req.status === 'resolved' ||
    req.status === 'closed' ||
    req.status === 'cancelled'
  ) {
    return 'completed';
  }
  if (req.status === 'submitted' && nowIso > req.slaAckDueAtIso) {
    return 'ack_overdue';
  }
  if (nowIso > req.slaResolveDueAtIso) {
    return 'resolve_overdue';
  }
  return 'on_track';
}

export function validateRequestTransition(input: {
  type: Phase6RequestType;
  fromStatus: Phase6RequestStatus;
  toStatus: Phase6RequestStatus;
  confidential: boolean;
  actorKind: 'owner' | 'manager' | 'staff' | 'student';
  isStudentOwner: boolean;
  isAssignedStaff: boolean;
  isAccusedActor: boolean;
  hasAssignee?: boolean;
}): { ok: boolean; reason?: string } {
  if (input.isAccusedActor && input.actorKind !== 'owner') {
    return {
      ok: false,
      reason: 'Confidentiality guard: accused staff/manager cannot view or transition complaints against themselves.',
    };
  }

  if (input.toStatus === 'cancelled') {
    if (!input.isStudentOwner) {
      return { ok: false, reason: 'Only the requesting student can cancel before a decision.' };
    }
    if (input.fromStatus !== 'submitted' && input.fromStatus !== 'in_review') {
      return { ok: false, reason: `Cannot cancel request once status is ${input.fromStatus}.` };
    }
    return { ok: true };
  }

  // Student reopen on service/complaint tickets
  if (input.isStudentOwner && input.actorKind === 'student') {
    if (
      !isPermissionRequestType(input.type) &&
      (input.fromStatus === 'resolved' || input.fromStatus === 'closed') &&
      input.toStatus === 'in_review'
    ) {
      return { ok: true };
    }
    return { ok: false, reason: 'Students cannot perform staff/reviewer status transitions.' };
  }

  // Assigned staff can only resolve non-confidential assigned tasks
  if (input.actorKind === 'staff') {
    if (input.confidential || input.type === 'staff_complaint') {
      return { ok: false, reason: 'Confidential staff complaints cannot be routed to staff.' };
    }
    if (!input.isAssignedStaff) {
      return { ok: false, reason: 'Staff can only transition requests explicitly assigned to them.' };
    }
    if (input.fromStatus === 'assigned' && input.toStatus === 'resolved') {
      return { ok: true };
    }
    return { ok: false, reason: 'Assigned staff may only mark assigned tasks as resolved.' };
  }

  // Owner / Manager workflows
  if (isPermissionRequestType(input.type)) {
    const allowed: Record<string, Phase6RequestStatus[]> = {
      submitted: ['in_review', 'approved', 'rejected'],
      in_review: ['approved', 'rejected'],
    };
    if (!(allowed[input.fromStatus] || []).includes(input.toStatus)) {
      return {
        ok: false,
        reason: `Invalid permission transition ${input.fromStatus} -> ${input.toStatus}.`,
      };
    }
    return { ok: true };
  }

  if (input.toStatus === 'assigned') {
    if (input.confidential || input.type === 'staff_complaint') {
      return {
        ok: false,
        reason: 'Confidential staff complaints are restricted to owner/manager and cannot be assigned to staff.',
      };
    }
    if (!input.hasAssignee) {
      return { ok: false, reason: 'Select a staff member to assign this task.' };
    }
  }

  const serviceAllowed: Record<string, Phase6RequestStatus[]> = {
    submitted: ['in_review', 'assigned', 'resolved', 'closed'],
    in_review: ['assigned', 'resolved', 'closed'],
    assigned: ['in_review', 'resolved', 'closed'],
    resolved: ['closed', 'in_review'],
    closed: ['in_review'],
  };

  if (!(serviceAllowed[input.fromStatus] || []).includes(input.toStatus)) {
    return {
      ok: false,
      reason: `Invalid workflow transition ${input.fromStatus} -> ${input.toStatus}.`,
    };
  }
  return { ok: true };
}

export interface RoomIndicatorSummary {
  roomId: string;
  openCount: number;
  complaintCount: number;
  suggestionCount: number;
  cleaningCount: number;
  blinkAlert: boolean;
}

export function computeRoomRequestIndicators(
  requests: {
    roomId?: string;
    type: Phase6RequestType;
    status: Phase6RequestStatus;
    confidential: boolean;
  }[],
): { rooms: Record<string, RoomIndicatorSummary>; totalOpen: number } {
  const rooms: Record<string, RoomIndicatorSummary> = {};
  let totalOpen = 0;

  for (const r of requests) {
    if (r.confidential || !r.roomId) continue;
    if (r.status !== 'submitted' && r.status !== 'in_review' && r.status !== 'assigned') continue;

    if (!rooms[r.roomId]) {
      rooms[r.roomId] = {
        roomId: r.roomId,
        openCount: 0,
        complaintCount: 0,
        suggestionCount: 0,
        cleaningCount: 0,
        blinkAlert: false,
      };
    }
    const bucket = rooms[r.roomId];
    bucket.openCount += 1;
    if (r.type === 'complaint') bucket.complaintCount += 1;
    if (r.type === 'suggestion') bucket.suggestionCount += 1;
    if (r.type === 'cleaning') bucket.cleaningCount += 1;
    bucket.blinkAlert = bucket.openCount > 0;
    totalOpen += 1;
  }

  return { rooms, totalOpen };
}

export function isAnnouncementVisibleToMember(input: {
  audience: 'all' | 'room' | 'staff';
  targetRoomId?: string;
  effectiveDate: string;
  expiresDate: string;
  todayIso: string;
  isReviewerOrOwner: boolean;
  isStaff: boolean;
  studentRoomId?: string;
}): boolean {
  if (input.isReviewerOrOwner) return true;
  if (input.todayIso < input.effectiveDate || input.todayIso > input.expiresDate) return false;
  if (input.audience === 'all') return true;
  if (input.audience === 'staff') return input.isStaff;
  if (input.audience === 'room') {
    return Boolean(input.studentRoomId && input.targetRoomId === input.studentRoomId);
  }
  return false;
}
