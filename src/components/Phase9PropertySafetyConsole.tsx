import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Box,
  CheckCircle2,
  Clock,
  ShieldCheck,
  Trash2,
  Upload,
  WifiOff,
} from 'lucide-react';
import { Button } from '@/components/ui/liquid-glass-button';
import { CommandResult } from '../hooks/useMaskanStore';
import { usePhase1Firebase } from '../hooks/usePhase1Firebase';
import { usePhase3Housing } from '../hooks/usePhase3Housing';
import { usePhase6Requests } from '../hooks/usePhase6Requests';
import { usePhase9PropertySafety } from '../hooks/usePhase9PropertySafety';
import { getTodayKarachiIso } from '../utils/billingMath';
import {
  isSafetyConsentValid,
  RoomIndicatorEntry,
  sanitizeSceneRoomsPayload,
} from '../utils/propertySafetyMath';
import { Hostel3DViewport } from './Hostel3DViewport';

interface Phase9PropertySafetyConsoleProps {
  mode: 'property' | 'safety';
  isDark?: boolean;
  fb: ReturnType<typeof usePhase1Firebase>;
  housing: ReturnType<typeof usePhase3Housing>;
  reqStore: ReturnType<typeof usePhase6Requests>;
  propSafety: ReturnType<typeof usePhase9PropertySafety>;
  onNotify: (res: CommandResult) => void;
  onGoToSetup: () => void;
}

