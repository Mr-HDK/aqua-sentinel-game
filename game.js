import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.164.1/build/three.module.js";

const canvas = document.querySelector("#game-canvas");
const startButton = document.querySelector("#start-button");
const waterScore = document.querySelector("#water-score");
const heatScore = document.querySelector("#heat-score");
const pollutionScore = document.querySelector("#repair-score");
const trustScore = document.querySelector("#trust-score");
const preparedScore = document.querySelector("#prepared-score");
const stepBadge = document.querySelector("#mission-time");
const objective = document.querySelector("#objective");
const message = document.querySelector("#message");
const zoneStatus = document.querySelector("#pulse-status");
const mapList = document.querySelector("#field-log-list");
const dialoguePanel = document.querySelector("#dialogue-panel");
const dialogueRole = document.querySelector("#dialogue-role");
const dialogueName = document.querySelector("#dialogue-name");
const dialogueText = document.querySelector("#dialogue-text");
const dialogueChoices = document.querySelector("#dialogue-choices");
const reviewButton = document.querySelector("#review-button");
const endPanel = document.querySelector("#end-panel");
const endingTitle = document.querySelector("#ending-title");
const endingSummary = document.querySelector("#ending-summary");
const endingStats = document.querySelector("#ending-stats");
const continueButton = document.querySelector("#continue-button");
const restartButton = document.querySelector("#restart-button");

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x07111d);
scene.fog = new THREE.FogExp2(0x07111d, 0.018);

const camera = new THREE.PerspectiveCamera(52, window.innerWidth / window.innerHeight, 0.1, 220);
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const clock = new THREE.Clock();
const keys = new Set();
const obstacles = [];
const npcs = [];
const actionPoints = [];
const actionLeads = [];
const completedActions = [];
const worldVisuals = {};
let currentZone = "";
let inspectCooldown = 0;
let activeNpc = null;
let dialogueOpen = false;
let endingOpen = false;
let audio;

const meters = {
  waterHealth: 48,
  heatRisk: 63,
  pollution: 58,
  trust: 22,
  preparedness: 18
};

const player = {
  group: createPlayer(),
  position: new THREE.Vector3(-10, 0, -2),
  velocity: new THREE.Vector3(),
  facing: 0,
  active: false
};

const zones = [
  {
    name: "Town Square",
    position: new THREE.Vector3(-4, 0, 4),
    size: [18, 14],
    color: 0x2b7884,
    message: "The square is where the town will choose priorities. In Step 2, this becomes the main conversation hub."
  },
  {
    name: "Residential Street",
    position: new THREE.Vector3(-28, 0, 14),
    size: [18, 16],
    color: 0x356e87,
    message: "Homes reveal the everyday side of water awareness: leaks, bills, shade, and trust."
  },
  {
    name: "Farm Garden",
    position: new THREE.Vector3(-28, 0, -18),
    size: [20, 18],
    color: 0x497a42,
    message: "The garden shows drought pressure, soil health, and how food systems depend on reliable water."
  },
  {
    name: "Riverbank",
    position: new THREE.Vector3(12, 0, -8),
    size: [22, 12],
    color: 0x236b75,
    message: "The riverbank connects every choice upstream and downstream. Pollution will become visible here."
  },
  {
    name: "Wetland",
    position: new THREE.Vector3(29, 0, -23),
    size: [20, 16],
    color: 0x2f7f68,
    message: "Wetlands are living infrastructure: flood storage, filtration, habitat, and climate resilience."
  },
  {
    name: "Reuse Station",
    position: new THREE.Vector3(28, 0, 17),
    size: [20, 16],
    color: 0x5b6f8f,
    message: "The reuse station will unlock system-level solutions: repair, capture, clean, and reuse water."
  }
];

