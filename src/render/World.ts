import RAPIER from "@dimforge/rapier3d-compat";
import {
  AdditiveBlending,
  BoxGeometry,
  BufferGeometry,
  CircleGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DirectionalLight,
  DoubleSide,
  Float32BufferAttribute,
  FogExp2,
  Group,
  HemisphereLight,
  InstancedMesh,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  Object3D,
  PlaneGeometry,
  Points,
  PointsMaterial,
  RingGeometry,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  TorusGeometry,
  Vector3
} from "three";
import { actions, graphicsProfiles, npcs } from "../content/gameContent";
import type { GameState, GraphicsQuality, InputSnapshot, InteractionTarget } from "../types";
import { grassTexture, labelTexture, pavingTexture, roadTexture, soilTexture, waterNormalTexture } from "./textures";

type PlayerRig = {
  root: Group;
  body: Group;
  leftArm: Mesh;
  rightArm: Mesh;
  leftLeg: Mesh;
  rightLeg: Mesh;
};

type ActionVisual = {
  group: Group;
  ring: Mesh;
  beacon: Mesh;
  label: Sprite;
};

export class WatershedWorld {
  readonly player: PlayerRig;
  readonly colliders: Object3D[] = [];
  readonly targets: InteractionTarget[] = [];
  readonly actionVisuals = new Map<string, ActionVisual>();
  readonly npcVisuals = new Map<string, Group>();
  private physics: RAPIER.World | null = null;
  private playerBody: RAPIER.RigidBody | null = null;
  private playerCollider: RAPIER.Collider | null = null;
  private characterController: RAPIER.KinematicCharacterController | null = null;
  private waterMaterial: ShaderMaterial;
  private river: Mesh;
  private rain: Points;
  private ambientParticles: Points;
  private sun: DirectionalLight;
  private mutationGroups = new Map<string, Object3D>();
  private currentZone = "Town Center";
  private compactMode = false;
  private savedLabelVisibility = new Map<Sprite, boolean>();
  private firstPersonLabelVisibility = new Map<Sprite, boolean>();
  private elapsed = 0;
  private active = true;
  private firstPersonMode = false;

  constructor(
    private readonly scene: Scene,
    private quality: GraphicsQuality
  ) {
    scene.background = new Color(0x87b8ad);
    scene.fog = new FogExp2(0x87a99f, 0.012);
    this.waterMaterial = this.createWaterMaterial();
    this.river = new Mesh(new PlaneGeometry(15, 96, 32, graphicsProfiles[quality].waterSegments), this.waterMaterial);
    this.rain = this.createRain();
    this.ambientParticles = this.createAmbientParticles();
    this.sun = new DirectionalLight(0xffefcb, 2.4);
    this.player = this.createPerson(0x56c8ba, 0xffc85e, true) as PlayerRig;
  }

  async init(onProgress: (progress: number, label: string) => void): Promise<void> {
    onProgress(12, "Initializing field physics");
    await RAPIER.init();
    this.physics = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
    onProgress(26, "Laying out watershed terrain");
    this.buildLighting();
    this.buildTerrain();
    this.buildTown();
    onProgress(48, "Connecting neighborhoods and farms");
    this.buildResidential();
    this.buildFarm();
    this.buildRiverCorridor();
    onProgress(68, "Restoring wetland geometry");
    this.buildWetland();
    this.buildReuseWorks();
    this.buildVegetation();
    onProgress(82, "Placing residents and field actions");
    this.buildNpcs();
    this.buildActions();
    this.setupPlayerPhysics();
    this.scene.add(this.player.root, this.rain, this.ambientParticles);
    this.player.root.position.set(-8, 0, 20);
    onProgress(100, "Watershed ready");
  }

  setActive(active: boolean): void {
    this.active = active;
  }

  setPlayerFirstPerson(firstPerson: boolean): void {
    this.player.body.visible = !firstPerson;
    this.firstPersonMode = firstPerson;
    if (firstPerson) {
      this.scene.traverse((object) => {
        if (!(object instanceof Sprite)) return;
        this.firstPersonLabelVisibility.set(object, object.visible);
        object.visible = false;
      });
      return;
    }
    if (!this.compactMode) {
      this.firstPersonLabelVisibility.forEach((visible, sprite) => { sprite.visible = visible; });
    }
    this.firstPersonLabelVisibility.clear();
  }

  setChapter(chapter: number): void {
    this.rain.visible = chapter === 3;
    const targetColor = chapter === 3 ? new Color(0x526d6c) : new Color(0x87b8ad);
    this.scene.background = targetColor;
    if (this.scene.fog) this.scene.fog.color.copy(targetColor);
    this.sun.intensity = chapter === 3 ? 1.25 : 2.4;
  }

  setQuality(quality: GraphicsQuality): void {
    this.quality = quality;
    const profile = graphicsProfiles[quality];
    this.sun.castShadow = profile.shadows;
    (this.rain.material as PointsMaterial).size = quality === "low" ? 0.07 : 0.045;
  }

