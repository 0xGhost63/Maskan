import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { AlertCircle, Box, Grid2X2, RotateCcw } from 'lucide-react';
import { LiquidButton } from '@/components/ui/liquid-glass-button';
import { detectWebGlSupport, SceneRoomNode } from '../utils/propertySafetyMath';

interface Hostel3DViewportProps {
  rooms: SceneRoomNode[];
  selectedRoomId: string | null;
  includeAdminAlerts: boolean;
  isDark?: boolean;
  onSelectRoom: (roomId: string) => void;
}

function makeRoomLabelSprite(text: string, subText: string, hasAlert: boolean): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = hasAlert ? 'rgba(136, 19, 55, 0.92)' : 'rgba(15, 23, 42, 0.86)';
    ctx.beginPath();
    ctx.roundRect(8, 8, 240, 80, 14);
    ctx.fill();
    ctx.strokeStyle = hasAlert ? '#fb7185' : '#475569';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(text, 128, 44);

    ctx.fillStyle = hasAlert ? '#fecdd3' : '#cbd5e1';
    ctx.font = '18px monospace';
    ctx.fillText(subText, 128, 72);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(2.1, 0.8, 1);
  return sprite;
}

export const Hostel3DViewport: React.FC<Hostel3DViewportProps> = ({
  rooms,
  selectedRoomId,
  includeAdminAlerts,
  isDark = false,
  onSelectRoom,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [force2D, setForce2D] = useState<boolean>(() => !detectWebGlSupport());
  const [webglError, setWebglError] = useState<string | null>(null);
  const [cameraResetNonce, setCameraResetNonce] = useState(0);

  const onSelectRoomRef = useRef(onSelectRoom);
  onSelectRoomRef.current = onSelectRoom;

  const floors = useMemo(() => {
    const grouped = new Map<number, SceneRoomNode[]>();
    for (const r of rooms) {
      const list = grouped.get(r.floor) ?? [];
      list.push(r);
      grouped.set(r.floor, list);
    }
    return Array.from(grouped.entries()).sort((a, b) => a[0] - b[0]);
  }, [rooms]);

  useEffect(() => {
    if (force2D || webglError || rooms.length === 0) return;
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer | null = null;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch (err) {
      setWebglError(err instanceof Error ? err.message : 'WebGL initialization failed; switched to 2D view.');
      return;
    }

    const width = Math.max(300, container.clientWidth);
    const height = 420;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    container.replaceChildren(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(isDark ? '#09090b' : '#f4f4f5');

    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 150);
    camera.position.set(10, 8.5, 13);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.maxPolarAngle = Math.PI / 2.05;
    controls.minDistance = 5;
    controls.maxDistance = 30;

    // Studio architecture lighting
    const ambient = new THREE.AmbientLight(0xffffff, isDark ? 0.75 : 0.9);
    scene.add(ambient);
    const keyLight = new THREE.DirectionalLight(0xffffff, 0.95);
    keyLight.position.set(10, 16, 12);
    scene.add(keyLight);
    const rimLight = new THREE.DirectionalLight(0x818cf8, 0.35);
    rimLight.position.set(-10, 6, -10);
    scene.add(rimLight);

    const grid = new THREE.GridHelper(22, 22, isDark ? 0x3f3f46 : 0xd4d4d8, isDark ? 0x27272a : 0xe4e4e7);
    grid.position.y = -0.05;
    scene.add(grid);

    const interactiveMeshes: THREE.Mesh[] = [];
    const alertBeacons: THREE.Mesh[] = [];
    const disposables: Array<{ dispose: () => void }> = [];

    const roomGeo = new THREE.BoxGeometry(2.6, 1.5, 2.2);
    const beaconGeo = new THREE.SphereGeometry(0.24, 16, 16);
    disposables.push(roomGeo, beaconGeo);

    floors.forEach(([floorNum, floorRooms], floorIdx) => {
      const cols = Math.max(2, Math.ceil(Math.sqrt(floorRooms.length)));
      const slabW = cols * 3.4 + 1.2;
      const slabD = Math.ceil(floorRooms.length / cols) * 3.2 + 1.2;
      const slabGeo = new THREE.BoxGeometry(slabW, 0.14, slabD);
      const slabMat = new THREE.MeshStandardMaterial({
        color: isDark ? 0x18181b : 0xe4e4e7,
        roughness: 0.85,
      });
      const slab = new THREE.Mesh(slabGeo, slabMat);
      slab.position.set(0, floorIdx * 2.45, 0);
      scene.add(slab);
      disposables.push(slabGeo, slabMat);

      floorRooms.forEach((rm, idx) => {
        const col = idx % cols;
        const row = Math.floor(idx / cols);
        const x = (col - (cols - 1) / 2) * 3.3;
        const z = (row - (Math.ceil(floorRooms.length / cols) - 1) / 2) * 3.1;
        const y = floorIdx * 2.45 + 0.85;

        const isSelected = rm.roomId === selectedRoomId;
        const baseColor = rm.hasActiveAlert
          ? 0xf43f5e
          : isSelected
            ? 0x6366f1
            : rm.availableBeds > 0
              ? 0x10b981
              : 0x3b82f6;

        const mat = new THREE.MeshStandardMaterial({
          color: baseColor,
          roughness: 0.35,
          metalness: 0.1,
          transparent: true,
          opacity: isSelected ? 0.96 : 0.84,
          emissive: isSelected ? new THREE.Color(0x4f46e5) : new THREE.Color(0x000000),
          emissiveIntensity: isSelected ? 0.35 : 0,
        });
        disposables.push(mat);

        const mesh = new THREE.Mesh(roomGeo, mat);
        mesh.name = rm.meshId;
        mesh.userData = { roomId: rm.roomId, meshId: rm.meshId, floor: floorNum };
        mesh.position.set(x, y, z);
        scene.add(mesh);
        interactiveMeshes.push(mesh);

        const labelSub = includeAdminAlerts && rm.hasActiveAlert
          ? `${rm.activeAlertCount} active alert`
          : `${rm.occupiedBeds}/${rm.totalBeds} beds`;
        const label = makeRoomLabelSprite(`Rm ${rm.number}`, labelSub, includeAdminAlerts && rm.hasActiveAlert);
        label.position.set(x, y + 1.2, z);
        scene.add(label);
        if (label.material.map) disposables.push(label.material.map);
        disposables.push(label.material);

        if (includeAdminAlerts && rm.hasActiveAlert) {
          const bMat = new THREE.MeshStandardMaterial({
            color: 0xfb7185,
            emissive: 0xe11d48,
            emissiveIntensity: 1.0,
          });
          disposables.push(bMat);
          const beacon = new THREE.Mesh(beaconGeo, bMat);
          beacon.position.set(x + 1.05, y + 0.9, z + 0.85);
          beacon.userData = { roomId: rm.roomId };
          scene.add(beacon);
          alertBeacons.push(beacon);
        }
      });
    });

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };

    const handlePointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };
    const handlePointerUp = (e: PointerEvent) => {
      const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      if (dist > 6 || !renderer) return; // ignore orbit drags
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects([...interactiveMeshes, ...alertBeacons], false);
      const hitRoomId = hits[0]?.object?.userData?.roomId as string | undefined;
      if (hitRoomId) {
        onSelectRoomRef.current(hitRoomId);
      }
    };

    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('pointerup', handlePointerUp);

    const handleResize = () => {
      if (!container || !renderer) return;
      const w = Math.max(300, container.clientWidth);
      camera.aspect = w / height;
      camera.updateProjectionMatrix();
      renderer.setSize(w, height);
    };
    const ro = new ResizeObserver(handleResize);
    ro.observe(container);

    let raf = 0;
    const clock = new THREE.Clock();
    const animate = () => {
      raf = requestAnimationFrame(animate);
      const elapsed = clock.getElapsedTime();
      const pulse = 0.8 + 0.4 * Math.sin(elapsed * 5.2);
      for (const b of alertBeacons) {
        b.scale.setScalar(pulse);
        const m = b.material as THREE.MeshStandardMaterial;
        m.emissiveIntensity = 0.6 + 0.8 * Math.abs(Math.sin(elapsed * 5.2));
      }
      controls.update();
      renderer?.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      renderer?.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer?.domElement.removeEventListener('pointerup', handlePointerUp);
      controls.dispose();
      for (const d of disposables) d.dispose();
      renderer?.dispose();
    };
  }, [force2D, webglError, rooms, floors, selectedRoomId, includeAdminAlerts, isDark, cameraResetNonce]);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2.5 rounded-full bg-emerald-500" /> Beds Available
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2.5 rounded-full bg-blue-500" /> Full
          </span>
          {includeAdminAlerts && (
            <span className="inline-flex items-center gap-1.5 font-medium text-rose-600 dark:text-rose-400">
              <span className="size-2.5 animate-ping rounded-full bg-rose-500" /> Blinking Alert (Requests/Complaints)
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          {!force2D && !webglError && (
            <LiquidButton
              variant="outline"
              size="sm"
              onClick={() => setCameraResetNonce((n) => n + 1)}
              className="text-foreground"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Reset Camera
            </LiquidButton>
          )}
          <LiquidButton
            variant="outline"
            size="sm"
            onClick={() => {
              setWebglError(null);
              setForce2D((v) => !v);
            }}
            className="text-foreground"
          >
            {force2D || webglError ? (
              <>
                <Box className="h-3.5 w-3.5" /> Switch to 3D View
              </>
            ) : (
              <>
                <Grid2X2 className="h-3.5 w-3.5" /> 2D Blueprint Fallback
              </>
            )}
          </LiquidButton>
        </div>
      </div>

      {webglError && (
        <div className="flex items-center gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-foreground">
          <AlertCircle className="h-4 w-4 shrink-0 text-amber-600" />
          <span>{webglError}. Showing accessible 2D room blueprint.</span>
        </div>
      )}

      {rooms.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-muted/35 p-8 text-center text-xs text-muted-foreground">
          No rooms provisioned yet. Add buildings and rooms in Rooms &amp; Beds to populate the 3D hostel layout.
        </div>
      ) : force2D || webglError ? (
        <div className="space-y-4 rounded-xl border border-border bg-muted/25 p-4">
          {floors.map(([floorNum, floorRooms]) => (
            <div key={floorNum} className="space-y-2">
              <div className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                Floor {floorNum}
              </div>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {floorRooms.map((rm) => {
                  const selected = rm.roomId === selectedRoomId;
                  return (
                    <button
                      key={rm.roomId}
                      onClick={() => onSelectRoom(rm.roomId)}
                      className={`rounded-xl border p-3.5 text-left transition ${
                        selected
                          ? 'border-primary bg-accent/60 ring-1 ring-primary/30'
                          : 'border-border bg-card/85 hover:bg-card'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <div className="text-sm font-bold text-foreground">Room {rm.number}</div>
                          <div className="font-mono text-[10px] text-muted-foreground">{rm.meshId}</div>
                        </div>
                        {includeAdminAlerts && rm.hasActiveAlert && (
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/30 bg-rose-500/15 px-2 py-0.5 text-[11px] font-semibold text-rose-700 dark:text-rose-300">
                            <span className="h-2 w-2 animate-ping rounded-full bg-rose-500" />
                            {rm.activeAlertCount} active
                          </span>
                        )}
                      </div>
                      <div className="mt-2 font-mono text-xs text-muted-foreground">
                        {rm.occupiedBeds}/{rm.totalBeds} occupied · {rm.availableBeds} free
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="relative overflow-hidden rounded-xl border border-border bg-muted/35">
          <div ref={containerRef} className="h-[420px] w-full cursor-grab active:cursor-grabbing" />
          <div className="pointer-events-none absolute bottom-3 left-3 rounded-lg border border-border bg-background/85 px-2.5 py-1 text-[11px] text-muted-foreground backdrop-blur-sm">
            Drag to orbit · Scroll to zoom · Click any room to inspect
          </div>
        </div>
      )}
    </div>
  );
};
