// Robert Muldoon's Iconic Franchi SPAS-12 First-Person 3D Viewmodel
import * as THREE from '../vendor/three.module.min.js';

export class SPAS12Viewmodel {
  constructor(camera) {
    this.root = new THREE.Group();
    this.gun = new THREE.Group();
    this.root.add(this.gun);

    // Position in lower-right foreground
    this.basePos = new THREE.Vector3(0.28, -0.26, -0.48);
    this.root.position.copy(this.basePos);
    camera.add(this.root);

    const gunMetal = new THREE.MeshStandardMaterial({ color: 0x222524, roughness: 0.42, metalness: 0.78 });
    const polymer = new THREE.MeshStandardMaterial({ color: 0x161817, roughness: 0.85, metalness: 0.15 });
    const steelLight = new THREE.MeshStandardMaterial({ color: 0x454b48, roughness: 0.35, metalness: 0.85 });

    // Main Receiver
    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.115, 0.34), gunMetal);
    receiver.position.set(0, 0, 0.04);
    this.gun.add(receiver);

    // Iconic Perforated SPAS-12 Barrel Heat Shield
    const heatShield = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.075, 0.48), gunMetal);
    heatShield.position.set(0, 0.025, -0.35);
    this.gun.add(heatShield);

    // Heat shield vent slots
    const ventMat = new THREE.MeshBasicMaterial({ color: 0x070808 });
    for (let i = 0; i < 6; i++) {
      const vent = new THREE.Mesh(new THREE.BoxGeometry(0.076, 0.018, 0.036), ventMat);
      vent.position.set(0, 0.038, -0.17 - i * 0.065);
      this.gun.add(vent);
    }

    // Main Barrel & Under-barrel Magazine Tube
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.56, 10), steelLight);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.035, -0.38);
    this.gun.add(barrel);

    const magTube = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.48, 8), gunMetal);
    magTube.rotation.x = Math.PI / 2;
    magTube.position.set(0, -0.018, -0.35);
    this.gun.add(magTube);

    // Sliding Pump Forend
    this.pump = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.068, 0.22), polymer);
    this.pump.position.set(0, -0.026, -0.32);
    this.gun.add(this.pump);

    // Iconic Folded Top Metal Stock & Hook ("Clever Girl" silhouette!)
    const foldedStock = new THREE.Mesh(new THREE.BoxGeometry(0.074, 0.022, 0.38), steelLight);
    foldedStock.position.set(0, 0.082, -0.02);
    this.gun.add(foldedStock);

    const stockHook = new THREE.Mesh(new THREE.BoxGeometry(0.076, 0.055, 0.025), steelLight);
    stockHook.position.set(0, 0.1, -0.2);
    this.gun.add(stockHook);

    // Front iron sight blade
    const frontSight = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.03, 0.02), steelLight);
    frontSight.position.set(0, 0.07, -0.62);
    this.gun.add(frontSight);

    // Pistol grip
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.14, 0.075), polymer);
    grip.position.set(0, -0.1, 0.14);
    grip.rotation.x = 0.28;
    this.gun.add(grip);

    // Muzzle Flash Mesh + Dynamic Light
    this.muzzleFlashMat = new THREE.MeshBasicMaterial({
      color: 0xffd27a,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    this.muzzleFlash = new THREE.Mesh(new THREE.DodecahedronGeometry(0.14, 0), this.muzzleFlashMat);
    this.muzzleFlash.position.set(0, 0.035, -0.72);
    this.gun.add(this.muzzleFlash);

    this.muzzleLight = new THREE.PointLight(0xffaa44, 0, 18, 1.4);
    this.muzzleLight.position.set(0, 0.05, -0.75);
    this.gun.add(this.muzzleLight);

    // Animation state
    this.recoil = 0;
    this.pumpTimer = 0;
    this.flashTimer = 0;
    this.reloadTimer = 0;
    this.bobPhase = 0;
    this.swayX = 0;
    this.swayY = 0;
  }

  triggerFire() {
    this.recoil = 1.0;
    this.pumpTimer = 0.52;
    this.flashTimer = 0.075;
    this.muzzleFlash.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
  }

  triggerReload() {
    this.reloadTimer = 0.65;
  }

  addLookSway(dx, dy) {
    this.swayX = Math.max(-0.045, Math.min(0.045, this.swayX - dx * 0.00018));
    this.swayY = Math.max(-0.035, Math.min(0.035, this.swayY + dy * 0.00018));
  }

  update(dt, moveSpeed, sprinting, crouching) {
    // Decay sway
    this.swayX *= Math.exp(-dt * 9);
    this.swayY *= Math.exp(-dt * 9);

    // Walk / breathing bob
    const rate = moveSpeed > 0.2 ? (sprinting ? 11.5 : 7.5) : 1.7;
    const amp = moveSpeed > 0.2 ? (sprinting ? 0.022 : 0.011) : 0.003;
    this.bobPhase += dt * rate;

    const bobX = Math.cos(this.bobPhase) * amp;
    const bobY = Math.abs(Math.sin(this.bobPhase)) * amp;

    // Recoil kickback & muzzle climb
    this.recoil = Math.max(0, this.recoil - dt * 4.4);
    const recoilZ = this.recoil * 0.14;
    const recoilPitch = this.recoil * 0.34;

    // Pump-action forend slide
    let pumpOffset = 0;
    if (this.pumpTimer > 0) {
      this.pumpTimer = Math.max(0, this.pumpTimer - dt);
      if (this.pumpTimer < 0.26) {
        pumpOffset = Math.sin((this.pumpTimer / 0.26) * Math.PI) * 0.11;
      }
    }
    this.pump.position.z = -0.32 + pumpOffset;

    // Reload tilt
    let reloadDip = 0;
    let reloadRoll = 0;
    if (this.reloadTimer > 0) {
      this.reloadTimer = Math.max(0, this.reloadTimer - dt);
      const p = Math.sin((this.reloadTimer / 0.65) * Math.PI);
      reloadDip = -p * 0.12;
      reloadRoll = p * 0.55;
    }

    // Sprint low-ready angle
    const sprintRoll = sprinting ? 0.24 : 0;
    const sprintPitch = sprinting ? -0.14 : 0;
    const crouchY = crouching ? -0.025 : 0;

    this.root.position.set(
      this.basePos.x + bobX + this.swayX,
      this.basePos.y - bobY + this.swayY + reloadDip + crouchY,
      this.basePos.z + recoilZ
    );

    this.gun.rotation.set(
      recoilPitch + sprintPitch,
      -this.swayX * 1.4,
      sprintRoll + reloadRoll
    );

    // Muzzle flash decay
    if (this.flashTimer > 0) {
      this.flashTimer = Math.max(0, this.flashTimer - dt);
      const intensity = this.flashTimer / 0.075;
      this.muzzleFlashMat.opacity = intensity;
      this.muzzleLight.intensity = intensity * 28;
    } else {
      this.muzzleFlashMat.opacity = 0;
      this.muzzleLight.intensity = 0;
    }
  }
}