  update(delta: number, input: InputSnapshot, cameraForward: Vector3, state: GameState): { moved: boolean; speed: number; zone: string } {
    this.elapsed += delta;
    this.waterMaterial.uniforms.uTime.value = this.elapsed;
    this.waterMaterial.uniforms.uPollution.value = state.meters.pollution / 100;
    this.waterMaterial.uniforms.uHealth.value = state.meters.waterHealth / 100;

    this.animateMarkers(state);
    this.animateNpcs();
    this.animateWeather(delta, state);
    if (!this.active) return { moved: false, speed: 0, zone: this.currentZone };

    const movement = input.movement;
    const speed = input.sprint ? 8.2 : 5.1;
    let moved = false;
    if (movement.lengthSq() > 0.001) {
      const forward = cameraForward.clone().setY(0).normalize();
      const right = new Vector3(-forward.z, 0, forward.x);
      const direction = forward.multiplyScalar(movement.y).add(right.multiplyScalar(movement.x)).normalize();
      const desired = direction.multiplyScalar(speed * delta);
      this.moveWithPhysics(desired);
      const targetAngle = Math.atan2(direction.x, direction.z);
      this.player.root.rotation.y = MathUtils.lerp(this.player.root.rotation.y, targetAngle, 1 - Math.pow(0.005, delta));
      this.animatePlayer(speed);
      moved = true;
    } else {
      this.relaxPlayer();
    }
    this.currentZone = this.zoneAt(this.player.root.position);
    return { moved, speed, zone: this.currentZone };
  }

  applyState(state: GameState): void {
    state.worldMutations.forEach((mutation) => this.applyMutation(mutation));
    this.setChapter(state.chapter);
  }

  applyMutation(mutation: string): void {
    const group = this.mutationGroups.get(mutation);
    if (group) group.visible = true;
    if (mutation === "leak-repaired") this.mutationGroups.get("leak-active")!.visible = false;
    if (mutation === "river-sampled") this.mutationGroups.get("river-trash")!.visible = false;
  }

  updateTargetStates(state: GameState, availability: (id: string) => boolean): void {
    this.targets.forEach((target) => {
      if (target.kind === "npc") target.enabled = true;
      if (target.kind === "action") target.enabled = !state.completedActionIds.includes(target.id);
    });
    this.actionVisuals.forEach((visual, id) => {
      const completed = state.completedActionIds.includes(id);
      const available = availability(id);
      visual.group.visible = !completed;
      const color = available ? actions.find((action) => action.id === id)?.color ?? 0x63e1ce : 0x7d8782;
      (visual.beacon.material as MeshStandardMaterial).color.setHex(color);
      (visual.beacon.material as MeshStandardMaterial).emissive.setHex(available ? color : 0x111816);
      (visual.ring.material as MeshBasicMaterial).color.setHex(color);
      visual.label.material.opacity = available ? 1 : 0.56;
    });
  }

  setHints(visible: boolean): void {
    this.actionVisuals.forEach((visual) => {
      visual.ring.visible = visible;
      visual.label.visible = visible && !this.compactMode;
    });
  }

  setCompactMode(compact: boolean): void {
    if (compact === this.compactMode) return;
    this.compactMode = compact;
    if (compact) {
      this.scene.traverse((object) => {
        if (!(object instanceof Sprite)) return;
        this.savedLabelVisibility.set(object, object.visible);
        object.visible = false;
      });
      return;
    }
    this.savedLabelVisibility.forEach((visible, sprite) => { sprite.visible = visible; });
    this.savedLabelVisibility.clear();
    if (this.firstPersonMode) {
      this.scene.traverse((object) => {
        if (object instanceof Sprite) object.visible = false;
      });
    }
  }

  surfaceAt(position: Vector3): "stone" | "soil" | "grass" {
    if (position.x < -17 && position.z < -8) return "soil";
    if (Math.abs(position.x) < 12 && Math.abs(position.z) < 14) return "stone";
    return "grass";
  }

  private buildLighting(): void {
    this.scene.add(new HemisphereLight(0xc8fff5, 0x2a3425, 1.75));
    this.sun.position.set(-38, 55, 24);
    this.sun.castShadow = graphicsProfiles[this.quality].shadows;
    this.sun.shadow.mapSize.setScalar(graphicsProfiles[this.quality].shadowSize);
    this.sun.shadow.camera.left = -65;
    this.sun.shadow.camera.right = 65;
    this.sun.shadow.camera.top = 65;
    this.sun.shadow.camera.bottom = -65;
    this.sun.shadow.camera.near = 1;
    this.sun.shadow.camera.far = 140;
    this.scene.add(this.sun);
  }

