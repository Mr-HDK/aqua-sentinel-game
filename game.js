import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.164.1/build/three.module.js";

const canvas = document.querySelector("#game-canvas");
const startButton = document.querySelector("#start-button");
const waterScore = document.querySelector("#water-score");
const heatScore = document.querySelector("#heat-score");
const repairScore = document.querySelector("#repair-score");
const missionTime = document.querySelector("#mission-time");
const message = document.querySelector("#message");

const facts = [
  "Tiny repairs matter: leaks can waste thousands of liters of treated water each year.",
  "Wetlands behave like living filters, slowing floods and cleaning runoff before it reaches rivers.",
  "Lower heat means lower evaporation. Shade, trees, and efficient energy help protect water supplies.",
  "Pollution travels downstream. Keeping trash and chemicals out of drains protects whole watersheds.",
  "Saving water also saves energy because pumping, heating, and cleaning water all use power."
];

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x06131d, 0.026);

const camera = new THREE.PerspectiveCamera(72, window.innerWidth / window.innerHeight, 0.1, 240);
camera.position.set(0, 5.2, 18);

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const clock = new THREE.Clock();
const player = {
  position: new THREE.Vector3(0, 4.4, 18),
  yaw: 0,
  pitch: -0.05,
  cleanWater: 0,
  heat: 72,
  repaired: 0,
  seconds: 180,
  active: false,
  won: false
};

const keys = new Set();
const drops = [];
const smog = [];
const beacons = [];
const rings = [];
const particles = [];
let audio;
let factIndex = 0;
let pulseCooldown = 0;

const colors = {
  water: 0x46ecff,
  algae: 0x35d26f,
  coral: 0xff6655,
  amber: 0xffd166,
  smog: 0x5f6770
};

setupWorld();
resize();
showMessage("Pilot the purifier drone. Collect blue water cores, avoid smog, and repair all five beacons.");
requestAnimationFrame(tick);

startButton.addEventListener("click", () => {
  player.active = true;
  startButton.classList.add("is-hidden");
  ensureAudio();
  audio.startAmbience();
  playTone("start");
  showMessage("Mission live. Blue cores purify water. Orange smog raises heat stress.");
});

window.addEventListener("keydown", (event) => {
  keys.add(event.key.toLowerCase());
  if (event.code === "Space") {
    event.preventDefault();
    triggerPulse();
  }
});

window.addEventListener("keyup", (event) => keys.delete(event.key.toLowerCase()));
window.addEventListener("resize", resize);

window.addEventListener("pointermove", (event) => {
  if (!player.active) return;
  const sensitivity = 0.0022;
  player.yaw -= event.movementX * sensitivity;
  player.pitch -= event.movementY * sensitivity;
  player.pitch = THREE.MathUtils.clamp(player.pitch, -0.55, 0.38);
});

canvas.addEventListener("click", () => {
  if (player.active && document.pointerLockElement !== canvas) {
    canvas.requestPointerLock?.();
  }
});

function setupWorld() {
  scene.background = new THREE.Color(0x07111d);

  const hemi = new THREE.HemisphereLight(0x8df7ff, 0x061018, 1.2);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xfff0c2, 2.15);
  sun.position.set(-18, 32, 14);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 80;
  sun.shadow.camera.left = -38;
  sun.shadow.camera.right = 38;
  sun.shadow.camera.top = 38;
  sun.shadow.camera.bottom = -38;
  scene.add(sun);

  const ocean = new THREE.Mesh(
    new THREE.PlaneGeometry(260, 260, 90, 90),
    new THREE.MeshStandardMaterial({
      color: 0x0b6572,
      emissive: 0x062933,
      metalness: 0.18,
      roughness: 0.48,
      transparent: true,
      opacity: 0.82
    })
  );
  ocean.rotation.x = -Math.PI / 2;
  ocean.receiveShadow = true;
  scene.add(ocean);

  const grid = new THREE.GridHelper(180, 44, 0x5ef7ff, 0x173848);
  grid.position.y = 0.04;
  grid.material.transparent = true;
  grid.material.opacity = 0.22;
  scene.add(grid);

  const islandMaterial = new THREE.MeshStandardMaterial({ color: 0x1f8f73, roughness: 0.88 });
  for (let i = 0; i < 26; i += 1) {
    const radius = THREE.MathUtils.randFloat(1.5, 5.8);
    const island = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.7, radius, THREE.MathUtils.randFloat(0.4, 1.3), 8), islandMaterial);
    island.position.set(THREE.MathUtils.randFloatSpread(92), 0.12, THREE.MathUtils.randFloatSpread(92));
    island.castShadow = true;
    island.receiveShadow = true;
    scene.add(island);
    addTrees(island.position, Math.ceil(radius));
  }

  createSkyRings();
  createBeaconNetwork();
  createDrops();
  createSmog();
  createParticles();
}

