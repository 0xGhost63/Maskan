import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCanonicalMeshId,
  buildDeterministicCheckInId,
  evaluateCheckInWindowDecision,
  isSafetyConsentValid,
  sanitizeSceneRoomsPayload,
  validateMeshToRoomMap,
} from '../src/utils/propertySafetyMath.ts';

test('validateMeshToRoomMap rejects dangling room IDs and PII tokens', () => {
  const ok = validateMeshToRoomMap(
    { mesh_room_r101: 'r101', mesh_room_r102: 'r102' },
    ['r101', 'r102'],
  );
  assert.equal(ok.ok, true);

  const dangling = validateMeshToRoomMap({ mesh_room_bad: 'r999' }, ['r101', 'r102']);
  assert.equal(dangling.ok, false);

  const pii = validateMeshToRoomMap({ student_cnic_mesh: 'r101' }, ['r101']);
  assert.equal(pii.ok, false);
});

test('sanitizeSceneRoomsPayload includes blinking alert counts for admin and strips alerts/PII for students', () => {
  const rooms = [
    { id: 'r101', buildingId: 'b1', number: '101', floor: 1 },
    { id: 'r102', buildingId: 'b1', number: '102', floor: 1 },
  ];
  const beds = [
    { roomId: 'r101', status: 'occupied' },
    { roomId: 'r101', status: 'available' },
    { roomId: 'r102', status: 'available' },
  ];
  const indicators = {
    r101: { activeCount: 2, hasComplaint: true, hasSuggestion: false, hasOtherRequest: false },
  };

  const adminScene = sanitizeSceneRoomsPayload({
    rooms,
    beds,
    indicatorsByRoom: indicators,
    includeAdminAlerts: true,
  });
  assert.equal(adminScene[0].meshId, buildCanonicalMeshId('r101'));
  assert.equal(adminScene[0].hasActiveAlert, true);
  assert.equal(adminScene[0].activeAlertCount, 2);
  assert.equal(adminScene[1].hasActiveAlert, false);

  const studentScene = sanitizeSceneRoomsPayload({
    rooms,
    beds,
    indicatorsByRoom: indicators,
    includeAdminAlerts: false,
  });
  assert.equal(studentScene[0].hasActiveAlert, false);
  assert.equal(studentScene[0].activeAlertCount, 0);
  assert.equal(JSON.stringify(studentScene).includes('Complaint'), false);
});

test('evaluateCheckInWindowDecision enforces consent expiry, leave suppression, offline uncertainty, and dedup reminders', () => {
  const windowCfg = { id: 'win_curfew', cutoffTimeLocal: '22:30', graceMinutes: 30, active: true };
  const validConsent = {
    studentUid: 'stu_1',
    optedIn: true,
    allowOneTimeConfirm: true,
    consentVersion: 'safety-v1',
    expiresAtIso: '2026-12-31',
  };

  // Expired consent -> unknown, no reminder
  assert.equal(isSafetyConsentValid({ ...validConsent, expiresAtIso: '2026-12-01' }, '2026-12-18'), false);
  const expiredRes = evaluateCheckInWindowDecision({
    studentUid: 'stu_1',
    studentDisplayName: 'Hamza',
    window: windowCfg,
    localDate: '2026-12-18',
    currentTimeLocalHHMM: '23:30',
    consent: { ...validConsent, expiresAtIso: '2026-12-01' },
    approvedLeavePresent: false,
  });
  assert.equal(expiredRes.status, 'unknown');
  assert.equal(expiredRes.shouldEmitNewReminder, false);

  // Approved leave suppresses reminder
  const leaveRes = evaluateCheckInWindowDecision({
    studentUid: 'stu_1',
    studentDisplayName: 'Hamza',
    window: windowCfg,
    localDate: '2026-12-18',
    currentTimeLocalHHMM: '23:30',
    consent: validConsent,
    approvedLeavePresent: true,
  });
  assert.equal(leaveRes.status, 'excused_leave');
  assert.equal(leaveRes.shouldEmitNewReminder, false);

  // Offline / GPS failure resolves to unknown, never penalized
  const offlineRes = evaluateCheckInWindowDecision({
    studentUid: 'stu_1',
    studentDisplayName: 'Hamza',
    window: windowCfg,
    localDate: '2026-12-18',
    currentTimeLocalHHMM: '23:30',
    consent: validConsent,
    approvedLeavePresent: false,
    networkOrSensorUnavailable: true,
  });
  assert.equal(offlineRes.status, 'unknown');
  assert.equal(offlineRes.shouldEmitNewReminder, false);

  // Overdue past grace emits reminder once; duplicate scheduler run suppresses duplicate reminder
  const firstRun = evaluateCheckInWindowDecision({
    studentUid: 'stu_1',
    studentDisplayName: 'Hamza',
    window: windowCfg,
    localDate: '2026-12-18',
    currentTimeLocalHHMM: '23:15',
    consent: validConsent,
    approvedLeavePresent: false,
  });
  assert.equal(firstRun.status, 'overdue');
  assert.equal(firstRun.shouldEmitNewReminder, true);
  assert.equal(firstRun.eventId, buildDeterministicCheckInId('stu_1', '2026-12-18', 'win_curfew'));

  const secondRun = evaluateCheckInWindowDecision({
    studentUid: 'stu_1',
    studentDisplayName: 'Hamza',
    window: windowCfg,
    localDate: '2026-12-18',
    currentTimeLocalHHMM: '23:25',
    consent: validConsent,
    approvedLeavePresent: false,
    existingCheckIn: {
      id: firstRun.eventId,
      studentUid: 'stu_1',
      windowId: 'win_curfew',
      localDate: '2026-12-18',
      status: 'overdue',
      reminderTriggered: true,
    },
  });
  assert.equal(secondRun.status, 'overdue');
  assert.equal(secondRun.shouldEmitNewReminder, false);
});
