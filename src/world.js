// Isla Nublar Sector 4 — 3D Jungle Compound, Landmarks, Weather & Interactables
import * as THREE from '../vendor/three.module.min.js';
import { VHS_LOGS } from './lore.js';

export function getTerrainHeight(x, z) {
  // Flat road / outpost zones with gentle jungle rolling hills
  const distOutpost = Math.hypot(x, z);
  const outpostFlat = Math.min(1, Math.max(0, (distOutpost - 10) / 14));

  const hill =
    Math.sin(x * 0.045) * Math.cos(z * 0.045) * 1.15 +
    Math.sin(x * 0.11 + 1.3) * Math.sin(z * 0.09) * 0.45 +
    Math.cos((x + z) * 0.03) * 0.65;

  return hill * outpostFlat;
}

function makeCanvasTexture(width, height, drawFn) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  drawFn(ctx, width, height);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createGroundTexture() {
  const tex = makeCanvasTexture(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#1b2217';
    ctx.fillRect(0, 0, w, h);
    // Mud & moss mottling
    for (let i = 0; i < 4500; i++) {
      const x = Math.random() * w;
      const y = Math.random() * h;
      const r = 1 + Math.random() * 8;
      const pick = Math.random();
      if (pick < 0.45) ctx.fillStyle = 'rgba(34, 28, 20, 0.35)';
      else if (pick < 0.8) ctx.fillStyle = 'rgba(22, 36, 18, 0.32)';
      else ctx.fillStyle = 'rgba(54, 44, 32, 0.25)';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    // Wet sheen speckles
    for (let i = 0; i < 1200; i++) {
      ctx.fillStyle = 'rgba(70, 82, 74, 0.16)';
      ctx.fillRect(Math.random() * w, Math.random() * h, 2, 2);
    }
  });
  tex.repeat.set(22, 22);
  return tex;
}

function createWarningSignTexture(line1, line2, accent = '#d4a11e') {
  const tex = makeCanvasTexture(512, 256, (ctx, w, h) => {
    ctx.fillStyle = '#191b18';
    ctx.fillRect(0, 0, w, h);

    // Hazard stripe border
    ctx.fillStyle = accent;
    ctx.fillRect(10, 10, w - 20, h - 20);
    ctx.fillStyle = '#141513';
    ctx.fillRect(22, 22, w - 44, h - 44);

    // Header bar
    ctx.fillStyle = '#a31b1b';
    ctx.fillRect(30, 30, w - 60, 62);

    ctx.fillStyle = '#f2ece1';
    ctx.font = 'bold 42px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('DANGER', w / 2, 75);

    ctx.fillStyle = accent;
    ctx.font = 'bold 32px monospace';
    ctx.fillText(line1, w / 2, 146);

    ctx.fillStyle = '#d6d4c8';
    ctx.font = 'bold 26px monospace';
    ctx.fillText(line2, w / 2, 198);

    // Grime & rain streaks
    for (let i = 0; i < 240; i++) {
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.fillRect(Math.random() * w, Math.random() * h, 3, 18);
    }
  });
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

function createCorrugatedTexture() {
  const tex = makeCanvasTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#2d3330';
    ctx.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 16) {
      const grad = ctx.createLinearGradient(x, 0, x + 16, 0);
      grad.addColorStop(0, '#1e2321');
      grad.addColorStop(0.5, '#434b46');
      grad.addColorStop(1, '#1a1f1d');
      ctx.fillStyle = grad;
      ctx.fillRect(x, 0, 16, h);
    }
    // Rust patches
    for (let i = 0; i < 40; i++) {
      ctx.fillStyle = 'rgba(92, 46, 20, 0.28)';
      ctx.fillRect(Math.random() * w, Math.random() * h, 14 + Math.random() * 24, 24 + Math.random() * 48);
    }
  });
  tex.repeat.set(3, 2);
  return tex;
}

export class IslaNublarWorld {
  constructor(scene) {
    this.scene = scene;
    this.bounds = { minX: -58, maxX: 58, minZ: -88, maxZ: 18 };
    this.colliders = []; // { x, z, r } or { minX, maxX, minZ, maxZ }
    this.junctions = [];
    this.pickups = [];
    this.lockoutConsole = null;
    this.beaconLights = [];
    this.sparkEmitters = [];
    this.rainSystem = null;
    this.lightningLight = null;
    this.ambientLight = null;
    this.hemiLight = null;
    this.lightningTimer = 7;
    this.lightningFlash = 0;
    this.breachPosition = new THREE.Vector3(-36, 0, -45);
    this.fenceLineZ = -48;

    this._buildLighting();
    this._buildTerrainAndRoads();
    this._buildPerimeterFences();
    this._buildWardenOutpost();
    this._buildJunctionSectorA();
    this._buildFeedingGantrySectorB();
    this._buildMaintenanceShedSectorC();
    this._buildAbandonedJeep();
    this._buildJungleFoliage();
    this._buildPickups();
    this._buildRain();
  }

