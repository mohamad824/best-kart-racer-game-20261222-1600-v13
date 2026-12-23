(function () {
  'use strict';

  const root = typeof Solaris === 'object' && Solaris ? Solaris : (globalThis.Solaris = {});
  const THREE_REF = globalThis.THREE;
  const TAU = Math.PI * 2;
  const TRACK_WIDTH = 15;
  const SAMPLE_COUNT = 1600;

  function seeded(seed) {
    let value = seed >>> 0;
    return function next() {
      value = (value * 1664525 + 1013904223) >>> 0;
      return value / 4294967296;
    };
  }

  function clamp(value, low, high) {
    return Math.max(low, Math.min(high, value));
  }

  function wrapDistance(distance, length) {
    return ((distance % length) + length) % length;
  }

  function createTrack() {
    const points = [
      [0, 12, 0], [0, 12, -52], [3, 12, -112], [18, 13, -165],
      [58, 15, -193], [112, 17, -196], [165, 18, -178],
      [194, 19, -142], [185, 18, -105], [151, 16, -79],
      [145, 18, -40], [167, 21, -8], [211, 23, 18],
      [225, 24, 58], [211, 23, 101], [176, 22, 126],
      [138, 21, 121], [112, 22, 91], [78, 25, 85],
      [42, 26, 104], [5, 23, 131], [-36, 19, 122],
      [-69, 17, 94], [-112, 16, 93], [-151, 15, 119],
      [-190, 13, 106], [-215, 11, 72], [-209, 10, 34],
      [-178, 9, 8], [-130, 8, -5], [-86, 8, 4], [-46, 9, 25]
    ].map(function (p) { return new THREE_REF.Vector3(p[0], p[1], p[2]); });
    const curve = new THREE_REF.CatmullRomCurve3(points, true, 'catmullrom', 0.18);
    const samples = [];
    let total = 0;
    let previous = curve.getPointAt(0);
    samples.push({ distance: 0, t: 0, point: previous.clone(), tangent: curve.getTangentAt(0).normalize() });
    for (let i = 1; i <= SAMPLE_COUNT; i += 1) {
      const fraction = i / SAMPLE_COUNT;
      const point = curve.getPointAt(fraction);
      total += point.distanceTo(previous);
      samples.push({ distance: total, t: fraction, point: point, tangent: curve.getTangentAt(fraction).normalize() });
      previous = point;
    }
    const length = total;
    const position = new THREE_REF.Vector3();
    const tangent = new THREE_REF.Vector3();
    const side = new THREE_REF.Vector3();

    function interval(distance) {
      const d = wrapDistance(distance, length);
      let lo = 0;
      let hi = samples.length - 1;
      while (lo + 1 < hi) {
        const mid = (lo + hi) >> 1;
        if (samples[mid].distance <= d) lo = mid;
        else hi = mid;
      }
      const a = samples[lo];
      const b = samples[Math.min(lo + 1, samples.length - 1)];
      const span = b.distance - a.distance || 1;
      return { a: a, b: b, f: (d - a.distance) / span };
    }

    function pointAt(distance, lateral, target) {
      const range = interval(distance);
      target.lerpVectors(range.a.point, range.b.point, range.f);
      tangent.lerpVectors(range.a.tangent, range.b.tangent, range.f).normalize();
      side.set(-tangent.z, 0, tangent.x).normalize();
      target.addScaledVector(side, lateral || 0);
      return target;
    }

    function tangentAt(distance, target) {
      const range = interval(distance);
      target.lerpVectors(range.a.tangent, range.b.tangent, range.f).normalize();
      return target;
    }

    function headingAt(distance) {
      tangentAt(distance, tangent);
      return Math.atan2(tangent.x, tangent.z);
    }

    function curvatureAt(distance) {
      const step = 5;
      const before = tangentAt(distance - step, new THREE_REF.Vector3());
      const after = tangentAt(distance + step, new THREE_REF.Vector3());
      const crossY = before.z * after.x - before.x * after.z;
      const angle = Math.atan2(crossY, before.dot(after));
      return angle / (step * 2);
    }

    function outlinePoints(count) {
      const result = [];
      const amount = Math.max(3, Math.floor(count));
      for (let i = 0; i < amount; i += 1) {
        const p = pointAt(length * i / amount, 0, new THREE_REF.Vector3());
        result.push({ x: p.x, z: p.z });
      }
      return result;
    }

    return { curve: curve, length: length, width: TRACK_WIDTH, pointAt: pointAt,
      tangentAt: tangentAt, headingAt: headingAt, curvatureAt: curvatureAt,
      outlinePoints: outlinePoints, _samples: samples };
  }

  function buildEnvironment(scene, track) {
    const random = seeded(0x51a7cafe);
    const group = new THREE_REF.Group();
    group.name = 'Solaris Skyline environment';
    scene.add(group);
    if (!scene.background) scene.background = new THREE_REF.Color(0xffa36c);
    if (!scene.fog) scene.fog = new THREE_REF.Fog(0xf6a579, 430, 980);

    const shared = {};
    function material(name, options) {
      if (!shared[name]) shared[name] = new THREE_REF.MeshStandardMaterial(options);
      return shared[name];
    }
    const asphalt = material('asphalt', { color: 0x263b51, roughness: 0.94, metalness: 0.02 });
    const white = material('white', { color: 0xfff3d9, roughness: 0.65, emissive: 0x20170d });
    const kerbRed = material('kerbRed', { color: 0xe94c52, roughness: 0.82 });
    const wallMats = [0xff6c68, 0x38c7bc, 0xffc04e, 0x9a78df, 0x61b9eb].map(function (c, i) {
      return material('wall' + i, { color: c, roughness: 0.75 });
    });
    const railMat = material('rail', { color: 0xffe0a1, roughness: 0.48, metalness: 0.12 });
    const concrete = material('concrete', { color: 0x8f9caa, roughness: 0.9 });
    const dark = material('dark', { color: 0x173343, roughness: 0.8 });
    const gold = material('gold', { color: 0xffbd55, emissive: 0x5a2608, roughness: 0.4 });
    const treeLeaf = material('treeLeaf', { color: 0x2ca995, roughness: 0.9 });
    const treeLeafLight = material('treeLeafLight', { color: 0x68c77c, roughness: 0.9 });
    const trunk = material('trunk', { color: 0x80553f, roughness: 0.95 });

    function mesh(geometry, mat, parent, x, y, z) {
      const object = new THREE_REF.Mesh(geometry, mat);
      object.position.set(x || 0, y || 0, z || 0);
      object.castShadow = false;
      object.receiveShadow = true;
      parent.add(object);
      return object;
    }

    function makeCanvasTexture(draw, width, height) {
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext('2d');
      draw(context, width, height);
      const texture = new THREE_REF.CanvasTexture(canvas);
      texture.colorSpace = THREE_REF.SRGBColorSpace;
      texture.anisotropy = 4;
      return texture;
    }

    const asphaltTexture = makeCanvasTexture(function (ctx, w, h) {
      ctx.fillStyle = '#27384a';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 1900; i += 1) {
        const shade = Math.floor(34 + random() * 56);
        ctx.fillStyle = 'rgba(' + shade + ',' + (shade + 8) + ',' + (shade + 18) + ',0.30)';
        ctx.fillRect(random() * w, random() * h, 1 + random() * 2, 1);
      }
      ctx.fillStyle = 'rgba(5,12,22,0.12)';
      ctx.fillRect(w * 0.38, 0, w * 0.24, h);
    }, 256, 256);
    asphalt.map = asphaltTexture;
    asphalt.needsUpdate = true;

    function addRibbon(points, mat, parent) {
      const geometry = new THREE_REF.BufferGeometry();
      const vertices = [];
      const indices = [];
      for (let i = 0; i < points.length; i += 1) {
        vertices.push(points[i].left.x, points[i].left.y, points[i].left.z,
          points[i].right.x, points[i].right.y, points[i].right.z);
        if (i > 0) {
          const n = i * 2;
          // The first vertex is the left edge and track tangent crossed with
          // the left-to-right side vector points downward. Reverse each face
          // so the ribbon's visible front is the road-facing top side.
          indices.push(n - 2, n - 1, n, n - 1, n + 1, n);
        }
      }
      geometry.setAttribute('position', new THREE_REF.Float32BufferAttribute(vertices, 3));
      geometry.setIndex(indices);
      geometry.computeVertexNormals();
      return mesh(geometry, mat, parent, 0, 0, 0);
    }

    function sampleRoadEdge(distance, lateral, yLift) {
      const center = track.pointAt(distance, lateral, new THREE_REF.Vector3());
      center.y += yLift || 0;
      return center;
    }

    function addStrip(start, end, lateralA, lateralB, mat, width, step) {
      const rows = [];
      for (let d = start; d <= end + 0.001; d += step) {
        const a = sampleRoadEdge(d, lateralA, 0.12);
        const b = sampleRoadEdge(d, lateralB, 0.12);
        const along = track.tangentAt(d, new THREE_REF.Vector3());
        const across = new THREE_REF.Vector3(-along.z, 0, along.x).normalize().multiplyScalar(width * 0.5);
        rows.push({ left: a.clone().add(across), right: b.clone().sub(across) });
      }
      if (rows.length >= 2) addRibbon(rows, mat, group);
    }

    // Road top, sampled densely enough to keep the elevated ribbon smooth.
    const roadRows = [];
    const roadSegments = Math.ceil(track.length / 2.4);
    for (let i = 0; i <= roadSegments; i += 1) {
      const d = track.length * i / roadSegments;
      roadRows.push({ left: sampleRoadEdge(d, -TRACK_WIDTH / 2, 0),
        right: sampleRoadEdge(d, TRACK_WIDTH / 2, 0) });
    }
    addRibbon(roadRows, asphalt, group);

    // The edge lines run uninterrupted; dashed centre marks are individual short ribbons.
    addStrip(0, track.length, -7.15, -6.9, white, 0.25, 3);
    addStrip(0, track.length, 6.9, 7.15, white, 0.25, 3);
    for (let d = 10; d < track.length; d += 14) addStrip(d, d + 5.5, -0.12, 0.12, white, 0.14, 2.5);

    for (let d = 0; d < track.length; d += 5.4) {
      const color = Math.floor(d / 5.4) % 2 === 0 ? kerbRed : white;
      addStrip(d, Math.min(d + 2.7, track.length), -7.48, -6.9, color, 0.58, 2.7);
      addStrip(d, Math.min(d + 2.7, track.length), 6.9, 7.48, color, 0.58, 2.7);
    }

    const checkMaterials = [material('checkLight', { color: 0xffffff }), material('checkDark', { color: 0x172130 })];
    for (let x = -7; x < 7; x += 1) {
      for (let z = -1.2; z < 1.2; z += 1.2) {
        const tile = mesh(new THREE_REF.BoxGeometry(1, 0.12, 1.2), checkMaterials[(Math.floor(x) + Math.floor(z * 2) + 4) % 2], group);
        const p = track.pointAt(0, x + 0.5, new THREE_REF.Vector3());
        tile.position.set(p.x, p.y + 0.16, p.z);
        tile.rotation.y = track.headingAt(0);
      }
    }

    const panelGeometry = new THREE_REF.BoxGeometry(4.1, 0.9, 0.38);
    const railGeometry = new THREE_REF.BoxGeometry(4.12, 0.16, 0.45);
    const panelCount = Math.ceil(track.length / 4.1);
    const panelBatches = wallMats.map(function (mat) {
      const batch = new THREE_REF.InstancedMesh(panelGeometry, mat, panelCount * 2);
      batch.castShadow = false;
      batch.receiveShadow = true;
      group.add(batch);
      return batch;
    });
    const rails = new THREE_REF.InstancedMesh(railGeometry, railMat, panelCount * 2);
    rails.castShadow = false;
    rails.receiveShadow = true;
    group.add(rails);
    const dummy = new THREE_REF.Object3D();
    const wallY = 0.65;
    let railIndex = 0;
    const panelIndices = new Array(wallMats.length).fill(0);
    for (let i = 0; i < panelCount; i += 1) {
      const d = (i + 0.5) * track.length / panelCount;
      const heading = track.headingAt(d);
      for (let sideIndex = -1; sideIndex <= 1; sideIndex += 2) {
        const lateral = sideIndex * 7.75;
        const p = track.pointAt(d, lateral, new THREE_REF.Vector3());
        const matIndex = (i + (sideIndex > 0 ? 2 : 0)) % wallMats.length;
        dummy.position.set(p.x, p.y + wallY, p.z);
        dummy.rotation.set(0, heading, 0);
        dummy.updateMatrix();
        panelBatches[matIndex].setMatrixAt(panelIndices[matIndex]++, dummy.matrix);
        dummy.position.y += 0.52;
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        rails.setMatrixAt(railIndex++, dummy.matrix);
      }
    }
    panelBatches.forEach(function (batch, index) { batch.count = panelIndices[index]; batch.instanceMatrix.needsUpdate = true; });
    rails.count = railIndex;
    rails.instanceMatrix.needsUpdate = true;

    const pillarGeometry = new THREE_REF.CylinderGeometry(1.15, 1.75, 1, 7, 1, false);
    const supportCount = Math.floor(track.length / 42);
    const supports = new THREE_REF.InstancedMesh(pillarGeometry, concrete, supportCount);
    supports.castShadow = false;
    supports.receiveShadow = true;
    for (let i = 0; i < supportCount; i += 1) {
      const d = (i + 0.4) * track.length / supportCount;
      const p = track.pointAt(d, (i % 2 ? 2.8 : -2.8), new THREE_REF.Vector3());
      const height = Math.max(6, p.y - 0.4);
      dummy.position.set(p.x, height / 2, p.z);
      dummy.scale.set(1, height, 1);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      supports.setMatrixAt(i, dummy.matrix);
    }
    group.add(supports);
    supports.instanceMatrix.needsUpdate = true;

    const groundTexture = makeCanvasTexture(function (ctx, w, h) {
      ctx.fillStyle = '#163843';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = 'rgba(98,164,157,0.16)';
      ctx.lineWidth = 2;
      for (let i = 0; i <= w; i += 32) { ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, h); ctx.stroke(); }
      for (let i = 0; i <= h; i += 32) { ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(w, i); ctx.stroke(); }
      for (let i = 0; i < 120; i += 1) {
        ctx.fillStyle = i % 3 ? 'rgba(255,182,91,0.52)' : 'rgba(117,207,223,0.4)';
        ctx.beginPath(); ctx.arc(random() * w, random() * h, 1 + random() * 1.7, 0, TAU); ctx.fill();
      }
    }, 512, 512);
    groundTexture.wrapS = THREE_REF.RepeatWrapping;
    groundTexture.wrapT = THREE_REF.RepeatWrapping;
    groundTexture.repeat.set(5, 5);
    const groundMat = material('ground', { color: 0x8ba8a1, map: groundTexture, roughness: 1 });
    const ground = mesh(new THREE_REF.CircleGeometry(520, 96), groundMat, group, 0, -1.1, 0);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;

    const buildingPalette = [0x314d70, 0x52657e, 0x705f78, 0x3d6e76, 0x966c70, 0x7e7c92, 0x48678b];
    const windowTextures = [];
    for (let paletteIndex = 0; paletteIndex < buildingPalette.length; paletteIndex += 1) {
      windowTextures.push(makeCanvasTexture(function (ctx, w, h) {
        ctx.fillStyle = '#26334a'; ctx.fillRect(0, 0, w, h);
        for (let row = 0; row < 10; row += 1) {
          for (let col = 0; col < 6; col += 1) {
            const lit = random() > 0.28;
            ctx.fillStyle = lit ? (random() > 0.55 ? '#ffd18b' : '#a8ddde') : '#41506a';
            ctx.fillRect(6 + col * 18, 5 + row * 17, 8, 10);
          }
        }
      }, 128, 192));
    }
    const buildingGeometry = new THREE_REF.BoxGeometry(1, 1, 1);
    const buildingBatches = buildingPalette.map(function (color, index) {
      const mat = material('building' + index, { color: color, map: windowTextures[index], emissive: 0x24190d,
        emissiveMap: windowTextures[index], emissiveIntensity: 0.48, roughness: 0.86 });
      const batch = new THREE_REF.InstancedMesh(buildingGeometry, mat, 130);
      batch.castShadow = false; batch.receiveShadow = true; group.add(batch);
      return batch;
    });
    const accepted = [];
    const trackSamples = track._samples;
    let tries = 0;
    while (accepted.length < 130 && tries < 9000) {
      tries += 1;
      const x = (random() * 2 - 1) * 480;
      const z = (random() * 2 - 1) * 480;
      if (x * x + z * z > 500 * 500) continue;
      let nearest = Infinity;
      let roadHeight = 0;
      for (let s = 0; s < trackSamples.length; s += 7) {
        const p = trackSamples[s].point;
        const dx = x - p.x; const dz = z - p.z;
        const distance = dx * dx + dz * dz;
        if (distance < nearest) { nearest = distance; roadHeight = p.y; }
      }
      const height = 8 + random() * 47;
      if (nearest < 26 * 26 && height >= roadHeight - 4) continue;
      accepted.push({ x: x, z: z, height: height, width: 10 + random() * 14, depth: 10 + random() * 14,
        palette: Math.floor(random() * buildingPalette.length), yaw: random() * Math.PI });
    }
    const buildingCounters = new Array(buildingBatches.length).fill(0);
    accepted.forEach(function (building) {
      dummy.position.set(building.x, building.height / 2, building.z);
      dummy.scale.set(building.width, building.height, building.depth);
      dummy.rotation.set(0, building.yaw, 0);
      dummy.updateMatrix();
      const batch = buildingBatches[building.palette];
      batch.setMatrixAt(buildingCounters[building.palette]++, dummy.matrix);
    });
    buildingBatches.forEach(function (batch, index) { batch.count = buildingCounters[index]; batch.instanceMatrix.needsUpdate = true; });

    // The sky dome uses vertex colours so the horizon warms without a texture dependency.
    const skyGeometry = new THREE_REF.SphereGeometry(800, 48, 32);
    const skyPositions = skyGeometry.attributes.position;
    const skyColors = [];
    const skyTop = new THREE_REF.Color(0x143c73);
    const skyMid = new THREE_REF.Color(0x487caa);
    const skyHorizon = new THREE_REF.Color(0xf6a06d);
    for (let i = 0; i < skyPositions.count; i += 1) {
      const y = skyPositions.getY(i) / 800;
      const mix = clamp((y + 0.06) / 0.75, 0, 1);
      const color = y < 0.18 ? skyHorizon.clone().lerp(skyMid, clamp((y + 0.08) / 0.26, 0, 1)) : skyMid.clone().lerp(skyTop, clamp((y - 0.18) / 0.82, 0, 1));
      skyColors.push(color.r, color.g, color.b);
    }
    skyGeometry.setAttribute('color', new THREE_REF.Float32BufferAttribute(skyColors, 3));
    const sky = new THREE_REF.Mesh(skyGeometry, new THREE_REF.MeshBasicMaterial({ vertexColors: true, side: THREE_REF.BackSide, depthWrite: false }));
    sky.position.y = 100;
    sky.castShadow = false;
    group.add(sky);

    const sunMat = new THREE_REF.SpriteMaterial({ color: 0xffcf82, transparent: true, opacity: 0.95, depthWrite: false });
    const sun = new THREE_REF.Sprite(sunMat);
    sun.position.set(-185, 72, -360);
    sun.scale.set(52, 52, 1);
    group.add(sun);

    const treeGeometry = new THREE_REF.ConeGeometry(2.3, 5.2, 7);
    const trunkGeometry = new THREE_REF.CylinderGeometry(0.36, 0.48, 2.1, 6);
    const treeCount = 92;
    const treeBatchA = new THREE_REF.InstancedMesh(treeGeometry, treeLeaf, treeCount);
    const treeBatchB = new THREE_REF.InstancedMesh(treeGeometry, treeLeafLight, treeCount);
    const trunkBatch = new THREE_REF.InstancedMesh(trunkGeometry, trunk, treeCount);
    [treeBatchA, treeBatchB, trunkBatch].forEach(function (batch) { batch.castShadow = false; batch.receiveShadow = true; group.add(batch); });
    let treeIndex = 0;
    for (let d = 18; d < track.length; d += 13.5) {
      for (let sideIndex = -1; sideIndex <= 1; sideIndex += 2) {
        const lateral = sideIndex * (10.4 + random() * 1.8);
        const p = track.pointAt(d, lateral, new THREE_REF.Vector3());
        dummy.position.set(p.x, p.y + 2.55, p.z);
        const scale = 0.8 + random() * 0.38;
        dummy.scale.set(scale, scale, scale);
        dummy.rotation.set(0, random() * TAU, 0);
        dummy.updateMatrix();
        (treeIndex % 2 ? treeBatchA : treeBatchB).setMatrixAt(treeIndex, dummy.matrix);
        dummy.position.y = p.y + 1.05;
        dummy.scale.set(scale, scale, scale);
        dummy.updateMatrix();
        trunkBatch.setMatrixAt(treeIndex, dummy.matrix);
        treeIndex += 1;
      }
    }
    treeBatchA.count = Math.ceil(treeIndex / 2); treeBatchB.count = Math.floor(treeIndex / 2);
    trunkBatch.count = treeIndex;
    treeBatchA.instanceMatrix.needsUpdate = true; treeBatchB.instanceMatrix.needsUpdate = true;
    trunkBatch.instanceMatrix.needsUpdate = true;

    const lampPostGeometry = new THREE_REF.CylinderGeometry(0.11, 0.18, 5.2, 6);
    const lampArmGeometry = new THREE_REF.BoxGeometry(1.35, 0.12, 0.16);
    const lampHeadGeometry = new THREE_REF.SphereGeometry(0.42, 10, 8);
    const lampCount = Math.floor(track.length / 31);
    const lamps = new THREE_REF.InstancedMesh(lampPostGeometry, dark, lampCount * 2);
    const lampArms = new THREE_REF.InstancedMesh(lampArmGeometry, dark, lampCount * 2);
    const lampHeads = new THREE_REF.InstancedMesh(lampHeadGeometry, gold, lampCount * 2);
    [lamps, lampArms, lampHeads].forEach(function (batch) { batch.castShadow = false; batch.receiveShadow = true; group.add(batch); });
    const glowObjects = [];
    let lampIndex = 0;
    for (let d = 12; d < track.length; d += 31) {
      for (let sideIndex = -1; sideIndex <= 1; sideIndex += 2) {
        const lateral = sideIndex * 10.3;
        const p = track.pointAt(d, lateral, new THREE_REF.Vector3());
        const heading = track.headingAt(d);
        dummy.position.set(p.x, p.y + 2.7, p.z);
        dummy.scale.set(1, 1, 1); dummy.rotation.set(0, 0, 0); dummy.updateMatrix();
        lamps.setMatrixAt(lampIndex, dummy.matrix);
        const out = sideIndex * 0.62;
        const armLocal = new THREE_REF.Vector3(out, 5.12, 0).applyAxisAngle(new THREE_REF.Vector3(0, 1, 0), heading);
        dummy.position.set(p.x + armLocal.x, p.y + armLocal.y, p.z + armLocal.z);
        dummy.rotation.set(0, heading, sideIndex < 0 ? 0.2 : -0.2); dummy.updateMatrix();
        lampArms.setMatrixAt(lampIndex, dummy.matrix);
        const headLocal = new THREE_REF.Vector3(out * 1.8, 5.05, 0).applyAxisAngle(new THREE_REF.Vector3(0, 1, 0), heading);
        dummy.position.set(p.x + headLocal.x, p.y + headLocal.y, p.z + headLocal.z);
        dummy.rotation.set(0, 0, 0); dummy.updateMatrix();
        lampHeads.setMatrixAt(lampIndex, dummy.matrix);
        if (lampIndex % 3 === 0) {
          const glow = new THREE_REF.PointLight(0xffb75d, 1.1, 20, 2);
          glow.position.copy(dummy.position);
          group.add(glow);
          glowObjects.push(glow);
        }
        lampIndex += 1;
      }
    }
    lamps.instanceMatrix.needsUpdate = true; lampArms.instanceMatrix.needsUpdate = true; lampHeads.instanceMatrix.needsUpdate = true;

    const flagMaterial = new THREE_REF.MeshStandardMaterial({ color: 0xff6a77, side: THREE_REF.DoubleSide, roughness: 0.78 });
    const flagGeometry = new THREE_REF.PlaneGeometry(2.2, 1.35, 1, 1);
    const flagObjects = [];
    for (let d = 7; d < 90; d += 15) {
      for (let sideIndex = -1; sideIndex <= 1; sideIndex += 2) {
        const p = track.pointAt(d, sideIndex * 8.55, new THREE_REF.Vector3());
        const pole = mesh(new THREE_REF.CylinderGeometry(0.08, 0.11, 4.1, 6), railMat, group, p.x, p.y + 2.05, p.z);
        const flag = mesh(flagGeometry, flagMaterial, group, p.x + sideIndex * 1.1, p.y + 3.45, p.z);
        flag.rotation.y = track.headingAt(d);
        flag.userData.base = flag.rotation.y;
        flagObjects.push(flag);
      }
    }

    const gantryDistance = 0;
    const gantryPoint = track.pointAt(gantryDistance, 0, new THREE_REF.Vector3());
    const gantryHeading = track.headingAt(gantryDistance);
    const gantry = new THREE_REF.Group();
    gantry.position.copy(gantryPoint);
    gantry.rotation.y = gantryHeading;
    group.add(gantry);
    mesh(new THREE_REF.BoxGeometry(0.75, 5.8, 0.75), gold, gantry, -8.2, 2.9, 0);
    mesh(new THREE_REF.BoxGeometry(0.75, 5.8, 0.75), gold, gantry, 8.2, 2.9, 0);
    mesh(new THREE_REF.BoxGeometry(17.2, 0.9, 1.0), dark, gantry, 0, 5.8, 0);
    const lightGeometry = new THREE_REF.SphereGeometry(0.48, 12, 10);
    const signalMaterials = [0xff544e, 0xffcb54, 0x6ce8b0, 0x73d7ff].map(function (color, index) {
      return material('signal' + index, { color: color, emissive: color, emissiveIntensity: 1.3, roughness: 0.26 });
    });
    for (let i = 0; i < 9; i += 1) mesh(lightGeometry, signalMaterials[i % signalMaterials.length], gantry,
      -3.2 + i * 0.8, 5.8, 0.58);

    function makeBillboardTexture(title, subtitle, background, accent) {
      return makeCanvasTexture(function (ctx, w, h) {
        const gradient = ctx.createLinearGradient(0, 0, w, h);
        gradient.addColorStop(0, background); gradient.addColorStop(1, '#26395f');
        ctx.fillStyle = gradient; ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = accent; ctx.beginPath(); ctx.arc(w * 0.82, h * 0.28, h * 0.18, 0, TAU); ctx.fill();
        ctx.fillStyle = '#fff2d5'; ctx.textAlign = 'center'; ctx.font = 'bold 31px sans-serif';
        ctx.fillText(title, w / 2, h * 0.47);
        ctx.font = 'bold 16px sans-serif'; ctx.fillStyle = '#b5f0e5'; ctx.fillText(subtitle, w / 2, h * 0.76);
      }, 512, 256);
    }
    const slogans = [
      ['CHASE THE SUN', 'SOLARIS HEIGHTS CUP', '#f15d72', '#ffc95e'],
      ['SKYLINE SPARK', 'RACE BRIGHT • RACE KIND', '#4379b8', '#ffb55d']
    ];
    [track.length * 0.24, track.length * 0.66].forEach(function (d, index) {
      const sideIndex = index ? 1 : -1;
      const p = track.pointAt(d, sideIndex * 22, new THREE_REF.Vector3());
      const boardMat = material('billboard' + index, { map: makeBillboardTexture.apply(null, slogans[index]),
        emissive: 0x55301c, emissiveIntensity: 0.6, roughness: 0.65, side: THREE_REF.DoubleSide });
      const board = mesh(new THREE_REF.PlaneGeometry(12, 6), boardMat, group, p.x, p.y + 7, p.z);
      board.rotation.y = track.headingAt(d) + (sideIndex > 0 ? Math.PI : 0);
      const postGeo = new THREE_REF.CylinderGeometry(0.25, 0.35, 6, 6);
      mesh(postGeo, dark, group, p.x - 4.5, p.y + 3, p.z);
      mesh(postGeo, dark, group, p.x + 4.5, p.y + 3, p.z);
    });

    const mountainMat = material('mountain', { color: 0x675a91, roughness: 1 });
    const mountainLight = material('mountainLight', { color: 0x8d709e, roughness: 1 });
    for (let i = 0; i < 28; i += 1) {
      const angle = TAU * i / 28;
      const radius = 565 + random() * 65;
      const height = 45 + random() * 75;
      const mountain = mesh(new THREE_REF.ConeGeometry(35 + random() * 32, height, 7),
        i % 3 ? mountainMat : mountainLight, group,
        Math.cos(angle) * radius, height * 0.45 - 1, Math.sin(angle) * radius);
      mountain.rotation.y = random() * TAU;
    }

    const cloudMat = material('cloud', { color: 0xffe7d0, emissive: 0x4a2e27, emissiveIntensity: 0.24,
      roughness: 1, transparent: true, opacity: 0.78 });
    const clouds = [];
    for (let i = 0; i < 9; i += 1) {
      const cloud = new THREE_REF.Group();
      const x = (random() * 2 - 1) * 420;
      const z = (random() * 2 - 1) * 420;
      cloud.position.set(x, 100 + random() * 65, z);
      const lobes = 4 + Math.floor(random() * 3);
      for (let j = 0; j < lobes; j += 1) {
        const sphere = mesh(new THREE_REF.SphereGeometry(1, 12, 8), cloudMat, cloud,
          (j - lobes / 2) * 5, (j % 2) * 1.4, 0);
        sphere.scale.set(5 + random() * 4, 2.2 + random() * 1.7, 3.2 + random() * 2.4);
      }
      group.add(cloud);
      clouds.push(cloud);
    }

    const itemBoxSpots = [
      { dist: 42, lateral: -4 }, { dist: 42, lateral: 0 }, { dist: 42, lateral: 4 },
      { dist: 151, lateral: -4 }, { dist: 151, lateral: 0 }, { dist: 151, lateral: 4 },
      { dist: 274, lateral: 0 }, { dist: 356, lateral: -4 }, { dist: 356, lateral: 0 },
      { dist: 356, lateral: 4 }, { dist: 493, lateral: -4 }, { dist: 493, lateral: 0 },
      { dist: 493, lateral: 4 }, { dist: 661, lateral: 0 }, { dist: 808, lateral: -3.8 },
      { dist: 808, lateral: 3.8 }
    ].map(function (spot) { return { dist: track.length * spot.dist / 1000, lateral: spot.lateral }; });

    function setQuality(level) {
      const quality = level === 'low' || level === 'medium' || level === 'high' ? level : 'medium';
      glowObjects.forEach(function (light) { light.visible = quality !== 'low'; light.intensity = quality === 'high' ? 1.1 : 0.65; });
      clouds.forEach(function (cloud, index) { cloud.visible = quality !== 'low' || index < 3; });
      buildingBatches.forEach(function (batch) { batch.material.emissiveIntensity = quality === 'high' ? 0.62 : (quality === 'medium' ? 0.42 : 0.2); });
    }

    function update(elapsedSeconds, deltaSeconds) {
      const time = elapsedSeconds || 0;
      const delta = Math.min(0.1, Math.max(0, deltaSeconds || 0));
      flagObjects.forEach(function (flag, index) {
        flag.rotation.y = flag.userData.base + Math.sin(time * 2.1 + index * 0.8) * 0.07;
        flag.rotation.z = Math.sin(time * 3.1 + index) * 0.11;
      });
      glowObjects.forEach(function (light, index) {
        light.intensity *= 1 + Math.sin(time * 2.4 + index * 1.7) * 0.015;
      });
      clouds.forEach(function (cloud, index) {
        cloud.position.x += delta * (1.4 + index % 3 * 0.35);
        if (cloud.position.x > 480) cloud.position.x = -480;
      });
    }

    setQuality('medium');
    return { update: update, setQuality: setQuality, itemBoxSpots: itemBoxSpots, group: group };
  }

  root.World = { createTrack: createTrack, buildEnvironment: buildEnvironment };
})();
