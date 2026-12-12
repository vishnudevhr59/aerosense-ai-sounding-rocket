import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  ChevronDown,
  ChevronUp,
  Eye,
  Layers,
  Orbit,
  RotateCcw,
  Scan,
  Sparkles,
} from 'lucide-react';
import { ROCKET_COMPONENTS, SENSOR_SPECS } from '../data/rocketComponents';
import { FlightPhaseId, RocketComponentId, SensorId, SensorRuntimeConfig } from '../types/mission';

interface Rocket3DViewportProps {
  vehicleDesignation: string;
  missionDurationSec: number;
  selectedComponent: RocketComponentId;
  onSelectComponent: (id: RocketComponentId) => void;
  missionTimeSec: number;
  currentAltitudeKm: number;
  currentPhase: FlightPhaseId;
  sensorConfigs: Record<SensorId, SensorRuntimeConfig>;
  isSimRunning: boolean;
  onStartSim: () => void;
  onPauseSim: () => void;
  onResetSim: () => void;
}

// Reusable scratch objects outside render loop (zero GC churn)
const _camTargetPos = new THREE.Vector3();
const _orbitTargetPos = new THREE.Vector3();
const _trajPos = new THREE.Vector3();
const _trajNext = new THREE.Vector3();
const _trajDir = new THREE.Vector3();
const _upVec = new THREE.Vector3(0, 1, 0);
const _quat = new THREE.Quaternion();

function detectSoftwareWebGL(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function createHullMarkingsTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;

  // Aerospace satin off-white base
  ctx.fillStyle = '#e5ebf2';
  ctx.fillRect(0, 0, 1024, 1024);

  // Subtle vertical brushed panels
  ctx.strokeStyle = 'rgba(30, 41, 59, 0.14)';
  ctx.lineWidth = 2;
  for (let x = 0; x <= 1024; x += 128) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 1024);
    ctx.stroke();
  }

  // Horizontal panel seams & rivet rows
  for (const y of [160, 420, 690, 910]) {
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.25)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(1024, y);
    ctx.stroke();

    ctx.fillStyle = 'rgba(71, 85, 105, 0.45)';
    for (let x = 16; x < 1024; x += 32) {
      ctx.beginPath();
      ctx.arc(x, y - 10, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // International aerospace high-visibility roll-pattern orange band
  ctx.fillStyle = '#ea580c';
  ctx.fillRect(0, 195, 1024, 110);

  // Charcoal checkerboard roll-rate reference band
  ctx.fillStyle = '#0f172a';
  const sq = 64;
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 16; col++) {
      if ((row + col) % 2 === 0) {
        ctx.fillRect(col * sq, 725 + row * sq, sq, sq);
      }
    }
  }

  // Cyan telemetry stripe
  ctx.fillStyle = '#06b6d4';
  ctx.fillRect(0, 315, 1024, 18);

  // Clean mission stencil typography
  ctx.fillStyle = '#0f172a';
  ctx.font = '700 44px "Chakra Petch", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('AEROSENSE-1', 256, 540);
  ctx.fillText('AEROSENSE-1', 768, 540);

  ctx.fillStyle = '#475569';
  ctx.font = '600 22px "JetBrains Mono", monospace';
  ctx.fillText('ATMOSPHERIC RESEARCH PAYLOAD', 256, 580);
  ctx.fillText('ATMOSPHERIC RESEARCH PAYLOAD', 768, 580);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

function createTurntableTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  const cx = 256;
  const cy = 256;

  ctx.fillStyle = '#0b1222';
  ctx.fillRect(0, 0, 512, 512);

  // Soft radial contact shadow center
  const grad = ctx.createRadialGradient(cx, cy, 10, cx, cy, 245);
  grad.addColorStop(0, 'rgba(2, 6, 23, 0.92)');
  grad.addColorStop(0.45, 'rgba(15, 23, 42, 0.55)');
  grad.addColorStop(1, 'rgba(6, 9, 18, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Calibrated rings
  for (const r of [90, 155, 215, 242]) {
    ctx.strokeStyle = r === 215 ? 'rgba(6, 182, 212, 0.42)' : 'rgba(148, 163, 184, 0.22)';
    ctx.lineWidth = r === 215 ? 2.5 : 1.5;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Degree tick marks
  for (let deg = 0; deg < 360; deg += 15) {
    const rad = (deg * Math.PI) / 180;
    const inner = deg % 45 === 0 ? 196 : 206;
    ctx.strokeStyle = deg % 90 === 0 ? 'rgba(249, 115, 22, 0.65)' : 'rgba(6, 182, 212, 0.35)';
    ctx.lineWidth = deg % 45 === 0 ? 2 : 1;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(rad) * inner, cy + Math.sin(rad) * inner);
    ctx.lineTo(cx + Math.cos(rad) * 215, cy + Math.sin(rad) * 215);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export const Rocket3DViewport: React.FC<Rocket3DViewportProps> = ({
  vehicleDesignation,
  missionDurationSec,
  selectedComponent,
  onSelectComponent,
  missionTimeSec,
  currentAltitudeKm,
  currentPhase,
  sensorConfigs,
  isSimRunning,
  onStartSim,
  onPauseSim,
  onResetSim,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [viewMode, setViewMode] = useState<'inspector' | 'trajectory'>('inspector');
  const [explodedPct, setExplodedPct] = useState(0);
  const [payloadXray, setPayloadXray] = useState(true);
  const [highlightSensors, setHighlightSensors] = useState(true);
  const [dockExpanded, setDockExpanded] = useState(true);
  const [hoveredPart, setHoveredPart] = useState<RocketComponentId | null>(null);
  const [contextLost, setContextLost] = useState(false);

  // Live mutable refs so React state updates never recreate the WebGL context
  const stateRef = useRef({
    selectedComponent,
    viewMode,
    explodedPct,
    payloadXray,
    highlightSensors,
    missionTimeSec,
    missionDurationSec,
    currentPhase,
    sensorConfigs,
    cameraPresetTrigger: 0,
    resetCamTrigger: 0,
  });

  stateRef.current.selectedComponent = selectedComponent;
  stateRef.current.viewMode = viewMode;
  stateRef.current.explodedPct = explodedPct;
  stateRef.current.payloadXray = payloadXray;
  stateRef.current.highlightSensors = highlightSensors;
  stateRef.current.missionTimeSec = missionTimeSec;
  stateRef.current.missionDurationSec = missionDurationSec;
  stateRef.current.currentPhase = currentPhase;
  stateRef.current.sensorConfigs = sensorConfigs;

  const onSelectRef = useRef(onSelectComponent);
  onSelectRef.current = onSelectComponent;

  const requestRenderRef = useRef<() => void>(() => {});

  // Trigger camera focus smoothly when selected component or viewMode changes
  useEffect(() => {
    stateRef.current.cameraPresetTrigger += 1;
    requestRenderRef.current();
  }, [selectedComponent, viewMode]);

  useEffect(() => {
    requestRenderRef.current();
  }, [explodedPct, payloadXray, highlightSensors, missionTimeSec, currentPhase, sensorConfigs]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const width = Math.max(320, container.clientWidth);
    const height = Math.max(360, container.clientHeight);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#060a14');
    scene.fog = new THREE.FogExp2('#060a14', 0.022);

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 160);
    camera.position.set(5.4, 1.8, 6.2);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();

    // Procedural Studio Environment Map for crisp metallic & glass reflections
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmremGenerator.dispose();

    // 3-Point Aerospace Studio Lighting (Warm key + Cool Hemisphere + Cyan/Orange Rims)
    const hemiLight = new THREE.HemisphereLight('#8ec5fc', '#0b1120', 0.85);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight('#fff2df', 2.4);
    keyLight.position.set(6, 10, 7);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 1;
      keyLight.shadow.camera.far = 30;
      keyLight.shadow.camera.left = -6;
      keyLight.shadow.camera.right = 6;
      keyLight.shadow.camera.top = 6;
      keyLight.shadow.camera.bottom = -6;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);

    const cyanRim = new THREE.DirectionalLight('#22d3ee', 1.35);
    cyanRim.position.set(-7, 4, -5);
    scene.add(cyanRim);

    const orangeAccent = new THREE.DirectionalLight('#f97316', 0.75);
    orangeAccent.position.set(4, -3, -6);
    scene.add(orangeAccent);

    // Controls
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.minDistance = 2.0;
    controls.maxDistance = 32.0;
    controls.target.set(0, 0.5, 0);

    // Subtle deep-space instanced starfield
    const starCount = 260;
    const starGeo = new THREE.SphereGeometry(0.045, 6, 6);
    const starMat = new THREE.MeshBasicMaterial({ color: '#cbd5e1' });
    const starsMesh = new THREE.InstancedMesh(starGeo, starMat, starCount);
    const starDummy = new THREE.Object3D();
    const starColor = new THREE.Color();
    for (let i = 0; i < starCount; i++) {
      const r = 28 + ((i * 37) % 35);
      const theta = i * 2.3999632;
      const phi = Math.acos(1 - (2 * (i + 0.5)) / starCount);
      starDummy.position.set(
        r * Math.sin(phi) * Math.cos(theta),
        r * Math.cos(phi),
        r * Math.sin(phi) * Math.sin(theta)
      );
      const s = 0.5 + (i % 5) * 0.25;
      starDummy.scale.setScalar(s);
      starDummy.updateMatrix();
      starsMesh.setMatrixAt(i, starDummy.matrix);
      starColor.setHex(i % 7 === 0 ? 0x67e8f9 : i % 11 === 0 ? 0xfdba74 : 0xe2e8f0);
      starsMesh.setColorAt(i, starColor);
    }
    starsMesh.computeBoundingSphere();
    scene.add(starsMesh);

    // =========================================================================
    // INSPECTOR STAGE (Turntable Ground Pedestal)
    // =========================================================================
    const inspectorStage = new THREE.Group();
    const turntableTex = createTurntableTexture(maxAnisotropy);
    const pedestalMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(2.55, 2.8, 0.14, 64),
      new THREE.MeshStandardMaterial({
        map: turntableTex,
        roughness: 0.55,
        metalness: 0.35,
      })
    );
    pedestalMesh.position.y = -3.45;
    pedestalMesh.receiveShadow = true;
    inspectorStage.add(pedestalMesh);

    const ringEdge = new THREE.Mesh(
      new THREE.TorusGeometry(2.55, 0.025, 12, 72),
      new THREE.MeshStandardMaterial({
        color: '#06b6d4',
        emissive: '#0891b2',
        emissiveIntensity: 0.65,
        roughness: 0.25,
        metalness: 0.8,
      })
    );
    ringEdge.rotation.x = Math.PI / 2;
    ringEdge.position.y = -3.37;
    inspectorStage.add(ringEdge);
    scene.add(inspectorStage);

    // =========================================================================
    // COMPOSITE SOUNDING ROCKET (6 Inspectable Sections, 12+ Procedural Parts)
    // =========================================================================
    const rocketRoot = new THREE.Group();
    scene.add(rocketRoot);

    const hullTex = createHullMarkingsTexture(maxAnisotropy);

    // Shared calibrated PBR materials (varying roughness >= 0.25 across adjacent parts)
    const matNose = new THREE.MeshPhysicalMaterial({
      color: '#f1f5f9',
      roughness: 0.22,
      metalness: 0.12,
      clearcoat: 0.85,
      clearcoatRoughness: 0.15,
    });
    const matTitanium = new THREE.MeshStandardMaterial({
      color: '#94a3b8',
      roughness: 0.24,
      metalness: 0.92,
    });
    const matPayloadShell = new THREE.MeshPhysicalMaterial({
      color: '#38bdf8',
      roughness: 0.14,
      metalness: 0.15,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const matAnodizedDark = new THREE.MeshStandardMaterial({
      color: '#1e293b',
      roughness: 0.52,
      metalness: 0.65,
    });
    const matSensorGold = new THREE.MeshStandardMaterial({
      color: '#f59e0b',
      roughness: 0.22,
      metalness: 0.88,
    });
    const matAvionicsHull = new THREE.MeshStandardMaterial({
      color: '#1e293b',
      roughness: 0.58,
      metalness: 0.35,
    });
    const matRecoveryHull = new THREE.MeshStandardMaterial({
      color: '#ea580c',
      roughness: 0.38,
      metalness: 0.22,
    });
    const matStructuralHull = new THREE.MeshStandardMaterial({
      map: hullTex,
      roughness: 0.34,
      metalness: 0.28,
    });
    const matFinCarbon = new THREE.MeshStandardMaterial({
      color: '#0f172a',
      roughness: 0.45,
      metalness: 0.5,
    });
    const matFinTrim = new THREE.MeshStandardMaterial({
      color: '#f97316',
      roughness: 0.28,
      metalness: 0.3,
    });

    const sectionGroups: Record<RocketComponentId, THREE.Group> = {
      noseCone: new THREE.Group(),
      payloadCompartment: new THREE.Group(),
      sensorModule: new THREE.Group(),
      avionicsCompartment: new THREE.Group(),
      recoverySystem: new THREE.Group(),
      structuralBody: new THREE.Group(),
    };

    const baseSectionY: Record<RocketComponentId, number> = {
      noseCone: 2.38,
      payloadCompartment: 1.28,
      sensorModule: 1.28,
      avionicsCompartment: 0.25,
      recoverySystem: -0.78,
      structuralBody: -2.28,
    };

    const explodeOffsetY: Record<RocketComponentId, number> = {
      noseCone: 1.55,
      payloadCompartment: 0.82,
      sensorModule: 0.82,
      avionicsCompartment: 0.05,
      recoverySystem: -0.68,
      structuralBody: -1.42,
    };

    const clickableMeshes: THREE.Object3D[] = [];
    const registerClickable = (mesh: THREE.Object3D, partId: RocketComponentId) => {
      mesh.userData.partId = partId;
      clickableMeshes.push(mesh);
    };

    // --- SECTION 1: NOSE CONE (Von Karman Ogive via LatheGeometry) ---
    const nosePoints: THREE.Vector2[] = [];
    const noseHeight = 1.48;
    const baseRadius = 0.36;
    for (let i = 0; i <= 24; i++) {
      const t = i / 24;
      const y = t * noseHeight;
      // Smooth ogive curve
      const r = baseRadius * Math.pow(Math.max(0, 1 - t), 0.62);
      nosePoints.push(new THREE.Vector2(Math.max(0.008, r), y));
    }
    const noseGeo = new THREE.LatheGeometry(nosePoints, 40);
    const noseMesh = new THREE.Mesh(noseGeo, matNose);
    noseMesh.castShadow = true;
    registerClickable(noseMesh, 'noseCone');
    sectionGroups.noseCone.add(noseMesh);

    // Titanium tip cap & base collar
    const tipMesh = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.22, 24), matTitanium);
    tipMesh.position.y = noseHeight - 0.06;
    registerClickable(tipMesh, 'noseCone');
    sectionGroups.noseCone.add(tipMesh);

    const noseCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.37, 0.37, 0.09, 36), matTitanium);
    noseCollar.position.y = 0.02;
    registerClickable(noseCollar, 'noseCone');
    sectionGroups.noseCone.add(noseCollar);

    // --- SECTION 2: PAYLOAD COMPARTMENT (Ventilated Bay + Cutaway Shell) ---
    const payloadShell = new THREE.Mesh(
      new THREE.CylinderGeometry(0.36, 0.36, 1.06, 40, 1, true),
      matPayloadShell
    );
    payloadShell.position.y = 0.53;
    payloadShell.renderOrder = 3;
    registerClickable(payloadShell, 'payloadCompartment');
    sectionGroups.payloadCompartment.add(payloadShell);

    // Upper & lower machined aluminum bulkheads
    const payTopBulkhead = new THREE.Mesh(
      new THREE.CylinderGeometry(0.365, 0.365, 0.07, 36),
      matTitanium
    );
    payTopBulkhead.position.y = 1.04;
    registerClickable(payTopBulkhead, 'payloadCompartment');
    sectionGroups.payloadCompartment.add(payTopBulkhead);

    const payBotBulkhead = new THREE.Mesh(
      new THREE.CylinderGeometry(0.365, 0.365, 0.07, 36),
      matTitanium
    );
    payBotBulkhead.position.y = 0.02;
    registerClickable(payBotBulkhead, 'payloadCompartment');
    sectionGroups.payloadCompartment.add(payBotBulkhead);

    // 4 Structural standoffs inside payload bay
    for (let i = 0; i < 4; i++) {
      const angle = (i * Math.PI) / 2 + Math.PI / 4;
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.0, 12), matTitanium);
      rod.position.set(Math.cos(angle) * 0.29, 0.53, Math.sin(angle) * 0.29);
      registerClickable(rod, 'payloadCompartment');
      sectionGroups.payloadCompartment.add(rod);

      // Flush static pressure sampling port rings
      const port = new THREE.Mesh(new THREE.TorusGeometry(0.042, 0.01, 10, 20), matSensorGold);
      port.position.set(Math.cos(angle) * 0.362, 0.53, Math.sin(angle) * 0.362);
      port.lookAt(Math.cos(angle) * 2, 0.53, Math.sin(angle) * 2);
      registerClickable(port, 'payloadCompartment');
      sectionGroups.payloadCompartment.add(port);
    }

    // --- SECTION 3: MULTI-PROBE SENSOR MODULE (Inside Payload Bay) ---
    const sensorHub = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.22, 0.58, 24),
      matAnodizedDark
    );
    sensorHub.position.y = 0.53;
    registerClickable(sensorHub, 'sensorModule');
    sectionGroups.sensorModule.add(sensorHub);

    // Two internal mounting decks
    for (const dy of [0.3, 0.76]) {
      const deck = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.035, 32), matSensorGold);
      deck.position.y = dy;
      registerClickable(deck, 'sensorModule');
      sectionGroups.sensorModule.add(deck);
    }

    // Individual illuminated sensor probe nodes representing the 7 payload sensors
    const sensorNodeMeshes: Partial<Record<SensorId, THREE.Mesh>> = {};
    SENSOR_SPECS.forEach((spec, idx) => {
      const angle = (idx / SENSOR_SPECS.length) * Math.PI * 2;
      const yPos = 0.36 + (idx % 3) * 0.17;
      const probeMat = new THREE.MeshStandardMaterial({
        color: spec.accentColor,
        emissive: spec.accentColor,
        emissiveIntensity: 0.85,
        roughness: 0.2,
        metalness: 0.4,
      });
      const probe = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.09, 0.14), probeMat);
      probe.position.set(Math.cos(angle) * 0.25, yPos, Math.sin(angle) * 0.25);
      probe.lookAt(0, yPos, 0);
      registerClickable(probe, 'sensorModule');
      sectionGroups.sensorModule.add(probe);
      sensorNodeMeshes[spec.id] = probe;
    });

    // External cyan highlight halo ring around sensor bay
    const sensorHalo = new THREE.Mesh(
      new THREE.TorusGeometry(0.42, 0.012, 12, 48),
      new THREE.MeshBasicMaterial({ color: '#22d3ee', transparent: true, opacity: 0.85 })
    );
    sensorHalo.rotation.x = Math.PI / 2;
    sensorHalo.position.y = 0.53;
    sectionGroups.sensorModule.add(sensorHalo);

    // --- SECTION 4: AVIONICS & TELEMETRY COMPARTMENT ---
    const avionicsBody = new THREE.Mesh(
      new THREE.CylinderGeometry(0.36, 0.36, 0.96, 40),
      matAvionicsHull
    );
    avionicsBody.position.y = 0.48;
    avionicsBody.castShadow = true;
    registerClickable(avionicsBody, 'avionicsCompartment');
    sectionGroups.avionicsCompartment.add(avionicsBody);

    // Conformal S-band telemetry patch antennas around exterior
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      const patch = new THREE.Mesh(
        new THREE.BoxGeometry(0.16, 0.28, 0.025),
        new THREE.MeshStandardMaterial({
          color: '#06b6d4',
          emissive: '#0891b2',
          emissiveIntensity: 0.35,
          roughness: 0.3,
          metalness: 0.6,
        })
      );
      patch.position.set(Math.cos(a) * 0.362, 0.5, Math.sin(a) * 0.362);
      patch.rotation.y = -a + Math.PI / 2;
      registerClickable(patch, 'avionicsCompartment');
      sectionGroups.avionicsCompartment.add(patch);
    }

    const avionicsRing = new THREE.Mesh(
      new THREE.CylinderGeometry(0.372, 0.372, 0.06, 36),
      matTitanium
    );
    avionicsRing.position.y = 0.03;
    registerClickable(avionicsRing, 'avionicsCompartment');
    sectionGroups.avionicsCompartment.add(avionicsRing);

    // --- SECTION 5: RECOVERY SYSTEM BAY ---
    const recoveryBody = new THREE.Mesh(
      new THREE.CylinderGeometry(0.36, 0.36, 0.95, 40),
      matRecoveryHull
    );
    recoveryBody.position.y = 0.475;
    recoveryBody.castShadow = true;
    registerClickable(recoveryBody, 'recoverySystem');
    sectionGroups.recoverySystem.add(recoveryBody);

    // Coupler band
    const recoveryCollar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.372, 0.372, 0.07, 36),
      matTitanium
    );
    recoveryCollar.position.y = 0.04;
    registerClickable(recoveryCollar, 'recoverySystem');
    sectionGroups.recoverySystem.add(recoveryCollar);

    // Conceptual Deployable Parachute Canopy (visible during Recovery phase in trajectory mode)
    const parachuteGroup = new THREE.Group();
    const chuteCanopy = new THREE.Mesh(
      new THREE.SphereGeometry(1.15, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.52),
      new THREE.MeshStandardMaterial({
        color: '#f97316',
        roughness: 0.65,
        metalness: 0.05,
        side: THREE.DoubleSide,
      })
    );
    chuteCanopy.position.y = 2.6;
    parachuteGroup.add(chuteCanopy);

    const cordMat = new THREE.LineBasicMaterial({ color: '#e2e8f0', transparent: true, opacity: 0.7 });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const pts = [
        new THREE.Vector3(0, 0.9, 0),
        new THREE.Vector3(Math.cos(a) * 1.12, 2.55, Math.sin(a) * 1.12),
      ];
      const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), cordMat);
      parachuteGroup.add(line);
    }
    parachuteGroup.visible = false;
    sectionGroups.recoverySystem.add(parachuteGroup);

    // --- SECTION 6: STRUCTURAL BODY & AERODYNAMIC FINS (Conceptual Exterior) ---
    const lowerHull = new THREE.Mesh(
      new THREE.CylinderGeometry(0.36, 0.36, 1.48, 40),
      matStructuralHull
    );
    lowerHull.position.y = 0.74;
    lowerHull.castShadow = true;
    registerClickable(lowerHull, 'structuralBody');
    sectionGroups.structuralBody.add(lowerHull);

    // Tapered aerodynamic boat-tail fairing (educational structural cap only)
    const boatTail = new THREE.Mesh(
      new THREE.CylinderGeometry(0.36, 0.25, 0.28, 36),
      matAnodizedDark
    );
    boatTail.position.y = -0.14;
    registerClickable(boatTail, 'structuralBody');
    sectionGroups.structuralBody.add(boatTail);

    // 4 Beveled ExtrudeGeometry Swept Trapezoidal Fins
    const finShape = new THREE.Shape();
    finShape.moveTo(0, 0);
    finShape.lineTo(0.64, -0.18);
    finShape.lineTo(0.64, -0.58);
    finShape.lineTo(0, -0.78);
    finShape.closePath();

    const finGeo = new THREE.ExtrudeGeometry(finShape, {
      depth: 0.035,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.008,
      bevelSegments: 2,
    });
    finGeo.translate(0, 0, -0.0175);

    for (let i = 0; i < 4; i++) {
      const angle = (i * Math.PI) / 2;
      const finHolder = new THREE.Group();
      finHolder.rotation.y = angle;

      const finMesh = new THREE.Mesh(finGeo, i % 2 === 0 ? matFinCarbon : matFinTrim);
      finMesh.position.set(0.34, 0.68, 0);
      finMesh.castShadow = true;
      registerClickable(finMesh, 'structuralBody');
      finHolder.add(finMesh);

      sectionGroups.structuralBody.add(finHolder);
    }

    // Add all 6 sections to rocketRoot at their assembled Y coordinates
    (Object.keys(sectionGroups) as RocketComponentId[]).forEach((id) => {
      sectionGroups[id].position.y = baseSectionY[id];
      rocketRoot.add(sectionGroups[id]);
    });

    // Selection highlight bracket ring
    const selectionRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.52, 0.016, 12, 48),
      new THREE.MeshBasicMaterial({ color: '#fb923c' })
    );
    selectionRing.rotation.x = Math.PI / 2;
    rocketRoot.add(selectionRing);

    // =========================================================================
    // 3D SIMULATED FLIGHT TRAJECTORY CORRIDOR GROUP
    // =========================================================================
    const trajectoryGroup = new THREE.Group();
    trajectoryGroup.visible = false;

    // Ground plane grid & launch pad
    const launchGrid = new THREE.GridHelper(28, 28, '#1e3a5f', '#0f1c33');
    launchGrid.position.y = -3.4;
    trajectoryGroup.add(launchGrid);

    // Parabolic 3D trajectory curve (x: -9 -> +9 downrange, y: -3.3 -> +6.8 apogee)
    const curvePts: THREE.Vector3[] = [];
    for (let i = 0; i <= 60; i++) {
      const u = i / 60;
      const x = -9 + u * 18;
      const altNorm = Math.sin(u * Math.PI);
      const y = -3.2 + Math.pow(altNorm, 0.85) * 9.8;
      const z = Math.sin(u * Math.PI * 1.4) * 1.4;
      curvePts.push(new THREE.Vector3(x, y, z));
    }
    const trajCurve = new THREE.CatmullRomCurve3(curvePts);
    const trajTube = new THREE.Mesh(
      new THREE.TubeGeometry(trajCurve, 120, 0.045, 8, false),
      new THREE.MeshBasicMaterial({ color: '#06b6d4', transparent: true, opacity: 0.78 })
    );
    trajectoryGroup.add(trajTube);

    // Atmospheric strata reference planes/rings (Troposphere 11km, Stratosphere 30km, Apogee 50km)
    const layerHeights = [
      { y: -1.1, color: '#38bdf8' },
      { y: 2.5, color: '#22d3ee' },
      { y: 6.4, color: '#fb923c' },
    ];
    layerHeights.forEach((lh) => {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(8.2, 8.32, 64),
        new THREE.MeshBasicMaterial({
          color: lh.color,
          transparent: true,
          opacity: 0.22,
          side: THREE.DoubleSide,
        })
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.y = lh.y;
      trajectoryGroup.add(ring);
    });

    // Launch pad & Recovery landing beacon markers
    const padMarker = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.55, 0.14, 24),
      new THREE.MeshStandardMaterial({ color: '#06b6d4', emissive: '#0891b2', emissiveIntensity: 0.7 })
    );
    padMarker.position.set(-9, -3.32, 0);
    trajectoryGroup.add(padMarker);

    const recoveryMarker = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.55, 0.14, 24),
      new THREE.MeshStandardMaterial({ color: '#f97316', emissive: '#ea580c', emissiveIntensity: 0.7 })
    );
    recoveryMarker.position.set(9, -3.32, 0);
    trajectoryGroup.add(recoveryMarker);

    scene.add(trajectoryGroup);

    // =========================================================================
    // RAYCASTING INTERACTION (Click to Inspect + Throttled Hover)
    // =========================================================================
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let pointerDownX = 0;
    let pointerDownY = 0;
    let lastHoverTs = 0;

    const updatePointer = (ev: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
    };

    const onPointerDown = (ev: PointerEvent) => {
      pointerDownX = ev.clientX;
      pointerDownY = ev.clientY;
    };

    const onPointerUp = (ev: PointerEvent) => {
      const dist = Math.hypot(ev.clientX - pointerDownX, ev.clientY - pointerDownY);
      if (dist > 6 || stateRef.current.viewMode !== 'inspector') return;
      updatePointer(ev);
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(clickableMeshes, false);
      if (hits.length > 0) {
        const partId = hits[0].object.userData.partId as RocketComponentId | undefined;
        if (partId) {
          onSelectRef.current(partId);
        }
      }
    };

    const onPointerMove = (ev: PointerEvent) => {
      const now = performance.now();
      if (now - lastHoverTs < 65 || stateRef.current.viewMode !== 'inspector') return;
      lastHoverTs = now;
      updatePointer(ev);
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(clickableMeshes, false);
      if (hits.length > 0) {
        const partId = hits[0].object.userData.partId as RocketComponentId | undefined;
        renderer.domElement.style.cursor = partId ? 'pointer' : 'grab';
        setHoveredPart(partId ?? null);
      } else {
        renderer.domElement.style.cursor = 'grab';
        setHoveredPart(null);
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointermove', onPointerMove);

    // WebGL Context Loss safety
    const onContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onContextRestored = () => {
      setContextLost(false);
      requestRender();
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    // Smooth camera preset transition state (cancelled immediately on user OrbitControls interaction)
    let isCameraGliding = false;
    let lastPresetTrigger = -1;
    let lastResetTrigger = -1;

    controls.addEventListener('start', () => {
      isCameraGliding = false;
    });
    controls.addEventListener('change', () => {
      requestRender();
    });

    // ResizeObserver for crisp layout adaptation
    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(300, entry.contentRect.width);
        const h = Math.max(320, entry.contentRect.height);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
        requestRender();
      }
    });
    resizeObserver.observe(container);

    // =========================================================================
    // PACED ANIMATION LOOP (Software-WebGL Safe via afterDraw)
    // =========================================================================
    let frameId = 0;
    let disposed = false;
    let renderBusy = false;
    let renderDirty = false;
    let currentExplode = 0;
    let lastFrameTime = performance.now();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function applySceneState(dt: number) {
      const st = stateRef.current;

      // Detect camera preset trigger
      if (st.cameraPresetTrigger !== lastPresetTrigger || st.resetCamTrigger !== lastResetTrigger) {
        lastPresetTrigger = st.cameraPresetTrigger;
        lastResetTrigger = st.resetCamTrigger;
        isCameraGliding = true;
        if (st.viewMode === 'trajectory') {
          _orbitTargetPos.set(0, 1.4, 0);
          _camTargetPos.set(0, 4.5, 19.5);
        } else {
          const comp =
            ROCKET_COMPONENTS.find((c) => c.id === st.selectedComponent) ?? ROCKET_COMPONENTS[1];
          const expFactor = st.explodedPct / 100;
          const targetY =
            baseSectionY[comp.id] + explodeOffsetY[comp.id] * expFactor + 0.48;
          _orbitTargetPos.set(0, targetY, 0);
          _camTargetPos.set(comp.cameraDistance * 1.15, targetY + 0.6, comp.cameraDistance * 1.28);
        }
      }

      // Smoothly damp exploded view separation
      const targetExplode = st.viewMode === 'inspector' ? st.explodedPct / 100 : 0;
      currentExplode = THREE.MathUtils.damp(currentExplode, targetExplode, 7, dt);

      (Object.keys(sectionGroups) as RocketComponentId[]).forEach((id) => {
        sectionGroups[id].position.y = baseSectionY[id] + explodeOffsetY[id] * currentExplode;
      });

      // Payload shell cutaway opacity
      matPayloadShell.opacity = st.payloadXray ? 0.24 : 0.92;
      matPayloadShell.color.set(st.payloadXray ? '#38bdf8' : '#cbd5e1');

      // Sensor probe highlight states
      sensorHalo.visible = st.highlightSensors && st.viewMode === 'inspector';
      (Object.keys(sensorNodeMeshes) as SensorId[]).forEach((sId) => {
        const m = sensorNodeMeshes[sId];
        if (!m) return;
        const mat = m.material as THREE.MeshStandardMaterial;
        const enabled = st.sensorConfigs[sId]?.enabled ?? true;
        mat.emissiveIntensity = !enabled ? 0.05 : st.highlightSensors ? 1.25 : 0.35;
        mat.opacity = enabled ? 1.0 : 0.35;
        mat.transparent = !enabled;
      });

      // Mode positioning: Inspector turntable vs 3D Trajectory Corridor
      if (st.viewMode === 'inspector') {
        inspectorStage.visible = true;
        trajectoryGroup.visible = false;
        rocketRoot.position.set(0, 0, 0);
        rocketRoot.scale.setScalar(1);
        rocketRoot.rotation.set(0, rocketRoot.rotation.y + (isSoftwareGl ? 0 : dt * 0.14), 0);
        selectionRing.visible = true;
        const selY =
          baseSectionY[st.selectedComponent] +
          explodeOffsetY[st.selectedComponent] * currentExplode +
          0.48;
        selectionRing.position.y = THREE.MathUtils.damp(selectionRing.position.y, selY, 10, dt);
        parachuteGroup.visible = st.selectedComponent === 'recoverySystem';
      } else {
        inspectorStage.visible = false;
        trajectoryGroup.visible = true;
        selectionRing.visible = false;
        rocketRoot.scale.setScalar(0.32);

        const flightU = Math.max(
          0.005,
          Math.min(0.995, st.missionTimeSec / Math.max(1, st.missionDurationSec))
        );
        trajCurve.getPointAt(flightU, _trajPos);
        trajCurve.getPointAt(Math.min(0.999, flightU + 0.01), _trajNext);
        rocketRoot.position.copy(_trajPos);

        if (st.currentPhase === 'recovery' || st.currentPhase === 'completed') {
          rocketRoot.quaternion.identity();
          parachuteGroup.visible = st.currentPhase === 'recovery';
        } else {
          parachuteGroup.visible = false;
          _trajDir.subVectors(_trajNext, _trajPos).normalize();
          _quat.setFromUnitVectors(_upVec, _trajDir);
          rocketRoot.quaternion.copy(_quat);
        }
      }

      // Smooth camera glide
      if (isCameraGliding) {
        const alpha = 1 - Math.exp(-5.5 * dt);
        camera.position.lerp(_camTargetPos, alpha);
        controls.target.lerp(_orbitTargetPos, alpha);
        if (
          camera.position.distanceTo(_camTargetPos) < 0.04 &&
          controls.target.distanceTo(_orbitTargetPos) < 0.04
        ) {
          isCameraGliding = false;
        }
      }

      controls.update();
      return (
        isCameraGliding ||
        Math.abs(currentExplode - targetExplode) > 0.002 ||
        (!isSoftwareGl && st.viewMode === 'inspector')
      );
    }

    function requestRender() {
      if (disposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        if (disposed) return;
        renderDirty = false;
        const now = performance.now();
        const dt = Math.min(0.06, Math.max(0.001, (now - lastFrameTime) / 1000));
        lastFrameTime = now;

        const needsMore = applySceneState(dt);
        renderer.render(scene, camera);

        const done = () => {
          if (disposed) return;
          renderBusy = false;
          if (renderDirty || needsMore) {
            requestRender();
          }
        };

        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    }

    requestRenderRef.current = requestRender;

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }
    requestRender();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      controls.dispose();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);

      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.Line) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m.dispose());
          } else {
            obj.material.dispose();
          }
        }
      });
      hullTex.dispose();
      turntableTex.dispose();
      envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  const activeInfo =
    ROCKET_COMPONENTS.find((c) => c.id === selectedComponent) ?? ROCKET_COMPONENTS[1];

  const handleResetView = () => {
    setExplodedPct(0);
    setViewMode('inspector');
    stateRef.current.resetCamTrigger += 1;
    requestRenderRef.current();
  };

  return (
    <div className="relative w-full h-[640px] lg:h-[700px] rounded-xl overflow-hidden border border-slate-800 bg-[#060a14]">
      {/* Isolated WebGL mount container */}
      <div ref={mountRef} className="w-full h-full" />

      {/* Minimal top-left HUD title (solid dark rgba, no backdrop-filter over WebGL) */}
      <div className="pointer-events-none absolute top-4 left-4 z-10 max-w-md">
        <div
          className="px-3.5 py-2.5 rounded-lg border border-slate-700/70"
          style={{ backgroundColor: 'rgba(8, 13, 25, 0.92)' }}
        >
          <p className="text-[11px] font-mono text-cyan-400">
            {vehicleDesignation} Conceptual 3D Model · Drag to Orbit · Scroll to Zoom
          </p>
          <h3 className="font-display text-base font-semibold text-slate-100 mt-0.5">
            {viewMode === 'inspector' ? activeInfo.name : 'Simulated 3D Sub-Orbital Flight Corridor'}
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">
            {viewMode === 'inspector'
              ? `${activeInfo.zoneLabel} · ${activeInfo.dimensions}`
              : `Simulated Altitude: ${currentAltitudeKm.toFixed(2)} km · Phase: ${currentPhase.replace('-', ' ')}`}
          </p>
          {hoveredPart && viewMode === 'inspector' && (
            <p className="text-[11px] font-mono text-orange-400 mt-1">
              Click to inspect: {ROCKET_COMPONENTS.find((c) => c.id === hoveredPart)?.name}
            </p>
          )}
        </div>
      </div>

      {/* WebGL fallback notice if context is lost */}
      {contextLost && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#060a14]/95 p-6 text-center">
          <div className="max-w-sm">
            <p className="font-display text-lg font-semibold text-slate-100">
              3D WebGL Context Interrupted
            </p>
            <p className="text-sm text-slate-400 mt-1">
              Graphics context is restoring. Component specifications remain fully accessible below.
            </p>
          </div>
        </div>
      )}

      {/* Unified Collapsible Bottom Control Dock (Zero Viewport Occlusion) */}
      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-10 w-[min(920px,95%)] flex flex-col items-center">
        <button
          type="button"
          onClick={() => setDockExpanded((v) => !v)}
          className="mb-1.5 inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium text-slate-200 border border-slate-700/80 hover:border-cyan-500/60 transition-colors cursor-pointer"
          style={{ backgroundColor: 'rgba(10, 16, 30, 0.94)' }}
        >
          {dockExpanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
          <span>{dockExpanded ? 'Hide 3D Controls' : 'Show 3D Controls'}</span>
        </button>

        {dockExpanded && (
          <div
            className="w-full rounded-xl border border-slate-700/80 p-3.5 space-y-3"
            style={{ backgroundColor: 'rgba(9, 14, 26, 0.95)' }}
          >
            {/* Row 1: Mode Switch, Exploded View Slider, Toggles & Reset */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-900 border border-slate-800">
                <button
                  type="button"
                  onClick={() => setViewMode('inspector')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                    viewMode === 'inspector'
                      ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Scan className="w-3.5 h-3.5" />
                  Component Inspector
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('trajectory')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                    viewMode === 'trajectory'
                      ? 'bg-orange-500/20 text-orange-300 border border-orange-500/40'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Orbit className="w-3.5 h-3.5" />
                  3D Flight Trajectory
                </button>
              </div>

              {viewMode === 'inspector' ? (
                <div className="flex flex-wrap items-center gap-3">
                  <label className="flex items-center gap-2 text-xs text-slate-300">
                    <Layers className="w-3.5 h-3.5 text-cyan-400" />
                    <span className="whitespace-nowrap">Exploded View</span>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={explodedPct}
                      onChange={(e) => setExplodedPct(Number(e.target.value))}
                      className="w-24 accent-cyan-400 cursor-pointer"
                    />
                    <span className="font-mono tabular-nums text-cyan-300 w-9 text-right">
                      {explodedPct}%
                    </span>
                  </label>

                  <button
                    type="button"
                    onClick={() => setPayloadXray((v) => !v)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium border whitespace-nowrap transition-colors cursor-pointer ${
                      payloadXray
                        ? 'border-cyan-500/50 bg-cyan-500/15 text-cyan-200'
                        : 'border-slate-700 bg-slate-900 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <Eye className="w-3.5 h-3.5" />
                    Payload Cutaway
                  </button>

                  <button
                    type="button"
                    onClick={() => setHighlightSensors((v) => !v)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium border whitespace-nowrap transition-colors cursor-pointer ${
                      highlightSensors
                        ? 'border-orange-500/50 bg-orange-500/15 text-orange-200'
                        : 'border-slate-700 bg-slate-900 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    Sensor Nodes
                  </button>

                  <button
                    type="button"
                    onClick={handleResetView}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium border border-slate-700 bg-slate-900 text-slate-300 hover:text-white hover:border-slate-500 whitespace-nowrap cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Reset View
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={isSimRunning ? onPauseSim : onStartSim}
                    className="px-3 py-1.5 rounded-md text-xs font-medium bg-cyan-500 text-slate-950 hover:bg-cyan-400 whitespace-nowrap cursor-pointer"
                  >
                    {isSimRunning ? 'Pause Flight' : 'Animate Trajectory'}
                  </button>
                  <button
                    type="button"
                    onClick={onResetSim}
                    className="px-3 py-1.5 rounded-md text-xs font-medium border border-slate-700 bg-slate-900 text-slate-200 hover:border-slate-500 whitespace-nowrap cursor-pointer"
                  >
                    Reset Trajectory
                  </button>
                </div>
              )}
            </div>

            {/* Row 2: Clickable Rocket Component Selector */}
            {viewMode === 'inspector' && (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-1.5 pt-2 border-t border-slate-800/80">
                {ROCKET_COMPONENTS.map((comp) => {
                  const active = comp.id === selectedComponent;
                  return (
                    <button
                      key={comp.id}
                      type="button"
                      onClick={() => onSelectComponent(comp.id)}
                      className={`px-2.5 py-1.5 rounded-md text-left text-xs transition-colors cursor-pointer truncate ${
                        active
                          ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-500/50 font-semibold'
                          : 'bg-slate-900/80 text-slate-400 border border-slate-800 hover:text-slate-200 hover:border-slate-700'
                      }`}
                    >
                      {comp.name.replace(' Compartment', '').replace(' Fairing', '').replace(' System Bay', '')}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
