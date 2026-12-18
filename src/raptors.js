// Articulated 3D Velociraptors ("The Big One" + Pack Hunters) & Coordinated Stalking AI
import * as THREE from '../vendor/three.module.min.js';
import { getTerrainHeight } from './world.js';

function createRaptorMesh(isAlpha = false) {
  const root = new THREE.Group();
  const scale = isAlpha ? 1.18 : 0.98;
  root.scale.setScalar(scale);

  // Classic 1993 Jurassic Park / Muldoon's Log earthy leathery hide
  const bodyColor = isAlpha ? 0x3b2d22 : 0x523f2c;
  const stripeColor = isAlpha ? 0x1c1510 : 0x2a1f16;
  const bellyColor = isAlpha ? 0x5c4c3c : 0x73614c;

  const skinMat = new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.72, metalness: 0.08 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: stripeColor, roughness: 0.8 });
  const bellyMat = new THREE.MeshStandardMaterial({ color: bellyColor, roughness: 0.85 });
  const clawMat = new THREE.MeshStandardMaterial({ color: 0x181410, roughness: 0.35, metalness: 0.25 });
  const toothMat = new THREE.MeshStandardMaterial({ color: 0xdcd4bc, roughness: 0.4 });
  const eyeMat = new THREE.MeshBasicMaterial({ color: isAlpha ? 0xffaa1a : 0xffcc33 });
  const pupilMat = new THREE.MeshBasicMaterial({ color: 0x050300 });

  // Torso pivot (for breathing & running pitch)
  const bodyGroup = new THREE.Group();
  bodyGroup.position.set(0, 1.32, 0);
  root.add(bodyGroup);

  // Muscular horizontal torso
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.56, 1.48), skinMat);
  torso.position.set(0, 0, 0);
  bodyGroup.add(torso);

  // Ribcage / underbelly taper
  const belly = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.22, 1.25), bellyMat);
  belly.position.set(0, -0.22, 0.05);
  bodyGroup.add(belly);

  // Dorsal tiger stripes along back
  for (let i = 0; i < 6; i++) {
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.59, 0.22, 0.11), stripeMat);
    stripe.position.set(0, 0.2, -0.55 + i * 0.22);
    bodyGroup.add(stripe);
  }

  // S-Curved Neck & Head Assembly (faces +Z in local space)
  const neckGroup = new THREE.Group();
  neckGroup.position.set(0, 0.14, 0.72);
  bodyGroup.add(neckGroup);

  const neckLower = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.44, 0.34), skinMat);
  neckLower.position.set(0, 0.16, 0.1);
  neckLower.rotation.x = 0.5;
  neckGroup.add(neckLower);

  const neckUpper = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.42, 0.3), skinMat);
  neckUpper.position.set(0, 0.44, 0.24);
  neckUpper.rotation.x = -0.15;
  neckGroup.add(neckUpper);

  // Head pivot
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.62, 0.32);
  neckGroup.add(headGroup);

  const cranium = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.3, 0.42), skinMat);
  cranium.position.set(0, 0.04, 0.12);
  headGroup.add(cranium);

  // Upper snout
  const snout = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.2, 0.56), skinMat);
  snout.position.set(0, 0.01, 0.48);
  headGroup.add(snout);

  // Brow ridges
  for (const side of [-1, 1]) {
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.24), stripeMat);
    brow.position.set(side * 0.15, 0.15, 0.22);
    headGroup.add(brow);

    // Glowing predatory amber eyes (visible in darkness & bright in IR!)
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 8), eyeMat);
    eye.position.set(side * 0.165, 0.08, 0.25);
    headGroup.add(eye);

    const slit = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.075, 0.02), pupilMat);
    slit.position.set(side * 0.205, 0.08, 0.265);
    headGroup.add(slit);
  }

  // Upper teeth
  for (let t = 0; t < 4; t++) {
    for (const side of [-1, 1]) {
      const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.07, 4), toothMat);
      tooth.rotation.x = Math.PI;
      tooth.position.set(side * 0.1, -0.1, 0.32 + t * 0.11);
      headGroup.add(tooth);
    }
  }

  // Articulated Lower Jaw
  const jawGroup = new THREE.Group();
  jawGroup.position.set(0, -0.07, 0.14);
  headGroup.add(jawGroup);

  const lowerJaw = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.11, 0.62), bellyMat);
  lowerJaw.position.set(0, -0.04, 0.3);
  jawGroup.add(lowerJaw);

  for (let t = 0; t < 3; t++) {
    for (const side of [-1, 1]) {
      const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.06, 4), toothMat);
      tooth.position.set(side * 0.085, 0.03, 0.22 + t * 0.12);
      jawGroup.add(tooth);
    }
  }

  // Grasping Forelimbs with 3 curved claws
  const arms = [];
  for (const side of [-1, 1]) {
    const armGroup = new THREE.Group();
    armGroup.position.set(side * 0.3, -0.12, 0.5);
    bodyGroup.add(armGroup);

    const upperArm = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.36, 0.12), skinMat);
    upperArm.position.set(0, -0.15, 0.06);
    upperArm.rotation.x = 0.5;
    armGroup.add(upperArm);

    const foreArm = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.34, 0.1), skinMat);
    foreArm.position.set(0, -0.34, 0.24);
    foreArm.rotation.x = 1.05;
    armGroup.add(foreArm);

    for (let c = -1; c <= 1; c++) {
      const claw = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.16, 4), clawMat);
      claw.position.set(c * 0.035, -0.45, 0.41);
      claw.rotation.x = 2.1;
      armGroup.add(claw);
    }
    arms.push(armGroup);
  }

  // Powerful Hind Legs with iconic raised curved Sickle Claws
  const legs = [];
  for (const side of [-1, 1]) {
    const hipGroup = new THREE.Group();
    hipGroup.position.set(side * 0.32, 1.24, -0.14);
    root.add(hipGroup);

    const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.62, 0.36), skinMat);
    thigh.position.set(0, -0.24, 0.08);
    thigh.rotation.x = -0.35;
    hipGroup.add(thigh);

    const shinGroup = new THREE.Group();
    shinGroup.position.set(0, -0.54, 0.0);
    hipGroup.add(shinGroup);

    const shin = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.62, 0.17), skinMat);
    shin.position.set(0, -0.26, -0.06);
    shin.rotation.x = 0.38;
    shinGroup.add(shin);

    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.36), skinMat);
    foot.position.set(0, -0.6, 0.06);
    shinGroup.add(foot);

    // Iconic Raptor Sickle Claw (inner toe raised!)
    const sickle = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.26, 5), clawMat);
    sickle.position.set(-side * 0.07, -0.52, 0.22);
    sickle.rotation.x = 1.15;
    shinGroup.add(sickle);

    legs.push({ hip: hipGroup, shin: shinGroup });
  }

  // Counterbalancing Rigid Tail (2 articulated segments)
  const tail1 = new THREE.Group();
  tail1.position.set(0, 0.06, -0.74);
  bodyGroup.add(tail1);

  const tailSeg1 = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.28, 1.3), skinMat);
  tailSeg1.position.set(0, 0, -0.62);
  tail1.add(tailSeg1);

  const tail2 = new THREE.Group();
  tail2.position.set(0, 0, -1.25);
  tail1.add(tail2);

  const tailSeg2 = new THREE.Mesh(new THREE.ConeGeometry(0.14, 1.55, 5), stripeMat);
  tailSeg2.rotation.x = -Math.PI / 2;
  tailSeg2.position.set(0, 0, -0.75);
  tail2.add(tailSeg2);

  return {
    root,
    bodyGroup,
    neckGroup,
    headGroup,
    jawGroup,
    arms,
    legs,
    tail1,
    tail2,
    eyeMat,
  };
}