  private buildTerrain(): void {
    const grass = grassTexture();
    grass.repeat.set(18, 14);
    const ground = new Mesh(new PlaneGeometry(100, 82), new MeshStandardMaterial({ map: grass, color: 0xa0c48d, roughness: 1 }));
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.scene.add(ground);

    const roadMap = roadTexture();
    roadMap.repeat.set(1, 7);
    this.addPlane(0, 0.025, 0, 7, 88, new MeshStandardMaterial({ map: roadMap, roughness: 0.92 }), true);
    this.addPlane(-18, 0.03, 0, 46, 6, new MeshStandardMaterial({ color: 0x46514e, roughness: 0.95 }), true);

    this.river.rotation.x = -Math.PI / 2;
    this.river.position.set(14, 0.08, 0);
    this.river.renderOrder = 2;
    this.scene.add(this.river);

    const bridge = this.addBox(14, 0.55, 3, 17, 0.7, 5.2, new MeshStandardMaterial({ color: 0x82735e, roughness: 0.74 }), true);
    bridge.name = "River bridge";
    this.addCollider(bridge, [8.5, 0.35, 2.6]);
    this.scene.add(this.createZoneSign("RIVER CORRIDOR", "Every street flows here", 20, 2.6, -16, "#70c9ff"));
  }

  private buildTown(): void {
    const paving = pavingTexture();
    paving.repeat.set(5, 5);
    this.addPlane(-5, 0.06, 4, 22, 22, new MeshStandardMaterial({ map: paving, roughness: 0.76 }), true);
    const pavilion = new Group();
    const roofMaterial = new MeshStandardMaterial({ color: 0x315d57, roughness: 0.62, metalness: 0.18 });
    for (let index = 0; index < 6; index += 1) {
      const angle = index / 6 * Math.PI * 2;
      const post = new Mesh(new CylinderGeometry(0.16, 0.2, 4.2, 10), new MeshStandardMaterial({ color: 0xd4c9ad, roughness: .65 }));
      post.position.set(Math.cos(angle) * 4.2, 2.1, Math.sin(angle) * 4.2);
      post.castShadow = true;
      pavilion.add(post);
    }
    const roof = new Mesh(new ConeGeometry(5.5, 2.2, 6), roofMaterial);
    roof.position.y = 5;
    roof.castShadow = true;
    pavilion.add(roof);
    this.colliders.push(roof);
    pavilion.position.set(-4, 0, 4);
    this.scene.add(pavilion);
    this.addStaticCuboid(-4, 2.1, 4, 4.6, 2.1, 4.6, false);
    this.scene.add(this.createZoneSign("TOWN CENTER", "Decisions become public", -4, 2.8, 13, "#f3ca62"));

    this.addBuilding(-13, 4, 7, 6, 0x74958c, "COMMUNITY HALL");
    this.addBuilding(4, -4, 7, 7, 0x6b8582, "CLINIC");
    this.addBuilding(4, 13, 8, 6, 0x98795f, "PUBLIC WORKS");
  }

  private buildResidential(): void {
    [-30, -22].forEach((x, row) => {
      [4, 13, 22].forEach((z, index) => this.addBuilding(x, z, 6.4, 6, row === 0 ? 0xa87d66 : 0x8f9586, `HOME ${index + 1}`));
    });
    this.scene.add(this.createZoneSign("RESIDENTIAL TERRACE", "Leaks, heat and daily choices", -26, 2.6, 27, "#f1a65a"));

    const leak = new Group();
    const leakMaterial = new MeshBasicMaterial({ color: 0x70dfff, transparent: true, opacity: .75 });
    for (let index = 0; index < 16; index += 1) {
      const drop = new Mesh(new SphereGeometry(.08 + Math.random() * .05, 8, 6), leakMaterial);
      drop.position.set(Math.random() * .8 - .4, Math.random() * 1.8, Math.random() * .4 - .2);
      leak.add(drop);
    }
    leak.position.set(-29, 0.2, 9);
    this.scene.add(leak);
    this.mutationGroups.set("leak-active", leak);

    const rainGarden = new Group();
    for (let index = 0; index < 20; index += 1) this.addPlantTo(rainGarden, (Math.random() - .5) * 5, (Math.random() - .5) * 2.4, index % 3 === 0 ? 0xf0c05d : 0x62bd79);
    rainGarden.position.set(-20, 0, 18);
    rainGarden.visible = false;
    this.scene.add(rainGarden);
    this.mutationGroups.set("rain-garden", rainGarden);

    const barrels = new Group();
    for (let index = 0; index < 4; index += 1) {
      const barrel = new Mesh(new CylinderGeometry(.45, .48, 1.2, 18), new MeshStandardMaterial({ color: 0x397ca0, roughness: .42, metalness: .18 }));
      barrel.position.set(index * 1.2, .6, 0);
      barrels.add(barrel);
    }
    barrels.position.set(-22, 0, 9);
    barrels.visible = false;
    this.scene.add(barrels);
    this.mutationGroups.set("rain-capture", barrels);
  }

