import { useRef, useEffect, useState } from 'react';
import * as THREE from 'three';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import PlayerHUD from './PlayerHUD.jsx';
import { calculateLayout } from './LayoutManager.js';

const BASE_SPEED = 0.3;
const ACTIVE_SPEED = 2;
const BOOST_SPEED = 6;
const GHOST_ROAD_SCALE = 200; // Z units per full lap of score difference
const GHOST_VISIBLE_MIN = -250; // Furthest visible ghost (ahead)
const GHOST_VISIBLE_MAX = 15;   // Behind camera cutoff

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
        fbx.children.forEach((child, i) => {
          let meshCount = 0;
          child.traverse(c => { if (c.isMesh) meshCount++; });
          if (meshCount > 0) groups.push({ index: i, name: child.name, node: child });
        });
        fbxCarGroups = groups.length > 1 ? groups : [];
        if (fbxCarGroups.length === 0) {
          fbx.traverse(child => {
            if (child.isMesh) fbxCarGroups.push({ index: fbxCarGroups.length, name: child.name, node: child });
          });
        }
        console.log(`Loaded ${fbxCarGroups.length} car models`);
        resolve(fbxCarGroups);
      },
      null,
      (error) => { console.error('Model load failed:', error); reject(error); }
    );
  });
}

function cloneCarModel(index) {
  if (!fbxCarGroups.length) return null;
  const carDef = fbxCarGroups[index % fbxCarGroups.length];
  const clone = carDef.node.clone();
  clone.traverse(child => {
    if (child.isMesh && child.material) {
      child.material = Array.isArray(child.material) ? child.material.map(m => m.clone()) : child.material.clone();
      child.castShadow = true;
    }
  });
  return clone;
}

function prepareCarModel(carModel, kartColor, opacity = 1) {
  // FBX Z-up → Y-up, face forward
  carModel.rotation.set(-Math.PI / 2, 0, Math.PI);
  // Normalize scale
  const box = new THREE.Box3().setFromObject(carModel);
  const size = box.getSize(new THREE.Vector3());
  const scale = 3 / Math.max(size.x, size.y, size.z);
  carModel.scale.multiplyScalar(scale);
  // Center and ground
  const sb = new THREE.Box3().setFromObject(carModel);
  const center = sb.getCenter(new THREE.Vector3());
  carModel.position.x -= center.x;
  carModel.position.z -= center.z;
  carModel.position.y -= sb.min.y;
  // Tint + transparency, and find wheels
  const wheels = [];
  carModel.traverse(child => {
    if (child.isMesh && child.material) {
      if (child.material.emissive) {
        child.material.emissive.set(kartColor);
        child.material.emissiveIntensity = 0.2;
      }
      if (opacity < 1) {
        child.material.transparent = true;
        child.material.opacity = opacity;
      }
    }
    // Find wheel objects by name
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
  const hGeo = new THREE.SphereGeometry(0.25, 8, 8);
  g.add(new THREE.Mesh(hGeo, new THREE.MeshStandardMaterial({ color: kartColor })).translateX(-0.2).translateY(1.1).translateZ(-0.2));
  g.add(new THREE.Mesh(hGeo, new THREE.MeshStandardMaterial({ color: 0xffffff })).translateX(0.2).translateY(1.05).translateZ(0.5));
  return g;
}

// ── Scenery ──────────────────────────────────────────────────────────

function createScenery(scene) {
  const sceneryObjects = [];
  const types = [
    () => { // Tree — trunk + foliage
      const g = new THREE.Group();
      g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.2, 1.5, 6), new THREE.MeshStandardMaterial({ color: 0x6b4226 })).translateY(0.75));
      g.add(new THREE.Mesh(new THREE.ConeGeometry(0.8, 2, 7), new THREE.MeshStandardMaterial({ color: 0x2d7a27 })).translateY(2.2));
      return g;
    },
    () => { // Bush
      return new THREE.Mesh(new THREE.SphereGeometry(0.6, 6, 5), new THREE.MeshStandardMaterial({ color: 0x3a8a2a }));
    },
    () => { // Barrier
      return new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.8, 3), new THREE.MeshStandardMaterial({ color: 0xcccccc }));
    },
    () => { // Light pole
      const g = new THREE.Group();
      g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 4, 6), new THREE.MeshStandardMaterial({ color: 0x888888 })).translateY(2));
      g.add(new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.15, 0.15), new THREE.MeshBasicMaterial({ color: 0xffffcc })).translateY(4));
      return g;
    },
  ];

  for (let i = 0; i < 40; i++) {
    const typeFn = types[Math.floor(Math.random() * types.length)];
    const obj = typeFn();
    const side = Math.random() > 0.5 ? 1 : -1;
    const xOffset = 8 + Math.random() * 15;
    obj.position.set(side * xOffset, 0, -Math.random() * 280);
    obj.rotation.y = Math.random() * Math.PI * 2;
    scene.add(obj);
    sceneryObjects.push(obj);
  }
  return sceneryObjects;
}

