import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  AlertCircle,
  CheckCircle2,
  Plus,
  RotateCcw,
  SlidersHorizontal,
} from 'lucide-react';
import { LiquidButton } from '@/components/ui/liquid-glass-button';
import { detectWebGlSupport } from '../utils/propertySafetyMath';

export interface Hostel3DLayoutConfig {
  floors: number;
  perSide: number;
  roomWidth: number;
  roomDepth: number;
  roomHeight: number;
  gap: number;
  corridorWidth: number;
}

export const DEFAULT_HOSTEL_3D_CONFIG: Hostel3DLayoutConfig = {
  floors: 3,
  perSide: 4,
  roomWidth: 3,
  roomDepth: 4,
  roomHeight: 3,
  gap: 0.08,
  corridorWidth: 2,
};

export type RoomQueryStatus = 'ok' | 'pending' | 'open';

export interface Hostel3DRoomQuery {
  id: string;
  text: string;
  status: Exclude<RoomQueryStatus, 'ok'>;
  source: 'live' | 'simulated';
}

export interface Hostel3DRoomInput {
  id: string;
  number: string;
  floor: number;
  summary?: string;
}

export interface Hostel3DRequestInput {
  id: string;
  roomId?: string;
  title: string;
  status: string;
  confidential?: boolean;
}

interface Hostel3DModelProps {
  isDark?: boolean;
  hostelName?: string;
  rooms?: Hostel3DRoomInput[];
  requests?: Hostel3DRequestInput[];
  allowSimulation?: boolean;
  seedDemoQueries?: boolean;
  onResolveLiveRequest?: (requestId: string) => void;
  heightPx?: number;
}

const LAYOUT_STORAGE_KEY = 'maskan_hostel_3d_layout_v1';

const STATUS_RANK: Record<RoomQueryStatus, number> = { ok: 0, pending: 1, open: 2 };
const STATUS_HEX: Record<RoomQueryStatus, number> = {
  ok: 0x2e9e5b,
  pending: 0xe0a800,
  open: 0xd64550,
};

const SAMPLE_SIMULATED_QUERIES = [
  'Water leakage in bathroom',
  'No electricity in socket',
  'WiFi signal drop',
  'Broken door lock',
  'AC compressor noise',
  'Cleaning request',
];

const DEFAULT_SEED_QUERIES: Record<number, Hostel3DRoomQuery[]> = {
  101: [{ id: 'sim_101', text: 'Water leakage in bathroom', status: 'open', source: 'simulated' }],
  104: [{ id: 'sim_104', text: 'WiFi not working', status: 'pending', source: 'simulated' }],
  203: [
    { id: 'sim_203a', text: 'Broken window latch', status: 'open', source: 'simulated' },
    { id: 'sim_203b', text: 'AC noise', status: 'pending', source: 'simulated' },
  ],
  307: [{ id: 'sim_307', text: 'Light flickering', status: 'open', source: 'simulated' }],
};

function loadSavedLayout(): Hostel3DLayoutConfig {
  try {
    const raw = localStorage.getItem(LAYOUT_STORAGE_KEY);
    if (!raw) return DEFAULT_HOSTEL_3D_CONFIG;
    const parsed = JSON.parse(raw) as Partial<Hostel3DLayoutConfig>;
    return {
      floors: Math.min(6, Math.max(1, Number(parsed.floors) || DEFAULT_HOSTEL_3D_CONFIG.floors)),
      perSide: Math.min(8, Math.max(1, Number(parsed.perSide) || DEFAULT_HOSTEL_3D_CONFIG.perSide)),
      roomWidth: Math.min(6, Math.max(1.5, Number(parsed.roomWidth) || DEFAULT_HOSTEL_3D_CONFIG.roomWidth)),
      roomDepth: Math.min(7, Math.max(2, Number(parsed.roomDepth) || DEFAULT_HOSTEL_3D_CONFIG.roomDepth)),
      roomHeight: Math.min(5, Math.max(1.8, Number(parsed.roomHeight) || DEFAULT_HOSTEL_3D_CONFIG.roomHeight)),
      gap: DEFAULT_HOSTEL_3D_CONFIG.gap,
      corridorWidth: Math.min(
        5,
        Math.max(1, Number(parsed.corridorWidth) || DEFAULT_HOSTEL_3D_CONFIG.corridorWidth),
      ),
    };
  } catch {
    return DEFAULT_HOSTEL_3D_CONFIG;
  }
}

function parseRoomSlot(roomNumber: string, fallbackFloor: number, indexOnFloor: number): number {
  const digits = Number(roomNumber.replace(/[^0-9]/g, ''));
  if (Number.isInteger(digits) && digits >= 100) return digits;
  return fallbackFloor * 100 + indexOnFloor + 1;
}