  private buildFarm(): void {
    const soil = soilTexture();
    soil.repeat.set(7, 5);
    this.addPlane(-28, 0.07, -18, 22, 18, new MeshStandardMaterial({ map: soil, roughness: 1 }), true);
    const rows = new Group();
    for (let row = 0; row < 7; row += 1) {
      const bed = new Mesh(new BoxGeometry(15, .18, .55), new MeshStandardMaterial({ color: row % 2 ? 0x61412d : 0x75533a, roughness: 1 }));
      bed.position.set(0, .09, -5.2 + row * 1.75);
      rows.add(bed);
      for (let index = 0; index < 12; index += 1) this.addPlantTo(rows, -6.8 + index * 1.2, -5.2 + row * 1.75, row % 2 ? 0x6da848 : 0x9caf58, .5);
    }
    rows.position.set(-28, .08, -18);
    this.scene.add(rows);
    this.scene.add(this.createZoneSign("FARM COMMONS", "Food begins with living soil", -28, 2.8, -29, "#9ddb73"));

    const adapted = new Group();
    const mulch = new Mesh(new PlaneGeometry(17, 13), new MeshStandardMaterial({ color: 0x9a7651, roughness: 1 }));
    mulch.rotation.x = -Math.PI / 2;
    mulch.position.y = .18;
    adapted.add(mulch);
    for (let index = 0; index < 28; index += 1) this.addPlantTo(adapted, (Math.random() - .5) * 15, (Math.random() - .5) * 11, index % 4 === 0 ? 0xe9bd55 : 0x62bd67, .75);
    adapted.position.set(-28, 0, -18);
    adapted.visible = false;
    this.scene.add(adapted);
    this.mutationGroups.set("farm-adapted", adapted);
  }

  private buildRiverCorridor(): void {
    const trash = new Group();
    const colors = [0xff6f59, 0xf3cb64, 0x7fc5e8, 0xd7e4df];
    for (let index = 0; index < 32; index += 1) {
      const item = new Mesh(new BoxGeometry(.2 + Math.random() * .35, .08, .16 + Math.random() * .28), new MeshStandardMaterial({ color: colors[index % colors.length], roughness: .8 }));
      item.position.set((Math.random() - .5) * 12, .12, (Math.random() - .5) * 18);
      item.rotation.y = Math.random() * Math.PI;
      trash.add(item);
    }
    trash.position.set(14, 0, -8);
    this.scene.add(trash);
    this.mutationGroups.set("river-trash", trash);

    const sampled = new Group();
    for (let index = 0; index < 4; index += 1) {
      const flag = new Mesh(new ConeGeometry(.15, .7, 5), new MeshStandardMaterial({ color: 0x70c9ff, emissive: 0x143a54 }));
      flag.position.set(index * 2 - 3, .35, Math.sin(index) * 2);
      sampled.add(flag);
    }
    sampled.position.set(14, 0, -8);
    sampled.visible = false;
    this.scene.add(sampled);
    this.mutationGroups.set("river-sampled", sampled);
  }

  private buildWetland(): void {
    const wetland = new Group();
    for (let index = 0; index < 10; index += 1) {
      const pool = new Mesh(new CircleGeometry(1.2 + Math.random() * 2.2, 24), new MeshPhysicalMaterial({ color: 0x398d88, transparent: true, opacity: .78, roughness: .2, metalness: .05 }));
      pool.rotation.x = -Math.PI / 2;
      pool.position.set((Math.random() - .5) * 16, .08, (Math.random() - .5) * 13);
      wetland.add(pool);
    }
    wetland.position.set(30, 0, -23);
    this.scene.add(wetland);
    this.scene.add(this.createZoneSign("LOWER WETLAND", "Living flood infrastructure", 30, 2.8, -34, "#51d9ae"));

    const restored = new Group();
    for (let index = 0; index < 120; index += 1) {
      const reed = new Mesh(new CylinderGeometry(.025, .04, .8 + Math.random() * 1.2, 5), new MeshStandardMaterial({ color: index % 5 === 0 ? 0xd2b85d : 0x5d9f54, roughness: .9 }));
      reed.position.set((Math.random() - .5) * 18, reed.geometry.parameters.height / 2, (Math.random() - .5) * 14);
      restored.add(reed);
    }
    restored.position.set(30, 0, -23);
    restored.visible = false;
    this.scene.add(restored);
    this.mutationGroups.set("wetland-restored", restored);
  }

  private buildReuseWorks(): void {
    const pad = this.addBox(28, .15, 18, 18, .3, 15, new MeshStandardMaterial({ color: 0x677b78, roughness: .74 }), true);
    this.addCollider(pad, [9, .15, 7.5]);
    const tankMaterial = new MeshStandardMaterial({ color: 0xa7c8c2, roughness: .3, metalness: .6 });
    [-1, 1].forEach((direction) => {
      const tank = new Mesh(new CylinderGeometry(2, 2.2, 6, 24), tankMaterial);
      tank.position.set(28 + direction * 4, 3.3, 19);
      tank.castShadow = true;
      this.scene.add(tank);
      this.addStaticCuboid(tank.position.x, 3.3, 19, 2.2, 3.3, 2.2, true);
    });
    this.addBuilding(28, 11, 11, 6, 0x536b70, "WATER REUSE LAB");
    this.scene.add(this.createZoneSign("REUSE WORKS", "Use water more than once", 28, 2.8, 29, "#caa6ff"));

    const online = new Group();
    for (let index = 0; index < 10; index += 1) {
      const light = new Mesh(new SphereGeometry(.12, 10, 8), new MeshBasicMaterial({ color: index % 3 === 0 ? 0xf3ca62 : 0x63e1ce }));
      light.position.set(-5 + index * 1.1, 1.2 + Math.sin(index) * .5, 0);
      online.add(light);
    }
    online.position.set(28, 0, 15);
    online.visible = false;
    this.scene.add(online);
    this.mutationGroups.set("reuse-online", online);

    const readiness = this.createZoneSign("STORM NETWORK: READY", "Backup water / transport / care", 22, 3.3, 14, "#ff7d68");
    readiness.visible = false;
    this.scene.add(readiness);
    this.mutationGroups.set("storm-ready", readiness);
  }

