(function () {
  'use strict';

  var elements = null;
  var bannerTimer = 0;
  var minimapContext = null;
  var cachedPoints = [];
  var cachedRacers = [];
  var colors = {
    blue: '#55dcff',
    purple: '#c06bff',
    gold: '#ffbd42',
    orange: '#ff8233'
  };

  function byId(id) {
    return document.getElementById(id);
  }

  function init() {
    if (elements) return;
    elements = {
      title: byId('title-screen'),
      hud: byId('hud'),
      lap: byId('lap-value'),
      total: byId('laps-total'),
      time: byId('time-value'),
      best: byId('best-value'),
      position: byId('position'),
      gap: byId('gap-line'),
      rival: byId('rival-watch'),
      rivalPosition: byId('rival-position'),
      rivalGap: byId('rival-gap'),
      rivalFill: byId('rival-meter-fill'),
      map: byId('minimap'),
      item: byId('item-name'),
      itemSlot: byId('item-slot'),
      speed: byId('speed-num'),
      needle: byId('speed-needle'),
      driftFill: byId('drift-fill'),
      driftLabel: byId('drift-label'),
      banner: byId('banner'),
      countdown: byId('countdown'),
      countdownText: byId('countdown-text'),
      countdownLights: Array.prototype.slice.call(document.querySelectorAll('.cd-light')),
      finish: byId('finish-screen'),
      finishPos: byId('finish-pos'),
      finishTitle: byId('finish-title'),
      finishSub: byId('finish-sub'),
      pause: byId('pause-screen'),
      speedLines: byId('speed-lines'),
      quality: byId('quality-label')
    };
    if (elements.map && elements.map.getContext) {
      minimapContext = elements.map.getContext('2d');
    }
  }

  function ready() {
    if (!elements) init();
    return !!elements;
  }

  function setDisplay(node, visible, display) {
    if (!node) return;
    node.style.display = visible ? (display || 'block') : 'none';
  }

  function setTitle(visible) {
    if (!ready()) return;
    setDisplay(elements.title, !!visible, 'flex');
  }

  function setHud(visible) {
    if (!ready()) return;
    setDisplay(elements.hud, !!visible, 'block');
  }

  function ordinal(position) {
    var n = Math.max(1, Math.floor(Number(position) || 1));
    var mod100 = n % 100;
    var suffix = 'TH';
    if (mod100 < 11 || mod100 > 13) {
      if (n % 10 === 1) suffix = 'ST';
      else if (n % 10 === 2) suffix = 'ND';
      else if (n % 10 === 3) suffix = 'RD';
    }
    return String(n) + '<span class="position-suffix">' + suffix + '</span>';
  }

  function safeText(value, fallback) {
    return value === undefined || value === null || value === '' ? fallback : String(value);
  }

  function update(state) {
    if (!ready() || !state) return;

    if (elements.lap) elements.lap.textContent = safeText(state.lap, '1');
    if (elements.total) elements.total.textContent = safeText(state.totalLaps, '3');
    if (elements.time) elements.time.textContent = safeText(state.time, '0:00.00');
    if (elements.best) elements.best.textContent = safeText(state.best, '--:--.--');
    if (elements.position) elements.position.innerHTML = ordinal(state.position);
    if (elements.gap) elements.gap.textContent = safeText(state.gapText, 'OF 8 RACERS');
    if (elements.speed) {
      var speed = Math.max(0, Math.min(180, Number(state.speedKmh) || 0));
      elements.speed.textContent = String(Math.round(speed)).padStart(3, '0');
      if (elements.needle) elements.needle.style.transform = 'rotate(' + (-120 + (speed / 180) * 240) + 'deg)';
    }

    var charge = Math.max(0, Math.min(1, Number(state.driftCharge) || 0));
    var tier = Math.max(0, Math.min(3, Math.floor(Number(state.driftTier) || 0)));
    var boostTier = Math.max(0, Math.min(3, Math.floor(Number(state.boostTier) || 0)));
    var charging = !!state.charging;
    var tierColors = ['', colors.blue, colors.purple, colors.gold];
    if (elements.driftFill) {
      elements.driftFill.style.width = (charge * 100) + '%';
      elements.driftFill.style.backgroundColor = tierColors[tier] || colors.blue;
      elements.driftFill.style.boxShadow = charge > 0 ? '0 0 12px ' + (tierColors[tier] || colors.blue) : 'none';
    }

    if (elements.driftLabel) {
      if (boostTier > 0) {
        elements.driftLabel.textContent = ['', 'BLUE BOOST', 'PURPLE BOOST', 'GOLD BOOST'][boostTier];
        elements.driftLabel.style.color = tierColors[boostTier];
      } else if (charging && tier > 0) {
        elements.driftLabel.textContent = ['', 'BLUE CHARGING', 'PURPLE CHARGING', 'GOLD CHARGING'][tier];
        elements.driftLabel.style.color = tierColors[tier];
      } else {
        elements.driftLabel.textContent = '';
      }
    }

    if (elements.item) elements.item.textContent = safeText(state.item, 'READY');
    if (elements.itemSlot) {
      elements.itemSlot.classList.toggle('has-item', !!state.item && String(state.item).toUpperCase() !== 'READY');
    }
  }

  function banner(text, colorHex, ms) {
    if (!ready() || !elements.banner) return;
    window.clearTimeout(bannerTimer);
    if (!text) {
      elements.banner.textContent = '';
      elements.banner.classList.remove('visible');
      return;
    }
    elements.banner.textContent = String(text);
    var color = Number(colorHex);
    if (Number.isFinite(color)) {
      var hex = Math.max(0, Math.min(0xffffff, Math.floor(color))).toString(16).padStart(6, '0');
      elements.banner.style.color = '#' + hex;
      elements.banner.style.borderColor = 'rgba(' + parseInt(hex.slice(0, 2), 16) + ',' +
        parseInt(hex.slice(2, 4), 16) + ',' + parseInt(hex.slice(4, 6), 16) + ',.58)';
      elements.banner.style.textShadow = '0 0 18px rgba(' + parseInt(hex.slice(0, 2), 16) + ',' +
        parseInt(hex.slice(2, 4), 16) + ',' + parseInt(hex.slice(4, 6), 16) + ',.5)';
    } else {
      elements.banner.style.color = '#ffffff';
    }
    elements.banner.classList.add('visible');
    if (Number(ms) > 0) {
      bannerTimer = window.setTimeout(function () {
        if (elements && elements.banner) elements.banner.classList.remove('visible');
      }, Number(ms));
    }
  }

  function countdown(value) {
    if (!ready() || !elements.countdown) return;
    if (value === null || value === undefined || value === false) {
      elements.countdown.style.display = 'none';
      elements.countdownText.textContent = '';
      elements.countdownLights.forEach(function (light) { light.classList.remove('on'); });
      return;
    }
    elements.countdown.style.display = 'flex';
    var isGo = String(value).toUpperCase() === 'GO';
    elements.countdownText.textContent = isGo ? 'GO!' : String(value);
    elements.countdownLights.forEach(function (light, index) {
      light.classList.toggle('on', !isGo && index < Math.max(0, Number(value) || 0));
      light.style.backgroundColor = isGo && index === 2 ? '#58e99b' : '';
      if (!isGo) light.style.backgroundColor = '';
    });
    elements.countdownText.style.color = isGo ? '#75ffc0' : '#fff';
  }

  function rival(name, gapSec, position) {
    if (!ready() || !elements.rival) return;
    setDisplay(elements.rival, true);
    var rivalName = safeText(name, 'DUCHESS DYNAMO');
    var parts = rivalName.split(/\s+/);
    var nameNode = elements.rival.querySelector('.rival-name');
    if (nameNode) {
      nameNode.textContent = '';
      var first = document.createElement('span');
      first.textContent = parts.shift() || 'DUCHESS';
      nameNode.appendChild(first);
      if (parts.length) {
        nameNode.appendChild(document.createTextNode(' '));
        var strong = document.createElement('b');
        strong.textContent = parts.join(' ');
        nameNode.appendChild(strong);
      }
    }
    var gap = Number(gapSec) || 0;
    var absGap = Math.abs(gap).toFixed(1) + 's';
    if (elements.rivalPosition) elements.rivalPosition.textContent = 'P' + Math.max(1, Math.floor(Number(position) || 1));
    if (elements.rivalGap) elements.rivalGap.textContent = gap >= 0 ? absGap + ' AHEAD' : absGap + ' BEHIND';
    if (elements.rivalFill) elements.rivalFill.style.width = Math.max(8, Math.min(100, 50 + gap * 12)) + '%';
  }

  function minimap(points, racers) {
    if (!ready() || !minimapContext || !elements.map) return;
    if (points) cachedPoints = points;
    if (racers) cachedRacers = racers;
    var ctx = minimapContext;
    var width = elements.map.width;
    var height = elements.map.height;
    ctx.clearRect(0, 0, width, height);
    if (!cachedPoints || cachedPoints.length < 2) return;

    var pad = 24;
    var sx = width - pad * 2;
    var sy = height - pad * 2;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    for (var i = 0; i < cachedPoints.length; i++) {
      var point = cachedPoints[i];
      var x = pad + point.x * sx;
      var y = pad + point.y * sy;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.strokeStyle = 'rgba(3,10,19,.88)';
    ctx.lineWidth = 17;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(199,215,229,.82)';
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 5]);
    ctx.stroke();
    ctx.setLineDash([]);

    for (var r = 0; r < cachedRacers.length; r++) {
      var racer = cachedRacers[r];
      if (!racer) continue;
      var u = Number(racer.u) || 0;
      var index = Math.floor((((u % 1) + 1) % 1) * cachedPoints.length) % cachedPoints.length;
      var base = cachedPoints[index];
      var previous = cachedPoints[(index - 1 + cachedPoints.length) % cachedPoints.length];
      var next = cachedPoints[(index + 1) % cachedPoints.length];
      var dx = next.x - previous.x;
      var dy = next.y - previous.y;
      var magnitude = Math.sqrt(dx * dx + dy * dy) || 1;
      var lane = Number(racer.lane) || 0;
      var xOffset = (-dy / magnitude) * lane * 2.1;
      var yOffset = (dx / magnitude) * lane * 2.1;
      var px = pad + base.x * sx + xOffset;
      var py = pad + base.y * sy + yOffset;
      var player = r === 0;
      ctx.beginPath();
      ctx.arc(px, py, player ? 5.2 : 3.5, 0, Math.PI * 2);
      ctx.fillStyle = player ? '#ff8735' : '#e9f2fb';
      ctx.fill();
      if (player) {
        ctx.strokeStyle = '#fff6dc';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  function finish(position, title, sub) {
    if (!ready() || !elements.finish) return;
    if (position === null || position === undefined || position === '') {
      setDisplay(elements.finish, false, 'flex');
      return;
    }
    if (elements.finishPos) elements.finishPos.textContent = ordinalText(position);
    if (elements.finishTitle) elements.finishTitle.textContent = safeText(title, 'FINISH');
    if (elements.finishSub) elements.finishSub.textContent = safeText(sub, '');
    setDisplay(elements.finish, true, 'flex');
  }

  function ordinalText(position) {
    var n = Math.max(1, Math.floor(Number(position) || 1));
    var suffix = 'TH';
    if (n % 100 < 11 || n % 100 > 13) {
      if (n % 10 === 1) suffix = 'ST';
      else if (n % 10 === 2) suffix = 'ND';
      else if (n % 10 === 3) suffix = 'RD';
    }
    return n + suffix;
  }

  function pause(visible) {
    if (!ready()) return;
    setDisplay(elements.pause, !!visible, 'flex');
  }

  function speedLines(visible) {
    if (!ready() || !elements.speedLines) return;
    elements.speedLines.classList.toggle('active', !!visible);
  }

  function qualityLabel(quality) {
    if (!ready() || !elements.quality) return;
    var value = safeText(quality, 'Medium').toUpperCase();
    elements.quality.textContent = 'QUALITY ' + value + ' · Q';
  }

  window.SolarisHud = {
    init: init,
    setTitle: setTitle,
    setHud: setHud,
    update: update,
    banner: banner,
    countdown: countdown,
    rival: rival,
    minimap: minimap,
    finish: finish,
    pause: pause,
    speedLines: speedLines,
    qualityLabel: qualityLabel
  };
}());