export const Phase9PropertySafetyConsole: React.FC<Phase9PropertySafetyConsoleProps> = ({
  mode,
  isDark = false,
  fb,
  housing,
  reqStore,
  propSafety,
  onNotify,
  onGoToSetup,
}) => {
  const [selectedRoomId, setSelectedRoomId] = useState<string | null>(null);
  const [assetTitle, setAssetTitle] = useState('Main Building Whole-Hostel 3D View');
  const [assetType, setAssetType] = useState<
    'whole_hostel_photo' | 'building_photo' | 'room_photo' | 'gltf_scene' | 'parametric_layout'
  >('parametric_layout');
  const [storagePathInput, setStoragePathInput] = useState('');
  const [pubState, setPubState] = useState<'published' | 'draft'>('published');

  const [winTitle, setWinTitle] = useState('Night Curfew Check-In');
  const [winCutoff, setWinCutoff] = useState('22:30');
  const [winGrace, setWinGrace] = useState('30');
  const [evalTime, setEvalTime] = useState('23:15');
  const [evalOffline, setEvalOffline] = useState(false);
  const [consentExpiry, setConsentExpiry] = useState(() => {
    const dt = new Date(`${getTodayKarachiIso()}T00:00:00Z`);
    dt.setUTCDate(dt.getUTCDate() + 30);
    return dt.toISOString().slice(0, 10);
  });
  const [allowOneTime, setAllowOneTime] = useState(false);
  const [checkInNote, setCheckInNote] = useState('');
  const [busy, setBusy] = useState(false);

  const isAdminViewer = fb.canReviewActiveHostel || fb.isPlatformAdmin;

  const indicatorsByRoom = useMemo<Record<string, RoomIndicatorEntry>>(() => {
    if (!isAdminViewer) return {};
    if (reqStore.roomIndicators?.rooms) {
      const mapped: Record<string, RoomIndicatorEntry> = {};
      for (const [roomId, item] of Object.entries(reqStore.roomIndicators.rooms)) {
        mapped[roomId] = {
          activeCount: item.openCount,
          hasComplaint: item.complaintCount > 0,
          hasSuggestion: item.suggestionCount > 0,
          hasOtherRequest: item.cleaningCount > 0 || item.openCount > item.complaintCount + item.suggestionCount,
        };
      }
      return mapped;
    }
    const derived: Record<string, RoomIndicatorEntry> = {};
    for (const r of reqStore.requests) {
      if (!r.roomId || r.confidential) continue;
      if (r.status === 'submitted' || r.status === 'in_review' || r.status === 'assigned') {
        const cur = derived[r.roomId] ?? {
          activeCount: 0,
          hasComplaint: false,
          hasSuggestion: false,
          hasOtherRequest: false,
        };
        cur.activeCount += 1;
        if (r.type === 'complaint') cur.hasComplaint = true;
        else if (r.type === 'suggestion') cur.hasSuggestion = true;
        else cur.hasOtherRequest = true;
        derived[r.roomId] = cur;
      }
    }
    return derived;
  }, [isAdminViewer, reqStore.roomIndicators, reqStore.requests]);

  const activeLayoutAsset = useMemo(
    () => propSafety.propertyAssets.find((a) => a.publicationState === 'published') ?? propSafety.propertyAssets[0],
    [propSafety.propertyAssets],
  );

  const sceneRooms = useMemo(
    () =>
      sanitizeSceneRoomsPayload({
        rooms: housing.rooms,
        beds: housing.beds,
        indicatorsByRoom,
        meshToRoomMap: activeLayoutAsset?.meshToRoomMap,
        includeAdminAlerts: isAdminViewer,
      }),
    [housing.rooms, housing.beds, indicatorsByRoom, activeLayoutAsset, isAdminViewer],
  );

  const selectedRoomRequests = useMemo(() => {
    if (!selectedRoomId || !isAdminViewer) return [];
    return reqStore.requests.filter(
      (r) =>
        r.roomId === selectedRoomId &&
        (r.status === 'submitted' || r.status === 'in_review' || r.status === 'assigned'),
    );
  }, [selectedRoomId, isAdminViewer, reqStore.requests]);

  const runAction = async (fn: () => Promise<CommandResult>) => {
    setBusy(true);
    try {
      const res = await fn();
      onNotify(res);
    } catch (err) {
      onNotify({ ok: false, message: err instanceof Error ? err.message : 'Operation failed.' });
    } finally {
      setBusy(false);
    }
  };

  if (!fb.activeHostel) {
    return (
      <div className="space-y-4 rounded-xl border border-border bg-card/85 p-6 text-sm backdrop-blur-sm">
        <div className="font-bold text-foreground">No Active Hostel Selected</div>
        <p className="text-xs text-muted-foreground">
          Create or join a hostel in Setup before using 3D Property Visualization or Voluntary Safety Check-Ins.
        </p>
        <Button variant="cool" size="sm" onClick={onGoToSetup}>
          Go to Hostel Setup
        </Button>
      </div>
    );
  }

  if (mode === 'property') {
    const selectedRoom = sceneRooms.find((r) => r.roomId === selectedRoomId);
    const totalAlertRooms = sceneRooms.filter((r) => r.hasActiveAlert).length;

    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card/85 p-4 backdrop-blur-sm">
          <div className="flex items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Box className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-bold tracking-tight text-foreground">
                Whole-Hostel Interactive 3D Property View
              </h3>
              <p className="text-xs text-muted-foreground">
                {isAdminViewer
                  ? `Sanitized mesh-to-room map with blinking indicators on ${totalAlertRooms} room(s) needing attention. Click any room to inspect.`
                  : 'General published property overview and room bed counts (private complaints and personal locations stay hidden).'}
              </p>
            </div>
          </div>
          {isAdminViewer && (
            <Button
              variant="outline"
              size="sm"
              disabled={busy}
              onClick={() => void runAction(() => reqStore.reconcileRoomIndicators())}
            >
              Sync Room Indicators
            </Button>
          )}
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          <div className="rounded-xl border border-border bg-card/85 p-5 backdrop-blur-sm lg:col-span-2">
            <Hostel3DViewport
              rooms={sceneRooms}
              selectedRoomId={selectedRoomId}
              includeAdminAlerts={isAdminViewer}
              isDark={isDark}
              onSelectRoom={setSelectedRoomId}
            />
          </div>

          <div className="space-y-4 rounded-xl border border-border bg-card/85 p-5 backdrop-blur-sm">
            <h3 className="text-base font-bold tracking-tight text-foreground">Room Inspector</h3>
            {!selectedRoom ? (
              <p className="text-xs text-muted-foreground">
                Click any room mesh in the 3D viewport (or 2D fallback card) to inspect bed capacity
                {isAdminViewer ? ' and active room-linked complaints, suggestions, or requests.' : '.'}
              </p>
            ) : (
              <div className="space-y-3 text-xs">
                <div className="rounded-lg border border-border bg-muted/45 p-3">
                  <div className="flex items-center justify-between font-bold text-foreground">
                    <span>Room {selectedRoom.number} (Floor {selectedRoom.floor})</span>
                    <span className="font-mono text-[11px] text-muted-foreground">{selectedRoom.meshId}</span>
                  </div>
                  <div className="mt-1 text-muted-foreground">
                    Occupancy: {selectedRoom.occupiedBeds} occupied · {selectedRoom.availableBeds} free of{' '}
                    {selectedRoom.totalBeds} bed(s)
                  </div>
                </div>

                {isAdminViewer ? (
                  <div className="space-y-2">
                    <div className="font-semibold uppercase tracking-wide text-[11px] text-muted-foreground">
                      Active Room Requests &amp; Complaints ({selectedRoomRequests.length})
                    </div>
                    {selectedRoomRequests.length === 0 ? (
                      <p className="rounded-lg border border-border bg-muted/35 p-3 text-muted-foreground">
                        No open complaints, suggestions, or requests on this room.
                      </p>
                    ) : (
                      selectedRoomRequests.map((req) => (
                        <div key={req.id} className="space-y-2 rounded-lg border border-border bg-muted/35 p-3">
                          <div className="flex items-center justify-between font-semibold text-foreground">
                            <span className="uppercase text-rose-600 dark:text-rose-400">
                              {req.type.replace('_', ' ')}
                            </span>
                            <span className="rounded bg-secondary px-1.5 py-0.5 text-[10px]">
                              {req.status}
                            </span>
                          </div>
                          <div className="font-medium text-foreground">{req.title}</div>
                          <div className="text-muted-foreground">{req.details}</div>
                          {req.confidential && (
                            <div className="inline-flex items-center gap-1 font-medium text-amber-600 dark:text-amber-400">
                              <AlertCircle className="h-3 w-3" /> Confidential scope protected
                            </div>
                          )}
                          <div className="flex gap-1.5 pt-1">
                            {req.status === 'submitted' && (
                              <Button
                                variant="outline"
                                size="sm"
                                disabled={busy}
                                onClick={() =>
                                  void runAction(() =>
                                    reqStore.transitionRequest({
                                      requestId: req.id,
                                      expectedVersion: req.version,
                                      toStatus: 'in_review',
                                      reason: 'Picked up from 3D Room Inspector',
                                    }),
                                  )
                                }
                              >
                                In Review
                              </Button>
                            )}
                            <Button
                              variant="cool"
                              size="sm"
                              disabled={busy}
                              onClick={() =>
                                void runAction(() =>
                                  reqStore.transitionRequest({
                                    requestId: req.id,
                                    expectedVersion: req.version,
                                    toStatus: 'resolved',
                                    reason: 'Resolved via 3D Room Inspector',
                                  }),
                                )
                              }
                            >
                              Resolve
                            </Button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                ) : (
                  <p className="text-muted-foreground">
                    General room availability shown above. Personal requests can be submitted in Requests &amp; Notices.
                  </p>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          {isAdminViewer && (
            <div className="space-y-3 rounded-xl border border-border bg-card/85 p-5 backdrop-blur-sm">
              <div className="flex items-center gap-2">
                <Upload className="h-4 w-4 text-primary" />
                <h3 className="text-base font-bold tracking-tight text-foreground">
                  Upload Hostel Assets &amp; Publish 3D Mesh Map
                </h3>
              </div>
              <p className="text-xs text-muted-foreground">
                Validates non-sensitive storage upload intents (`hostels/{'{hid}'}/properties/...`) and aligns each
                meshId strictly to canonical hostel rooms.
              </p>
              <div className="grid gap-2.5 sm:grid-cols-2">
                <input
                  value={assetTitle}
                  onChange={(e) => setAssetTitle(e.target.value)}
                  placeholder="Asset title"
                  className="rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground"
                />
                <select
                  value={assetType}
                  onChange={(e) => setAssetType(e.target.value as typeof assetType)}
                  className="rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground"
                >
                  <option value="parametric_layout">Parametric 3D Scene</option>
                  <option value="whole_hostel_photo">Whole-Hostel Exterior Photo</option>
                  <option value="building_photo">Building / Floor Photo</option>
                  <option value="room_photo">Room Interior Photo</option>
                  <option value="gltf_scene">3D glTF/GLB Scene</option>
                </select>
                <input
                  value={storagePathInput}
                  onChange={(e) => setStoragePathInput(e.target.value)}
                  placeholder="Optional Storage path (auto-generated if empty)"
                  className="rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground sm:col-span-2"
                />
              </div>
              <div className="flex items-center justify-between gap-2">
                <select
                  value={pubState}
                  onChange={(e) => setPubState(e.target.value as 'published' | 'draft')}
                  className="rounded-lg border border-border bg-background px-3 py-1.5 text-xs text-foreground"
                >
                  <option value="published">Published (Visible to active members)</option>
                  <option value="draft">Draft (Admin only)</option>
                </select>
                <Button
                  variant="cool"
                  size="sm"
                  disabled={busy}
                  onClick={() =>
                    void runAction(() =>
                      propSafety.publishPropertyLayout({
                        title: assetTitle,
                        assetType,
                        storagePath: storagePathInput,
                        publicationState: pubState,
                        contentType: assetType === 'gltf_scene' ? 'model/gltf-binary' : 'image/png',
                      }),
                    )
                  }
                >
                  Publish Layout Asset
                </Button>
              </div>
            </div>
          )}

          <div
            className={`space-y-3 rounded-xl border border-border bg-card/85 p-5 backdrop-blur-sm ${
              isAdminViewer ? '' : 'lg:col-span-2'
            }`}
          >
            <h3 className="text-base font-bold tracking-tight text-foreground">
              Property Assets &amp; Mesh Bindings ({propSafety.propertyAssets.length})
            </h3>
            {propSafety.propertyAssets.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                No uploaded property assets yet; parametric 3D view automatically mirrors canonical hostel rooms.
              </p>
            ) : (
              <div className="space-y-2">
                {propSafety.propertyAssets.map((a) => (
                  <div
                    key={a.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-muted/35 p-3 text-xs"
                  >
                    <div>
                      <div className="font-semibold text-foreground">{a.title}</div>
                      <div className="font-mono text-[11px] text-muted-foreground">
                        {a.assetType} · {a.storagePath} · {Object.keys(a.meshToRoomMap).length} mesh links (v{a.version})
                      </div>
                    </div>
                    <span className="rounded-full bg-secondary px-2.5 py-0.5 text-[11px] font-medium text-secondary-foreground">
                      {a.publicationState}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // mode === 'safety': Voluntary Safety Check-Ins
  const isStaffManager =
    fb.canReviewActiveHostel || fb.isPlatformAdmin || fb.ownMemberRole === 'staff';
  const todayIso = getTodayKarachiIso();
  const consentValid = isSafetyConsentValid(propSafety.ownConsent, todayIso);
  const activeWindow = propSafety.safetyWindows.find((w) => w.active) ?? propSafety.safetyWindows[0];

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-3 rounded-xl border border-border bg-card/85 p-4 text-xs backdrop-blur-sm">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400" />
        <div className="text-muted-foreground">
          <strong className="text-foreground">Voluntary, Non-Continuous Safety Check-Ins:</strong> Consent defaults to
          off and can be revoked anytime without affecting beds, billing, or mess access. No continuous GPS tracking or
          coordinate history is ever recorded; network loss resolves to{' '}
          <code className="text-foreground">unknown</code>, never an automatic penalty.
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Student Opt-in & Check-In */}
        <div className="space-y-4 rounded-xl border border-border bg-card/85 p-5 backdrop-blur-sm">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold tracking-tight text-foreground">My Voluntary Safety Consent</h3>
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                consentValid
                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                  : 'bg-secondary text-secondary-foreground'
              }`}
            >
              {consentValid ? 'Opted In' : 'Opted Out / Expired'}
            </span>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-[11px] font-medium text-muted-foreground">Consent Expiry Date</label>
              <input
                type="date"
                value={consentExpiry}
                onChange={(e) => setConsentExpiry(e.target.value)}
                className="w-full rounded-lg border border-border bg-background px-3 py-1.5 text-xs text-foreground"
              />
            </div>
            <label className="flex items-center gap-2 pt-4 text-xs text-foreground">
              <input
                type="checkbox"
                checked={allowOneTime}
                onChange={(e) => setAllowOneTime(e.target.checked)}
              />
              Allow optional one-time return confirmation
            </label>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              variant="cool"
              size="sm"
              disabled={busy}
              onClick={() =>
                void runAction(() => propSafety.updateSafetyConsent(true, allowOneTime, consentExpiry))
              }
            >
              Enable Opt-In Consent
            </Button>
            <Button
              variant="destructive"
              size="sm"
              disabled={busy}
              onClick={() =>
                void runAction(() => propSafety.updateSafetyConsent(false, false, consentExpiry))
              }
            >
              Revoke Consent
            </Button>
          </div>

          <div className="space-y-3 border-t border-border pt-4">
            <h4 className="text-sm font-bold text-foreground">Confirm Tonight&apos;s Return</h4>
            {!activeWindow ? (
              <p className="text-xs text-muted-foreground">
                No active curfew/check-in window published by hostel management yet.
              </p>
            ) : (
              <>
                <div className="text-xs text-muted-foreground">
                  Active window: <strong className="text-foreground">{activeWindow.title}</strong> (cutoff{' '}
                  {activeWindow.cutoffTimeLocal}, grace {activeWindow.graceMinutes}m)
                </div>
                <input
                  value={checkInNote}
                  onChange={(e) => setCheckInNote(e.target.value)}
                  placeholder="Optional return note (no coordinates needed)"
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground"
                />
                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="cool"
                    size="sm"
                    disabled={busy || !consentValid}
                    onClick={() =>
                      void runAction(() =>
                        propSafety.recordCheckIn({
                          windowId: activeWindow.id,
                          method: 'app_manual',
                          note: checkInNote,
                        }),
                      )
                    }
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" /> Confirm Return (No GPS)
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={busy || !consentValid}
                    onClick={() =>
                      void runAction(() =>
                        propSafety.recordCheckIn({
                          windowId: activeWindow.id,
                          method: 'one_time_confirm',
                          simulateOffline: true,
                        }),
                      )
                    }
                  >
                    <WifiOff className="h-3.5 w-3.5" /> Simulate Network Loss (`unknown`)
                  </Button>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Owner / Safety Staff Window Config & Evaluation */}
        <div className="space-y-4 rounded-xl border border-border bg-card/85 p-5 backdrop-blur-sm">
          {isStaffManager ? (
            <>
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-primary" />
                <h3 className="text-base font-bold tracking-tight text-foreground">
                  Safety Check-In Window &amp; Evaluator
                </h3>
              </div>
              <div className="grid gap-2.5 sm:grid-cols-3">
                <input
                  value={winTitle}
                  onChange={(e) => setWinTitle(e.target.value)}
                  placeholder="Window name"
                  className="rounded-lg border border-border bg-background px-3 py-1.5 text-xs text-foreground sm:col-span-3"
                />
                <div>
                  <label className="mb-1 block text-[10px] text-muted-foreground">Cutoff (HH:MM)</label>
                  <input
                    value={winCutoff}
                    onChange={(e) => setWinCutoff(e.target.value)}
                    className="w-full rounded-lg border border-border bg-background px-2.5 py-1.5 font-mono text-xs text-foreground"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[10px] text-muted-foreground">Grace (min)</label>
                  <input
                    type="number"
                    value={winGrace}
                    onChange={(e) => setWinGrace(e.target.value)}
                    className="w-full rounded-lg border border-border bg-background px-2.5 py-1.5 font-mono text-xs text-foreground"
                  />
                </div>
                <div className="flex items-end">
                  <Button
                    variant="cool"
                    size="sm"
                    disabled={busy}
                    onClick={() =>
                      void runAction(() =>
                        propSafety.saveSafetyWindow({
                          title: winTitle,
                          cutoffTimeLocal: winCutoff,
                          graceMinutes: Number(winGrace) || 30,
                        }),
                      )
                    }
                    className="w-full"
                  >
                    Save Window
                  </Button>
                </div>
              </div>

              {activeWindow && (
                <div className="space-y-2 border-t border-border pt-4">
                  <div className="text-xs font-semibold text-foreground">
                    Evaluate Window ({activeWindow.title}) — Approved Leave Suppressed
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      value={evalTime}
                      onChange={(e) => setEvalTime(e.target.value)}
                      placeholder="HH:MM"
                      className="w-24 rounded-lg border border-border bg-background px-2.5 py-1.5 font-mono text-xs text-foreground"
                    />
                    <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <input
                        type="checkbox"
                        checked={evalOffline}
                        onChange={(e) => setEvalOffline(e.target.checked)}
                      />
                      Simulate network outage
                    </label>
                    <Button
                      variant="default"
                      size="sm"
                      disabled={busy}
                      onClick={() =>
                        void runAction(() =>
                          propSafety.evaluateCheckInWindow(activeWindow.id, evalTime, evalOffline),
                        )
                      }
                    >
                      Run Idempotent Evaluation
                    </Button>
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="space-y-2">
              <h3 className="text-base font-bold tracking-tight text-foreground">How Your Privacy Is Protected</h3>
              <ul className="list-disc space-y-1.5 pl-4 text-xs text-muted-foreground">
                <li>Your status only records `confirmed`, `unknown`, `overdue`, or `excused_leave` with timestamps.</li>
                <li>Approved leave requests automatically suppress overdue reminders.</li>
                <li>GPS/network failures stay `unknown` rather than creating false alerts or penalties.</li>
              </ul>
            </div>
          )}
        </div>
      </div>

      {/* Check-In Records List */}
      <div className="space-y-3 rounded-xl border border-border bg-card/85 p-5 backdrop-blur-sm">
        <h3 className="text-base font-bold tracking-tight text-foreground">
          Check-In Status Records ({propSafety.checkIns.length})
        </h3>
        {propSafety.checkIns.length === 0 ? (
          <p className="text-xs text-muted-foreground">No check-in events recorded yet.</p>
        ) : (
          <div className="space-y-2">
            {propSafety.checkIns.map((c) => (
              <div
                key={c.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-muted/35 p-3 text-xs"
              >
                <div>
                  <div className="font-semibold text-foreground">
                    {c.studentDisplayName} · {c.localDate} ({c.method})
                  </div>
                  <div className="text-muted-foreground">
                    {c.note} · Consent {c.consentVersion} (exp {c.expiresAtIso})
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={`rounded-full px-2.5 py-0.5 font-semibold uppercase ${
                      c.status === 'confirmed'
                        ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                        : c.status === 'excused_leave'
                          ? 'bg-sky-500/15 text-sky-700 dark:text-sky-300'
                          : c.status === 'overdue'
                            ? 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
                            : 'bg-secondary text-secondary-foreground'
                    }`}
                  >
                    {c.status.replace('_', ' ')}
                  </span>
                  {isStaffManager && activeWindow && c.status !== 'confirmed' && (
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={busy}
                      onClick={() =>
                        void runAction(() =>
                          propSafety.staffConfirmGateReturn(c.studentUid, c.studentDisplayName, activeWindow.id),
                        )
                      }
                    >
                      Gate Confirm
                    </Button>
                  )}
                  <button
                    onClick={() => void runAction(() => propSafety.deleteExpiredCheckIn(c.id))}
                    title="Delete record"
                    className="rounded p-1.5 text-muted-foreground hover:bg-secondary hover:text-foreground"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