  private buildVegetation(): void {
    const profile = graphicsProfiles[this.quality];
    const count = Math.floor(115 * profile.vegetation);
    const trunkGeometry = new CylinderGeometry(.12, .2, 1.5, 7);
    const crownGeometry = new SphereGeometry(.9, 8, 6);
    const trunks = new InstancedMesh(trunkGeometry, new MeshStandardMaterial({ color: 0x69482f, roughness: 1 }), count);
    const crowns = new InstancedMesh(crownGeometry, new MeshStandardMaterial({ color: 0x427c4a, roughness: .92 }), count);
    trunks.castShadow = crowns.castShadow = profile.shadows;
    const dummy = new Object3D();
    let placed = 0;
    while (placed < count) {
      const x = Math.random() * 92 - 46;
      const z = Math.random() * 72 - 36;
      if (Math.abs(x - 14) < 10 || Math.abs(x) < 8 || (x < -17 && z < -8) || (Math.abs(x + 5) < 13 && Math.abs(z - 4) < 13)) continue;
      const scale = .75 + Math.random() * .75;
      dummy.position.set(x, .75 * scale, z);
      dummy.scale.set(scale, scale, scale);
      dummy.updateMatrix();
      trunks.setMatrixAt(placed, dummy.matrix);
      dummy.position.y = 2.05 * scale;
      dummy.scale.set(scale, scale * 1.1, scale);
      dummy.updateMatrix();
      crowns.setMatrixAt(placed, dummy.matrix);
      placed += 1;
    }
    this.scene.add(trunks, crowns);

    const shade = new Group();
    for (let index = 0; index < 9; index += 1) this.addTreeTo(shade, -4 + index * 1.4, Math.sin(index * .8) * 1.2, 1.15);
    shade.position.set(-13, 0, 1);
    shade.visible = false;
    this.scene.add(shade);
    this.mutationGroups.set("shade-planted", shade);
  }

  private buildNpcs(): void {
    npcs.forEach((definition, index) => {
      const rig = this.createPerson(definition.color, 0x314a55, false).root;
      rig.position.fromArray(definition.position);
      rig.userData.baseY = rig.position.y;
      rig.userData.offset = index * .7;
      const halo = new Mesh(new RingGeometry(.72, .82, 32), new MeshBasicMaterial({ color: definition.color, transparent: true, opacity: .72, side: DoubleSide }));
      halo.rotation.x = -Math.PI / 2;
      halo.position.y = .05;
      rig.add(halo);
      const label = this.createSprite(definition.name, definition.role, `#${definition.color.toString(16).padStart(6, "0")}`);
      label.position.y = 3.25;
      rig.add(label);
      this.scene.add(rig);
      this.npcVisuals.set(definition.id, rig);
      this.targets.push({ id: definition.id, kind: "npc", label: `Talk with ${definition.name}`, object: rig, range: 4.1, enabled: true });
    });
  }

  private buildActions(): void {
    actions.forEach((definition, index) => {
      const group = new Group();
      group.position.fromArray(definition.position);
      group.userData.offset = index * .45;
      const ring = new Mesh(new TorusGeometry(1.25, .035, 8, 52), new MeshBasicMaterial({ color: definition.color, transparent: true, opacity: .8 }));
      ring.rotation.x = Math.PI / 2;
      ring.position.y = .08;
      const base = new Mesh(new CylinderGeometry(.45, .6, .18, 8), new MeshStandardMaterial({ color: 0x173e36, roughness: .62, metalness: .25 }));
      base.position.y = .09;
      const beacon = new Mesh(new ConeGeometry(.32, .68, 4), new MeshStandardMaterial({ color: definition.color, emissive: definition.color, emissiveIntensity: .45, roughness: .28 }));
      beacon.position.y = .75;
      beacon.rotation.y = Math.PI / 4;
      const label = this.createSprite(definition.shortLabel, definition.zone, `#${definition.color.toString(16).padStart(6, "0")}`);
      label.position.y = 2.25;
      label.scale.multiplyScalar(.78);
      group.add(ring, base, beacon, label);
      this.scene.add(group);
      this.actionVisuals.set(definition.id, { group, ring, beacon, label });
      this.targets.push({ id: definition.id, kind: "action", label: definition.name, object: group, range: 3.7, enabled: true });
    });
  }