export const Hostel3DModel: React.FC<Hostel3DModelProps> = ({
  isDark = false,
  hostelName = 'Hostel Blueprint',
  rooms: liveRooms = [],
  requests: liveRequests = [],
  allowSimulation = true,
  seedDemoQueries = false,
  onResolveLiveRequest,
  heightPx = 460,
}) => {
  const hostRef = useRef<HTMLDivElement>(null);
  const badgeLayerRef = useRef<HTMLDivElement>(null);
  const [webglReady] = useState<boolean>(() => detectWebGlSupport());
  const [webglError, setWebglError] = useState<string | null>(null);
  const [layout, setLayout] = useState<Hostel3DLayoutConfig>(() => loadSavedLayout());
  const [showConfigurator, setShowConfigurator] = useState(false);
  const [activeFloor, setActiveFloor] = useState<number>(0); // 0 = All floors
  const [selectedCode, setSelectedCode] = useState<number | null>(null);
  const [cameraNonce, setCameraNonce] = useState(0);
  const [simQueries, setSimQueries] = useState<Record<number, Hostel3DRoomQuery[]>>(() =>
    seedDemoQueries ? DEFAULT_SEED_QUERIES : {},
  );

  useEffect(() => {
    try {
      localStorage.setItem(LAYOUT_STORAGE_KEY, JSON.stringify(layout));
    } catch {
      // ignore storage quota errors
    }
  }, [layout]);

  // Build mapping from 3D room slot code (101..308) -> live room metadata & live requests
  const liveSlotMap = useMemo(() => {
    const byCode = new Map<number, Hostel3DRoomInput>();
    const floorCounters = new Map<number, number>();
    for (const rm of liveRooms) {
      const idx = floorCounters.get(rm.floor) ?? 0;
      floorCounters.set(rm.floor, idx + 1);
      const code = parseRoomSlot(rm.number, rm.floor, idx);
      byCode.set(code, rm);
    }
    return byCode;
  }, [liveRooms]);

  const combinedQueries = useMemo(() => {
    const map: Record<number, Hostel3DRoomQuery[]> = {};
    for (const [codeStr, items] of Object.entries(simQueries)) {
      map[Number(codeStr)] = [...items];
    }

    const roomIdToCode = new Map<string, number>();
    for (const [code, rm] of liveSlotMap.entries()) {
      roomIdToCode.set(rm.id, code);
    }

    for (const req of liveRequests) {
      if (req.confidential || !req.roomId) continue;
      if (req.status === 'resolved' || req.status === 'closed' || req.status === 'cancelled' || req.status === 'rejected') {
        continue;
      }
      const code = roomIdToCode.get(req.roomId);
      if (!code) continue;
      const mappedStatus: Exclude<RoomQueryStatus, 'ok'> =
        req.status === 'in_review' || req.status === 'assigned' || req.status === 'approved'
          ? 'pending'
          : 'open';
      (map[code] = map[code] || []).push({
        id: req.id,
        text: req.title,
        status: mappedStatus,
        source: 'live',
      });
    }
    return map;
  }, [simQueries, liveRequests, liveSlotMap]);

  const allRoomCodes = useMemo(() => {
    const codes: number[] = [];
    for (let f = 1; f <= layout.floors; f++) {
      for (let n = 1; n <= layout.perSide * 2; n++) {
        codes.push(f * 100 + n);
      }
    }
    return codes;
  }, [layout.floors, layout.perSide]);

  const queriesRef = useRef(combinedQueries);
  queriesRef.current = combinedQueries;
  const selectedRef = useRef(selectedCode);
  selectedRef.current = selectedCode;
  const floorFilterRef = useRef(activeFloor);
  floorFilterRef.current = activeFloor;

  const floorGroupsRef = useRef<Record<number, THREE.Group>>({});
  const roomMeshesRef = useRef<
    Array<{ code: number; floor: number; mesh: THREE.Mesh; badge: HTMLDivElement }>
  >([]);

  // Build Three.js scene when geometry layout or theme changes
  useEffect(() => {
    if (!webglReady) return;
    const host = hostRef.current;
    const badgeLayer = badgeLayerRef.current;
    if (!host || !badgeLayer) return;

    let renderer: THREE.WebGLRenderer | null = null;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch (err) {
      setWebglError(err instanceof Error ? err.message : 'WebGL initialization failed.');
      return;
    }

    const width = Math.max(320, host.clientWidth);
    const height = heightPx;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.NeutralToneMapping;
    renderer.toneMappingExposure = isDark ? 1.12 : 1.04;
    host.replaceChildren(renderer.domElement);
    badgeLayer.replaceChildren();

    const bgHex = isDark ? 0x0f1218 : 0xf1f5f9;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(bgHex);

    const camera = new THREE.PerspectiveCamera(50, width / height, 0.1, 250);
    const span = Math.max(layout.perSide * layout.roomWidth, layout.floors * layout.roomHeight);
    const floorStep = layout.roomHeight + 0.15;
    const homeTarget = new THREE.Vector3(0, (layout.floors * layout.roomHeight) / 2.2, 0);
    const homePosition = new THREE.Vector3(
      span * 1.15 + 3,
      layout.floors * layout.roomHeight + 5,
      span * 1.35 + 4,
    );
    const homeSpherical = new THREE.Spherical().setFromVector3(homePosition.clone().sub(homeTarget));
    const introSpherical = new THREE.Spherical(
      homeSpherical.radius * 1.55,
      Math.max(0.25, homeSpherical.phi - 0.42),
      homeSpherical.theta - 0.85,
    );
    camera.position.copy(homeTarget).add(new THREE.Vector3().setFromSpherical(introSpherical));

    scene.fog = new THREE.Fog(bgHex, homeSpherical.radius * 1.9, homeSpherical.radius * 4.2);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.rotateSpeed = 0.75;
    controls.zoomSpeed = 0.85;
    controls.target.copy(homeTarget);
    controls.maxPolarAngle = Math.PI / 2.02;

    scene.add(new THREE.AmbientLight(0xffffff, isDark ? 0.32 : 0.4));
    scene.add(new THREE.HemisphereLight(0xfff4e6, isDark ? 0x1b1e24 : 0xd6d3cc, isDark ? 0.85 : 0.9));
    const sun = new THREE.DirectionalLight(0xfff1dc, isDark ? 0.95 : 0.85);
    sun.position.set(14, 24, 10);
    scene.add(sun);
    const fill = new THREE.DirectionalLight(0xffffff, 0.28);
    fill.position.set(-12, 9, -10);
    scene.add(fill);

    const grid = new THREE.GridHelper(
      44,
      44,
      isDark ? 0x2a3140 : 0xcbd5e1,
      isDark ? 0x1c222e : 0xe2e8f0,
    );
    const gridMats = Array.isArray(grid.material) ? grid.material : [grid.material];
    for (const m of gridMats) {
      m.transparent = true;
      m.opacity = 0.7;
    }
    scene.add(grid);

    const disposables: Array<{ dispose: () => void }> = [grid.geometry, ...gridMats];

    const shadowCanvas = document.createElement('canvas');
    shadowCanvas.width = 128;
    shadowCanvas.height = 128;
    const sctx = shadowCanvas.getContext('2d');
    if (sctx) {
      const g = sctx.createRadialGradient(64, 64, 0, 64, 64, 64);
      g.addColorStop(0, `rgba(0,0,0,${isDark ? 0.55 : 0.22})`);
      g.addColorStop(0.55, `rgba(0,0,0,${isDark ? 0.22 : 0.08})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      sctx.fillStyle = g;
      sctx.fillRect(0, 0, 128, 128);
    }
    const shadowTex = new THREE.CanvasTexture(shadowCanvas);
    const shadowMat = new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false });
    const footprintX = layout.perSide * layout.roomWidth;
    const footprintZ = layout.corridorWidth + layout.roomDepth * 2;
    const shadowGeo = new THREE.PlaneGeometry(footprintX * 1.7 + 4, footprintZ * 1.7 + 4);
    const contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.y = 0.02;
    contactShadow.renderOrder = -1;
    scene.add(contactShadow);
    disposables.push(shadowTex, shadowMat, shadowGeo);

    type BuiltRoom = {
      code: number;
      floor: number;
      mesh: THREE.Mesh;
      badge: HTMLDivElement;
      mat: THREE.MeshStandardMaterial;
      edgeMat: THREE.LineBasicMaterial;
      baseX: number;
      baseY: number;
      baseZ: number;
      delay: number;
      hover: number;
      select: number;
      badgeShown: boolean;
      badgeCount: number;
      badgeStatus: 'open' | 'pending' | null;
      badgePulse: Animation | null;
    };
    type FloorState = { group: THREE.Group; slabMat: THREE.MeshStandardMaterial; fade: number };

    const builtRooms: BuiltRoom[] = [];
    const floorGroups: Record<number, THREE.Group> = {};
    const floorStates: Record<number, FloorState> = {};

    const slabGeo = new THREE.BoxGeometry(
      layout.perSide * layout.roomWidth,
      0.2,
      layout.corridorWidth,
    );
    const roomGeo = new THREE.BoxGeometry(
      layout.roomWidth - layout.gap,
      layout.roomHeight - layout.gap,
      layout.roomDepth - layout.gap,
    );
    const edgeGeo = new THREE.EdgesGeometry(roomGeo);
    disposables.push(slabGeo, roomGeo, edgeGeo);

    const edgeBaseHex = isDark ? 0xffffff : 0x1e293b;
    const edgeBaseOpacity = isDark ? 0.55 : 0.32;
    const selectEmissive = new THREE.Color(isDark ? 0xffffff : 0xfff7ed);
    const worstFor = (code: number): RoomQueryStatus =>
      (queriesRef.current[code] || []).reduce<RoomQueryStatus>(
        (w, q) => (STATUS_RANK[q.status] > STATUS_RANK[w] ? q.status : w),
        'ok',
      );
    const floorShown = (f: number) => floorFilterRef.current === 0 || floorFilterRef.current === f;

    for (let f = 1; f <= layout.floors; f++) {
      const group = new THREE.Group();
      floorGroups[f] = group;
      const shown = floorShown(f);
      group.visible = shown;
      scene.add(group);

      const baseY = (f - 1) * floorStep;
      const slabMat = new THREE.MeshStandardMaterial({
        color: isDark ? 0x444c5c : 0x94a3b8,
        roughness: 0.8,
        metalness: 0.05,
        transparent: true,
        opacity: 1,
      });
      disposables.push(slabMat);
      const slab = new THREE.Mesh(slabGeo, slabMat);
      slab.position.y = baseY;
      group.add(slab);
      floorStates[f] = { group, slabMat, fade: shown ? 1 : 0 };

      for (let n = 1; n <= layout.perSide * 2; n++) {
        const north = n <= layout.perSide;
        const i = north ? n - 1 : n - 1 - layout.perSide;
        const x = (i - (layout.perSide - 1) / 2) * layout.roomWidth;
        const z = (north ? -1 : 1) * (layout.corridorWidth / 2 + layout.roomDepth / 2);
        const code = f * 100 + n;
        const isSel = selectedRef.current === code;

        const mat = new THREE.MeshStandardMaterial({
          color: STATUS_HEX[worstFor(code)],
          roughness: 0.42,
          metalness: 0.06,
          transparent: true,
          opacity: 0,
          emissive: 0x000000,
          emissiveIntensity: 1,
        });
        const edgeMat = new THREE.LineBasicMaterial({
          color: edgeBaseHex,
          transparent: true,
          opacity: 0,
        });
        disposables.push(mat, edgeMat);

        const mesh = new THREE.Mesh(roomGeo, mat);
        mesh.position.set(x, baseY, z);
        mesh.scale.set(1, 0.001, 1);
        mesh.userData = { code, floor: f };
        mesh.add(new THREE.LineSegments(edgeGeo, edgeMat));
        group.add(mesh);

        const badge = document.createElement('div');
        badge.className =
          'pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-[#d64550] px-1.5 text-center text-[11px] font-bold leading-5 text-white shadow-md';
        badge.style.minWidth = '22px';
        badge.style.height = '22px';
        badge.style.display = 'none';
        badge.style.opacity = '0';
        badge.style.transition = 'opacity 280ms ease, background-color 320ms ease, color 320ms ease';
        badge.style.willChange = 'left, top, opacity';
        badgeLayer.appendChild(badge);

        builtRooms.push({
          code,
          floor: f,
          mesh,
          badge,
          mat,
          edgeMat,
          baseX: x,
          baseY,
          baseZ: z,
          delay: (f - 1) * 0.14 + (n - 1) * 0.035,
          hover: 0,
          select: isSel ? 1 : 0,
          badgeShown: false,
          badgeCount: 0,
          badgeStatus: null,
          badgePulse: null,
        });
      }
    }

    floorGroupsRef.current = floorGroups;
    roomMeshesRef.current = builtRooms;

    const ray = new THREE.Raycaster();
    const mouse = new THREE.Vector2();
    const hoverMouse = new THREE.Vector2();
    let hoverDirty = false;
    let pointerInside = false;
    let hoveredCode: number | null = null;
    let downPos: [number, number] | null = null;

    const pickableMeshes = () =>
      builtRooms.filter((r) => floorShown(r.floor)).map((r) => r.mesh);

    const onDown = (e: PointerEvent) => {
      downPos = [e.clientX, e.clientY];
    };
    const onUp = (e: PointerEvent) => {
      if (!downPos || !renderer) return;
      if (Math.hypot(e.clientX - downPos[0], e.clientY - downPos[1]) > 5) return;
      const rect = renderer.domElement.getBoundingClientRect();
      mouse.set(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        -((e.clientY - rect.top) / rect.height) * 2 + 1,
      );
      ray.setFromCamera(mouse, camera);
      const hits = ray.intersectObjects(pickableMeshes(), false);
      const hitCode = hits[0]?.object?.userData?.code as number | undefined;
      setSelectedCode(hitCode ?? null);
    };
    const onMove = (e: PointerEvent) => {
      if (!renderer || e.buttons !== 0) return;
      const rect = renderer.domElement.getBoundingClientRect();
      hoverMouse.set(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        -((e.clientY - rect.top) / rect.height) * 2 + 1,
      );
      pointerInside = true;
      hoverDirty = true;
    };
    const onLeave = () => {
      pointerInside = false;
      hoverDirty = true;
    };

    renderer.domElement.addEventListener('pointerdown', onDown);
    renderer.domElement.addEventListener('pointerup', onUp);
    renderer.domElement.addEventListener('pointermove', onMove);
    renderer.domElement.addEventListener('pointerleave', onLeave);

    const reduceMotion =
      typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let introT = 0;
    let introActive = !reduceMotion;
    if (reduceMotion) camera.position.copy(homePosition);
    const onControlStart = () => {
      introActive = false;
    };
    controls.addEventListener('start', onControlStart);

    let lastFloorFilter = floorFilterRef.current;
    let focusTargetY: number | null = null;
    const focusYFor = (f: number) =>
      f === 0 ? homeTarget.y : (f - 1) * floorStep + layout.roomHeight / 2;
    if (lastFloorFilter !== 0) {
      const dy = focusYFor(lastFloorFilter) - homeTarget.y;
      controls.target.y += dy;
      camera.position.y += dy;
    }

    const onResize = () => {
      if (!host || !renderer) return;
      const w = Math.max(320, host.clientWidth);
      camera.aspect = w / height;
      camera.updateProjectionMatrix();
      renderer.setSize(w, height);
    };
    const ro = new ResizeObserver(onResize);
    ro.observe(host);

    const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
    const easeOutBack = (t: number) => {
      const c1 = 1.4;
      const c3 = c1 + 1;
      return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
    };
    const damp = (current: number, target: number, rate: number, dt: number) =>
      current + (target - current) * (1 - Math.exp(-rate * dt));

    const tmpColor = new THREE.Color();
    const tmpEmissive = new THREE.Color();
    const sph = new THREE.Spherical();
    const offsetVec = new THREE.Vector3();
    const projVec = new THREE.Vector3();
    const startTime = performance.now() - (reduceMotion ? 10000 : 0);
    let lastTime = startTime;
    let raf = 0;

    const setBadgePulse = (r: BuiltRoom, status: 'open' | 'pending') => {
      r.badgePulse?.cancel();
      r.badgePulse = null;
      if (typeof r.badge.animate !== 'function') return;
      const rgb = status === 'open' ? '214, 69, 80' : '224, 168, 0';
      r.badgePulse = r.badge.animate(
        [
          { boxShadow: `0 0 0 0 rgba(${rgb}, 0.6), 0 2px 6px rgba(0,0,0,0.35)` },
          { boxShadow: `0 0 0 9px rgba(${rgb}, 0), 0 2px 6px rgba(0,0,0,0.35)` },
        ],
        { duration: status === 'open' ? 1500 : 2200, iterations: Infinity, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
      );
    };
    const popBadge = (r: BuiltRoom) => {
      if (typeof r.badge.animate !== 'function') return;
      r.badge.animate(
        [{ scale: '0.6' }, { scale: '1.25', offset: 0.55 }, { scale: '1' }],
        { duration: 460, easing: 'cubic-bezier(0.34, 1.56, 0.64, 1)' },
      );
    };

    const animate = () => {
      raf = requestAnimationFrame(animate);
      const now = performance.now();
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      const elapsed = (now - startTime) / 1000;

      if (floorFilterRef.current !== lastFloorFilter) {
        lastFloorFilter = floorFilterRef.current;
        focusTargetY = focusYFor(lastFloorFilter);
      }
      if (focusTargetY !== null) {
        const nextY = damp(controls.target.y, focusTargetY, 5, dt);
        const dy = nextY - controls.target.y;
        controls.target.y = nextY;
        if (!introActive) camera.position.y += dy;
        if (Math.abs(focusTargetY - nextY) < 0.002) focusTargetY = null;
      }

      if (introActive) {
        introT = Math.min(1, introT + dt / 1.8);
        const k = easeInOutCubic(introT);
        sph.set(
          introSpherical.radius + (homeSpherical.radius - introSpherical.radius) * k,
          introSpherical.phi + (homeSpherical.phi - introSpherical.phi) * k,
          introSpherical.theta + (homeSpherical.theta - introSpherical.theta) * k,
        );
        camera.position.copy(controls.target).add(offsetVec.setFromSpherical(sph));
        if (introT >= 1) introActive = false;
      }

      for (let f = 1; f <= layout.floors; f++) {
        const st = floorStates[f];
        if (!st) continue;
        const target = floorShown(f) ? 1 : 0;
        st.fade = damp(st.fade, target, 7, dt);
        if (Math.abs(st.fade - target) < 0.004) st.fade = target;
        st.group.visible = st.fade > 0.002;
        st.group.position.y = (1 - st.fade) * -0.9;
        st.slabMat.opacity = st.fade;
        st.slabMat.depthWrite = st.fade > 0.98;
      }

      if (hoverDirty) {
        hoverDirty = false;
        let next: number | null = null;
        if (pointerInside) {
          ray.setFromCamera(hoverMouse, camera);
          const hits = ray.intersectObjects(pickableMeshes(), false);
          next = (hits[0]?.object?.userData?.code as number | undefined) ?? null;
        }
        if (next !== hoveredCode) {
          hoveredCode = next;
          if (renderer) renderer.domElement.style.cursor = next !== null ? 'pointer' : '';
        }
      }

      const pulse = 0.5 + 0.5 * Math.sin(elapsed * 2.6);
      const cw = host.clientWidth || width;

      for (const r of builtRooms) {
        const fade = floorStates[r.floor]?.fade ?? 1;
        const grow = Math.min(1, Math.max(0, (elapsed - r.delay) / 0.75));
        const sy = grow <= 0 ? 0.001 : Math.max(0.001, easeOutBack(grow));
        const isSel = selectedRef.current === r.code;
        r.hover = damp(r.hover, hoveredCode === r.code ? 1 : 0, 14, dt);
        r.select = damp(r.select, isSel ? 1 : 0, 10, dt);
        const lift = Math.max(r.hover * 0.6, r.select);

        const s = 1 + lift * 0.025;
        r.mesh.scale.set(s, sy * s, s);
        r.mesh.position.set(r.baseX, r.baseY + (layout.roomHeight / 2) * sy, r.baseZ);

        const worst = worstFor(r.code);
        tmpColor.setHex(STATUS_HEX[worst]);
        r.mat.color.lerp(tmpColor, 1 - Math.exp(-8 * dt));

        const alertGlow = worst === 'open' ? 0.1 + 0.12 * pulse : worst === 'pending' ? 0.05 + 0.06 * pulse : 0;
        tmpEmissive.setHex(STATUS_HEX[worst]).multiplyScalar(alertGlow);
        tmpEmissive.lerp(selectEmissive, r.select * (0.16 + 0.08 * pulse) + r.hover * 0.08);
        r.mat.emissive.lerp(tmpEmissive, 1 - Math.exp(-10 * dt));

        const appear = Math.min(1, grow * 1.6);
        r.mat.opacity = (0.8 + lift * 0.14) * appear * fade;
        r.mat.depthWrite = fade > 0.98;
        r.edgeMat.opacity = (edgeBaseOpacity + (0.95 - edgeBaseOpacity) * lift) * appear * fade;

        const list = queriesRef.current[r.code] || [];
        const count = list.length;
        projVec.setFromMatrixPosition(r.mesh.matrixWorld);
        projVec.y += (layout.roomHeight / 2) * sy + 0.35;
        projVec.project(camera);
        const onScreen =
          count > 0 &&
          fade > 0.05 &&
          grow >= 1 &&
          projVec.z >= -1 &&
          projVec.z < 1 &&
          projVec.x >= -1.05 &&
          projVec.x <= 1.05 &&
          projVec.y >= -1.05 &&
          projVec.y <= 1.05;

        if (onScreen) {
          const status: 'open' | 'pending' = list.some((q) => q.status === 'open') ? 'open' : 'pending';
          if (!r.badgeShown) {
            r.badge.style.display = 'block';
            r.badgeShown = true;
            popBadge(r);
          } else if (count !== r.badgeCount) {
            popBadge(r);
          }
          if (status !== r.badgeStatus) {
            r.badgeStatus = status;
            r.badge.style.backgroundColor = status === 'open' ? '#d64550' : '#e0a800';
            r.badge.style.color = status === 'open' ? '#ffffff' : '#111827';
            setBadgePulse(r, status);
          }
          if (count !== r.badgeCount) {
            r.badgeCount = count;
            r.badge.textContent = String(count);
          }
          r.badge.style.opacity = String(Math.min(1, fade));
          r.badge.style.left = `${((projVec.x + 1) / 2) * cw}px`;
          r.badge.style.top = `${((1 - projVec.y) / 2) * height}px`;
        } else if (r.badgeShown) {
          r.badge.style.opacity = '0';
          if (count === 0) {
            r.badgeCount = 0;
            r.badgeStatus = null;
            r.badgePulse?.cancel();
            r.badgePulse = null;
          }
          if (fade <= 0.05 || count === 0) {
            r.badge.style.display = 'none';
            r.badgeShown = false;
          }
        }
      }

      controls.update();
      renderer?.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      renderer?.domElement.removeEventListener('pointerdown', onDown);
      renderer?.domElement.removeEventListener('pointerup', onUp);
      renderer?.domElement.removeEventListener('pointermove', onMove);
      renderer?.domElement.removeEventListener('pointerleave', onLeave);
      controls.removeEventListener('start', onControlStart);
      controls.dispose();
      for (const r of builtRooms) r.badgePulse?.cancel();
      for (const d of disposables) d.dispose();
      renderer?.dispose();
      badgeLayer.replaceChildren();
      roomMeshesRef.current = [];
      floorGroupsRef.current = {};
    };
  }, [webglReady, isDark, layout, cameraNonce, heightPx]);

  const handleSimulateQuery = () => {
    if (allRoomCodes.length === 0) return;
    const targetCode =
      selectedCode && allRoomCodes.includes(selectedCode)
        ? selectedCode
        : allRoomCodes[Math.floor(Math.random() * allRoomCodes.length)];
    const sampleText = SAMPLE_SIMULATED_QUERIES[Math.floor(Math.random() * SAMPLE_SIMULATED_QUERIES.length)];
    const status: 'open' | 'pending' = Math.random() > 0.45 ? 'open' : 'pending';
    setSimQueries((prev) => ({
      ...prev,
      [targetCode]: [
        ...(prev[targetCode] || []),
        {
          id: `sim_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
          text: sampleText,
          status,
          source: 'simulated',
        },
      ],
    }));
    setSelectedCode(targetCode);
  };

  const handleResolveQuery = (roomCode: number, query: Hostel3DRoomQuery) => {
    if (query.source === 'simulated') {
      setSimQueries((prev) => {
        const nextList = (prev[roomCode] || []).filter((item) => item.id !== query.id);
        const next = { ...prev };
        if (nextList.length > 0) next[roomCode] = nextList;
        else delete next[roomCode];
        return next;
      });
      return;
    }
    onResolveLiveRequest?.(query.id);
  };

  const selectedRoomQueries = selectedCode ? combinedQueries[selectedCode] || [] : [];
  const selectedLiveRoom = selectedCode ? liveSlotMap.get(selectedCode) : undefined;
  const totalOpenBadges = useMemo(
    () => Object.values(combinedQueries).reduce((acc, list) => acc + list.length, 0),
    [combinedQueries],
  );

  return (
    <div className="space-y-4">
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setActiveFloor(0)}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              activeFloor === 0
                ? 'bg-primary text-primary-foreground shadow-xs'
                : 'border border-border bg-card/85 text-muted-foreground hover:text-foreground'
            }`}
          >
            All ({layout.floors}F)
          </button>
          {Array.from({ length: layout.floors }, (_, i) => i + 1).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setActiveFloor(f)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                activeFloor === f
                  ? 'bg-primary text-primary-foreground shadow-xs'
                  : 'border border-border bg-card/85 text-muted-foreground hover:text-foreground'
              }`}
            >
              Floor {f}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {allowSimulation && (
            <LiquidButton size="sm" onClick={handleSimulateQuery} className="text-foreground">
              <Plus className="size-3.5" /> Simulate Query
            </LiquidButton>
          )}
          <LiquidButton
            variant="outline"
            size="sm"
            onClick={() => setShowConfigurator((v) => !v)}
            className="text-foreground"
          >
            <SlidersHorizontal className="size-3.5" /> Customize 3D
          </LiquidButton>
          <LiquidButton
            variant="outline"
            size="sm"
            onClick={() => setCameraNonce((n) => n + 1)}
            className="text-foreground"
          >
            <RotateCcw className="size-3.5" /> Reset View
          </LiquidButton>
        </div>
      </div>

      {/* Layout Customizer */}
      {showConfigurator && (
        <div className="grid gap-3 rounded-xl border border-border bg-card/90 p-4 text-xs backdrop-blur-md sm:grid-cols-3 lg:grid-cols-6">
          <label className="space-y-1">
            <span className="font-medium text-muted-foreground">Floors (1-6)</span>
            <input
              type="number"
              min={1}
              max={6}
              value={layout.floors}
              onChange={(e) =>
                setLayout((prev) => ({
                  ...prev,
                  floors: Math.min(6, Math.max(1, Number(e.target.value) || 1)),
                }))
              }
              className="w-full rounded-lg border border-border bg-background px-2.5 py-1.5 font-mono text-foreground"
            />
          </label>
          <label className="space-y-1">
            <span className="font-medium text-muted-foreground">Rooms / Side (1-8)</span>
            <input
              type="number"
              min={1}
              max={8}
              value={layout.perSide}
              onChange={(e) =>
                setLayout((prev) => ({
                  ...prev,
                  perSide: Math.min(8, Math.max(1, Number(e.target.value) || 1)),
                }))
              }
              className="w-full rounded-lg border border-border bg-background px-2.5 py-1.5 font-mono text-foreground"
            />
          </label>
          <label className="space-y-1">
            <span className="font-medium text-muted-foreground">Room Width</span>
            <input
              type="number"
              step="0.5"
              min={1.5}
              max={6}
              value={layout.roomWidth}
              onChange={(e) =>
                setLayout((prev) => ({
                  ...prev,
                  roomWidth: Math.min(6, Math.max(1.5, Number(e.target.value) || 3)),
                }))
              }
              className="w-full rounded-lg border border-border bg-background px-2.5 py-1.5 font-mono text-foreground"
            />
          </label>
          <label className="space-y-1">
            <span className="font-medium text-muted-foreground">Room Depth</span>
            <input
              type="number"
              step="0.5"
              min={2}
              max={7}
              value={layout.roomDepth}
              onChange={(e) =>
                setLayout((prev) => ({
                  ...prev,
                  roomDepth: Math.min(7, Math.max(2, Number(e.target.value) || 4)),
                }))
              }
              className="w-full rounded-lg border border-border bg-background px-2.5 py-1.5 font-mono text-foreground"
            />
          </label>
          <label className="space-y-1">
            <span className="font-medium text-muted-foreground">Corridor Width</span>
            <input
              type="number"
              step="0.5"
              min={1}
              max={5}
              value={layout.corridorWidth}
              onChange={(e) =>
                setLayout((prev) => ({
                  ...prev,
                  corridorWidth: Math.min(5, Math.max(1, Number(e.target.value) || 2)),
                }))
              }
              className="w-full rounded-lg border border-border bg-background px-2.5 py-1.5 font-mono text-foreground"
            />
          </label>
          <div className="flex items-end">
            <LiquidButton
              variant="secondary"
              size="sm"
              className="w-full text-foreground"
              onClick={() => {
                setLayout(DEFAULT_HOSTEL_3D_CONFIG);
                setActiveFloor(0);
              }}
            >
              Reset Defaults
            </LiquidButton>
          </div>
        </div>
      )}

      {/* Main 3D Canvas + Room Inspector Panel */}
      <div className="grid gap-4 lg:grid-cols-[1fr_300px]">
        <div className="relative overflow-hidden rounded-2xl border border-border bg-card/85 shadow-sm">
          {!webglReady || webglError ? (
            <div className="space-y-3 p-5">
              <div className="flex items-center gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-foreground">
                <AlertCircle className="size-4 shrink-0 text-amber-500" />
                <span>{webglError || 'WebGL unavailable in browser; using accessible 2D grid.'}</span>
              </div>
              <div className="grid gap-2 sm:grid-cols-4">
                {allRoomCodes.map((code) => {
                  const count = (combinedQueries[code] || []).length;
                  return (
                    <button
                      key={code}
                      onClick={() => setSelectedCode(code)}
                      className={`flex items-center justify-between rounded-lg border p-3 text-xs font-semibold ${
                        selectedCode === code
                          ? 'border-primary bg-primary/10 text-foreground'
                          : 'border-border bg-muted/40 text-foreground'
                      }`}
                    >
                      <span>Room {code}</span>
                      {count > 0 && (
                        <span className="rounded-full bg-[#d64550] px-2 py-0.5 text-[10px] font-bold text-white">
                          {count}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <>
              <div
                ref={hostRef}
                style={{ height: heightPx }}
                className="w-full cursor-grab active:cursor-grabbing"
              />
              <div ref={badgeLayerRef} className="pointer-events-none absolute inset-0 overflow-hidden" />
              <div className="pointer-events-none absolute top-3 left-3 flex flex-wrap items-center gap-2 rounded-xl border border-border/80 bg-background/80 px-3 py-1.5 text-[11px] font-medium text-foreground backdrop-blur-md">
                <span>{hostelName}</span>
                <span className="text-muted-foreground">·</span>
                <span className="inline-flex items-center gap-1">
                  <span className="size-2 rounded-full bg-[#2e9e5b]" /> Clear
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="size-2 rounded-full bg-[#e0a800]" /> Pending
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="size-2 rounded-full bg-[#d64550]" /> Open ({totalOpenBadges})
                </span>
              </div>
              <div className="pointer-events-none absolute bottom-3 left-3 rounded-lg border border-border/80 bg-background/80 px-2.5 py-1 text-[11px] text-muted-foreground backdrop-blur-md">
                Drag to orbit · Scroll to zoom · Click any room block to inspect
              </div>
            </>
          )}
        </div>

        {/* Room Inspector Side Panel */}
        <div className="flex flex-col justify-between rounded-2xl border border-border bg-card/90 p-4 text-xs backdrop-blur-md">
          <div className="space-y-3">
            <div className="flex items-center justify-between border-b border-border pb-2.5">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  3D Room Inspector
                </div>
                <h4 className="mt-0.5 text-sm font-bold text-foreground">
                  {selectedCode ? `Room ${selectedCode}` : 'Select a room'}
                </h4>
              </div>
              {selectedCode && (
                <span className="rounded-full bg-secondary px-2 py-0.5 font-mono text-[10px] font-semibold text-secondary-foreground">
                  Floor {Math.floor(selectedCode / 100)}
                </span>
              )}
            </div>

            {selectedLiveRoom?.summary && (
              <div className="rounded-lg border border-border bg-muted/40 px-3 py-2 text-[11px] text-muted-foreground">
                {selectedLiveRoom.summary}
              </div>
            )}

            {!selectedCode ? (
              <p className="rounded-xl border border-dashed border-border bg-muted/30 p-4 text-center text-muted-foreground">
                Click any room in the 3D hostel building to inspect active queries, complaints, and badge counts.
              </p>
            ) : selectedRoomQueries.length === 0 ? (
              <div className="flex items-center gap-2 rounded-xl border border-emerald-500/25 bg-emerald-500/10 p-3.5 text-emerald-700 dark:text-emerald-300">
                <CheckCircle2 className="size-4 shrink-0" />
                <span>No open queries for Room {selectedCode}.</span>
              </div>
            ) : (
              <div className="max-h-72 space-y-2 overflow-y-auto pr-1 scrollbar-thin">
                {selectedRoomQueries.map((q) => (
                  <div
                    key={q.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-border bg-muted/45 p-3"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="font-medium text-foreground">{q.text}</div>
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                            q.status === 'open'
                              ? 'bg-[#d64550] text-white'
                              : 'bg-[#e0a800] text-slate-950'
                          }`}
                        >
                          {q.status}
                        </span>
                        <span className="text-[10px] text-muted-foreground">
                          {q.source === 'live' ? 'Live ticket' : 'Sandbox query'}
                        </span>
                      </div>
                    </div>
                    {(q.source === 'simulated' || onResolveLiveRequest) && (
                      <LiquidButton
                        variant="outline"
                        size="sm"
                        onClick={() => handleResolveQuery(selectedCode, q)}
                        className="shrink-0 text-[11px] text-foreground"
                      >
                        Resolve
                      </LiquidButton>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="mt-4 border-t border-border pt-3 text-[11px] text-muted-foreground">
            Layout: {layout.floors} floors × {layout.perSide * 2} rooms/floor ({allRoomCodes.length} total blocks)
          </div>
        </div>
      </div>
    </div>
  );
};
