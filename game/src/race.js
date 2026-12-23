(function () {
  'use strict';

  const THREE = window.THREE;
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const mod1 = (v) => ((v % 1) + 1) % 1;

  const RACE_COUNT = 8;
  const TOTAL_LAPS = 3;
  const RACE_RADIUS = 0.88;
  const START_U = 0;

  const COLORS = {
    blue: 0x36d7ff,
    purple: 0xc14cff,
    gold: 0xffc43d
  };

  const keys = Object.create(null);
  const racers = [];
  const pools = {
    smoke: [],
    sparks: [],
    skid: [],
    confetti: [],
    flames: [],
    hazards: []
  };

  let renderer;
  let scene;
  let camera;
  let world;
  let player;
  let hud;
  let audio;
  let clock;
  let quality = 'Medium';
  let stage = 'title';
  let paused = false;
  let raceTime = 0;
  let countdownTime = 0;
  let countdownValue = null;
  let finishTime = 0;
  let bestTime = Infinity;
  let playerItem = '';
  let shieldTime = 0;
  let turboTime = 0;
  let hitFlash = 0;
  let cameraShake = 0;
  let cameraFov = 57;
  let autoMode = '';
  let autoElapsed = 0;
  let autoTimeScale = 6;
  let fpsMode = false;
  let driftShotElapsed = 0;
  let fpsStart = 0;
  let fpsLast = 0;
  let fpsFrames = 0;
  let fpsElapsed = 0;
  let fpsMin = Infinity;
  let fpsMax = 0;
  let fpsSum = 0;
  let fpsSamples = 0;
  let lastFrameTime = 0;
  let accumulator = 0;
  let frameHandle = 0;
  let tickHandle = 0;
  let titleMode = false;
  let stageShot = '';
  let stagedHudState = null;
  let winner = false;
  let worldObjects = [];
  let tmpV = new THREE.Vector3();
  let tmpV2 = new THREE.Vector3();
  let tmpV3 = new THREE.Vector3();
  let tmpQ = new THREE.Quaternion();
  let tmpEuler = new THREE.Euler();
  let tmpColor = new THREE.Color();
  let cameraTarget = new THREE.Vector3();
  let cameraDesired = new THREE.Vector3();
  let lookTarget = new THREE.Vector3();
  let playerForward = new THREE.Vector3();
  let playerSide = new THREE.Vector3();
  let groundUp = new THREE.Vector3(0, 1, 0);
  let whiteMat;
  let smokeGeometry;
  let sparkGeometry;
  let skidGeometry;
  let flameGeometry;
  let confettiGeometry;
  let sphereGeometry;
  let boxGeometry;
  let lineGeometry;
  let flameMaterial;
  let confettiMaterials = [];
  let particleClock = 0;
  let sceneReady = false;
  let raceStarted = false;
  let requestedShot = '';
  let qualityIndex = 1;
  let lastHudUpdate = 0;
  let overlayTitle = '';
  let overlaySub = '';
  let touchControls = null;

  const roster = window.SolarisKarts.ROSTER;

  function material(color, options) {
    return new THREE.MeshStandardMaterial(Object.assign({
      color,
      roughness: 0.68,
      metalness: 0.08
    }, options || {}));
  }

  function addMesh(parent, geometry, mat, x, y, z) {
    const mesh = new THREE.Mesh(geometry, mat);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  }

  let glowTexture = null;

  function addSprite(parent, color, size, x, y, z, opacity) {
    if (!glowTexture) {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 64;
      const ctx = canvas.getContext('2d');
      const gradient = ctx.createRadialGradient(32, 32, 2, 32, 32, 32);
      gradient.addColorStop(0, 'rgba(255,255,255,1)');
      gradient.addColorStop(0.35, 'rgba(255,255,255,0.85)');
      gradient.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, 64, 64);
      glowTexture = new THREE.CanvasTexture(canvas);
    }
    const mat = new THREE.SpriteMaterial({
      map: glowTexture,
      color,
      transparent: true,
      opacity: opacity === undefined ? 0.8 : opacity,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    const sprite = new THREE.Sprite(mat);
    sprite.position.set(x, y, z);
    sprite.scale.set(size, size, size);
    parent.add(sprite);
    return sprite;
  }

  function createParticlePool(kind, count, geometry, makeMaterial) {
    const pool = pools[kind];
    for (let i = 0; i < count; i += 1) {
      const obj = new THREE.Mesh(geometry, makeMaterial(i));
      obj.visible = false;
      obj.userData.life = 0;
      obj.userData.maxLife = 1;
      obj.userData.velocity = new THREE.Vector3();
      obj.userData.baseScale = 1;
      scene.add(obj);
      pool.push(obj);
    }
  }

  function initPools() {
    smokeGeometry = new THREE.SphereGeometry(0.18, 7, 6);
    sparkGeometry = new THREE.TetrahedronGeometry(0.075, 0);
    skidGeometry = new THREE.PlaneGeometry(0.28, 1.05);
    flameGeometry = new THREE.ConeGeometry(0.16, 0.58, 6);
    confettiGeometry = new THREE.PlaneGeometry(0.17, 0.24);
    sphereGeometry = new THREE.SphereGeometry(1, 10, 8);
    boxGeometry = new THREE.BoxGeometry(1, 1, 1);
    lineGeometry = new THREE.PlaneGeometry(0.035, 1.6);
    whiteMat = material(0xffffff, { roughness: 0.82 });
    flameMaterial = new THREE.MeshBasicMaterial({
      color: 0xffbf45,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    confettiMaterials = [
      material(0xff574d, { side: THREE.DoubleSide, roughness: 0.8 }),
      material(0xffcf45, { side: THREE.DoubleSide, roughness: 0.8 }),
      material(0x42d5ee, { side: THREE.DoubleSide, roughness: 0.8 }),
      material(0x8b68f5, { side: THREE.DoubleSide, roughness: 0.8 }),
      material(0x63dc83, { side: THREE.DoubleSide, roughness: 0.8 })
    ];

    const smokeCount = quality === 'Low' ? 52 : quality === 'Medium' ? 96 : 150;
    createParticlePool('smoke', smokeCount, smokeGeometry, () =>
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.5,
        roughness: 1,
        depthWrite: false
      })
    );
    createParticlePool('sparks', quality === 'Low' ? 26 : 60, sparkGeometry, (i) =>
      new THREE.MeshBasicMaterial({
        color: i % 2 ? 0xffd04b : 0xff8b36,
        transparent: true,
        opacity: 0.95,
        depthWrite: false,
        blending: THREE.AdditiveBlending
      })
    );
    createParticlePool('skid', 84, skidGeometry, () =>
      new THREE.MeshBasicMaterial({
        color: 0x171b22,
        transparent: true,
        opacity: 0.54,
        depthWrite: false,
        side: THREE.DoubleSide
      })
    );
    createParticlePool('flames', 24, flameGeometry, () => flameMaterial.clone());
    createParticlePool('confetti', 110, confettiGeometry, (i) => confettiMaterials[i % confettiMaterials.length]);
    for (let i = 0; i < 12; i += 1) {
      const hazard = new THREE.Mesh(
        new THREE.TorusGeometry(0.33, 0.1, 7, 12),
        material(0xff6a44, { emissive: 0x661e13, emissiveIntensity: 0.6 })
      );
      hazard.rotation.x = Math.PI / 2;
      hazard.visible = false;
      hazard.userData.life = 0;
      hazard.userData.owner = -1;
      scene.add(hazard);
      pools.hazards.push(hazard);
    }
  }

  function nextParticle(kind) {
    const pool = pools[kind];
    for (let i = 0; i < pool.length; i += 1) {
      const p = pool[i];
      if (!p.visible || p.userData.life <= 0) return p;
    }
    return pool.length ? pool[(Math.random() * pool.length) | 0] : null;
  }

  function emitSmoke(racer, amount) {
    const count = quality === 'Low' ? Math.max(1, Math.ceil(amount * 0.45)) : amount;
    const point = world.pointAt(racer.u);
    for (let i = 0; i < count; i += 1) {
      const p = nextParticle('smoke');
      if (!p) return;
      const side = (Math.random() - 0.5) * 0.85;
      const back = -1.15 - Math.random() * 0.42;
      tmpV.copy(point.side).multiplyScalar(racer.lane * (world.width / 2 - 1.2) + side);
      tmpV2.copy(point.pos).add(tmpV).addScaledVector(point.tan, back);
      p.position.copy(tmpV2);
      p.position.y += 0.25 + Math.random() * 0.28;
      p.scale.setScalar(0.55 + Math.random() * 0.4);
      p.userData.baseScale = p.scale.x;
      p.userData.life = 0.55 + Math.random() * 0.35;
      p.userData.maxLife = p.userData.life;
      p.userData.velocity.set((Math.random() - 0.5) * 0.45, 0.5 + Math.random() * 0.5, (Math.random() - 0.5) * 0.45);
      p.material.color.setHex(racer.data.smokeColor);
      p.material.opacity = 0.5;
      p.visible = true;
    }
  }

  function emitSparks(racer) {
    if (quality === 'Low' || Math.random() > 0.52) return;
    const p = nextParticle('sparks');
    if (!p) return;
    const point = world.pointAt(racer.u);
    tmpV.copy(point.pos).addScaledVector(point.side, racer.lane * (world.width / 2 - 1.2));
    tmpV.addScaledVector(point.tan, -0.55);
    tmpV.y += 0.14;
    p.position.copy(tmpV);
    p.scale.setScalar(0.55 + Math.random() * 0.4);
    p.userData.life = 0.15 + Math.random() * 0.12;
    p.userData.maxLife = p.userData.life;
    p.userData.velocity.set((Math.random() - 0.5) * 2, 0.4 + Math.random() * 1.5, (Math.random() - 0.5) * 2);
    p.material.opacity = 0.95;
    p.visible = true;
  }

  function addSkid(racer) {
    const p = nextParticle('skid');
    if (!p) return;
    const point = world.pointAt(racer.u);
    tmpV.copy(point.pos).addScaledVector(point.side, racer.lane * (world.width / 2 - 1.2));
    tmpV.y += 0.035;
    p.position.copy(tmpV);
    p.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), point.tan);
    p.rotation.z += racer.driftYaw * 0.5;
    p.scale.set(0.34, 0.9, 1);
    p.userData.life = 12;
    p.userData.maxLife = 12;
    p.material.opacity = 0.48;
    p.visible = true;
  }

  function emitFlame(racer, tier) {
    const p = nextParticle('flames');
    if (!p) return;
    const point = world.pointAt(racer.u);
    tmpV.copy(point.pos).addScaledVector(point.side, racer.lane * (world.width / 2 - 1.2));
    tmpV.addScaledVector(point.tan, -0.85);
    tmpV.y += 0.38;
    p.position.copy(tmpV);
    p.quaternion.setFromUnitVectors(groundUp, point.tan.clone().negate());
    const color = tier >= 3 ? COLORS.gold : tier === 2 ? COLORS.purple : COLORS.blue;
    p.material.color.setHex(color);
    p.material.opacity = 0.75 + Math.random() * 0.2;
    p.scale.set(0.65 + Math.random() * 0.35, 1.3 + Math.random() * 0.6, 0.65);
    p.userData.life = 0.12;
    p.userData.maxLife = 0.12;
    p.userData.velocity.set(0, 0, 0);
    p.visible = true;
  }

  function createRacer(index) {
    const kart = window.SolarisKarts.buildKart(index);
    scene.add(kart);
    const r = {
      index,
      kart,
      data: kart.userData,
      u: mod1(START_U - index * 0.009),
      lane: index === 0 ? 0 : ((index % 2) ? -0.28 : 0.28),
      laneVelocity: 0,
      speed: 0,
      lap: 0,
      finished: false,
      finishedAt: Infinity,
      driftCharge: 0,
      driftTier: 0,
      boostTier: 0,
      boostTime: 0,
      charging: false,
      driftYaw: 0,
      steer: 0,
      targetLane: 0,
      skill: 0.91 + index * 0.012,
      aiTimer: 0,
      aiItemTimer: 5 + index * 1.2,
      brake: false,
      shield: false,
      flameTime: 0,
      smokeTimer: 0,
      wheelSpin: 0,
      total: 0,
      previousU: mod1(START_U - index * 0.009),
      body: kart.userData.body,
      wheels: kart.userData.wheels || [],
      brakeMats: kart.userData.brakeMats || [],
      glowMats: kart.userData.glowMats || [],
      sparkSprites: kart.userData.sparkSprites || []
    };
    kart.userData.racerIndex = index;
    racers.push(r);
    return r;
  }

  function setRacerTransform(racer, dt) {
    const point = world.pointAt(racer.u);
    const lateral = racer.lane * (world.width / 2 - 1.2);
    racer.kart.position.copy(point.pos).addScaledVector(point.side, lateral);
    racer.kart.position.y += 0.07;
    tmpV.copy(point.tan);
    const yaw = racer.driftYaw + racer.steer * 0.08;
    tmpV.applyAxisAngle(groundUp, yaw);
    racer.kart.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), tmpV);
    const lean = -racer.steer * 0.12 - racer.driftYaw * 0.08;
    if (racer.body) {
      racer.body.rotation.z = lerp(racer.body.rotation.z, lean, Math.min(1, dt * 8));
      racer.body.rotation.x = lerp(racer.body.rotation.x, racer.brake ? 0.035 : 0, Math.min(1, dt * 8));
    }
    racer.wheelSpin -= racer.speed * dt * 2.2;
    for (let i = 0; i < racer.wheels.length; i += 1) {
      const wheel = racer.wheels[i];
      if (!wheel) continue;
      if (wheel.userData && wheel.userData.spin) wheel.rotation.x = racer.wheelSpin;
      if (wheel.userData && wheel.userData.steer) wheel.rotation.y = racer.steer * 0.42;
    }
    for (let i = 0; i < racer.brakeMats.length; i += 1) {
      if (racer.brakeMats[i]) racer.brakeMats[i].emissiveIntensity = racer.brake ? 1.8 : 0.35;
    }
    for (let i = 0; i < racer.glowMats.length; i += 1) {
      if (racer.glowMats[i]) racer.glowMats[i].emissiveIntensity = 0.65 + Math.sin(particleClock * 4 + racer.index) * 0.2;
    }
    for (let i = 0; i < racer.sparkSprites.length; i += 1) {
      const sprite = racer.sparkSprites[i];
      if (sprite && sprite.material) sprite.material.opacity = 0.45 + Math.random() * 0.5;
    }
  }

  function applyPlayerInput(racer, dt) {
    const up = keys.ArrowUp || keys.KeyW;
    const down = keys.ArrowDown || keys.KeyS;
    const left = keys.ArrowLeft || keys.KeyA;
    const right = keys.ArrowRight || keys.KeyD;
    const steerInput = (right ? 1 : 0) - (left ? 1 : 0);
    const drifting = (keys.ShiftLeft || keys.ShiftRight) && Math.abs(steerInput) > 0 && racer.speed > 7;
    const accel = autoMode === 'win' ? 1 : autoMode === 'lose' ? 0.46 : up ? 1 : 0;
    const brake = autoMode ? autoMode === 'lose' : down;
    racer.brake = !!brake && racer.speed > 2;
    const maxSpeed = autoMode === 'lose' ? 15 : 33;
    const acceleration = accel ? 15.8 : -5.8;
    racer.speed += acceleration * dt;
    if (racer.brake) racer.speed -= 20 * dt;
    if (!accel && !racer.brake) racer.speed -= 1.1 * dt;
    racer.speed = clamp(racer.speed, 0, maxSpeed + (racer.boostTier ? 9 : 0) + (turboTime > 0 ? 9 : 0));

    const speedFactor = 0.25 + racer.speed / 33;
    racer.steer = lerp(racer.steer, steerInput, Math.min(1, dt * 7));
    racer.laneVelocity += steerInput * speedFactor * (drifting ? 2.45 : 1.65) * dt;
    racer.laneVelocity *= Math.pow(drifting ? 0.89 : 0.79, dt * 60);
    racer.lane += racer.laneVelocity * dt;
    racer.lane = clamp(racer.lane, -1.1, 1.1);

    if (Math.abs(racer.lane) > 0.94) {
      racer.speed = Math.max(0, racer.speed - 13 * dt);
      racer.laneVelocity *= 0.68;
    }
    racer.charging = !!drifting;
    if (drifting) {
      racer.driftYaw = lerp(racer.driftYaw, steerInput * 0.28, Math.min(1, dt * 5));
      racer.driftCharge = clamp(racer.driftCharge + dt / 1.6, 0, 1);
      racer.driftTier = racer.driftCharge >= 0.95 ? 3 : racer.driftCharge >= 0.66 ? 2 : racer.driftCharge >= 0.33 ? 1 : 0;
      racer.smokeTimer -= dt;
      if (racer.smokeTimer <= 0) {
        emitSmoke(racer, 3);
        racer.smokeTimer = 0.055;
      }
      emitSparks(racer);
      addSkid(racer);
      if (audio && racer.index === 0) audio.drift(true);
    } else {
      racer.driftYaw = lerp(racer.driftYaw, 0, Math.min(1, dt * 3));
      if (racer.driftCharge >= 0.33) {
        racer.boostTier = racer.driftCharge >= 0.95 ? 3 : racer.driftCharge >= 0.66 ? 2 : 1;
        racer.boostTime = racer.boostTier === 3 ? 2.5 : racer.boostTier === 2 ? 2.05 : 1.55;
        racer.flameTime = racer.boostTime;
        cameraShake = Math.max(cameraShake, racer.boostTier * 0.035);
        if (audio) audio.boost(racer.boostTier);
        hud.banner(
          racer.boostTier === 3 ? 'GOLD BOOST' : racer.boostTier === 2 ? 'PURPLE BOOST' : 'BLUE BOOST',
          racer.boostTier === 3 ? COLORS.gold : racer.boostTier === 2 ? COLORS.purple : COLORS.blue,
          850
        );
      }
      racer.driftCharge = 0;
      racer.driftTier = 0;
      if (audio) audio.drift(false);
    }

    if (racer.boostTime > 0) racer.boostTime -= dt;
    else racer.boostTier = 0;
    if (racer.flameTime > 0) {
      racer.flameTime -= dt;
      if (Math.random() < 0.7) emitFlame(racer, racer.boostTier || 1);
    }

    const base = (racer.speed / world.length) * dt;
    racer.u = mod1(racer.u + base);
    racer.total += base * TAU;
  }

  function updateAI(racer, dt) {
    const playerProgress = player.total;
    const gap = playerProgress - racer.total;
    let rubber = clamp(1 + gap * 0.12, 0.82, 1.14);
    if (autoMode === 'win') rubber = 0.75;
    if (autoMode === 'lose') rubber = 1.22;
    const target = (24 + racer.skill * 7.2) * rubber;
    racer.speed = lerp(racer.speed, target, Math.min(1, dt * 0.9));
    racer.aiTimer -= dt;
    if (racer.aiTimer <= 0) {
      racer.aiTimer = 1.2 + Math.random() * 2.5;
      racer.targetLane = clamp(racer.targetLane + (Math.random() - 0.5) * 1.1, -0.72, 0.72);
    }
    racer.lane = lerp(racer.lane, racer.targetLane, Math.min(1, dt * 0.5));
    racer.steer = clamp((racer.targetLane - racer.lane) * 2, -1, 1);
    const occasionalDrift = Math.sin(raceTime * 0.72 + racer.index * 2.1) > 0.91 && racer.speed > 20;
    racer.charging = occasionalDrift;
    if (occasionalDrift) {
      racer.driftCharge = clamp(racer.driftCharge + dt * 0.6, 0, 1);
      racer.driftTier = racer.driftCharge > 0.95 ? 3 : racer.driftCharge > 0.66 ? 2 : racer.driftCharge > 0.33 ? 1 : 0;
      racer.driftYaw = racer.steer * 0.2;
      racer.smokeTimer -= dt;
      if (racer.smokeTimer <= 0) {
        emitSmoke(racer, 2);
        racer.smokeTimer = 0.09;
      }
    } else {
      racer.driftYaw = lerp(racer.driftYaw, 0, dt * 2);
      racer.driftCharge = 0;
      racer.driftTier = 0;
    }
    racer.aiItemTimer -= dt;
    if (racer.aiItemTimer < 0) {
      racer.aiItemTimer = 9 + Math.random() * 8;
      racer.speed = Math.min(38, racer.speed + 3.8);
    }
    const base = (racer.speed / world.length) * dt;
    racer.u = mod1(racer.u + base);
    racer.total += base * TAU;
  }

  function separateKarts(dt) {
    for (let i = 0; i < racers.length; i += 1) {
      const a = racers[i];
      for (let j = i + 1; j < racers.length; j += 1) {
        const b = racers[j];
        let du = a.u - b.u;
        if (du > 0.5) du -= 1;
        if (du < -0.5) du += 1;
        if (Math.abs(du) > 0.012) continue;
        const dl = a.lane - b.lane;
        if (Math.abs(dl) > 0.31) continue;
        const sign = dl === 0 ? (i < j ? -1 : 1) : Math.sign(dl);
        a.lane = clamp(a.lane + sign * dt * 0.28, -1.05, 1.05);
        b.lane = clamp(b.lane - sign * dt * 0.28, -1.05, 1.05);
        a.speed = Math.max(0, a.speed - 1.2 * dt);
        b.speed = Math.max(0, b.speed - 1.2 * dt);
      }
    }
  }

  function updateItems(dt) {
    const boxes = world.itemBoxes || [];
    for (let i = 0; i < boxes.length; i += 1) {
      const box = boxes[i];
      if (!box.active) {
        box.respawn -= dt;
        if (box.respawn <= 0) {
          box.active = true;
          box.mesh.visible = true;
        }
        continue;
      }
      let du = Math.abs(player.u - box.u);
      du = Math.min(du, 1 - du);
      if (du < 0.012 && Math.abs(player.lane - box.lane) < 0.36) {
        const items = ['seeker', 'turbo', 'slick', 'shield'];
        playerItem = items[(Math.random() * items.length) | 0];
        box.active = false;
        box.respawn = 8;
        box.mesh.visible = false;
        if (audio) audio.item();
      }
    }
    for (let i = 0; i < pools.hazards.length; i += 1) {
      const h = pools.hazards[i];
      if (!h.visible) continue;
      h.userData.life -= dt;
      if (h.userData.life <= 0) {
        h.visible = false;
        continue;
      }
      h.rotation.z += dt * 1.5;
      for (let j = 1; j < racers.length; j += 1) {
        const r = racers[j];
        let du = Math.abs(r.u - h.userData.u);
        du = Math.min(du, 1 - du);
        if (du < 0.009 && Math.abs(r.lane - h.userData.lane) < 0.4) {
          r.speed *= 0.75;
          h.visible = false;
          break;
        }
      }
    }
  }

  function useItem() {
    if (!playerItem) return;
    if (audio) audio.item();
    if (playerItem === 'turbo') {
      turboTime = 3.4;
      player.speed = Math.min(43, player.speed + 8);
      player.boostTier = 2;
      player.boostTime = 3.4;
      player.flameTime = 3.4;
      hud.banner('TURBO', 0x58dfff, 900);
      if (audio) audio.boost(2);
    } else if (playerItem === 'shield') {
      shieldTime = 6;
      player.shield = true;
      hud.banner('SHIELD', 0x74e8ff, 900);
    } else if (playerItem === 'slick') {
      for (let i = 0; i < pools.hazards.length; i += 1) {
        if (pools.hazards[i].visible) continue;
        const h = pools.hazards[i];
        h.visible = true;
        h.userData.life = 12;
        h.userData.u = mod1(player.u - 0.009);
        h.userData.lane = player.lane;
        const pt = world.pointAt(h.userData.u);
        h.position.copy(pt.pos).addScaledVector(pt.side, h.userData.lane * (world.width / 2 - 1.2));
        h.position.y += 0.22;
        break;
      }
      hud.banner('SLICK DROP', 0xff8a64, 900);
    } else if (playerItem === 'seeker') {
      let target = null;
      let best = Infinity;
      for (let i = 1; i < racers.length; i += 1) {
        const r = racers[i];
        const d = mod1(r.u - player.u);
        if (d > 0.5) continue;
        if (d < best) {
          best = d;
          target = r;
        }
      }
      if (target) {
        target.speed *= 0.73;
        target.speed = Math.max(8, target.speed);
        hitFlash = 0.35;
      }
      hud.banner('SEEKER', 0xffb3e6, 900);
    }
    playerItem = '';
  }

  function updateParticles(dt) {
    particleClock += dt;
    const smoke = pools.smoke;
    for (let i = 0; i < smoke.length; i += 1) {
      const p = smoke[i];
      if (!p.visible) continue;
      p.userData.life -= dt;
      if (p.userData.life <= 0) {
        p.visible = false;
        continue;
      }
      p.position.x += p.userData.velocity.x * dt;
      p.position.y += p.userData.velocity.y * dt;
      p.position.z += p.userData.velocity.z * dt;
      const t = 1 - p.userData.life / p.userData.maxLife;
      const s = p.userData.baseScale * (1 + t * 1.4);
      p.scale.set(s, s, s);
      p.material.opacity = 0.36 * (1 - t);
    }
    const sparks = pools.sparks;
    for (let i = 0; i < sparks.length; i += 1) {
      const p = sparks[i];
      if (!p.visible) continue;
      p.userData.life -= dt;
      if (p.userData.life <= 0) {
        p.visible = false;
        continue;
      }
      p.position.addScaledVector(p.userData.velocity, dt);
      p.userData.velocity.y -= 4 * dt;
      p.material.opacity = p.userData.life / p.userData.maxLife;
    }
    const skids = pools.skid;
    for (let i = 0; i < skids.length; i += 1) {
      const p = skids[i];
      if (p.visible && p.userData.life < 11.6) {
        p.userData.life -= dt;
        p.material.opacity = Math.min(0.48, p.userData.life / p.userData.maxLife * 0.48);
        if (p.userData.life <= 0) p.visible = false;
      }
    }
    const flames = pools.flames;
    for (let i = 0; i < flames.length; i += 1) {
      const p = flames[i];
      if (!p.visible) continue;
      p.userData.life -= dt;
      if (p.userData.life <= 0) p.visible = false;
    }
    if (turboTime > 0) turboTime -= dt;
    if (shieldTime > 0) {
      shieldTime -= dt;
      if (shieldTime <= 0) player.shield = false;
    }
    hitFlash = Math.max(0, hitFlash - dt);
  }

  function updateProgress() {
    const total = [];
    for (let i = 0; i < racers.length; i += 1) {
      const r = racers[i];
      r.lap = Math.floor(r.total / TAU);
      total.push(r);
      if (!r.finished && r.total >= TOTAL_LAPS * TAU) {
        r.finished = true;
        r.finishedAt = raceTime;
      }
    }
    total.sort((a, b) => b.total - a.total || a.finishedAt - b.finishedAt);
    for (let i = 0; i < total.length; i += 1) total[i].position = i + 1;
    if (player.finished && stage === 'racing') finishRace();
  }

  function finishRace() {
    stage = 'finish';
    winner = player.position === 1;
    finishTime = raceTime;
    if (finishTime < bestTime) bestTime = finishTime;
    const title = winner ? 'CHAMPION' : 'FINISH';
    const sub = winner ? 'SUNSPIRE CUP CLAIMED' : 'SOLARIS SKYLINE GP';
    hud.finish(player.position, title, sub);
    if (audio) audio.finish(winner);
    spawnConfetti();
    if (autoMode) {
      window.__raceResult = { position: player.position, mode: autoMode };
      document.title = 'SOLARIS_RESULT ' + player.position;
      console.log('SOLARIS_RESULT ' + JSON.stringify(window.__raceResult));
    }
  }

  function spawnConfetti() {
    const center = player.kart.position;
    for (let i = 0; i < pools.confetti.length; i += 1) {
      const p = pools.confetti[i];
      p.visible = true;
      p.position.set(
        center.x + (Math.random() - 0.5) * 22,
        center.y + 5 + Math.random() * 11,
        center.z + (Math.random() - 0.5) * 22
      );
      p.rotation.set(Math.random() * TAU, Math.random() * TAU, Math.random() * TAU);
      p.scale.setScalar(0.55 + Math.random() * 0.4);
      p.userData.life = 4 + Math.random() * 2;
      p.userData.maxLife = p.userData.life;
      p.userData.velocity.set((Math.random() - 0.5) * 2, -1 - Math.random() * 2, (Math.random() - 0.5) * 2);
    }
  }

  function updateConfetti(dt) {
    const pool = pools.confetti;
    for (let i = 0; i < pool.length; i += 1) {
      const p = pool[i];
      if (!p.visible) continue;
      p.userData.life -= dt;
      if (p.userData.life <= 0) {
        p.visible = false;
        continue;
      }
      p.position.addScaledVector(p.userData.velocity, dt);
      p.userData.velocity.y -= 1.1 * dt;
      p.rotation.x += dt * 3.5;
      p.rotation.y += dt * 2.2;
    }
  }

  function getGapText() {
    const duchess = racers[1];
    const difference = duchess.total - player.total;
    const seconds = Math.abs(difference) * world.length / Math.max(5, player.speed);
    return (difference >= 0 ? 'TO DUCHESS ' : 'AHEAD OF DUCHESS ') + seconds.toFixed(1) + 's';
  }

  function updateHud(now) {
    if (now - lastHudUpdate < 75) return;
    lastHudUpdate = now;
    const mins = Math.floor(raceTime / 60);
    const secs = raceTime - mins * 60;
    const state = {
      lap: Math.min(TOTAL_LAPS, Math.floor(player.total / TAU) + 1),
      totalLaps: TOTAL_LAPS,
      time: mins + ':' + secs.toFixed(2).padStart(5, '0'),
      best: Number.isFinite(bestTime) ? bestTime.toFixed(2) : '--',
      position: player.position || 8,
      gapText: getGapText(),
      speedKmh: Math.round(player.speed * 5.9),
      driftCharge: player.driftCharge,
      driftTier: player.driftTier,
      boostTier: player.boostTier,
      item: playerItem,
      charging: player.charging
    };
    hud.update(state);
    hud.rival(roster[1].name, Math.abs(racers[1].total - player.total) * world.length / Math.max(5, player.speed), racers[1].position || 2);
    const points = world.minimapPoints || [];
    const minimapRacers = racers.map((r) => ({ u: r.u, lane: r.lane, position: r.position || 8 }));
    hud.minimap(points, minimapRacers);
  }

  function updateCamera(dt) {
    if (stage === 'title') {
      const center = world.pointAt(0.02).pos;
      const pt = world.pointAt(0.02);
      cameraDesired.copy(center).addScaledVector(pt.tan, 13.5).addScaledVector(pt.side, 5);
      cameraDesired.y += 3.1;
      lookTarget.copy(center);
      lookTarget.y += 1.0;
      camera.position.lerp(cameraDesired, Math.min(1, dt * 2.2));
      camera.lookAt(lookTarget);
      return;
    }
    if (stage === 'finish') {
      const pt = world.pointAt(player.u);
      cameraDesired.copy(player.kart.position)
        .addScaledVector(pt.tan, 9)
        .addScaledVector(pt.side, 8);
      cameraDesired.y += 3.5;
      lookTarget.copy(player.kart.position)
        .addScaledVector(pt.side, -1.5);
      lookTarget.y += 1;
      camera.position.lerp(cameraDesired, Math.min(1, dt * 8));
      camera.lookAt(lookTarget);
      return;
    }
    if (stage === 'grid' || stage === 'countdown') {
      const pt = world.pointAt(player.u);
      cameraDesired.copy(player.kart.position).addScaledVector(pt.tan, -13);
      cameraDesired.y += 6.5;
      lookTarget.copy(player.kart.position).addScaledVector(pt.tan, 6);
      lookTarget.y += 1.2;
    } else {
      const pt = world.pointAt(player.u);
      cameraDesired.copy(player.kart.position).addScaledVector(pt.tan, -9.5);
      cameraDesired.addScaledVector(pt.side, -player.steer * 1.6);
      cameraDesired.y += 4.6;
      lookTarget.copy(player.kart.position).addScaledVector(pt.tan, 7.5);
      lookTarget.y += 1.3;
    }
    const shake = cameraShake;
    if (shake > 0) {
      cameraDesired.x += (Math.random() - 0.5) * shake;
      cameraDesired.y += (Math.random() - 0.5) * shake;
      cameraDesired.z += (Math.random() - 0.5) * shake;
      cameraShake = Math.max(0, cameraShake - dt * 0.12);
    }
    camera.position.lerp(cameraDesired, Math.min(1, dt * 3.2));
    camera.lookAt(lookTarget);
    const targetFov = player.boostTier || turboTime > 0 ? 68 : 57;
    cameraFov = lerp(cameraFov, targetFov, Math.min(1, dt * 2.4));
    camera.fov = cameraFov;
    camera.updateProjectionMatrix();
  }

  function updateWorld(dt) {
    if (world.update) world.update(dt, raceTime);
    updateParticles(dt);
    updateConfetti(dt);
  }

  function updateRace(dt) {
    if (stage === 'title' || stage === 'finish' || stage === 'paused') {
      updateWorld(dt);
      return;
    }
    if (requestedShot) {
      updateWorld(dt);
      if (requestedShot === 'drift') {
        driftShotElapsed += dt;
        if (driftShotElapsed >= 0.12) {
          driftShotElapsed %= 0.12;
          emitSmoke(player, 7);
          emitSparks(player);
        }
      }
      if (requestedShot === 'drift' || requestedShot === 'grid') {
        lastHudUpdate = 0;
        updateHud(performance.now());
      }
      return;
    }
    if (stage === 'grid') {
      countdownTime += dt;
      if (countdownTime > 1.15) {
        countdownTime = 0;
        countdownValue = countdownValue === null ? 3 : countdownValue - 1;
        if (countdownValue === 0) {
          countdownValue = 'GO';
          stage = 'countdown';
          if (audio) audio.countdown(true);
        } else if (countdownValue < 0) {
          countdownValue = null;
          stage = 'racing';
          raceStarted = true;
          hud.countdown(null);
          if (audio) audio.countdown(false);
        } else {
          hud.countdown(countdownValue);
          if (audio) audio.countdown(false);
        }
      }
      racers.forEach((r) => setRacerTransform(r, dt));
      updateWorld(dt);
      return;
    }
    if (stage === 'countdown') {
      countdownTime += dt;
      if (countdownTime > 0.75) {
        stage = 'racing';
        countdownValue = null;
        hud.countdown(null);
        raceStarted = true;
      }
      updateWorld(dt);
      return;
    }
    if (stage !== 'racing') return;

    const scale = autoMode ? autoTimeScale : 1;
    const scaledDt = dt * scale;
    raceTime += scaledDt;
    applyPlayerInput(player, scaledDt);
    for (let i = 1; i < racers.length; i += 1) updateAI(racers[i], scaledDt);
    separateKarts(scaledDt);
    updateItems(scaledDt);
    updateProgress();
    for (let i = 0; i < racers.length; i += 1) setRacerTransform(racers[i], scaledDt);
    if (audio) audio.engine(player.speed / 40, player.charging || player.boostTier > 0);
    updateWorld(scaledDt);
    updateHud(performance.now());
    if (autoMode) autoElapsed += dt;
  }

  function renderLoop(now) {
    frameHandle = requestAnimationFrame(renderLoop);
    if (!sceneReady) return;
    if (!lastFrameTime) lastFrameTime = now;
    const dt = Math.min(autoMode ? 0.2 : 0.05, (now - lastFrameTime) / 1000);
    lastFrameTime = now;
    if (!paused) updateRace(dt);
    updateCamera(dt);
    renderer.render(scene, camera);
    if (fpsMode) measureFps(now);
  }

  function measureFps(now) {
    if (!fpsStart) {
      fpsStart = now;
      fpsLast = now;
    }
    if (now - fpsStart < 1000) {
      fpsLast = now;
      return;
    }
    if (fpsLast) {
      const instant = 1000 / Math.max(1, now - fpsLast);
      fpsMin = Math.min(fpsMin, instant);
      fpsMax = Math.max(fpsMax, instant);
      fpsSum += instant;
      fpsSamples += 1;
    }
    fpsLast = now;
    fpsFrames += 1;
    if (now - fpsStart >= 6000) {
      const result = {
        avg: fpsSamples ? Math.round(fpsSum / fpsSamples) : 0,
        min: Number.isFinite(fpsMin) ? Math.round(fpsMin) : 0,
        frames: fpsFrames,
        quality: 'Medium'
      };
      window.__fpsResult = result;
      console.log('FPS_RESULT ' + JSON.stringify(result));
      document.title = 'FPS_RESULT ' + result.avg;
      fpsMode = false;
    }
  }

  function setQuality(next) {
    quality = next;
    qualityIndex = next === 'Low' ? 0 : next === 'High' ? 2 : 1;
    if (world.setQuality) world.setQuality(quality, renderer, scene);
    hud.qualityLabel(quality);
    const ratio = quality === 'Low' ? 1 : quality === 'Medium' ? Math.min(window.devicePixelRatio || 1, 1.25) : Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(ratio);
    renderer.shadowMap.enabled = quality !== 'Low';
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(window.innerWidth, window.innerHeight);
    for (let i = 0; i < pools.smoke.length; i += 1) {
      if (quality === 'Low' && i > 50) pools.smoke[i].visible = false;
    }
  }

  function toggleQuality() {
    qualityIndex = (qualityIndex + 1) % 3;
    setQuality(['Low', 'Medium', 'High'][qualityIndex]);
  }

  function startRace() {
    if (stage !== 'title') return;
    titleMode = false;
    hud.setTitle(false);
    hud.setHud(true);
    stage = 'grid';
    countdownValue = null;
    countdownTime = 0;
    raceTime = 0;
    racers.forEach((r, i) => {
      r.u = mod1(START_U - i * 0.009);
      r.total = 0;
      r.speed = 0;
      r.lap = 0;
      r.finished = false;
      r.position = 8 - i;
      r.lane = i % 2 ? -0.28 : 0.28;
    });
    player.lane = 0;
    hud.countdown(3);
    if (audio) audio.init();
  }

  function restartRace() {
    playerItem = '';
    turboTime = 0;
    shieldTime = 0;
    winner = false;
    window.__raceResult = undefined;
    if (stage === 'title') {
      startRace();
      return;
    }
    stage = 'grid';
    raceTime = 0;
    countdownTime = 0;
    countdownValue = 3;
    racers.forEach((r, i) => {
      r.u = mod1(START_U - i * 0.009);
      r.total = 0;
      r.speed = 0;
      r.lane = i === 0 ? 0 : (i % 2 ? -0.28 : 0.28);
      r.finished = false;
      r.position = 8 - i;
      r.driftCharge = 0;
      r.boostTier = 0;
    });
    hud.finish(null, '', '');
    hud.setHud(true);
    hud.countdown(3);
  }

  function togglePause() {
    if (stage !== 'racing' && stage !== 'countdown' && stage !== 'grid') return;
    paused = !paused;
    if (paused) stage = 'paused';
    else stage = 'racing';
    hud.pause(paused);
  }

  function onKeyDown(event) {
    const code = event.code || event.key;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) event.preventDefault();
    keys[code] = true;
    if (event.repeat) return;
    if (code === 'KeyP') togglePause();
    else if (code === 'KeyR') restartRace();
    else if (code === 'KeyQ') toggleQuality();
    else if (code === 'Space' && stage === 'racing') useItem();
    else if ((code === 'Enter' || code === 'Space') && stage === 'title') startRace();
  }

  function onKeyUp(event) {
    keys[event.code || event.key] = false;
  }

  function buildTouchControls() {
    if (!('ontouchstart' in window)) return;
    const root = document.createElement('div');
    root.className = 'solaris-touch-controls';
    root.innerHTML = '<button data-key="ArrowLeft" aria-label="Steer left">◀</button><button data-key="ArrowRight" aria-label="Steer right">▶</button><button data-key="ShiftLeft" aria-label="Drift">DRIFT</button><button data-key="Space" aria-label="Use item">ITEM</button><button data-key="ArrowUp" aria-label="Accelerate">▲</button>';
    document.body.appendChild(root);
    touchControls = root;
    root.addEventListener('pointerdown', (event) => {
      const button = event.target.closest('[data-key]');
      if (!button) return;
      event.preventDefault();
      const key = button.dataset.key;
      keys[key] = true;
      button.setPointerCapture(event.pointerId);
      if (key === 'Space' && stage === 'racing') useItem();
    });
    root.addEventListener('pointerup', (event) => {
      const button = event.target.closest('[data-key]');
      if (button) keys[button.dataset.key] = false;
    });
    root.addEventListener('pointercancel', () => {
      keys.ArrowLeft = false;
      keys.ArrowRight = false;
      keys.ShiftLeft = false;
      keys.Space = false;
      keys.ArrowUp = false;
    });
  }

  function positionLineup() {
    stage = 'title';
    titleMode = true;
    hud.setTitle(true);
    hud.setHud(false);
    const base = world.pointAt(0.02);
    const rowWidth = 13.4;
    for (let i = 0; i < racers.length; i += 1) {
      const r = racers[i];
      const offset = (i - 3.5) * (rowWidth / 7);
      r.u = 0.02;
      r.total = 0;
      r.lane = offset / (world.width / 2 - 1.2);
      r.speed = 0;
      r.steer = 0;
      r.driftYaw = -0.23;
      r.kart.position.copy(base.pos).addScaledVector(base.side, offset);
      r.kart.position.y += 0.08;
      const heading = base.tan.clone().addScaledVector(base.side, 0.22);
      r.kart.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), heading);
    }

    if (camera) {
      cameraDesired.copy(base.pos).addScaledVector(base.tan, 13.5).addScaledVector(base.side, 5);
      cameraDesired.y += 3.1;
      camera.position.copy(cameraDesired);
    }
  }

  function positionGrid() {
    stage = 'grid';
    hud.setTitle(false);
    hud.setHud(true);
    const gridOrder = [1, 2, 3, 4, 5, 6, 7, 0];
    for (let slot = 0; slot < gridOrder.length; slot += 1) {
      const r = racers[gridOrder[slot]];
      const row = Math.floor(slot / 2);
      r.u = mod1(START_U - row * 0.012);
      r.total = (7 - slot) * 0.002;
      r.lane = slot % 2 ? -0.46 : 0.46;
      r.speed = 0;
      r.steer = 0;
      r.driftYaw = 0;
      r.position = slot + 1;
      setRacerTransform(r, r.u);
    }
    player.lane = -0.46;
    if (camera) {
      const pt = world.pointAt(player.u);
      camera.position.copy(player.kart.position)
        .addScaledVector(pt.tan, -13);
      camera.position.y += 6.5;
      lookTarget.copy(player.kart.position)
        .addScaledVector(pt.tan, 6);
      lookTarget.y += 1.2;
      camera.lookAt(lookTarget);
    }
    hud.update();
    lastHudUpdate = 0;
    countdownValue = null;
    hud.countdown(3);
  }

  function stageDrift() {
    stage = 'racing';
    hud.setTitle(false);
    hud.setHud(true);
    raceTime = 34;
    for (let i = 0; i < racers.length; i += 1) {
      const r = racers[i];
      r.total = TAU + (i === 0 ? 0.43 : i === 1 ? 0.48 : i === 2 ? 0.455 : 0.39 - i * 0.012);
      r.u = mod1(r.total / TAU);
      r.speed = i === 0 ? 21.7 : 24 + (7 - i) * 0.25;
      r.position = i === 0 ? 3 : i === 1 ? 1 : i === 2 ? 2 : i + 1;
      r.lap = 1;
      r.lane = i === 0 ? 0.42 : (i % 2 ? -0.45 : 0.35);
      r.charging = i === 0;
      r.driftCharge = i === 0 ? 0.97 : 0;
      r.driftTier = i === 0 ? 3 : 0;
      r.boostTier = 0;
      r.driftYaw = i === 0 ? 0.26 : 0;
      r.steer = i === 0 ? 0.9 : 0;
      setRacerTransform(r, r.u);
    }
    player.total = TAU + 0.43;
    emitSmoke(player, 16);
    emitSparks(player);
    for (let i = 0; i < 7; i += 1) addSkid(player);
    const driftPt = world.pointAt(player.u);
    if (camera) {
      camera.position.copy(player.kart.position)
        .addScaledVector(driftPt.tan, -9.5);
      camera.position.y += 4.6;
      lookTarget.copy(player.kart.position).addScaledVector(driftPt.tan, 7.5);
      camera.lookAt(lookTarget);
    }
    lastHudUpdate = 0;
    updateHud(performance.now());
  }

  function stageFinish() {
    stage = 'finish';
    hud.setTitle(false);
    hud.setHud(false);
    player.total = TOTAL_LAPS * TAU;
    player.position = 1;
    player.u = 0.015;
    player.speed = 26;
    player.lane = 0;
    setRacerTransform(player, 0.016);
    for (let i = 1; i < racers.length; i += 1) {
      const r = racers[i];
      r.total = player.total - 0.005 * i;
      r.u = mod1(r.total / TAU);
      r.position = i + 1;
      r.lane = i % 2 ? -0.5 : 0.5;
      r.speed = 0;
      setRacerTransform(r, r.u);
    }
    const finishPt = world.pointAt(player.u);
    if (camera) {
      camera.position.copy(player.kart.position)
        .addScaledVector(finishPt.tan, 9)
        .addScaledVector(finishPt.side, 8);
      camera.position.y += 3.5;
      lookTarget.copy(player.kart.position)
        .addScaledVector(finishPt.side, -1.5);
      lookTarget.y += 1;
      camera.lookAt(lookTarget);
    }
    hud.finish(1, 'CHAMPION', 'SUNSPIRE CUP CLAIMED');
    spawnConfetti();
    winner = true;
  }

  function createSky() {
    const skyGeo = new THREE.SphereGeometry(400, 24, 16);
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      uniforms: {
        topColor: { value: new THREE.Color(0x438cbd) },
        horizonColor: { value: new THREE.Color(0xffb369) },
        bottomColor: { value: new THREE.Color(0x514a74) }
      },
      vertexShader: 'varying vec3 vWorld; void main(){ vec4 p=modelMatrix*vec4(position,1.0); vWorld=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }',
      fragmentShader: 'varying vec3 vWorld; uniform vec3 topColor; uniform vec3 horizonColor; uniform vec3 bottomColor; void main(){ float h=normalize(vWorld).y; vec3 c=mix(bottomColor,horizonColor,smoothstep(-0.22,0.18,h)); c=mix(c,topColor,smoothstep(0.1,0.82,h)); gl_FragColor=vec4(c,1.0); }'
    });
    scene.add(new THREE.Mesh(skyGeo, skyMat));
  }

  function createSun() {
    const sun = new THREE.Mesh(
      new THREE.SphereGeometry(16, 24, 20),
      new THREE.MeshBasicMaterial({ color: 0xffd08b })
    );
    sun.position.set(-95, 48, -240);
    scene.add(sun);
    addSprite(scene, 0xffa45e, 68, -95, 48, -240, 0.14);
  }

  function createTrackDecor() {
    const buildingMats = [
      material(0x56647b), material(0x8a5d68), material(0x43878a),
      material(0x86765f), material(0x596b87), material(0xa05c50)
    ];
    const windowMats = [
      new THREE.MeshBasicMaterial({ color: 0xffd18b }),
      new THREE.MeshBasicMaterial({ color: 0x73d1df })
    ];
    const treeTrunk = material(0x6c463a);
    const treeTop = [
      material(0x47836e), material(0x638b57), material(0x4d7269)
    ];
    const lampMat = material(0x283647, { metalness: 0.5, roughness: 0.42 });
    const lampLight = new THREE.MeshBasicMaterial({ color: 0xffd48a });
    const buildingGeo = new THREE.BoxGeometry(1, 1, 1);
    const windowGeo = new THREE.BoxGeometry(0.42, 0.26, 0.05);
    const trunkGeo = new THREE.CylinderGeometry(0.12, 0.18, 1.1, 6);
    const foliageGeo = new THREE.ConeGeometry(0.8, 1.45, 7);
    const lampPoleGeo = new THREE.CylinderGeometry(0.055, 0.08, 4.2, 6);
    const lampHeadGeo = new THREE.BoxGeometry(0.55, 0.16, 0.32);
    for (let i = 0; i < 52; i += 1) {
      const u = i / 52;
      const pt = world.pointAt(u);
      for (let side = -1; side <= 1; side += 2) {
        const outward = world.width / 2 + 5 + (i % 3) * 3;
        const pos = tmpV.copy(pt.pos).addScaledVector(pt.side, side * outward);
        const kind = i % 5;
        if (kind < 3) {
          const h = 8 + ((i * 7) % 18);
          const w = 5 + ((i * 3) % 7);
          const depth = 5 + ((i * 5) % 6);
          const building = new THREE.Mesh(buildingGeo, buildingMats[(i + (side > 0 ? 2 : 0)) % buildingMats.length]);
          building.position.set(pos.x, h / 2, pos.z);
          building.scale.set(w, h, depth);
          building.rotation.y = Math.atan2(pt.tan.x, pt.tan.z);
          scene.add(building);
          worldObjects.push(building);
          for (let row = 0; row < Math.min(5, Math.floor(h / 2)); row += 1) {
            for (let col = 0; col < 2; col += 1) {
              const win = new THREE.Mesh(windowGeo, windowMats[(i + row + col) % 2]);
              win.position.set(pos.x + (col - 0.5) * (w * 0.34), 1.5 + row * 1.7, pos.z + side * (depth * 0.5 + 0.03));
              win.rotation.y = Math.atan2(pt.tan.x, pt.tan.z);
              scene.add(win);
            }
          }
        } else if (kind === 3) {
          const trunk = new THREE.Mesh(trunkGeo, treeTrunk);
          trunk.position.set(pos.x, 0.55, pos.z);
          scene.add(trunk);
          const crown = new THREE.Mesh(foliageGeo, treeTop[i % treeTop.length]);
          crown.position.set(pos.x, 1.8 + (i % 2) * 0.4, pos.z);
          scene.add(crown);
        } else {
          const lamp = new THREE.Mesh(lampPoleGeo, lampMat);
          lamp.position.set(pos.x, 2.1, pos.z);
          scene.add(lamp);
          const head = new THREE.Mesh(lampHeadGeo, lampLight);
          head.position.set(pos.x, 4.2, pos.z);
          scene.add(head);
          addSprite(scene, 0xffcf7c, 1.2, pos.x, 4.1, pos.z, 0.16);
        }
      }
    }
  }

  function createTracksideLights() {
    const flags = [0xff594d, 0xffcf47, 0x36d2d2, 0x9870f5];
    const flagGeo = new THREE.PlaneGeometry(1.25, 0.72);
    for (let i = 0; i < 20; i += 1) {
      const pt = world.pointAt(i / 20);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.06, 3.4, 5), material(0x3b4054));
      pole.position.copy(pt.pos).addScaledVector(pt.side, (world.width / 2 + 1.5) * (i % 2 ? 1 : -1));
      pole.position.y += 1.7;
      scene.add(pole);
      const flag = new THREE.Mesh(flagGeo, material(flags[i % flags.length], { side: THREE.DoubleSide }));
      flag.position.copy(pole.position);
      flag.position.y += 1.1;
      flag.position.x += 0.6;
      scene.add(flag);
    }
  }

  function createRoadEffects() {
    const ambient = new THREE.HemisphereLight(0xffd5a0, 0x29374e, 1.35);
    scene.add(ambient);
    const sun = new THREE.DirectionalLight(0xffd5ab, 2.0);
    sun.position.set(-80, 120, -100);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.left = -85;
    sun.shadow.camera.right = 85;
    sun.shadow.camera.top = 85;
    sun.shadow.camera.bottom = -85;
    scene.add(sun);
    const rim = new THREE.DirectionalLight(0x75bfff, 0.8);
    rim.position.set(55, 28, 80);
    scene.add(rim);
  }

  function createSpeedLines() {
    for (let i = 0; i < 12; i += 1) {
      const p = new THREE.Mesh(lineGeometry, new THREE.MeshBasicMaterial({
        color: 0xbceaff,
        transparent: true,
        opacity: 0.23,
        depthWrite: false
      }));
      p.visible = false;
      scene.add(p);
      pools.lines = pools.lines || [];
      pools.lines.push(p);
    }
  }

  function updateSpeedLines() {
    const active = stage === 'racing' && player.speed > 24;
    const lines = pools.lines || [];
    for (let i = 0; i < lines.length; i += 1) {
      const line = lines[i];
      line.visible = active;
      if (!active) continue;
      const angle = (i / lines.length) * TAU;
      line.position.copy(camera.position);
      line.position.addScaledVector(camera.up, Math.sin(angle) * 1.2);
      line.position.addScaledVector(playerForward.set(1, 0, 0), Math.cos(angle) * 1.5);
      line.position.addScaledVector(camera.getWorldDirection(tmpV), -2.3 - (i % 3));
      line.lookAt(camera.position.x + Math.cos(angle), camera.position.y + Math.sin(angle), camera.position.z);
    }
    hud.speedLines(active);
  }

  function resize() {
    if (!renderer || !camera) return;
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  }

  function readShot() {
    const params = new URLSearchParams(window.location.search);
    stageShot = params.get('shot') || '';
    requestedShot = stageShot;
    autoMode = params.get('auto') || '';
    fpsMode = params.get('fps') === '1';
  }

  function initScene() {
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x688bb1);
    scene.fog = new THREE.FogExp2(0xd79b76, 0.00135);
    camera = new THREE.PerspectiveCamera(57, window.innerWidth / window.innerHeight, 0.1, 700);
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.domElement.id = 'solaris-canvas';
    const gameElement = document.getElementById('game') || document.body;
    gameElement.insertBefore(renderer.domElement, gameElement.firstChild);
    world = window.SolarisWorld.create(scene);
    createSky();
    createSun();
    createRoadEffects();
    createTracksideLights();
    initPools();
    createSpeedLines();
    for (let i = 0; i < RACE_COUNT; i += 1) createRacer(i);
    player = racers[0];
    camera.position.set(0, 10, -18);
    camera.lookAt(0, 0, 0);
    setQuality('Medium');
    sceneReady = true;
    window.__solarisDebug = { renderer: renderer, scene: scene, camera: camera };
  }

  function initHooksAndStage() {
    window.__kartStats = racers.map((r) => ({
      name: r.data.name || roster[r.index].name,
      triangles: window.SolarisKarts.triangleCount(r.kart)
    }));
    if (requestedShot === 'cover') {
      positionLineup();
      hud.setTitle(true);
      hud.setHud(false);
    } else if (requestedShot === 'grid') {
      positionGrid();
      hud.setHud(true);
    } else if (requestedShot === 'drift') {
      stageDrift();
      hud.setHud(true);
    } else if (requestedShot === 'finish') {
      stageFinish();
    } else if (autoMode === 'win' || autoMode === 'lose' || fpsMode) {
      hud.setTitle(false);
      hud.setHud(true);
      stage = 'racing';
      raceTime = 0;
      player.speed = 14;
      racers.forEach((r, i) => {
        r.u = mod1(START_U - i * 0.009);
        r.total = 0;
        r.speed = i ? 26 : 15;
        r.position = 8 - i;
      });
      autoTimeScale = 30;
      if (autoMode === 'lose') player.speed = 8;
    } else {
      positionLineup();
    }
  }

  function init() {
    if (sceneReady) return;
    readShot();
    hud = window.SolarisHud;
    audio = window.SolarisAudio;
    hud.init();
    initScene();
    initHooksAndStage();
    buildTouchControls();
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('resize', resize);
    window.addEventListener('blur', () => {
      Object.keys(keys).forEach((key) => { keys[key] = false; });
    });
    document.addEventListener('click', (event) => {
      if (event.target && (event.target.id === 'start-race' || event.target.closest('[data-start-race]'))) {
        startRace();
        if (audio) audio.click();
      }
    });
    if (autoMode === 'win' || autoMode === 'lose' || fpsMode) {
      stage = 'racing';
      raceStarted = true;
      hud.setTitle(false);
      hud.setHud(true);
    }
    lastFrameTime = 0;
    frameHandle = requestAnimationFrame(renderLoop);
  }

  window.SolarisRace = { init };
}());