  private setupPlayerPhysics(): void {
    if (!this.physics) return;
    const bodyDesc = RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(-8, 1.05, 20);
    this.playerBody = this.physics.createRigidBody(bodyDesc);
    this.playerCollider = this.physics.createCollider(RAPIER.ColliderDesc.capsule(.55, .42), this.playerBody);
    this.characterController = this.physics.createCharacterController(.06);
    this.characterController.setSlideEnabled(true);
    this.characterController.setMaxSlopeClimbAngle(45 * Math.PI / 180);
    this.characterController.enableAutostep(.4, .25, true);
  }

  private moveWithPhysics(desired: Vector3): void {
    if (!this.physics || !this.playerBody || !this.playerCollider || !this.characterController) {
      this.player.root.position.add(desired);
      return;
    }
    this.characterController.computeColliderMovement(this.playerCollider, { x: desired.x, y: -0.03, z: desired.z });
    const corrected = this.characterController.computedMovement();
    const current = this.playerBody.translation();
    const next = { x: current.x + corrected.x, y: Math.max(1.05, current.y + corrected.y), z: current.z + corrected.z };
    this.playerBody.setNextKinematicTranslation(next);
    this.physics.step();
    const position = this.playerBody.translation();
    this.player.root.position.set(position.x, position.y - 1.05, position.z);
  }

  private animatePlayer(speed: number): void {
    const stride = Math.sin(this.elapsed * (speed > 6 ? 12 : 8)) * .62;
    this.player.leftLeg.rotation.x = stride;
    this.player.rightLeg.rotation.x = -stride;
    this.player.leftArm.rotation.x = -stride * .72;
    this.player.rightArm.rotation.x = stride * .72;
    this.player.body.position.y = Math.abs(Math.sin(this.elapsed * 8)) * .05;
  }

  private relaxPlayer(): void {
    const damping = .82;
    this.player.leftLeg.rotation.x *= damping;
    this.player.rightLeg.rotation.x *= damping;
    this.player.leftArm.rotation.x *= damping;
    this.player.rightArm.rotation.x *= damping;
    this.player.body.position.y = Math.sin(this.elapsed * 1.8) * .02;
  }

  private animateMarkers(state: GameState): void {
    this.actionVisuals.forEach((visual, id) => {
      if (!visual.group.visible) return;
      const pulse = .5 + Math.sin(this.elapsed * 2.8 + visual.group.userData.offset) * .5;
      visual.ring.scale.setScalar(1 + pulse * .16);
      (visual.ring.material as MeshBasicMaterial).opacity = .35 + pulse * .45;
      visual.beacon.rotation.y += .018;
      visual.beacon.position.y = .72 + Math.sin(this.elapsed * 2 + visual.group.userData.offset) * .12;
      const completed = state.completedActionIds.includes(id);
      visual.group.visible = !completed;
    });
  }

  private animateNpcs(): void {
    this.npcVisuals.forEach((rig) => {
      rig.rotation.y += Math.sin(this.elapsed * .7 + rig.userData.offset) * .001;
      rig.position.y = rig.userData.baseY + Math.sin(this.elapsed * 1.6 + rig.userData.offset) * .025;
    });
  }

  private animateWeather(delta: number, state: GameState): void {
    this.ambientParticles.rotation.y += delta * .012;
    if (this.rain.visible) {
      const positions = this.rain.geometry.attributes.position;
      for (let index = 0; index < positions.count; index += 1) {
        let y = positions.getY(index) - delta * (13 + state.meters.preparedness * .02);
        if (y < 0) y = 22 + Math.random() * 8;
        positions.setY(index, y);
      }
      positions.needsUpdate = true;
    }
  }

  private zoneAt(position: Vector3): string {
    if (position.x < -16 && position.z < -8) return "Farm Commons";
    if (position.x < -16 && position.z >= -8) return "Residential Terrace";
    if (position.x > 21 && position.z < -10) return "Lower Wetland";
    if (position.x > 20 && position.z > 5) return "Reuse Works";
    if (position.x > 6 && position.x < 21) return "River Corridor";
    return "Town Center";
  }

