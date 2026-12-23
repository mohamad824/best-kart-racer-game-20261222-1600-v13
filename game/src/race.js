(function () {
  'use strict';

  var Solaris = window.Solaris = window.Solaris || {};
  var THREE = window.THREE;
  var Race = {};
  Solaris.Race = Race;

  var roster;
  var racers = [];
  var scene;
  var camera;
  var renderer;
  var track;
  var environment;
  var hud;
  var container;
  var clock = new THREE.Clock();
  var state = 'title';
  var elapsed = 0;
  var raceTime = 0;
  var bestLap = Infinity;
  var lapStartedAt = 0;
  var lastLap = 0;
  var lastPlayerLap = 0;
  var countdownValue = 3;
  var countdownTimer = 0;
  var quality = 'medium';
  var qualityScale = 1;
  var frameHandle = 0;
  var query = new URLSearchParams(window.location.search);
  var shotMode = query.get('shot') || '';
  var autoMode = query.get('auto') || '';
  var input = { throttle: false, brake: false, left: false, right: false, drift: false };
  var keys = Object.create(null);
  var cameraShake = 0;
  var cameraTarget = new THREE.Vector3();
  var cameraDesired = new THREE.Vector3();
  var tempPosition = new THREE.Vector3();
  var tempAhead = new THREE.Vector3();
  var tempTangent = new THREE.Vector3();
  var sun;
  var effects = { smoke: [], sparks: [], marks: [], confetti: [], streaks: [] };
  var boxes = [];
  var projectiles = [];
  var slicks = [];
  var itemNames = ['SEEKER', 'TURBO', 'SLICK', 'SHIELD'];
  var itemColors = { SEEKER: 0xff6d45, TURBO: 0xffb33d, SLICK: 0x182028, SHIELD: 0x62e8ff };
  var smokeTexture;
  var questionTexture;
  var seeded = 917431;
  var modeScale = autoMode ? 6 : 1;
  var fpsProbe = null;
  var lastBanner = '';
  var titleTime = 0;
  var cameraMode = 'chase';
  var cameraSnapPending = true;
  var lastCameraMode = cameraMode;
  var lastCameraState = state;
  var finishElapsed = 0;

  function random() {
    seeded = (seeded * 1664525 + 1013904223) >>> 0;
    return seeded / 4294967296;
  }

  function clamp(value, minimum, maximum) {
    return Math.max(minimum, Math.min(maximum, value));
  }

  function damp(current, target, rate, delta) {
    return current + (target - current) * (1 - Math.exp(-rate * delta));
  }

  function wrapDistance(a, b) {
    var length = track.length;
    var difference = Math.abs((a % length) - (b % length));
    return Math.min(difference, length - difference);
  }

  function formatTime(seconds) {
    if (!isFinite(seconds) || seconds < 0) return '--:--.--';
    var minutes = Math.floor(seconds / 60);
    var whole = Math.floor(seconds % 60);
    var hundredths = Math.floor((seconds % 1) * 100);
    return String(minutes) + ':' + String(whole).padStart(2, '0') + '.' + String(hundredths).padStart(2, '0');
  }

  function ordinal(value) {
    var suffix = value === 1 ? 'ST' : value === 2 ? 'ND' : value === 3 ? 'RD' : 'TH';
    return String(value) + suffix;
  }

  function makeMaterial(color, options) {
    options = options || {};
    return new THREE.MeshStandardMaterial({
      color: color,
      roughness: options.roughness === undefined ? 0.65 : options.roughness,
      metalness: options.metalness || 0,
      transparent: !!options.transparent,
      opacity: options.opacity === undefined ? 1 : options.opacity,
      emissive: options.emissive || 0,
      emissiveIntensity: options.emissiveIntensity || 0,
      side: options.side || THREE.FrontSide,
      depthWrite: options.depthWrite
    });
  }

  function createTextures() {
    var canvas = document.createElement('canvas');
    canvas.width = canvas.height = 64;
    var context = canvas.getContext('2d');
    var gradient = context.createRadialGradient(32, 32, 2, 32, 32, 31);
    gradient.addColorStop(0, 'rgba(255,255,255,0.92)');
    gradient.addColorStop(0.35, 'rgba(255,255,255,0.58)');
    gradient.addColorStop(1, 'rgba(255,255,255,0)');
    context.fillStyle = gradient;
    context.fillRect(0, 0, 64, 64);
    smokeTexture = new THREE.CanvasTexture(canvas);
    smokeTexture.colorSpace = THREE.SRGBColorSpace || smokeTexture.colorSpace;

    var boxCanvas = document.createElement('canvas');
    boxCanvas.width = boxCanvas.height = 128;
    var boxContext = boxCanvas.getContext('2d');
    boxContext.fillStyle = '#fff2bb';
    boxContext.fillRect(0, 0, 128, 128);
    boxContext.font = 'bold 94px sans-serif';
    boxContext.textAlign = 'center';
    boxContext.textBaseline = 'middle';
    boxContext.fillStyle = '#533414';
    boxContext.fillText('?', 64, 66);
    questionTexture = new THREE.CanvasTexture(boxCanvas);
  }

  function createScene() {
    container = document.getElementById('game');
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0xf3a96c);
    scene.fog = new THREE.Fog(0xf6c28b, 85, 290);
    camera = new THREE.PerspectiveCamera(62, 1, 0.1, 550);
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    if ('outputColorSpace' in renderer) renderer.outputColorSpace = THREE.SRGBColorSpace;
    else if ('outputEncoding' in renderer) renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.setAttribute('aria-label', 'Solaris Skyline GP race view');
    container.appendChild(renderer.domElement);

    scene.add(new THREE.HemisphereLight(0x9fd8ff, 0x95613d, 1.15));
    sun = new THREE.DirectionalLight(0xffd59b, 2.1);
    sun.position.set(-35, 55, 20);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -45;
    sun.shadow.camera.right = 45;
    sun.shadow.camera.top = 45;
    sun.shadow.camera.bottom = -45;
    sun.shadow.bias = -0.0003;
    scene.add(sun);
    camera.add(new THREE.PointLight(0x89cfff, 0.55, 38));
    scene.add(camera);

    track = Solaris.World.createTrack();
    track.pointAt(-27, 10, camera.position);
    camera.position.y += 15;
    environment = Solaris.World.buildEnvironment(scene, track);
    createTextures();
    createRacers();
    createItemBoxes();
    createEffectPools();
    resize();
    window.addEventListener('resize', resize);
  }

  function createRacers() {
    roster = Solaris.Karts.ROSTER;
    for (var i = 0; i < roster.length; i += 1) {
      var kart = Solaris.Karts.buildKart(i);
      scene.add(kart.group);
      kart.group.traverse(function (object) {
        if (object.isMesh) {
          object.castShadow = true;
          object.receiveShadow = true;
        }
      });
      var racer = {
        index: i, spec: roster[i], kart: kart, dist: 0, lateral: 0, speed: 0,
        lateralVelocity: 0, headingOffset: 0, steerVisual: 0,
        drift: { active: false, direction: 0, charge: 0, tier: 0 },
        boostTimer: 0, boostPower: 0, item: null, itemTimer: 3 + random() * 5,
        shieldTimer: 0, spinTimer: 0, finished: false, finishTime: Infinity,
        lapTimes: [], skill: i === 1 ? 0.98 : 0.76 + random() * 0.18,
        aggression: 0.78 + random() * 0.38, lineOffset: (random() - 0.5) * 1.6,
        wanderPhase: random() * Math.PI * 2, wanderRate: 0.35 + random() * 0.25,
        targetLateral: 0, smokeColor: roster[i].smoke,
        shieldMesh: null, flameMeshes: [], aiDrift: 0, lastDist: 0
      };
      racer.shieldMesh = makeShield();
      racer.kart.group.add(racer.shieldMesh);
      createFlames(racer);
      racers.push(racer);
    }
    window.__kartStats = racers.map(function (racer) {
      var triangles = 0;
      racer.kart.group.traverse(function (object) {
        if (object.isMesh && object.geometry) {
          var count = object.geometry.index ? object.geometry.index.count : object.geometry.attributes.position.count;
          triangles += Math.floor(count / 3);
        }
      });
      return { name: racer.spec.name, triangles: triangles };
    });
  }

  function makeShield() {
    var geometry = new THREE.SphereGeometry(1.28, 16, 12);
    var material = new THREE.MeshBasicMaterial({ color: 0x74eeff, transparent: true, opacity: 0.2, wireframe: true, depthWrite: false });
    var mesh = new THREE.Mesh(geometry, material);
    mesh.position.y = 0.8;
    mesh.visible = false;
    return mesh;
  }

  function createFlames(racer) {
    var geometry = new THREE.ConeGeometry(0.12, 0.72, 7);
    geometry.rotateX(-Math.PI / 2);
    for (var i = 0; i < racer.kart.exhausts.length; i += 1) {
      var flame = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color: 0xffad38, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
      flame.position.copy(racer.kart.exhausts[i]);
      flame.rotation.x = 0;
      flame.visible = false;
      racer.kart.group.add(flame);
      racer.flameMeshes.push(flame);
    }
  }

  function createItemBoxes() {
    var geometry = new THREE.BoxGeometry(0.95, 0.95, 0.95);
    var material = new THREE.MeshStandardMaterial({ color: 0xffd66b, map: questionTexture, emissive: 0xffa222, emissiveIntensity: 0.75, transparent: true, opacity: 0.88, roughness: 0.32, metalness: 0.18 });
    var glowGeometry = new THREE.SphereGeometry(0.85, 12, 8);
    var glowMaterial = new THREE.MeshBasicMaterial({ color: 0xffd35a, transparent: true, opacity: 0.1, depthWrite: false });
    var spots = environment.itemBoxSpots || [];
    for (var i = 0; i < spots.length; i += 1) {
      var group = new THREE.Group();
      var box = new THREE.Mesh(geometry, material);
      box.castShadow = true;
      group.add(box);
      group.add(new THREE.Mesh(glowGeometry, glowMaterial));
      scene.add(group);
      boxes.push({ group: group, spot: spots[i], active: true, respawn: 0, phase: i * 0.79 });
    }
  }

  function createEffectPools() {
    var smokeMaterial = new THREE.SpriteMaterial({ map: smokeTexture, color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.NormalBlending });
    for (var i = 0; i < 260; i += 1) {
      var sprite = new THREE.Sprite(smokeMaterial.clone());
      sprite.visible = false;
      scene.add(sprite);
      effects.smoke.push({ object: sprite, velocity: new THREE.Vector3(), life: 0, maxLife: 1, size: 0, color: new THREE.Color() });
    }
    var sparkMaterial = new THREE.SpriteMaterial({ map: smokeTexture, color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
    for (var s = 0; s < 160; s += 1) {
      var spark = new THREE.Sprite(sparkMaterial.clone());
      spark.visible = false;
      scene.add(spark);
      effects.sparks.push({ object: spark, velocity: new THREE.Vector3(), life: 0, maxLife: 0.5, size: 0, color: new THREE.Color() });
    }
    var markGeometry = new THREE.PlaneGeometry(0.24, 0.72);
    markGeometry.rotateX(-Math.PI / 2);
    for (var m = 0; m < 220; m += 1) {
      var mark = new THREE.Mesh(markGeometry, new THREE.MeshBasicMaterial({ color: 0x15151a, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }));
      mark.visible = false;
      mark.position.y = 0.035;
      scene.add(mark);
      effects.marks.push({ object: mark, life: 0, maxLife: 8 });
    }
    var colors = [0xffd248, 0xff604e, 0x67dfff, 0x9b66ff, 0xfff2d0, 0x56e59e];
    for (var c = 0; c < 240; c += 1) {
      var confetti = new THREE.Mesh(new THREE.PlaneGeometry(0.19, 0.12), new THREE.MeshBasicMaterial({ color: colors[c % colors.length], side: THREE.DoubleSide, depthWrite: false }));
      confetti.visible = false;
      scene.add(confetti);
      effects.confetti.push({ object: confetti, velocity: new THREE.Vector3(), life: 0, maxLife: 5, phase: c * 0.37 });
    }
    var streakMaterial = new THREE.SpriteMaterial({ map: smokeTexture, color: 0xcdf4ff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
    for (var w = 0; w < 24; w += 1) {
      var streak = new THREE.Sprite(streakMaterial.clone());
      streak.visible = false;
      scene.add(streak);
      effects.streaks.push({ object: streak, phase: w * 0.7 });
    }
  }

  function resize() {
    if (!renderer || !container) return;
    var width = Math.max(1, container.clientWidth);
    var height = Math.max(1, container.clientHeight);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }

  function setPosition(racer, dist, lateral) {
    racer.dist = dist;
    racer.lateral = lateral;
    track.pointAt(dist, lateral, racer.kart.group.position);
    racer.kart.group.rotation.y = track.headingAt(dist) + racer.headingOffset;
  }

  function gridPlace() {
    var rowFor = [3, 1, 0, 2, 4, 5, 6, 7];
    var sideFor = [-1, 1, -1, 1, -1, 1, -1, 1];
    for (var i = 0; i < racers.length; i += 1) {
      var racer = racers[i];
      racer.finished = false;
      racer.finishTime = Infinity;
      racer.speed = 0;
      racer.lateralVelocity = 0;
      racer.headingOffset = 0;
      racer.drift.active = false;
      racer.drift.charge = 0;
      racer.drift.tier = 0;
      racer.boostTimer = 0;
      racer.spinTimer = 0;
      var row = rowFor[i];
      setPosition(racer, -row * 4.2 - (i === 0 ? 0 : 0.15), sideFor[i] * 2.65);
    }
  }

  function coverPlace() {
    var spacing = 1.68;
    for (var i = 0; i < racers.length; i += 1) {
      var racer = racers[i];
      var lateral = (i - 3.5) * spacing;
      var stagger = Math.abs(i - 3.5) * 0.5;
      racer.headingOffset = (i < 4 ? -1 : 1) * 0.08;
      setPosition(racer, 4.5 - stagger, lateral);
      racer.speed = 0;
    }
  }

  function showTitle() {
    state = 'title';
    cameraMode = shotMode === 'cover' ? 'cover' : 'title';
    coverPlace();
    hud.showTitle();
  }

  function setQuality(level) {
    var levels = ['low', 'medium', 'high'];
    quality = level;
    qualityScale = level === 'low' ? 1 : level === 'medium' ? 1.5 : 2;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, qualityScale));
    if (sun) sun.shadow.mapSize.set(level === 'high' ? 2048 : 1024, level === 'high' ? 2048 : 1024);
    renderer.shadowMap.enabled = level !== 'low';
    if (environment && environment.setQuality) environment.setQuality(level);
    hud.setQuality('QUALITY ' + level.toUpperCase());
    return levels.indexOf(level);
  }

  function cycleQuality() {
    var levels = ['low', 'medium', 'high'];
    setQuality(levels[(levels.indexOf(quality) + 1) % levels.length]);
  }

  function installHud() {
    hud = Solaris.Hud.create({
      onStart: function () { Solaris.Audio.unlock(); startRace(false); },
      onTouch: function (action, isDown) { handleTouch(action, isDown); }
    });
    hud.setMinimapOutline(track.outlinePoints(96));
    hud.setQuality('QUALITY MEDIUM');
  }

  function handleTouch(action, isDown) {
    Solaris.Audio.unlock();
    if (action === 'start' && isDown) { startRace(false); return; }
    if (action === 'item' && isDown) { useItem(racers[0]); return; }
    if (action === 'pause' && isDown) { togglePause(); return; }
    if (action === 'left') input.left = isDown;
    if (action === 'right') input.right = isDown;
    if (action === 'accelerate') input.throttle = isDown;
    if (action === 'brake') input.brake = isDown;
    if (action === 'drift') input.drift = isDown;
  }

  function installInput() {
    window.addEventListener('keydown', function (event) {
      var key = event.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].indexOf(key) !== -1) event.preventDefault();
      keys[key] = true;
      Solaris.Audio.unlock();
      if (key === 'enter' && state === 'title') startRace(false);
      else if (key === ' ' && state === 'title') startRace(false);
      else if (key === 'r' && state !== 'title') startRace(false);
      else if (key === 'p') togglePause();
      else if (key === 'q') cycleQuality();
      else if (key === 'm') Solaris.Audio.setMuted();
      else if (key === ' ' && state === 'racing') useItem(racers[0]);
    });
    window.addEventListener('keyup', function (event) { keys[event.key.toLowerCase()] = false; });
    window.addEventListener('blur', function () { keys = Object.create(null); });
  }

  function readInput() {
    input.throttle = !!(keys.w || keys.arrowup);
    input.brake = !!(keys.s || keys.arrowdown);
    input.left = !!(keys.a || keys.arrowleft);
    input.right = !!(keys.d || keys.arrowright);
    input.drift = !!keys.shift;
  }

  function togglePause() {
    if (state !== 'racing') return;
    paused = !paused;
    hud.setPaused(paused);
  }

  var paused = false;

  function startRace(quick) {
    Solaris.Audio.unlock();
    paused = false;
    hud.setPaused(false);
    hud.hideTitle();
    hud.hideFinish();
    hud.setItem(null);
    raceTime = 0;
    lapStartedAt = 0;
    lastPlayerLap = 0;
    bestLap = Infinity;
    for (var i = 0; i < racers.length; i += 1) {
      racers[i].lapTimes.length = 0;
      racers[i].item = null;
      racers[i].shieldTimer = 0;
      racers[i].itemTimer = 2 + random() * 4;
    }
    gridPlace();
    cameraMode = 'grid';
    if (quick || autoMode) {
      state = 'countdown';
      countdownValue = 1;
      countdownTimer = 0;
      hud.setCountdown('GO', true);
      countdownTimer = -0.72;
    } else {
      state = 'countdown';
      countdownValue = 3;
      countdownTimer = 0;
      hud.setCountdown('3', false);
      Solaris.Audio.count(false);
    }
  }

  function startGreen() {
    state = 'racing';
    raceTime = 0;
    lapStartedAt = 0;
    cameraMode = 'chase';
    hud.setCountdown(null, false);
    Solaris.Audio.startEngine();
  }

  function currentTier(charge) {
    if (charge >= 2.4) return 3;
    if (charge >= 1.5) return 2;
    if (charge >= 0.7) return 1;
    return 0;
  }

  function tierColor(tier) {
    return tier >= 3 ? 0xffc347 : tier === 2 ? 0xb579ff : 0x55dfff;
  }

  function tierName(tier) {
    return tier >= 3 ? 'GOLD' : tier === 2 ? 'PURPLE' : 'BLUE';
  }

  function spawnParticle(pool, position, color, speed, life, size) {
    for (var i = 0; i < pool.length; i += 1) {
      var particle = pool[i];
      if (particle.life > 0) continue;
      particle.life = life;
      particle.maxLife = life;
      particle.size = size;
      particle.color.setHex(color);
      particle.object.position.copy(position);
      particle.object.material.color.copy(particle.color);
      particle.object.material.opacity = 0.8;
      particle.object.scale.set(size, size, size);
      particle.object.visible = true;
      particle.velocity.set((random() - 0.5) * speed, 0.35 + random() * speed * 0.35, (random() - 0.5) * speed);
      return particle;
    }
    return null;
  }

  function emitSmoke(racer, amount) {
    var spots = racer.kart.smokeSpots;
    for (var i = 0; i < amount; i += 1) {
      var spot = spots[i % spots.length];
      tempPosition.copy(spot).applyMatrix4(racer.kart.group.matrixWorld);
      var particle = spawnParticle(effects.smoke, tempPosition, racer.smokeColor, 1.25, 0.68 + random() * 0.28, 0.35 + random() * 0.25);
      if (particle) particle.velocity.y = 0.18 + random() * 0.25;
    }
  }

  function emitSparks(racer, tier, amount) {
    var wheels = racer.kart.wheels;
    for (var i = 0; i < amount; i += 1) {
      var wheel = wheels[i % wheels.length];
      tempPosition.copy(wheel.mesh.position).applyMatrix4(racer.kart.group.matrixWorld);
      spawnParticle(effects.sparks, tempPosition, tierColor(tier), 4.2, 0.28 + random() * 0.24, 0.17 + random() * 0.12);
    }
  }

  function laySkid(racer) {
    for (var i = 0; i < 2; i += 1) {
      var mark = effects.marks.find(function (entry) { return entry.life <= 0; });
      if (!mark) return;
      var spot = racer.kart.smokeSpots[i % racer.kart.smokeSpots.length];
      tempPosition.copy(spot).applyMatrix4(racer.kart.group.matrixWorld);
      mark.life = mark.maxLife;
      mark.object.position.set(tempPosition.x, 0.035, tempPosition.z);
      mark.object.rotation.y = racer.kart.group.rotation.y;
      mark.object.material.opacity = 0.38;
      mark.object.visible = true;
    }
  }

  function chooseItem(racer) {
    var player = racers[0];
    var behind = player.dist - racer.dist;
    var roll = random();
    if (behind > track.length * 0.18 && roll < 0.52) return 'TURBO';
    if (behind > track.length * 0.1 && roll < 0.42) return 'SHIELD';
    if (roll < 0.43) return 'SEEKER';
    if (roll < 0.73) return 'SLICK';
    return 'TURBO';
  }

  function collectBox(racer, box) {
    box.active = false;
    box.respawn = 6;
    box.group.visible = false;
    racer.item = chooseItem(racer);
    if (racer.index === 0) {
      hud.setItem(racer.item);
      hud.toast(racer.item + ' READY', 1.5);
      Solaris.Audio.pickup();
    }
  }

  function findTarget(racer) {
    var target = null;
    var best = Infinity;
    for (var i = 0; i < racers.length; i += 1) {
      var other = racers[i];
      if (other === racer || other.finished || other.dist <= racer.dist) continue;
      var distance = other.dist - racer.dist;
      if (distance < best) { best = distance; target = other; }
    }
    return target;
  }

  function useItem(racer) {
    if (!racer.item || state !== 'racing') return;
    var item = racer.item;
    racer.item = null;
    if (racer.index === 0) hud.setItem(null);
    Solaris.Audio.useItem();
    if (item === 'TURBO') {
      racer.boostTimer = Math.max(racer.boostTimer, 1.6);
      racer.boostPower = 10;
      if (racer.index === 0) hud.banner('TURBO', '#ffbe48', 1.2);
    } else if (item === 'SHIELD') {
      racer.shieldTimer = 8;
      if (racer.index === 0) Solaris.Audio.shieldUp();
    } else if (item === 'SEEKER') {
      var target = findTarget(racer);
      if (target) createProjectile(racer, target);
    } else if (item === 'SLICK') {
      createSlick(racer);
    }
  }

  function createProjectile(owner, target) {
    var projectile = projectiles.find(function (entry) { return !entry.active; });
    if (!projectile) {
      var mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(0.36, 1), makeMaterial(0xff563d, { emissive: 0x881d0b, emissiveIntensity: 1, roughness: 0.28 }));
      scene.add(mesh);
      projectile = { mesh: mesh, active: false, dist: 0, lateral: 0, owner: null, target: null, speed: 48 };
      projectiles.push(projectile);
    }
    projectile.active = true;
    projectile.dist = owner.dist + 2;
    projectile.lateral = owner.lateral;
    projectile.owner = owner;
    projectile.target = target;
    projectile.mesh.visible = true;
  }

  function createSlick(racer) {
    var slick = slicks.find(function (entry) { return !entry.active; });
    if (!slick) {
      var mesh = new THREE.Mesh(new THREE.CircleGeometry(0.82, 20), new THREE.MeshStandardMaterial({ color: 0x111820, roughness: 0.18, metalness: 0.35, transparent: true, opacity: 0.95, side: THREE.DoubleSide }));
      mesh.rotation.x = -Math.PI / 2;
      scene.add(mesh);
      slick = { mesh: mesh, active: false, dist: 0, lateral: 0, life: 0 };
      slicks.push(slick);
    }
    slick.active = true;
    slick.dist = racer.dist - 3;
    slick.lateral = racer.lateral;
    slick.life = 12;
    slick.mesh.visible = true;
  }

  function updateCountdown(delta) {
    countdownTimer += delta;
    if (countdownTimer < 1) return;
    countdownTimer -= 1;
    countdownValue -= 1;
    if (countdownValue > 0) {
      hud.setCountdown(String(countdownValue), false);
      Solaris.Audio.count(countdownValue === 1);
    } else {
      hud.setCountdown('GO', true);
      Solaris.Audio.count(true);
      window.setTimeout(function () {
        if (state === 'countdown') startGreen();
      }, 240);
    }
  }

  function aiInput(racer, delta) {
    var look = 13 + Math.max(0, racer.speed) * 0.45;
    var curve = track.curvatureAt(racer.dist + look);
    var inside = curve > 0 ? -1 : 1;
    var bendLine = clamp(-curve * 28, -1.8, 1.8);
    racer.wanderPhase += delta * racer.wanderRate;
    racer.targetLateral = bendLine + racer.lineOffset + Math.sin(racer.wanderPhase) * 0.42;
    racer.targetLateral = clamp(racer.targetLateral, -5.3, 5.3);
    var steer = clamp((racer.targetLateral - racer.lateral) * 0.72 - racer.lateralVelocity * 0.18, -1, 1);
    var skill = racer.skill;
    var player = racers[0];
    var gap = racer.dist - player.dist;
    var rubber = gap < -30 ? 2.0 : gap > 65 ? -2.2 : 0;
    if (racer.index === 1) rubber *= 1.25;
    if (autoMode === 'win') rubber -= racer.index === 0 ? 1 : 5;
    if (autoMode === 'lose' && racer.index === 0) rubber -= 19;
    var targetSpeed = 26 + skill * 7 + rubber - Math.abs(curve) * racer.speed * 5;
    if (autoMode === 'win' && racer.index !== 0) targetSpeed = Math.min(targetSpeed, 29);
    targetSpeed = clamp(targetSpeed, 18, autoMode === 'lose' && racer.index === 0 ? 19 : 34);
    if (racer.spinTimer > 0) targetSpeed = -4;
    return { steer: steer, throttle: racer.spinTimer <= 0, brake: false, drift: Math.abs(curve) > 0.012 && racer.speed > 19 && Math.abs(steer) > 0.25, targetSpeed: targetSpeed, inside: inside };
  }

  function updateRacer(racer, delta) {
    if (racer.finished) {
      racer.speed = damp(racer.speed, 9, 0.5, delta);
      racer.dist += racer.speed * delta;
      placeRacer(racer, delta);
      return;
    }
    var player = racer.index === 0;
    var control;
    if (player && autoMode) {
      control = aiInput(racer, delta);
      control.throttle = true;
      if (racer.drift.charge > 2.4) control.drift = false;
      if (!racer.item && racer.itemTimer <= 0 && Math.abs(track.curvatureAt(racer.dist + 20)) > 0.005) useItem(racer);
    } else if (player) {
      var steerValue = (input.right ? 1 : 0) - (input.left ? 1 : 0);
      control = { steer: steerValue, throttle: input.throttle, brake: input.brake, drift: input.drift, targetSpeed: 34 };
    } else {
      control = aiInput(racer, delta);
      if (racer.itemTimer <= 0 && racer.item) {
        var target = findTarget(racer);
        if (racer.item === 'SHIELD' || racer.item === 'TURBO' || target) useItem(racer);
      }
    }

    var steer = control.steer;
    racer.steerVisual = damp(racer.steerVisual, steer, 9, delta);
    racer.shieldTimer = Math.max(0, racer.shieldTimer - delta);
    racer.shieldMesh.visible = racer.shieldTimer > 0;
    racer.boostTimer = Math.max(0, racer.boostTimer - delta);
    racer.itemTimer -= delta;
    if (racer.spinTimer > 0) {
      racer.spinTimer = Math.max(0, racer.spinTimer - delta);
      racer.headingOffset += delta * 5.4;
      racer.speed = damp(racer.speed, 2.5, 2.2, delta);
      if (player) control.throttle = false;
    }

    var top = player && autoMode === 'win' ? 44 : player && autoMode === 'lose' ? 19 : 34;
    if (control.throttle) {
      var acceleration = racer.speed < 8 ? 18 : 11;
      racer.speed += acceleration * delta;
    } else {
      racer.speed -= (0.8 + racer.speed * 0.035) * delta;
    }
    if (control.brake) {
      if (racer.speed > 0.3) racer.speed -= 25 * delta;
      else racer.speed -= 7 * delta;
    }
    if (!player) racer.speed = damp(racer.speed, control.targetSpeed, 1.8, delta);
    var boosting = racer.boostTimer > 0;
    if (boosting) racer.speed += racer.boostPower * delta;
    racer.speed = clamp(racer.speed, -8, top + (boosting ? 10 : 0));

    var driftAllowed = control.drift && Math.abs(steer) > 0.12 && racer.speed > 14 && racer.spinTimer <= 0;
    if (driftAllowed) {
      if (!racer.drift.active) {
        racer.drift.active = true;
        racer.drift.direction = Math.sign(steer);
      }
      racer.drift.charge += delta;
      var nextTier = currentTier(racer.drift.charge);
      if (nextTier > racer.drift.tier) {
        racer.drift.tier = nextTier;
        if (player) Solaris.Audio.driftTier(nextTier);
      }
      racer.headingOffset = damp(racer.headingOffset, racer.drift.direction * 0.62, 3.5, delta);
      racer.lateralVelocity += racer.drift.direction * 4.2 * delta;
      racer.speed = Math.max(racer.speed, 18);
      emitSmoke(racer, 2);
      if (random() < delta * 18) emitSparks(racer, racer.drift.tier, 2);
      laySkid(racer);
      if (player) {
        var chargeTier = Math.max(1, racer.drift.tier);
        var label = tierName(chargeTier) + ' CHARGING';
        if (lastBanner !== label) {
          hud.banner(label, chargeTier === 3 ? '#ffc64d' : chargeTier === 2 ? '#bf87ff' : '#59dfff', 0.4);
          lastBanner = label;
        }
      }
    } else if (racer.drift.active) {
      racer.drift.active = false;
      if (racer.drift.tier > 0) {
        var tier = racer.drift.tier;
        racer.boostTimer = tier === 3 ? 2.2 : tier === 2 ? 1.5 : 0.95;
        racer.boostPower = tier === 3 ? 10 : tier === 2 ? 7 : 4;
        if (player) {
          Solaris.Audio.boost(tier);
          hud.banner(tierName(tier) + ' BOOST', tier === 3 ? '#ffc64d' : tier === 2 ? '#bf87ff' : '#59dfff', 1.2);
        }
      }
      racer.drift.charge = 0;
      racer.drift.tier = 0;
      racer.headingOffset = damp(racer.headingOffset, steer * 0.38, 5, delta);
    } else {
      racer.headingOffset = damp(racer.headingOffset, steer * 0.38, 5, delta);
    }

    var curve = track.curvatureAt(racer.dist + Math.max(8, racer.speed * 0.45));
    racer.lateralVelocity += steer * (2.1 + Math.abs(racer.speed) * 0.16) * delta;
    racer.lateralVelocity -= curve * racer.speed * racer.speed * 0.012 * delta;
    racer.lateralVelocity *= Math.exp(-1.9 * delta);
    racer.lateral += racer.lateralVelocity * delta;
    if (Math.abs(racer.lateral) > 5.6) racer.speed *= 1 - delta * 0.42;
    if (racer.lateral > 6.2 || racer.lateral < -6.2) {
      racer.lateral = clamp(racer.lateral, -6.2, 6.2);
      racer.lateralVelocity *= -0.35;
      racer.speed *= 0.88;
      if (player) cameraShake = Math.max(cameraShake, 0.28);
    }
    racer.dist += Math.max(-3, racer.speed) * delta;
    placeRacer(racer, delta);
    if (player) Solaris.Audio.engine(Math.max(0, racer.speed) / 44, boosting, racer.drift.active);

    for (var b = 0; b < boxes.length; b += 1) {
      var box = boxes[b];
      if (!box.active) continue;
      if (wrapDistance(racer.dist, box.spot.dist) < 2.2 && Math.abs(racer.lateral - box.spot.lateral) < 2) collectBox(racer, box);
    }
  }

  function placeRacer(racer, delta) {
    track.pointAt(racer.dist, racer.lateral, racer.kart.group.position);
    racer.kart.group.rotation.y = track.headingAt(racer.dist) + racer.headingOffset;
    racer.kart.setLean(racer.steerVisual * 0.11 + (racer.drift.active ? racer.drift.direction * 0.12 : 0), racer.speed * 0.0015);
    racer.kart.spinWheels(racer.speed * delta, racer.steerVisual);
    racer.kart.setBrake(racer.speed < 0 || (racer.index === 0 && input.brake));
    racer.kart.update(elapsed, clamp(racer.speed / 44, 0, 1));
    var flameVisible = racer.boostTimer > 0;
    for (var i = 0; i < racer.flameMeshes.length; i += 1) {
      var flame = racer.flameMeshes[i];
      flame.visible = flameVisible;
      if (flameVisible) {
        flame.scale.setScalar(0.75 + random() * 0.45);
        flame.material.color.setHex(racer.drift.tier ? tierColor(racer.drift.tier) : 0xffa832);
      }
    }
  }

  function updateContacts() {
    for (var i = 0; i < racers.length; i += 1) {
      for (var j = i + 1; j < racers.length; j += 1) {
        var a = racers[i];
        var b = racers[j];
        var longitudinal = a.dist - b.dist;
        if (Math.abs(longitudinal) > 2.6 && Math.abs(track.length - Math.abs(longitudinal)) > 2.6) continue;
        var side = a.lateral - b.lateral;
        if (Math.abs(side) > 1.7) continue;
        var direction = side === 0 ? (a.index < b.index ? -1 : 1) : Math.sign(side);
        a.lateralVelocity += direction * 1.5;
        b.lateralVelocity -= direction * 1.5;
        var average = (a.speed + b.speed) * 0.5;
        a.speed = damp(a.speed, average, 1.8, 1 / 60);
        b.speed = damp(b.speed, average, 1.8, 1 / 60);
      }
    }
  }

  function updateProjectiles(delta) {
    for (var i = 0; i < projectiles.length; i += 1) {
      var projectile = projectiles[i];
      if (!projectile.active) continue;
      var target = projectile.target;
      if (!target || target.finished) { projectile.active = false; projectile.mesh.visible = false; continue; }
      projectile.lateral = damp(projectile.lateral, target.lateral, 2.8, delta);
      projectile.dist += projectile.speed * delta;
      track.pointAt(projectile.dist, projectile.lateral, projectile.mesh.position);
      projectile.mesh.position.y += 0.8 + Math.sin(elapsed * 10) * 0.12;
      projectile.mesh.rotation.x += delta * 4;
      projectile.mesh.rotation.y += delta * 6;
      if (wrapDistance(projectile.dist, target.dist) < 2 && Math.abs(projectile.lateral - target.lateral) < 2.2) {
        if (target.shieldTimer > 0) target.shieldTimer = 0;
        else applySpin(target, projectile.owner);
        projectile.active = false;
        projectile.mesh.visible = false;
      }
      if (projectile.dist > target.dist + 14) { projectile.active = false; projectile.mesh.visible = false; }
    }
    for (var s = 0; s < slicks.length; s += 1) {
      var slick = slicks[s];
      if (!slick.active) continue;
      slick.life -= delta;
      track.pointAt(slick.dist, slick.lateral, slick.mesh.position);
      slick.mesh.position.y = 0.045;
      if (slick.life <= 0) { slick.active = false; slick.mesh.visible = false; continue; }
      for (var r = 0; r < racers.length; r += 1) {
        var racer = racers[r];
        if (racer.dist <= slick.dist || racer.dist > slick.dist + 2.5) continue;
        if (Math.abs(racer.lateral - slick.lateral) < 1.1) {
          if (racer.shieldTimer > 0) racer.shieldTimer = 0;
          else applySpin(racer, null);
          slick.active = false;
          slick.mesh.visible = false;
          break;
        }
      }
    }
  }

  function applySpin(target, source) {
    if (target.shieldTimer > 0) { target.shieldTimer = 0; return; }
    target.spinTimer = 1.4;
    target.speed *= 0.22;
    emitSmoke(target, 9);
    if (target.index === 0) {
      Solaris.Audio.spinOut();
      Solaris.Audio.hit();
      hud.banner('SPIN OUT!', '#ff705c', 1.2);
      cameraShake = 0.6;
    } else if (target.index === 1) {
      hud.banner('DUCHESS HIT', '#ffd36b', 1.2);
    }
  }

  function updateBoxes(delta) {
    for (var i = 0; i < boxes.length; i += 1) {
      var box = boxes[i];
      if (!box.active) {
        box.respawn -= delta;
        if (box.respawn <= 0) { box.active = true; box.group.visible = true; }
        continue;
      }
      track.pointAt(box.spot.dist, box.spot.lateral, box.group.position);
      box.group.position.y += 1.6 + Math.sin(elapsed * 2.4 + box.phase) * 0.2;
      box.group.rotation.y = elapsed * 0.9 + box.phase;
      box.group.rotation.x = Math.sin(elapsed * 1.1 + box.phase) * 0.12;
    }
  }

  function updateParticles(delta) {
    var pools = [effects.smoke, effects.sparks];
    for (var p = 0; p < pools.length; p += 1) {
      var pool = pools[p];
      for (var i = 0; i < pool.length; i += 1) {
        var particle = pool[i];
        if (particle.life <= 0) continue;
        particle.life -= delta;
        if (particle.life <= 0) { particle.object.visible = false; continue; }
        particle.object.position.addScaledVector(particle.velocity, delta);
        particle.velocity.y -= (p === 0 ? 0.2 : 7) * delta;
        var ratio = particle.life / particle.maxLife;
        particle.object.material.opacity = ratio * (p === 0 ? 0.5 : 0.85);
        var size = particle.size * (p === 0 ? 1 + (1 - ratio) * 1.8 : 1 - ratio * 0.35);
        particle.object.scale.set(size, size, size);
      }
    }
    for (var m = 0; m < effects.marks.length; m += 1) {
      var mark = effects.marks[m];
      if (mark.life <= 0) continue;
      mark.life -= delta;
      mark.object.material.opacity = Math.max(0, 0.38 * mark.life / mark.maxLife);
      if (mark.life <= 0) mark.object.visible = false;
    }
    for (var c = 0; c < effects.confetti.length; c += 1) {
      var confetti = effects.confetti[c];
      if (confetti.life <= 0) continue;
      confetti.life -= delta;
      confetti.velocity.y -= 3.4 * delta;
      confetti.object.position.addScaledVector(confetti.velocity, delta);
      confetti.object.rotation.x += delta * (2 + confetti.phase % 3);
      confetti.object.rotation.y += delta * (3 + Math.sin(elapsed + confetti.phase));
      if (confetti.life <= 0) confetti.object.visible = false;
    }
    for (var w = 0; w < effects.streaks.length; w += 1) {
      var streak = effects.streaks[w];
      if (racers[0].boostTimer <= 0 || state !== 'racing') { streak.object.visible = false; continue; }
      streak.object.visible = true;
      var angle = elapsed * 0.8 + streak.phase;
      streak.object.position.copy(camera.position).add(new THREE.Vector3(Math.cos(angle) * 4.8, Math.sin(angle * 1.7) * 2.2, -8));
      streak.object.scale.set(0.08, 1.2, 1);
      streak.object.material.opacity = 0.32;
    }
  }

  function sortRacers() {
    return racers.slice().sort(function (a, b) {
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.dist - a.dist;
    });
  }

  function updateLapAndFinish() {
    var player = racers[0];
    var lap = clamp(Math.floor(player.dist / track.length) + 1, 1, 3);
    if (lap > lastPlayerLap && lap <= 3) {
      if (lastPlayerLap > 0) {
        var lapTime = raceTime - lapStartedAt;
        player.lapTimes.push(lapTime);
        bestLap = Math.min(bestLap, lapTime);
        lastLap = lapTime;
      }
      lapStartedAt = raceTime;
      lastPlayerLap = lap;
      if (lap === 3) {
        Solaris.Audio.finalLap();
        hud.banner('FINAL LAP', '#ffd36b', 2);
      } else if (lap > 1) Solaris.Audio.lap();
    }
    for (var i = 1; i < racers.length; i += 1) {
      var racer = racers[i];
      if (!racer.finished && racer.dist >= track.length * 3) {
        racer.finished = true;
        racer.finishTime = raceTime;
      }
    }
    if (player.dist >= track.length * 3 && !player.finished) finishPlayer();
    if (!player.finished) {
      var unfinished = racers.filter(function (racer) { return racer.index !== 0 && !racer.finished; }).length;
      if (unfinished === 0 && player.dist >= track.length * 2.92) finishPlayer();
    }
  }

  function finishPlayer() {
    var order = sortRacers();
    var place = order.indexOf(racers[0]) + 1;
    racers[0].finished = true;
    racers[0].finishTime = raceTime;
    state = 'finished';
    finishElapsed = 0;
    cameraMode = 'finish';
    paused = false;
    var label = place === 1 ? 'CHAMPION' : place === 2 ? 'RUNNER UP' : place <= 3 ? 'PODIUM FINISH' : 'RACE COMPLETE';
    var detail = 'PLACE ' + ordinal(place) + ' OF 8  ·  TIME ' + formatTime(raceTime) + '  ·  BEST LAP ' + formatTime(bestLap);
    hud.showFinish(ordinal(place), label, detail);
    burstConfetti();
    Solaris.Audio.finish(place === 1);
    Solaris.Audio.stopEngine();
    var result = { place: place, mode: autoMode || 'normal', timeText: formatTime(raceTime) };
    window.__raceResult = result;
    if (autoMode) {
      document.title = 'SOLARIS SKYLINE GP — ' + ordinal(place) + ' (' + autoMode + ')';
      console.log('SOLARIS_RESULT ' + place + ' ' + autoMode);
    }
  }

  function burstConfetti() {
    var player = racers[0];
    for (var i = 0; i < effects.confetti.length; i += 1) {
      var piece = effects.confetti[i];
      piece.life = 3.5 + random() * 2.5;
      piece.maxLife = piece.life;
      piece.object.visible = true;
      piece.object.position.copy(player.kart.group.position);
      piece.object.position.x += (random() - 0.5) * 18;
      piece.object.position.y += 3 + random() * 8;
      piece.object.position.z += (random() - 0.5) * 14;
      piece.velocity.set((random() - 0.5) * 5, 2 + random() * 6, (random() - 0.5) * 5);
    }
  }

  function updateHud() {
    var order = sortRacers();
    var player = racers[0];
    var position = order.indexOf(player) + 1;
    var ahead = position > 1 ? order[position - 2] : null;
    var gapText = ahead ? formatGap(ahead.dist - player.dist) + ' TO ' + ahead.spec.short.toUpperCase() : 'LEADING THE PACK';
    var duchess = racers[1];
    var rivalDistance = duchess.dist - player.dist;
    var rivalGap = Math.abs(rivalDistance) / Math.max(12, player.speed);
    var rivalGapText = rivalDistance >= 0 ? rivalGap.toFixed(1) + 's AHEAD' : rivalGap.toFixed(1) + 's BEHIND';
    var dots = racers.map(function (racer) {
      return { x: (racer.dist % track.length) / track.length, z: racer.lateral, isPlayer: racer.index === 0, isBoss: racer.index === 1 };
    });
    hud.update({
      lap: clamp(Math.floor(player.dist / track.length) + 1, 1, 3), laps: 3,
      timeText: formatTime(raceTime), bestText: formatTime(bestLap),
      position: position, totalRacers: 8, gapText: gapText,
      rivalName: duchess.spec.short.toUpperCase(), rivalGapText: rivalGapText,
      speedKmh: Math.round(Math.max(0, player.speed) * 3.6),
      speedRatio: clamp(player.speed / 44, 0, 1), boosting: player.boostTimer > 0,
      driftRatio: clamp(player.drift.charge / 2.4, 0, 1), driftTier: player.drift.tier,
      driftActive: player.drift.active, dots: dots
    });
  }

  function formatGap(distance) {
    return (distance / Math.max(12, racers[0].speed)).toFixed(1) + 's';
  }

  function updateCamera(delta) {
    if (cameraMode !== lastCameraMode || state !== lastCameraState) {
      cameraSnapPending = true;
      lastCameraMode = cameraMode;
      lastCameraState = state;
    }
    var player = racers[0];
    var look = player.dist + 14;
    var height = 4.6;
    var fov = 62;
    if (cameraMode === 'cover' || cameraMode === 'title') {
      track.pointAt(1.5, 0, cameraTarget);
      cameraTarget.y += 1.5;
      var coverTangent = track.tangentAt(1.5, new THREE.Vector3());
      var coverSide = new THREE.Vector3(-coverTangent.z, 0, coverTangent.x).normalize();
      cameraDesired.copy(cameraTarget).addScaledVector(coverTangent, -27).addScaledVector(coverSide, 10);
      cameraDesired.y += 15;
      if (cameraMode === 'title') {
        titleTime += delta;
        cameraDesired.x += Math.sin(titleTime * 0.18) * 2;
      }
      if (cameraSnapPending) camera.position.copy(cameraDesired);
      else camera.position.lerp(cameraDesired, 1 - Math.exp(-1.4 * delta));
      cameraSnapPending = false;
      camera.lookAt(cameraTarget);
      return;
    }
    if (cameraMode === 'grid') {
      track.pointAt(-7, 0, cameraTarget);
      cameraTarget.y += 1.2;
      var gridTangent = track.tangentAt(-7, new THREE.Vector3());
      var gridSide = new THREE.Vector3(-gridTangent.z, 0, gridTangent.x).normalize();
      cameraDesired.copy(cameraTarget).addScaledVector(gridTangent, -26).addScaledVector(gridSide, 11);
      cameraDesired.y += 15;
      if (cameraSnapPending) camera.position.copy(cameraDesired);
      else camera.position.lerp(cameraDesired, 1 - Math.exp(-3 * delta));
      cameraSnapPending = false;
      camera.lookAt(cameraTarget);
      return;
    }
    if (cameraMode === 'finish') {
      finishElapsed += delta;
      track.pointAt(player.dist - 6, 9, cameraDesired);
      cameraDesired.y += 12;
      track.pointAt(player.dist + 1, 0, cameraTarget);
      cameraTarget.y += 1.2;
      if (cameraSnapPending) camera.position.copy(cameraDesired);
      else camera.position.lerp(cameraDesired, 1 - Math.exp(-1.4 * delta));
      cameraSnapPending = false;
      camera.lookAt(cameraTarget);
      return;
    }
    var distanceBehind = player.drift.active ? 8 : 11;
    track.pointAt(player.dist - distanceBehind, player.lateral * 0.55, cameraDesired);
    cameraDesired.y += height;
    track.pointAt(look, player.lateral, cameraTarget);
    cameraTarget.y += 1.2;
    var shake = cameraShake;
    cameraDesired.x += (random() - 0.5) * shake;
    cameraDesired.y += (random() - 0.5) * shake * 0.5;
    cameraShake = Math.max(0, cameraShake - delta * 1.4);
    if (cameraSnapPending) camera.position.copy(cameraDesired);
    else camera.position.lerp(cameraDesired, 1 - Math.exp(-5.5 * delta));
    cameraSnapPending = false;
    camera.lookAt(cameraTarget);
    if (player.boostTimer > 0 || player.drift.active) fov = 70;
    camera.fov = damp(camera.fov, fov, 3.4, delta);
    camera.updateProjectionMatrix();
    sun.position.set(player.kart.group.position.x - 35, 55, player.kart.group.position.z + 20);
    sun.target.position.copy(player.kart.group.position);
    sun.target.updateMatrixWorld();
  }

  function updateRunning(delta) {
    var scaledDelta = delta * modeScale;
    var slices = Math.max(1, Math.ceil(scaledDelta / (1 / 60)));
    var step = scaledDelta / slices;
    for (var i = 0; i < slices; i += 1) {
      elapsed += step;
      raceTime += step;
      for (var r = 0; r < racers.length; r += 1) updateRacer(racers[r], step);
      updateContacts();
      updateProjectiles(step);
      updateLapAndFinish();
      if (state === 'finished') break;
    }
    updateBoxes(scaledDelta);
    updateParticles(scaledDelta);
    updateHud();
  }

  function updateShotMode() {
    if (shotMode === 'cover') {
      document.body.classList.add('shot-cover');
      state = 'title';
      cameraMode = 'cover';
      coverPlace();
      hud.showTitle();
    } else if (shotMode === 'grid') {
      document.body.classList.add('shot-grid');
      hud.hideTitle();
      gridPlace();
      state = 'countdown';
      countdownValue = 3;
      hud.setCountdown('READY', false);
      cameraMode = 'grid';
    } else if (shotMode === 'drift') {
      document.body.classList.add('shot-drift');
      hud.hideTitle();
      gridPlace();
      var bend = strongestBend();
      var player = racers[0];
      setPosition(player, track.length + bend, 1.3);
      player.speed = 30;
      player.drift.active = true;
      player.drift.direction = 1;
      player.drift.charge = 2.32;
      player.drift.tier = 3;
      for (var i = 1; i < racers.length; i += 1) {
        setPosition(racers[i], i < 3 ? track.length + bend + (3 - i) * 7 : track.length + bend - (i - 2) * 8, (i % 2 ? -1 : 1) * 2.6);
        racers[i].speed = 25;
      }
      state = 'racing';
      raceTime = 73;
      lastPlayerLap = 2;
      cameraMode = 'chase';
      hud.banner('GOLD CHARGING', '#ffc64d', 60);
      for (var p = 0; p < 12; p += 1) { emitSmoke(player, 2); emitSparks(player, 3, 2); }
      for (var m = 0; m < 24; m += 1) laySkid(player);
      updateHud();
    } else if (shotMode === 'finish') {
      document.body.classList.add('shot-finish');
      hud.hideTitle();
      gridPlace();
      for (var i = 1; i < racers.length; i += 1) setPosition(racers[i], track.length * 3 - 10 - i * 3, (i % 2 ? -1 : 1) * 2.5);
      setPosition(racers[0], track.length * 3, 0);
      racers[0].finished = true;
      racers[0].finishTime = 104.2;
      state = 'finished';
      raceTime = 104.2;
      cameraMode = 'finish';
      hud.showFinish('1ST', 'CHAMPION', 'PLACE 1ST OF 8  ·  TIME 1:44.20  ·  BEST LAP 0:33.18');
      burstConfetti();
    }
  }

  function strongestBend() {
    var bestDistance = 90;
    var bestMagnitude = 0;
    for (var distance = 0; distance < track.length; distance += 12) {
      var magnitude = Math.abs(track.curvatureAt(distance));
      if (magnitude > bestMagnitude) { bestMagnitude = magnitude; bestDistance = distance; }
    }
    return bestDistance;
  }

  function startFpsProbe(seconds) {
    var times = [];
    var begun = performance.now();
    setQuality('medium');
    gridPlace();
    state = 'racing';
    cameraMode = 'chase';
    fpsProbe = { begun: begun, end: begun + (seconds || 5) * 1000, times: times };
  }

  function renderFrame(now) {
    frameHandle = window.requestAnimationFrame(renderFrame);
    var rawDelta = clock.getDelta();
    var delta = clamp(rawDelta, 0, 0.05);
    if (!paused) {
      elapsed += delta;
      if (state === 'countdown') updateCountdown(delta);
      else if (state === 'racing') updateRunning(delta);
      else if (state === 'finished') {
        finishElapsed += delta;
        for (var i = 0; i < racers.length; i += 1) updateRacer(racers[i], delta);
        updateParticles(delta);
        updateBoxes(delta);
        updateHud();
      } else updateParticles(delta);
      if (environment && environment.update) environment.update(elapsed, delta);
    }
    updateCamera(delta);
    renderer.render(scene, camera);
    if (fpsProbe) {
      fpsProbe.times.push(now);
      if (now >= fpsProbe.end) {
        var intervals = [];
        for (var i = 1; i < fpsProbe.times.length; i += 1) intervals.push(fpsProbe.times[i] - fpsProbe.times[i - 1]);
        intervals.sort(function (a, b) { return a - b; });
        var percentile = intervals[Math.floor(intervals.length * 0.95)] || 16.7;
        window.__fpsResult = { avg: intervals.length ? 1000 / (intervals.reduce(function (sum, value) { return sum + value; }, 0) / intervals.length) : 0, min: 1000 / percentile, frames: fpsProbe.times.length, quality: quality };
        fpsProbe = null;
      }
    }
  }

  Race.boot = function () {
    createScene();
    installHud();
    installInput();
    setQuality('medium');
    if (shotMode) updateShotMode();
    else if (autoMode) {
      gridPlace();
      startRace(true);
    } else showTitle();
    if (query.get('fps') === '1') startFpsProbe(5);
    window.__fpsProbe = startFpsProbe;
    renderer.render(scene, camera);
    frameHandle = window.requestAnimationFrame(renderFrame);
  };
})();