const npcData = [
  {
    id: "mara",
    name: "Mara",
    role: "Resident with a leaking home line",
    position: [-29, 0, 11],
    color: 0xffc46b,
    intro: "My kitchen wall is damp again. Everyone tells me to use less water, but the pipe leaks even when the tap is off.",
    choices: [
      {
        text: "Listen first and ask where the leak started.",
        reply: "Mara marks the leak and agrees to share the bill records. Trust grows because you treated the problem as real infrastructure.",
        effects: { trust: 8, preparedness: 5, waterHealth: 4 },
        lead: "Lead: repair the leaking home line"
      },
      {
        text: "Tell her to take shorter showers.",
        reply: "She shuts down. Personal habits matter, but blaming a resident for broken pipes misses the system.",
        effects: { trust: -7, preparedness: -2, waterHealth: -2 }
      },
      {
        text: "Offer a quick patch until the town can inspect the line.",
        reply: "The patch buys time, but everyone knows it is not enough without a repair plan.",
        effects: { waterHealth: 2, trust: 2, preparedness: 1 },
        lead: "Lead: patch the leak while planning a full repair"
      }
    ]
  },
  {
    id: "tomas",
    name: "Tomas",
    role: "Gardener facing drought stress",
    position: [-27, 0, -20],
    color: 0xa6d96a,
    intro: "The soil is cracking earlier every summer. If I water more, the tank drops. If I water less, the food fails.",
    choices: [
      {
        text: "Discuss mulch, shade, and drought-resistant planting.",
        reply: "Tomas sees a path that uses less water without giving up the garden. Adaptation feels practical, not abstract.",
        effects: { waterHealth: 5, heatRisk: -5, preparedness: 7, trust: 4 },
        lead: "Lead: improve shade and soil moisture"
      },
      {
        text: "Tell him to pump more groundwater.",
        reply: "It solves today by stealing from tomorrow. The aquifer pressure worsens.",
        effects: { waterHealth: -6, preparedness: -4, trust: -2 }
      },
      {
        text: "Ask what crops are most at risk.",
        reply: "He points out the thirsty rows and the shaded rows. Observation becomes better planning.",
        effects: { preparedness: 5, trust: 5 },
        lead: "Lead: map crops most at risk from drought"
      }
    ]
  },
  {
    id: "dr-chen",
    name: "Dr. Chen",
    role: "Water systems scientist",
    position: [12, 0, -10],
    color: 0x8fd3ff,
    intro: "The river is a report card. Heat, runoff, leaks, and land choices all show up here eventually.",
    choices: [
      {
        text: "Ask how to find the biggest source of pollution.",
        reply: "Dr. Chen gives you a simple sampling plan. Measure first, then act where it matters.",
        effects: { preparedness: 8, pollution: -4, trust: 3 },
        lead: "Lead: sample the river before cleanup"
      },
      {
        text: "Say one cleanup day should fix it.",
        reply: "A cleanup helps, but she warns that pollution returns if upstream causes stay untouched.",
        effects: { pollution: -2, preparedness: -2 }
      },
      {
        text: "Ask her to explain it at the town meeting.",
        reply: "She agrees, if residents are invited as partners rather than an audience.",
        effects: { trust: 5, preparedness: 6 },
        lead: "Lead: bring science into the town meeting"
      }
    ]
  },
  {
    id: "leah",
    name: "Leah",
    role: "Student worried about heat",
    position: [-8, 0, 1.2],
    color: 0xff8ac7,
    intro: "When the pavement gets hot, my little brother cannot play outside. Climate change feels like it lands on our block first.",
    choices: [
      {
        text: "Ask where shade is missing on her walk home.",
        reply: "Leah maps the hottest corners. Heat risk becomes something the town can see and change.",
        effects: { heatRisk: -6, trust: 7, preparedness: 4 },
        lead: "Lead: plant the hottest walking route"
      },
      {
        text: "Tell her to stay indoors during hot days.",
        reply: "She hears another limit placed on kids instead of a safer neighborhood being built.",
        effects: { trust: -5, preparedness: -3 }
      },
      {
        text: "Invite her to help design a cooler route.",
        reply: "She lights up. Youth knowledge becomes part of the plan, not just a concern adults discuss.",
        effects: { trust: 8, heatRisk: -3, preparedness: 5 },
        lead: "Lead: let youth design a cooler route"
      }
    ]
  },
  {
    id: "amina",
    name: "Amina",
    role: "Local organizer balancing budget choices",
    position: [27, 0, 16],
    color: 0xd6b3ff,
    intro: "I can fund a visible fountain repair, a hidden pipe survey, or a wetland crew. The public notices one. The watershed needs all three.",
    choices: [
      {
        text: "Prioritize the hidden pipe survey and explain why.",
        reply: "Amina nods. Invisible maintenance is hard to sell, but it prevents visible crisis.",
        effects: { preparedness: 8, waterHealth: 5, trust: 2 },
        lead: "Lead: fund the hidden pipe survey"
      },
      {
        text: "Pick the flashy fountain repair for public approval.",
        reply: "People may like the photo, but the underlying water losses remain.",
        effects: { trust: 2, preparedness: -5, waterHealth: -3 }
      },
      {
        text: "Propose a public meeting that links all three choices.",
        reply: "Amina likes the harder path: make the tradeoffs visible, then ask the town to choose resilience.",
        effects: { trust: 7, preparedness: 6 },
        lead: "Lead: hold a community water meeting"
      }
    ]
  }
];

const actionData = [
  {
    id: "fix-leak",
    name: "Fix leaking home line",
    label: "FIX LEAK",
    position: [-31, 0, 8],
    color: 0x5ef7ff,
    requiredLeads: ["Lead: repair the leaking home line", "Lead: patch the leak while planning a full repair"],
    locked: "Talk with Mara first. The leak is easy to blame on habits until someone maps the broken pipe.",
    effects: { waterHealth: 10, pollution: -3, trust: 4, preparedness: 5 },
    result: "The leak is fixed. Water Health rises because the town stopped wasting treated water before asking residents to sacrifice more.",
    visual: () => {
      worldVisuals.leakSpray.visible = false;
    }
  },
  {
    id: "plant-shade",
    name: "Plant shade route",
    label: "SHADE",
    position: [-9, 0, 0],
    color: 0x35d26f,
    requiredLeads: ["Lead: plant the hottest walking route", "Lead: let youth design a cooler route"],
    locked: "Talk with Leah first. The cooler route should come from the people walking it.",
    effects: { heatRisk: -12, trust: 5, preparedness: 4 },
    result: "New shade trees mark the hottest route. Heat Risk drops because climate adaptation is now visible on the block.",
    visual: () => {
      worldVisuals.shadeTrees.visible = true;
    }
  },
  {
    id: "sample-river",
    name: "Clean and sample riverbank",
    label: "RIVER",
    position: [13, 0, -9],
    color: 0x46ecff,
    requiredLeads: ["Lead: sample the river before cleanup", "Lead: bring science into the town meeting"],
    locked: "Talk with Dr. Chen first. Cleanup works better when the town knows what keeps returning.",
    effects: { pollution: -12, waterHealth: 7, preparedness: 4 },
    result: "Trash is removed and samples are logged. The river looks clearer because cleanup and measurement are working together.",
    visual: () => {
      worldVisuals.trashGroup.visible = false;
      worldVisuals.river.material.color.setHex(0x0f9aaa);
      worldVisuals.river.material.opacity = 0.92;
    }
  },
  {
    id: "restore-wetland",
    name: "Restore wetland plants",
    label: "WETLAND",
    position: [29, 0, -23],
    color: 0x23d9a6,
    requiredMeter: { key: "preparedness", value: 22, label: "Preparedness 22%" },
    locked: "The wetland crew needs Preparedness 22%. Build enough shared planning first.",
    effects: { pollution: -8, waterHealth: 8, heatRisk: -4, preparedness: 4 },
    result: "Wetland plants return. Floodwater now has more places to slow down, filter, and become habitat.",
    visual: () => {
      worldVisuals.wetlandGrowth.visible = true;
    }
  },
  {
    id: "install-rain-barrels",
    name: "Install reuse barrels",
    label: "REUSE",
    position: [26, 0, 20],
    color: 0xffd166,
    requiredLeads: ["Lead: fund the hidden pipe survey", "Lead: hold a community water meeting"],
    locked: "Talk with Amina first. Reuse needs budget choices people understand and support.",
    effects: { waterHealth: 7, preparedness: 8, trust: 3 },
    result: "Rain barrels and reuse tanks come online. The town starts treating stormwater as a resource, not a nuisance.",
    visual: () => {
      worldVisuals.rainBarrels.visible = true;
    }
  },
  {
    id: "community-meeting",
    name: "Hold community water meeting",
    label: "MEETING",
    position: [-2, 0, 2],
    color: 0xd6b3ff,
    requiredMeter: { key: "trust", value: 28, label: "Community Trust 28%" },
    locked: "The meeting needs Community Trust 28%. People listen when they have already been heard.",
    effects: { trust: 10, preparedness: 10, pollution: -3 },
    result: "The meeting turns scattered concerns into a shared plan. The next step is not awareness alone, but coordinated action.",
    visual: () => {
      worldVisuals.meetingLights.visible = true;
    }
  }
];