  _buildLighting() {
    this.scene.background = new THREE.Color(0x040706);
    this.scene.fog = new THREE.FogExp2(0x050a08, 0.044);

    // Moonlit storm ambience (intentionally dark for horror + flashlight contrast)
    this.hemiLight = new THREE.HemisphereLight(0x283e48, 0x0b120c, 0.34);
    this.scene.add(this.hemiLight);

    this.ambientLight = new THREE.AmbientLight(0x16221c, 0.25);
    this.scene.add(this.ambientLight);

    // Directional lightning flash light
    this.lightningLight = new THREE.DirectionalLight(0xaad4ff, 0);
    this.lightningLight.position.set(25, 65, -40);
    this.scene.add(this.lightningLight);
  }

  _buildTerrainAndRoads() {
    const geo = new THREE.PlaneGeometry(180, 180, 72, 72);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      pos.setY(i, getTerrainHeight(x, z));
    }
    geo.computeVertexNormals();

    const mat = new THREE.MeshStandardMaterial({
      map: createGroundTexture(),
      roughness: 0.84,
      metalness: 0.08,
    });
    const ground = new THREE.Mesh(geo, mat);
    ground.receiveShadow = true;
    this.scene.add(ground);

    // Guide trail markers (dim amber ground bollards along muddy service paths)
    const trails = [
      // Outpost -> Jeep -> Sector A
      [[-8, -6], [-18, -10], [-28, -22], [-34, -34]],
      // Outpost -> Sector B (Feeding Gantry)
      [[10, -8], [22, -16], [32, -26]],
      // Mid junction -> Sector C (Maintenance Shed)
      [[0, -24], [4, -44], [8, -60]],
    ];
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x3b3e3a, roughness: 0.8 });
    const reflectorMat = new THREE.MeshBasicMaterial({ color: 0xd98a22 });

    for (const path of trails) {
      for (const [px, pz] of path) {
        const y = getTerrainHeight(px, pz);
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 1.1, 6), poleMat);
        post.position.set(px, y + 0.55, pz);
        this.scene.add(post);

        const cap = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.14), reflectorMat);
        cap.position.set(px, y + 1.08, pz);
        this.scene.add(cap);
      }
    }
  }

  _buildPerimeterFences() {
    const postMat = new THREE.MeshStandardMaterial({ color: 0x454a47, roughness: 0.75, metalness: 0.35 });
    const wireMat = new THREE.MeshStandardMaterial({ color: 0x67726c, roughness: 0.5, metalness: 0.7 });
    const signTex = createWarningSignTexture('10,000 VOLTS', 'RAPTOR CONTAINMENT');
    const signMat = new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.6 });

    const buildSegment = (x1, z1, x2, z2, withBreach = false) => {
      const dx = x2 - x1;
      const dz = z2 - z1;
      const dist = Math.hypot(dx, dz);
      const count = Math.max(2, Math.floor(dist / 7.5));
      const angle = Math.atan2(dx, dz);

      for (let i = 0; i <= count; i++) {
        const t = i / count;
        const x = x1 + dx * t;
        const z = z1 + dz * t;
        const y = getTerrainHeight(x, z);

        // Tall concrete/steel pylon
        const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.45, 6.4, 0.45), postMat);
        pylon.position.set(x, y + 3.1, z);
        this.scene.add(pylon);

        // Top warning beacon every 3rd pylon
        if (i % 3 === 0) {
          const bulbMat = new THREE.MeshBasicMaterial({ color: 0xff2211 });
          const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), bulbMat);
          bulb.position.set(x, y + 6.45, z);
          this.scene.add(bulb);
          this.beaconLights.push({ mesh: bulb, mat: bulbMat, phase: i * 0.9, isFence: true });
        }

        if (i < count) {
          const nx = x1 + dx * ((i + 1) / count);
          const nz = z1 + dz * ((i + 1) / count);
          const mx = (x + nx) * 0.5;
          const mz = (z + nz) * 0.5;
          const my = getTerrainHeight(mx, mz);
          const segLen = Math.hypot(nx - x, nz - z);

          // Skip lower wires at the Sector A breach!
          const isBreachSpan = withBreach && Math.abs(mx - (-36)) < 6;

          for (let w = 0; w < 6; w++) {
            if (isBreachSpan && w < 4) continue;
            const wire = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, segLen), wireMat);
            wire.position.set(mx, my + 0.8 + w * 0.92, mz);
            wire.rotation.y = angle;
            this.scene.add(wire);
          }

          if (isBreachSpan) {
            // Torn hanging snapped cables
            for (let b = 0; b < 4; b++) {
              const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.2, 5), wireMat);
              cable.position.set(mx + (b - 1.5) * 1.1, my + 1.5 + (b % 2) * 0.6, mz + 0.4);
              cable.rotation.z = (b % 2 === 0 ? 1 : -1) * 0.45;
              cable.rotation.x = 0.35;
              this.scene.add(cable);
            }
            this.sparkEmitters.push({ pos: new THREE.Vector3(mx, my + 2.2, mz), timer: 0 });
          }

          // Warning sign every 4th span
          if (i % 4 === 1) {
            const sign = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.0, 2.0), signMat);
            sign.position.set(mx, my + 2.6, mz);
            sign.rotation.y = angle;
            this.scene.add(sign);
          }
        }
      }
    };

    const { minX, maxX, minZ, maxZ } = this.bounds;
    buildSegment(minX - 2, maxZ + 2, maxX + 2, maxZ + 2, false);
    buildSegment(maxX + 2, maxZ + 2, maxX + 2, minZ - 2, false);
    buildSegment(maxX + 2, minZ - 2, minX - 2, minZ - 2, false);
    buildSegment(minX - 2, minZ - 2, minX - 2, maxZ + 2, false);

    // Inner Raptor Quarantine Paddock dividing fence along z = -46 with breach at x = -36 and open gate at x = 0
    buildSegment(-58, -46, -10, -46, true);
    buildSegment(14, -46, 58, -46, false);

    // Colliders for inner fence wings (leave breach & road gap passable!)
    this.colliders.push({ minX: -58, maxX: -41, minZ: -46.8, maxZ: -45.2 });
    this.colliders.push({ minX: -31, maxX: -10, minZ: -46.8, maxZ: -45.2 });
    this.colliders.push({ minX: 14, maxX: 58, minZ: -46.8, maxZ: -45.2 });
  }

  _buildWardenOutpost() {
    // Player spawns just outside the Warden's Outpost at (0, 8) facing north (-Z)
    const ox = 0;
    const oz = 11;
    const oy = getTerrainHeight(ox, oz);
    const group = new THREE.Group();
    group.position.set(ox, oy, oz);

    const wallMat = new THREE.MeshStandardMaterial({
      map: createCorrugatedTexture(),
      roughness: 0.78,
      metalness: 0.35,
    });
    const concreteMat = new THREE.MeshStandardMaterial({ color: 0x3b403c, roughness: 0.9 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x1c211e, roughness: 0.6, metalness: 0.5 });

    // Raised foundation deck
    const deck = new THREE.Mesh(new THREE.BoxGeometry(10, 0.5, 6), concreteMat);
    deck.position.set(0, 0.25, 0);
    group.add(deck);

    // Watchtower cabin back & side walls (open front porch facing -Z)
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(9.6, 3.8, 0.3), wallMat);
    backWall.position.set(0, 2.2, 2.7);
    group.add(backWall);

    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.3, 3.8, 5.4), wallMat);
    leftWall.position.set(-4.7, 2.2, 0);
    group.add(leftWall);

    const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.3, 3.8, 5.4), wallMat);
    rightWall.position.set(4.7, 2.2, 0);
    group.add(rightWall);

    // Overhanging metal roof
    const roof = new THREE.Mesh(new THREE.BoxGeometry(10.8, 0.25, 7.2), trimMat);
    roof.position.set(0, 4.2, -0.3);
    roof.rotation.x = 0.06;
    group.add(roof);

    // Outpost sign
    const signTex = createWarningSignTexture('WARDEN OUTPOST', 'SECTOR 4 LOCKOUT', '#3fa34d');
    const sign = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.1, 0.1), new THREE.MeshStandardMaterial({ map: signTex }));
    sign.position.set(0, 3.45, -3.5);
    group.add(sign);

    // Warm sodium porch floodlight (safe landmark visible through fog)
    const lamp = new THREE.PointLight(0xffb454, 14, 24, 1.5);
    lamp.position.set(0, 3.6, -2.2);
    group.add(lamp);

    const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.16, 0.25), new THREE.MeshBasicMaterial({ color: 0xffd58a }));
    bulb.position.set(0, 3.9, -2.5);
    group.add(bulb);

    // Perimeter Fence Lockout Terminal (Final Objective!)
    const consoleMesh = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.5, 0.8), trimMat);
    consoleMesh.position.set(-2.4, 1.15, 0.9);
    group.add(consoleMesh);

    const screenMat = new THREE.MeshBasicMaterial({ color: 0xbb2211 });
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.55), screenMat);
    screen.position.set(-2.4, 1.55, 0.49);
    screen.rotation.y = Math.PI;
    group.add(screen);

    const terminalLight = new THREE.PointLight(0xff3322, 4, 7);
    terminalLight.position.set(-2.4, 1.9, 0.1);
    group.add(terminalLight);

    this.lockoutConsole = {
      id: 'lockout',
      position: new THREE.Vector3(ox - 2.4, oy + 1.3, oz + 0.2),
      screenMat,
      light: terminalLight,
      activated: false,
    };

    // Field Desk (holds VHS Log #01)
    const desk = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.9, 1.0), concreteMat);
    desk.position.set(2.4, 0.85, 1.0);
    group.add(desk);

    this.scene.add(group);

    // Outpost wall colliders
    this.colliders.push({ minX: ox - 5.1, maxX: ox + 5.1, minZ: oz + 2.3, maxZ: oz + 3.2 });
    this.colliders.push({ minX: ox - 5.1, maxX: ox - 4.3, minZ: oz - 2.8, maxZ: oz + 3.0 });
    this.colliders.push({ minX: ox + 4.3, maxX: ox + 5.1, minZ: oz - 2.8, maxZ: oz + 3.0 });
  }

  _createJunctionBox(id, name, sectorCode, x, z, rotY = 0) {
    const y = getTerrainHeight(x, z);
    const group = new THREE.Group();
    group.position.set(x, y, z);
    group.rotation.y = rotY;

    const steelMat = new THREE.MeshStandardMaterial({ color: 0x3a403d, roughness: 0.65, metalness: 0.55 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x1a1d1b, roughness: 0.7 });

    // Concrete plinth + tall breaker cabinet
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.4, 1.3), darkMat);
    base.position.y = 0.2;
    group.add(base);

    const box = new THREE.Mesh(new THREE.BoxGeometry(1.3, 2.2, 0.85), steelMat);
    box.position.y = 1.4;
    group.add(box);

    // Yellow hazard stripe across cabinet
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(1.34, 0.22, 0.88),
      new THREE.MeshStandardMaterial({ color: 0xc9961a, roughness: 0.6 })
    );
    stripe.position.y = 2.05;
    group.add(stripe);

    // Lever handle
    const lever = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.55, 0.2), new THREE.MeshStandardMaterial({ color: 0xb32018 }));
    lever.position.set(0.42, 1.45, 0.48);
    lever.rotation.x = 0.55;
    group.add(lever);

    // Tall beacon mast above substation so player can spot it through jungle mist!
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 4.2, 6), darkMat);
    mast.position.set(-0.45, 4.2, -0.2);
    group.add(mast);

    const statusMat = new THREE.MeshBasicMaterial({ color: 0xff2618 });
    const beaconBulb = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 10), statusMat);
    beaconBulb.position.set(-0.45, 6.35, -0.2);
    group.add(beaconBulb);

    const statusLed = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.22, 0.06), statusMat);
    statusLed.position.set(-0.15, 1.65, 0.45);
    group.add(statusLed);

    const light = new THREE.PointLight(0xff2a1a, 10, 20, 1.5);
    light.position.set(0, 4.8, 0.8);
    group.add(light);

    this.scene.add(group);
    this.colliders.push({ x, z, r: 1.15 });

    const junction = {
      id,
      name,
      sectorCode,
      position: new THREE.Vector3(x, y + 1.4, z),
      online: false,
      progress: 0,
      lever,
      statusMat,
      light,
      phase: Math.random() * 6,
    };
    this.junctions.push(junction);
    this.sparkEmitters.push({ pos: new THREE.Vector3(x, y + 1.6, z + 0.5), timer: 0, junction });
    return junction;
  }

  _buildJunctionSectorA() {
    // Sector A: North Perimeter Fence Breach
    this._createJunctionBox('junc-a', 'Junction A — North Fence', 'SEC-A', -35, -42, 0.3);
  }

  _buildFeedingGantrySectorB() {
    // Sector B: Iconic Raptor Feeding Paddock Gantry & Crane
    const gx = 38;
    const gz = -34;
    const gy = getTerrainHeight(gx, gz);
    const group = new THREE.Group();
    group.position.set(gx, gy, gz);

    const steelMat = new THREE.MeshStandardMaterial({ color: 0x353b38, roughness: 0.72, metalness: 0.45 });
    const concreteMat = new THREE.MeshStandardMaterial({ color: 0x454a45, roughness: 0.92 });
    const cautionMat = new THREE.MeshStandardMaterial({ color: 0xc28f1a, roughness: 0.65 });

    // Heavy concrete bunker wall & raised observation deck
    const deck = new THREE.Mesh(new THREE.BoxGeometry(9.5, 2.8, 5.5), concreteMat);
    deck.position.set(0, 1.4, 0);
    group.add(deck);

    // Steel gantry tower pillars
    for (const px of [-4.2, 4.2]) {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.45, 7.5, 0.45), steelMat);
      pillar.position.set(px, 6.2, -2.2);
      group.add(pillar);
    }
    const crossBeam = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.55, 0.6), cautionMat);
    crossBeam.position.set(0, 9.7, -2.2);
    group.add(crossBeam);

    // Suspended feeding harness cage dangling from chain
    const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 4.2, 6), steelMat);
    cable.position.set(0, 7.5, -2.2);
    group.add(cable);

    const cage = new THREE.Mesh(
      new THREE.BoxGeometry(1.8, 1.4, 1.2),
      new THREE.MeshStandardMaterial({ color: 0x4d463e, wireframe: true })
    );
    cage.position.set(0, 5.0, -2.2);
    group.add(cage);

    // Floodlight over gantry
    const spot = new THREE.PointLight(0xd9f0ff, 9, 22, 1.6);
    spot.position.set(0, 8.8, -1.0);
    group.add(spot);

    this.scene.add(group);
    this.colliders.push({ minX: gx - 5.0, maxX: gx + 5.0, minZ: gz - 3.0, maxZ: gz + 3.0 });

    // Place Junction B right in front of the gantry
    this._createJunctionBox('junc-b', 'Junction B — Feeding Gantry', 'SEC-B', gx - 3.2, gz + 4.4, -0.35);
  }

  _buildMaintenanceShedSectorC() {
    // Sector C: Deep jungle InGen Maintenance Shed
    const sx = 10;
    const sz = -74;
    const sy = getTerrainHeight(sx, sz);
    const group = new THREE.Group();
    group.position.set(sx, sy, sz);

    const wallMat = new THREE.MeshStandardMaterial({
      map: createCorrugatedTexture(),
      roughness: 0.8,
      metalness: 0.35,
    });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x1d211f, roughness: 0.85 });

    // Concrete slab
    const floor = new THREE.Mesh(new THREE.BoxGeometry(10, 0.35, 8.5), darkMat);
    floor.position.y = 0.17;
    group.add(floor);

    // Back, left, right walls (open front doorway facing +Z)
    const back = new THREE.Mesh(new THREE.BoxGeometry(9.6, 3.8, 0.35), wallMat);
    back.position.set(0, 2.0, -4.0);
    group.add(back);

    const left = new THREE.Mesh(new THREE.BoxGeometry(0.35, 3.8, 8.0), wallMat);
    left.position.set(-4.7, 2.0, 0);
    group.add(left);

    const right = new THREE.Mesh(new THREE.BoxGeometry(0.35, 3.8, 8.0), wallMat);
    right.position.set(4.7, 2.0, 0);
    group.add(right);

    // Front wall with wide doorway opening
    const frontL = new THREE.Mesh(new THREE.BoxGeometry(3.2, 3.8, 0.35), wallMat);
    frontL.position.set(-3.1, 2.0, 4.0);
    group.add(frontL);
    const frontR = new THREE.Mesh(new THREE.BoxGeometry(3.2, 3.8, 0.35), wallMat);
    frontR.position.set(3.1, 2.0, 4.0);
    group.add(frontR);

    const roof = new THREE.Mesh(new THREE.BoxGeometry(10.6, 0.3, 9.2), darkMat);
    roof.position.set(0, 4.0, 0);
    group.add(roof);

    // Flickering red emergency interior light
    const redLight = new THREE.PointLight(0xff291c, 12, 18, 1.5);
    redLight.position.set(0, 3.2, -1.0);
    group.add(redLight);
    this.shedLight = redLight;

    // Sign above shed
    const signTex = createWarningSignTexture('INGEN POWER', 'MAINTENANCE SHED C', '#cc7a19');
    const sign = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.1, 0.1), new THREE.MeshStandardMaterial({ map: signTex }));
    sign.position.set(0, 3.3, 4.25);
    group.add(sign);

    this.scene.add(group);

    // Colliders for shed walls (doorway open at x in [-1.5, 1.5])
    this.colliders.push({ minX: sx - 5.0, maxX: sx + 5.0, minZ: sz - 4.4, maxZ: sz - 3.6 });
    this.colliders.push({ minX: sx - 5.0, maxX: sx - 4.3, minZ: sz - 4.2, maxZ: sz + 4.2 });
    this.colliders.push({ minX: sx + 4.3, maxX: sx + 5.0, minZ: sz - 4.2, maxZ: sz + 4.2 });
    this.colliders.push({ minX: sx - 5.0, maxX: sx - 1.5, minZ: sz + 3.6, maxZ: sz + 4.4 });
    this.colliders.push({ minX: sx + 1.5, maxX: sx + 5.0, minZ: sz + 3.6, maxZ: sz + 4.4 });

    // Junction C inside the shed!
    this._createJunctionBox('junc-c', 'Junction C — Maintenance Shed', 'SEC-C', sx - 2.2, sz - 2.4, 0);
  }

  _buildAbandonedJeep() {
    // Classic InGen Jeep Wrangler #18 stranded in the mud with headlights piercing the fog
    const jx = -24;
    const jz = -15;
    const jy = getTerrainHeight(jx, jz);
    const group = new THREE.Group();
    group.position.set(jx, jy, jz);
    group.rotation.y = 0.62;

    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x8a8c82, roughness: 0.72, metalness: 0.25 });
    const redMat = new THREE.MeshStandardMaterial({ color: 0x8f1f18, roughness: 0.65 });
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x161716, roughness: 0.95 });
    const barMat = new THREE.MeshStandardMaterial({ color: 0x242624, roughness: 0.6 });

    // Lower body + hood
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.9, 4.4), bodyMat);
    chassis.position.y = 0.95;
    group.add(chassis);

    // Classic diagonal Jurassic Park red stripe
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.16, 0.35, 2.2), redMat);
    stripe.position.set(0, 1.0, 0.5);
    group.add(stripe);

    // Rollcage posts
    for (const [rx, rz] of [[-0.9, -0.3], [0.9, -0.3], [-0.9, -1.8], [0.9, -1.8]]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.25, 6), barMat);
      post.position.set(rx, 1.95, rz);
      group.add(post);
    }
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.08, 1.65), barMat);
    topBar.position.set(0, 2.55, -1.05);
    group.add(topBar);

    // 4 wheels
    for (const [wx, wz] of [[-1.08, 1.35], [1.08, 1.35], [-1.08, -1.35], [1.08, -1.35]]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 0.34, 12), tireMat);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(wx, 0.48, wz);
      group.add(wheel);
    }

    // Headlight bulbs + spot beam cutting through the dark jungle
    const hlMat = new THREE.MeshBasicMaterial({ color: 0xfff0c4 });
    for (const hx of [-0.65, 0.65]) {
      const hl = new THREE.Mesh(new THREE.CircleGeometry(0.16, 10), hlMat);
      hl.position.set(hx, 1.1, 2.22);
      group.add(hl);
    }
    const jeepLight = new THREE.SpotLight(0xffe7b3, 18, 34, Math.PI / 4.8, 0.55, 1.3);
    jeepLight.position.set(0, 1.15, 2.25);
    const target = new THREE.Object3D();
    target.position.set(0, 0.4, 18);
    group.add(target);
    jeepLight.target = target;
    group.add(jeepLight);
    this.jeepLight = jeepLight;

    this.scene.add(group);
    this.colliders.push({ x: jx, z: jz, r: 2.35 });
  }

  _buildJungleFoliage() {
    // Seeded pseudo-random so layout is consistent and clear around landmarks
    let seed = 19910914;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };

    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x2f251c, roughness: 0.95 });
    const leafMat = new THREE.MeshStandardMaterial({
      color: 0x1b341b,
      roughness: 0.85,
      side: THREE.DoubleSide,
    });
    const fernMat = new THREE.MeshStandardMaterial({
      color: 0x203c1e,
      roughness: 0.82,
      side: THREE.DoubleSide,
    });
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x2c322e, roughness: 0.94 });

    const clearZones = [
      { x: 0, z: 10, r: 10 },     // Outpost
      { x: 0, z: 0, r: 7 },       // Spawn road
      { x: -24, z: -15, r: 7.5 }, // Jeep
      { x: -35, z: -42, r: 7.5 }, // Sector A
      { x: 38, z: -34, r: 10 },   // Sector B Gantry
      { x: 10, z: -74, r: 10 },   // Sector C Shed
      { x: 0, z: -46, r: 10 },    // Main fence gate road
    ];

    const isClear = (x, z) => {
      for (const c of clearZones) {
        if (Math.hypot(x - c.x, z - c.z) < c.r) return false;
      }
      // Keep main central corridor slightly open
      if (Math.abs(x) < 4.5 && z > -66 && z < 8) return false;
      return true;
    };

    // 1. Tropical Palm / Jungle Trees (105 trees)
    const frondGeo = new THREE.ConeGeometry(0.85, 4.4, 4);
    frondGeo.scale(1, 1, 0.16);
    frondGeo.translate(0, 2.1, 0);

    for (let i = 0; i < 115; i++) {
      const x = -55 + rand() * 110;
      const z = -85 + rand() * 98;
      if (!isClear(x, z)) continue;

      const y = getTerrainHeight(x, z);
      const h = 6.5 + rand() * 5.5;
      const leanX = (rand() - 0.5) * 0.18;
      const leanZ = (rand() - 0.5) * 0.18;

      const tree = new THREE.Group();
      tree.position.set(x, y, z);

      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.38, h, 6), trunkMat);
      trunk.position.y = h * 0.5;
      trunk.rotation.set(leanX, rand() * Math.PI, leanZ);
      tree.add(trunk);

      // Crown of 6–8 palm fronds
      const crown = new THREE.Group();
      crown.position.set(Math.sin(leanZ) * h * 0.4, h - 0.2, Math.sin(leanX) * h * 0.4);
      const fronds = 6 + Math.floor(rand() * 3);
      for (let f = 0; f < fronds; f++) {
        const frond = new THREE.Mesh(frondGeo, leafMat);
        frond.rotation.y = (f / fronds) * Math.PI * 2 + rand() * 0.3;
        frond.rotation.x = 0.85 + rand() * 0.45;
        crown.add(frond);
      }
      tree.add(crown);
      this.scene.add(tree);

      this.colliders.push({ x, z, r: 0.5 });
    }

    // 2. Dense Undergrowth Ferns (230 clusters — classic Jurassic Park raptor cover!)
    const fernBladeGeo = new THREE.ConeGeometry(0.45, 1.85, 3);
    fernBladeGeo.scale(1, 1, 0.12);
    fernBladeGeo.translate(0, 0.9, 0);

    for (let i = 0; i < 230; i++) {
      const x = -56 + rand() * 112;
      const z = -86 + rand() * 100;
      if (Math.hypot(x, z - 10) < 8) continue;
      if (Math.hypot(x - 10, z + 74) < 6.5) continue;

      const y = getTerrainHeight(x, z);
      const bush = new THREE.Group();
      bush.position.set(x, y, z);
      const scale = 0.65 + rand() * 0.95;
      bush.scale.setScalar(scale);

      for (let b = 0; b < 5; b++) {
        const blade = new THREE.Mesh(fernBladeGeo, fernMat);
        blade.rotation.y = (b / 5) * Math.PI * 2 + rand() * 0.4;
        blade.rotation.x = 0.65 + rand() * 0.4;
        bush.add(blade);
      }
      this.scene.add(bush);
    }

    // 3. Mossy Volcanic Boulders (35 rocks)
    const rockGeo = new THREE.DodecahedronGeometry(1.1, 0);
    for (let i = 0; i < 36; i++) {
      const x = -54 + rand() * 108;
      const z = -84 + rand() * 96;
      if (!isClear(x, z)) continue;
      const y = getTerrainHeight(x, z);
      const rScale = 0.7 + rand() * 1.4;
      const rock = new THREE.Mesh(rockGeo, rockMat);
      rock.position.set(x, y + rScale * 0.35, z);
      rock.scale.set(rScale * 1.2, rScale * 0.75, rScale);
      rock.rotation.set(rand() * 3, rand() * 3, rand() * 3);
      this.scene.add(rock);
      if (rScale > 1.0) {
        this.colliders.push({ x, z, r: rScale * 0.95 });
      }
    }
  }

  _buildPickups() {
    // 4 Collectible VHS Log Tapes
    const tapeLocations = [
      { logIndex: 0, x: 2.4, z: 12.0, yOff: 1.38 },   // Log #01 on Outpost desk
      { logIndex: 1, x: -22.2, z: -13.6, yOff: 0.45 }, // Log #02 beside Jeep #18
      { logIndex: 2, x: 35.6, z: -30.5, yOff: 0.45 },  // Log #06 near Feeding Gantry
      { logIndex: 3, x: 12.6, z: -76.0, yOff: 0.5 },   // Log #10 inside Maintenance Shed
    ];

    const vhsMat = new THREE.MeshStandardMaterial({ color: 0x1a1c1e, roughness: 0.5 });
    const labelMat = new THREE.MeshBasicMaterial({ color: 0xf2a72b });

    for (const loc of tapeLocations) {
      const log = VHS_LOGS[loc.logIndex];
      const y = getTerrainHeight(loc.x, loc.z) + loc.yOff;
      const mesh = new THREE.Group();
      mesh.position.set(loc.x, y, loc.z);

      const casing = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.1, 0.26), vhsMat);
      mesh.add(casing);
      const label = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.11, 0.14), labelMat);
      mesh.add(label);

      const glow = new THREE.PointLight(0xffb433, 2.2, 5);
      glow.position.y = 0.25;
      mesh.add(glow);

      this.scene.add(mesh);
      this.pickups.push({
        type: 'vhs',
        label: `VHS TAPE: ${log.code}`,
        log,
        mesh,
        position: new THREE.Vector3(loc.x, y, loc.z),
        collected: false,
      });
    }

    // Shotgun Shell Boxes (+3 SPAS-12 buckshot shells each)
    const ammoLocations = [
      { x: -22.8, z: -16.8 },  // Near Jeep
      { x: -33.2, z: -40.8 },  // Near Sector A
      { x: 37.0, z: -29.0 },   // Near Sector B Gantry
      { x: 12.8, z: -72.8 },   // Inside Maintenance Shed
    ];
    const shellBoxMat = new THREE.MeshStandardMaterial({ color: 0x992018, roughness: 0.6 });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xd4aa3b, metalness: 0.7, roughness: 0.3 });

    for (const loc of ammoLocations) {
      const y = getTerrainHeight(loc.x, loc.z) + 0.35;
      const mesh = new THREE.Group();
      mesh.position.set(loc.x, y, loc.z);

      const box = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.2, 0.24), shellBoxMat);
      mesh.add(box);
      const top = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.05, 0.25), brassMat);
      top.position.y = 0.11;
      mesh.add(top);

      const glow = new THREE.PointLight(0xff4c33, 1.6, 4.5);
      glow.position.y = 0.3;
      mesh.add(glow);

      this.scene.add(mesh);
      this.pickups.push({
        type: 'ammo',
        amount: 3,
        label: '12-GAUGE SPAS-12 SHELLS (+3)',
        mesh,
        position: new THREE.Vector3(loc.x, y, loc.z),
        collected: false,
      });
    }

    // Camcorder Battery Packs (+45% IR / Flashlight charge)
    const batteryLocations = [
      { x: -16, z: -28 },
      { x: 24, z: -24 },
      { x: 8, z: -69 },
    ];
    const batMat = new THREE.MeshStandardMaterial({ color: 0x206834, roughness: 0.45 });

    for (const loc of batteryLocations) {
      const y = getTerrainHeight(loc.x, loc.z) + 0.35;
      const mesh = new THREE.Group();
      mesh.position.set(loc.x, y, loc.z);
      const cell = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.34, 8), batMat);
      cell.rotation.z = Math.PI / 2;
      mesh.add(cell);
      const glow = new THREE.PointLight(0x3bff6e, 1.6, 4.5);
      glow.position.y = 0.25;
      mesh.add(glow);

      this.scene.add(mesh);
      this.pickups.push({
        type: 'battery',
        amount: 45,
        label: 'CAMCORDER BATTERY PACK (+45%)',
        mesh,
        position: new THREE.Vector3(loc.x, y, loc.z),
        collected: false,
      });
    }
  }

  _buildRain() {
    const count = 900;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 44;
      positions[i * 3 + 1] = Math.random() * 22;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 44;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: 0x8daab8,
      size: 0.14,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    this.rainSystem = new THREE.Points(geo, mat);
    this.scene.add(this.rainSystem);
  }

  resolveCollision(pos, radius = 0.55) {
    // Keep inside perimeter bounds
    pos.x = Math.max(this.bounds.minX, Math.min(this.bounds.maxX, pos.x));
    pos.z = Math.max(this.bounds.minZ, Math.min(this.bounds.maxZ, pos.z));

    for (const c of this.colliders) {
      if (c.r !== undefined) {
        const dx = pos.x - c.x;
        const dz = pos.z - c.z;
        const dist = Math.hypot(dx, dz);
        const minDist = radius + c.r;
        if (dist < minDist && dist > 0.0001) {
          const push = minDist - dist;
          pos.x += (dx / dist) * push;
          pos.z += (dz / dist) * push;
        }
      } else {
        // AABB push-out
        const closestX = Math.max(c.minX, Math.min(pos.x, c.maxX));
        const closestZ = Math.max(c.minZ, Math.min(pos.z, c.maxZ));
        const dx = pos.x - closestX;
        const dz = pos.z - closestZ;
        const distSq = dx * dx + dz * dz;
        if (distSq < radius * radius) {
          const dist = Math.sqrt(distSq);
          if (dist > 0.0001) {
            pos.x += (dx / dist) * (radius - dist);
            pos.z += (dz / dist) * (radius - dist);
          } else {
            pos.z += radius;
          }
        }
      }
    }
  }

  getFenceProximity(pos) {
    const dLeft = Math.abs(pos.x - this.bounds.minX);
    const dRight = Math.abs(pos.x - this.bounds.maxX);
    const dNorth = Math.abs(pos.z - this.bounds.minZ);
    const dSouth = Math.abs(pos.z - this.bounds.maxZ);
    const dInner = Math.abs(pos.z - (-46));
    const nearest = Math.min(dLeft, dRight, dNorth, dSouth, dInner);
    return Math.max(0, 1 - nearest / 12);
  }

  update(dt, time, playerPos, sound, allJunctionsOnline) {
    // Move rain volume around player & fall downward
    if (this.rainSystem) {
      this.rainSystem.position.set(playerPos.x, 0, playerPos.z);
      const posAttr = this.rainSystem.geometry.attributes.position;
      for (let i = 0; i < posAttr.count; i++) {
        let y = posAttr.getY(i) - dt * 24;
        if (y < 0) y = 21 + Math.random() * 2;
        posAttr.setY(i, y);
      }
      posAttr.needsUpdate = true;
    }

    // Periodic tropical lightning + thunder
    this.lightningTimer -= dt;
    if (this.lightningTimer <= 0) {
      this.lightningFlash = 1.0;
      this.lightningTimer = 11 + Math.random() * 14;
      const dist = 0.15 + Math.random() * 0.6;
      setTimeout(() => sound.playThunder(dist), 220 + dist * 900);
    }

    if (this.lightningFlash > 0) {
      this.lightningFlash = Math.max(0, this.lightningFlash - dt * 2.8);
      const flicker = Math.sin(time * 48) > -0.2 ? 1 : 0.35;
      this.lightningLight.intensity = this.lightningFlash * 3.8 * flicker;
      this.scene.fog.color.setRGB(
        0.02 + this.lightningFlash * 0.14,
        0.04 + this.lightningFlash * 0.18,
        0.03 + this.lightningFlash * 0.22
      );
    } else {
      this.lightningLight.intensity = 0;
      this.scene.fog.color.setHex(0x050a08);
    }

    // Pulse perimeter & junction beacons
    for (const b of this.beaconLights) {
      const pulse = 0.5 + 0.5 * Math.sin(time * 3.4 + b.phase);
      if (allJunctionsOnline && b.isFence) {
        b.mat.color.setRGB(0.1, 0.5 + pulse * 0.5, 0.2);
      } else {
        b.mat.color.setRGB(0.45 + pulse * 0.55, 0.06, 0.04);
      }
    }

    for (const j of this.junctions) {
      if (j.online) {
        j.statusMat.color.setHex(0x28ff66);
        j.light.color.setHex(0x28ff66);
        j.light.intensity = 9;
        j.lever.rotation.x = -0.55;
      } else {
        const blink = Math.sin(time * 5.2 + j.phase) > 0 ? 1 : 0.25;
        j.statusMat.color.setRGB(blink, 0.1, 0.05);
        j.light.intensity = 4 + blink * 8;
      }
    }

    // Maintenance shed flickering red light
    if (this.shedLight) {
      this.shedLight.intensity = Math.sin(time * 19) * Math.cos(time * 7.3) > -0.45 ? 11 : 2.5;
    }

    // Jeep headlights subtle battery flicker
    if (this.jeepLight) {
      this.jeepLight.intensity = Math.random() > 0.015 ? 18 : 6;
    }

    // Lockout console turns amber/green when all 3 junctions online
    if (this.lockoutConsole) {
      if (this.lockoutConsole.activated) {
        this.lockoutConsole.screenMat.color.setHex(0x22ff66);
        this.lockoutConsole.light.color.setHex(0x22ff66);
      } else if (allJunctionsOnline) {
        const p = 0.5 + 0.5 * Math.sin(time * 7);
        this.lockoutConsole.screenMat.color.setRGB(0.2, 0.65 + p * 0.35, 0.25);
        this.lockoutConsole.light.color.setHex(0x33ff66);
        this.lockoutConsole.light.intensity = 6 + p * 6;
      }
    }

    // Animate collectible rotation/bob
    for (const p of this.pickups) {
      if (!p.collected) {
        p.mesh.rotation.y = time * 1.4;
      }
    }

    // Occasional sparks at damaged fence / offline junctions
    for (const sp of this.sparkEmitters) {
      if (sp.junction && sp.junction.online) continue;
      sp.timer -= dt;
      if (sp.timer <= 0) {
        sp.timer = 2.4 + Math.random() * 4.5;
        const d = sp.pos.distanceTo(playerPos);
        if (d < 26) {
          sound.playSpark(d);
        }
      }
    }
  }
}