function addTrees(center, count) {
  const trunkMaterial = new THREE.MeshStandardMaterial({ color: 0x5a3a27, roughness: 0.9 });
  const leafMaterial = new THREE.MeshStandardMaterial({ color: 0x2fc66e, emissive: 0x092b18, roughness: 0.72 });
  for (let i = 0; i < count; i += 1) {
    const group = new THREE.Group();
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 0.8, 6), trunkMaterial);
    const leaves = new THREE.Mesh(new THREE.ConeGeometry(0.5, 1.2, 7), leafMaterial);
    leaves.position.y = 0.86;
    group.add(trunk, leaves);
    group.position.set(center.x + THREE.MathUtils.randFloatSpread(3), 0.58, center.z + THREE.MathUtils.randFloatSpread(3));
    group.scale.setScalar(THREE.MathUtils.randFloat(0.75, 1.45));
    group.castShadow = true;
    scene.add(group);
  }
}

function createSkyRings() {
  const material = new THREE.MeshBasicMaterial({ color: colors.water, transparent: true, opacity: 0.22, side: THREE.DoubleSide });
  for (let i = 0; i < 7; i += 1) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(14 + i * 6, 0.035, 8, 120), material.clone());
    ring.position.set(0, 8 + i * 0.9, -18 - i * 7);
    ring.rotation.x = Math.PI / 2;
    rings.push(ring);
    scene.add(ring);
  }
}

function createBeaconNetwork() {
  const positions = [
    [-24, 3, -22],
    [26, 3, -28],
    [-32, 3, 18],
    [30, 3, 16],
    [0, 3, -48]
  ];

  positions.forEach((position, index) => {
    const group = new THREE.Group();
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(1.1, 1.5, 1.1, 8),
      new THREE.MeshStandardMaterial({ color: 0x173848, metalness: 0.4, roughness: 0.36 })
    );
    const tower = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.34, 3.8, 10),
      new THREE.MeshStandardMaterial({ color: 0xadcfd5, metalness: 0.2, roughness: 0.32 })
    );
    const core = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.72, 2),
      new THREE.MeshStandardMaterial({ color: colors.coral, emissive: colors.coral, emissiveIntensity: 1.7, roughness: 0.12 })
    );
    base.position.y = 0.55;
    tower.position.y = 2.6;
    core.position.y = 5.05;
    group.add(base, tower, core);
    group.position.set(...position);
    group.userData = { repaired: false, core, index };
    group.traverse((child) => {
      if (child.isMesh) {
        child.castShadow = true;
        child.receiveShadow = true;
      }
    });
    beacons.push(group);
    scene.add(group);
  });
}

function createDrops() {
  const material = new THREE.MeshStandardMaterial({
    color: colors.water,
    emissive: colors.water,
    emissiveIntensity: 1.25,
    metalness: 0.05,
    roughness: 0.18,
    transparent: true,
    opacity: 0.9
  });

  for (let i = 0; i < 34; i += 1) {
    const drop = new THREE.Mesh(new THREE.IcosahedronGeometry(0.46, 2), material.clone());
    drop.position.set(THREE.MathUtils.randFloatSpread(84), THREE.MathUtils.randFloat(2.2, 8.6), THREE.MathUtils.randFloatSpread(96));
    drop.userData = { collected: false, bob: Math.random() * Math.PI * 2 };
    drops.push(drop);
    scene.add(drop);
  }
}

function createSmog() {
  const material = new THREE.MeshStandardMaterial({
    color: colors.smog,
    emissive: 0x2d2220,
    emissiveIntensity: 0.6,
    roughness: 0.95,
    transparent: true,
    opacity: 0.72
  });

  for (let i = 0; i < 15; i += 1) {
    const cloud = new THREE.Group();
    for (let j = 0; j < 5; j += 1) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(THREE.MathUtils.randFloat(0.65, 1.4), 14, 10), material.clone());
      puff.position.set(THREE.MathUtils.randFloatSpread(2.2), THREE.MathUtils.randFloatSpread(1.1), THREE.MathUtils.randFloatSpread(2.2));
      cloud.add(puff);
    }
    cloud.position.set(THREE.MathUtils.randFloatSpread(90), THREE.MathUtils.randFloat(2.2, 7.5), THREE.MathUtils.randFloatSpread(96));
    cloud.userData = { drift: new THREE.Vector3(THREE.MathUtils.randFloat(-0.35, 0.35), 0, THREE.MathUtils.randFloat(-0.35, 0.35)) };
    smog.push(cloud);
    scene.add(cloud);
  }
}