setupWorld();
scene.add(player.group);
updateHud();
updateMapList();
resize();
requestAnimationFrame(tick);

startButton.addEventListener("click", () => {
  player.active = true;
  startButton.classList.add("is-hidden");
  reviewButton.classList.remove("is-hidden");
  ensureAudio();
  playSound("start");
  setObjective("Objective: listen, act, then review the watershed.");
  showMessage("V2 is live\. Build the strongest town you can, then review the outcome when you are ready.");
});

document.addEventListener("keydown", (event) => {
  keys.add(event.key.toLowerCase());
  if (event.key.toLowerCase() === "e") {
    event.preventDefault();
    handleInteract();
  }
  if (event.key === "Escape" && dialogueOpen) {
    closeDialogue();
  }
});

window.addEventListener("keyup", (event) => keys.delete(event.key.toLowerCase()));
window.addEventListener("resize", resize);
canvas.addEventListener("click", () => {
  canvas.focus();
  if (player.active && !dialogueOpen && !endingOpen) {
    handleInteract();
  }
});
reviewButton.addEventListener("click", showEnding);
continueButton.addEventListener("click", closeEnding);
restartButton.addEventListener("click", () => window.location.reload());
dialogueChoices.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-choice-index]");
  if (!button || !activeNpc) return;
  chooseDialogueOption(Number(button.dataset.choiceIndex));
});

function setupWorld() {
  const hemi = new THREE.HemisphereLight(0x9df7ff, 0x16271f, 1.35);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xffefc4, 2.3);
  sun.position.set(-18, 32, 16);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -70;
  sun.shadow.camera.right = 70;
  sun.shadow.camera.top = 70;
  sun.shadow.camera.bottom = -70;
  scene.add(sun);

  addGround();
  addRiver();
  addRoads();
  zones.forEach(addZone);
  addTownSquare();
  addResidentialStreet();
  addFarmGarden();
  addWetland();
  addReuseStation();
  addNpcs();
  addActionPoints();
  addAtmosphere();
}

function addGround() {
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(100, 82),
    new THREE.MeshStandardMaterial({ color: 0x173d38, roughness: 0.86 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  const grid = new THREE.GridHelper(96, 24, 0x5ef7ff, 0x224a50);
  grid.material.transparent = true;
  grid.material.opacity = 0.16;
  scene.add(grid);
}

function addRiver() {
  const river = new THREE.Mesh(
    new THREE.PlaneGeometry(18, 88, 8, 32),
    new THREE.MeshStandardMaterial({
      color: 0x0b7786,
      emissive: 0x06313a,
      roughness: 0.3,
      metalness: 0.08,
      transparent: true,
      opacity: 0.86
    })
  );
  river.position.set(11, 0.03, 0);
  river.rotation.x = -Math.PI / 2;
  river.rotation.z = 0.12;
  river.receiveShadow = true;
  scene.add(river);
  worldVisuals.river = river;

  const bridge = new THREE.Mesh(
    new THREE.BoxGeometry(18, 0.45, 4.2),
    new THREE.MeshStandardMaterial({ color: 0x6d6253, roughness: 0.72 })
  );
  bridge.position.set(9, 0.3, 5);
  bridge.castShadow = true;
  bridge.receiveShadow = true;
  scene.add(bridge);

  const trashGroup = new THREE.Group();
  const trashMaterial = new THREE.MeshStandardMaterial({ color: 0xff6b5a, roughness: 0.7 });
  [
    [9, -12],
    [15, -9],
    [7, -6],
    [16, -2],
    [11, 2],
    [4, -14]
  ].forEach(([x, z], index) => {
    const trash = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.18, 0.35), trashMaterial);
    trash.position.set(x, 0.28, z);
    trash.rotation.y = index * 0.7;
    trash.castShadow = true;
    trashGroup.add(trash);
  });
  worldVisuals.trashGroup = trashGroup;
  scene.add(trashGroup);
}

function addRoads() {
  const roadMaterial = new THREE.MeshStandardMaterial({ color: 0x34494b, roughness: 0.9 });
  [
    [-16, 0.04, 5, 52, 4],
    [-28, 0.045, -4, 4, 42],
    [15, 0.05, 17, 36, 4],
    [24, 0.055, -10, 4, 34]
  ].forEach(([x, y, z, w, h]) => {
    const road = new THREE.Mesh(new THREE.PlaneGeometry(w, h), roadMaterial);
    road.position.set(x, y, z);
    road.rotation.x = -Math.PI / 2;
    road.receiveShadow = true;
    scene.add(road);
  });
}

function addZone(zone) {
  const [width, depth] = zone.size;
  const zoneMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(width, depth),
    new THREE.MeshBasicMaterial({ color: zone.color, transparent: true, opacity: 0.28, side: THREE.DoubleSide })
  );
  zoneMesh.position.set(zone.position.x, 0.07, zone.position.z);
  zoneMesh.rotation.x = -Math.PI / 2;
  scene.add(zoneMesh);

  const marker = new THREE.Mesh(
    new THREE.TorusGeometry(Math.min(width, depth) * 0.34, 0.035, 8, 80),
    new THREE.MeshBasicMaterial({ color: 0x5ef7ff, transparent: true, opacity: 0.38 })
  );
  marker.position.set(zone.position.x, 0.12, zone.position.z);
  marker.rotation.x = Math.PI / 2;
  scene.add(marker);

  const label = createLabel(zone.name, 0xeaffff, "rgba(4,18,28,0.72)");
  label.position.set(zone.position.x, 2.2, zone.position.z - depth * 0.38);
  scene.add(label);
}