  private createPerson(primary: number, secondary: number, player: boolean): PlayerRig {
    const root = new Group();
    const body = new Group();
    const uniformMaterial = new MeshStandardMaterial({ color: primary, roughness: .68 });
    const accentMaterial = new MeshStandardMaterial({ color: secondary, roughness: .72 });
    const darkMaterial = new MeshStandardMaterial({ color: 0x17302e, roughness: .78 });
    const skinMaterial = new MeshStandardMaterial({ color: player ? 0xb97955 : 0xc98f68, roughness: .76 });
    const torso = new Mesh(new CylinderGeometry(.35, .43, 1.08, 12), uniformMaterial);
    torso.position.y = 1.47;
    torso.castShadow = true;
    const shoulders = new Mesh(new BoxGeometry(.88, .22, .42), uniformMaterial);
    shoulders.position.set(0, 1.87, 0);
    shoulders.castShadow = true;
    const neck = new Mesh(new CylinderGeometry(.12, .14, .22, 10), skinMaterial);
    neck.position.y = 2.03;
    const head = new Mesh(new SphereGeometry(.31, 18, 14), skinMaterial);
    head.position.y = 2.25;
    head.castShadow = true;
    const nose = new Mesh(new ConeGeometry(.055, .14, 8), skinMaterial);
    nose.rotation.x = Math.PI / 2;
    nose.position.set(0, 2.24, .3);
    const eyeMaterial = new MeshBasicMaterial({ color: 0x17211f });
    const leftEye = new Mesh(new SphereGeometry(.028, 8, 6), eyeMaterial);
    const rightEye = leftEye.clone();
    leftEye.position.set(-.105, 2.33, .282);
    rightEye.position.set(.105, 2.33, .282);
    const leftVestStrip = new Mesh(new BoxGeometry(.055, .48, .035), accentMaterial);
    const rightVestStrip = leftVestStrip.clone();
    leftVestStrip.position.set(-.18, 1.58, .405);
    rightVestStrip.position.set(.18, 1.58, .405);
    const badge = new Mesh(new CircleGeometry(.065, 12), new MeshBasicMaterial({ color: 0xeff8e8 }));
    badge.position.set(.1, 1.7, .427);
    const leftArm = new Mesh(new CylinderGeometry(.1, .115, .9, 8), uniformMaterial);
    const rightArm = leftArm.clone();
    leftArm.position.set(-.48, 1.43, 0);
    rightArm.position.set(.48, 1.43, 0);
    const leftHand = new Mesh(new SphereGeometry(.115, 10, 8), skinMaterial);
    const rightHand = leftHand.clone();
    leftHand.position.y = -.48;
    rightHand.position.y = -.48;
    leftArm.add(leftHand);
    rightArm.add(rightHand);
    const leftLeg = new Mesh(new CylinderGeometry(.12, .145, .9, 8), darkMaterial);
    const rightLeg = leftLeg.clone();
    leftLeg.position.set(-.2, .52, 0);
    rightLeg.position.set(.2, .52, 0);
    const leftBoot = new Mesh(new BoxGeometry(.25, .18, .42), darkMaterial);
    const rightBoot = leftBoot.clone();
    leftBoot.position.set(0, -.46, .08);
    rightBoot.position.set(0, -.46, .08);
    leftLeg.add(leftBoot);
    rightLeg.add(rightBoot);
    body.add(torso, shoulders, neck, head, nose, leftEye, rightEye, leftVestStrip, rightVestStrip, badge, leftArm, rightArm, leftLeg, rightLeg);
    if (player) {
      const packMaterial = new MeshStandardMaterial({ color: secondary, roughness: .82 });
      const pack = new Mesh(new BoxGeometry(.54, .78, .25), packMaterial);
      pack.position.set(0, 1.48, -.43);
      pack.rotation.x = -.06;
      pack.castShadow = true;
      const packTop = new Mesh(new CylinderGeometry(.27, .27, .18, 10), packMaterial);
      packTop.rotation.z = Math.PI / 2;
      packTop.position.set(0, 1.86, -.43);
      const leftStrap = new Mesh(new TorusGeometry(.29, .035, 6, 16, Math.PI), accentMaterial);
      const rightStrap = leftStrap.clone();
      leftStrap.rotation.set(Math.PI / 2, 0, Math.PI / 2);
      rightStrap.rotation.copy(leftStrap.rotation);
      leftStrap.position.set(-.24, 1.55, -.03);
      rightStrap.position.set(.24, 1.55, -.03);
      body.add(pack, packTop, leftStrap, rightStrap);
    }
    root.add(body);
    return { root, body, leftArm, rightArm, leftLeg, rightLeg };
  }

