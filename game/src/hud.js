(function (global) {
    'use strict';

    var Solaris = global.Solaris = global.Solaris || {};

    function ordinal(value) {
        var number = Math.max(0, Math.floor(Number(value) || 0));
        var lastTwo = number % 100;
        var suffix = 'th';
        if (lastTwo < 11 || lastTwo > 13) {
            if (number % 10 === 1) suffix = 'st';
            else if (number % 10 === 2) suffix = 'nd';
            else if (number % 10 === 3) suffix = 'rd';
        }
        return String(number) + suffix;
    }

    function makeElement(tagName, className, text, parent) {
        var element = document.createElement(tagName);
        if (className) element.className = className;
        if (text !== undefined && text !== null) element.textContent = text;
        if (parent) parent.appendChild(element);
        return element;
    }

    function panel(parent, className) {
        return makeElement('section', 'panel ' + className, null, parent);
    }

    function create(callbacks) {
        callbacks = callbacks || {};
        var root = document.getElementById('hud');
        if (!root) throw new Error('Solaris HUD requires an element with id "hud".');
        root.textContent = '';

        var cache = Object.create(null);
        var timers = Object.create(null);
        var outline = [];
        var outlineBounds = { minX: 0, minZ: 0, spanX: 1, spanZ: 1 };

        function setText(key, element, value) {
            var text = value == null ? '' : String(value);
            if (cache[key] !== text) {
                cache[key] = text;
                element.textContent = text;
            }
        }

        var lapPanel = panel(root, 'lap-panel');
        var lapLine = makeElement('div', 'lap-line', 'LAP 1/3', lapPanel);
        var timeLine = makeElement('div', 'time-line', '00:00.000', lapPanel);
        var bestLine = makeElement('div', 'best-line', 'BEST --:--.---', lapPanel);

        var posPanel = panel(root, 'pos-panel');
        var posBig = makeElement('div', 'pos-big', '1st', posPanel);
        var posSub = makeElement('div', 'pos-sub', 'OF 8 RACERS', posPanel);
        var gapLine = makeElement('div', 'gap-line', '', posPanel);

        var rivalPanel = panel(root, 'rival-panel');
        makeElement('div', 'rival-title', 'RIVAL WATCH', rivalPanel);
        var rivalName = makeElement('div', 'rival-name', 'DUCHESS DYNAMO', rivalPanel);
        var rivalGap = makeElement('div', 'rival-gap', '', rivalPanel);

        var mapPanel = panel(root, 'minimap-panel');
        var minimap = makeElement('canvas', 'minimap', null, mapPanel);
        var mapContext = minimap.getContext('2d');

        var itemPanel = panel(root, 'item-slot');
        makeElement('div', 'item-label', 'ITEM', itemPanel);
        var itemName = makeElement('div', 'item-name', '—', itemPanel);

        var speedo = makeElement('div', 'speedo', null, root);
        makeElement('div', 'speed-ring', null, speedo);
        var speedNum = makeElement('div', 'speed-num', '0', speedo);
        makeElement('div', 'speed-unit', 'km/h', speedo);

        var driftWrap = makeElement('div', 'drift-wrap', null, root);
        makeElement('div', 'drift-label', 'DRIFT CHARGE', driftWrap);
        var driftTrack = makeElement('div', 'drift-track', null, driftWrap);
        var driftFill = makeElement('div', 'drift-fill', null, driftTrack);
        [0.34, 0.67, 1].forEach(function (threshold) {
            var tick = makeElement('i', 'drift-tick', null, driftTrack);
            tick.style.left = (threshold * 100) + '%';
        });

        var bannerNode = makeElement('div', 'banner', '', root);
        bannerNode.hidden = true;
        var countdown = makeElement('div', 'countdown', '', root);
        countdown.hidden = true;
        var toastNode = makeElement('div', 'toast', '', root);
        toastNode.hidden = true;

        var titleScreen = makeElement('div', 'title-screen', null, root);
        makeElement('div', 'title-kicker', 'SOLARIS HEIGHTS · 3 LAPS · 8 RACERS', titleScreen);
        makeElement('h1', 'game-title', 'SOLARIS SKYLINE GP', titleScreen);
        makeElement('p', 'tagline', 'Out-drift Duchess Dynamo and steal the Sunspire Cup!', titleScreen);
        var startButton = makeElement('button', 'start-pill', 'START RACE', titleScreen);
        startButton.type = 'button';
        startButton.addEventListener('click', function () {
            if (typeof callbacks.onStart === 'function') callbacks.onStart();
        });
        makeElement('div', 'controls-line', 'WASD or arrows drive · SHIFT drift · SPACE item · P pause · R restart · Q quality', titleScreen);

        var finishScreen = makeElement('div', 'finish-screen', null, root);
        finishScreen.hidden = true;
        var finishPlace = makeElement('div', 'finish-place', '', finishScreen);
        var finishTitle = makeElement('div', 'finish-title', '', finishScreen);
        var finishDetail = makeElement('div', 'finish-detail', '', finishScreen);
        makeElement('div', 'finish-hint', 'PRESS R TO RACE AGAIN', finishScreen);

        var pausedBadge = makeElement('div', 'paused-badge', 'PAUSED', root);
        pausedBadge.hidden = true;
        var qualityBadge = makeElement('div', 'quality-badge', '', root);
        qualityBadge.hidden = true;

        var touchControls = makeElement('div', 'touch-controls', null, root);
        var touchButtons = Object.create(null);
        [
            { action: 'left', label: '◀', cluster: 'touch-left' },
            { action: 'right', label: '▶', cluster: 'touch-left' },
            { action: 'drift', label: 'DRIFT', cluster: 'touch-left' },
            { action: 'brake', label: 'BRAKE', cluster: 'touch-right' },
            { action: 'gas', label: 'GAS', cluster: 'touch-right' },
            { action: 'item', label: 'ITEM', cluster: 'touch-right' }
        ].forEach(function (definition) {
            var button = makeElement('button', 'touch-btn ' + definition.cluster, definition.label, touchControls);
            button.type = 'button';
            button.setAttribute('data-action', definition.action);
            touchButtons[definition.action] = button;
            var activePointers = Object.create(null);
            function send(isDown) {
                if (typeof callbacks.onTouch === 'function') callbacks.onTouch(definition.action, isDown);
            }
            button.addEventListener('pointerdown', function (event) {
                event.preventDefault();
                activePointers[event.pointerId] = true;
                if (button.setPointerCapture) button.setPointerCapture(event.pointerId);
                send(true);
            });
            function release(event) {
                event.preventDefault();
                if (activePointers[event.pointerId]) {
                    delete activePointers[event.pointerId];
                    send(false);
                }
            }
            button.addEventListener('pointerup', release);
            button.addEventListener('pointerleave', release);
            button.addEventListener('pointercancel', release);
            button.addEventListener('contextmenu', function (event) { event.preventDefault(); });
        });

        function resizeMinimap() {
            var rect = minimap.getBoundingClientRect();
            var ratio = Math.max(1, global.devicePixelRatio || 1);
            var width = Math.max(1, Math.round((rect.width || 150) * ratio));
            var height = Math.max(1, Math.round((rect.height || 110) * ratio));
            if (minimap.width !== width || minimap.height !== height) {
                minimap.width = width;
                minimap.height = height;
            }
            if (mapContext) mapContext.setTransform(ratio, 0, 0, ratio, 0, 0);
        }

        function drawMinimap(dots) {
            if (!mapContext) return;
            resizeMinimap();
            var rect = minimap.getBoundingClientRect();
            var width = rect.width || 150;
            var height = rect.height || 110;
            mapContext.clearRect(0, 0, width, height);
            var pad = 10;
            var usableW = Math.max(1, width - pad * 2);
            var usableH = Math.max(1, height - pad * 2);
            var scale = Math.min(usableW / outlineBounds.spanX, usableH / outlineBounds.spanZ);
            function point(x, z) {
                return {
                    x: pad + (x - outlineBounds.minX) * scale + (usableW - outlineBounds.spanX * scale) / 2,
                    y: pad + (z - outlineBounds.minZ) * scale + (usableH - outlineBounds.spanZ * scale) / 2
                };
            }
            if (outline.length > 1) {
                mapContext.beginPath();
                outline.forEach(function (p, index) {
                    var mapped = point(p.x, p.z);
                    if (index === 0) mapContext.moveTo(mapped.x, mapped.y);
                    else mapContext.lineTo(mapped.x, mapped.y);
                });
                mapContext.closePath();
                mapContext.strokeStyle = 'rgba(196, 224, 255, 0.72)';
                mapContext.lineWidth = 1.5;
                mapContext.stroke();
            }
            (dots || []).forEach(function (dot) {
                var mapped = point(Number(dot.x) || 0, Number(dot.z) || 0);
                if (dot.isPlayer) {
                    mapContext.beginPath();
                    mapContext.arc(mapped.x, mapped.y, 4.5, 0, Math.PI * 2);
                    mapContext.fillStyle = '#ffffff';
                    mapContext.fill();
                    mapContext.lineWidth = 1.5;
                    mapContext.strokeStyle = '#152339';
                    mapContext.stroke();
                } else {
                    mapContext.beginPath();
                    mapContext.arc(mapped.x, mapped.y, dot.isBoss ? 3.5 : 2.2, 0, Math.PI * 2);
                    mapContext.fillStyle = dot.isBoss ? '#ce7aff' : 'rgba(226, 240, 255, 0.78)';
                    mapContext.fill();
                }
            });
        }

        function clearTimer(name) {
            if (timers[name]) {
                global.clearTimeout(timers[name]);
                timers[name] = null;
            }
        }

        var hud = {
            showTitle: function () { titleScreen.hidden = false; },
            hideTitle: function () { titleScreen.hidden = true; },
            showFinish: function (placeText, titleText, detailText) {
                setText('finishPlace', finishPlace, placeText || '');
                setText('finishTitle', finishTitle, titleText || '');
                setText('finishDetail', finishDetail, detailText || '');
                finishScreen.hidden = false;
            },
            hideFinish: function () { finishScreen.hidden = true; },
            setPaused: function (isPaused) { pausedBadge.hidden = !isPaused; },
            setQuality: function (label) {
                setText('quality', qualityBadge, label || '');
                qualityBadge.hidden = false;
                clearTimer('quality');
                timers.quality = global.setTimeout(function () {
                    qualityBadge.hidden = true;
                    timers.quality = null;
                }, 1500);
            },
            setCountdown: function (textOrNull, isGo) {
                if (textOrNull == null || textOrNull === '') {
                    countdown.hidden = true;
                    countdown.classList.remove('go', 'pop');
                    return;
                }
                countdown.hidden = false;
                countdown.textContent = String(textOrNull);
                countdown.classList.remove('go', 'pop');
                void countdown.offsetWidth;
                countdown.classList.add('pop');
                if (isGo) countdown.classList.add('go');
            },
            banner: function (text, colourCss, seconds) {
                clearTimer('banner');
                if (text == null) {
                    bannerNode.hidden = true;
                    bannerNode.textContent = '';
                    return;
                }
                bannerNode.textContent = String(text);
                if (colourCss) bannerNode.style.color = colourCss;
                else bannerNode.style.removeProperty('color');
                bannerNode.hidden = false;
                timers.banner = global.setTimeout(function () {
                    bannerNode.hidden = true;
                    timers.banner = null;
                }, Math.max(0, Number(seconds) || 1.6) * 1000);
            },
            toast: function (text, seconds) {
                clearTimer('toast');
                if (text == null) {
                    toastNode.hidden = true;
                    toastNode.textContent = '';
                    return;
                }
                toastNode.textContent = String(text);
                toastNode.hidden = false;
                timers.toast = global.setTimeout(function () {
                    toastNode.hidden = true;
                    timers.toast = null;
                }, Math.max(0, Number(seconds) || 2) * 1000);
            },
            setItem: function (nameOrNull) {
                var held = nameOrNull != null && String(nameOrNull) !== '';
                setText('itemName', itemName, held ? nameOrNull : '—');
                itemPanel.classList.toggle('item-ready', held);
            },
            setMinimapOutline: function (points) {
                outline = Array.isArray(points) ? points.map(function (point) {
                    return { x: Number(point.x) || 0, z: Number(point.z) || 0 };
                }) : [];
                if (!outline.length) {
                    outlineBounds = { minX: 0, minZ: 0, spanX: 1, spanZ: 1 };
                    return;
                }
                var minX = Infinity;
                var maxX = -Infinity;
                var minZ = Infinity;
                var maxZ = -Infinity;
                outline.forEach(function (point) {
                    minX = Math.min(minX, point.x);
                    maxX = Math.max(maxX, point.x);
                    minZ = Math.min(minZ, point.z);
                    maxZ = Math.max(maxZ, point.z);
                });
                outlineBounds = {
                    minX: minX,
                    minZ: minZ,
                    spanX: Math.max(1, maxX - minX),
                    spanZ: Math.max(1, maxZ - minZ)
                };
            },
            update: function (state) {
                state = state || {};
                var lap = Math.max(1, Math.floor(Number(state.lap) || 1));
                var laps = Math.max(1, Math.floor(Number(state.laps) || 3));
                setText('lap', lapLine, 'LAP ' + lap + '/' + laps);
                setText('time', timeLine, state.timeText || '00:00.000');
                setText('best', bestLine, 'BEST ' + (state.bestText || '--:--.---'));
                setText('position', posBig, ordinal(state.position || 1));
                setText('racers', posSub, 'OF ' + (state.totalRacers || 8) + ' RACERS');
                setText('gap', gapLine, state.gapText || '');
                setText('rivalName', rivalName, state.rivalName || 'DUCHESS DYNAMO');
                setText('rivalGap', rivalGap, state.rivalGapText || '');
                var speed = Math.max(0, Math.round(Number(state.speedKmh) || 0));
                setText('speed', speedNum, speed);
                var ratio = Math.max(0, Math.min(1, Number(state.speedRatio) || 0));
                speedo.style.setProperty('--speed-ratio', String(ratio));
                speedo.classList.toggle('boosting', !!state.boosting);
                var driftRatio = Math.max(0, Math.min(1, Number(state.driftRatio) || 0));
                driftFill.style.width = (driftRatio * 100) + '%';
                driftWrap.classList.remove('tier-1', 'tier-2', 'tier-3');
                var tier = Math.max(0, Math.min(3, Math.floor(Number(state.driftTier) || 0)));
                if (tier > 0) driftWrap.classList.add('tier-' + tier);
                driftWrap.classList.toggle('active', !!state.driftActive || !!state.boosting);
                drawMinimap(state.dots);
            }
        };

        root.addEventListener('contextmenu', function (event) {
            if (event.target && event.target.closest && event.target.closest('.touch-btn')) event.preventDefault();
        });
        touchControls.setAttribute('aria-label', 'Touch driving controls');
        return hud;
    }

    Solaris.Hud = { create: create, ordinal: ordinal };
}(window));