export class RaptorPackManager {
  constructor(scene, world) {
    this.scene = scene;
    this.world = world;
    this.raptors = [];
    this.difficultyMultiplier = 1.0;

    // 4 Raptors matching Muldoon's Log Volume One (The Big One + 2 Pack + Secret 4th Raptor!)
    const configs = [
      { name: 'The Big One (Alpha)', isAlpha: true, x: -32, z: -56, active: true },
      { name: 'Pack Hunter Beta', isAlpha: false, x: 34, z: -48, active: true },
      { name: 'Pack Hunter Gamma', isAlpha: false, x: -12, z: -72, active: true },
      // The unaccounted 4th Raptor from Log #02 — enters hunt once 2 breakers are restored!
      { name: 'Specimen #04 (Wild)', isAlpha: false, x: 24, z: -78, active: false },
    ];

    for (let i = 0; i < configs.length; i++) {
      const cfg = configs[i];
      const rig = createRaptorMesh(cfg.isAlpha);
      const y = getTerrainHeight(cfg.x, cfg.z);
      rig.root.position.set(cfg.x, y, cfg.z);
      rig.root.visible = cfg.active;
      this.scene.add(rig.root);

      this.raptors.push({
        id: i,
        name: cfg.name,
        isAlpha: cfg.isAlpha,
        active: cfg.active,
        rig,
        pos: rig.root.position,
        yaw: Math.random() * Math.PI * 2,
        state: 'patrol', // patrol | stalk | flank | chase | stunned | retreat
        stateTimer: 2 + Math.random() * 4,
        callTimer: 4 + Math.random() * 8,
        animPhase: Math.random() * 10,
        flankSign: i % 2 === 0 ? 1 : -1,
        waypoint: this._pickPatrolPoint(cfg.x, cfg.z),
        investigatePos: null,
        attackCooldown: 0,
        stunTimer: 0,
        jawOpen: 0,
        spottedByPlayer: false,
      });
    }
  }

