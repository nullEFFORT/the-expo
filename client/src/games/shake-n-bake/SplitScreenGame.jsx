import { useRef, useEffect, useState } from 'react';
import * as THREE from 'three';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import PlayerHUD from './PlayerHUD.jsx';
import { calculateLayout } from './LayoutManager.js';

const BASE_SPEED = 0.3;
const ACTIVE_SPEED = 2;
const BOOST_SPEED = 6;
const WORLD_LENGTH = 400;            // Shared road length
const LEADER_Z = -10;                // Leader always sits here
const RANK_SPACING = 8;              // Z units between consecutive ranks (constant gap)

// ── FBX Model Loader ─────────────────────────────────────────────────

let loadedFBXScene = null;
let fbxCarGroups = [];

function loadCarModels() {
  if (loadedFBXScene) return Promise.resolve(fbxCarGroups);
  return new Promise((resolve, reject) => {
    const loader = new FBXLoader();
    loader.load(
      '/models/MovieCarsSet/MovieCarsSet.FBX',
      (fbx) => {
        loadedFBXScene = fbx;
        const groups = [];
        fbx.children.forEach((child) => {
          let meshCount = 0;
          child.traverse(c => { if (c.isMesh) meshCount++; });
          if (meshCount > 0) groups.push({ name: child.name, node: child });
        });
        fbxCarGroups = groups;
        resolve(fbxCarGroups);
      },
      null,
      (error) => { console.error('Model load failed:', error); reject(error); }
    );
  });
}

function cloneCarModel(index) {
  if (!fbxCarGroups.length) return null;
  const def = fbxCarGroups[index % fbxCarGroups.length];
  const clone = def.node.clone();
  clone.traverse(child => {
    if (child.isMesh && child.material) {
      child.material = Array.isArray(child.material) ? child.material.map(m => m.clone()) : child.material.clone();
      child.castShadow = true;
    }
  });
  return clone;
}

function prepareCarModel(carModel, kartColor) {
  carModel.rotation.set(-Math.PI / 2, 0, Math.PI);
  const box = new THREE.Box3().setFromObject(carModel);
  const size = box.getSize(new THREE.Vector3());
  const scale = 3 / Math.max(size.x, size.y, size.z);
  carModel.scale.multiplyScalar(scale);
  const sb = new THREE.Box3().setFromObject(carModel);
  const center = sb.getCenter(new THREE.Vector3());
  carModel.position.x -= center.x;
  carModel.position.z -= center.z;
  carModel.position.y -= sb.min.y;

  const wheels = [];
  carModel.traverse(child => {
    if (child.isMesh && child.material) {
      if (child.material.emissive) {
        child.material.emissive.set(kartColor);
        child.material.emissiveIntensity = 0.15;
      }
    }
    const name = (child.name || '').toLowerCase();
    if (name.includes('wheel') || name.includes('tire') || name.includes('rim')) {
      wheels.push(child);
    }
  });
  carModel.userData.wheels = wheels;
  return carModel;
}

function createFallbackKart(kartColor) {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: kartColor, roughness: 0.4, metalness: 0.3 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.6, 3), bodyMat);
  body.position.y = 0.5; body.castShadow = true; g.add(body);
  const spoiler = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.15, 0.3), bodyMat.clone());
  spoiler.position.set(0, 1.0, 1.2); g.add(spoiler);
  const wMat = new THREE.MeshStandardMaterial({ color: 0x222222 });
  const wGeo = new THREE.CylinderGeometry(0.3, 0.3, 0.25, 8);
  for (const [x, y, z] of [[-0.9,.3,-.9],[.9,.3,-.9],[-.9,.3,.9],[.9,.3,.9]]) {
    const w = new THREE.Mesh(wGeo, wMat); w.rotation.z = Math.PI/2; w.position.set(x,y,z); g.add(w);
  }
  return g;
}

// ── Component ────────────────────────────────────────────────────────

