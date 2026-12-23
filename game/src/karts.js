(function (global) {
  'use strict';

  const THREE = global.THREE;
  if (!THREE) throw new Error('SolarisKarts requires THREE');

  const ROSTER = [
    { name: 'EMBER', number: 7, smokeColor: 0xff7837, boostTint: 0xff8b3d },
    { name: 'DUCHESS DYNAMO', number: 1, smokeColor: 0xa45cff, boostTint: 0xd18cff },
    { name: 'TEAL TEMPEST', number: 3, smokeColor: 0x34e2db, boostTint: 0x48fff0 },
    { name: 'BRUISER', number: 8, smokeColor: 0xb94c49, boostTint: 0xff6557 },
    { name: 'PHANTOM', number: 13, smokeColor: 0x7669df, boostTint: 0x5ceaff },
    { name: 'SUNNY', number: 5, smokeColor: 0xffd77a, boostTint: 0xffefad },
    { name: 'VOLTAGE', number: 9, smokeColor: 0x238cff, boostTint: 0x59adff },
    { name: 'RUSTBUCKET', number: 66, smokeColor: 0x8b7160, boostTint: 0xe08a4b }
  ];

  const geometryCache = new Map();
  const materialCache = new Map();

  function cachedGeometry(key, create) {
    if (!geometryCache.has(key)) geometryCache.set(key, create());
    return geometryCache.get(key);
  }

  function cachedMaterial(key, create) {
    if (!materialCache.has(key)) materialCache.set(key, create());
    return materialCache.get(key);
  }

  function mat(color, options) {
    options = Object.assign({}, options || {});
    delete options.clearcoat;
    delete options.clearcoatRoughness;
    const key = JSON.stringify([color, options]);
    return cachedMaterial(key, function () {
      return new THREE.MeshStandardMaterial(Object.assign({
        color: color,
        roughness: 0.36,
        metalness: 0.08
      }, options));
    });
  }

  function basic(color, options) {
    options = options || {};
    const key = JSON.stringify(['basic', color, options]);
    return cachedMaterial(key, function () {
      return new THREE.MeshBasicMaterial(Object.assign({ color: color }, options));
    });
  }

  function geomBox(x, y, z) {
    const key = 'box:' + x + ':' + y + ':' + z;
    return cachedGeometry(key, function () { return new THREE.BoxGeometry(x, y, z); });
  }

  function geomCylinder(rt, rb, h, segments) {
    const key = 'cylinder:' + rt + ':' + rb + ':' + h + ':' + segments;
    return cachedGeometry(key, function () {
      return new THREE.CylinderGeometry(rt, rb, h, segments);
    });
  }

  function geomSphere(x, y, z, ws, hs) {
    const key = 'sphere:' + x + ':' + y + ':' + z + ':' + ws + ':' + hs;
    return cachedGeometry(key, function () {
      return new THREE.SphereGeometry(1, ws || 10, hs || 8);
    });
  }

  function geomTorus(radius, tube, radial, tubular) {
    const key = 'torus:' + radius + ':' + tube + ':' + radial + ':' + tubular;
    return cachedGeometry(key, function () {
      return new THREE.TorusGeometry(radius, tube, radial || 7, tubular || 14);
    });
  }

  function mesh(geometry, material, parent, name) {
    const object = new THREE.Mesh(geometry, material);
    object.castShadow = true;
    object.receiveShadow = true;
    if (name) object.name = name;
    parent.add(object);
    return object;
  }

  function addBox(parent, x, y, z, sx, sy, sz, material, name) {
    const object = mesh(geomBox(sx, sy, sz), material, parent, name);
    object.position.set(x, y, z);
    return object;
  }

  function addCyl(parent, x, y, z, radiusTop, radiusBottom, height, material, segments, name) {
    const object = mesh(
      geomCylinder(radiusTop, radiusBottom, height, segments || 12),
      material,
      parent,
      name
    );
    object.position.set(x, y, z);
    return object;
  }

  function addSphere(parent, x, y, z, sx, sy, sz, material, name) {
    const object = mesh(geomSphere(1, 1, 1, 10, 8), material, parent, name);
    object.position.set(x, y, z);
    object.scale.set(sx, sy, sz);
    return object;
  }

  function addCone(parent, x, y, z, radius, height, material, segments, name) {
    const cone = addCyl(parent, x, y, z, 0, radius, height, material, segments || 14, name);
    cone.rotation.x = Math.PI / 2;
    return cone;
  }

  function addTorus(parent, x, y, z, radius, tube, material, rotation, name) {
    const object = mesh(geomTorus(radius, tube, 7, 14), material, parent, name);
    object.position.set(x, y, z);
    if (rotation) object.rotation.set(rotation.x || 0, rotation.y || 0, rotation.z || 0);
    return object;
  }

  function addTube(parent, points, radius, material, radialSegments, name) {
    const curve = new THREE.CatmullRomCurve3(points.map(function (point) {
      return new THREE.Vector3(point[0], point[1], point[2]);
    }));
    const geometry = new THREE.TubeGeometry(curve, Math.max(10, points.length * 5), radius,
      radialSegments || 6, false);
    const object = mesh(geometry, material, parent, name);
    object.castShadow = true;
    return object;
  }

  function wheel(radius, width, options) {
    options = options || {};
    const group = new THREE.Group();
    group.name = 'wheel';
    const tireMaterial = mat(options.color || 0x20242b, {
      roughness: 0.72,
      metalness: 0.01,
      clearcoat: 0.08
    });
    const rimMaterial = mat(options.rimColor || 0xc2cbd2, {
      roughness: 0.27,
      metalness: 0.7
    });
    const dark = mat(0x28313b, { roughness: 0.48, metalness: 0.34 });
    const tire = mesh(
      geomCylinder(radius, radius, width, 18),
      tireMaterial,
      group,
      'tire'
    );
    tire.rotation.z = Math.PI / 2;

    const rimRadius = radius * 0.66;
    [-1, 1].forEach(function (side) {
      const x = side * (width * 0.5 + 0.006);
      const face = mesh(
        geomCylinder(rimRadius, rimRadius, 0.035, 14),
        rimMaterial,
        group,
        'wheel-rim'
      );
      face.rotation.z = Math.PI / 2;
      face.position.x = x;

      const hub = mesh(
        geomCylinder(radius * 0.17, radius * 0.17, 0.045, 10),
        dark,
        group,
        'wheel-hub'
      );
      hub.rotation.z = Math.PI / 2;
      hub.position.x = x + side * 0.024;

      if (options.whitewall) {
        const stripe = mesh(
          geomTorus(radius * 0.82, radius * 0.075, 5, 14),
          basic(0xf3edda),
          group,
          'whitewall'
        );
        stripe.rotation.y = Math.PI / 2;
        stripe.position.x = x + side * 0.021;
      }

      const spokeCount = options.spokes || 6;
      for (let spoke = 0; spoke < spokeCount; spoke += 1) {
        const angle = (spoke / spokeCount) * Math.PI * 2;
        const bar = addBox(
          group,
          x + side * 0.025,
          Math.cos(angle) * rimRadius * 0.43,
          Math.sin(angle) * rimRadius * 0.43,
          0.023,
          0.034,
          rimRadius * 0.82,
          dark,
          'spoke'
        );
        bar.rotation.x = -angle;
      }
    });
    return group;
  }

  function steeringWheel(parent, x, y, z, color, spokes) {
    const group = new THREE.Group();
    group.name = 'steering-wheel';
    group.position.set(x, y, z);
    parent.add(group);

    const rim = addTorus(group, 0, 0, 0, 0.105, 0.018, mat(color, {
      roughness: 0.3,
      metalness: 0.45
    }), { x: Math.PI / 2, y: 0, z: 0 }, 'steering-rim');
    rim.rotation.x = Math.PI / 2;
    addCyl(group, 0, 0, 0, 0.028, 0.028, 0.045,
      mat(0x333944, { metalness: 0.5 }), 12, 'steering-hub');
    const count = spokes || 3;
    for (let i = 0; i < count; i += 1) {
      const a = i * Math.PI * 2 / count;
      const spoke = addBox(group, 0, Math.cos(a) * 0.045, Math.sin(a) * 0.045,
        0.014, 0.014, 0.09, mat(color, { metalness: 0.38 }), 'steering-spoke');
      spoke.rotation.x = -a;
    }
    return group;
  }

  function seat(parent, color, width, height) {
    width = width || 0.34;
    height = height || 0.34;
    const cushion = addBox(parent, 0, 0, 0, width, height, 0.32,
      mat(color, { roughness: 0.54 }), 'seat');
    cushion.position.set(0, 0.38, -0.23);
    addBox(parent, 0, 0.24, -0.37, width * 0.94, 0.3, 0.12,
      mat(color, { roughness: 0.56 }), 'seat-back');
    return cushion;
  }

  function driver(parent, helmetColor, helmetStyle, accentColor) {
    const suit = mat(accentColor || 0x30384a, { roughness: 0.62 });
    addSphere(parent, 0, 0.48, -0.05, 0.19, 0.22, 0.16, suit, 'driver-body');
    const neck = addCyl(parent, 0, 0.65, 0.02, 0.075, 0.075, 0.12,
      mat(0x33333a), 12, 'driver-neck');
    neck.rotation.x = Math.PI / 2;
    const helmet = addSphere(parent, 0, 0.81, 0.055, 0.21, 0.2, 0.2,
      mat(helmetColor, { roughness: 0.23, clearcoat: 0.85 }), 'driver-helmet');
    helmetStyle = helmetStyle || 'plain';
    const accent = mat(accentColor || 0xe8e9ed, {
      roughness: 0.24,
      metalness: 0.18,
      clearcoat: 0.7
    });
    const visor = mat(0x183849, {
      roughness: 0.16,
      metalness: 0.2,
      clearcoat: 1,
      emissive: 0x071a22
    });
    addBox(parent, 0, 0.79, 0.235, 0.29, 0.075, 0.035, visor, 'helmet-visor');

    if (helmetStyle === 'crown') {
      addBox(parent, 0, 0.99, 0.04, 0.25, 0.055, 0.22, accent, 'crown-ridge');
      [-1, 1].forEach(function (side) {
        addSphere(parent, side * 0.13, 0.98, 0.04, 0.045, 0.045, 0.045,
          mat(0xffd366, { metalness: 0.54 }), 'crown-jewel');
      });
    } else if (helmetStyle === 'bolt') {
      addTube(parent, [
        [-0.12, 0.96, 0.17],
        [-0.025, 0.89, 0.2],
        [-0.09, 0.84, 0.22],
        [0.08, 0.73, 0.21]
      ], 0.022, accent, 6, 'helmet-lightning');
    } else if (helmetStyle === 'stripe') {
      addBox(parent, 0, 0.967, 0.06, 0.065, 0.028, 0.29,
        accent, 'helmet-stripe');
    }
    return helmet;
  }

  function numberRoundel(parent, number, color, side) {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const context = canvas.getContext('2d');
    context.clearRect(0, 0, 128, 128);
    context.beginPath();
    context.arc(64, 64, 58, 0, Math.PI * 2);
    context.fillStyle = '#f5f1e8';
    context.fill();
    context.lineWidth = 8;
    context.strokeStyle = '#' + new THREE.Color(color).getHexString();
    context.stroke();
    context.fillStyle = '#172033';
    context.font = '900 ' + (String(number).length > 1 ? '46px' : '62px') +
      ' system-ui, sans-serif';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText(String(number), 64, 66);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    const material = mat(0xffffff, {
      map: texture,
      roughness: 0.42,
      metalness: 0.03,
      clearcoat: 0.3,
      transparent: true
    });
    const object = mesh(geomBox(0.31, 0.31, 0.012), material, parent, 'number-roundel');
    object.position.set(side * 0.01, 0.55, 0);
    return object;
  }

  function exhaust(parent, x, y, z, color) {
    const pipe = addCyl(parent, x, y, z, 0.065, 0.075, 0.24,
      mat(0x59616a, { metalness: 0.78, roughness: 0.24 }), 16, 'exhaust-pipe');
    pipe.rotation.x = Math.PI / 2;
    const mouth = addCyl(parent, x, y, z + 0.125, 0.043, 0.043, 0.025,
      mat(color, { emissive: color, emissiveIntensity: 0.5 }), 16, 'exhaust-mouth');
    mouth.rotation.x = Math.PI / 2;
  }

  function lights(parent, width, bodyColor) {
    const tailMaterial = mat(0xff312a, {
      emissive: 0x5c0708,
      emissiveIntensity: 0.55,
      roughness: 0.25
    });
    const brakeMaterial = mat(0xff382d, {
      emissive: 0x370405,
      emissiveIntensity: 0.45,
      roughness: 0.2
    });
    const brakeMats = [];
    [-1, 1].forEach(function (side) {
      const light = addBox(parent, side * width * 0.31, 0.38, -1.02,
        0.16, 0.095, 0.045, tailMaterial, 'tail-light');
      const brake = addBox(parent, side * width * 0.31, 0.38, -1.055,
        0.09, 0.06, 0.025, brakeMaterial, 'brake-light');
      brakeMats.push(brakeMaterial);
      light.userData.baseColor = bodyColor;
    });
    return brakeMats;
  }

  function blobShadow(parent, width, length) {
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    const gradient = ctx.createRadialGradient(32, 32, 5, 32, 32, 31);
    gradient.addColorStop(0, 'rgba(9,17,30,0.42)');
    gradient.addColorStop(1, 'rgba(9,17,30,0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 64, 64);
    const texture = new THREE.CanvasTexture(canvas);
    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({
        map: texture,
        transparent: true,
        depthWrite: false,
        opacity: 0.78
      })
    );
    shadow.name = 'kart-blob-shadow';
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.015;
    shadow.scale.set(width * 1.25, length * 1.25, 1);
    parent.add(shadow);
    return shadow;
  }

  function baseKart(index, spec) {
    const root = new THREE.Group();
    root.name = spec.name.toLowerCase().replace(/\s+/g, '-');
    root.userData.name = spec.name;
    root.userData.number = spec.number;
    root.userData.smokeColor = spec.smokeColor;
    root.userData.boostTint = spec.boostTint;

    const body = new THREE.Group();
    body.name = 'lean-body';
    root.add(body);
    root.userData.body = body;

    const paint = mat(spec.paint, { roughness: 0.28, metalness: 0.19, clearcoat: 0.88 });
    const trim = mat(spec.trim, { roughness: 0.3, metalness: 0.54, clearcoat: 0.58 });
    const stripe = mat(spec.stripe, { roughness: 0.29, metalness: 0.15, clearcoat: 0.78 });
    const dark = mat(0x27303a, { roughness: 0.42, metalness: 0.42 });
    const wheels = [];
    const dimensions = spec.dimensions || { width: 1.48, length: 2.45 };

    function addWheel(x, z, radius, width, options) {
      const part = wheel(radius, width, options || {});
      part.position.set(x, radius, z);
      body.add(part);
      wheels.push(part);
      return part;
    }

    function wing(y, z, span, depth, material, struts) {
      const count = struts || 2;
      for (let j = 0; j < count; j += 1) {
        const x = (j / Math.max(1, count - 1) - 0.5) * span * 0.72;
        addBox(body, x, y - 0.13, z, 0.055, 0.26, 0.06, trim, 'wing-strut');
      }
      addBox(body, 0, y, z, span, 0.09, depth, material, 'spoiler');
      addBox(body, -span * 0.43, y + 0.015, z,
        0.08, 0.11, depth + 0.045, stripe, 'wing-endplate');
      addBox(body, span * 0.43, y + 0.015, z,
        0.08, 0.11, depth + 0.045, stripe, 'wing-endplate');
    }

    function commonOpenCockpit(helmet, style, driverAccent, wheelColor) {
      seat(body, dark, 0.36, 0.33);
      addBox(body, 0, 0.54, -0.16, 0.47, 0.1, 0.48, paint, 'cockpit-cowl');
      driver(body, helmet, style, driverAccent);
      steeringWheel(body, 0, 0.62, 0.26, wheelColor || trim.color.getHex(), 3);
    }

    function baseWheels(radius, width, options) {
      const x = dimensions.width * 0.43;
      addWheel(-x, 0.73, radius, width, options);
      addWheel(x, 0.73, radius, width, options);
      addWheel(-x, -0.76, radius, width, options);
      addWheel(x, -0.76, radius, width, options);
    }

    return {
      root: root,
      body: body,
      paint: paint,
      trim: trim,
      stripe: stripe,
      dark: dark,
      addWheel: addWheel,
      wing: wing,
      commonOpenCockpit: commonOpenCockpit,
      baseWheels: baseWheels,
      dimensions: dimensions
    };
  }

  function makeEmber() {
    const kart = baseKart(0, {
      name: ROSTER[0].name, number: 7, smokeColor: ROSTER[0].smokeColor,
      boostTint: ROSTER[0].boostTint, paint: 0xf1782b, trim: 0x263a4a,
      stripe: 0x31cfc3, dimensions: { width: 1.5, length: 2.6 }
    });
    const body = kart.body;
    kart.baseWheels(0.26, 0.19, { color: 0x1a2028, rimColor: 0xd4d9dc, spokes: 7 });
    addBox(body, 0, 0.35, -0.05, 1.18, 0.32, 1.6, kart.paint, 'orange-f1-body');
    addBox(body, 0, 0.31, 0.76, 0.84, 0.21, 0.48, kart.paint, 'front-wing');
    addCone(body, 0, 0.36, 1.0, 0.42, 0.84, kart.paint, 28, 'pointed-nose');
    const teal = addBox(body, 0, 0.545, 0.23, 0.085, 0.025, 1.02, kart.stripe, 'teal-center-stripe');
    teal.rotation.x = -0.04;
    addBox(body, 0, 0.52, -0.55, 0.65, 0.12, 0.48, kart.trim, 'open-cockpit-rim');
    kart.commonOpenCockpit(0xf07a31, 'stripe', 0x254a52, 0x31cfc3);
    kart.wing(0.85, -1.02, 1.2, 0.22, kart.paint, 2);
    [-1, 1].forEach(function (side) {
      addBox(body, side * 0.62, 0.31, 0.8, 0.12, 0.12, 0.5,
        kart.trim, 'front-wing-end');
    });
    exhaust(body, -0.23, 0.47, -0.97, 0xff7f35);
    exhaust(body, 0.23, 0.47, -0.97, 0xff7f35);
    for (const side of [-1, 1]) {
      const intake = addCyl(body, side * 0.39, 0.3, -0.16, 0.11, 0.11, 0.3, kart.trim, 14, 'sidepod-intake');
      intake.rotation.z = Math.PI / 2;
      const stalk = addCyl(body, side * 0.29, 0.58, 0.08, 0.025, 0.025, 0.2, mat(0x333943), 8);
      stalk.rotation.z = side * -0.35;
      addBox(body, side * 0.34, 0.66, 0.08, 0.16, 0.09, 0.07, mat(0x1c2734));
    }
    addBox(body, 0, 0.22, 0.83, 0.62, 0.05, 0.12, kart.trim, 'mirror-flap');
    addSphere(body, 0, 0.64, -0.18, 0.19, 0.13, 0.24, kart.trim, 'airbox-scoop');
    return finishKart(kart, 0xf1782b);
  }

  function makeDuchess() {
    const kart = baseKart(1, {
      name: ROSTER[1].name, number: 1, smokeColor: ROSTER[1].smokeColor,
      boostTint: ROSTER[1].boostTint, paint: 0x7848be, trim: 0xe8b954,
      stripe: 0xf3d67b, dimensions: { width: 1.56, length: 2.72 }
    });
    const b = kart.body;
    kart.baseWheels(0.25, 0.18, { color: 0x282332, rimColor: 0xe9d59a, spokes: 8 });
    addSphere(b, 0, 0.38, -0.04, 0.64, 0.25, 1.03, kart.paint, 'curved-purple-body');
    addSphere(b, 0, 0.4, 0.58, 0.56, 0.26, 0.62, kart.paint, 'swept-front-fender');
    addSphere(b, 0, 0.4, -0.7, 0.6, 0.24, 0.54, kart.paint, 'swept-rear-fender');
    addBox(b, 0, 0.535, 0.18, 0.09, 0.025, 1.55, kart.stripe, 'gold-center-ribbon');
    [-1, 1].forEach(function (side) {
      addSphere(b, side * 0.67, 0.46, 0.1, 0.19, 0.14, 0.87, kart.trim, 'gold-fender-sweep');
    });
    seat(b, kart.dark, 0.38, 0.3);
    addBox(b, 0, 0.54, -0.2, 0.48, 0.09, 0.44, kart.trim, 'crown-cowl');
    driver(b, 0x7140a6, 'crown', 0xeed27c);
    steeringWheel(b, 0, 0.62, 0.27, 0xe9c65c);
    addTube(b, [
      [-0.62, 0.73, -0.89], [-0.51, 1.02, -0.93], [-0.25, 1.17, -0.96],
      [0, 1.21, -0.98], [0.25, 1.17, -0.96], [0.51, 1.02, -0.93], [0.62, 0.73, -0.89]
    ], 0.055, kart.trim, 10, 'arched-crown-spoiler');
    [-1, 1].forEach(function (side) {
      addSphere(b, side * 0.63, 0.74, -0.89, 0.105, 0.12, 0.1,
        mat(0xffdd77, { emissive: 0x8c5910, emissiveIntensity: 0.38 }), 'crown-jewel-tip');
    });
    addBox(b, 0, 0.59, 0.83, 0.86, 0.07, 0.22, kart.trim, 'duchess-front-lip');
    exhaust(b, -0.22, 0.48, -1.03, 0xc67aff);
    exhaust(b, 0.22, 0.48, -1.03, 0xc67aff);
    return finishKart(kart, 0x7848be);
  }

  function makeTealTempest() {
    const kart = baseKart(2, {
      name: ROSTER[2].name, number: 3, smokeColor: ROSTER[2].smokeColor,
      boostTint: ROSTER[2].boostTint, paint: 0x139b9e, trim: 0xe3f2ec,
      stripe: 0x86f3ed, dimensions: { width: 1.5, length: 2.68 }
    });
    const b = kart.body;
    kart.baseWheels(0.25, 0.18, { color: 0x1d252c, rimColor: 0x8be7df, spokes: 6 });
    addSphere(b, 0, 0.39, -0.03, 0.61, 0.28, 1.11, kart.paint, 'boat-hull');
    addSphere(b, 0, 0.46, 0.77, 0.48, 0.27, 0.58, kart.paint, 'raised-bow');
    addCone(b, 0, 0.46, 1.08, 0.39, 0.8, kart.paint, 24, 'boat-bow-tip');
    addTube(b, [
      [-0.53, 0.48, -0.7], [-0.48, 0.57, -0.2], [-0.44, 0.56, 0.3],
      [-0.34, 0.59, 0.72]
    ], 0.035, kart.stripe, 8, 'left-wave-stripe');
    addTube(b, [
      [0.53, 0.48, -0.7], [0.48, 0.57, -0.2], [0.44, 0.56, 0.3],
      [0.34, 0.59, 0.72]
    ], 0.035, kart.stripe, 8, 'right-wave-stripe');
    addBox(b, 0, 0.67, -0.13, 0.24, 0.38, 0.68, kart.trim, 'dorsal-fin');
    addBox(b, 0, 0.4, -0.38, 0.51, 0.09, 0.54, kart.dark, 'cockpit-well');
    kart.commonOpenCockpit(0x138e95, 'stripe', 0xd4f2ed, 0xe4f3ef);
    [-1, 1].forEach(function (side) {
      addBox(b, side * 0.37, 0.57, 0.7, 0.08, 0.04, 0.48,
        kart.trim, 'bow-wave-highlight');
      exhaust(b, side * 0.25, 0.66, -0.93, 0x5bfff5);
      const stack = addCyl(b, side * 0.4, 0.68, -0.75, 0.105, 0.12, 0.47,
        kart.dark, 18, 'big-exhaust-stack');
      stack.rotation.x = 0.12;
      addCyl(b, side * 0.4, 0.92, -0.75, 0.08, 0.105, 0.05,
        kart.trim, 18, 'exhaust-stack-rim');
    });
    return finishKart(kart, 0x139b9e);
  }

  function makeBruiser() {
    const kart = baseKart(3, {
      name: ROSTER[3].name, number: 8, smokeColor: ROSTER[3].smokeColor,
      boostTint: ROSTER[3].boostTint, paint: 0xb93739, trim: 0x383b40,
      stripe: 0xffd4bd, dimensions: { width: 1.68, length: 2.35 }
    });
    const b = kart.body;
    kart.addWheel(-0.72, 0.76, 0.38, 0.28, { color: 0x171a20, rimColor: 0x71767d, spokes: 8 });
    kart.addWheel(0.72, 0.76, 0.38, 0.28, { color: 0x171a20, rimColor: 0x71767d, spokes: 8 });
    kart.addWheel(-0.65, -0.69, 0.26, 0.2, { color: 0x171a20, rimColor: 0x858a8e, spokes: 6 });
    kart.addWheel(0.65, -0.69, 0.26, 0.2, { color: 0x171a20, rimColor: 0x858a8e, spokes: 6 });
    addBox(b, 0, 0.4, 0, 1.42, 0.42, 1.24, kart.paint, 'short-wide-buggy-body');
    addBox(b, 0, 0.38, 0.7, 1.47, 0.23, 0.35, kart.trim, 'thick-front-bumper');
    addBox(b, 0, 0.545, -0.06, 1.0, 0.08, 0.43, kart.dark, 'roll-cage-floor');
    [-1, 1].forEach(function (side) {
      addTube(b, [
        [side * 0.43, 0.46, -0.5], [side * 0.48, 0.88, -0.47],
        [side * 0.45, 1.02, -0.1], [side * 0.4, 0.87, 0.27]
      ], 0.045, kart.trim, 8, 'roll-cage-hoop');
      addBox(b, side * 0.44, 0.64, 0.05, 0.08, 0.08, 0.95,
        kart.stripe, 'buggy-side-stripe');
    });
    addTube(b, [[-0.44, 1.01, -0.1], [0, 1.08, -0.1], [0.44, 1.01, -0.1]],
      0.045, kart.trim, 8, 'roll-cage-crossbar');
    seat(b, kart.dark, 0.4, 0.34);
    driver(b, 0xc5353a, 'plain', 0x67343b);
    steeringWheel(b, 0, 0.63, 0.3, 0xd0d5da);
    addBox(b, 0, 0.635, 0.87, 1.62, 0.1, 0.16, kart.trim, 'bumper-crossbar');
    [-1, 1].forEach(function (side) {
      addSphere(b, side * 0.54, 0.53, 0.67, 0.14, 0.12, 0.11,
        mat(0xffffff, { emissive: 0x373737 }), 'buggy-headlamp');
    });
    addBox(b, 0, 0.6, 0.52, 0.075, 0.025, 0.37, kart.stripe, 'hood-stripe');
    return finishKart(kart, 0xb93739);
  }

  function makePhantom() {
    const kart = baseKart(4, {
      name: ROSTER[4].name, number: 13, smokeColor: ROSTER[4].smokeColor,
      boostTint: ROSTER[4].boostTint, paint: 0x101c34, trim: 0x48d8ef,
      stripe: 0x31d8fb, dimensions: { width: 1.44, length: 2.7 }
    });
    const b = kart.body;
    kart.baseWheels(0.245, 0.17, { color: 0x111724, rimColor: 0x527184, spokes: 7 });
    addSphere(b, 0, 0.38, -0.02, 0.56, 0.22, 1.11, kart.paint, 'sleek-closed-body');
    addCone(b, 0, 0.4, 0.84, 0.35, 0.76, kart.paint, 26, 'phantom-pointed-nose');
    addSphere(b, 0, 0.59, -0.04, 0.43, 0.19, 0.62,
      mat(0x101b29, { roughness: 0.12, metalness: 0.35, clearcoat: 1 }), 'tinted-canopy');
    addBox(b, 0, 0.43, 0.12, 0.07, 0.025, 1.63, kart.stripe, 'cyan-center-stripe');
    [-1, 1].forEach(function (side) {
      addBox(b, side * 0.48, 0.26, -0.04, 0.045, 0.045, 1.65,
        kart.trim, 'neon-underglow-strip');
    });
    addBox(b, 0, 0.75, -0.86, 0.13, 0.34, 0.42, kart.trim, 'sharp-tail-fin');
    addBox(b, 0, 0.61, -1.0, 1.02, 0.07, 0.18, kart.paint, 'phantom-tail-spoiler');
    const glow = mesh(geomBox(1.25, 0.03, 1.95), basic(0x39e7ff, {
      transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false
    }), b, 'cyan-ground-glow');
    glow.position.y = 0.16;
    const canopyLine = addTube(b, [
      [-0.42, 0.5, -0.43], [-0.3, 0.75, -0.25], [0, 0.79, -0.2],
      [0.3, 0.75, -0.25], [0.42, 0.5, -0.43]
    ], 0.022, kart.trim, 6, 'canopy-outline');
    canopyLine.castShadow = false;
    exhaust(b, -0.2, 0.43, -1.08, 0x3beeff);
    exhaust(b, 0.2, 0.43, -1.08, 0x3beeff);
    for (const z of [0.25, 0, -0.25]) {
      const ribPoints = [];
      for (let i = 0; i <= 8; i++) {
        const x = -0.28 + i * 0.07;
        const y = 0.49 + 0.12 * Math.sqrt(Math.max(0, 1 - (x / 0.31) ** 2));
        ribPoints.push(new THREE.Vector3(x, y, z));
      }
      addTube(b, ribPoints, 0.018, kart.trim, 6);
    }
    for (const side of [-1, 1]) {
      const blade = addBox(b, side * 0.46, 0.28, -0.12, 0.08, 0.3, 0.62, kart.trim);
      blade.rotation.x = side * -0.18;
      blade.rotation.z = side * -0.22;
    }
    for (let i = 0; i < 4; i++) {
      const fin = addBox(b, -0.27 + i * 0.18, 0.12, -0.92, 0.025, 0.16, 0.32, kart.trim);
      fin.rotation.x = -0.12;
    }
    return finishKart(kart, 0x101c34, [kart.trim]);
  }

  function makeSunny() {
    const kart = baseKart(5, {
      name: ROSTER[5].name, number: 5, smokeColor: ROSTER[5].smokeColor,
      boostTint: ROSTER[5].boostTint, paint: 0xf3c82f, trim: 0xf7f1d9,
      stripe: 0xfff4c5, dimensions: { width: 1.48, length: 2.45 }
    });
    const b = kart.body;
    kart.baseWheels(0.22, 0.15, {
      color: 0xe9e5d9, rimColor: 0xc7c9c6, spokes: 8, whitewall: true
    });
    addSphere(b, 0, 0.4, 0.02, 0.67, 0.35, 1.03, kart.paint, 'round-beetle-body');
    addSphere(b, 0, 0.53, -0.2, 0.45, 0.22, 0.49,
      mat(0x374a55, { roughness: 0.17, metalness: 0.15, clearcoat: 1 }), 'open-top-windshield');
    addBox(b, 0, 0.57, 0.2, 0.1, 0.027, 1.22, kart.stripe, 'retro-center-stripe');
    [-1, 1].forEach(function (side) {
      addSphere(b, side * 0.43, 0.56, 0.72, 0.16, 0.14, 0.13,
        mat(0xfff7d3, { emissive: 0x292313 }), 'round-headlight');
      addCyl(b, side * 0.47, 0.31, 0.83, 0.045, 0.045, 0.32,
        kart.trim, 16, 'chrome-front-bumper');
      addCyl(b, side * 0.48, 0.31, -0.89, 0.045, 0.045, 0.32,
        kart.trim, 16, 'chrome-rear-bumper');
    });
    seat(b, mat(0x5c4732), 0.37, 0.32);
    driver(b, 0xf3cf3d, 'stripe', 0xf6f3df);
    steeringWheel(b, 0, 0.62, 0.3, 0xece8dc);
    addBox(b, 0, 0.39, -0.78, 0.53, 0.13, 0.22, kart.trim, 'rounded-rear-bumper');
    return finishKart(kart, 0xf3c82f);
  }

  function makeVoltage() {
    const kart = baseKart(6, {
      name: ROSTER[6].name, number: 9, smokeColor: ROSTER[6].smokeColor,
      boostTint: ROSTER[6].boostTint, paint: 0x176bdd, trim: 0xe9a357,
      stripe: 0xffe14e, dimensions: { width: 1.5, length: 2.57 }
    });
    const b = kart.body;
    kart.baseWheels(0.245, 0.18, { color: 0x19202b, rimColor: 0xc1d0db, spokes: 7 });
    addBox(b, 0, 0.38, 0, 1.12, 0.3, 1.53, kart.paint, 'electric-open-body');
    addCone(b, 0, 0.39, 0.85, 0.38, 0.64, kart.paint, 14, 'electric-nose');
    addBox(b, 0, 0.55, 0.2, 0.078, 0.025, 0.99, kart.stripe, 'lightning-stripe');
    addTube(b, [[-0.42, 0.58, 0.47], [-0.15, 0.59, 0.2],
      [0.1, 0.58, 0.38], [0.39, 0.57, -0.02], [0.21, 0.57, -0.4]],
      0.028, kart.stripe, 6, 'zigzag-lightning');
    seat(b, kart.dark, 0.38, 0.31);
    driver(b, 0x247ae0, 'bolt', 0xffdc43);
    steeringWheel(b, 0, 0.62, 0.28, 0xe5a357);
    [-1, 1].forEach(function (side) {
      addTube(b, [
        [side * 0.49, 0.47, -0.82], [side * 0.6, 0.61, -0.48],
        [side * 0.62, 0.53, -0.04], [side * 0.53, 0.58, 0.42]
      ], 0.035, kart.trim, 5, 'exposed-live-cable');
      for (let coil = 0; coil < 3; coil += 1) {
        const torus = addTorus(b, side * 0.49, 0.66, 0.12 - coil * 0.17,
          0.093, 0.022, kart.trim, { x: Math.PI / 2, y: 0, z: 0 }, 'copper-coil');
        torus.rotation.x = Math.PI / 2;
      }
      const spark = new THREE.Sprite(new THREE.SpriteMaterial({
        map: glowTexture(), color: 0xffe680, transparent: true,
        blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.85
      }));
      spark.name = 'spark-emitter';
      spark.position.set(side * 0.51, 0.82, 0.05);
      spark.scale.set(0.16, 0.16, 1);
      b.add(spark);
      b.userData.sparkSprites = b.userData.sparkSprites || [];
      b.userData.sparkSprites.push(spark);
    });
    addBox(b, 0, 0.52, -0.7, 0.9, 0.13, 0.28, kart.trim, 'rear-engine-cover');
    exhaust(b, -0.26, 0.48, -0.91, 0x69b7ff);
    exhaust(b, 0.26, 0.48, -0.91, 0x69b7ff);
    return finishKart(kart, 0x176bdd);
  }

  function makeRustbucket() {
    const kart = baseKart(7, {
      name: ROSTER[7].name, number: 66, smokeColor: ROSTER[7].smokeColor,
      boostTint: ROSTER[7].boostTint, paint: 0x79533d, trim: 0x98928a,
      stripe: 0xd29a67, dimensions: { width: 1.55, length: 2.72 }
    });
    const b = kart.body;
    kart.addWheel(-0.68, 0.79, 0.3, 0.22, { color: 0x252322, rimColor: 0x96928d, spokes: 6 });
    kart.addWheel(0.68, 0.79, 0.3, 0.22, { color: 0x37312c, rimColor: 0x74787a, spokes: 5 });
    kart.addWheel(-0.66, -0.77, 0.255, 0.19, { color: 0x242424, rimColor: 0x777773, spokes: 7 });
    kart.addWheel(0.66, -0.77, 0.255, 0.19, { color: 0x39332d, rimColor: 0x9a7651, spokes: 5 });
    addBox(b, 0, 0.38, -0.08, 1.11, 0.37, 1.44, kart.paint, 'patched-hotrod-body');
    addBox(b, 0, 0.46, 0.55, 1.02, 0.39, 0.88, kart.paint, 'long-hotrod-hood');
    addBox(b, 0, 0.39, -0.59, 0.81, 0.34, 0.52, kart.trim, 'rear-patched-panel');
    addBox(b, -0.54, 0.56, -0.56, 0.09, 0.16, 0.4, kart.stripe, 'left-body-patch');
    addBox(b, 0.55, 0.54, 0.07, 0.08, 0.13, 0.45, kart.stripe, 'right-body-patch');
    addBox(b, 0.02, 0.61, 0.58, 0.13, 0.03, 1.03, kart.stripe, 'hood-racing-stripe');
    [-1, 1].forEach(function (side) {
      addBox(b, side * 0.42, 0.67, -0.22, 0.31, 0.3, 0.43,
        kart.dark, 'exposed-engine-block');
      for (let fin = 0; fin < 4; fin += 1) {
        addBox(b, side * 0.42, 0.68, -0.38 + fin * 0.1, 0.36, 0.04, 0.055,
          kart.trim, 'engine-fin');
      }
      addTube(b, [[side * 0.5, 0.58, 0.12], [side * 0.76, 0.53, -0.03],
        [side * 0.78, 0.48, -0.65]], 0.045, kart.trim, 8, 'side-exhaust');
      for (let rivet = 0; rivet < 5; rivet += 1) {
        addSphere(b, side * 0.565, 0.48, -0.62 + rivet * 0.22,
          0.026, 0.026, 0.026, mat(0xd0b59a, { metalness: 0.72 }), 'patch-rivet');
      }
    });
    seat(b, kart.dark, 0.36, 0.32);
    driver(b, 0x865b3c, 'plain', 0x684532);
    steeringWheel(b, 0, 0.62, 0.27, 0xa89a8b);
    addBox(b, 0, 0.36, 0.99, 1.32, 0.13, 0.18, kart.trim, 'rusty-front-bumper');
    addBox(b, 0, 0.64, -0.82, 0.94, 0.1, 0.2, kart.paint, 'hotrod-rear-deck');
    exhaust(b, -0.33, 0.48, -0.96, 0xd08b50);
    exhaust(b, 0.33, 0.48, -0.96, 0xd08b50);
    return finishKart(kart, 0x79533d);
  }

  let cachedGlowTexture = null;
  function glowTexture() {
    if (cachedGlowTexture) return cachedGlowTexture;
    const canvas = document.createElement('canvas');
    canvas.width = 32;
    canvas.height = 32;
    const context = canvas.getContext('2d');
    const gradient = context.createRadialGradient(16, 16, 1, 16, 16, 16);
    gradient.addColorStop(0, 'rgba(255,255,255,1)');
    gradient.addColorStop(0.25, 'rgba(255,236,130,0.85)');
    gradient.addColorStop(1, 'rgba(255,180,40,0)');
    context.fillStyle = gradient;
    context.fillRect(0, 0, 32, 32);
    cachedGlowTexture = new THREE.CanvasTexture(canvas);
    cachedGlowTexture.colorSpace = THREE.SRGBColorSpace;
    return cachedGlowTexture;
  }

  function numberRoundel(number, bg, fg) {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.arc(64, 64, 60, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = fg;
    ctx.font = 'bold 82px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(number), 64, 67);
    return new THREE.CanvasTexture(canvas);
  }

  function finishKart(kart, bodyColor, extraGlow) {
    const width = kart.dimensions.width;
    const length = kart.dimensions.length;
    const brakeMats = lights(kart.body, width, bodyColor);
    const decalTexture = numberRoundel(kart.root.userData.number, '#f5f7fb', '#17263a');
    const decalMaterial = new THREE.MeshBasicMaterial({ map: decalTexture, transparent: true, side: THREE.DoubleSide });
    const decalGeometry = new THREE.PlaneGeometry(0.34, 0.34);
    const leftDecal = new THREE.Mesh(decalGeometry, decalMaterial);
    leftDecal.position.set(-width * 0.51, 0.42, -0.1);
    leftDecal.rotation.y = -Math.PI / 2;
    kart.root.add(leftDecal);
    const rightDecal = new THREE.Mesh(decalGeometry, decalMaterial);
    rightDecal.position.set(width * 0.51, 0.42, -0.1);
    rightDecal.rotation.y = Math.PI / 2;
    kart.root.add(rightDecal);
    const rearDecal = new THREE.Mesh(decalGeometry, decalMaterial);
    rearDecal.position.set(0, 0.42, -length * 0.51);
    rearDecal.rotation.y = Math.PI;
    kart.root.add(rearDecal);
    const shadow = blobShadow(kart.root, width, length);
    shadow.position.y = 0.014;

    const glowMats = extraGlow || [];
    kart.root.userData.body = kart.body;
    kart.root.userData.wheels = kart.root.userData.wheels || [];
    // Wheel helpers attach to the inner body; collect them for animation.
    kart.body.traverse(function (object) {
      if (object.name === 'wheel') kart.root.userData.wheels.push(object);
    });
    kart.root.userData.brakeMats = brakeMats;
    kart.root.userData.glowMats = glowMats;
    kart.root.userData.sparkSprites = kart.body.userData.sparkSprites || [];
    kart.root.userData.shadow = shadow;
    return kart.root;
  }

  function buildKart(index) {
    switch (index) {
      case 0: return makeEmber();
      case 1: return makeDuchess();
      case 2: return makeTealTempest();
      case 3: return makeBruiser();
      case 4: return makePhantom();
      case 5: return makeSunny();
      case 6: return makeVoltage();
      case 7: return makeRustbucket();
      default: throw new RangeError('Kart index must be from 0 to 7');
    }
  }

  function triangleCount(group) {
    let triangles = 0;
    group.traverse(function (object) {
      if (!object.isMesh || !object.geometry) return;
      const geometry = object.geometry;
      if (geometry.index) {
        triangles += geometry.index.count / 3;
      } else if (geometry.attributes && geometry.attributes.position) {
        triangles += geometry.attributes.position.count / 3;
      }
    });
    return Math.round(triangles);
  }

  global.SolarisKarts = {
    ROSTER: ROSTER,
    buildKart: buildKart,
    triangleCount: triangleCount
  };
})(window);