function addTownSquare() {
  const plaza = new THREE.Mesh(
    new THREE.CylinderGeometry(5.8, 6.4, 0.32, 10),
    new THREE.MeshStandardMaterial({ color: 0x6d7976, roughness: 0.76 })
  );
  plaza.position.set(-4, 0.18, 4);
  plaza.castShadow = true;
  plaza.receiveShadow = true;
  scene.add(plaza);

  const fountain = new THREE.Mesh(
    new THREE.CylinderGeometry(1.35, 1.6, 0.6, 18),
    new THREE.MeshStandardMaterial({ color: 0x9bb9ba, roughness: 0.28 })
  );
  fountain.position.set(-4, 0.72, 4);
  fountain.castShadow = true;
  fountain.receiveShadow = true;
  scene.add(fountain);
  obstacles.push({ x: -4, z: 4, radius: 1.9 });

  const shadeTrees = new THREE.Group();
  [
    [-13, -1, 0.9],
    [-11, 7, 0.85],
    [-2, -3, 0.8],
    [3, 2, 0.75]
  ].forEach(([x, z, scale]) => shadeTrees.add(createTreeAsset(x, z, scale)));
  shadeTrees.visible = false;
  worldVisuals.shadeTrees = shadeTrees;
  scene.add(shadeTrees);

  const meetingLights = new THREE.Group();
  for (let i = 0; i < 8; i += 1) {
    const angle = (i / 8) * Math.PI * 2;
    const marker = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 12, 8),
      new THREE.MeshBasicMaterial({ color: 0xd6b3ff, transparent: true, opacity: 0.72 })
    );
    marker.position.set(-4 + Math.cos(angle) * 4.6, 1.2, 4 + Math.sin(angle) * 4.6);
    meetingLights.add(marker);
  }
  meetingLights.visible = false;
  worldVisuals.meetingLights = meetingLights;
  scene.add(meetingLights);
}

function addResidentialStreet() {
  const houses = [
    [-35, 18, 0x617e9d],
    [-27, 22, 0x8c756a],
    [-20, 15, 0x6d8d73],
    [-34, 8, 0x9d8061]
  ];
  houses.forEach(([x, z, color]) => addBuilding(x, z, 4.8, 4.2, color));

  addTree(-22, 9, 1.2);
  addTree(-32, 24, 1);
  addTree(-18, 20, 0.9);

  const leakSpray = new THREE.Group();
  const leakMaterial = new THREE.MeshBasicMaterial({ color: 0x5ef7ff, transparent: true, opacity: 0.8 });
  for (let i = 0; i < 5; i += 1) {
    const drop = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), leakMaterial);
    drop.position.set(-32.2 + i * 0.18, 0.28 + i * 0.16, 10.2 + Math.sin(i) * 0.12);
    leakSpray.add(drop);
  }
  worldVisuals.leakSpray = leakSpray;
  scene.add(leakSpray);

  const rainBarrels = new THREE.Group();
  const barrelMaterial = new THREE.MeshStandardMaterial({ color: 0x5ef7ff, emissive: 0x0b3940, roughness: 0.42 });
  [
    [-35, 15.2],
    [-27, 19.2],
    [-20, 12.3]
  ].forEach(([x, z]) => {
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.8, 14), barrelMaterial);
    barrel.position.set(x + 2.8, 0.42, z + 1.4);
    barrel.castShadow = true;
    rainBarrels.add(barrel);
  });
  rainBarrels.visible = false;
  worldVisuals.rainBarrels = rainBarrels;
  scene.add(rainBarrels);
}

function addFarmGarden() {
  const soil = new THREE.Mesh(
    new THREE.PlaneGeometry(16, 12),
    new THREE.MeshStandardMaterial({ color: 0x5d4934, roughness: 0.96 })
  );
  soil.position.set(-29, 0.09, -19);
  soil.rotation.x = -Math.PI / 2;
  scene.add(soil);

  for (let i = 0; i < 6; i += 1) {
    const row = new THREE.Mesh(
      new THREE.BoxGeometry(13, 0.16, 0.32),
      new THREE.MeshStandardMaterial({ color: 0x37a766, roughness: 0.7 })
    );
    row.position.set(-29, 0.22, -24 + i * 2);
    row.castShadow = true;
    scene.add(row);
  }

  addTree(-38, -14, 1.3);
  addTree(-20, -27, 1.1);
}

function addWetland() {
  const wetMaterial = new THREE.MeshStandardMaterial({
    color: 0x0d6f68,
    emissive: 0x05241e,
    roughness: 0.42,
    transparent: true,
    opacity: 0.8
  });

  for (let i = 0; i < 8; i += 1) {
    const pool = new THREE.Mesh(new THREE.CircleGeometry(THREE.MathUtils.randFloat(1.2, 2.8), 24), wetMaterial);
    pool.position.set(THREE.MathUtils.randFloat(21, 36), 0.11, THREE.MathUtils.randFloat(-30, -17));
    pool.rotation.x = -Math.PI / 2;
    scene.add(pool);
  }

  for (let i = 0; i < 26; i += 1) {
    addReed(THREE.MathUtils.randFloat(20, 38), THREE.MathUtils.randFloat(-31, -15));
  }

  const wetlandGrowth = new THREE.Group();
  for (let i = 0; i < 34; i += 1) {
    const reed = new THREE.Mesh(
      new THREE.ConeGeometry(0.18, THREE.MathUtils.randFloat(1.1, 2.2), 5),
      new THREE.MeshStandardMaterial({ color: i % 4 === 0 ? 0xffd166 : 0x8ee66f, roughness: 0.78 })
    );
    reed.position.set(THREE.MathUtils.randFloat(20, 38), 0.62, THREE.MathUtils.randFloat(-31, -15));
    reed.rotation.z = THREE.MathUtils.randFloat(-0.22, 0.22);
    wetlandGrowth.add(reed);
  }
  wetlandGrowth.visible = false;
  worldVisuals.wetlandGrowth = wetlandGrowth;
  scene.add(wetlandGrowth);
}

function addReuseStation() {
  addBuilding(27, 17, 7, 6, 0x657d99);

  const tankMaterial = new THREE.MeshStandardMaterial({ color: 0xb6d9dd, metalness: 0.25, roughness: 0.36 });
  [
    [20, 22],
    [34, 22],
    [34, 12]
  ].forEach(([x, z]) => {
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.25, 3.2, 20), tankMaterial);
    tank.position.set(x, 1.6, z);
    tank.castShadow = true;
    tank.receiveShadow = true;
    scene.add(tank);
    obstacles.push({ x, z, radius: 1.5 });
  });
}