export default function SplitScreenGame({
  entries, lapThreshold, powerUps, spinouts, race,
  layoutMode = 'hero_grid',
}) {
  const containerRef = useRef(null);
  const rendererRef = useRef(null);
  const worldRef = useRef(null);       // { scene, karts: {}, dashes, rumbles, scenery }
  const camerasRef = useRef({});       // playerId -> { camera, kart, state }
  const entriesRef = useRef([]);
  const animRef = useRef(null);
  const [layouts, setLayouts] = useState([]);
  const [containerSize, setContainerSize] = useState({ w: 0, h: 0 });
  const [ready, setReady] = useState(false);
  const [proximityWarnings, setProximityWarnings] = useState({});

  useEffect(() => { entriesRef.current = entries || []; }, [entries]);

  // ── Initialize renderer + shared world ──────────────────────────

  useEffect(() => {
    const el = containerRef.current;
    if (!el || rendererRef.current) return;

    const w = el.clientWidth || 1280;
    const h = el.clientHeight || 720;
    setContainerSize({ w, h });

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(w, h);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.autoClear = false;
    renderer.setClearColor(0x87CEEB);
    renderer.shadowMap.enabled = true;
    el.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    // Build the SHARED world ONCE
    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x87CEEB, 0.005);
    scene.background = new THREE.Color(0x87CEEB);

    // Lighting
    scene.add(new THREE.AmbientLight(0xffffff, 0.7));
    const sun = new THREE.DirectionalLight(0xfff5e6, 1.0);
    sun.position.set(10, 20, 5); sun.castShadow = true; scene.add(sun);

    // Road — one long strip
    const road = new THREE.Mesh(
      new THREE.PlaneGeometry(12, WORLD_LENGTH),
      new THREE.MeshStandardMaterial({ color: 0x3a3a4a, roughness: 0.9 })
    );
    road.rotation.x = -Math.PI / 2;
    road.position.set(0, -0.01, -WORLD_LENGTH / 2 + 50);
    road.receiveShadow = true;
    scene.add(road);

    // Side lines
    for (const x of [-6, 6]) {
      const line = new THREE.Mesh(
        new THREE.PlaneGeometry(0.2, WORLD_LENGTH),
        new THREE.MeshBasicMaterial({ color: 0xeeeeee })
      );
      line.rotation.x = -Math.PI / 2;
      line.position.set(x, 0.01, -WORLD_LENGTH / 2 + 50);
      scene.add(line);
    }

    // Lane dashes — spaced along the whole road
    const scrollDashes = [];
    for (let z = 50; z > -WORLD_LENGTH + 50; z -= 6) {
      const dash = new THREE.Mesh(
        new THREE.PlaneGeometry(0.15, 2),
        new THREE.MeshBasicMaterial({ color: 0xcccccc })
      );
      dash.rotation.x = -Math.PI / 2;
      dash.position.set(0, 0.01, z);
      scene.add(dash);
      scrollDashes.push(dash);
    }

    // Rumble strips — red/white along the edges
    const scrollRumbles = [];
    for (let z = 50; z > -WORLD_LENGTH + 50; z -= 3) {
      const isRed = Math.floor(z / 3) % 2 === 0;
      for (const x of [-6.5, 6.5]) {
        const r = new THREE.Mesh(
          new THREE.BoxGeometry(0.8, 0.05, 2.5),
          new THREE.MeshBasicMaterial({ color: isRed ? 0xcc2222 : 0xeeeeee })
        );
        r.position.set(x, 0, z);
        scene.add(r);
        scrollRumbles.push(r);
      }
    }

    // Grass
    for (const x of [-30, 30]) {
      const g = new THREE.Mesh(
        new THREE.PlaneGeometry(50, WORLD_LENGTH),
        new THREE.MeshStandardMaterial({ color: 0x4a8a3a, roughness: 1 })
      );
      g.rotation.x = -Math.PI / 2;
      g.position.set(x, -0.02, -WORLD_LENGTH / 2 + 50);
      scene.add(g);
    }

    // Scenery — distribute along the whole road
    const sceneryCount = 300;
    const sceneryMakers = [
      () => {
        const g = new THREE.Group();
        g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.2, 1.5, 6), new THREE.MeshStandardMaterial({ color: 0x6b4226 })).translateY(0.75));
        g.add(new THREE.Mesh(new THREE.ConeGeometry(0.8, 2, 7), new THREE.MeshStandardMaterial({ color: 0x2d7a27 })).translateY(2.2));
        return g;
      },
      () => new THREE.Mesh(new THREE.SphereGeometry(0.6, 6, 5), new THREE.MeshStandardMaterial({ color: 0x3a8a2a })),
      () => new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.8, 3), new THREE.MeshStandardMaterial({ color: 0xcccccc })),
      () => {
        const g = new THREE.Group();
        g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 4, 6), new THREE.MeshStandardMaterial({ color: 0x888888 })).translateY(2));
        g.add(new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.15, 0.15), new THREE.MeshBasicMaterial({ color: 0xffffcc })).translateY(4));
        return g;
      },
    ];
    const scrollScenery = [];
    for (let i = 0; i < sceneryCount; i++) {
      const obj = sceneryMakers[Math.floor(Math.random() * sceneryMakers.length)]();
      const side = Math.random() > 0.5 ? 1 : -1;
      const xOff = 8 + Math.random() * 15;
      const zPos = 50 - Math.random() * (WORLD_LENGTH - 100);
      obj.position.set(side * xOff, 0, zPos);
      obj.rotation.y = Math.random() * Math.PI * 2;
      scene.add(obj);
      scrollScenery.push(obj);
    }

    worldRef.current = { scene, karts: {}, dashes: scrollDashes, rumbles: scrollRumbles, scenery: scrollScenery };

    const resizeObs = new ResizeObserver(([e]) => {
      renderer.setSize(e.contentRect.width, e.contentRect.height);
      setContainerSize({ w: e.contentRect.width, h: e.contentRect.height });
    });
    resizeObs.observe(el);

    loadCarModels().then(() => setReady(true)).catch(() => setReady(true));

    // ── Animation Loop ────────────────────────────────────────────

    const clock = new THREE.Clock();
    function animate() {
      animRef.current = requestAnimationFrame(animate);
      const delta = clock.getDelta();
      const time = clock.getElapsedTime();
      renderer.clear();

      const world = worldRef.current;
      if (!world) return;

      // Update all karts FIRST (position, curves, effects)
      updateAllKarts(delta, time);

      // Then render each player's camera into its viewport
      for (const [pid, camState] of Object.entries(camerasRef.current)) {
        const vp = camState.viewport;
        if (!vp || vp.w === 0) continue;
        renderer.setViewport(vp.x, vp.y, vp.w, vp.h);
        renderer.setScissor(vp.x, vp.y, vp.w, vp.h);
        renderer.setScissorTest(true);
        renderer.render(world.scene, camState.camera);
      }
    }
    animate();

    return () => {
      cancelAnimationFrame(animRef.current);
      resizeObs.disconnect();
      renderer.dispose();
      el.removeChild(renderer.domElement);
      rendererRef.current = null;
      worldRef.current = null;
      camerasRef.current = {};
      setReady(false);
    };
  }, []);

  // ── Update all karts (runs once per frame in shared world) ─────

  function updateAllKarts(delta, time) {
    const world = worldRef.current;
    if (!world) return;
    const lt = lapThreshold || 500;

    // Calculate average scroll speed for world motion
    const kartList = Object.values(world.karts);
    let avgSpeed = 0;
    for (const k of kartList) avgSpeed += k.scrollSpeed;
    avgSpeed = kartList.length > 0 ? avgSpeed / kartList.length : BASE_SPEED;
    // Minimum world scroll so things always move a little
    const worldScrollAmt = Math.max(avgSpeed, 0.8) * delta * 15;

    // Scroll road markings, rumble strips, scenery
    for (const d of world.dashes) {
      d.position.z += worldScrollAmt;
      if (d.position.z > 50) d.position.z -= (WORLD_LENGTH - 50);
    }
    for (const r of world.rumbles) {
      r.position.z += worldScrollAmt;
      if (r.position.z > 50) r.position.z -= (WORLD_LENGTH - 50);
    }
    for (const s of world.scenery) {
      s.position.z += worldScrollAmt;
      if (s.position.z > 50) s.position.z -= (WORLD_LENGTH - 100);
    }

    // First pass: compute each kart's rank-based Z + timers + curves
    for (const k of kartList) {
      // Timers
      if (k.boostTimer > 0) { k.boostTimer -= delta; if (k.boostTimer <= 0) k.targetScrollSpeed = ACTIVE_SPEED; }
      if (k.spinoutTimer > 0) { k.spinoutTimer -= delta; if (k.spinoutTimer <= 0) { k.targetScrollSpeed = BASE_SPEED; k.group.rotation.y = 0; } }

      // Speed easing
      const accelRate = k.scrollSpeed < k.targetScrollSpeed ? 0.8 : 1.5;
      k.scrollSpeed += (k.targetScrollSpeed - k.scrollSpeed) * accelRate * delta;

      // Position based on RANK (not score gap) — equal spacing between positions
      const entry = entriesRef.current.find(e => e.playerId === k.playerId);
      if (entry && entry.position > 0) {
        k.targetZ = LEADER_Z + (entry.position - 1) * RANK_SPACING;
        // Slow lerp for smooth passes
        const zGap = Math.abs(k.targetZ - k.group.position.z);
        const lerpRate = zGap > 10 ? delta * 1.2 : delta * 0.4;
        k.group.position.z += (k.targetZ - k.group.position.z) * lerpRate;
      }

      // Curves
      k.curvePhase += delta * 0.5 + k.scrollSpeed * delta * 0.05;
      const curveTarget = Math.sin(k.curvePhase) * 0.8 + Math.sin(k.curvePhase * 2.3) * 0.4;
      k.curvature += (curveTarget - k.curvature) * delta * 1.5;

      if (k.spinoutTimer <= 0) {
        k.group.position.x = k.curvature * 1.5;
        k.group.rotation.y = -k.curvature * 0.08;
      }
      k.group.position.y = Math.sin(time * 3) * 0.03 * Math.max(k.scrollSpeed, 0.3);

      // Wheels
      const wheelSpeed = k.scrollSpeed * delta * 15;
      const model = k.group.children[0];
      if (model?.userData?.wheels) {
        for (const w of model.userData.wheels) w.rotation.x += wheelSpeed;
      }
    }

    // Second pass: collision detection between karts
    for (let i = 0; i < kartList.length; i++) {
      for (let j = i + 1; j < kartList.length; j++) {
        const a = kartList[i];
        const b = kartList[j];
        const dz = Math.abs(a.group.position.z - b.group.position.z);
        const dx = Math.abs(a.group.position.x - b.group.position.x);
        if (dz < 3.5 && dx < 2) {
          // Collision — push both away laterally
          const intensity = Math.max(0, (3.5 - dz) / 3.5);
          const dirA = a.group.position.x > b.group.position.x ? 1 : -1;
          a.group.position.x += dirA * 0.03 * intensity;
          b.group.position.x -= dirA * 0.03 * intensity;
          // Vertical bump
          a.group.position.y += Math.abs(Math.sin(time * 30)) * 0.04 * intensity;
          b.group.position.y += Math.abs(Math.sin(time * 30 + 1)) * 0.04 * intensity;
        }
      }
    }

    // Third pass: camera follows its kart
    for (const [pid, camState] of Object.entries(camerasRef.current)) {
      const kart = world.karts[pid];
      if (!kart) continue;
      camState.camera.position.x += (kart.group.position.x * 0.3 - camState.camera.position.x) * delta * 3;
      // Follow Z from behind
      const targetZ = kart.group.position.z + 9;
      camState.camera.position.z += (targetZ - camState.camera.position.z) * delta * 5;
      camState.camera.lookAt(kart.group.position.x, kart.group.position.y + 0.5, kart.group.position.z - 10);
    }
  }

  // ── Get or Create Kart (in shared world) ───────────────────────

  function getOrCreateKart(playerId, entry) {
    const world = worldRef.current;
    if (!world) return null;
    if (world.karts[playerId]) return world.karts[playerId];

    const kartColor = parseInt((entry.colorScheme || '#ff0000').replace('#', ''), 16);
    const index = Object.keys(world.karts).length;
    const carModel = cloneCarModel(index);

    const group = new THREE.Group();
    if (carModel) {
      prepareCarModel(carModel, kartColor);
      group.add(carModel);
    } else {
      group.add(createFallbackKart(kartColor));
    }
    group.position.set(0, 0, LEADER_Z + 20); // Start well behind, will lerp to real position
    world.scene.add(group);

    const kart = {
      playerId,
      group,
      scrollSpeed: BASE_SPEED,
      targetScrollSpeed: BASE_SPEED,
      curvature: 0,
      curvePhase: Math.random() * 100,
      boostTimer: 0,
      spinoutTimer: 0,
      lastScore: entry.score || 0,
      lastScoreTime: Date.now(),
      targetZ: LEADER_Z,
      entry,
    };
    world.karts[playerId] = kart;
    return kart;
  }

  // ── Layout + Camera Setup ──────────────────────────────────────

  const resolvedLayoutMode = (() => {
    if (race?.config) {
      const cfg = typeof race.config === 'string' ? JSON.parse(race.config) : race.config;
      return cfg.layoutMode || layoutMode;
    }
    return layoutMode;
  })();

  useEffect(() => {
    if (!entries || entries.length === 0 || containerSize.w === 0 || !ready) {
      setLayouts([]);
      return;
    }
    const sorted = [...entries].sort((a, b) => a.position - b.position);
    const newLayouts = calculateLayout(sorted, resolvedLayoutMode, containerSize.w, containerSize.h);
    setLayouts(newLayouts);

    const rH = containerSize.h;
    for (const layout of newLayouts) {
      const entry = entries.find(e => e.playerId === layout.playerId);
      if (!entry) continue;

      // Ensure kart exists in shared world
      const kart = getOrCreateKart(layout.playerId, entry);

      // Create/update camera for this player
      let camState = camerasRef.current[layout.playerId];
      if (!camState) {
        const camera = new THREE.PerspectiveCamera(65, layout.w / layout.h, 0.1, 500);
        camera.position.set(0, 3.5, kart.group.position.z + 9);
        camera.lookAt(0, 0.5, kart.group.position.z - 10);
        camState = { camera, kartId: layout.playerId };
        camerasRef.current[layout.playerId] = camState;
      } else {
        camState.camera.aspect = layout.w / layout.h;
        camState.camera.updateProjectionMatrix();
      }

      camState.viewport = {
        x: layout.x,
        y: rH - layout.y - layout.h,
        w: layout.w,
        h: layout.h,
      };
    }
  }, [entries, containerSize, resolvedLayoutMode, ready]);

  // ── Score-driven speed changes ─────────────────────────────────

  useEffect(() => {
    if (!ready || !entries || !worldRef.current) return;
    for (const entry of entries) {
      const kart = worldRef.current.karts[entry.playerId];
      if (!kart) continue;
      const now = Date.now();
      const sd = entry.score - kart.lastScore;
      const td = (now - kart.lastScoreTime) / 1000;
      if (sd > 0) {
        const velocity = Math.min(sd / Math.max(td, 1), 200);
        kart.targetScrollSpeed = ACTIVE_SPEED + velocity * 0.015;
        kart.lastScore = entry.score;
        kart.lastScoreTime = now;
      } else if (td > 10) {
        kart.targetScrollSpeed = BASE_SPEED;
      }
      kart.entry = entry;
    }
  }, [entries, ready]);

  // Power-ups
  useEffect(() => {
    if (!ready || !powerUps?.length || !worldRef.current) return;
    for (const pu of powerUps) {
      const kart = worldRef.current.karts[pu.playerId];
      if (kart) { kart.boostTimer = 3; kart.targetScrollSpeed = BOOST_SPEED; }
    }
  }, [powerUps, ready]);

  // Spinouts
  useEffect(() => {
    if (!ready || !spinouts?.length || !worldRef.current) return;
    for (const so of spinouts) {
      const kart = worldRef.current.karts[so.playerId];
      if (!kart) continue;
      kart.spinoutTimer = 2;
      kart.targetScrollSpeed = 0;
      const start = kart.group.rotation.y;
      const end = start + Math.PI * 4;
      const st = Date.now();
      const spin = () => {
        const t = Math.min((Date.now() - st) / 1000, 1);
        kart.group.rotation.y = start + (end - start) * (1 - Math.pow(1 - t, 3));
        if (t < 1) requestAnimationFrame(spin);
      };
      spin();
    }
  }, [spinouts, ready]);

  // Proximity warnings
  useEffect(() => {
    if (!entries || entries.length < 2) { setProximityWarnings({}); return; }
    const lt = lapThreshold || 500;
    const threshold = lt * 0.05;
    const warnings = {};
    for (const entry of entries) {
      const closest = entries
        .filter(e => e.playerId !== entry.playerId)
        .map(e => ({ ...e, diff: Math.abs(e.score - entry.score) }))
        .sort((a, b) => a.diff - b.diff)[0];
      if (closest && closest.diff < threshold) {
        if (closest.score > entry.score) {
          warnings[entry.playerId] = `⚠️ ${closest.displayName} is RIGHT BEHIND YOU`;
        } else {
          warnings[entry.playerId] = `🎯 ${closest.displayName} is within striking distance`;
        }
      }
    }
    setProximityWarnings(warnings);
  }, [entries, lapThreshold]);

  const getEntry = (pid) => entries?.find(e => e.playerId === pid);

  return (
    <div ref={containerRef} style={{ width: '100%', height: '100%', position: 'relative', minHeight: '400px' }}>
      {layouts.map(layout => (
        <PlayerHUD
          key={layout.playerId}
          layout={layout}
          entry={getEntry(layout.playerId)}
          lapThreshold={lapThreshold}
          isHero={layout.isHero}
          proximityWarning={proximityWarnings[layout.playerId]}
        />
      ))}

      {ready && (!entries || entries.length === 0) && (
        <div style={{
          position: 'absolute', top: '50%', left: '50%',
          transform: 'translate(-50%, -50%)', textAlign: 'center', pointerEvents: 'none',
        }}>
          <div style={{ color: '#e94560', fontSize: '32px', fontWeight: 'bold', marginBottom: '10px', fontFamily: '"Courier New", monospace' }}>
            THE EXPO
          </div>
          <div style={{ color: '#666', fontSize: '16px', fontFamily: '"Courier New", monospace' }}>
            Scan the QR code to enter the race!
          </div>
        </div>
      )}
    </div>
  );
}
