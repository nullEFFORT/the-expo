import { useRef, useEffect, useState, useCallback } from 'react';
import * as THREE from 'three';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import PlayerHUD from './PlayerHUD.jsx';
import { calculateLayout } from './LayoutManager.js';

const BASE_SPEED = 0.3;
const ACTIVE_SPEED = 2;
const BOOST_SPEED = 6;

// Loaded FBX scene — contains all car models
let loadedFBXScene = null;
let fbxCarGroups = []; // Individual car groups extracted from the scene

function loadCarModels() {
  if (loadedFBXScene) return Promise.resolve(fbxCarGroups);

  return new Promise((resolve, reject) => {
    const loader = new FBXLoader();
    loader.load(
      '/models/MovieCarsSet/MovieCarsSet.FBX',
      (fbx) => {
        loadedFBXScene = fbx;

        // Log full hierarchy to understand the structure
        console.log('FBX loaded. Root children:', fbx.children.length);
        const groups = [];
        fbx.children.forEach((child, i) => {
          let meshCount = 0;
          child.traverse(c => { if (c.isMesh) meshCount++; });
          console.log(`  [${i}] type=${child.type} name="${child.name}" meshes=${meshCount}`);
          if (meshCount > 0) {
            groups.push({ index: i, name: child.name, node: child });
          }
        });

        // If individual groups found, use them. Otherwise treat entire FBX as one model.
        if (groups.length > 1) {
          fbxCarGroups = groups;
          console.log(`Found ${groups.length} separate car models`);
        } else {
          // All meshes are part of one big scene — each mesh IS a car
          const meshes = [];
          fbx.traverse((child) => {
            if (child.isMesh) {
              meshes.push({ index: meshes.length, name: child.name, node: child });
            }
          });
          fbxCarGroups = meshes;
          console.log(`Extracted ${meshes.length} meshes as individual cars`);
        }

        resolve(fbxCarGroups);
      },
      (progress) => {
        if (progress.total > 0) {
          console.log(`Loading models: ${Math.round((progress.loaded / progress.total) * 100)}%`);
        }
      },
      (error) => {
        console.error('Failed to load car models:', error);
        reject(error);
      }
    );
  });
}

function cloneCarModel(index) {
  if (!fbxCarGroups.length) return null;
  const carDef = fbxCarGroups[index % fbxCarGroups.length];
  const clone = carDef.node.clone();

  // Deep clone materials so each player can be tinted independently
  clone.traverse((child) => {
    if (child.isMesh && child.material) {
      child.material = Array.isArray(child.material)
        ? child.material.map(m => m.clone())
        : child.material.clone();
      child.castShadow = true;
    }
  });

  console.log(`Cloned car model: "${carDef.name}" (index ${index % fbxCarGroups.length})`);
  return clone;
}