function addNpcs() {
  npcData.forEach((data) => {
    const group = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.36, 0.44, 1.28, 14),
      new THREE.MeshStandardMaterial({ color: data.color, emissive: data.color, emissiveIntensity: 0.14, roughness: 0.54 })
    );
    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.34, 18, 14),
      new THREE.MeshStandardMaterial({ color: 0xd7aa7a, roughness: 0.48 })
    );
    const talkRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.18, 0.035, 8, 64),
      new THREE.MeshBasicMaterial({ color: data.color, transparent: true, opacity: 0.62 })
    );
    const label = createLabel(data.name, 0xeaffff, "rgba(4,18,28,0.78)");

    body.position.y = 0.88;
    head.position.y = 1.72;
    talkRing.position.y = 0.08;
    talkRing.rotation.x = Math.PI / 2;
    label.position.y = 2.65;
    label.scale.set(3.8, 0.95, 1);

    group.add(body, head, talkRing, label);
    group.position.set(data.position[0], data.position[1], data.position[2]);
    group.userData = { data, talked: false, talkRing };
    group.traverse((child) => {
      if (child.isMesh) {
        child.castShadow = true;
        child.receiveShadow = true;
      }
    });
    npcs.push(group);
    scene.add(group);
  });
}

function addActionPoints() {
  actionData.forEach((data) => {
    const group = new THREE.Group();
    const available = new THREE.MeshBasicMaterial({ color: data.color, transparent: true, opacity: 0.55 });
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(0.72, 0.92, 0.34, 8),
      new THREE.MeshStandardMaterial({ color: 0x173848, metalness: 0.18, roughness: 0.46 })
    );
    const beacon = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.54, 1),
      new THREE.MeshStandardMaterial({ color: data.color, emissive: data.color, emissiveIntensity: 0.8, roughness: 0.22 })
    );
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.45, 0.035, 8, 72), available);
    const label = createLabel(data.label, 0xeaffff, "rgba(4,18,28,0.76)");

    base.position.y = 0.17;
    beacon.position.y = 1.05;
    ring.position.y = 0.08;
    ring.rotation.x = Math.PI / 2;
    label.position.y = 1.95;
    label.scale.set(2.65, 0.72, 1);
    group.add(base, beacon, ring, label);
    group.position.set(data.position[0], data.position[1], data.position[2]);
    group.userData = { data, completed: false, ring, beacon, label };
    group.traverse((child) => {
      if (child.isMesh) {
        child.castShadow = true;
        child.receiveShadow = true;
      }
    });
    actionPoints.push(group);
    scene.add(group);
  });
  updateActionPointStates();
}

function addAtmosphere() {
  const particleGeometry = new THREE.BufferGeometry();
  const positions = [];
  for (let i = 0; i < 650; i += 1) {
    positions.push(THREE.MathUtils.randFloatSpread(92), THREE.MathUtils.randFloat(1, 26), THREE.MathUtils.randFloatSpread(78));
  }
  particleGeometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  scene.add(new THREE.Points(
    particleGeometry,
    new THREE.PointsMaterial({ color: 0x8df7ff, size: 0.045, transparent: true, opacity: 0.42 })
  ));
}

function addBuilding(x, z, width, depth, color) {
  const height = THREE.MathUtils.randFloat(2.4, 4.2);
  const building = new THREE.Mesh(
    new THREE.BoxGeometry(width, height, depth),
    new THREE.MeshStandardMaterial({ color, roughness: 0.72 })
  );
  building.position.set(x, height / 2, z);
  building.castShadow = true;
  building.receiveShadow = true;
  scene.add(building);
  obstacles.push({ x, z, radius: Math.max(width, depth) * 0.58 });

  const roof = new THREE.Mesh(
    new THREE.ConeGeometry(Math.max(width, depth) * 0.72, 1.3, 4),
    new THREE.MeshStandardMaterial({ color: 0x313b41, roughness: 0.8 })
  );
  roof.position.set(x, height + 0.58, z);
  roof.rotation.y = Math.PI / 4;
  roof.castShadow = true;
  scene.add(roof);
}

function addTree(x, z, scale = 1) {
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.13 * scale, 0.18 * scale, 1.1 * scale, 7),
    new THREE.MeshStandardMaterial({ color: 0x5a3a27, roughness: 0.9 })
  );
  const leaves = new THREE.Mesh(
    new THREE.ConeGeometry(0.82 * scale, 1.8 * scale, 8),
    new THREE.MeshStandardMaterial({ color: 0x2fc66e, emissive: 0x092b18, roughness: 0.72 })
  );
  trunk.position.set(x, 0.55 * scale, z);
  leaves.position.set(x, 1.85 * scale, z);
  trunk.castShadow = true;
  leaves.castShadow = true;
  scene.add(trunk, leaves);
  obstacles.push({ x, z, radius: 0.72 * scale });
}

function createTreeAsset(x, z, scale = 1) {
  const tree = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.13 * scale, 0.18 * scale, 1.1 * scale, 7),
    new THREE.MeshStandardMaterial({ color: 0x5a3a27, roughness: 0.9 })
  );
  const leaves = new THREE.Mesh(
    new THREE.ConeGeometry(0.82 * scale, 1.8 * scale, 8),
    new THREE.MeshStandardMaterial({ color: 0x2fc66e, emissive: 0x092b18, roughness: 0.72 })
  );
  trunk.position.y = 0.55 * scale;
  leaves.position.y = 1.85 * scale;
  trunk.castShadow = true;
  leaves.castShadow = true;
  tree.add(trunk, leaves);
  tree.position.set(x, 0, z);
  return tree;
}

function addReed(x, z) {
  const reed = new THREE.Mesh(
    new THREE.ConeGeometry(0.16, THREE.MathUtils.randFloat(0.9, 1.8), 5),
    new THREE.MeshStandardMaterial({ color: 0x79c66b, roughness: 0.86 })
  );
  reed.position.set(x, 0.55, z);
  reed.rotation.z = THREE.MathUtils.randFloat(-0.18, 0.18);
  scene.add(reed);
}