  setDifficulty(mode) {
    if (mode === 'story') this.difficultyMultiplier = 0.78;
    else if (mode === 'nightmare') this.difficultyMultiplier = 1.24;
    else this.difficultyMultiplier = 1.0;
  }

  activateFourthRaptor() {
    const r4 = this.raptors[3];
    if (r4 && !r4.active) {
      r4.active = true;
      r4.rig.root.visible = true;
      r4.state = 'stalk';
      r4.stateTimer = 8;
    }
  }

  alertToNoise(sourcePos, radius = 38) {
    for (const r of this.raptors) {
      if (!r.active || r.state === 'stunned' || r.state === 'retreat') continue;
      const d = r.pos.distanceTo(sourcePos);
      if (d < radius) {
        r.investigatePos = sourcePos.clone();
        if (r.state === 'patrol') {
          r.state = r.isAlpha ? 'flank' : 'stalk';
          r.stateTimer = 10;
        }
      }
    }
  }

  // Called when player fires SPAS-12 shotgun
  handleShotgunBlast(origin, direction, sound) {
    let hitAny = false;
    const toRaptor = new THREE.Vector3();

    for (const r of this.raptors) {
      if (!r.active) continue;
      const targetCenter = r.pos.clone();
      targetCenter.y += 1.35;
      toRaptor.subVectors(targetCenter, origin);
      const dist = toRaptor.length();
      if (dist > 26) continue;

      toRaptor.normalize();
      const dot = direction.dot(toRaptor);
      // Generous buckshot spread cone
      const minDot = dist < 6 ? 0.78 : (dist < 14 ? 0.9 : 0.945);
      if (dot >= minDot) {
        hitAny = true;
        r.state = 'stunned';
        r.stunTimer = r.isAlpha ? 2.1 : 2.8;
        r.stateTimer = 8.5;
        r.attackCooldown = 4.0;
        r.jawOpen = 1.0;

        // Knockback away from player
        const pushDir = new THREE.Vector3(r.pos.x - origin.x, 0, r.pos.z - origin.z).normalize();
        r.pos.addScaledVector(pushDir, 2.2);
        this.world.resolveCollision(r.pos, 0.7);

        sound.playRaptorCall('hurt', dist, 0);
      }
    }
    return hitAny;
  }

