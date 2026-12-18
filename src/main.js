// MULDOON'S LOG: VOLUME ONE — Main 3D VHS Survival Horror Engine
import * as THREE from '../vendor/three.module.min.js';
import { SoundEngine } from './audio.js';
import { VHSPostProcessor } from './vhsPost.js';
import { IslaNublarWorld, getTerrainHeight } from './world.js';
import { RaptorPackManager } from './raptors.js';
import { SPAS12Viewmodel } from './weapon.js';
import { RADIO_EVENTS, VHS_LOGS } from './lore.js';

class MuldoonsLogGame {
  constructor() {
    this.canvas = document.getElementById('game-canvas');
    this.sound = new SoundEngine();

    // Three.js Renderer
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: false, // authentic VHS raster feel + smooth mobile performance
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(68, window.innerWidth / window.innerHeight, 0.1, 145);
    this.scene.add(this.camera);

    this.vhs = new VHSPostProcessor(this.renderer, window.innerWidth, window.innerHeight);

    // Camcorder Flashlight + IR Fill Light
    this.flashlight = new THREE.SpotLight(0xfff1d6, 36, 46, Math.PI / 4.4, 0.52, 1.35);
    this.flashlight.position.set(0.14, -0.08, -0.1);
    this.flashlightTarget = new THREE.Object3D();
    this.flashlightTarget.position.set(0, -0.1, -12);
    this.camera.add(this.flashlight);
    this.camera.add(this.flashlightTarget);
    this.flashlight.target = this.flashlightTarget;

    // Subtle IR Nightshot flood light (only active in IR mode)
    this.irLight = new THREE.SpotLight(0xaaffbb, 0, 38, Math.PI / 2.2, 0.75, 1.2);
    this.irLight.position.set(0, 0, 0);
    this.camera.add(this.irLight);
    this.irLight.target = this.flashlightTarget;

    // Game World, Weapon, Raptors
    this.world = new IslaNublarWorld(this.scene);
    this.weapon = new SPAS12Viewmodel(this.camera);
    this.raptors = new RaptorPackManager(this.scene, this.world);

    // State
    this.mode = 'title'; // title | playing | paused | logs | dead | victory
    this.difficulty = 'standard';
    this.lookSensitivity = 1.0;
    this.touchOverride = 'auto'; // auto | on | off
    this.isTouchDevice =
      Boolean(window.AndroidBridge) ||
      'ontouchstart' in window ||
      navigator.maxTouchPoints > 0 ||
      Boolean(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
    this.mouseDragging = false;
    this.lastMouse = { x: 0, y: 0 };

    this.clock = new THREE.Clock();
    this.elapsed = 0;
    this.tapeSeconds = 0;

    // Input state
    this.keys = {};
    this.joyInput = { x: 0, y: 0 };
    this.touchSprint = false;
    this.touchUseHeld = false;
    this.lookTouchId = null;
    this.lastTouchLook = { x: 0, y: 0 };

    // Radio queue
    this.radioQueue = [];
    this.radioTimer = 0;

    this._bindUI();
    this._resetPlayerState();
    this._bindInputs();
    this._renderPreviewFrame();

    window.addEventListener('resize', () => this._onResize());
    requestAnimationFrame(() => this._loop());
  }

  _resetPlayerState() {
    this.player = {
      pos: new THREE.Vector3(0, getTerrainHeight(0, 7.5), 7.5),
      yaw: 0, // facing -Z (into Sector 4)
      pitch: 0,
      health: 100,
      stamina: 100,
      battery: 100,
      ammoLoaded: 4,
      ammoReserve: 2,
      maxMag: 6,
      fireCooldown: 0,
      reloadTimer: 0,
      flashlightOn: true,
      nightVision: false,
      nvBlend: 0,
      crouching: false,
      sprinting: false,
      eyeHeight: 1.72,
      bobPhase: 0,
      stepTimer: 0,
      damageFlash: 0,
      glitchSpike: 0,
      junctionsOnline: 0,
      collectedLogs: new Set(),
      shotsFired: 0,
      raptorsRepelled: 0,
      seenBreach: false,
      firstSpotDone: false,
      forward: new THREE.Vector3(0, 0, -1),
    };
    this.tapeSeconds = 0;
    this.radioQueue = [];
    this.radioTimer = 0;
    this._updateRadioUI(null);
  }

  _rebuildWorld() {
    // Cleanly reset world & raptors on restart
    while (this.scene.children.length > 0) {
      const child = this.scene.children[0];
      if (child !== this.camera) this.scene.remove(child);
      else break;
    }
    this.scene.clear();
    this.scene.add(this.camera);

    this.world = new IslaNublarWorld(this.scene);
    this.raptors = new RaptorPackManager(this.scene, this.world);
    this.raptors.setDifficulty(this.difficulty);
    this._resetPlayerState();
  }

  _bindUI() {
    this.el = {
      hud: document.getElementById('hud'),
      title: document.getElementById('title-screen'),
      pause: document.getElementById('pause-screen'),
      logsModal: document.getElementById('logs-modal'),
      death: document.getElementById('death-screen'),
      victory: document.getElementById('victory-screen'),
      timecode: document.getElementById('timecode'),
      nvBadge: document.getElementById('nv-badge'),
      objectiveBanner: document.getElementById('objective-banner'),
      compassStrip: document.getElementById('compass-strip'),
      compassHint: document.getElementById('compass-hint'),
      batteryFill: document.getElementById('battery-fill'),
      batteryPct: document.getElementById('battery-pct'),
      healthFill: document.getElementById('health-fill'),
      healthPct: document.getElementById('health-pct'),
      staminaFill: document.getElementById('stamina-fill'),
      stanceTag: document.getElementById('stance-tag'),
      logsCount: document.getElementById('logs-count'),
      ammoLoaded: document.getElementById('ammo-loaded'),
      ammoReserve: document.getElementById('ammo-reserve'),
      interactPrompt: document.getElementById('interact-prompt'),
      progressWrap: document.getElementById('progress-wrap'),
      progressLabel: document.getElementById('progress-label'),
      progressFill: document.getElementById('progress-fill'),
      radioBox: document.getElementById('radio-box'),
      radioSpeaker: document.getElementById('radio-speaker'),
      radioText: document.getElementById('radio-text'),
      logsList: document.getElementById('logs-list'),
      deathTitle: document.getElementById('death-title'),
      deathDesc: document.getElementById('death-desc'),
      deathStats: document.getElementById('death-stats'),
      victoryStats: document.getElementById('victory-stats'),
      touchControls: document.getElementById('touch-controls'),
      joyZone: document.getElementById('joy-zone'),
      joyKnob: document.getElementById('joy-knob'),
    };

    // Difficulty selectors
    document.querySelectorAll('.diff-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.diff-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        this.difficulty = btn.dataset.diff;
        this.raptors.setDifficulty(this.difficulty);
      });
    });

    document.getElementById('btn-start').addEventListener('click', () => this.startGame());
    document.getElementById('btn-resume').addEventListener('click', () => this.resumeGame());
    document.getElementById('btn-restart-pause').addEventListener('click', () => this.restartGame());
    document.getElementById('btn-retry').addEventListener('click', () => this.restartGame());
    document.getElementById('btn-play-again').addEventListener('click', () => this.restartGame());
    document.getElementById('btn-logs').addEventListener('click', () => this.toggleLogsModal());
    document.getElementById('btn-close-logs').addEventListener('click', () => this.toggleLogsModal());
    document.getElementById('btn-pause').addEventListener('click', () => this.pauseGame());

    document.getElementById('sens-slider').addEventListener('input', (e) => {
      this.lookSensitivity = parseFloat(e.target.value);
    });
    document.getElementById('vol-slider').addEventListener('input', (e) => {
      this.sound.setVolume(parseFloat(e.target.value));
    });

    const toggleTouchBtn = document.getElementById('btn-toggle-touch');
    toggleTouchBtn.addEventListener('click', () => {
      if (this.touchOverride === 'auto') this.touchOverride = 'on';
      else if (this.touchOverride === 'on') this.touchOverride = 'off';
      else this.touchOverride = 'auto';
      toggleTouchBtn.textContent = this.touchOverride.toUpperCase();
      this._syncTouchVisibility();
    });
  }

  _syncTouchVisibility() {
    const show =
      this.touchOverride === 'on' || (this.touchOverride === 'auto' && this.isTouchDevice);
    this.el.touchControls.classList.toggle('hidden', !show);
  }

  _bindInputs() {
    window.addEventListener('keydown', (e) => {
      if (e.code === 'Tab' && (this.mode === 'playing' || this.mode === 'logs')) {
        e.preventDefault();
        this.toggleLogsModal();
        return;
      }
      if (e.code === 'Escape') {
        if (this.mode === 'playing') this.pauseGame();
        else if (this.mode === 'paused') this.resumeGame();
        else if (this.mode === 'logs') this.toggleLogsModal();
        return;
      }

      this.keys[e.code] = true;
      if (this.mode !== 'playing') return;

      if (e.code === 'KeyF') this._toggleFlashlight();
      if (e.code === 'KeyV') this._toggleNightVision();
      if (e.code === 'KeyR') this._startReload();
      if (e.code === 'KeyC') this.player.crouching = !this.player.crouching;
    });

    window.addEventListener('keyup', (e) => {
      this.keys[e.code] = false;
    });

    // Mouse Pointer Lock Look & Fire (with smooth drag-to-look fallback if pointer lock is blocked)
    this.canvas.addEventListener('click', () => {
      if (this.mode === 'playing' && !this.isTouchDevice && document.pointerLockElement !== this.canvas) {
        try {
          const p = this.canvas.requestPointerLock?.();
          if (p && typeof p.catch === 'function') p.catch(() => {});
        } catch (_) {}
      }
    });

    window.addEventListener('mousemove', (e) => {
      if (this.mode !== 'playing') return;
      if (document.pointerLockElement === this.canvas) {
        const dx = e.movementX || 0;
        const dy = e.movementY || 0;
        this._applyLook(dx, dy);
      } else if (this.mouseDragging) {
        const dx = e.clientX - this.lastMouse.x;
        const dy = e.clientY - this.lastMouse.y;
        this.lastMouse = { x: e.clientX, y: e.clientY };
        this._applyLook(dx * 1.4, dy * 1.4);
      }
    });

    window.addEventListener('mousedown', (e) => {
      if (this.mode !== 'playing') return;
      if (e.button === 0 && document.pointerLockElement === this.canvas) {
        this._fireShotgun();
      } else if (e.target === this.canvas && e.button === 0) {
        this.mouseDragging = true;
        this.lastMouse = { x: e.clientX, y: e.clientY };
      } else if (e.target === this.canvas && e.button === 2) {
        this._fireShotgun();
      }
    });

    window.addEventListener('mouseup', () => {
      this.mouseDragging = false;
    });

    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    document.addEventListener('pointerlockchange', () => {
      if (document.pointerLockElement !== this.canvas && this.mode === 'playing' && !this.isTouchDevice) {
        this.pauseGame();
      }
    });

    // Touch Virtual Joystick
    let joyTouchId = null;
    const joyRect = () => this.el.joyZone.getBoundingClientRect();

    this.el.joyZone.addEventListener('touchstart', (e) => {
      e.preventDefault();
      if (joyTouchId !== null) return;
      const t = e.changedTouches[0];
      joyTouchId = t.identifier;
      this._updateJoystick(t, joyRect());
    });

    this.el.joyZone.addEventListener('touchmove', (e) => {
      e.preventDefault();
      for (const t of e.changedTouches) {
        if (t.identifier === joyTouchId) this._updateJoystick(t, joyRect());
      }
    });

    const resetJoy = (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === joyTouchId) {
          joyTouchId = null;
          this.joyInput.x = 0;
          this.joyInput.y = 0;
          this.el.joyKnob.style.transform = 'translate(0px, 0px)';
        }
      }
    };
    this.el.joyZone.addEventListener('touchend', resetJoy);
    this.el.joyZone.addEventListener('touchcancel', resetJoy);

    // Touch Drag-to-Look on canvas (only start looking from touches directly on the canvas)
    this.canvas.addEventListener('touchstart', (e) => {
      if (this.mode !== 'playing') return;
      e.preventDefault();
      for (const t of e.changedTouches) {
        if (this.lookTouchId === null) {
          this.lookTouchId = t.identifier;
          this.lastTouchLook = { x: t.clientX, y: t.clientY };
        }
      }
    }, { passive: false });

    this.canvas.addEventListener('touchmove', (e) => {
      if (this.mode !== 'playing') return;
      e.preventDefault();
      for (const t of e.changedTouches) {
        if (t.identifier === this.lookTouchId) {
          const dx = (t.clientX - this.lastTouchLook.x) * 2.1;
          const dy = (t.clientY - this.lastTouchLook.y) * 2.1;
          this.lastTouchLook = { x: t.clientX, y: t.clientY };
          this._applyLook(dx, dy);
        }
      }
    }, { passive: false });

    const endLook = (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === this.lookTouchId) this.lookTouchId = null;
      }
    };
    this.canvas.addEventListener('touchend', endLook);
    this.canvas.addEventListener('touchcancel', endLook);

    // Touch Action Buttons
    document.getElementById('t-fire').addEventListener('touchstart', (e) => {
      e.preventDefault();
      if (this.mode === 'playing') this._fireShotgun();
    });
    const useBtn = document.getElementById('t-use');
    useBtn.addEventListener('touchstart', (e) => {
      e.preventDefault();
      this.touchUseHeld = true;
      useBtn.classList.add('active');
    });
    const stopUse = () => {
      this.touchUseHeld = false;
      useBtn.classList.remove('active');
    };
    useBtn.addEventListener('touchend', stopUse);
    useBtn.addEventListener('touchcancel', stopUse);

    document.getElementById('t-light').addEventListener('touchstart', (e) => {
      e.preventDefault();
      this._toggleFlashlight();
    });
    document.getElementById('t-ir').addEventListener('touchstart', (e) => {
      e.preventDefault();
      this._toggleNightVision();
    });
    document.getElementById('t-reload').addEventListener('touchstart', (e) => {
      e.preventDefault();
      this._startReload();
    });
    const sprintBtn = document.getElementById('t-sprint');
    sprintBtn.addEventListener('touchstart', (e) => {
      e.preventDefault();
      this.touchSprint = !this.touchSprint;
      sprintBtn.classList.toggle('active', this.touchSprint);
      if (this.touchSprint) {
        this.player.crouching = false;
        document.getElementById('t-crouch')?.classList.remove('active');
      }
    });

    const crouchBtn = document.getElementById('t-crouch');
    if (crouchBtn) {
      crouchBtn.addEventListener('touchstart', (e) => {
        e.preventDefault();
        this.player.crouching = !this.player.crouching;
        crouchBtn.classList.toggle('active', this.player.crouching);
        if (this.player.crouching) {
          this.touchSprint = false;
          sprintBtn.classList.remove('active');
        }
      });
    }

    // Native Android Back button integration
    window.__onAndroidBackPress = () => {
      if (this.mode === 'logs') {
        this.toggleLogsModal();
        return true;
      }
      if (this.mode === 'playing') {
        this.pauseGame();
        return true;
      }
      if (this.mode === 'paused') {
        this.resumeGame();
        return true;
      }
      return false;
    };
  }

  _vibrate(ms) {
    try {
      if (window.AndroidBridge && typeof window.AndroidBridge.vibrate === 'function') {
        window.AndroidBridge.vibrate(ms);
      } else if (navigator.vibrate) {
        navigator.vibrate(ms);
      }
    } catch (_) {}
  }

  _updateJoystick(touch, rect) {
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.36;
    let dx = touch.clientX - cx;
    let dy = touch.clientY - cy;
    const d = Math.hypot(dx, dy);
    if (d > maxR) {
      dx = (dx / d) * maxR;
      dy = (dy / d) * maxR;
    }
    this.joyInput.x = dx / maxR;
    this.joyInput.y = dy / maxR;
    this.el.joyKnob.style.transform = `translate(${dx}px, ${dy}px)`;
  }

  _applyLook(dx, dy) {
    const scale = 0.0021 * this.lookSensitivity;
    this.player.yaw -= dx * scale;
    this.player.pitch = Math.max(-1.28, Math.min(1.28, this.player.pitch - dy * scale));
    this.weapon.addLookSway(dx, dy);
  }

  _toggleFlashlight() {
    this.player.flashlightOn = !this.player.flashlightOn;
    this.sound.playFlashlightClick();
  }

  _toggleNightVision() {
    if (!this.player.nightVision && this.player.battery <= 2) {
      this.sound.playDryClick();
      return;
    }
    this.player.nightVision = !this.player.nightVision;
    this.el.nvBadge.classList.toggle('hidden', !this.player.nightVision);
    this.sound.playFlashlightClick();
    this.sound.playVHSGlitch(0.35);
    this.player.glitchSpike = 0.4;
  }

  _startReload() {
    const p = this.player;
    if (p.reloadTimer > 0 || p.ammoLoaded >= p.maxMag || p.ammoReserve <= 0) return;
    p.reloadTimer = 0.65;
    this.weapon.triggerReload();
    this.sound.playReloadShell();
  }

  _fireShotgun() {
    const p = this.player;
    if (p.fireCooldown > 0 || p.reloadTimer > 0) return;
    if (p.ammoLoaded <= 0) {
      this.sound.playDryClick();
      if (p.ammoReserve > 0) this._startReload();
      return;
    }

    p.ammoLoaded -= 1;
    p.shotsFired += 1;
    p.fireCooldown = 0.78;
    p.pitch = Math.min(1.25, p.pitch + 0.065);
    p.glitchSpike = Math.max(p.glitchSpike, 0.45);

    this.weapon.triggerFire();
    this.sound.playShotgun();
    this._vibrate(55);

    // Compute world ray from camera
    const origin = this.camera.position.clone();
    const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion).normalize();

    const hit = this.raptors.handleShotgunBlast(origin, dir, this.sound);
    if (hit) {
      p.raptorsRepelled += 1;
      this.player.glitchSpike = 0.72;
    }

    // Loud gunshot alerts nearby raptors!
    this.raptors.alertToNoise(p.pos, 48);
  }

  queueRadio(messages) {
    for (const m of messages) {
      this.radioQueue.push(m);
    }
    if (this.radioTimer <= 0) {
      this._nextRadioMessage();
    }
  }

  _nextRadioMessage() {
    if (this.radioQueue.length === 0) {
      this._updateRadioUI(null);
      return;
    }
    const msg = this.radioQueue.shift();
    this._updateRadioUI(msg);
    this.sound.playRadioSquelch();
    this.radioTimer = Math.max(4.2, Math.min(7.5, msg.text.length * 0.068));
  }

  _updateRadioUI(msg) {
    if (!this.el || !this.el.radioBox) return;
    if (!msg) {
      this.el.radioBox.classList.add('hidden');
      return;
    }
    this.el.radioSpeaker.textContent = msg.speaker;
    this.el.radioText.textContent = msg.text;
    this.el.radioBox.classList.remove('hidden');
  }

  startGame() {
    this.sound.init();
    this.sound.playVHSGlitch(0.6);
    this.raptors.setDifficulty(this.difficulty);

    this.el.title.classList.add('hidden');
    this.el.hud.classList.remove('hidden');
    this._syncTouchVisibility();

    this.mode = 'playing';
    this.clock.getDelta();
    this.queueRadio(RADIO_EVENTS.intro);

    if (!this.isTouchDevice) {
      this.canvas.requestPointerLock?.();
    } else {
      // Request fullscreen & landscape orientation on mobile browsers
      document.documentElement.requestFullscreen?.().catch(() => {});
      screen.orientation?.lock?.('landscape').catch(() => {});
    }
  }

  pauseGame() {
    if (this.mode !== 'playing') return;
    this.mode = 'paused';
    this.sound.setBreakerProgress(false);
    this.el.pause.classList.remove('hidden');
    if (document.pointerLockElement === this.canvas) {
      document.exitPointerLock?.();
    }
  }

  resumeGame() {
    if (this.mode !== 'paused') return;
    this.mode = 'playing';
    this.el.pause.classList.add('hidden');
    this.clock.getDelta();
    if (!this.isTouchDevice) {
      this.canvas.requestPointerLock?.();
    } else {
      // Request fullscreen & landscape orientation on mobile browsers
      document.documentElement.requestFullscreen?.().catch(() => {});
      screen.orientation?.lock?.('landscape').catch(() => {});
    }
  }

  restartGame() {
    this.el.pause.classList.add('hidden');
    this.el.death.classList.add('hidden');
    this.el.victory.classList.add('hidden');
    this.el.logsModal.classList.add('hidden');
    this.el.hud.classList.remove('hidden');

    this._rebuildWorld();
    this.sound.init();
    this.sound.playVHSGlitch(0.7);
    this.mode = 'playing';
    this.clock.getDelta();
    this.queueRadio(RADIO_EVENTS.intro);
    this._syncTouchVisibility();

    if (!this.isTouchDevice) {
      this.canvas.requestPointerLock?.();
    } else {
      // Request fullscreen & landscape orientation on mobile browsers
      document.documentElement.requestFullscreen?.().catch(() => {});
      screen.orientation?.lock?.('landscape').catch(() => {});
    }
  }

  toggleLogsModal() {
    if (this.mode === 'playing') {
      this.mode = 'logs';
      this.sound.setBreakerProgress(false);
      this._populateLogsModal();
      this.el.logsModal.classList.remove('hidden');
      if (document.pointerLockElement === this.canvas) {
        document.exitPointerLock?.();
      }
    } else if (this.mode === 'logs') {
      this.mode = 'playing';
      this.el.logsModal.classList.add('hidden');
      this.clock.getDelta();
      if (!this.isTouchDevice) {
        this.canvas.requestPointerLock?.();
      }
    }
  }

  _populateLogsModal() {
    this.el.logsList.innerHTML = '';
    for (const log of VHS_LOGS) {
      const unlocked = this.player.collectedLogs.has(log.id);
      const card = document.createElement('div');
      card.className = 'log-entry' + (unlocked ? '' : ' locked');

      const title = document.createElement('div');
      title.className = 'log-entry-title';
      title.textContent = unlocked
        ? `${log.code} — ${log.title}`
        : `${log.code} — [MISSING TAPE: ${log.location.toUpperCase()}]`;
      card.appendChild(title);

      if (unlocked) {
        for (const line of log.body) {
          const p = document.createElement('p');
          p.textContent = line;
          card.appendChild(p);
        }
      } else {
        const p = document.createElement('p');
        p.textContent = 'Recover this VHS cassette in Sector 4 to decode audio transcript.';
        card.appendChild(p);
      }
      this.el.logsList.appendChild(card);
    }
  }

  _triggerDeath(raptor) {
    this.mode = 'dead';
    this.sound.setBreakerProgress(false);
    this.sound.playVHSGlitch(1.0);
    this.sound.playRaptorCall('screech', 1.5, 0);
    if (document.pointerLockElement === this.canvas) {
      document.exitPointerLock?.();
    }
    this.el.hud.classList.add('hidden');
    this.el.deathTitle.textContent = raptor.isAlpha ? 'AMBUSHED BY THE BIG ONE' : 'CLEVER GIRL...';
    this.el.deathDesc.textContent = `Camera #07 cut to static after ${raptor.name} closed in from the ferns. Remember: listen for flanking clicks and save your SPAS-12 shells for close charges.`;
    this.el.deathStats.innerHTML = `
      JUNCTIONS RESTORED: <strong>${this.player.junctionsOnline} / 3</strong><br/>
      VHS LOGS RECOVERED: <strong>${this.player.collectedLogs.size} / 4</strong><br/>
      RAPTORS REPELLED: <strong>${this.player.raptorsRepelled}</strong><br/>
      SURVIVAL TIME: <strong>${this._formatDuration(this.tapeSeconds)}</strong>
    `;
    this.el.death.classList.remove('hidden');
  }

  _triggerVictory() {
    this.mode = 'victory';
    this.sound.setBreakerProgress(false);
    this.sound.playPowerOnline();
    if (document.pointerLockElement === this.canvas) {
      document.exitPointerLock?.();
    }
    this.el.hud.classList.add('hidden');
    this.el.victoryStats.innerHTML = `
      PERIMETER STATUS: <strong>10,000 VOLTS ONLINE</strong><br/>
      VHS LOGS RECOVERED: <strong>${this.player.collectedLogs.size} / 4</strong><br/>
      RAPTORS REPELLED: <strong>${this.player.raptorsRepelled}</strong><br/>
      SHOTS FIRED: <strong>${this.player.shotsFired}</strong><br/>
      TAPE DURATION: <strong>${this._formatDuration(this.tapeSeconds)}</strong>
    `;
    this.el.victory.classList.remove('hidden');
  }

  _formatDuration(sec) {
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  _updatePlayerMovement(dt) {
    const p = this.player;

    // Input axes
    let moveF = (this.keys.KeyW || this.keys.ArrowUp ? 1 : 0) - (this.keys.KeyS || this.keys.ArrowDown ? 1 : 0);
    let moveR = (this.keys.KeyD || this.keys.ArrowRight ? 1 : 0) - (this.keys.KeyA || this.keys.ArrowLeft ? 1 : 0);

    if (Math.abs(this.joyInput.x) > 0.08 || Math.abs(this.joyInput.y) > 0.08) {
      moveR += this.joyInput.x;
      moveF -= this.joyInput.y;
    }

    const inputLen = Math.hypot(moveF, moveR);
    if (inputLen > 1) {
      moveF /= inputLen;
      moveR /= inputLen;
    }

    const wantsSprint = (this.keys.ShiftLeft || this.keys.ShiftRight || this.touchSprint) && moveF > 0.25 && !p.crouching;
    if (wantsSprint && p.stamina > 4) {
      p.sprinting = true;
      p.stamina = Math.max(0, p.stamina - dt * 21);
    } else {
      p.sprinting = false;
      p.stamina = Math.min(100, p.stamina + dt * (inputLen > 0.1 ? 9 : 17));
    }

    const speed = p.crouching ? 2.6 : p.sprinting ? 7.3 : 4.55;
    const forward = new THREE.Vector3(-Math.sin(p.yaw), 0, -Math.cos(p.yaw));
    const right = new THREE.Vector3(Math.cos(p.yaw), 0, -Math.sin(p.yaw));
    p.forward.copy(forward);

    const vx = (forward.x * moveF + right.x * moveR) * speed;
    const vz = (forward.z * moveF + right.z * moveR) * speed;

    p.pos.x += vx * dt;
    p.pos.z += vz * dt;
    this.world.resolveCollision(p.pos, 0.55);
    p.pos.y = getTerrainHeight(p.pos.x, p.pos.z);

    // Smooth crouch height + handheld bodycam bob
    const moveSpeed = Math.hypot(vx, vz);
    const targetEye = p.crouching ? 1.12 : 1.72;
    p.eyeHeight += (targetEye - p.eyeHeight) * Math.min(1, dt * 10);

    if (moveSpeed > 0.3) {
      p.bobPhase += dt * (p.sprinting ? 11.5 : p.crouching ? 5.2 : 7.8);
      p.stepTimer -= dt;
      if (p.stepTimer <= 0) {
        this.sound.playFootstep(p.sprinting, p.crouching);
        p.stepTimer = p.sprinting ? 0.34 : p.crouching ? 0.62 : 0.48;
        if (p.sprinting) {
          this.raptors.alertToNoise(p.pos, 26);
        }
      }
    } else {
      p.bobPhase += dt * 1.4;
    }

    const bobAmp = moveSpeed > 0.3 ? (p.sprinting ? 0.085 : 0.045) : 0.012;
    const bobY = Math.sin(p.bobPhase) * bobAmp;
    const roll = Math.cos(p.bobPhase * 0.5) * (moveSpeed > 0.3 ? 0.014 : 0.004);

    // Subtle handheld camcorder micro-shake when terrified
    const shake = p.damageFlash * 0.06;
    this.camera.position.set(
      p.pos.x + (Math.random() - 0.5) * shake,
      p.pos.y + p.eyeHeight + bobY + (Math.random() - 0.5) * shake,
      p.pos.z
    );
    this.camera.rotation.order = 'YXZ';
    this.camera.rotation.set(p.pitch, p.yaw, roll);

    // Check breach lore trigger
    if (!p.seenBreach && p.pos.distanceTo(this.world.breachPosition) < 9.5) {
      p.seenBreach = true;
      this.queueRadio(RADIO_EVENTS.nearBreach);
    }

    return moveSpeed;
  }

  _updateInteractions(dt) {
    const p = this.player;
    const holdingUse = !!(this.keys.KeyE || this.touchUseHeld);
    let promptText = '';
    let activeBreaker = false;
    let activeProgress = 0;

    // 1. Check nearby pickups (instant tap or hold E)
    for (const item of this.world.pickups) {
      if (item.collected) continue;
      const d = p.pos.distanceTo(item.position);
      if (d < 3.1) {
        promptText = `[E] PICK UP ${item.label}`;
        if (holdingUse) {
          item.collected = true;
          item.mesh.visible = false;
          this.sound.playPickup();
          if (item.type === 'vhs') {
            p.collectedLogs.add(item.log.id);
            this.queueRadio([
              {
                speaker: `VHS TAPE RECOVERED // ${item.log.code}`,
                text: `"${item.log.title}" saved to Archive. Press [TAB] to read transcript.`,
              },
            ]);
          } else if (item.type === 'ammo') {
            p.ammoReserve += item.amount;
          } else if (item.type === 'battery') {
            p.battery = Math.min(100, p.battery + item.amount);
          }
        }
        break;
      }
    }

    // 2. Check Junction Boxes (hold E for 3.6 seconds — loud motor draws raptors!)
    if (!promptText) {
      for (const j of this.world.junctions) {
        if (j.online) continue;
        const d = Math.hypot(p.pos.x - j.position.x, p.pos.z - j.position.z);
        if (d < 3.4) {
          promptText = `[HOLD E] REBOOT ${j.name.toUpperCase()}`;
          if (holdingUse) {
            activeBreaker = true;
            j.progress = Math.min(1, j.progress + dt / 3.5);
            activeProgress = j.progress;
            this.el.progressLabel.textContent = `CHARGING ${j.sectorCode} CAPACITOR...`;
            // Loud breaker draws nearby raptors!
            if (Math.random() < dt * 1.4) {
              this.raptors.alertToNoise(j.position, 44);
            }
            if (j.progress >= 1) {
              j.online = true;
              p.junctionsOnline += 1;
              this.sound.playPowerOnline();
              this.sound.playVHSGlitch(0.45);
              this._vibrate(90);
              this.raptors.alertToNoise(j.position, 56);

              if (p.junctionsOnline === 1) {
                this.queueRadio(RADIO_EVENTS.firstBreaker);
              } else if (p.junctionsOnline === 2) {
                this.raptors.activateFourthRaptor();
                this.queueRadio(RADIO_EVENTS.secondBreaker);
              } else if (p.junctionsOnline === 3) {
                this.queueRadio(RADIO_EVENTS.allBreakers);
              }
            }
          } else {
            j.progress = Math.max(0, j.progress - dt * 0.25);
          }
          break;
        }
      }
    }

    // 3. Check Outpost Lockout Console (Final Extraction)
    if (!promptText && this.world.lockoutConsole) {
      const lc = this.world.lockoutConsole;
      const d = Math.hypot(p.pos.x - lc.position.x, p.pos.z - lc.position.z);
      if (d < 3.4) {
        if (p.junctionsOnline < 3) {
          promptText = `LOCKOUT TERMINAL OFFLINE — REBOOT ${3 - p.junctionsOnline} MORE JUNCTION(S)`;
        } else {
          promptText = '[HOLD E] ENGAGE 10,000-VOLT FENCE LOCKOUT';
          if (holdingUse) {
            activeBreaker = true;
            lc.progress = Math.min(1, (lc.progress || 0) + dt / 2.2);
            activeProgress = lc.progress;
            this.el.progressLabel.textContent = 'LOCKING PERIMETER GRID...';
            if (lc.progress >= 1) {
              lc.activated = true;
              this._triggerVictory();
            }
          }
        }
      }
    }

    this.sound.setBreakerProgress(activeBreaker, activeProgress);

    if (promptText) {
      this.el.interactPrompt.textContent = promptText;
      this.el.interactPrompt.classList.remove('hidden');
    } else {
      this.el.interactPrompt.classList.add('hidden');
    }

    if (activeBreaker) {
      this.el.progressWrap.classList.remove('hidden');
      this.el.progressFill.style.width = `${Math.round(activeProgress * 100)}%`;
    } else {
      this.el.progressWrap.classList.add('hidden');
    }
  }

  _updateCompass() {
    const p = this.player;
    const strip = this.el.compassStrip;
    strip.innerHTML = '';

    const markers = [
      { label: 'N', angle: 0, cls: 'cardinal' },
      { label: 'E', angle: -Math.PI / 2, cls: 'cardinal' },
      { label: 'S', angle: Math.PI, cls: 'cardinal' },
      { label: 'W', angle: Math.PI / 2, cls: 'cardinal' },
    ];

    // Add Junction Beacons + Outpost Lockout
    for (const j of this.world.junctions) {
      const dx = j.position.x - p.pos.x;
      const dz = j.position.z - p.pos.z;
      const dist = Math.round(Math.hypot(dx, dz));
      const worldYaw = Math.atan2(-dx, -dz);
      markers.push({
        label: `${j.sectorCode} ${dist}m`,
        angle: worldYaw,
        cls: j.online ? 'online' : 'offline',
      });
    }

    if (p.junctionsOnline === 3 && this.world.lockoutConsole) {
      const lc = this.world.lockoutConsole.position;
      const dx = lc.x - p.pos.x;
      const dz = lc.z - p.pos.z;
      const dist = Math.round(Math.hypot(dx, dz));
      markers.push({
        label: `OUTPOST ${dist}m`,
        angle: Math.atan2(-dx, -dz),
        cls: 'outpost',
      });
    }

    const fovSpan = Math.PI * 0.85;
    for (const m of markers) {
      let diff = m.angle - p.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      if (Math.abs(diff) > fovSpan * 0.52) continue;

      const pct = 50 - (diff / fovSpan) * 100;
      const span = document.createElement('span');
      span.className = `compass-marker ${m.cls}`;
      span.style.left = `${pct}%`;
      span.textContent = m.label;
      strip.appendChild(span);
    }
  }

  _updateHUD(dt, fearLevel) {
    const p = this.player;

    // Live 1991 VHS Timecode (starting at 23:41:00:00)
    this.tapeSeconds += dt;
    const totalSec = 23 * 3600 + 41 * 60 + this.tapeSeconds;
    const hh = Math.floor(totalSec / 3600) % 24;
    const mm = Math.floor(totalSec / 60) % 60;
    const ss = Math.floor(totalSec) % 60;
    const ff = Math.floor((this.tapeSeconds % 1) * 30);
    this.el.timecode.textContent =
      `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}:${String(ff).padStart(2, '0')}`;

    this.el.batteryFill.style.width = `${Math.round(p.battery)}%`;
    this.el.batteryPct.textContent = `${Math.round(p.battery)}%`;
    this.el.healthFill.style.width = `${Math.round(p.health)}%`;
    this.el.healthPct.textContent = `${Math.round(p.health)}%`;
    this.el.staminaFill.style.width = `${Math.round(p.stamina)}%`;
    this.el.stanceTag.textContent = p.crouching ? 'CROUCH' : p.sprinting ? 'SPRINT' : 'STAND';
    this.el.logsCount.textContent = `${p.collectedLogs.size}/4`;
    this.el.ammoLoaded.textContent = p.ammoLoaded;
    this.el.ammoReserve.textContent = p.ammoReserve;

    if (p.junctionsOnline < 3) {
      this.el.objectiveBanner.textContent = `OBJ: REBOOT JUNCTIONS (${p.junctionsOnline}/3)`;
      this.el.compassHint.textContent =
        fearLevel > 0.45 ? '⚠ MOTION DETECTED NEARBY' : 'FOLLOW RED BEACONS TO JUNCTIONS';
    } else {
      this.el.objectiveBanner.textContent = 'OBJ: RETURN TO OUTPOST — LOCK FENCE!';
      this.el.compassHint.textContent = 'ALL JUNCTIONS HOT — REACH OUTPOST CONSOLE';
    }

    this._updateCompass();
  }

  _renderPreviewFrame() {
    // Atmospheric slow pan over foggy Sector 4 behind the title menu
    const t = this.elapsed;
    this.camera.position.set(Math.sin(t * 0.14) * 5, 3.2, 6 + Math.cos(t * 0.1) * 2);
    this.camera.lookAt(Math.sin(t * 0.2) * 8, 1.5, -24);
    this.flashlight.intensity = 18;
    this.vhs.render(this.scene, this.camera, t, 0.12, 0, 0);
  }

  _onResize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.vhs.resize(w, h);
  }

  _loop() {
    requestAnimationFrame(() => this._loop());
    const dt = Math.min(0.05, this.clock.getDelta());
    this.elapsed += dt;

    if (this.mode !== 'playing') {
      if (this.mode === 'title') {
        this._renderPreviewFrame();
      } else {
        // Keep frozen noisy VHS frame in pause/dead/victory
        this.vhs.render(
          this.scene,
          this.camera,
          this.elapsed,
          this.mode === 'dead' ? 0.85 : 0.14,
          this.player.nvBlend,
          this.mode === 'dead' ? 0.65 : 0
        );
      }
      return;
    }

    const p = this.player;

    // Weapon cooldown & shell-by-shell reload
    p.fireCooldown = Math.max(0, p.fireCooldown - dt);
    if (p.reloadTimer > 0) {
      p.reloadTimer -= dt;
      if (p.reloadTimer <= 0 && p.ammoReserve > 0 && p.ammoLoaded < p.maxMag) {
        p.ammoLoaded += 1;
        p.ammoReserve -= 1;
        this.sound.playPumpRack();
      }
    }

    // Battery drain (IR Night Vision drains faster; standard flashlight drains very slowly)
    if (p.nightVision) {
      p.battery = Math.max(0, p.battery - dt * 2.6);
      if (p.battery <= 0) {
        p.nightVision = false;
        this.el.nvBadge.classList.add('hidden');
        this.sound.playVHSGlitch(0.4);
      }
    } else if (p.flashlightOn) {
      p.battery = Math.max(0, p.battery - dt * 0.22);
    }

    // Smooth IR blend
    const targetNV = p.nightVision ? 1 : 0;
    p.nvBlend += (targetNV - p.nvBlend) * Math.min(1, dt * 8);

    // Move player
    const moveSpeed = this._updatePlayerMovement(dt);

    // Update World (rain, lightning, beacons, sparks)
    this.world.update(dt, this.elapsed, p.pos, this.sound, p.junctionsOnline >= 3);

    // Update Raptors & Pack AI
    const { fearLevel } = this.raptors.update(
      dt,
      this.elapsed,
      {
        position: p.pos,
        forward: p.forward,
        flashlightOn: p.flashlightOn,
        crouching: p.crouching,
        sprinting: p.sprinting,
        junctionsOnline: p.junctionsOnline,
      },
      this.sound,
      {
        onFirstSpotting: () => {
          if (!p.firstSpotDone) {
            p.firstSpotDone = true;
            this.queueRadio(RADIO_EVENTS.firstSpotting);
          }
        },
        onPlayerHit: (raptor) => {
          const dmg = raptor.isAlpha ? 44 : 34;
          p.health = Math.max(0, p.health - dmg);
          p.damageFlash = 1.0;
          p.glitchSpike = 1.0;
          this.sound.playVHSGlitch(0.95);
          this.sound.playRaptorCall('screech', 2, 0);
          this._vibrate(180);
          if (p.health <= 0) {
            this._triggerDeath(raptor);
          }
        },
      }
    );

    if (this.mode !== 'playing') return;

    // Slight slow health recovery out of immediate combat (stays tense!)
    if (fearLevel < 0.15 && p.health > 0 && p.health < 100) {
      p.health = Math.min(100, p.health + dt * 1.4);
    }

    // Flashlight flicker when raptor is dangerously close or battery low
    let flashMult = p.flashlightOn && p.battery > 0 ? 1 : 0;
    if (flashMult > 0 && (fearLevel > 0.55 || p.battery < 12)) {
      if (Math.random() < 0.08 + fearLevel * 0.12) flashMult = 0.15;
    }
    this.flashlight.intensity = 38 * flashMult;
    this.irLight.intensity = p.nvBlend * 22;

    // Interactions (Pickups, Junction Boxes, Outpost Lockout)
    this._updateInteractions(dt);

    // Weapon animation
    this.weapon.update(dt, moveSpeed, p.sprinting, p.crouching);

    // Radio timer
    if (this.radioTimer > 0) {
      this.radioTimer -= dt;
      if (this.radioTimer <= 0) {
        this._nextRadioMessage();
      }
    }

    // Audio ambient updates
    const fenceProx = this.world.getFenceProximity(p.pos);
    this.sound.updateAmbient(fearLevel, fenceProx, dt);

    // Decay glitch & damage flashes
    p.damageFlash = Math.max(0, p.damageFlash - dt * 1.6);
    p.glitchSpike = Math.max(0, p.glitchSpike - dt * 2.2);

    const totalGlitch = Math.min(1, fearLevel * 0.58 + p.glitchSpike);

    // Update HUD
    this._updateHUD(dt, fearLevel);

    // Render 3D scene through 1991 VHS Shader
    this.vhs.render(this.scene, this.camera, this.elapsed, totalGlitch, p.nvBlend, p.damageFlash);
  }
}

window.addEventListener('DOMContentLoaded', () => {
  try {
    new MuldoonsLogGame();
  } catch (err) {
    console.error('MuldoonsLog boot error:', err);
    const box = document.createElement('div');
    box.style.cssText =
      'position:fixed;inset:0;z-index:999;background:#090d0a;color:#ff6b5c;font-family:monospace;padding:24px;overflow:auto;';
    box.innerHTML = `<h2>INGEN CAM #07 — GRAPHICS/BOOT ERROR</h2><pre>${String(err && err.stack ? err.stack : err)}</pre>`;
    document.body.appendChild(box);
  }
  if ('serviceWorker' in navigator && location.protocol.startsWith('http') && !window.AndroidBridge) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
});