function addPerson(x, z, color) {
  const person = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 1.35, 12), new THREE.MeshStandardMaterial({ color }));
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.34, 16, 12), new THREE.MeshStandardMaterial({ color: 0xd7aa7a }));
  body.position.y = 0.9;
  head.position.y = 1.75;
  person.add(body, head);
  person.position.set(x, 0, z);
  person.traverse((child) => {
    if (child.isMesh) child.castShadow = true;
  });
  scene.add(person);
}

function createPlayer() {
  const group = new THREE.Group();
  const legs = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.78, 12), new THREE.MeshStandardMaterial({ color: 0x244d6e }));
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 1.08, 14), new THREE.MeshStandardMaterial({ color: 0x5ef7ff, emissive: 0x0d3a40, roughness: 0.42 }));
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.34, 18, 14), new THREE.MeshStandardMaterial({ color: 0xd9a876, roughness: 0.5 }));
  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.72, 0.22), new THREE.MeshStandardMaterial({ color: 0xffd166, roughness: 0.48 }));
  legs.position.y = 0.39;
  torso.position.y = 1.15;
  head.position.y = 1.96;
  pack.position.set(0, 1.16, 0.43);
  group.add(legs, torso, head, pack);
  group.traverse((child) => {
    if (child.isMesh) {
      child.castShadow = true;
      child.receiveShadow = true;
    }
  });
  group.position.set(-10, 0, -2);
  return group;
}

function createLabel(text, color, background) {
  const labelCanvas = document.createElement("canvas");
  labelCanvas.width = 384;
  labelCanvas.height = 96;
  const ctx = labelCanvas.getContext("2d");
  ctx.fillStyle = background;
  ctx.strokeStyle = "rgba(94,247,255,0.7)";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(8, 16, 368, 64, 12);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = `#${color.toString(16).padStart(6, "0")}`;
  ctx.font = "bold 28px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, 192, 49);

  const texture = new THREE.CanvasTexture(labelCanvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false }));
  sprite.scale.set(6.4, 1.6, 1);
  return sprite;
}

function tick() {
  const delta = Math.min(clock.getDelta(), 0.04);
  updatePlayer(delta);
  updateZone();
  updateNpcPrompts();
  updateActionPointStates();
  updateCamera(delta);
  animateWorld();
  inspectCooldown = Math.max(0, inspectCooldown - delta);
  renderer.render(scene, camera);
  requestAnimationFrame(tick);
}

function updatePlayer(delta) {
  if (dialogueOpen) {
    player.velocity.lerp(new THREE.Vector3(), 1 - Math.pow(0.002, delta));
    player.group.position.copy(player.position);
    return;
  }

  const forward = Number(keys.has("w") || keys.has("arrowup")) - Number(keys.has("s") || keys.has("arrowdown"));
  const strafe = Number(keys.has("d") || keys.has("arrowright")) - Number(keys.has("a") || keys.has("arrowleft"));
  const input = new THREE.Vector3(strafe, 0, -forward);
  const speed = keys.has("shift") ? 13 : 8.2;
  const desired = new THREE.Vector3();

  if (player.active && input.lengthSq() > 0) {
    input.normalize();
    desired.copy(input).multiplyScalar(speed);
    player.facing = Math.atan2(input.x, input.z);
  }

  player.velocity.lerp(desired, 1 - Math.pow(0.004, delta));
  const previous = player.position.clone();
  player.position.addScaledVector(player.velocity, delta);
  player.position.x = THREE.MathUtils.clamp(player.position.x, -45, 43);
  player.position.z = THREE.MathUtils.clamp(player.position.z, -34, 34);

  if (hitsObstacle(player.position)) {
    player.position.copy(previous);
    player.velocity.multiplyScalar(0.1);
  }

  player.group.position.copy(player.position);
  player.group.rotation.y = player.facing + Math.PI;
  const walk = player.velocity.length();
  player.group.position.y = Math.sin(clock.elapsedTime * 12) * Math.min(walk / 70, 0.08);
}

function hitsObstacle(position) {
  return obstacles.some((obstacle) => {
    const dx = position.x - obstacle.x;
    const dz = position.z - obstacle.z;
    return Math.hypot(dx, dz) < obstacle.radius + 0.55;
  });
}

function updateCamera(delta) {
  const offset = new THREE.Vector3(17, 22, 22);
  const targetPosition = player.position.clone().add(offset);
  camera.position.lerp(targetPosition, 1 - Math.pow(0.01, delta));
  camera.lookAt(player.position.x, 0.8, player.position.z);
}

function updateZone() {
  const zone = zones.find((candidate) => {
    const [width, depth] = candidate.size;
    return (
      Math.abs(player.position.x - candidate.position.x) <= width / 2 &&
      Math.abs(player.position.z - candidate.position.z) <= depth / 2
    );
  });

  const nextZone = zone?.name ?? "Watershed Path";
  if (nextZone === currentZone) return;
  currentZone = nextZone;
  zoneStatus.textContent = currentZone;
  if (player.active && zone) {
    showMessage(`Entered ${zone.name}. Press E to inspect what this place will teach in V2.`);
  }
}

function handleInteract() {
  if (!player.active || inspectCooldown > 0 || endingOpen) return;
  const npc = getNearestNpc(4.3);
  const action = getNearestAction(4);
  if (npc && !npc.userData.talked) {
    openDialogue(npc);
    return;
  }
  if (action) {
    handleAction(action);
    return;
  }
  if (npc) {
    openDialogue(npc);
    return;
  }
  inspectCurrentZone();
}

function inspectCurrentZone() {
  inspectCooldown = 0.8;
  const zone = zones.find((candidate) => candidate.name === currentZone);
  if (!zone) {
    showMessage("This path links the town's systems. Follow it to a named zone and inspect there.");
    return;
  }
  setObjective(`Inspected ${zone.name}. Step 2 will add people and choices here.`);
  showMessage(zone.message);
}

function getNearestNpc(maxDistance = 4.3) {
  let nearest = null;
  let nearestDistance = maxDistance;
  npcs.forEach((npc) => {
    const distance = npc.position.distanceTo(player.position);
    if (distance < nearestDistance) {
      nearest = npc;
      nearestDistance = distance;
    }
  });
  return nearest;
}

