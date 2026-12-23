(function () {
  'use strict';

  var THREE = window.THREE;
  var TAU = Math.PI * 2;

  function color(hex) {
    return new THREE.Color(hex);
  }

  function makeMat(hex, roughness, extra) {
    var opts = {
      color: hex,
      roughness: roughness === undefined ? 0.82 : roughness,
      metalness: 0.04
    };
    if (extra) {
      for (var key in extra) {
        if (Object.prototype.hasOwnProperty.call(extra, key)) opts[key] = extra[key];
      }
    }
    return new THREE.MeshStandardMaterial(opts);
  }

  function makeCanvasTexture(draw, repeatX, repeatY) {
    var canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    var ctx = canvas.getContext('2d');
    draw(ctx, canvas.width, canvas.height);
    var texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(repeatX || 1, repeatY || 1);
    texture.anisotropy = 2;
    return texture;
  }

  function makeAsphaltTexture() {
    var tex = makeCanvasTexture(function (ctx, w, h) {
      ctx.fillStyle = '#303b49';
      ctx.fillRect(0, 0, w, h);
      var seed = 437;
      function rand() {
        seed = (seed * 16807) % 2147483647;
        return (seed - 1) / 2147483646;
      }
      for (var i = 0; i < 27000; i += 1) {
        var v = Math.floor(45 + rand() * 66);
        ctx.fillStyle = 'rgba(' + v + ',' + (v + 4) + ',' + (v + 10) + ',' + (0.025 + rand() * 0.08) + ')';
        var s = 1 + rand() * 2.2;
        ctx.fillRect(rand() * w, rand() * h, s, s);
      }
      ctx.fillStyle = 'rgba(255,255,255,.88)';
      for (var j = 0; j < 8; j += 1) {
        ctx.fillRect(250, j * 66 + 9, 12, 38);
      }
      ctx.strokeStyle = 'rgba(255,255,255,.18)';
      ctx.lineWidth = 2;
      for (var k = 0; k < 18; k += 1) {
        var x = rand() * w;
        var y = rand() * h;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + 18 + rand() * 45, y + rand() * 4);
        ctx.stroke();
      }
    }, 3, 1);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function makeQuestionTexture() {
    var tex = makeCanvasTexture(function (ctx, w, h) {
      ctx.fillStyle = '#ffcf45';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#fff4b0';
      ctx.lineWidth = 18;
      ctx.strokeRect(12, 12, w - 24, h - 24);
      ctx.fillStyle = '#173554';
      ctx.font = 'bold 340px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('?', w / 2, h / 2 + 18);
    });
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function ribbonGeometry(curve, width, samples, yOffset) {
    var positions = [];
    var uvs = [];
    var indices = [];
    var up = new THREE.Vector3(0, 1, 0);
    for (var i = 0; i <= samples; i += 1) {
      var u = i / samples;
      var p = curve.getPointAt(u);
      var tangent = curve.getTangentAt(u).normalize();
      var side = new THREE.Vector3().crossVectors(up, tangent).normalize();
      var y = yOffset || 0;
      positions.push(p.x - side.x * width * 0.5, p.y + y, p.z - side.z * width * 0.5);
      positions.push(p.x + side.x * width * 0.5, p.y + y, p.z + side.z * width * 0.5);
      uvs.push(0, u * 18, 1, u * 18);
      if (i < samples) {
        var a = i * 2;
        indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
      }
    }
    var geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    return geometry;
  }

  function edgeRibbon(curve, offset, width, samples, yOffset) {
    var positions = [];
    var indices = [];
    for (var i = 0; i <= samples; i += 1) {
      var u = i / samples;
      var p = curve.getPointAt(u);
      var tangent = curve.getTangentAt(u).normalize();
      var side = new THREE.Vector3(-tangent.z, 0, tangent.x).normalize();
      var center = p.clone().addScaledVector(side, offset);
      center.y += yOffset || 0.035;
      var half = width * 0.5;
      positions.push(center.x - side.x * half, center.y, center.z - side.z * half);
      positions.push(center.x + side.x * half, center.y, center.z + side.z * half);
      if (i < samples) {
        var a = i * 2;
        indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
      }
    }
    var g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    g.setIndex(indices);
    g.computeVertexNormals();
    return g;
  }

  var spriteGlowTexture = (function () {
    var canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    var context = canvas.getContext('2d');
    var gradient = context.createRadialGradient(64, 64, 0, 64, 64, 64);
    gradient.addColorStop(0, 'rgba(255,255,255,1)');
    gradient.addColorStop(0.28, 'rgba(255,255,255,0.72)');
    gradient.addColorStop(1, 'rgba(255,255,255,0)');
    context.fillStyle = gradient;
    context.fillRect(0, 0, 128, 128);
    var texture = new THREE.CanvasTexture(canvas);
    texture.needsUpdate = true;
    return texture;
  })();

  function createSpriteMaterial(hex, opacity) {
    return new THREE.SpriteMaterial({
      map: spriteGlowTexture,
      color: hex,
      transparent: true,
      opacity: opacity,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
  }

  function create(scene) {
    var materials = {
      asphalt: makeMat('#ffffff', 0.95, { map: makeAsphaltTexture() }),
      edge: makeMat('#f4f4ef', 0.48),
      kerbRed: makeMat('#e74648', 0.65),
      kerbWhite: makeMat('#fff5e8', 0.62),
      ground: makeMat('#4a5a6b', 1),
      wallA: makeMat('#f27757', 0.83),
      wallB: makeMat('#25a7a8', 0.83),
      wallC: makeMat('#f0bd43', 0.83),
      wallD: makeMat('#7770b5', 0.83),
      building: [],
      window: makeMat('#ffe4a1', 0.42, { emissive: '#d18a36', emissiveIntensity: 0.48 }),
      treeTrunk: makeMat('#71503b', 1),
      leavesA: makeMat('#388878', 0.95),
      leavesB: makeMat('#7b9b59', 0.95),
      lamp: makeMat('#ffd987', 0.26, { emissive: '#ffb94c', emissiveIntensity: 1.8 }),
      pole: makeMat('#3b4051', 0.64),
      flagA: makeMat('#f65d56', 0.75),
      flagB: makeMat('#ffdf71', 0.75),
      item: new THREE.MeshStandardMaterial({
        map: makeQuestionTexture(),
        emissive: '#8f5700',
        emissiveIntensity: 0.56,
        roughness: 0.35
      }),
      gantry: makeMat('#25364d', 0.57),
      banner: makeMat('#f4a946', 0.65, { emissive: '#6b3710', emissiveIntensity: 0.38 })
    };
    var buildingColors = ['#486b84', '#d46d58', '#e4ae53', '#617fa2', '#3f9a92', '#8b6f9f'];
    for (var bi = 0; bi < buildingColors.length; bi += 1) {
      materials.building.push(makeMat(buildingColors[bi], 0.9));
    }

    var points = [
      [0, 7.4, 77], [33, 8.0, 72], [57, 11.5, 45], [61, 15, 13],
      [48, 18, -18], [30, 16, -48], [1, 13.5, -61], [-31, 10, -53],
      [-57, 8, -28], [-62, 9, 5], [-47, 12, 39], [-25, 15, 60],
      [-8, 12, 72], [-2, 9, 78]
    ];
    var vectors = [];
    for (var pi = 0; pi < points.length; pi += 1) {
      vectors.push(new THREE.Vector3(points[pi][0], points[pi][1], points[pi][2]));
    }
    var curve = new THREE.CatmullRomCurve3(vectors, true, 'catmullrom', 0.42);
    var length = curve.getLength();
    var width = 14;
    var samples = 420;
    var worldRoot = new THREE.Group();
    worldRoot.name = 'SolarisWorld';
    scene.add(worldRoot);

    var ground = new THREE.Mesh(new THREE.PlaneGeometry(1100, 1100), materials.ground);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -12;
    ground.receiveShadow = true;
    worldRoot.add(ground);

    var asphalt = new THREE.Mesh(ribbonGeometry(curve, width, samples, 0), materials.asphalt);
    asphalt.name = 'Road';
    asphalt.receiveShadow = true;
    worldRoot.add(asphalt);

    var leftEdge = new THREE.Mesh(edgeRibbon(curve, -width * 0.5, 0.24, samples, 0.045), materials.edge);
    var rightEdge = new THREE.Mesh(edgeRibbon(curve, width * 0.5, 0.24, samples, 0.045), materials.edge);
    leftEdge.receiveShadow = true;
    rightEdge.receiveShadow = true;
    worldRoot.add(leftEdge, rightEdge);

    var transformDummy = new THREE.Object3D();
    function instanced(geo, mat, matrices, receive) {
      var mesh = new THREE.InstancedMesh(geo, mat, matrices.length);
      for (var mi = 0; mi < matrices.length; mi += 1) {
        mesh.setMatrixAt(mi, matrices[mi]);
      }
      mesh.castShadow = false;
      mesh.receiveShadow = receive;
      worldRoot.add(mesh);
      return mesh;
    }

    var kerbGeometry = new THREE.BoxGeometry(0.62, 0.16, 1.5);
    var kerbSegments = 196;
    var kerbRedMatrices = [];
    var kerbWhiteMatrices = [];
    for (var ki = 0; ki < kerbSegments; ki += 1) {
      var ku = ki / kerbSegments;
      var kp = curve.getPointAt(ku);
      var kt = curve.getTangentAt(ku).normalize();
      var ks = new THREE.Vector3(-kt.z, 0, kt.x).normalize();
      var bend = Math.abs(curve.getTangentAt(Math.min(0.999, ku + 0.012)).dot(kt));
      if (bend > 0.992) continue;
      for (var sideIndex = -1; sideIndex <= 1; sideIndex += 2) {
        transformDummy.position.copy(kp).addScaledVector(ks, sideIndex * (width * 0.5 + 0.36));
        transformDummy.position.y += 0.07;
        transformDummy.quaternion.setFromEuler(new THREE.Euler(0, Math.atan2(kt.x, kt.z), 0));
        transformDummy.scale.set(1, 1, 1);
        transformDummy.updateMatrix();
        (ki % 2 === 0 ? kerbRedMatrices : kerbWhiteMatrices).push(transformDummy.matrix.clone());
      }
    }
    instanced(kerbGeometry, materials.kerbRed, kerbRedMatrices, true);
    instanced(kerbGeometry, materials.kerbWhite, kerbWhiteMatrices, true);

    var wallGeometry = new THREE.BoxGeometry(0.55, 0.85, 1.95);
    var wallMaterials = [materials.wallA, materials.wallB, materials.wallC, materials.wallD];
    var wallMatrices = [[], [], [], []];
    for (var wi = 0; wi < 210; wi += 1) {
      var wu = wi / 210;
      var wp = curve.getPointAt(wu);
      var wt = curve.getTangentAt(wu).normalize();
      var ws = new THREE.Vector3(-wt.z, 0, wt.x).normalize();
      for (var wallSide = -1; wallSide <= 1; wallSide += 2) {
        transformDummy.position.copy(wp).addScaledVector(ws, wallSide * (width * 0.5 + 1.0));
        transformDummy.position.y += 0.46;
        transformDummy.quaternion.setFromEuler(new THREE.Euler(0, Math.atan2(wt.x, wt.z), 0));
        transformDummy.scale.set(1, 1, 1);
        transformDummy.updateMatrix();
        var wallMaterialIndex = Math.floor(wi / 3 + (wallSide > 0 ? 1 : 0)) % wallMaterials.length;
        wallMatrices[wallMaterialIndex].push(transformDummy.matrix.clone());
      }
    }
    for (var wmi = 0; wmi < wallMaterials.length; wmi += 1) {
      instanced(wallGeometry, wallMaterials[wmi], wallMatrices[wmi], true);
    }

    var supportGeometry = new THREE.CylinderGeometry(0.48, 0.8, 1, 7);
    var supportMat = makeMat('#59616c', 0.9);
    for (var si = 0; si < 42; si += 1) {
      var su = si / 42;
      var sp = curve.getPointAt(su);
      var st = curve.getTangentAt(su).normalize();
      var ss = new THREE.Vector3(-st.z, 0, st.x).normalize();
      for (var supportSide = -1; supportSide <= 1; supportSide += 2) {
        var base = sp.clone().addScaledVector(ss, supportSide * 5.2);
        var height = Math.max(8, base.y + 12);
        var pillar = new THREE.Mesh(supportGeometry, supportMat);
        pillar.scale.y = height;
        pillar.position.set(base.x, -12 + height * 0.5, base.z);
        pillar.castShadow = true;
        worldRoot.add(pillar);
      }
    }

    var treeTrunkGeo = new THREE.CylinderGeometry(0.19, 0.28, 2.1, 6);
    var treeTopGeo = new THREE.ConeGeometry(1.35, 3.3, 7);
    var treeMidGeo = new THREE.ConeGeometry(1.05, 2.7, 7);
    var trunkMatrices = [];
    var lowerMatricesA = [];
    var lowerMatricesB = [];
    var crownMatricesA = [];
    var crownMatricesB = [];
    for (var ti = 0; ti < 58; ti += 1) {
      var tu = (ti / 58 + 0.011) % 1;
      var tp = curve.getPointAt(tu);
      var tt = curve.getTangentAt(tu).normalize();
      var ts = new THREE.Vector3(-tt.z, 0, tt.x).normalize();
      var tside = ts.dot(tp) >= 0 ? 1 : -1;
      var treePos = tp.clone().addScaledVector(ts, tside * (20 + (ti % 5) * 2));
      transformDummy.position.set(treePos.x, -8.9, treePos.z);
      transformDummy.quaternion.identity();
      transformDummy.scale.set(1, 1, 1);
      transformDummy.updateMatrix();
      trunkMatrices.push(transformDummy.matrix.clone());
      transformDummy.position.set(treePos.x, -6.5, treePos.z);
      transformDummy.updateMatrix();
      (ti % 3 ? lowerMatricesA : lowerMatricesB).push(transformDummy.matrix.clone());
      transformDummy.position.set(treePos.x, -4.9, treePos.z);
      transformDummy.updateMatrix();
      (ti % 3 ? crownMatricesB : crownMatricesA).push(transformDummy.matrix.clone());
    }
    instanced(treeTrunkGeo, materials.treeTrunk, trunkMatrices, false);
    instanced(treeMidGeo, materials.leavesA, lowerMatricesA, false);
    instanced(treeMidGeo, materials.leavesB, lowerMatricesB, false);
    instanced(treeTopGeo, materials.leavesA, crownMatricesA, false);
    instanced(treeTopGeo, materials.leavesB, crownMatricesB, false);

    var lampPoleGeo = new THREE.CylinderGeometry(0.09, 0.14, 5.2, 7);
    var lampArmGeo = new THREE.BoxGeometry(1.45, 0.12, 0.14);
    var lamps = [];
    for (var li = 0; li < 28; li += 1) {
      var lu = li / 28;
      var lp = curve.getPointAt(lu);
      var lt = curve.getTangentAt(lu).normalize();
      var ls = new THREE.Vector3(-lt.z, 0, lt.x).normalize();
      var lampSide = li % 2 ? 1 : -1;
      var lampPos = lp.clone().addScaledVector(ls, lampSide * 10.3);
      var pole = new THREE.Mesh(lampPoleGeo, materials.pole);
      pole.position.set(lampPos.x, lampPos.y + 2.55, lampPos.z);
      pole.castShadow = true;
      worldRoot.add(pole);
      var arm = new THREE.Mesh(lampArmGeo, materials.pole);
      arm.position.set(lampPos.x - ls.x * lampSide * 0.66, lampPos.y + 5.12, lampPos.z - ls.z * lampSide * 0.66);
      arm.rotation.y = Math.atan2(ls.x * lampSide, ls.z * lampSide);
      worldRoot.add(arm);
      var head = new THREE.Mesh(new THREE.SphereGeometry(0.35, 10, 7), materials.lamp);
      head.position.set(lampPos.x - ls.x * lampSide * 1.26, lampPos.y + 5.02, lampPos.z - ls.z * lampSide * 1.26);
      worldRoot.add(head);
      var glow = new THREE.Sprite(createSpriteMaterial('#ffcd73', 0.65));
      glow.position.copy(head.position);
      glow.scale.set(2.2, 2.2, 1);
      worldRoot.add(glow);
      lamps.push({ head: head, glow: glow });
    }

    var flags = [];
    for (var fi = 0; fi < 24; fi += 1) {
      var fu = (fi / 24 + 0.018) % 1;
      var fp = curve.getPointAt(fu);
      var ft = curve.getTangentAt(fu).normalize();
      var fs = new THREE.Vector3(-ft.z, 0, ft.x).normalize();
      var fside = fi % 2 ? 1 : -1;
      var fpos = fp.clone().addScaledVector(fs, fside * 9.2);
      var poleFlag = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 4.1, 6), materials.pole);
      poleFlag.position.set(fpos.x, fpos.y + 2.05, fpos.z);
      worldRoot.add(poleFlag);
      var flag = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.05, 2, 2), fi % 2 ? materials.flagA : materials.flagB);
      flag.position.set(fpos.x + ft.x * 0.85, fpos.y + 3.48, fpos.z + ft.z * 0.85);
      flag.rotation.y = Math.atan2(ft.x, ft.z);
      flag.material.side = THREE.DoubleSide;
      worldRoot.add(flag);
      flags.push(flag);
    }

    var gantry = new THREE.Group();
    var gantryPoleGeo = new THREE.BoxGeometry(0.62, 7.6, 0.62);
    var gantryBeamGeo = new THREE.BoxGeometry(17, 0.72, 0.72);
    var gantryPoleA = new THREE.Mesh(gantryPoleGeo, materials.gantry);
    var gantryPoleB = new THREE.Mesh(gantryPoleGeo, materials.gantry);
    gantryPoleA.position.set(-8.1, 3.8, 0);
    gantryPoleB.position.set(8.1, 3.8, 0);
    gantry.add(gantryPoleA, gantryPoleB);
    var beam = new THREE.Mesh(gantryBeamGeo, materials.gantry);
    beam.position.set(0, 7.25, 0);
    gantry.add(beam);
    var sign = new THREE.Mesh(new THREE.BoxGeometry(12, 1.55, 0.26), materials.banner);
    sign.position.set(0, 6.08, 0.42);
    gantry.add(sign);
    var signText = makeCanvasTexture(function (ctx, w, h) {
      ctx.fillStyle = '#f2a83c';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#17324a';
      ctx.font = 'bold 56px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('SOLARIS  •  START', w / 2, h / 2);
    });
    var signFace = new THREE.Mesh(new THREE.PlaneGeometry(11.7, 1.38), new THREE.MeshBasicMaterial({ map: signText }));
    signFace.position.set(0, 6.08, 0.57);
    gantry.add(signFace);
    var startPoint = curve.getPointAt(0);
    var startTangent = curve.getTangentAt(0).normalize();
    gantry.position.copy(startPoint);
    gantry.position.y += 0.04;
    gantry.rotation.y = Math.atan2(startTangent.x, startTangent.z);
    worldRoot.add(gantry);

    var checkerTex = makeCanvasTexture(function (ctx, w, h) {
      var cell = 32;
      for (var y = 0; y < h; y += cell) {
        for (var x = 0; x < w; x += cell) {
          ctx.fillStyle = ((x / cell + y / cell) % 2 === 0) ? '#fffefa' : '#182434';
          ctx.fillRect(x, y, cell, cell);
        }
      }
    });
    checkerTex.colorSpace = THREE.SRGBColorSpace;
    var checker = new THREE.Mesh(
      new THREE.PlaneGeometry(width, 1.35),
      new THREE.MeshBasicMaterial({ map: checkerTex, side: THREE.DoubleSide })
    );
    checker.rotation.x = -Math.PI / 2;
    checker.position.copy(startPoint);
    checker.position.y += 0.055;
    checker.rotation.z = -Math.atan2(startTangent.x, startTangent.z);
    worldRoot.add(checker);

    var boxes = [];
    var itemPositions = [
      [0.085, -3.5], [0.11, 3.5], [0.19, 0], [0.275, -3.5],
      [0.36, 3.5], [0.445, 0], [0.535, -3.5], [0.625, 3.5],
      [0.715, 0], [0.805, -3.5], [0.89, 3.5], [0.925, 0]
    ];
    var itemGeometry = new THREE.BoxGeometry(1.15, 1.15, 1.15);
    var itemGlowMat = createSpriteMaterial('#ffc849', 0.72);
    for (var ib = 0; ib < itemPositions.length; ib += 1) {
      var bu = itemPositions[ib][0];
      var lane = itemPositions[ib][1];
      var bp = curve.getPointAt(bu);
      var bt = curve.getTangentAt(bu).normalize();
      var bs = new THREE.Vector3(-bt.z, 0, bt.x).normalize();
      var boxGroup = new THREE.Group();
      boxGroup.position.copy(bp).addScaledVector(bs, lane);
      boxGroup.position.y += 1.25;
      var boxMesh = new THREE.Mesh(itemGeometry, materials.item);
      boxMesh.castShadow = true;
      boxGroup.add(boxMesh);
      var boxGlow = new THREE.Sprite(itemGlowMat);
      boxGlow.scale.set(1.9, 1.9, 1);
      boxGlow.position.y = 0.05;
      boxGroup.add(boxGlow);
      worldRoot.add(boxGroup);
      boxes.push({ mesh: boxGroup, u: bu, lane: lane, active: true, respawn: 0, baseY: boxGroup.position.y, phase: ib * 0.71 });
    }

    var skyGeo = new THREE.SphereGeometry(520, 24, 14);
    var skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        topColor: { value: color('#4388c6') },
        horizonColor: { value: color('#f4a46c') },
        lowerColor: { value: color('#e9a06f') }
      },
      vertexShader: [
        'varying vec3 vPosition;',
        'void main(){',
        '  vPosition = position;',
        '  gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0);',
        '}'
      ].join('\n'),
      fragmentShader: [
        'uniform vec3 topColor;',
        'uniform vec3 horizonColor;',
        'uniform vec3 lowerColor;',
        'varying vec3 vPosition;',
        'void main(){',
        '  float h = normalize(vPosition).y;',
        '  float upper = smoothstep(-0.02, 0.30, h);',
        '  float low = smoothstep(-0.55, 0.05, h);',
        '  vec3 c = mix(lowerColor, horizonColor, low);',
        '  c = mix(c, topColor, upper);',
        '  gl_FragColor = vec4(c, 1.0);',
        '}'
      ].join('\n')
    });
    var sky = new THREE.Mesh(skyGeo, skyMat);
    sky.position.y = 15;
    worldRoot.add(sky);

    var sunMat = new THREE.MeshBasicMaterial({ color: '#ffe2a2' });
    var sun = new THREE.Mesh(new THREE.SphereGeometry(10, 20, 14), sunMat);
    sun.position.set(-180, 112, -300);
    worldRoot.add(sun);
    var sunGlow = new THREE.Sprite(createSpriteMaterial('#ffbd77', 0.4));
    sunGlow.position.copy(sun.position);
    sunGlow.scale.set(120, 120, 1);
    worldRoot.add(sunGlow);

    var hemi = new THREE.HemisphereLight('#b7d9ff', '#715444', 1.42);
    hemi.position.set(0, 90, 0);
    scene.add(hemi);
    var sunLight = new THREE.DirectionalLight('#ffe0ae', 2.25);
    sunLight.position.set(-65, 100, 45);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(1024, 1024);
    sunLight.shadow.camera.left = -100;
    sunLight.shadow.camera.right = 100;
    sunLight.shadow.camera.top = 100;
    sunLight.shadow.camera.bottom = -100;
    sunLight.shadow.camera.near = 1;
    sunLight.shadow.camera.far = 260;
    sunLight.shadow.bias = -0.00035;
    scene.add(sunLight);
    var warmFill = new THREE.DirectionalLight('#f39b70', 0.46);
    warmFill.position.set(70, 34, -80);
    scene.add(warmFill);
    scene.fog = new THREE.Fog('#d99a78', 100, 360);

    var minimapPoints = [];
    for (var mi = 0; mi < 120; mi += 1) {
      var mp = curve.getPointAt(mi / 120);
      minimapPoints.push({ x: 0.5 + mp.x / 150, y: 0.5 + mp.z / 150 });
    }

    function pointAt(u) {
      var wrapped = ((u % 1) + 1) % 1;
      var pos = curve.getPointAt(wrapped);
      var tan = curve.getTangentAt(wrapped).normalize();
      var side = new THREE.Vector3(-tan.z, 0, tan.x).normalize();
      return { pos: pos, tan: tan, side: side };
    }

    function update(dt, elapsed) {
      var delta = Math.max(0, Math.min(0.05, dt || 0));
      var time = elapsed || 0;
      for (var i = 0; i < boxes.length; i += 1) {
        var box = boxes[i];
        if (box.active) {
          box.mesh.rotation.y += delta * 1.05;
          box.mesh.position.y = box.baseY + Math.sin(time * 2.1 + box.phase) * 0.16;
        } else {
          box.respawn -= delta;
          if (box.respawn <= 0) {
            box.active = true;
            box.mesh.visible = true;
            box.mesh.position.y = box.baseY;
          }
        }
      }
      for (var f = 0; f < flags.length; f += 1) {
        flags[f].rotation.z = Math.sin(time * 2.2 + f * 0.9) * 0.08;
      }
      for (var l = 0; l < lamps.length; l += 1) {
        lamps[l].glow.material.opacity = 0.58 + Math.sin(time * 1.7 + l) * 0.06;
      }
    }

    function setQuality(q, renderer, targetScene) {
      var quality = q || 'Medium';
      var low = quality === 'Low';
      var high = quality === 'High';
      if (renderer) {
        renderer.shadowMap.enabled = !low;
        if (renderer.shadowMap.enabled) {
          sunLight.shadow.mapSize.set(high ? 2048 : 1024, high ? 2048 : 1024);
        }
      }
      sunLight.castShadow = !low;
      ground.receiveShadow = !low;
      asphalt.receiveShadow = !low;
      leftEdge.receiveShadow = !low;
      rightEdge.receiveShadow = !low;
      if (targetScene && targetScene.fog) {
        targetScene.fog.near = low ? 115 : 100;
        targetScene.fog.far = high ? 410 : 360;
      }
      worldRoot.traverse(function (object) {
        if (object.isMesh) {
          object.castShadow = !low && object.castShadow;
          object.receiveShadow = !low && object.receiveShadow;
        }
      });
    }

    return {
      curve: curve,
      length: length,
      width: width,
      pointAt: pointAt,
      itemBoxes: boxes,
      update: update,
      setQuality: setQuality,
      minimapPoints: minimapPoints,
      startU: 0
    };
  }

  window.SolarisWorld = { create: create };
}());
