(function () {
  'use strict';

  var Solaris = window.Solaris = window.Solaris || {};
  var materialCache = Object.create(null);
  var TAU = Math.PI * 2;

  Solaris.Karts = Solaris.Karts || {};
  var Karts = Solaris.Karts;

  Karts.ROSTER = [
    { name: 'EMBER', short: 'EMBER', number: 7, body: 0xf06a24, accent: 0x20b9b0, helmet: 0xf27732, smoke: 0xf28a32, isPlayer: true },
    { name: 'DUCHESS DYNAMO', short: 'DUCHESS', number: 1, body: 0x7134a8, accent: 0xe7bb51, helmet: 0x8a48ba, smoke: 0xb479e8, isBoss: true },
    { name: 'TEAL TEMPEST', short: 'TEMPEST', number: 3, body: 0x16aeb0, accent: 0xe5f3e9, helmet: 0x20babb, smoke: 0x49e3e2 },
    { name: 'BRUISER', short: 'BRUISER', number: 8, body: 0xb52d35, accent: 0xf1a04c, helmet: 0xc5383d, smoke: 0xc76b68 },
    { name: 'PHANTOM', short: 'PHANTOM', number: 13, body: 0x172b45, accent: 0x26e6ed, helmet: 0x111e32, smoke: 0x6767c5 },
    { name: 'SUNNY', short: 'SUNNY', number: 5, body: 0xf2c52b, accent: 0xfff4dc, helmet: 0xf0ce43, smoke: 0xe9d49b },
    { name: 'VOLTAGE', short: 'VOLTAGE', number: 9, body: 0x176fd2, accent: 0xffd238, helmet: 0x237fe0, smoke: 0x309de8 },
    { name: 'RUSTBUCKET', short: 'RUST', number: 66, body: 0x825337, accent: 0xc47748, helmet: 0x795035, smoke: 0x88766a }
  ];

  function mat(color, options) {
    var opts = options || {};
    var key = [color, opts.metalness || 0, opts.roughness || 0.38,
      opts.emissive || 0, opts.transparent ? 1 : 0, opts.opacity || 1].join(':');
    if (!materialCache[key]) {
      materialCache[key] = new THREE.MeshStandardMaterial({
        color: color,
        metalness: opts.metalness === undefined ? 0.12 : opts.metalness,
        roughness: opts.roughness === undefined ? 0.38 : opts.roughness,
        emissive: opts.emissive || 0x000000,
        transparent: !!opts.transparent,
        opacity: opts.opacity === undefined ? 1 : opts.opacity,
        side: opts.side || THREE.FrontSide
      });
    }
    return materialCache[key];
  }

  function box(parent, x, y, z, sx, sy, sz, material, bevel) {
    var geometry = new THREE.BoxGeometry(sx, sy, sz, 2, 1, 2);
    var mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    if (bevel) mesh.scale.set(1, 1, 1);
    parent.add(mesh);
    return mesh;
  }

  function sphere(parent, x, y, z, sx, sy, sz, material, segments) {
    var geometry = new THREE.SphereGeometry(1, segments || 16, Math.max(8, Math.floor((segments || 16) * 0.65)));
    var mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.scale.set(sx, sy, sz);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }

  function cylinder(parent, x, y, z, radiusTop, radiusBottom, height, material, radial) {
    var mesh = new THREE.Mesh(new THREE.CylinderGeometry(radiusTop, radiusBottom, height, radial || 12), material);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }

  function tube(parent, points, radius, material, segments) {
    var curve = new THREE.CatmullRomCurve3(points);
    var mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, segments || 14, radius, 7, false), material);
    mesh.castShadow = true;
    parent.add(mesh);
    return mesh;
  }

  function stripe(parent, x, y, z, sx, sy, sz, color, rotationY) {
    var mesh = box(parent, x, y, z, sx, sy, sz, mat(color, { roughness: 0.3 }));
    if (rotationY) mesh.rotation.y = rotationY;
    return mesh;
  }

  function buildWheel(radius, width, hubColor, spokeCount, whitewall) {
    var root = new THREE.Group();
    var tyre = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, width, 20, 2), mat(0x20242a, { roughness: 0.78 }));
    tyre.rotation.z = Math.PI / 2;
    tyre.castShadow = true;
    root.add(tyre);
    var sideX = width * 0.53;
    for (var side = -1; side <= 1; side += 2) {
      if (whitewall) {
        var wall = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.78, radius * 0.12, 6, 20), mat(0xf5eee0, { roughness: 0.48 }));
        wall.position.x = side * sideX;
        wall.rotation.y = Math.PI / 2;
        root.add(wall);
      }
      var rim = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.62, radius * 0.62, width * 0.12, 16), mat(hubColor, { metalness: 0.48, roughness: 0.3 }));
      rim.rotation.z = Math.PI / 2;
      rim.position.x = side * sideX;
      root.add(rim);
      for (var i = 0; i < spokeCount; i += 1) {
        var angle = i * TAU / spokeCount;
        var spoke = box(root, side * (sideX + width * 0.045), Math.sin(angle) * radius * 0.39,
          Math.cos(angle) * radius * 0.39, width * 0.09, radius * 0.08, radius * 0.48,
          mat(hubColor, { metalness: 0.52, roughness: 0.28 }));
        spoke.rotation.x = -angle;
      }
      var cap = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.16, 12, 8), mat(0xd9d6d0, { metalness: 0.55 }));
      cap.position.x = side * (sideX + width * 0.08);
      root.add(cap);
    }
    return root;
  }

  function addSeat(parent, dark) {
    var seatMat = mat(dark || 0x25272d, { roughness: 0.72 });
    box(parent, 0, 0.57, -0.18, 0.62, 0.23, 0.58, seatMat);
    box(parent, 0, 0.78, -0.42, 0.54, 0.53, 0.16, seatMat);
    var steering = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.035, 6, 14), mat(0x262a30, { metalness: 0.3 }));
    steering.position.set(0, 0.83, 0.38);
    steering.rotation.x = 0.95;
    parent.add(steering);
    cylinder(parent, 0, 0.77, 0.38, 0.045, 0.045, 0.18, mat(0x777b7e, { metalness: 0.5 }), 8).rotation.x = Math.PI / 2;
    return steering;
  }

  function addDriver(parent, helmetColor, variant, suitColor) {
    var driver = new THREE.Group();
    driver.position.set(0, 0.68, -0.12);
    parent.add(driver);
    var suit = mat(suitColor || 0x313c51, { roughness: 0.62 });
    sphere(driver, 0, 0.02, 0, 0.25, 0.32, 0.22, suit, 18);
    var armMat = mat(suitColor || 0x313c51, { roughness: 0.62 });
    tube(driver, [new THREE.Vector3(-0.16, 0.1, 0.02), new THREE.Vector3(-0.25, -0.02, 0.18), new THREE.Vector3(-0.19, -0.1, 0.36)], 0.075, armMat, 9);
    tube(driver, [new THREE.Vector3(0.16, 0.1, 0.02), new THREE.Vector3(0.25, -0.02, 0.18), new THREE.Vector3(0.19, -0.1, 0.36)], 0.075, armMat, 9);
    var helmet = sphere(driver, 0, 0.39, 0.02, 0.26, 0.25, 0.27, mat(helmetColor), 20);
    sphere(driver, 0, 0.37, 0.255, 0.2, 0.105, 0.045, mat(0x14232d, { metalness: 0.24, roughness: 0.25 }), 16);
    if (variant === 'crown') {
      sphere(driver, 0, 0.62, 0.02, 0.19, 0.07, 0.2, mat(0xe5bd53, { metalness: 0.42 }), 12);
      for (var c = -1; c <= 1; c += 1) sphere(driver, c * 0.1, 0.69, 0.02, 0.045, 0.09, 0.05, mat(0xe5bd53), 8);
    } else if (variant === 'stripe' || variant === 'teal') {
      stripe(driver, 0, 0.59, 0.01, 0.07, 0.035, 0.36, variant === 'teal' ? 0x20b9b0 : 0xf5eee0);
    } else if (variant === 'bolt') {
      stripe(driver, 0.13, 0.43, 0.23, 0.06, 0.13, 0.04, 0xffd238, 0.35);
    } else {
      stripe(driver, 0, 0.61, 0.01, 0.08, 0.035, 0.32, helmetColor === 0x111e32 ? 0x26e6ed : 0xf4f1df);
    }
    driver.userData.helmet = helmet;
    return driver;
  }

  function makeNumberTexture(number, color) {
    var canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 96;
    var context = canvas.getContext('2d');
    context.fillStyle = '#f8f3e4';
    context.fillRect(0, 0, 128, 96);
    context.strokeStyle = '#28262a';
    context.lineWidth = 7;
    context.strokeRect(4, 4, 120, 88);
    context.fillStyle = '#' + color.toString(16).padStart(6, '0');
    context.font = 'bold 55px sans-serif';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText(String(number), 64, 49);
    var texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  }

  function addNumberPlates(parent, rosterEntry) {
    var texture = makeNumberTexture(rosterEntry.number, rosterEntry.body);
    var plateMaterial = new THREE.MeshStandardMaterial({ map: texture, roughness: 0.52, metalness: 0.03 });
    var sideGeometry = new THREE.PlaneGeometry(0.42, 0.31);
    [-1, 1].forEach(function (side) {
      var plate = new THREE.Mesh(sideGeometry, plateMaterial);
      plate.position.set(side * 0.78, 0.64, -0.06);
      plate.rotation.y = side * Math.PI / 2;
      parent.add(plate);
    });
    var rear = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.35), plateMaterial);
    rear.position.set(0, 0.58, -1.43);
    rear.rotation.y = Math.PI;
    parent.add(rear);
  }

  function addShadow(parent) {
    var shadow = new THREE.Mesh(new THREE.CircleGeometry(1.25, 28), mat(0x11131a, { roughness: 1, transparent: true, opacity: 0.3 }));
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.025;
    shadow.scale.set(1.34, 0.76, 1);
    parent.add(shadow);
  }

  function buildEmber(body, entry) {
    var paint = mat(entry.body, { metalness: 0.2 });
    box(body, 0, 0.48, -0.02, 1.12, 0.34, 1.72, paint);
    var nose = new THREE.Mesh(new THREE.ConeGeometry(0.49, 1.0, 12), paint);
    nose.rotation.x = -Math.PI / 2;
    nose.position.set(0, 0.47, 1.18);
    nose.castShadow = true;
    body.add(nose);
    box(body, 0, 0.35, 1.69, 1.58, 0.12, 0.24, mat(0x23272d, { metalness: 0.3 }));
    box(body, 0, 0.98, -1.08, 1.35, 0.16, 0.34, paint);
    box(body, 0, 1.13, -1.08, 1.78, 0.12, 0.3, paint);
    [-0.55, 0.55].forEach(function (x) { cylinder(body, x, 0.9, -1.08, 0.055, 0.055, 0.48, mat(0x262a30), 8); });
    stripe(body, 0, 0.662, 0.12, 0.13, 0.025, 2.8, entry.accent);
    addSeat(body);
    addDriver(body, entry.helmet, 'teal', entry.body);
    return { wheelRadius: 0.34, wheelWidth: 0.22 };
  }

  function buildDuchess(body, entry) {
    var paint = mat(entry.body, { metalness: 0.24, roughness: 0.32 });
    sphere(body, 0, 0.52, -0.05, 0.65, 0.3, 1.55, paint, 22);
    var bow = new THREE.Mesh(new THREE.ConeGeometry(0.58, 1.18, 16), paint);
    bow.rotation.x = -Math.PI / 2;
    bow.position.set(0, 0.48, 1.12);
    body.add(bow);
    box(body, 0, 0.78, -1.18, 1.22, 0.14, 0.35, paint);
    var gold = mat(entry.accent, { metalness: 0.5, roughness: 0.28 });
    for (var side = -1; side <= 1; side += 2) {
      tube(body, [new THREE.Vector3(side * 0.43, 0.62, 1.1), new THREE.Vector3(side * 0.54, 0.8, 0.45), new THREE.Vector3(side * 0.48, 0.76, -1.1)], 0.055, gold, 16);
      sphere(body, side * 0.77, 0.64, 0.25, 0.36, 0.19, 0.65, paint, 16);
    }
    // A high arched spoiler gives the elegant racer its unmistakable crown outline.
    tube(body, [new THREE.Vector3(-0.72, 0.95, -1.13), new THREE.Vector3(-0.65, 1.55, -1.1), new THREE.Vector3(0, 1.72, -1.1), new THREE.Vector3(0.65, 1.55, -1.1), new THREE.Vector3(0.72, 0.95, -1.13)], 0.075, gold, 20);
    [-1, 1].forEach(function (side) { sphere(body, side * 0.65, 1.55, -1.1, 0.12, 0.12, 0.12, mat(0x9cdaff, { emissive: 0x26496b }), 12); });
    stripe(body, 0, 0.78, -0.05, 0.1, 0.025, 1.9, entry.accent);
    addSeat(body, 0x30263a);
    addDriver(body, entry.helmet, 'crown', entry.body);
    return { wheelRadius: 0.35, wheelWidth: 0.23 };
  }

  function buildTempest(body, entry) {
    var paint = mat(entry.body, { metalness: 0.16, roughness: 0.32 });
    // Raised hull and a lifted bow make the boat shape read clearly from the side.
    sphere(body, 0, 0.51, -0.05, 0.64, 0.31, 1.36, paint, 20);
    var bow = new THREE.Mesh(new THREE.ConeGeometry(0.52, 1.15, 12), paint);
    bow.rotation.x = -Math.PI / 2;
    bow.position.set(0, 0.7, 1.08);
    body.add(bow);
    box(body, 0, 0.78, -0.7, 0.16, 0.85, 0.62, paint);
    for (var side = -1; side <= 1; side += 2) {
      tube(body, [new THREE.Vector3(side * 0.49, 0.55, -1.05), new THREE.Vector3(side * 0.58, 0.56, -0.2), new THREE.Vector3(side * 0.5, 0.64, 0.9)], 0.065, mat(entry.accent), 16);
      cylinder(body, side * 0.34, 0.86, -1.03, 0.12, 0.12, 0.55, mat(0x30393a, { metalness: 0.44 }), 12);
      cylinder(body, side * 0.34, 1.17, -1.03, 0.15, 0.12, 0.12, mat(0x424a49, { metalness: 0.5 }), 12);
    }
    tube(body, [new THREE.Vector3(0, 0.88, -0.56), new THREE.Vector3(0, 1.55, -0.92), new THREE.Vector3(0, 1.22, -1.35)], 0.09, paint, 10);
    addSeat(body);
    addDriver(body, entry.helmet, 'stripe', entry.body);
    return { wheelRadius: 0.34, wheelWidth: 0.22 };
  }

  function buildBruiser(body, entry) {
    var paint = mat(entry.body, { metalness: 0.12, roughness: 0.42 });
    box(body, 0, 0.56, -0.04, 1.52, 0.48, 1.62, paint);
    box(body, 0, 0.38, 1.01, 1.9, 0.16, 0.2, mat(0x414448, { metalness: 0.35 }));
    for (var side = -1; side <= 1; side += 2) {
      cylinder(body, side * 0.84, 0.54, 1.1, 0.12, 0.12, 0.22, mat(0xd8aa61, { metalness: 0.4 }), 10).rotation.z = Math.PI / 2;
      tube(body, [new THREE.Vector3(side * 0.58, 0.71, -0.65), new THREE.Vector3(side * 0.64, 1.5, -0.58), new THREE.Vector3(side * 0.56, 1.62, 0.42), new THREE.Vector3(side * 0.54, 0.78, 0.73)], 0.06, mat(0x36383a, { metalness: 0.35 }), 10);
    }
    tube(body, [new THREE.Vector3(-0.58, 1.52, -0.58), new THREE.Vector3(0, 1.7, -0.58), new THREE.Vector3(0.58, 1.52, -0.58)], 0.06, mat(0x36383a), 10);
    addSeat(body, 0x302427);
    addDriver(body, entry.helmet, 'stripe', entry.body);
    return { wheelRadius: 0.4, wheelWidth: 0.32, rearRadius: 0.5, frontRadius: 0.31, halfWidth: 1.04 };
  }

  function buildPhantom(body, entry, effects) {
    var paint = mat(entry.body, { metalness: 0.4, roughness: 0.23 });
    sphere(body, 0, 0.48, -0.02, 0.58, 0.24, 1.52, paint, 22);
    var nose = new THREE.Mesh(new THREE.ConeGeometry(0.48, 1.16, 14), paint);
    nose.rotation.x = -Math.PI / 2;
    nose.position.set(0, 0.46, 1.17);
    body.add(nose);
    sphere(body, 0, 0.78, -0.08, 0.43, 0.3, 0.74, mat(0x087b91, { metalness: 0.32, roughness: 0.16, transparent: true, opacity: 0.78 }), 20);
    box(body, 0, 0.77, -1.31, 0.12, 0.78, 0.18, paint);
    box(body, 0, 0.98, -1.29, 0.86, 0.1, 0.26, paint);
    box(body, 0, 0.34, 0, 0.95, 0.055, 2.45, mat(entry.accent, { emissive: entry.accent, roughness: 0.24 }));
    var glow = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 3.0), mat(entry.accent, { emissive: entry.accent, transparent: true, opacity: 0.22, side: THREE.DoubleSide }));
    glow.rotation.x = -Math.PI / 2;
    glow.position.y = 0.11;
    effects.glow = glow;
    body.add(glow);
    // The helmet remains low under the tinted canopy, visible as a dark hint inside.
    addSeat(body, 0x101a29);
    addDriver(body, entry.helmet, 'stripe', entry.body).position.y = 0.43;
    return { wheelRadius: 0.33, wheelWidth: 0.2 };
  }

  function buildSunny(body, entry) {
    var paint = mat(entry.body, { metalness: 0.13, roughness: 0.34 });
    sphere(body, 0, 0.56, -0.05, 0.66, 0.43, 1.2, paint, 24);
    sphere(body, 0, 0.74, 0.56, 0.55, 0.28, 0.72, paint, 20);
    sphere(body, 0, 0.78, -0.66, 0.55, 0.25, 0.52, paint, 20);
    var chrome = mat(0xc7d0d0, { metalness: 0.72, roughness: 0.24 });
    tube(body, [new THREE.Vector3(-0.65, 0.39, 1.03), new THREE.Vector3(0, 0.35, 1.12), new THREE.Vector3(0.65, 0.39, 1.03)], 0.07, chrome, 12);
    tube(body, [new THREE.Vector3(-0.59, 0.39, -1.08), new THREE.Vector3(0, 0.34, -1.16), new THREE.Vector3(0.59, 0.39, -1.08)], 0.07, chrome, 12);
    addSeat(body, 0x38352b);
    addDriver(body, entry.helmet, 'stripe', entry.body);
    return { wheelRadius: 0.29, wheelWidth: 0.2, whitewall: true };
  }

  function buildVoltage(body, entry, effects) {
    var paint = mat(entry.body, { metalness: 0.25, roughness: 0.3 });
    box(body, 0, 0.51, -0.03, 1.18, 0.36, 1.72, paint);
    for (var side = -1; side <= 1; side += 2) {
      tube(body, [new THREE.Vector3(side * 0.53, 0.48, -1.1), new THREE.Vector3(side * 0.69, 0.61, -0.55), new THREE.Vector3(side * 0.65, 0.46, 0.23), new THREE.Vector3(side * 0.56, 0.52, 1.0)], 0.04, mat(0xffd238, { metalness: 0.5 }), 18);
      for (var ring = 0; ring < 3; ring += 1) {
        var coil = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.045, 7, 14), mat(0xd07b42, { metalness: 0.62, roughness: 0.28 }));
        coil.position.set(side * 0.28, 0.88, -0.95 - ring * 0.2);
        coil.rotation.x = Math.PI / 2;
        body.add(coil);
      }
    }
    var sparks = [];
    [-1, 1].forEach(function (side) {
      var spark = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 8), mat(0xffed78, { emissive: 0xffc331, transparent: true, opacity: 0.9 }));
      spark.position.set(side * 0.28, 1.1, -1.38);
      body.add(spark);
      sparks.push(spark);
      tube(body, [new THREE.Vector3(side * 0.55, 0.5, -0.2), new THREE.Vector3(side * 0.76, 0.62, 0.0), new THREE.Vector3(side * 0.66, 0.44, 0.28), new THREE.Vector3(side * 0.82, 0.52, 0.46)], 0.045, mat(entry.accent, { metalness: 0.3 }), 12);
      stripe(body, side * 0.68, 0.67, 0.45, 0.12, 0.08, 0.32, entry.accent, side * 0.65);
    });
    effects.sparks = sparks;
    addSeat(body);
    addDriver(body, entry.helmet, 'bolt', entry.body);
    return { wheelRadius: 0.32, wheelWidth: 0.21 };
  }

  function buildRustbucket(body, entry) {
    var paint = mat(entry.body, { metalness: 0.12, roughness: 0.48 });
    box(body, 0, 0.5, 0.38, 1.2, 0.35, 1.65, paint);
    box(body, 0, 0.59, -0.7, 1.34, 0.43, 0.66, paint);
    box(body, 0, 0.67, 0.56, 1.08, 0.3, 0.92, mat(0x935f3d, { roughness: 0.52 }));
    box(body, 0, 0.39, -1.1, 0.94, 0.22, 0.3, mat(0x3d3937, { metalness: 0.36 }));
    for (var side = -1; side <= 1; side += 2) {
      tube(body, [new THREE.Vector3(side * 0.63, 0.37, 0.9), new THREE.Vector3(side * 0.78, 0.35, 0.1), new THREE.Vector3(side * 0.82, 0.39, -0.85)], 0.075, mat(0x77716a, { metalness: 0.5 }), 14);
      cylinder(body, side * 0.28, 0.85, 0.11, 0.19, 0.16, 0.42, mat(0x4a4945, { metalness: 0.52 }), 12);
      for (var trumpet = -1; trumpet <= 1; trumpet += 2) {
        cylinder(body, side * 0.18, 1.12, 0.1 + trumpet * 0.13, 0.12, 0.07, 0.22, mat(0xaaa49a, { metalness: 0.58 }), 10);
      }
      for (var rivet = 0; rivet < 5; rivet += 1) sphere(body, side * 0.69, 0.67, -0.94 + rivet * 0.32, 0.035, 0.035, 0.035, mat(0xc7aa75, { metalness: 0.54 }), 8);
    }
    box(body, 0, 0.45, 1.18, 1.5, 0.13, 0.2, mat(0x79736c, { metalness: 0.48 }));
    addSeat(body, 0x342b26);
    addDriver(body, entry.helmet, 'stripe', entry.body);
    return { wheelRadius: 0.36, wheelWidth: 0.24, rearRadius: 0.42, frontRadius: 0.33, mismatched: true };
  }

  function countTriangles(object3d) {
    var total = 0;
    object3d.traverse(function (node) {
      if (!node.isMesh || !node.geometry) return;
      var geometry = node.geometry;
      if (geometry.index) total += geometry.index.count / 3;
      else if (geometry.attributes.position) total += geometry.attributes.position.count / 3;
    });
    return Math.round(total);
  }

  function addLamp(parent, x, y, z, material) {
    var lamp = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 8), material);
    lamp.position.set(x, y, z);
    parent.add(lamp);
    return lamp;
  }

  Karts.countTriangles = countTriangles;
  Karts.buildKart = function (index) {
    var entry = Karts.ROSTER[index];
    if (!entry) throw new RangeError('Kart index must be from 0 through 7.');

    var group = new THREE.Group();
    group.name = entry.name;
    var bodyGroup = new THREE.Group();
    bodyGroup.position.y = 0.12;
    group.add(bodyGroup);
    var effects = { sparks: [], glow: null };
    var specs;
    switch (index) {
      case 0: specs = buildEmber(bodyGroup, entry); break;
      case 1: specs = buildDuchess(bodyGroup, entry); break;
      case 2: specs = buildTempest(bodyGroup, entry); break;
      case 3: specs = buildBruiser(bodyGroup, entry); break;
      case 4: specs = buildPhantom(bodyGroup, entry, effects); break;
      case 5: specs = buildSunny(bodyGroup, entry); break;
      case 6: specs = buildVoltage(bodyGroup, entry, effects); break;
      default: specs = buildRustbucket(bodyGroup, entry); break;
    }

    var wheels = [];
    var halfWidth = specs.halfWidth || 0.84;
    var frontZ = 1.0;
    var rearZ = -1.0;
    for (var axle = 0; axle < 2; axle += 1) {
      var front = axle === 0;
      for (var side = -1; side <= 1; side += 2) {
        var radius = front ? (specs.frontRadius || specs.wheelRadius) : (specs.rearRadius || specs.wheelRadius);
        var width = specs.wheelWidth || 0.22;
        if (specs.mismatched && front && side < 0) radius *= 0.94;
        if (specs.mismatched && !front && side > 0) radius *= 1.08;
        var steer = new THREE.Group();
        steer.position.set(side * halfWidth, radius, front ? frontZ : rearZ);
        var spin = new THREE.Group();
        steer.add(spin);
        var hub = specs.mismatched && side < 0 ? 0xc0b9aa : (specs.mismatched ? 0xa65c3f : (entry.accent || 0xaaaeb1));
        var wheelMesh = buildWheel(radius, width, hub, front ? 6 : 8, !!specs.whitewall);
        spin.add(wheelMesh);
        bodyGroup.add(steer);
        wheels.push({ mesh: steer, radius: radius, front: front, spin: spin, side: side });
      }
    }

    var tailMat = mat(0xf52e3b, { emissive: 0x7c0910, roughness: 0.25 });
    var brakeMat = new THREE.MeshStandardMaterial({ color: 0xff3942, emissive: 0x6d0810, roughness: 0.25 });
    var brakeLights = [];
    [-0.43, 0.43].forEach(function (x) {
      addLamp(bodyGroup, x, 0.59, -1.35, tailMat);
      brakeLights.push(addLamp(bodyGroup, x, 0.53, -1.39, brakeMat));
    });

    addNumberPlates(bodyGroup, entry);
    addShadow(group);

    var exhausts = [];
    if (index === 2) {
      exhausts.push(new THREE.Vector3(-0.34, 1.16, -1.03), new THREE.Vector3(0.34, 1.16, -1.03));
    } else if (index === 7) {
      exhausts.push(new THREE.Vector3(-0.8, 0.39, -0.85), new THREE.Vector3(0.8, 0.39, -0.85));
    } else {
      exhausts.push(new THREE.Vector3(-0.34, 0.55, -1.38), new THREE.Vector3(0.34, 0.55, -1.38));
    }
    var smokeSpots = [new THREE.Vector3(-halfWidth * 0.72, 0.28, -1.0), new THREE.Vector3(halfWidth * 0.72, 0.28, -1.0)];
    var bodyMaterial = mat(entry.body);
    var clockPhase = index * 0.73;

    function setBrake(on) {
      var level = on ? 1.55 : 0.22;
      brakeMat.emissive.setRGB(0.45 * level, 0.035 * level, 0.045 * level);
      brakeLights.forEach(function (lamp) { lamp.material = brakeMat; });
    }

    function setLean(roll, pitch) {
      bodyGroup.rotation.z = roll;
      bodyGroup.rotation.x = pitch;
    }

    function spinWheels(distanceDelta, steerAngle) {
      wheels.forEach(function (wheel) {
        wheel.spin.rotation.x -= distanceDelta / wheel.radius;
        if (wheel.front) wheel.mesh.rotation.y = steerAngle;
      });
    }

    function update(elapsed, speedRatio) {
      var wave = Math.sin(elapsed * 4.2 + clockPhase);
      var bob = wave * 0.018 * Math.min(1, Math.abs(speedRatio || 0));
      bodyGroup.position.y = 0.12 + bob;
      if (effects.glow) effects.glow.material.opacity = 0.13 + (0.1 + 0.07 * wave) * Math.min(1, Math.abs(speedRatio || 0));
      effects.sparks.forEach(function (spark, sparkIndex) {
        var flicker = 0.35 + 0.65 * Math.max(0, Math.sin(elapsed * 10 + clockPhase + sparkIndex * 2.1));
        spark.scale.setScalar(flicker);
        spark.material.opacity = flicker;
      });
      if (index === 1) {
        var jewelPulse = 0.78 + 0.22 * (0.5 + 0.5 * wave);
        bodyGroup.children.forEach(function (child) {
          if (child.geometry && child.geometry.type === 'SphereGeometry' && child.position.y > 1.4) child.scale.setScalar(jewelPulse * 0.12);
        });
      }
    }

    // Mark the paint material to make its reuse explicit for future palette tuning.
    bodyMaterial.userData.kartPaint = true;
    var result = {
      group: group,
      bodyGroup: bodyGroup,
      wheels: wheels,
      triangles: countTriangles(group),
      exhausts: exhausts,
      smokeSpots: smokeSpots,
      setBrake: setBrake,
      setLean: setLean,
      spinWheels: spinWheels,
      update: update
    };
    return result;
  };
}());