function updateNpcPrompts() {
  if (!player.active || dialogueOpen || endingOpen) return;
  const npc = getNearestNpc(4.3);
  if (npc && !npc.userData.talked) {
    setObjective(`Press E to talk with ${npc.userData.data.name}.`);
    return;
  }
  const action = getNearestAction(4);
  if (action) {
    const availability = getActionAvailability(action.userData.data);
    setObjective(availability.available ? `Press E to ${action.userData.data.name}.` : `Action nearby: ${action.userData.data.name} needs more groundwork.`);
    return;
  }
  if (!npc) return;
  setObjective(`Press E to revisit ${npc.userData.data.name}.`);
}

function getNearestAction(maxDistance = 4, includeCompleted = false) {
  let nearest = null;
  let nearestDistance = maxDistance;
  actionPoints.forEach((action) => {
    if (!includeCompleted && action.userData.completed) return;
    const distance = action.position.distanceTo(player.position);
    if (distance < nearestDistance) {
      nearest = action;
      nearestDistance = distance;
    }
  });
  return nearest;
}

function handleAction(action) {
  inspectCooldown = 0.45;
  const data = action.userData.data;
  if (action.userData.completed) {
    setObjective(`${data.name} is already complete.`);
    showMessage("That change is now part of the town. Look for another action marker.");
    return;
  }
  const availability = getActionAvailability(data);
  if (!availability.available) {
    playSound("locked");
    setObjective(`${data.name} is not ready yet.`);
    showMessage(availability.reason);
    return;
  }
  completeAction(action);
}

function completeAction(action) {
  const data = action.userData.data;
  action.userData.completed = true;
  completedActions.unshift(data.name);
  playSound("action");
  applyMeterEffects(data.effects);
  data.visual?.();
  action.userData.ring.material.color.setHex(0x23d9a6);
  action.userData.ring.material.opacity = 0.9;
  action.userData.beacon.material.color.setHex(0x23d9a6);
  action.userData.beacon.material.emissive.setHex(0x23d9a6);
  addActionLead(`Completed: ${data.name}`);
  setObjective(`Action complete: ${data.name}`);
  showMessage(data.result);
  if (completedActions.length >= actionData.length) {
    setObjective("All major actions complete. Review the watershed when you are ready.");
    showMessage("The town has moved from awareness to coordinated repair. The final review will show what changed.");
  }
}

function getActionAvailability(data) {
  if (data.requiredLeads && !data.requiredLeads.some((lead) => actionLeads.includes(lead))) {
    return { available: false, reason: data.locked };
  }
  if (data.requiredMeter && meters[data.requiredMeter.key] < data.requiredMeter.value) {
    return { available: false, reason: data.locked };
  }
  return { available: true, reason: "" };
}

function updateActionPointStates() {
  actionPoints.forEach((action, index) => {
    const { data, ring, beacon, completed } = action.userData;
    const available = getActionAvailability(data).available;
    ring.rotation.z += 0.012 + index * 0.0008;
    if (completed) {
      ring.material.opacity = 0.76 + Math.sin(clock.elapsedTime * 4 + index) * 0.1;
      return;
    }
    ring.material.color.setHex(available ? data.color : 0xff6b5a);
    ring.material.opacity = available ? 0.58 + Math.sin(clock.elapsedTime * 3 + index) * 0.12 : 0.22;
    beacon.material.emissiveIntensity = available ? 1.1 : 0.28;
  });
}

function openDialogue(npc) {
  activeNpc = npc;
  dialogueOpen = true;
  player.velocity.set(0, 0, 0);
  playSound("talk");
  const data = npc.userData.data;
  dialogueRole.textContent = data.role;
  dialogueName.textContent = data.name;
  dialogueChoices.textContent = "";
  if (npc.userData.talked) {
    dialogueText.textContent = npc.userData.lastReply ?? `${data.name} has already shared their perspective.`;
    const closeButton = document.createElement("button");
    closeButton.type = "button";
    closeButton.textContent = "Continue";
    closeButton.addEventListener("click", closeDialogue, { once: true });
    dialogueChoices.append(closeButton);
    dialoguePanel.classList.remove("is-hidden");
    setObjective(`Revisiting ${data.name}`);
    showMessage("Their perspective is already part of the town plan.");
    return;
  }
  dialogueText.textContent = data.intro;
  data.choices.forEach((choice, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.choiceIndex = String(index);
    button.textContent = choice.text;
    dialogueChoices.append(button);
  });
  dialoguePanel.classList.remove("is-hidden");
  setObjective(`Conversation: ${data.name}`);
  showMessage("Choose a response. The meters will update immediately.");
}

function chooseDialogueOption(index) {
  const data = activeNpc.userData.data;
  const choice = data.choices[index];
  if (!choice) return;
  playSound("choice");
  applyMeterEffects(choice.effects);
  activeNpc.userData.talked = true;
  activeNpc.userData.lastReply = choice.reply;
  activeNpc.userData.talkRing.material.color.setHex(0x23d9a6);
  activeNpc.userData.talkRing.material.opacity = 0.82;
  if (choice.lead) {
    addActionLead(choice.lead);
  }
  dialogueText.textContent = choice.reply;
  dialogueChoices.textContent = "";

  const closeButton = document.createElement("button");
  closeButton.type = "button";
  closeButton.textContent = "Continue";
  closeButton.addEventListener("click", closeDialogue, { once: true });
  dialogueChoices.append(closeButton);
  setObjective(`Meters updated after talking with ${data.name}.`);
  showMessage(summarizeProgress());
}

function closeDialogue() {
  dialoguePanel.classList.add("is-hidden");
  dialogueChoices.textContent = "";
  dialogueOpen = false;
  activeNpc = null;
  document.activeElement?.blur();
  canvas.focus();
  inspectCooldown = 0.35;
}

function applyMeterEffects(effects = {}) {
  Object.entries(effects).forEach(([key, delta]) => {
    meters[key] = THREE.MathUtils.clamp(meters[key] + delta, 0, 100);
  });
  updateHud();
  updateActionPointStates();
}

function addActionLead(lead) {
  if (actionLeads.includes(lead)) return;
  actionLeads.unshift(lead);
  updateMapList();
}

function summarizeProgress() {
  const talked = npcs.filter((npc) => npc.userData.talked).length;
  if (talked >= npcData.length) {
    return "You have heard every perspective. Now turn those conversations into visible action before review.";
  }
  return `${talked}/${npcData.length} people heard. Keep listening before choosing town-wide actions.`;
}

