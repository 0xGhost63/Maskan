import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeRoomRequestIndicators,
  computeSlaTargets,
  evaluateSlaStatus,
  isAnnouncementVisibleToMember,
  validateRequestTransition,
} from '../src/utils/requestMath.ts';

test('validateRequestTransition enforces permission vs service lifecycles and student cancel/reopen', () => {
  // Permission request (leave/guest) cannot be assigned to staff; approves cleanly
  assert.equal(
    validateRequestTransition({
      type: 'leave',
      fromStatus: 'submitted',
      toStatus: 'assigned',
      confidential: false,
      actorKind: 'manager',
      isStudentOwner: false,
      isAssignedStaff: false,
      isAccusedActor: false,
      hasAssignee: true,
    }).ok,
    false,
  );

  assert.equal(
    validateRequestTransition({
      type: 'guest',
      fromStatus: 'in_review',
      toStatus: 'approved',
      confidential: false,
      actorKind: 'manager',
      isStudentOwner: false,
      isAssignedStaff: false,
      isAccusedActor: false,
    }).ok,
    true,
  );

  // Student can cancel before decision, not after approval
  assert.equal(
    validateRequestTransition({
      type: 'leave',
      fromStatus: 'submitted',
      toStatus: 'cancelled',
      confidential: false,
      actorKind: 'student',
      isStudentOwner: true,
      isAssignedStaff: false,
      isAccusedActor: false,
    }).ok,
    true,
  );
  assert.equal(
    validateRequestTransition({
      type: 'leave',
      fromStatus: 'approved',
      toStatus: 'cancelled',
      confidential: false,
      actorKind: 'student',
      isStudentOwner: true,
      isAssignedStaff: false,
      isAccusedActor: false,
    }).ok,
    false,
  );

  // Student can reopen a resolved complaint
  assert.equal(
    validateRequestTransition({
      type: 'complaint',
      fromStatus: 'resolved',
      toStatus: 'in_review',
      confidential: false,
      actorKind: 'student',
      isStudentOwner: true,
      isAssignedStaff: false,
      isAccusedActor: false,
    }).ok,
    true,
  );
});

test('confidential staff_complaint blocks assignment to staff and blocks accused actor', () => {
  assert.equal(
    validateRequestTransition({
      type: 'staff_complaint',
      fromStatus: 'in_review',
      toStatus: 'assigned',
      confidential: true,
      actorKind: 'manager',
      isStudentOwner: false,
      isAssignedStaff: false,
      isAccusedActor: false,
      hasAssignee: true,
    }).ok,
    false,
  );

  // Accused manager is blocked
  assert.equal(
    validateRequestTransition({
      type: 'staff_complaint',
      fromStatus: 'submitted',
      toStatus: 'resolved',
      confidential: true,
      actorKind: 'manager',
      isStudentOwner: false,
      isAssignedStaff: false,
      isAccusedActor: true,
    }).ok,
    false,
  );

  // Hostel owner can resolve confidential staff complaint
  assert.equal(
    validateRequestTransition({
      type: 'staff_complaint',
      fromStatus: 'in_review',
      toStatus: 'resolved',
      confidential: true,
      actorKind: 'owner',
      isStudentOwner: false,
      isAssignedStaff: false,
      isAccusedActor: false,
    }).ok,
    true,
  );
});

test('evaluateSlaStatus detects 24h ack and 72h resolve SLA breaches', () => {
  const start = new Date('2026-12-17T00:00:00Z');
  const sla = computeSlaTargets(start);
  assert.equal(sla.slaAckDueAtIso, '2026-12-18T00:00:00.000Z');
  assert.equal(sla.slaResolveDueAtIso, '2026-12-20T00:00:00.000Z');

  assert.equal(
    evaluateSlaStatus({ status: 'submitted', ...sla }, '2026-12-17T12:00:00Z'),
    'on_track',
  );
  assert.equal(
    evaluateSlaStatus({ status: 'submitted', ...sla }, '2026-12-18T01:00:00Z'),
    'ack_overdue',
  );
  assert.equal(
    evaluateSlaStatus({ status: 'in_review', ...sla }, '2026-12-20T01:00:00Z'),
    'resolve_overdue',
  );
  assert.equal(
    evaluateSlaStatus({ status: 'resolved', ...sla }, '2026-12-25T00:00:00Z'),
    'completed',
  );
});

test('computeRoomRequestIndicators excludes confidential complaints and closed tickets', () => {
  const res = computeRoomRequestIndicators([
    { roomId: 'rm_101', type: 'complaint', status: 'submitted', confidential: false },
    { roomId: 'rm_101', type: 'cleaning', status: 'assigned', confidential: false },
    { roomId: 'rm_101', type: 'staff_complaint', status: 'submitted', confidential: true },
    { roomId: 'rm_102', type: 'suggestion', status: 'resolved', confidential: false },
  ]);

  assert.equal(res.totalOpen, 2);
  assert.equal(res.rooms['rm_101'].openCount, 2);
  assert.equal(res.rooms['rm_101'].complaintCount, 1);
  assert.equal(res.rooms['rm_101'].cleaningCount, 1);
  assert.equal(res.rooms['rm_101'].blinkAlert, true);
  assert.equal(res.rooms['rm_102'], undefined);
});

test('isAnnouncementVisibleToMember filters by room, staff role, and active date range', () => {
  const roomNotice = {
    audience: 'room' as const,
    targetRoomId: 'rm_101',
    effectiveDate: '2026-12-15',
    expiresDate: '2026-12-20',
  };
  assert.equal(
    isAnnouncementVisibleToMember({
      ...roomNotice,
      todayIso: '2026-12-17',
      isReviewerOrOwner: false,
      isStaff: false,
      studentRoomId: 'rm_101',
    }),
    true,
  );
  assert.equal(
    isAnnouncementVisibleToMember({
      ...roomNotice,
      todayIso: '2026-12-17',
      isReviewerOrOwner: false,
      isStaff: false,
      studentRoomId: 'rm_102',
    }),
    false,
  );
  assert.equal(
    isAnnouncementVisibleToMember({
      ...roomNotice,
      todayIso: '2026-12-21',
      isReviewerOrOwner: false,
      isStaff: false,
      studentRoomId: 'rm_101',
    }),
    false,
  );
});