// ── Component ────────────────────────────────────────────────────────

export default function SplitScreenGame({
  entries, lapThreshold, powerUps, spinouts, race,
  layoutMode = 'hero_grid',
}) {
  const containerRef = useRef(null);
  const rendererRef = useRef(null);
  const playersRef = useRef({});
  const entriesRef = useRef([]); // Current entries for animation loop access
  const animRef = useRef(null);
  const [layouts, setLayouts] = useState([]);
  const [containerSize, setContainerSize] = useState({ w: 0, h: 0 });
  const [ready, setReady] = useState(false);
  const [proximityWarnings, setProximityWarnings] = useState({}); // playerId -> warning text

  // Keep entriesRef in sync
  useEffect(() => { entriesRef.current = entries || []; }, [entries]);

  // Initialize renderer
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

    const resizeObs = new ResizeObserver(([e]) => {
      renderer.setSize(e.contentRect.width, e.contentRect.height);
      setContainerSize({ w: e.contentRect.width, h: e.contentRect.height });
    });
    resizeObs.observe(el);

    loadCarModels()
      .then(() => setReady(true))
      .catch(() => setReady(true));

    const clock = new THREE.Clock();
    function animate() {
      animRef.current = requestAnimationFrame(animate);
      const delta = clock.getDelta();
      const time = clock.getElapsedTime();
      renderer.clear();

      const currentEntries = entriesRef.current;
      for (const p of Object.values(playersRef.current)) {
        updatePlayer(p, delta, time, currentEntries);
        renderer.setViewport(p.viewport.x, p.viewport.y, p.viewport.w, p.viewport.h);
        renderer.setScissor(p.viewport.x, p.viewport.y, p.viewport.w, p.viewport.h);
        renderer.setScissorTest(true);
        renderer.render(p.scene, p.camera);
      }
    }
    animate();

    return () => {
      cancelAnimationFrame(animRef.current);
      resizeObs.disconnect();
      renderer.dispose();
      el.removeChild(renderer.domElement);
      rendererRef.current = null;
      playersRef.current = {};
      setReady(false);
    };
  }, []);

  // ── Create Player Scene ────────────────────────────────────────

  function getOrCreatePlayer(playerId, entry) {
    if (playersRef.current[playerId]) return playersRef.current[playerId];

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x87CEEB, 0.008);
    scene.background = new THREE.Color(0x87CEEB);

    // Lighting
    scene.add(new THREE.AmbientLight(0xffffff, 0.7));
    const sun = new THREE.DirectionalLight(0xfff5e6, 1.0);
    sun.position.set(10, 20, 5); sun.castShadow = true; scene.add(sun);
    scene.add(new THREE.DirectionalLight(0x8888ff, 0.3).translateX(-5).translateY(5).translateZ(-5));

    // Road
    const road = new THREE.Mesh(
      new THREE.PlaneGeometry(12, 300, 1, 60),
      new THREE.MeshStandardMaterial({ color: 0x3a3a4a, roughness: 0.9 })
    );
    road.rotation.x = -Math.PI / 2; road.position.set(0, -0.01, -130);
    road.receiveShadow = true; scene.add(road);

    // Dashes
    const dashGeo = new THREE.PlaneGeometry(0.15, 2);
    const dashMat = new THREE.MeshBasicMaterial({ color: 0xcccccc });
    const dashes = [];
    for (let z = 10; z > -280; z -= 6) {
      const d = new THREE.Mesh(dashGeo, dashMat);
      d.rotation.x = -Math.PI / 2; d.position.set(0, 0.01, z);
      scene.add(d); dashes.push(d);
    }

    // Side lines
    for (const x of [-6, 6]) {
      const l = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 300), new THREE.MeshBasicMaterial({ color: 0xeeeeee }));
      l.rotation.x = -Math.PI / 2; l.position.set(x, 0.01, -130); scene.add(l);
    }

    // Rumble strips
    const rumbles = [];
    for (let z = 10; z > -280; z -= 3) {
      const isRed = Math.floor(z / 3) % 2 === 0;
      for (const x of [-6.5, 6.5]) {
        const r = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.05, 2.5), new THREE.MeshBasicMaterial({ color: isRed ? 0xcc2222 : 0xeeeeee }));
        r.position.set(x, 0, z); scene.add(r); rumbles.push(r);
      }
    }

    // Grass
    for (const x of [-30, 30]) {
      const g = new THREE.Mesh(new THREE.PlaneGeometry(50, 300), new THREE.MeshStandardMaterial({ color: 0x4a8a3a, roughness: 1 }));
      g.rotation.x = -Math.PI / 2; g.position.set(x, -0.02, -130); scene.add(g);
    }

    // Scenery
    const scenery = createScenery(scene);

    // Player's kart
    const kartGroup = new THREE.Group();
    const kartColor = parseInt((entry.colorScheme || '#ff0000').replace('#', ''), 16);
    const playerIndex = Object.keys(playersRef.current).length;
    const carModel = cloneCarModel(playerIndex);
    if (carModel) {
      prepareCarModel(carModel, kartColor);
      kartGroup.add(carModel);
    } else {
      kartGroup.add(createFallbackKart(kartColor));
    }
    kartGroup.position.set(0, 0, 3);
    scene.add(kartGroup);

    // Camera
    const camera = new THREE.PerspectiveCamera(65, 16 / 9, 0.1, 200);
    camera.position.set(0, 3.5, 9);
    camera.lookAt(0, 0.5, -10);

    const player = {
      id: playerId,
      scene, camera, kartGroup, dashes, rumbles, scenery,
      viewport: { x: 0, y: 0, w: 100, h: 100 },
      scrollSpeed: BASE_SPEED,
      targetScrollSpeed: BASE_SPEED,
      curvature: 0,
      curvePhase: Math.random() * 100,
      boostTimer: 0,
      spinoutTimer: 0,
      lastScore: entry.score || 0,
      lastScoreTime: Date.now(),
      entry,
      // Ghost cars
      ghostCars: {}, // otherId -> { group, label, targetZ, currentZ, curvePhase }
      playerIndex,
    };

    playersRef.current[playerId] = player;
    return player;
  }

  // ── Create/Update Ghost Car ────────────────────────────────────

  function getOrCreateGhost(player, otherEntry) {
    const gid = otherEntry.playerId;
    if (player.ghostCars[gid]) return player.ghostCars[gid];

    const ghostGroup = new THREE.Group();
    const ghostColor = parseInt((otherEntry.colorScheme || '#888888').replace('#', ''), 16);

    // Use the same car model index that the other player would get
    const otherPlayer = playersRef.current[gid];
    const otherIndex = otherPlayer ? otherPlayer.playerIndex : Object.keys(playersRef.current).length;
    const carModel = cloneCarModel(otherIndex);

    if (carModel) {
      prepareCarModel(carModel, ghostColor, 0.65);
      ghostGroup.add(carModel);
    } else {
      const fallback = createFallbackKart(ghostColor);
      fallback.traverse(c => {
        if (c.isMesh && c.material) {
          c.material = c.material.clone();
          c.material.transparent = true;
          c.material.opacity = 0.65;
        }
      });
      ghostGroup.add(fallback);
    }

    // Name label using a sprite — no background, just text with stroke
    const canvas = document.createElement('canvas');
    canvas.width = 256; canvas.height = 48;
    const ctx = canvas.getContext('2d');
    ctx.font = 'bold 24px Courier New';
    ctx.textAlign = 'center';
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 4;
    ctx.strokeText(`P${otherEntry.position} ${otherEntry.displayName}`, 128, 32);
    ctx.fillStyle = otherEntry.colorScheme || '#ffffff';
    ctx.fillText(`P${otherEntry.position} ${otherEntry.displayName}`, 128, 32);
    const tex = new THREE.CanvasTexture(canvas);
    const labelSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true }));
    labelSprite.scale.set(4, 1, 1);
    labelSprite.position.y = 2.2;
    ghostGroup.add(labelSprite);

    ghostGroup.visible = false;
    player.scene.add(ghostGroup);

    const ghost = {
      group: ghostGroup,
      label: labelSprite,
      labelCanvas: canvas,
      targetZ: 0,
      currentZ: 0,
      curvePhase: Math.random() * 100,
      curvature: 0,
    };

    player.ghostCars[gid] = ghost;
    return ghost;
  }

  // ── Update Loop ────────────────────────────────────────────────

  function updatePlayer(p, delta, time, allEntries) {
    // Timers
    if (p.boostTimer > 0) { p.boostTimer -= delta; if (p.boostTimer <= 0) p.targetScrollSpeed = ACTIVE_SPEED; }
    if (p.spinoutTimer > 0) { p.spinoutTimer -= delta; if (p.spinoutTimer <= 0) { p.targetScrollSpeed = BASE_SPEED; p.kartGroup.rotation.y = 0; } }

    // Speed
    // Accelerate slowly, decelerate faster (feels more natural)
    const accelRate = p.scrollSpeed < p.targetScrollSpeed ? 0.8 : 1.5;
    p.scrollSpeed += (p.targetScrollSpeed - p.scrollSpeed) * accelRate * delta;
    const scrollAmt = p.scrollSpeed * delta * 30;

    // Scroll road elements
    for (const d of p.dashes) { d.position.z += scrollAmt; if (d.position.z > 12) d.position.z -= 300; }
    for (const r of p.rumbles) { r.position.z += scrollAmt; if (r.position.z > 12) r.position.z -= 300; }
    for (const s of p.scenery) { s.position.z += scrollAmt; if (s.position.z > 15) s.position.z -= 295; }

    // Curves
    p.curvePhase += delta * 0.5 + p.scrollSpeed * delta * 0.1;
    const curveTarget = Math.sin(p.curvePhase) * 0.6 + Math.sin(p.curvePhase * 2.3) * 0.3;
    p.curvature += (curveTarget - p.curvature) * delta * 1.5;

    if (p.spinoutTimer <= 0) {
      p.kartGroup.position.x = p.curvature * 1.5;
      p.kartGroup.rotation.y = -p.curvature * 0.08;
    }
    p.kartGroup.position.y = Math.sin(time * 3) * 0.03 * p.scrollSpeed;

    // Spin wheels based on speed
    const wheelSpeed = p.scrollSpeed * delta * 15;
    p.kartGroup.traverse(child => {
      if (child.userData?.wheels) {
        for (const w of child.userData.wheels) w.rotation.x += wheelSpeed;
      }
    });
    // Also check direct userData on the first child (the car model)
    const carModel = p.kartGroup.children[0];
    if (carModel?.userData?.wheels) {
      for (const w of carModel.userData.wheels) w.rotation.x += wheelSpeed;
    }
    p.camera.position.x += (p.kartGroup.position.x * 0.3 - p.camera.position.x) * delta * 3;

    // ── Update Ghost Cars ────────────────────────────────────────
    const myScore = p.entry?.score || 0;
    const lt = lapThreshold || 500;

    for (const otherEntry of allEntries) {
      if (otherEntry.playerId === p.id) continue;

      const ghost = getOrCreateGhost(p, otherEntry);
      const scoreDiff = otherEntry.score - myScore;
      const targetZ = p.kartGroup.position.z - (scoreDiff / lt) * GHOST_ROAD_SCALE;

      ghost.targetZ = targetZ;
      // Lerp speed proportional to distance — small gaps crawl, big jumps snap
      const zGap = Math.abs(ghost.targetZ - ghost.currentZ);
      const lerpRate = zGap > 50 ? delta * 4 : zGap > 20 ? delta * 1.5 : delta * 0.4;
      ghost.currentZ += (ghost.targetZ - ghost.currentZ) * lerpRate;

      // Visibility
      const visible = ghost.currentZ > GHOST_VISIBLE_MIN && ghost.currentZ < GHOST_VISIBLE_MAX;
      ghost.group.visible = visible;

      if (visible) {
        // Passing logic — when ghost is near the player kart, swerve to a side to pass
        const distToPlayer = Math.abs(ghost.currentZ - p.kartGroup.position.z);
        const isPassingZone = distToPlayer < 15; // Close enough to need to dodge

        // Pick a passing side (consistent per ghost, based on ID hash)
        if (!ghost.passingSide) {
          ghost.passingSide = (parseInt(String(otherEntry.playerId)) % 2 === 0) ? 3.5 : -3.5;
        }

        let xTarget;
        if (isPassingZone) {
          // Swerve to passing lane
          xTarget = ghost.passingSide;
        } else {
          // Normal sway when not passing
          ghost.curvePhase += delta * 0.4 + p.scrollSpeed * delta * 0.08;
          xTarget = Math.sin(ghost.curvePhase * 1.3) * 1.5;
        }

        // Smooth lateral movement
        ghost.curvature += (xTarget - ghost.curvature) * delta * (isPassingZone ? 2.5 : 1.5);

        ghost.group.position.set(
          ghost.curvature,
          0.05,
          ghost.currentZ
        );
        ghost.group.rotation.y = -(ghost.curvature - (ghost.prevX || 0)) * 0.3;
        ghost.prevX = ghost.curvature;

        // Update label text if position changed
        const ctx = ghost.labelCanvas.getContext('2d');
        ctx.clearRect(0, 0, 256, 48);
        ctx.font = 'bold 24px Courier New';
        ctx.textAlign = 'center';
        ctx.strokeStyle = '#000';
        ctx.lineWidth = 4;
        ctx.strokeText(`P${otherEntry.position} ${otherEntry.displayName}`, 128, 32);
        ctx.fillStyle = otherEntry.colorScheme || '#ffffff';
        ctx.fillText(`P${otherEntry.position} ${otherEntry.displayName}`, 128, 32);
        ghost.label.material.map.needsUpdate = true;
      }
    }

    // Hide ghosts for players no longer in the race
    for (const [gid, ghost] of Object.entries(p.ghostCars)) {
      if (!allEntries.find(e => e.playerId === parseInt(gid))) {
        ghost.group.visible = false;
      }
    }
  }

  // ── Proximity Warnings ─────────────────────────────────────────

  useEffect(() => {
    if (!entries || entries.length < 2) { setProximityWarnings({}); return; }
    const lt = lapThreshold || 500;
    const threshold = lt * 0.05; // 5% of lap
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

  // ── Layout ─────────────────────────────────────────────────────

  const resolvedLayoutMode = (() => {
    if (race?.config) {
      const cfg = typeof race.config === 'string' ? JSON.parse(race.config) : race.config;
      return cfg.layoutMode || layoutMode;
    }
    return layoutMode;
  })();

  useEffect(() => {
    if (!entries || entries.length === 0 || containerSize.w === 0 || !ready) { setLayouts([]); return; }
    const sorted = [...entries].sort((a, b) => a.position - b.position);
    const newLayouts = calculateLayout(sorted, resolvedLayoutMode, containerSize.w, containerSize.h);
    setLayouts(newLayouts);

    const rH = containerSize.h;
    for (const layout of newLayouts) {
      const entry = entries.find(e => e.playerId === layout.playerId);
      if (!entry) continue;
      const p = getOrCreatePlayer(layout.playerId, entry);
      p.viewport = { x: layout.x, y: rH - layout.y - layout.h, w: layout.w, h: layout.h };
      p.camera.aspect = layout.w / layout.h;
      p.camera.updateProjectionMatrix();
    }
  }, [entries, containerSize, resolvedLayoutMode, ready]);

  // Score velocity
  useEffect(() => {
    if (!ready || !entries) return;
    for (const entry of entries) {
      const p = playersRef.current[entry.playerId];
      if (!p) continue;
      const now = Date.now();
      const sd = entry.score - p.lastScore;
      const td = (now - p.lastScoreTime) / 1000;
      if (sd > 0) {
        // Speed proportional to check size — small check = gentle acceleration, big check = punch it
        const velocity = Math.min(sd / Math.max(td, 1), 200); // Cap velocity input
        p.targetScrollSpeed = ACTIVE_SPEED + velocity * 0.015;
        p.lastScore = entry.score;
        p.lastScoreTime = now;
      } else if (td > 10) {
        p.targetScrollSpeed = BASE_SPEED;
      }
      p.entry = entry;
    }
  }, [entries, ready]);

  // Power-ups
  useEffect(() => {
    if (!ready || !powerUps?.length) return;
    for (const pu of powerUps) {
      const p = playersRef.current[pu.playerId];
      if (p) { p.boostTimer = 3; p.targetScrollSpeed = BOOST_SPEED; }
    }
  }, [powerUps, ready]);

  // Spinouts
  useEffect(() => {
    if (!ready || !spinouts?.length) return;
    for (const so of spinouts) {
      const p = playersRef.current[so.playerId];
      if (!p) continue;
      p.spinoutTimer = 2;
      p.targetScrollSpeed = 0;
      const start = p.kartGroup.rotation.y;
      const end = start + Math.PI * 4;
      const startTime = Date.now();
      const spin = () => {
        const t = Math.min((Date.now() - startTime) / 1000, 1);
        p.kartGroup.rotation.y = start + (end - start) * (1 - Math.pow(1 - t, 3));
        if (t < 1) requestAnimationFrame(spin);
      };
      spin();
    }
  }, [spinouts, ready]);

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