function createParticles() {
  const geometry = new THREE.BufferGeometry();
  const positions = [];
  for (let i = 0; i < 1000; i += 1) {
    positions.push(THREE.MathUtils.randFloatSpread(130), THREE.MathUtils.randFloat(0, 38), THREE.MathUtils.randFloatSpread(130));
  }
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  const material = new THREE.PointsMaterial({ color: 0x9afaff, size: 0.045, transparent: true, opacity: 0.55 });
  const points = new THREE.Points(geometry, material);
  particles.push(points);
  scene.add(points);
}

function tick() {
  const delta = Math.min(clock.getDelta(), 0.04);
  const elapsed = clock.elapsedTime;

  updateMovement(delta);
  updateObjects(delta, elapsed);
  updateMission(delta);
  updateCamera();
  updateHud();

  renderer.render(scene, camera);
  requestAnimationFrame(tick);
}

function updateMovement(delta) {
  if (!player.active || player.won) return;

  const forward = Number(keys.has("w") || keys.has("arrowup")) - Number(keys.has("s") || keys.has("arrowdown"));
  const strafe = Number(keys.has("d") || keys.has("arrowright")) - Number(keys.has("a") || keys.has("arrowleft"));
  const vertical = Number(keys.has("e")) - Number(keys.has("q"));
  const speed = keys.has("shift") ? 20 : 12;
  const direction = new THREE.Vector3(strafe, vertical * 0.5, -forward);

  if (direction.lengthSq() > 0) {
    direction.normalize();
    direction.applyAxisAngle(new THREE.Vector3(0, 1, 0), player.yaw);
    player.position.addScaledVector(direction, speed * delta);
  }

  player.position.x = THREE.MathUtils.clamp(player.position.x, -58, 58);
  player.position.y = THREE.MathUtils.clamp(player.position.y, 2.2, 18);
  player.position.z = THREE.MathUtils.clamp(player.position.z, -64, 58);
}

function updateCamera() {
  camera.position.lerp(player.position, 0.2);
  camera.rotation.order = "YXZ";
  camera.rotation.y = player.yaw;
  camera.rotation.x = player.pitch;
  camera.rotation.z = Math.sin(clock.elapsedTime * 1.7) * 0.01;
}

function updateObjects(delta, elapsed) {
  drops.forEach((drop) => {
    if (drop.userData.collected) return;
    drop.rotation.x += delta * 1.8;
    drop.rotation.y += delta * 2.4;
    drop.position.y += Math.sin(elapsed * 2.4 + drop.userData.bob) * delta * 0.45;
    if (player.active && drop.position.distanceTo(player.position) < 2.15) {
      collectDrop(drop);
    }
  });

  smog.forEach((cloud) => {
    cloud.rotation.y += delta * 0.22;
    cloud.position.addScaledVector(cloud.userData.drift, delta);
    wrapObject(cloud.position);
    if (player.active && cloud.position.distanceTo(player.position) < 3.2) {
      player.heat = Math.min(100, player.heat + 10 * delta);
      player.cleanWater = Math.max(0, player.cleanWater - 4 * delta);
      if (Math.random() < 0.035) {
        playTone("damage");
      }
    }
  });

  beacons.forEach((beacon) => {
    const core = beacon.userData.core;
    core.rotation.y += delta * 1.5;
    core.position.y = 5.05 + Math.sin(elapsed * 2 + beacon.userData.index) * 0.22;
    if (!beacon.userData.repaired && player.active && player.cleanWater >= 18 && beacon.position.distanceTo(player.position) < 5) {
      repairBeacon(beacon);
    }
  });

  rings.forEach((ring, index) => {
    ring.rotation.z += delta * (0.04 + index * 0.01);
    ring.material.opacity = 0.12 + Math.sin(elapsed + index) * 0.05;
  });

  particles.forEach((point) => {
    point.rotation.y += delta * 0.012;
  });

  pulseCooldown = Math.max(0, pulseCooldown - delta);
}

function updateMission(delta) {
  if (!player.active || player.won) return;
  player.seconds = Math.max(0, player.seconds - delta);
  player.heat = Math.max(18, player.heat - delta * (0.7 + player.repaired * 0.2));

  if (player.seconds <= 0 && player.repaired < 5) {
    player.active = false;
    showMessage("Mission ended. The watershed still needs help. Restart the page and try a faster repair route.");
    playTone("fail");
  }

  if (player.repaired === 5 && !player.won) {
    player.won = true;
    player.active = false;
    showMessage("Watershed restored. Clean water, lower heat, healthier cities. That is climate action you can see.");
    playTone("win");
  }
}

function collectDrop(drop) {
  drop.userData.collected = true;
  drop.visible = false;
  player.cleanWater = Math.min(100, player.cleanWater + 7);
  player.heat = Math.max(12, player.heat - 2);
  playTone("collect");
  if (Math.random() < 0.38) {
    showMessage(facts[factIndex % facts.length]);
    factIndex += 1;
  }
}