  private createWaterMaterial(): ShaderMaterial {
    const normals = waterNormalTexture();
    normals.repeat.set(4, 16);
    return new ShaderMaterial({
      transparent: true,
      side: DoubleSide,
      uniforms: { uTime: { value: 0 }, uPollution: { value: .6 }, uHealth: { value: .42 }, uNormal: { value: normals } },
      vertexShader: `
        uniform float uTime;
        varying vec2 vUv;
        varying float vWave;
        void main() {
          vUv = uv;
          vec3 p = position;
          float wave = sin(p.y * .42 + uTime * 1.25) * .16 + sin(p.x * .8 - uTime * .8) * .09;
          p.z += wave;
          vWave = wave;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: `
        uniform float uTime;
        uniform float uPollution;
        uniform float uHealth;
        uniform sampler2D uNormal;
        varying vec2 vUv;
        varying float vWave;
        void main() {
          vec2 uv = vUv + vec2(uTime * .012, -uTime * .032);
          float ripples = texture2D(uNormal, uv * vec2(2.0, 8.0)).r;
          vec3 clean = vec3(.055, .58, .66);
          vec3 dirty = vec3(.29, .34, .21);
          vec3 color = mix(clean, dirty, clamp(uPollution * .68 - uHealth * .25, 0.0, .82));
          color += (ripples - .5) * .18 + vWave * .18;
          gl_FragColor = vec4(color, .82 + ripples * .12);
        }`
    });
  }

  private createRain(): Points {
    const count = Math.floor(700 * graphicsProfiles[this.quality].particles);
    const positions: number[] = [];
    for (let index = 0; index < count; index += 1) positions.push(Math.random() * 92 - 46, Math.random() * 30, Math.random() * 72 - 36);
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
    const points = new Points(geometry, new PointsMaterial({ color: 0xc8ecf2, size: .045, transparent: true, opacity: .6 }));
    points.visible = false;
    return points;
  }

  private createAmbientParticles(): Points {
    const count = Math.floor(420 * graphicsProfiles[this.quality].particles);
    const positions: number[] = [];
    for (let index = 0; index < count; index += 1) positions.push(Math.random() * 96 - 48, 1 + Math.random() * 12, Math.random() * 76 - 38);
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
    return new Points(geometry, new PointsMaterial({ color: 0xe7f5d5, size: .035, transparent: true, opacity: .32, blending: AdditiveBlending }));
  }

  private addPlane(x: number, y: number, z: number, width: number, depth: number, material: MeshStandardMaterial, receiveShadow: boolean): Mesh {
    const mesh = new Mesh(new PlaneGeometry(width, depth), material);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, y, z);
    mesh.receiveShadow = receiveShadow;
    this.scene.add(mesh);
    return mesh;
  }

  private addBox(x: number, y: number, z: number, width: number, height: number, depth: number, material: MeshStandardMaterial, shadows: boolean): Mesh {
    const mesh = new Mesh(new BoxGeometry(width, height, depth), material);
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = shadows;
    this.scene.add(mesh);
    return mesh;
  }

  private addBuilding(x: number, z: number, width: number, depth: number, color: number, label: string): void {
    const height = 3.5 + (Math.abs(x + z) % 2.5);
    const building = this.addBox(x, height / 2, z, width, height, depth, new MeshStandardMaterial({ color, roughness: .82 }), true);
    this.addCollider(building, [width / 2, height / 2, depth / 2]);
    const roof = new Mesh(new ConeGeometry(Math.max(width, depth) * .7, 1.4, 4), new MeshStandardMaterial({ color: 0x34423f, roughness: .76 }));
    roof.rotation.y = Math.PI / 4;
    roof.position.set(x, height + .7, z);
    roof.castShadow = true;
    this.scene.add(roof);
    this.colliders.push(roof);
    const sign = this.createSprite(label, "WATERSHED DISTRICT", "#d8e9e2");
    sign.position.set(x, 2.4, z + depth / 2 + .08);
    sign.scale.multiplyScalar(.55);
    this.scene.add(sign);
  }

  private addCollider(mesh: Mesh, halfExtents: [number, number, number]): void {
    this.colliders.push(mesh);
    this.addStaticCuboid(mesh.position.x, mesh.position.y, mesh.position.z, halfExtents[0], halfExtents[1], halfExtents[2], true);
  }

  private addStaticCuboid(x: number, y: number, z: number, hx: number, hy: number, hz: number, physical: boolean): void {
    if (!physical || !this.physics) return;
    const body = this.physics.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(x, y, z));
    this.physics.createCollider(RAPIER.ColliderDesc.cuboid(hx, hy, hz), body);
  }

  private addTreeTo(group: Group, x: number, z: number, scale = 1): void {
    const trunk = new Mesh(new CylinderGeometry(.12 * scale, .18 * scale, 1.4 * scale, 7), new MeshStandardMaterial({ color: 0x69472d, roughness: 1 }));
    const crown = new Mesh(new SphereGeometry(.82 * scale, 9, 7), new MeshStandardMaterial({ color: 0x438252, roughness: .9 }));
    trunk.position.set(x, .7 * scale, z);
    crown.position.set(x, 2 * scale, z);
    trunk.castShadow = crown.castShadow = true;
    group.add(trunk, crown);
  }

  private addPlantTo(group: Group, x: number, z: number, color: number, scale = 1): void {
    const plant = new Mesh(new ConeGeometry(.12 * scale, .65 * scale, 6), new MeshStandardMaterial({ color, roughness: .9 }));
    plant.position.set(x, .35 * scale, z);
    group.add(plant);
  }

  private createSprite(title: string, subtitle: string, accent: string): Sprite {
    const texture = labelTexture(title, subtitle, accent);
    const sprite = new Sprite(new SpriteMaterial({ map: texture, transparent: true, depthTest: true }));
    sprite.scale.set(3.7, .87, 1);
    return sprite;
  }

  private createZoneSign(title: string, subtitle: string, x: number, y: number, z: number, accent: string): Sprite {
    const sprite = this.createSprite(title, subtitle, accent);
    sprite.position.set(x, y, z);
    sprite.scale.set(5.4, 1.26, 1);
    return sprite;
  }
}