function animateWorld() {
  scene.traverse((object) => {
    if (object.isSprite) {
      object.lookAt(camera.position);
    }
  });
  npcs.forEach((npc, index) => {
    const ring = npc.userData.talkRing;
    ring.rotation.z += 0.015 + index * 0.001;
    if (!npc.userData.talked) {
      ring.material.opacity = 0.48 + Math.sin(clock.elapsedTime * 3 + index) * 0.12;
    }
  });
  if (worldVisuals.leakSpray?.visible) {
    worldVisuals.leakSpray.children.forEach((drop, index) => {
      drop.position.y = 0.28 + index * 0.16 + Math.sin(clock.elapsedTime * 7 + index) * 0.08;
    });
  }
  if (worldVisuals.meetingLights?.visible) {
    worldVisuals.meetingLights.children.forEach((light, index) => {
      light.position.y = 1.2 + Math.sin(clock.elapsedTime * 3 + index) * 0.35;
    });
  }
}

function updateHud() {
  waterScore.textContent = `${meters.waterHealth}%`;
  heatScore.textContent = `${meters.heatRisk}%`;
  pollutionScore.textContent = `${meters.pollution}%`;
  trustScore.textContent = `${meters.trust}%`;
  preparedScore.textContent = `${meters.preparedness}%`;
  stepBadge.textContent = "V2";
}

function updateMapList() {
  mapList.textContent = "";
  const entries = actionLeads.length > 0 ? actionLeads.slice(0, 5) : npcData.map((npc) => `Talk to ${npc.name}: ${npc.role}`);
  entries.forEach((entry) => {
    const item = document.createElement("li");
    item.textContent = entry;
    mapList.append(item);
  });
}

function showEnding() {
  if (!player.active) return;
  endingOpen = true;
  dialogueOpen = false;
  dialoguePanel.classList.add("is-hidden");
  player.velocity.set(0, 0, 0);

  const result = calculateEnding();
  endingTitle.textContent = result.title;
  endingSummary.textContent = result.summary;
  endingStats.textContent = "";

  [
    ["Water Health", `${meters.waterHealth}%`],
    ["Heat Risk", `${meters.heatRisk}%`],
    ["Pollution", `${meters.pollution}%`],
    ["Community Trust", `${meters.trust}%`],
    ["Preparedness", `${meters.preparedness}%`],
    ["Actions Completed", `${completedActions.length}/${actionData.length}`]
  ].forEach(([label, value]) => {
    const item = document.createElement("article");
    const itemLabel = document.createElement("span");
    const itemValue = document.createElement("strong");
    itemLabel.textContent = label;
    itemValue.textContent = value;
    item.append(itemLabel, itemValue);
    endingStats.append(item);
  });

  endPanel.classList.remove("is-hidden");
  setObjective(`Review: ${result.title}`);
  showMessage(result.message);
  playSound(result.sound);
}

function closeEnding() {
  endPanel.classList.add("is-hidden");
  endingOpen = false;
  canvas.focus();
}

function calculateEnding() {
  const talked = npcs.filter((npc) => npc.userData.talked).length;
  const actions = completedActions.length;
  const positiveScore =
    meters.waterHealth +
    (100 - meters.heatRisk) +
    (100 - meters.pollution) +
    meters.trust +
    meters.preparedness;
  const score = positiveScore + actions * 18 + talked * 8;

  if (actions <= 1 && talked <= 1) {
    return {
      title: "Crisis Ignored",
      sound: "fail",
      message: "Awareness stayed shallow.",
      summary: "The town heard too little and changed too little. Water stress remains a background emergency, which is how preventable crises become normal."
    };
  }

  if (actions < 3 || score < 285) {
    return {
      title: "Short-Term Fixes Only",
      sound: "locked",
      message: "Some symptoms improved, but the system is still fragile.",
      summary: "A few repairs helped, but the town has not built enough trust, preparation, or pollution control. The next heat wave or storm could undo the progress."
    };
  }

  if (actions < actionData.length || score < 390) {
    return {
      title: "Community Improving",
      sound: "choice",
      message: "The watershed is moving in the right direction.",
      summary: "Residents were heard, actions started, and the town can see how leaks, heat, runoff, wetlands, and reuse connect. The system is improving, but it still needs follow-through."
    };
  }

  return {
    title: "Resilient Watershed",
    sound: "win",
    message: "The town turned awareness into coordinated protection.",
    summary: "Water awareness became climate action: repair, shade, cleanup, wetland restoration, reuse, and community planning now reinforce each other before the next crisis arrives."
  };
}

function setObjective(text) {
  objective.textContent = text;
}

function showMessage(text) {
  message.textContent = text;
}

function ensureAudio() {
  if (audio) return;
  const context = new AudioContext();
  const master = context.createGain();
  master.gain.value = 0.42;
  master.connect(context.destination);
  audio = { context, master };
}

function playSound(type) {
  if (!audio) return;
  const { context, master } = audio;
  context.resume();
  const now = context.currentTime;
  const osc = context.createOscillator();
  const gain = context.createGain();
  const filter = context.createBiquadFilter();
  const settings = {
    start: [180, 360, 0.24, "triangle", 0.22],
    talk: [360, 440, 0.14, "sine", 0.11],
    choice: [520, 760, 0.18, "triangle", 0.16],
    action: [260, 880, 0.42, "triangle", 0.24],
    locked: [150, 95, 0.22, "sawtooth", 0.13],
    fail: [130, 65, 0.55, "sawtooth", 0.16],
    win: [320, 980, 0.82, "triangle", 0.22]
  }[type] ?? [300, 500, 0.16, "sine", 0.12];

  osc.type = settings[3];
  filter.type = "lowpass";
  filter.frequency.value = type === "locked" || type === "fail" ? 620 : 1800;
  osc.frequency.setValueAtTime(settings[0], now);
  osc.frequency.exponentialRampToValueAtTime(Math.max(1, settings[1]), now + settings[2]);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(settings[4], now + 0.025);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + settings[2]);
  osc.connect(filter);
  filter.connect(gain);
  gain.connect(master);
  osc.start(now);
  osc.stop(now + settings[2] + 0.05);
}

function resize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  updateResponsiveSceneLabels();
}

function updateResponsiveSceneLabels() {
  const showActionLabels = window.innerWidth > 760;
  actionPoints.forEach((action) => {
    action.userData.label.visible = showActionLabels;
  });
}