function repairBeacon(beacon) {
  beacon.userData.repaired = true;
  player.repaired += 1;
  player.cleanWater = Math.max(0, player.cleanWater - 18);
  beacon.userData.core.material.color.setHex(colors.teal);
  beacon.userData.core.material.emissive.setHex(colors.teal);
  beacon.userData.core.material.emissiveIntensity = 2.4;
  createRepairBurst(beacon.position);
  playTone("repair");
  showMessage(`Beacon ${player.repaired}/5 repaired. Reused water and protected wetlands make communities more resilient.`);
}

function createRepairBurst(position) {
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(1.2, 0.035, 8, 80),
    new THREE.MeshBasicMaterial({ color: colors.teal, transparent: true, opacity: 0.9 })
  );
  ring.position.copy(position);
  ring.position.y += 5;
  ring.rotation.x = Math.PI / 2;
  scene.add(ring);

  const started = clock.elapsedTime;
  const animate = () => {
    const age = clock.elapsedTime - started;
    ring.scale.setScalar(1 + age * 8);
    ring.material.opacity = Math.max(0, 0.9 - age);
    if (age < 1) {
      requestAnimationFrame(animate);
    } else {
      scene.remove(ring);
      ring.geometry.dispose();
      ring.material.dispose();
    }
  };
  animate();
}

function triggerPulse() {
  if (!player.active || pulseCooldown > 0) return;
  pulseCooldown = 1.4;
  playTone("pulse");
  showMessage("Purifier pulse sent. Smog clouds are pushed away for a moment.");
  smog.forEach((cloud) => {
    const away = cloud.position.clone().sub(player.position);
    const distance = away.length();
    if (distance < 16 && distance > 0.01) {
      away.normalize();
      cloud.position.addScaledVector(away, 6);
    }
  });
}

function updateHud() {
  waterScore.textContent = `${Math.round(player.cleanWater)}%`;
  heatScore.textContent = `${Math.round(player.heat)}%`;
  repairScore.textContent = `${player.repaired}/5`;
  const seconds = Math.ceil(player.seconds);
  const minutes = Math.floor(seconds / 60);
  const remainder = String(seconds % 60).padStart(2, "0");
  missionTime.textContent = `${minutes}:${remainder}`;
}

function showMessage(text) {
  message.textContent = text;
}

function wrapObject(position) {
  if (position.x > 58) position.x = -58;
  if (position.x < -58) position.x = 58;
  if (position.z > 62) position.z = -62;
  if (position.z < -62) position.z = 62;
}

function resize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
}

function ensureAudio() {
  if (audio) return;
  const context = new AudioContext();
  const master = context.createGain();
  master.gain.value = 0.42;
  master.connect(context.destination);

  const ambience = context.createGain();
  ambience.gain.value = 0;
  ambience.connect(master);

  const low = context.createOscillator();
  low.type = "sine";
  low.frequency.value = 72;
  low.connect(ambience);
  low.start();

  const shimmer = context.createOscillator();
  shimmer.type = "triangle";
  shimmer.frequency.value = 188;
  const shimmerGain = context.createGain();
  shimmerGain.gain.value = 0.08;
  shimmer.connect(shimmerGain);
  shimmerGain.connect(ambience);
  shimmer.start();

  audio = {
    context,
    master,
    startAmbience() {
      context.resume();
      ambience.gain.linearRampToValueAtTime(0.18, context.currentTime + 1.2);
    }
  };
}

function playTone(type) {
  if (!audio) return;
  const context = audio.context;
  const now = context.currentTime;
  const osc = context.createOscillator();
  const gain = context.createGain();
  const filter = context.createBiquadFilter();
  const settings = {
    start: [160, 320, 0.22, "sawtooth"],
    collect: [620, 940, 0.16, "sine"],
    repair: [260, 720, 0.48, "triangle"],
    pulse: [120, 80, 0.32, "square"],
    damage: [90, 55, 0.18, "sawtooth"],
    win: [300, 880, 0.9, "triangle"],
    fail: [130, 65, 0.7, "sawtooth"]
  }[type];

  osc.type = settings[3];
  osc.frequency.setValueAtTime(settings[0], now);
  osc.frequency.exponentialRampToValueAtTime(Math.max(settings[1], 1), now + settings[2]);
  filter.type = "lowpass";
  filter.frequency.value = type === "damage" ? 360 : 1800;
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(type === "damage" ? 0.18 : 0.32, now + 0.025);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + settings[2]);
  osc.connect(filter);
  filter.connect(gain);
  gain.connect(audio.master);
  osc.start(now);
  osc.stop(now + settings[2] + 0.05);
}