export default function SplitScreenGame({
  entries, lapThreshold, powerUps, spinouts, race,
  layoutMode = 'hero_grid',
}) {
  const containerRef = useRef(null);
  const rendererRef = useRef(null);
  const playersRef = useRef({});
  const animRef = useRef(null);
  const modelsLoadedRef = useRef(false);
  const [layouts, setLayouts] = useState([]);
  const [containerSize, setContainerSize] = useState({ w: 0, h: 0 });
  const [ready, setReady] = useState(false);

  // Initialize Three.js renderer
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
    renderer.setClearColor(0x87CEEB); // Sky blue
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    el.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    const resizeObs = new ResizeObserver(([e]) => {
      const nw = e.contentRect.width;
      const nh = e.contentRect.height;
      renderer.setSize(nw, nh);
      setContainerSize({ w: nw, h: nh });
    });
    resizeObs.observe(el);

    // Pre-load car models, then mark ready
    loadCarModels()
      .then(() => {
        modelsLoadedRef.current = true;
        console.log('Car models loaded, ready');
        setReady(true);
      })
      .catch((err) => {
        console.warn('Models failed to load, using fallback boxes:', err);
        modelsLoadedRef.current = false;
        setReady(true); // Still run with box fallback
      });

    // Animation loop
    const clock = new THREE.Clock();
    function animate() {
      animRef.current = requestAnimationFrame(animate);
      const delta = clock.getDelta();
      const time = clock.getElapsedTime();

      renderer.clear();

      for (const p of Object.values(playersRef.current)) {
        updatePlayer(p, delta, time);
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
      for (const p of Object.values(playersRef.current)) {
        p.scene.traverse(obj => {
          if (obj.geometry) obj.geometry.dispose();
          if (obj.material) {
            if (Array.isArray(obj.material)) obj.material.forEach(m => m.dispose());
            else obj.material.dispose();
          }
        });
      }
      playersRef.current = {};
      setReady(false);
    };
  }, []);

  function getOrCreatePlayer(playerId, entry) {
    if (playersRef.current[playerId]) return playersRef.current[playerId];

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x87CEEB, 0.008);
    scene.background = new THREE.Color(0x87CEEB);

    // Lighting
    const ambient = new THREE.AmbientLight(0xffffff, 0.7);
    scene.add(ambient);
    const sun = new THREE.DirectionalLight(0xfff5e6, 1.0);
    sun.position.set(10, 20, 5);
    sun.castShadow = true;
    scene.add(sun);
    const fill = new THREE.DirectionalLight(0x8888ff, 0.3);
    fill.position.set(-5, 5, -5);
    scene.add(fill);

    // Road
    const roadGeo = new THREE.PlaneGeometry(12, 300, 1, 60);
    const roadMat = new THREE.MeshStandardMaterial({ color: 0x3a3a4a, roughness: 0.9 });
    const road = new THREE.Mesh(roadGeo, roadMat);
    road.rotation.x = -Math.PI / 2;
    road.position.y = -0.01;
    road.position.z = -130;
    road.receiveShadow = true;
    scene.add(road);

    // Lane markings
    const dashGeo = new THREE.PlaneGeometry(0.15, 2);
    const dashMat = new THREE.MeshBasicMaterial({ color: 0xcccccc });
    const dashes = [];
    for (let z = 10; z > -280; z -= 6) {
      const dash = new THREE.Mesh(dashGeo, dashMat);
      dash.rotation.x = -Math.PI / 2;
      dash.position.set(0, 0.01, z);
      scene.add(dash);
      dashes.push(dash);
    }

    // Side lines
    const sideLineMat = new THREE.MeshBasicMaterial({ color: 0xeeeeee });
    for (const xOff of [-6, 6]) {
      const lineGeo = new THREE.PlaneGeometry(0.2, 300);
      const line = new THREE.Mesh(lineGeo, sideLineMat);
      line.rotation.x = -Math.PI / 2;
      line.position.set(xOff, 0.01, -130);
      scene.add(line);
    }

    // Rumble strips
    const rumbles = [];
    for (let z = 10; z > -280; z -= 3) {
      const isRed = Math.floor(z / 3) % 2 === 0;
      const rumbleMat = new THREE.MeshBasicMaterial({ color: isRed ? 0xcc2222 : 0xeeeeee });
      for (const xOff of [-6.5, 6.5]) {
        const rGeo = new THREE.BoxGeometry(0.8, 0.05, 2.5);
        const rumble = new THREE.Mesh(rGeo, rumbleMat);
        rumble.position.set(xOff, 0, z);
        scene.add(rumble);
        rumbles.push(rumble);
      }
    }

    // Grass
    const grassMat = new THREE.MeshStandardMaterial({ color: 0x4a8a3a, roughness: 1 });
    for (const xOff of [-30, 30]) {
      const grassGeo = new THREE.PlaneGeometry(50, 300);
      const grass = new THREE.Mesh(grassGeo, grassMat);
      grass.rotation.x = -Math.PI / 2;
      grass.position.set(xOff, -0.02, -130);
      scene.add(grass);
    }

    // Kart — use FBX model if loaded, otherwise fallback to box
    const kartGroup = new THREE.Group();
    const kartColor = parseInt((entry.colorScheme || '#ff0000').replace('#', ''), 16);

    const playerIndex = Object.keys(playersRef.current).length;
    const carModel = cloneCarModel(playerIndex);

    if (carModel) {
      // FBX is Z-up, Three.js is Y-up. Rotate to correct orientation.
      // Then face away from camera (forward down the road = -Z)
      carModel.rotation.set(-Math.PI / 2, 0, Math.PI);

      // Normalize scale
      const box = new THREE.Box3().setFromObject(carModel);
      const size = box.getSize(new THREE.Vector3());
      const maxDim = Math.max(size.x, size.y, size.z);
      const targetSize = 3;
      const scale = targetSize / maxDim;
      carModel.scale.multiplyScalar(scale);

      // Center horizontally and sit on ground
      const scaledBox = new THREE.Box3().setFromObject(carModel);
      const center = scaledBox.getCenter(new THREE.Vector3());
      carModel.position.x -= center.x;
      carModel.position.z -= center.z;
      carModel.position.y -= scaledBox.min.y;

      // Tint with player color
      carModel.traverse((child) => {
        if (child.isMesh && child.material) {
          if (child.material.emissive) {
            child.material.emissive.set(kartColor);
            child.material.emissiveIntensity = 0.2;
          }
        }
      });

      kartGroup.add(carModel);
    } else {
      // Fallback box kart
      const bodyGeo = new THREE.BoxGeometry(1.8, 0.6, 3);
      const bodyMat = new THREE.MeshStandardMaterial({ color: kartColor, roughness: 0.4, metalness: 0.3 });
      const body = new THREE.Mesh(bodyGeo, bodyMat);
      body.position.y = 0.5;
      body.castShadow = true;
      kartGroup.add(body);

      const spoilerGeo = new THREE.BoxGeometry(2.2, 0.15, 0.3);
      const spoilerMat = new THREE.MeshStandardMaterial({ color: kartColor, roughness: 0.3, metalness: 0.5 });
      const spoiler = new THREE.Mesh(spoilerGeo, spoilerMat);
      spoiler.position.set(0, 1.0, 1.2);
      kartGroup.add(spoiler);

      const wheelGeo = new THREE.CylinderGeometry(0.3, 0.3, 0.25, 8);
      const wheelMat = new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.8 });
      for (const [wx, wy, wz] of [[-0.9, 0.3, -0.9], [0.9, 0.3, -0.9], [-0.9, 0.3, 0.9], [0.9, 0.3, 0.9]]) {
        const wheel = new THREE.Mesh(wheelGeo, wheelMat);
        wheel.rotation.z = Math.PI / 2;
        wheel.position.set(wx, wy, wz);
        kartGroup.add(wheel);
      }

      const helmetGeo = new THREE.SphereGeometry(0.25, 8, 8);
      const helmet = new THREE.Mesh(helmetGeo, new THREE.MeshStandardMaterial({ color: kartColor, roughness: 0.3 }));
      helmet.position.set(-0.2, 1.1, -0.2);
      kartGroup.add(helmet);
      const riderHelmet = new THREE.Mesh(helmetGeo, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 }));
      riderHelmet.position.set(0.2, 1.05, 0.5);
      kartGroup.add(riderHelmet);
    }

    kartGroup.position.set(0, 0, 3);
    scene.add(kartGroup);

    // Camera
    const camera = new THREE.PerspectiveCamera(65, 16 / 9, 0.1, 200);
    camera.position.set(0, 3.5, 9);
    camera.lookAt(0, 0.5, -10);

    const player = {
      scene, camera, kartGroup, dashes, rumbles, road,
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
    };

    playersRef.current[playerId] = player;
    return player;
  }

  function updatePlayer(p, delta, time) {
    if (p.boostTimer > 0) {
      p.boostTimer -= delta;
      if (p.boostTimer <= 0) p.targetScrollSpeed = ACTIVE_SPEED;
    }
    if (p.spinoutTimer > 0) {
      p.spinoutTimer -= delta;
      if (p.spinoutTimer <= 0) {
        p.targetScrollSpeed = BASE_SPEED;
        p.kartGroup.rotation.y = 0;
      }
    }

    p.scrollSpeed += (p.targetScrollSpeed - p.scrollSpeed) * 3 * delta;
    const scrollAmt = p.scrollSpeed * delta * 30;

    for (const dash of p.dashes) {
      dash.position.z += scrollAmt;
      if (dash.position.z > 12) dash.position.z -= 300;
    }

    for (const r of p.rumbles) {
      r.position.z += scrollAmt;
      if (r.position.z > 12) r.position.z -= 300;
    }

    // Random curves
    p.curvePhase += delta * 0.5 + p.scrollSpeed * delta * 0.1;
    const curveTarget = Math.sin(p.curvePhase) * 0.6 + Math.sin(p.curvePhase * 2.3) * 0.3;
    p.curvature += (curveTarget - p.curvature) * delta * 1.5;

    if (p.spinoutTimer <= 0) {
      p.kartGroup.position.x = p.curvature * 1.5;
      p.kartGroup.rotation.y = -p.curvature * 0.08;
    }

    // Bob
    p.kartGroup.position.y = Math.sin(time * 3) * 0.03 * p.scrollSpeed;

    // Camera lag
    p.camera.position.x += (p.kartGroup.position.x * 0.3 - p.camera.position.x) * delta * 3;
  }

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

    const rendererH = containerSize.h;
    for (const layout of newLayouts) {
      const entry = entries.find(e => e.playerId === layout.playerId);
      if (!entry) continue;
      const p = getOrCreatePlayer(layout.playerId, entry);
      p.viewport = {
        x: layout.x,
        y: rendererH - layout.y - layout.h,
        w: layout.w,
        h: layout.h,
      };
      p.camera.aspect = layout.w / layout.h;
      p.camera.updateProjectionMatrix();
    }
  }, [entries, containerSize, resolvedLayoutMode, ready]);

  useEffect(() => {
    if (!ready || !entries) return;
    for (const entry of entries) {
      const p = playersRef.current[entry.playerId];
      if (!p) continue;
      const now = Date.now();
      const scoreDelta = entry.score - p.lastScore;
      const timeDelta = (now - p.lastScoreTime) / 1000;
      if (scoreDelta > 0) {
        p.targetScrollSpeed = ACTIVE_SPEED + (scoreDelta / Math.max(timeDelta, 0.5)) * 0.3;
        p.lastScore = entry.score;
        p.lastScoreTime = now;
      } else if (timeDelta > 10) {
        p.targetScrollSpeed = BASE_SPEED;
      }
      p.entry = entry;
    }
  }, [entries, ready]);

  useEffect(() => {
    if (!ready || !powerUps?.length) return;
    for (const pu of powerUps) {
      const p = playersRef.current[pu.playerId];
      if (!p) continue;
      p.boostTimer = 3;
      p.targetScrollSpeed = BOOST_SPEED;
    }
  }, [powerUps, ready]);

  useEffect(() => {
    if (!ready || !spinouts?.length) return;
    for (const so of spinouts) {
      const p = playersRef.current[so.playerId];
      if (!p) continue;
      p.spinoutTimer = 2;
      p.targetScrollSpeed = 0;
      const start = p.kartGroup.rotation.y;
      const end = start + Math.PI * 4;
      const duration = 1000;
      const startTime = Date.now();
      const spin = () => {
        const t = Math.min((Date.now() - startTime) / duration, 1);
        p.kartGroup.rotation.y = start + (end - start) * (1 - Math.pow(1 - t, 3));
        if (t < 1) requestAnimationFrame(spin);
      };
      spin();
    }
  }, [spinouts, ready]);

  const getEntry = (playerId) => entries?.find(e => e.playerId === playerId);

  return (
    <div ref={containerRef} style={{ width: '100%', height: '100%', position: 'relative', minHeight: '400px' }}>
      {layouts.map(layout => (
        <PlayerHUD
          key={layout.playerId}
          layout={layout}
          entry={getEntry(layout.playerId)}
          lapThreshold={lapThreshold}
          isHero={layout.isHero}
        />
      ))}

      {ready && (!entries || entries.length === 0) && (
        <div style={{
          position: 'absolute', top: '50%', left: '50%',
          transform: 'translate(-50%, -50%)', textAlign: 'center',
          pointerEvents: 'none',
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