  _pickPatrolPoint(nearX = 0, nearZ = -42) {
    const spots = [
      new THREE.Vector3(-34, 0, -40),
      new THREE.Vector3(-22, 0, -24),
      new THREE.Vector3(34, 0, -34),
      new THREE.Vector3(16, 0, -56),
      new THREE.Vector3(8, 0, -70),
      new THREE.Vector3(-18, 0, -64),
      new THREE.Vector3(24, 0, -18),
      new THREE.Vector3(-6, 0, -32),
    ];
    return spots[Math.floor(Math.random() * spots.length)].clone();
  }

  update(dt, time, player, sound, callbacks) {
    const playerPos = player.position;
    const playerForward = player.forward;
    const playerRight = new THREE.Vector3().crossVectors(playerForward, new THREE.Vector3(0, 1, 0)).normalize();

    let nearestDist = 999;
    let closestThreat = 0;

    // Escalate aggression as player restores more junctions
    const aggression = 1 + player.junctionsOnline * 0.16;

    for (const r of this.raptors) {
      if (!r.active) continue;

      r.attackCooldown = Math.max(0, r.attackCooldown - dt);
      r.stateTimer -= dt;
      r.callTimer -= dt;

      const toPlayer = new THREE.Vector3(playerPos.x - r.pos.x, 0, playerPos.z - r.pos.z);
      const dist = toPlayer.length();
      const dirToPlayer = dist > 0.01 ? toPlayer.clone().divideScalar(dist) : new THREE.Vector3(0, 0, 1);

      if (dist < nearestDist) nearestDist = dist;

      // Check if player's flashlight / gaze is pointing straight at this raptor
      const fromPlayer = dirToPlayer.clone().negate();
      const lookDot = playerForward.dot(fromPlayer);
      const inFlashlight = player.flashlightOn && lookDot > 0.89 && dist < 28;
      const inPlayerView = lookDot > 0.76 && dist < 24;

      if (inPlayerView && !r.spottedByPlayer) {
        r.spottedByPlayer = true;
        if (callbacks.onFirstSpotting) callbacks.onFirstSpotting(r);
      }

      // Compute stereo pan for spatialized calls
      const pan = Math.max(-1, Math.min(1, fromPlayer.dot(playerRight)));

      // Detection radius depends on player crouching / sprinting / flashlight
      const detectRadius =
        (player.crouching ? 15 : player.sprinting ? 34 : 24) * aggression * this.difficultyMultiplier;

      let moveDir = new THREE.Vector3();
      let speed = 0;

      if (r.state === 'stunned') {
        r.stunTimer -= dt;
        r.jawOpen = Math.max(0, r.jawOpen - dt * 1.4);
        if (r.stunTimer <= 0) {
          r.state = 'retreat';
          r.stateTimer = 7.5;
        }
      } else if (r.state === 'retreat') {
        // Sprint away from player into the jungle fog
        moveDir.copy(dirToPlayer).negate();
        speed = 8.4;
        if (dist > 34 || r.stateTimer <= 0) {
          r.state = 'patrol';
          r.waypoint = this._pickPatrolPoint();
          r.stateTimer = 5;
        }
      } else if (r.state === 'patrol') {
        const toWp = new THREE.Vector3(r.waypoint.x - r.pos.x, 0, r.waypoint.z - r.pos.z);
        if (toWp.length() < 2.8 || r.stateTimer <= 0) {
          r.waypoint = this._pickPatrolPoint();
          r.stateTimer = 6 + Math.random() * 5;
        } else {
          moveDir.copy(toWp.normalize());
          speed = 3.2 * this.difficultyMultiplier;
        }

        if (dist < detectRadius || (r.investigatePos && r.pos.distanceTo(r.investigatePos) < 42)) {
          r.state = r.isAlpha ? 'flank' : 'stalk';
          r.stateTimer = 9 + Math.random() * 5;
          sound.playRaptorCall('click', dist, pan);
        } else if (r.callTimer <= 0 && dist < 44) {
          sound.playRaptorCall(Math.random() < 0.65 ? 'click' : 'bark', dist, pan);
          r.callTimer = 7 + Math.random() * 9;
        }
      } else if (r.state === 'stalk') {
        // Clever Girl stalking: circle outside flashlight beam, dart sideways if lit!
        const tangent = new THREE.Vector3(-dirToPlayer.z * r.flankSign, 0, dirToPlayer.x * r.flankSign);

        if (inFlashlight && dist > 8.5) {
          // Hiss and dart laterally into cover!
          moveDir.copy(tangent).multiplyScalar(0.9).addScaledVector(dirToPlayer, -0.25).normalize();
          speed = 6.2 * this.difficultyMultiplier;
          r.jawOpen = 0.7;
          if (r.callTimer <= 0) {
            sound.playRaptorCall('hiss', dist, pan);
            r.callTimer = 3.2;
          }
          if (r.stateTimer < 3) {
            r.flankSign *= -1;
            r.state = 'flank';
            r.stateTimer = 7;
          }
        } else if (dist > 14) {
          moveDir.copy(dirToPlayer).multiplyScalar(0.75).addScaledVector(tangent, 0.55).normalize();
          speed = 4.6 * this.difficultyMultiplier;
        } else {
          // Creeping close! Decide whether to flank or lunge
          moveDir.copy(tangent).multiplyScalar(0.65).addScaledVector(dirToPlayer, 0.5).normalize();
          speed = 4.2 * this.difficultyMultiplier;
          if (dist < 10.5 || r.stateTimer <= 0) {
            r.state = 'chase';
            r.stateTimer = 7.5;
            sound.playRaptorCall('screech', dist, pan);
          }
        }

        if (dist > 44) {
          r.state = 'patrol';
        }
      } else if (r.state === 'flank') {
        // Wide flanking arc to come at player's side or blind spot!
        const tangent = new THREE.Vector3(-dirToPlayer.z * r.flankSign, 0, dirToPlayer.x * r.flankSign);
        const behindPlayer = playerForward.clone().negate();
        const flankTarget = playerPos
          .clone()
          .addScaledVector(behindPlayer, 7.5)
          .addScaledVector(tangent, 6.0);
        const toFlank = new THREE.Vector3(flankTarget.x - r.pos.x, 0, flankTarget.z - r.pos.z);

        if (toFlank.length() < 4.5 || dist < 9.5 || r.stateTimer <= 0) {
          r.state = 'chase';
          r.stateTimer = 8.0;
          sound.playRaptorCall('bark', dist, pan);
        } else {
          moveDir.copy(toFlank.normalize());
          speed = (r.isAlpha ? 6.4 : 5.6) * this.difficultyMultiplier;
        }
      } else if (r.state === 'chase') {
        // High-speed predatory pursuit!
        moveDir.copy(dirToPlayer);
        speed = (r.isAlpha ? 7.6 : 6.9) * this.difficultyMultiplier;
        r.jawOpen = 0.85;

        if (r.callTimer <= 0) {
          sound.playRaptorCall(dist < 10 ? 'screech' : 'bark', dist, pan);
          r.callTimer = 3.0 + Math.random() * 2.5;
        }

        // Lunge attack!
        if (dist < 2.25 && r.attackCooldown <= 0) {
          r.attackCooldown = 1.9;
          r.state = 'retreat';
          r.stateTimer = 3.2; // Circle back after slashing!
          if (callbacks.onPlayerHit) callbacks.onPlayerHit(r);
        } else if (dist > 34 || r.stateTimer <= 0) {
          r.state = 'stalk';
          r.stateTimer = 7;
        }
      }

      // Prevent raptors from entering deep inside the Warden's Outpost porch safely?
      // Actually keep them outside z > 9.2 so the starting porch offers brief breathing room,
      // except if all junctions are online (finale tension!).
      if (player.junctionsOnline < 3 && r.pos.z > 6.5 && Math.abs(r.pos.x) < 6) {
        moveDir.z = -1;
      }

      // Apply movement & smooth yaw rotation
      if (speed > 0.01 && moveDir.lengthSq() > 0.001) {
        r.pos.x += moveDir.x * speed * dt;
        r.pos.z += moveDir.z * speed * dt;
        this.world.resolveCollision(r.pos, 0.72);

        const targetYaw = Math.atan2(moveDir.x, moveDir.z);
        let diff = targetYaw - r.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        r.yaw += diff * Math.min(1, dt * 8.5);
      } else {
        // Turn head/body toward player when pausing
        const targetYaw = Math.atan2(dirToPlayer.x, dirToPlayer.z);
        let diff = targetYaw - r.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        r.yaw += diff * Math.min(1, dt * 4.0);
      }

      r.pos.y = getTerrainHeight(r.pos.x, r.pos.z);
      r.rig.root.rotation.y = r.yaw;

      // Procedural Raptor Gait & Predatory Animation
      const strideRate = speed > 0.5 ? 2.2 + speed * 1.45 : 1.8;
      r.animPhase += dt * strideRate;
      const s = Math.sin(r.animPhase);
      const c = Math.cos(r.animPhase);
      const strideAmp = Math.min(1, speed / 6.8);

      // Legs stride
      r.rig.legs[0].hip.rotation.x = s * 0.72 * strideAmp;
      r.rig.legs[1].hip.rotation.x = -s * 0.72 * strideAmp;
      r.rig.legs[0].shin.rotation.x = Math.max(0, -c) * 0.65 * strideAmp;
      r.rig.legs[1].shin.rotation.x = Math.max(0, c) * 0.65 * strideAmp;

      // Torso bob & aggressive forward crouch while hunting
      const crouchLean = r.state === 'chase' || r.state === 'stalk' ? 0.22 : 0.06;
      r.rig.bodyGroup.position.y = 1.32 + Math.abs(s) * 0.1 * strideAmp;
      r.rig.bodyGroup.rotation.x = crouchLean + (r.state === 'stunned' ? -0.35 : 0);

      // Neck & curious predatory head tilt
      r.rig.neckGroup.rotation.x = -crouchLean * 0.7 + s * 0.08 * strideAmp;
      r.rig.headGroup.rotation.z =
        r.state === 'stalk' ? Math.sin(time * 1.7 + r.id) * 0.26 : 0;

      // Jaw snapping
      const jawTarget = r.state === 'chase' ? 0.45 + Math.abs(Math.sin(time * 12)) * 0.28 : r.jawOpen * 0.4;
      r.rig.jawGroup.rotation.x += (jawTarget - r.rig.jawGroup.rotation.x) * Math.min(1, dt * 12);
      r.jawOpen = Math.max(0, r.jawOpen - dt * 1.5);

      // Tail whip counterbalance
      r.rig.tail1.rotation.y = c * (0.14 + strideAmp * 0.24);
      r.rig.tail2.rotation.y = Math.sin(r.animPhase - 0.8) * (0.18 + strideAmp * 0.34);

      // Threat score for VHS glitch & heartbeat
      const threat =
        dist < 22
          ? Math.max(0, 1 - dist / 22) * (r.state === 'chase' ? 1.0 : 0.65)
          : 0;
      if (threat > closestThreat) closestThreat = threat;
    }

    return { nearestDist, fearLevel: Math.min(1, closestThreat) };
  }
}
