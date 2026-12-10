// Основной игровой движок INFERNAL TAP TAP (Mobile & Desktop Edition)
// 60 FPS Canvas, мультитач-сбор, тактильная виброотдача (Haptics),
// процедурная отрисовка 35 существ и 10 редкостей, автосборщики и сохранение.

(function () {
  'use strict';

  const SAVE_KEY = 'infernal_tap_tap_save_v1';
  const RUNES = ['ᚠ', 'ᚢ', 'ᚦ', 'ᚨ', 'ᚱ', 'ᚲ', 'ᚷ', 'ᚹ', 'ᚺ', 'ᚾ', 'ᛁ', 'ᛃ', 'ᛇ', 'ᛈ', 'ᛉ', 'ᛊ', 'ᛏ', 'ᛒ', 'ᛖ', 'ᛗ', 'ᛚ', 'ᛜ', 'ᛞ', 'ᛟ'];

  // Форматирование больших чисел
  function formatNumber(num) {
    if (!Number.isFinite(num) || num < 0) return '0';
    if (num < 1000) {
      return num < 10 && num % 1 !== 0 ? num.toFixed(1) : Math.floor(num).toString();
    }
    const suffixes = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No', 'Dc', 'Ud', 'Dd'];
    const tier = Math.floor(Math.log10(num) / 3);
    if (tier < suffixes.length) {
      const scaled = num / Math.pow(1000, tier);
      return scaled.toFixed(scaled >= 100 ? 1 : 2) + suffixes[tier];
    }
    return num.toExponential(2).replace('+', '');
  }

  function formatDuration(seconds) {
    const s = Math.floor(seconds);
    if (s < 60) return `${s} сек.`;
    const m = Math.floor(s / 60);
    if (m < 60) return `${m} мин. ${s % 60} сек.`;
    const h = Math.floor(m / 60);
    return `${h} ч. ${m % 60} мин.`;
  }

  // Тактильный отклик для мобильных устройств
  function triggerHaptic(pattern) {
    if (!state.haptics) return;
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(pattern);
      } catch (e) {
        // Игнорируем блокировку вибрации до первого жеста
      }
    }
  }

  // Состояние игры по умолчанию
  function createDefaultState() {
    const altarLevels = {};
    ALTAR_UPGRADES.forEach((u) => {
      altarLevels[u.id] = 0;
    });

    const workers = {};
    WORKERS_DATA.forEach((w) => {
      workers[w.id] = {
        rank: 0,
        speed: 0,
        multi: 0
      };
    });

    return {
      souls: 0,
      totalSouls: 0,
      orbsCollected: 0,
      manualClicks: 0,
      altarLevels,
      workers,
      bestiary: {},
      muted: false,
      haptics: true,
      viewMode: 'split',
      lastSaveTime: Date.now()
    };
  }

  let state = createDefaultState();

  // Вспомогательные расчёты параметров Алтаря
  function getSpawnInterval() {
    const lvl = state.altarLevels.spawn_rate || 0;
    return Math.max(0.22, 2.2 * Math.pow(0.945, lvl));
  }

  function getLuckFactor() {
    const lvl = state.altarLevels.luck || 0;
    return 1 + lvl * 0.12;
  }

  function getSoulMultiplier() {
    const lvl = state.altarLevels.soul_value || 0;
    return Math.pow(1.22, lvl);
  }

  function getAltarCapacity() {
    const lvl = state.altarLevels.capacity || 0;
    return 8 + lvl;
  }

  function getMagnetRadius() {
    const lvl = state.altarLevels.magnet || 0;
    return 36 + lvl * 5;
  }

  function getAltarUpgradeCost(upg) {
    const lvl = state.altarLevels[upg.id] || 0;
    return Math.floor(upg.baseCost * Math.pow(upg.costScale, lvl));
  }

  function getWorkerInterval(wData, wState) {
    return Math.max(0.28, wData.baseInterval * Math.pow(0.91, wState.speed));
  }

  function getWorkerMulti(wState) {
    return 1 + wState.multi;
  }

  function getWorkerRankMultiplier(wState) {
    if (wState.rank <= 0) return 0;
    return 1 + (wState.rank - 1) * 0.45;
  }

  function getWorkerCosts(wData, wState) {
    const rankCost = wState.rank === 0
      ? wData.unlockCost
      : Math.floor(wData.rankBaseCost * Math.pow(1.68, wState.rank - 1));
    const speedCost = Math.floor(wData.speedBaseCost * Math.pow(1.62, wState.speed));
    const multiCost = Math.floor(wData.multiBaseCost * Math.pow(2.15, wState.multi));
    return { rankCost, speedCost, multiCost };
  }

  function rollCreature() {
    const luck = getLuckFactor();
    const exponent = Math.max(0.32, 1 / Math.pow(luck, 0.28));
    let totalWeight = 0;
    const weights = CREATURES.map((c) => {
      const w = Math.pow(c.weight, exponent);
      totalWeight += w;
      return w;
    });

    let r = Math.random() * totalWeight;
    for (let i = 0; i < CREATURES.length; i++) {
      r -= weights[i];
      if (r <= 0) return CREATURES[i];
    }
    return CREATURES[0];
  }

  function rollRarity() {
    const luck = getLuckFactor();
    let totalWeight = 0;
    const weights = RARITIES.map((rar, idx) => {
      const luckBoost = idx === 0 ? 1 : Math.pow(luck, 0.35 + idx * 0.14);
      const w = rar.baseWeight * luckBoost;
      totalWeight += w;
      return w;
    });

    let r = Math.random() * totalWeight;
    for (let i = 0; i < RARITIES.length; i++) {
      r -= weights[i];
      if (r <= 0) return RARITIES[i];
    }
    return RARITIES[0];
  }

  function calculateOrbValue(creature, rarity, workerBonus = 1) {
    return creature.baseValue * rarity.multiplier * getSoulMultiplier() * workerBonus;
  }

  function estimateAverageOrbValue() {
    const luck = getLuckFactor();
    const cExp = Math.max(0.32, 1 / Math.pow(luck, 0.28));
    let cSum = 0;
    let cWeightedVal = 0;
    CREATURES.forEach((c) => {
      const w = Math.pow(c.weight, cExp);
      cSum += w;
      cWeightedVal += w * c.baseValue;
    });
    const avgCreature = cWeightedVal / cSum;

    let rSum = 0;
    let rWeightedMult = 0;
    RARITIES.forEach((rar, idx) => {
      const boost = idx === 0 ? 1 : Math.pow(luck, 0.35 + idx * 0.14);
      const w = rar.baseWeight * boost;
      rSum += w;
      rWeightedMult += w * rar.multiplier;
    });
    const avgRarity = rWeightedMult / rSum;

    return avgCreature * avgRarity * getSoulMultiplier();
  }

  function calculateEstimatedSPS() {
    const avgOrb = estimateAverageOrbValue();
    const spawnPerSec = 1 / getSpawnInterval();
    let workerOrbsPerSec = 0;
    let weightedWorkerBonus = 0;

    WORKERS_DATA.forEach((wData) => {
      const wState = state.workers[wData.id];
      if (wState && wState.rank > 0) {
        const rate = getWorkerMulti(wState) / getWorkerInterval(wData, wState);
        const bonus = getWorkerRankMultiplier(wState);
        workerOrbsPerSec += rate;
        weightedWorkerBonus += rate * bonus;
      }
    });

    if (workerOrbsPerSec <= 0) return 0;
    const effectiveRate = Math.min(workerOrbsPerSec, spawnPerSec * 1.25);
    const avgWorkerMult = weightedWorkerBonus / workerOrbsPerSec;
    return effectiveRate * avgOrb * avgWorkerMult;
  }

  // =========================================================================
  // CANVAS ИГРОВАЯ СЦЕНА И ФИЗИКА
  // =========================================================================
  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d');

  let width = 800;
  let height = 600;
  let centerX = 400;
  let centerY = 300;
  let pentagramRadius = 180;

  let orbs = [];
  let particles = [];
  let floatingTexts = [];
  let spawnRings = [];
  let workerBeams = [];
  let bgEmbers = [];

  let spawnTimer = 0;
  let globalTime = 0;
  let bannerTimeout = null;

  // Поддержка мультитача: карта активных касаний/указателей (pointerId -> { x, y })
  const activePointers = new Map();

  const workerTimers = {};
  WORKERS_DATA.forEach((w) => {
    workerTimers[w.id] = Math.random() * 1.5;
  });

  function resizeCanvas() {
    const rect = canvas.parentElement.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = Math.max(240, rect.width);
    height = Math.max(140, rect.height);
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    centerX = width * 0.5;
    centerY = height * 0.52;
    const isMobile = width <= 600;
    pentagramRadius = Math.max(
      68,
      Math.min(width * (isMobile ? 0.42 : 0.36), height * (isMobile ? 0.39 : 0.36))
    );

    orbs.forEach((orb) => {
      const dist = Math.hypot(orb.anchorX - centerX, orb.anchorY - centerY);
      const maxDist = pentagramRadius * 0.84;
      if (dist > maxDist) {
        const ang = Math.atan2(orb.anchorY - centerY, orb.anchorX - centerX);
        orb.anchorX = centerX + Math.cos(ang) * maxDist * 0.85;
        orb.anchorY = centerY + Math.sin(ang) * maxDist * 0.85;
      }
    });
  }

  window.addEventListener('resize', resizeCanvas);

  function initBgEmbers() {
    bgEmbers = [];
    for (let i = 0; i < 36; i++) {
      bgEmbers.push({
        x: Math.random() * 1200,
        y: Math.random() * 900,
        vx: (Math.random() - 0.5) * 14,
        vy: -14 - Math.random() * 26,
        size: 1 + Math.random() * 2.4,
        alpha: 0.2 + Math.random() * 0.55,
        hue: Math.random() > 0.35 ? 18 : 42
      });
    }
  }

  function showRareDropBanner(creature, rarity) {
    const banner = document.getElementById('rare-drop-banner');
    const tag = document.getElementById('rare-drop-tag');
    const name = document.getElementById('rare-drop-name');

    tag.textContent = rarity.name;
    tag.style.color = rarity.color;
    tag.style.border = `1px solid ${rarity.color}`;
    name.textContent = `${creature.name} (x${rarity.multiplier})`;
    banner.style.borderColor = rarity.color;
    banner.style.boxShadow = `0 0 24px ${rarity.glow}`;

    banner.classList.remove('hidden');
    if (bannerTimeout) clearTimeout(bannerTimeout);
    bannerTimeout = setTimeout(() => {
      banner.classList.add('hidden');
    }, 3200);
  }

  function spawnOrb() {
    if (orbs.length >= getAltarCapacity()) return;

    const creature = rollCreature();
    const rarity = rollRarity();

    const angle = Math.random() * Math.PI * 2;
    const r = Math.sqrt(Math.random()) * (pentagramRadius * 0.80);
    const anchorX = centerX + Math.cos(angle) * r;
    const anchorY = centerY + Math.sin(angle) * r;

    const mobileScale = width <= 600 ? 0.92 : 1;
    const baseRadius = (18 + Math.min(7, rarity.index * 0.7)) * mobileScale;

    const orb = {
      id: Math.random().toString(36).slice(2),
      creature,
      rarity,
      anchorX,
      anchorY,
      x: anchorX,
      y: anchorY - 24,
      vx: (Math.random() - 0.5) * 20,
      vy: -40 - Math.random() * 35,
      radius: baseRadius,
      scale: 0.05,
      phase: Math.random() * Math.PI * 2,
      blinkTimer: 1.5 + Math.random() * 3.5,
      isBlinking: false,
      age: 0
    };

    orbs.push(orb);

    spawnRings.push({
      x: anchorX,
      y: anchorY,
      radius: 4,
      maxRadius: baseRadius * 2.1,
      color: rarity.color,
      alpha: 0.9
    });

    if (rarity.index >= 5) {
      audioEngine.playRareSpawn(rarity.index);
      triggerHaptic([18, 25, 22]);
      showRareDropBanner(creature, rarity);
    }
  }

  function collectOrb(orbIndex, isWorker = false, workerBonus = 1) {
    const orb = orbs[orbIndex];
    if (!orb) return;

    orbs.splice(orbIndex, 1);

    const gain = calculateOrbValue(orb.creature, orb.rarity, workerBonus);
    state.souls += gain;
    state.totalSouls += gain;
    state.orbsCollected += 1;
    if (!isWorker) {
      state.manualClicks += 1;
      triggerHaptic(orb.rarity.index >= 4 ? 22 : 9);
    }

    const cid = orb.creature.id;
    if (!state.bestiary[cid]) {
      state.bestiary[cid] = { count: 1, maxRarity: orb.rarity.index };
      renderBestiary();
    } else {
      state.bestiary[cid].count += 1;
      if (orb.rarity.index > state.bestiary[cid].maxRarity) {
        state.bestiary[cid].maxRarity = orb.rarity.index;
        renderBestiary();
      }
    }

    audioEngine.playCollect(orb.rarity.index, isWorker);

    const pCount = Math.min(24, 9 + orb.rarity.index * 2);
    for (let i = 0; i < pCount; i++) {
      const ang = (Math.PI * 2 * i) / pCount + Math.random() * 0.4;
      const spd = 45 + Math.random() * 130;
      particles.push({
        x: orb.x,
        y: orb.y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 20,
        size: 2.2 + Math.random() * 3.0,
        color: i % 2 === 0 ? orb.rarity.color : orb.creature.accentColor,
        life: 0.45 + Math.random() * 0.32,
        maxLife: 0.77
      });
    }

    floatingTexts.push({
      x: orb.x,
      y: orb.y - 10,
      vy: -52,
      text: `+${formatNumber(gain)}`,
      subText: orb.rarity.index >= 3 ? orb.rarity.name : '',
      color: orb.rarity.index === 0 ? '#ffd166' : orb.rarity.color,
      life: 0.95,
      maxLife: 0.95,
      scale: 1 + Math.min(0.45, orb.rarity.index * 0.05)
    });
  }

  function checkPointerCollection(px, py, isTap = false) {
    const magnetR = getMagnetRadius();
    const hitRadius = isTap ? Math.max(magnetR, 48) : magnetR;
    let collectedAny = false;

    for (let i = orbs.length - 1; i >= 0; i--) {
      const orb = orbs[i];
      const dist = Math.hypot(orb.x - px, orb.y - py);
      if (dist <= orb.radius + hitRadius * 0.68) {
        collectOrb(i, false, 1);
        collectedAny = true;
      }
    }

    if (isTap && !collectedAny) {
      audioEngine.playTap();
      spawnRings.push({
        x: px,
        y: py,
        radius: 4,
        maxRadius: hitRadius * 0.72,
        color: 'rgba(255, 107, 43, 0.7)',
        alpha: 0.65
      });
    }
  }

  function getCanvasCoords(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: clientX - rect.left,
      y: clientY - rect.top
    };
  }

  // Мультитач и мышь через Pointer Events
  canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    audioEngine.init();
    const pos = getCanvasCoords(e.clientX, e.clientY);
    activePointers.set(e.pointerId, pos);
    checkPointerCollection(pos.x, pos.y, true);
  });

  canvas.addEventListener('pointermove', (e) => {
    const pos = getCanvasCoords(e.clientX, e.clientY);
    if (activePointers.has(e.pointerId) || e.pointerType === 'mouse') {
      activePointers.set(e.pointerId, pos);
    }
    // На тачскрине собираем только при активном касании пальцем; на мыши — при наведении
    if (e.pointerType === 'mouse' || activePointers.has(e.pointerId)) {
      checkPointerCollection(pos.x, pos.y, false);
    }
  });

  function removePointer(e) {
    activePointers.delete(e.pointerId);
  }

  canvas.addEventListener('pointerup', removePointer);
  canvas.addEventListener('pointercancel', removePointer);
  canvas.addEventListener('pointerleave', (e) => {
    if (e.pointerType === 'mouse') {
      activePointers.delete(e.pointerId);
    }
  });

  // =========================================================================
  // ПРОЦЕДУРНАЯ ОТРИСОВКА 35 ВИДОВ СУЩЕСТВ И 10 РЕДКОСТЕЙ НА CANVAS
  // =========================================================================
  function drawCreatureOrb(c, creature, rarity, x, y, r, time, isBlinking = false) {
    c.save();
    c.translate(x, y);

    const pulse = 0.92 + 0.08 * Math.sin(time * 5 + creature.id);
    if (rarity.index === 8) {
      const hue = (time * 120) % 360;
      const grad = c.createRadialGradient(0, 0, r * 0.4, 0, 0, r * 1.95 * pulse);
      grad.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
      grad.addColorStop(0.55, `hsla(${hue}, 95%, 72%, 0.55)`);
      grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      c.fillStyle = grad;
      c.beginPath();
      c.arc(0, 0, r * 1.95 * pulse, 0, Math.PI * 2);
      c.fill();
    } else if (rarity.index === 9) {
      const chaosPulse = 1 + 0.16 * Math.sin(time * 6.5);
      const grad = c.createRadialGradient(0, 0, r * 0.5, 0, 0, r * 2.2 * chaosPulse);
      grad.addColorStop(0, '#000000');
      grad.addColorStop(0.5, 'rgba(20, 12, 5, 0.92)');
      grad.addColorStop(0.75, 'rgba(255, 215, 0, 0.85)');
      grad.addColorStop(1, 'rgba(255, 170, 0, 0)');
      c.fillStyle = grad;
      c.beginPath();
      c.arc(0, 0, r * 2.2 * chaosPulse, 0, Math.PI * 2);
      c.fill();

      c.strokeStyle = '#ffd700';
      c.lineWidth = 1.8;
      for (let k = 0; k < 3; k++) {
        c.beginPath();
        const a0 = time * 2.6 + (k * Math.PI * 2) / 3;
        c.arc(0, 0, r * 1.48, a0, a0 + 1.1);
        c.stroke();
      }
    } else if (rarity.index >= 1) {
      const auraScale = 1.35 + rarity.index * 0.08;
      const grad = c.createRadialGradient(0, 0, r * 0.5, 0, 0, r * auraScale * pulse);
      grad.addColorStop(0, rarity.glow);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = grad;
      c.beginPath();
      c.arc(0, 0, r * auraScale * pulse, 0, Math.PI * 2);
      c.fill();
    }

    if (rarity.index >= 3) {
      const orbSparkCount = Math.min(6, rarity.index - 1);
      c.fillStyle = rarity.color;
      for (let s = 0; s < orbSparkCount; s++) {
        const ang = time * 2.4 + (s * Math.PI * 2) / orbSparkCount;
        const sx = Math.cos(ang) * (r * 1.32);
        const sy = Math.sin(ang) * (r * 1.32);
        c.beginPath();
        c.arc(sx, sy, 1.8 + (rarity.index >= 7 ? 0.8 : 0), 0, Math.PI * 2);
        c.fill();
      }
    }

    drawBackAnatomy(c, creature, r, time);

    const bodyGrad = c.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.15, 0, 0, r);
    bodyGrad.addColorStop(0, lightenColor(creature.bodyColor, 35));
    bodyGrad.addColorStop(0.75, creature.bodyColor);
    bodyGrad.addColorStop(1, darkenColor(creature.bodyColor, 35));

    c.fillStyle = bodyGrad;
    c.beginPath();
    if (creature.key === 'abyss_slime' || creature.key === 'blood_slime') {
      const wobble = Math.sin(time * 6) * (r * 0.08);
      c.ellipse(0, r * 0.08, r + wobble, r - wobble * 0.7, 0, 0, Math.PI * 2);
    } else if (creature.key === 'mimic') {
      roundRectPath(c, -r * 0.92, -r * 0.82, r * 1.84, r * 1.64, r * 0.32);
    } else {
      c.arc(0, 0, r, 0, Math.PI * 2);
    }
    c.fill();

    c.lineWidth = rarity.index >= 5 ? 2.4 : 1.6;
    c.strokeStyle = rarity.color;
    c.stroke();

    drawFrontAnatomy(c, creature, r, time, isBlinking);

    c.restore();
  }

  function drawBackAnatomy(c, creature, r, time) {
    const key = creature.key;
    const flap = Math.sin(time * 9) * 0.25;

    if (key === 'kitsune') {
      for (let i = -4; i <= 4; i++) {
        c.save();
        const ang = (i * 0.22) + Math.sin(time * 4 + i) * 0.06;
        c.rotate(ang);
        c.fillStyle = i % 2 === 0 ? creature.bodyColor : creature.accentColor;
        c.beginPath();
        c.moveTo(0, r * 0.3);
        c.quadraticCurveTo(-r * 0.35, -r * 1.15, 0, -r * 1.65);
        c.quadraticCurveTo(r * 0.35, -r * 1.15, 0, r * 0.3);
        c.fill();
        c.restore();
      }
    } else if (key === 'hell_bat' || key === 'succubus_orb' || key === 'wyrmling' || key === 'gargoyle') {
      c.fillStyle = darkenColor(creature.bodyColor, 18);
      c.strokeStyle = creature.accentColor;
      c.lineWidth = 1.2;
      [-1, 1].forEach((dir) => {
        c.save();
        c.scale(dir, 1);
        c.rotate(flap);
        c.beginPath();
        c.moveTo(r * 0.6, -r * 0.1);
        c.quadraticCurveTo(r * 1.55, -r * 0.85, r * 1.75, -r * 0.15);
        c.quadraticCurveTo(r * 1.35, r * 0.05, r * 1.25, r * 0.3);
        c.quadraticCurveTo(r * 0.95, r * 0.12, r * 0.65, r * 0.32);
        c.closePath();
        c.fill();
        c.stroke();
        c.restore();
      });
    } else if (key === 'fallen_seraph') {
      [-1, 1].forEach((dir) => {
        for (let w = 0; w < 3; w++) {
          c.save();
          c.scale(dir, 1);
          c.rotate((-0.35 + w * 0.38) + flap * 0.6);
          c.fillStyle = w === 1 ? '#ffffff' : '#cfd8dc';
          c.beginPath();
          c.moveTo(r * 0.5, 0);
          c.quadraticCurveTo(r * 1.6, -r * 0.5, r * 1.85, 0);
          c.quadraticCurveTo(r * 1.4, r * 0.35, r * 0.5, r * 0.15);
          c.fill();
          c.restore();
        }
      });
      c.strokeStyle = '#ffd54f';
      c.lineWidth = 2.2;
      c.beginPath();
      c.ellipse(0, -r * 1.28, r * 0.65, r * 0.2, 0, 0.2, Math.PI * 1.85);
      c.stroke();
    } else if (key === 'void_moth') {
      [-1, 1].forEach((dir) => {
        c.save();
        c.scale(dir, 1);
        c.rotate(flap * 0.8);
        c.fillStyle = creature.accentColor;
        c.beginPath();
        c.ellipse(r * 1.15, -r * 0.2, r * 0.65, r * 0.42, -0.3, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = '#120726';
        c.beginPath();
        c.arc(r * 1.2, -r * 0.2, r * 0.18, 0, Math.PI * 2);
        c.fill();
        c.restore();
      });
    } else if (key === 'hell_spider') {
      c.strokeStyle = '#110b14';
      c.lineWidth = 2;
      [-1, 1].forEach((dir) => {
        for (let l = 0; l < 3; l++) {
          const ly = -r * 0.25 + l * (r * 0.32);
          const wave = Math.sin(time * 8 + l) * 3;
          c.beginPath();
          c.moveTo(dir * r * 0.7, ly);
          c.lineTo(dir * r * 1.35, ly - r * 0.3 + wave);
          c.lineTo(dir * r * 1.5, ly + r * 0.35);
          c.stroke();
        }
      });
    } else if (key === 'imp' || key === 'succubus_orb') {
      c.strokeStyle = creature.bodyColor;
      c.lineWidth = 2.2;
      c.beginPath();
      c.moveTo(r * 0.5, r * 0.5);
      c.quadraticCurveTo(r * 1.35, r * 0.6, r * 1.25, -r * 0.1);
      c.stroke();
      c.fillStyle = creature.accentColor;
      c.beginPath();
      c.arc(r * 1.25, -r * 0.15, r * 0.16, 0, Math.PI * 2);
      c.fill();
    } else if (key === 'hydra_orb') {
      [-1, 1].forEach((dir) => {
        c.fillStyle = creature.bodyColor;
        c.beginPath();
        c.arc(dir * r * 0.85, -r * 0.45, r * 0.42, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = creature.eyeColor;
        c.beginPath();
        c.arc(dir * r * 0.85, -r * 0.48, r * 0.1, 0, Math.PI * 2);
        c.fill();
      });
    } else if (key === 'cerberus') {
      [-1, 1].forEach((dir) => {
        c.fillStyle = darkenColor(creature.bodyColor, 10);
        c.beginPath();
        c.arc(dir * r * 0.82, -r * 0.22, r * 0.46, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = creature.eyeColor;
        c.beginPath();
        c.arc(dir * r * 0.82, -r * 0.25, r * 0.1, 0, Math.PI * 2);
        c.fill();
      });
    } else if (key === 'beholder') {
      for (let i = 0; i < 5; i++) {
        const ang = -Math.PI * 0.85 + (i * Math.PI * 0.7) / 4;
        const bx = Math.cos(ang) * r * 1.35;
        const by = Math.sin(ang) * r * 1.35;
        c.strokeStyle = creature.bodyColor;
        c.lineWidth = 2.2;
        c.beginPath();
        c.moveTo(Math.cos(ang) * r * 0.8, Math.sin(ang) * r * 0.8);
        c.lineTo(bx, by);
        c.stroke();
        c.fillStyle = '#fff';
        c.beginPath();
        c.arc(bx, by, r * 0.18, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = creature.eyeColor;
        c.beginPath();
        c.arc(bx, by, r * 0.08, 0, Math.PI * 2);
        c.fill();
      }
    }
  }

  function drawFrontAnatomy(c, creature, r, time, isBlinking) {
    const key = creature.key;

    if (key === 'imp' || key === 'succubus_orb' || key === 'archdemon' || key === 'bone_knight') {
      c.fillStyle = key === 'archdemon' ? '#ffd740' : '#f5f5f5';
      [-1, 1].forEach((dir) => {
        c.beginPath();
        c.moveTo(dir * r * 0.38, -r * 0.72);
        c.quadraticCurveTo(dir * r * 0.95, -r * 1.35, dir * r * 0.55, -r * 1.45);
        c.quadraticCurveTo(dir * r * 0.5, -r * 1.05, dir * r * 0.18, -r * 0.82);
        c.closePath();
        c.fill();
      });
    } else if (key === 'baphomet_kid' || key === 'wendigo') {
      c.strokeStyle = key === 'wendigo' ? '#cfd8dc' : '#d7ccc8';
      c.lineWidth = 3;
      [-1, 1].forEach((dir) => {
        c.beginPath();
        c.moveTo(dir * r * 0.35, -r * 0.75);
        c.quadraticCurveTo(dir * r * 1.25, -r * 1.3, dir * r * 0.9, -r * 0.55);
        c.stroke();
      });
    } else if (key === 'hellhound_pup') {
      c.fillStyle = darkenColor(creature.bodyColor, 20);
      [-1, 1].forEach((dir) => {
        c.beginPath();
        c.ellipse(dir * r * 0.88, -r * 0.05, r * 0.26, r * 0.52, dir * 0.25, 0, Math.PI * 2);
        c.fill();
      });
    } else if (key === 'cat_demon' || key === 'kitsune') {
      [-1, 1].forEach((dir) => {
        c.fillStyle = creature.bodyColor;
        c.beginPath();
        c.moveTo(dir * r * 0.25, -r * 0.78);
        c.lineTo(dir * r * 0.78, -r * 1.32);
        c.lineTo(dir * r * 0.85, -r * 0.52);
        c.closePath();
        c.fill();

        c.fillStyle = creature.accentColor;
        c.beginPath();
        c.moveTo(dir * r * 0.36, -r * 0.8);
        c.lineTo(dir * r * 0.7, -r * 1.15);
        c.lineTo(dir * r * 0.73, -r * 0.62);
        c.closePath();
        c.fill();
      });
    } else if (key === 'horned_rabbit') {
      [-1, 1].forEach((dir) => {
        c.fillStyle = creature.bodyColor;
        c.beginPath();
        c.ellipse(dir * r * 0.42, -r * 1.25, r * 0.18, r * 0.58, dir * 0.15, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = '#fff';
        c.beginPath();
        c.moveTo(dir * r * 0.15, -r * 0.85);
        c.lineTo(dir * r * 0.22, -r * 1.22);
        c.lineTo(dir * r * 0.04, -r * 0.9);
        c.fill();
      });
    } else if (key === 'pumpkin_head') {
      c.fillStyle = '#4caf50';
      c.fillRect(-r * 0.12, -r * 1.22, r * 0.24, r * 0.32);
      c.strokeStyle = 'rgba(80, 25, 0, 0.45)';
      c.lineWidth = 1.4;
      c.beginPath();
      c.ellipse(0, 0, r * 0.45, r * 0.96, 0, 0, Math.PI * 2);
      c.stroke();
    } else if (key === 'hell_jester') {
      [-1, 1].forEach((dir) => {
        c.fillStyle = dir === -1 ? '#ab47bc' : '#ef5350';
        c.beginPath();
        c.moveTo(0, -r * 0.8);
        c.quadraticCurveTo(dir * r * 0.9, -r * 1.45, dir * r * 1.15, -r * 0.85);
        c.lineTo(dir * r * 0.4, -r * 0.7);
        c.fill();
        c.fillStyle = '#ffd54f';
        c.beginPath();
        c.arc(dir * r * 1.15, -r * 0.85, r * 0.14, 0, Math.PI * 2);
        c.fill();
      });
    } else if (key === 'leviathan' || key === 'archdemon') {
      c.fillStyle = '#ffd740';
      c.beginPath();
      c.moveTo(-r * 0.45, -r * 0.85);
      c.lineTo(-r * 0.35, -r * 1.25);
      c.lineTo(-r * 0.12, -r * 0.98);
      c.lineTo(0, -r * 1.35);
      c.lineTo(r * 0.12, -r * 0.98);
      c.lineTo(r * 0.35, -r * 1.25);
      c.lineTo(r * 0.45, -r * 0.85);
      c.closePath();
      c.fill();
    } else if (key === 'mecha_imp') {
      c.strokeStyle = '#ffd54f';
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(0, -r * 0.95);
      c.lineTo(0, -r * 1.4);
      c.stroke();
      c.fillStyle = '#00e5ff';
      c.beginPath();
      c.arc(0, -r * 1.42, r * 0.15, 0, Math.PI * 2);
      c.fill();
    }

    if (key === 'cyclops' || key === 'beholder' || key === 'fallen_seraph') {
      const eyeR = r * 0.42;
      c.fillStyle = '#ffffff';
      c.beginPath();
      c.arc(0, -r * 0.08, eyeR, 0, Math.PI * 2);
      c.fill();

      if (!isBlinking) {
        c.fillStyle = creature.eyeColor;
        c.beginPath();
        c.arc(0, -r * 0.08, eyeR * 0.55, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = '#09060d';
        c.beginPath();
        c.arc(0, -r * 0.08, eyeR * 0.25, 0, Math.PI * 2);
        c.fill();
      } else {
        c.strokeStyle = '#111';
        c.lineWidth = 2.2;
        c.beginPath();
        c.moveTo(-eyeR * 0.8, -r * 0.08);
        c.lineTo(eyeR * 0.8, -r * 0.08);
        c.stroke();
      }
    } else if (key === 'mecha_imp') {
      c.fillStyle = '#0b192c';
      roundRectPath(c, -r * 0.65, -r * 0.32, r * 1.3, r * 0.38, 5);
      c.fill();
      c.fillStyle = creature.eyeColor;
      c.fillRect(-r * 0.5, -r * 0.2, r * 1.0, r * 0.14);
    } else if (key === 'plague_doctor' || key === 'shadow_raven') {
      [-1, 1].forEach((dir) => {
        c.fillStyle = creature.eyeColor;
        c.beginPath();
        c.arc(dir * r * 0.34, -r * 0.18, r * 0.15, 0, Math.PI * 2);
        c.fill();
      });
      c.fillStyle = key === 'plague_doctor' ? '#cfd8dc' : '#ffb300';
      c.beginPath();
      c.moveTo(-r * 0.2, r * 0.02);
      c.lineTo(r * 0.2, r * 0.02);
      c.lineTo(0, r * 0.58);
      c.closePath();
      c.fill();
    } else if (key === 'hell_spider') {
      const offsets = [
        [-0.32, -0.2], [0.32, -0.2],
        [-0.14, -0.28], [0.14, -0.28],
        [-0.24, 0.02], [0.24, 0.02]
      ];
      c.fillStyle = creature.eyeColor;
      offsets.forEach(([ox, oy]) => {
        c.beginPath();
        c.arc(ox * r, oy * r, r * 0.09, 0, Math.PI * 2);
        c.fill();
      });
    } else if (key === 'mimic') {
      [-1, 1].forEach((dir) => {
        c.fillStyle = creature.eyeColor;
        c.beginPath();
        c.arc(dir * r * 0.34, -r * 0.32, r * 0.14, 0, Math.PI * 2);
        c.fill();
      });
      c.fillStyle = '#2b0909';
      c.fillRect(-r * 0.68, 0, r * 1.36, r * 0.36);
      c.fillStyle = '#fff';
      for (let t = -2; t <= 2; t++) {
        c.beginPath();
        c.moveTo(t * r * 0.26 - 3, 0);
        c.lineTo(t * r * 0.26 + 3, 0);
        c.lineTo(t * r * 0.26, r * 0.18);
        c.fill();
      }
    } else {
      [-1, 1].forEach((dir) => {
        const ex = dir * r * 0.34;
        const ey = -r * 0.12;
        if (isBlinking) {
          c.strokeStyle = creature.eyeColor;
          c.lineWidth = 2;
          c.beginPath();
          c.moveTo(ex - r * 0.16, ey);
          c.lineTo(ex + r * 0.16, ey);
          c.stroke();
        } else {
          c.fillStyle = creature.eyeColor;
          c.beginPath();
          c.arc(ex, ey, r * 0.18, 0, Math.PI * 2);
          c.fill();

          c.fillStyle = '#0a060e';
          c.beginPath();
          if (key === 'cat_demon' || key === 'basilisk' || key === 'wyrmling' || key === 'leviathan') {
            c.ellipse(ex, ey, r * 0.05, r * 0.14, 0, 0, Math.PI * 2);
          } else {
            c.arc(ex, ey, r * 0.08, 0, Math.PI * 2);
          }
          c.fill();
        }
      });

      if (key === 'hellhound_pup') {
        c.fillStyle = '#ff5277';
        c.beginPath();
        c.arc(0, r * 0.34, r * 0.18, 0, Math.PI);
        c.fill();
      } else if (key === 'cat_demon' || key === 'kitsune') {
        c.strokeStyle = creature.accentColor;
        c.lineWidth = 1.3;
        c.beginPath();
        c.moveTo(-r * 0.85, r * 0.08);
        c.lineTo(-r * 0.45, r * 0.14);
        c.moveTo(r * 0.85, r * 0.08);
        c.lineTo(r * 0.45, r * 0.14);
        c.stroke();
      } else if (key === 'ember_skull' || key === 'banshee') {
        c.fillStyle = '#1a0808';
        c.beginPath();
        c.ellipse(0, r * 0.34, r * 0.24, r * 0.2, 0, 0, Math.PI * 2);
        c.fill();
      } else if (key === 'abyss_slime' || key === 'blood_slime') {
        c.fillStyle = creature.accentColor;
        c.globalAlpha = 0.65;
        c.beginPath();
        c.arc(0, r * 0.25, r * 0.26, 0, Math.PI * 2);
        c.fill();
        c.globalAlpha = 1;
      } else {
        c.strokeStyle = '#180912';
        c.lineWidth = 1.8;
        c.beginPath();
        c.arc(0, r * 0.16, r * 0.3, 0.15 * Math.PI, 0.85 * Math.PI);
        c.stroke();
        c.fillStyle = '#fff';
        c.beginPath();
        c.moveTo(-r * 0.18, r * 0.26);
        c.lineTo(-r * 0.1, r * 0.26);
        c.lineTo(-r * 0.14, r * 0.38);
        c.moveTo(r * 0.1, r * 0.26);
        c.lineTo(r * 0.18, r * 0.26);
        c.lineTo(r * 0.14, r * 0.38);
        c.fill();
      }
    }
  }

  function roundRectPath(c, x, y, w, h, radius) {
    c.beginPath();
    c.moveTo(x + radius, y);
    c.lineTo(x + w - radius, y);
    c.quadraticCurveTo(x + w, y, x + w, y + radius);
    c.lineTo(x + w, y + h - radius);
    c.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
    c.lineTo(x + radius, y + h);
    c.quadraticCurveTo(x, y + h, x, y + h - radius);
    c.lineTo(x, y + radius);
    c.quadraticCurveTo(x, y, x + radius, y);
    c.closePath();
  }

  function lightenColor(hex, percent) {
    const num = parseInt(hex.replace('#', ''), 16);
    const r = Math.min(255, (num >> 16) + percent);
    const g = Math.min(255, ((num >> 8) & 0x00ff) + percent);
    const b = Math.min(255, (num & 0x0000ff) + percent);
    return `rgb(${r}, ${g}, ${b})`;
  }

  function darkenColor(hex, percent) {
    const num = parseInt(hex.replace('#', ''), 16);
    const r = Math.max(0, (num >> 16) - percent);
    const g = Math.max(0, ((num >> 8) & 0x00ff) - percent);
    const b = Math.max(0, (num & 0x0000ff) - percent);
    return `rgb(${r}, ${g}, ${b})`;
  }

  // =========================================================================
  // ОТРИСОВКА ПЕНТАГРАММЫ И ЭФФЕКТОВ НА ARENA CANVAS
  // =========================================================================
  function drawPentagramArena(time) {
    bgEmbers.forEach((emb) => {
      ctx.fillStyle = `hsla(${emb.hue}, 95%, 60%, ${emb.alpha})`;
      ctx.beginPath();
      ctx.arc(emb.x % width, emb.y % height, emb.size, 0, Math.PI * 2);
      ctx.fill();
    });

    const aura = ctx.createRadialGradient(
      centerX, centerY, pentagramRadius * 0.15,
      centerX, centerY, pentagramRadius * 1.35
    );
    aura.addColorStop(0, 'rgba(255, 42, 85, 0.22)');
    aura.addColorStop(0.65, 'rgba(255, 90, 20, 0.08)');
    aura.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(centerX, centerY, pentagramRadius * 1.35, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(centerX, centerY);
    ctx.rotate(time * 0.18);

    ctx.strokeStyle = 'rgba(255, 55, 85, 0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, pentagramRadius * 1.08, 0, Math.PI * 2);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, pentagramRadius * 0.92, 0, Math.PI * 2);
    ctx.stroke();

    ctx.font = `${Math.max(10, Math.floor(pentagramRadius * 0.085))}px serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const runeGlow = 0.65 + 0.35 * Math.sin(time * 3);
    ctx.fillStyle = `rgba(255, 175, 65, ${runeGlow})`;

    for (let i = 0; i < RUNES.length; i++) {
      const ang = (i * Math.PI * 2) / RUNES.length;
      const rx = Math.cos(ang) * pentagramRadius;
      const ry = Math.sin(ang) * pentagramRadius;
      ctx.save();
      ctx.translate(rx, ry);
      ctx.rotate(ang + Math.PI / 2);
      ctx.fillText(RUNES[i], 0, 0);
      ctx.restore();
    }
    ctx.restore();

    ctx.save();
    ctx.translate(centerX, centerY);
    ctx.rotate(-time * 0.12);

    const starR = pentagramRadius * 0.88;
    const pts = [];
    for (let i = 0; i < 5; i++) {
      const ang = -Math.PI / 2 + (i * Math.PI * 2) / 5;
      pts.push({ x: Math.cos(ang) * starR, y: Math.sin(ang) * starR });
    }

    ctx.shadowColor = '#ff2a55';
    ctx.shadowBlur = 14;
    ctx.strokeStyle = 'rgba(255, 65, 95, 0.82)';
    ctx.lineWidth = 2.4;

    const order = [0, 2, 4, 1, 3, 0];
    ctx.beginPath();
    order.forEach((idx, step) => {
      if (step === 0) ctx.moveTo(pts[idx].x, pts[idx].y);
      else ctx.lineTo(pts[idx].x, pts[idx].y);
    });
    ctx.stroke();

    pts.forEach((pt, idx) => {
      const pSize = 3.6 + Math.sin(time * 4 + idx) * 1.4;
      ctx.fillStyle = '#ffd166';
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pSize, 0, Math.PI * 2);
      ctx.fill();
    });

    ctx.restore();

    spawnRings.forEach((ring) => {
      ctx.save();
      ctx.strokeStyle = ring.color;
      ctx.globalAlpha = ring.alpha;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(ring.x, ring.y, ring.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    });

    WORKERS_DATA.forEach((wData, tierIdx) => {
      const wState = state.workers[wData.id];
      if (!wState || wState.rank <= 0) return;

      const visibleCount = Math.min(4, wState.rank);
      const orbitR = pentagramRadius * wData.orbitRadiusRatio;
      const baseSpeed = 0.55 + tierIdx * 0.14 + wState.speed * 0.05;

      for (let v = 0; v < visibleCount; v++) {
        const ang = time * baseSpeed * (tierIdx % 2 === 0 ? 1 : -1) + (v * Math.PI * 2) / visibleCount;
        const wx = centerX + Math.cos(ang) * orbitR;
        const wy = centerY + Math.sin(ang) * orbitR;

        ctx.save();
        ctx.fillStyle = 'rgba(15, 10, 25, 0.85)';
        ctx.strokeStyle = wData.color;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(wx, wy, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.font = '12px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(wData.icon, wx, wy + 1);
        ctx.restore();
      }
    });

    workerBeams.forEach((beam) => {
      ctx.save();
      ctx.strokeStyle = beam.color;
      ctx.globalAlpha = beam.alpha;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(beam.x1, beam.y1);
      ctx.lineTo(beam.x2, beam.y2);
      ctx.stroke();
      ctx.restore();
    });

    const sortedOrbs = orbs.slice().sort((a, b) => a.y - b.y);
    sortedOrbs.forEach((orb) => {
      ctx.save();
      ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
      ctx.beginPath();
      ctx.ellipse(orb.anchorX, orb.anchorY + orb.radius * 0.85, orb.radius * 0.72 * orb.scale, orb.radius * 0.25 * orb.scale, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.translate(orb.x, orb.y);
      ctx.scale(orb.scale, orb.scale);
      drawCreatureOrb(ctx, orb.creature, orb.rarity, 0, 0, orb.radius, time, orb.isBlinking);
      ctx.restore();
    });

    particles.forEach((p) => {
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });

    floatingTexts.forEach((ft) => {
      ctx.save();
      const alpha = Math.min(1, (ft.life / ft.maxLife) * 1.4);
      ctx.globalAlpha = Math.max(0, alpha);
      ctx.font = `800 ${Math.floor(14 * ft.scale)}px 'Segoe UI', sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillStyle = '#09060d';
      ctx.fillText(ft.text, ft.x + 1.5, ft.y + 1.5);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);

      if (ft.subText) {
        ctx.font = `700 10px 'Segoe UI', sans-serif`;
        ctx.fillText(ft.subText.toUpperCase(), ft.x, ft.y - 15 * ft.scale);
      }
      ctx.restore();
    });

    // Ауры магнита для каждого активного пальца / курсора
    if (activePointers.size > 0) {
      const magR = getMagnetRadius() * 0.68;
      activePointers.forEach((pos) => {
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 190, 46, 0.48)';
        ctx.fillStyle = 'rgba(255, 42, 85, 0.10)';
        ctx.lineWidth = 1.6;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, magR, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      });
    }
  }

  // =========================================================================
  // ОБНОВЛЕНИЕ ФИЗИКИ И АВТОСБОРЩИКОВ (60 FPS)
  // =========================================================================
  function updateSimulation(dt) {
    globalTime += dt;

    spawnTimer += dt;
    const interval = getSpawnInterval();
    if (spawnTimer >= interval) {
      spawnTimer -= interval;
      spawnOrb();
    }

    for (let i = 0; i < orbs.length; i++) {
      const o = orbs[i];
      o.age += dt;
      o.scale += (1 - o.scale) * Math.min(1, dt * 12);

      o.blinkTimer -= dt;
      if (o.blinkTimer <= 0) {
        if (!o.isBlinking) {
          o.isBlinking = true;
          o.blinkTimer = 0.13;
        } else {
          o.isBlinking = false;
          o.blinkTimer = 2.2 + Math.random() * 4.0;
        }
      }

      const targetY = o.anchorY + Math.sin(globalTime * 3.4 + o.phase) * 4.5;
      const springForceY = (targetY - o.y) * 18;
      const springForceX = (o.anchorX - o.x) * 14;

      o.vx = (o.vx + springForceX * dt) * Math.pow(0.08, dt);
      o.vy = (o.vy + springForceY * dt) * Math.pow(0.08, dt);

      o.x += o.vx * dt;
      o.y += o.vy * dt;

      for (let j = i + 1; j < orbs.length; j++) {
        const o2 = orbs[j];
        const dx = o2.anchorX - o.anchorX;
        const dy = o2.anchorY - o.anchorY;
        const dist = Math.hypot(dx, dy);
        const minDist = o.radius + o2.radius + 4;
        if (dist > 0.01 && dist < minDist) {
          const push = ((minDist - dist) / dist) * 28 * dt;
          o.anchorX -= dx * push;
          o.anchorY -= dy * push;
          o2.anchorX += dx * push;
          o2.anchorY += dy * push;
        }
      }
    }

    WORKERS_DATA.forEach((wData, tierIdx) => {
      const wState = state.workers[wData.id];
      if (!wState || wState.rank <= 0) return;

      workerTimers[wData.id] = (workerTimers[wData.id] || 0) + dt;
      const wInterval = getWorkerInterval(wData, wState);
      if (workerTimers[wData.id] >= wInterval) {
        workerTimers[wData.id] -= wInterval;
        if (orbs.length > 0) {
          const catchCount = Math.min(orbs.length, getWorkerMulti(wState));
          const bonus = getWorkerRankMultiplier(wState);

          const orbitR = pentagramRadius * wData.orbitRadiusRatio;
          const baseSpeed = 0.55 + tierIdx * 0.14 + wState.speed * 0.05;
          const ang = globalTime * baseSpeed * (tierIdx % 2 === 0 ? 1 : -1);
          const wx = centerX + Math.cos(ang) * orbitR;
          const wy = centerY + Math.sin(ang) * orbitR;

          for (let c = 0; c < catchCount; c++) {
            if (orbs.length === 0) break;
            let targetIdx = 0;
            if (tierIdx >= 4) {
              let bestVal = -1;
              orbs.forEach((orb, idx) => {
                const v = orb.creature.baseValue * orb.rarity.multiplier;
                if (v > bestVal) {
                  bestVal = v;
                  targetIdx = idx;
                }
              });
            } else {
              targetIdx = Math.floor(Math.random() * orbs.length);
            }

            const targetOrb = orbs[targetIdx];
            workerBeams.push({
              x1: wx,
              y1: wy,
              x2: targetOrb.x,
              y2: targetOrb.y,
              color: wData.color,
              alpha: 0.95
            });

            collectOrb(targetIdx, true, bonus);
          }
        }
      }
    });

    for (let i = spawnRings.length - 1; i >= 0; i--) {
      const r = spawnRings[i];
      r.radius += (r.maxRadius - r.radius) * Math.min(1, dt * 8);
      r.alpha -= dt * 1.8;
      if (r.alpha <= 0) spawnRings.splice(i, 1);
    }

    for (let i = workerBeams.length - 1; i >= 0; i--) {
      workerBeams[i].alpha -= dt * 3.8;
      if (workerBeams[i].alpha <= 0) workerBeams.splice(i, 1);
    }

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 120 * dt;
      p.life -= dt;
      if (p.life <= 0) particles.splice(i, 1);
    }

    for (let i = floatingTexts.length - 1; i >= 0; i--) {
      const ft = floatingTexts[i];
      ft.y += ft.vy * dt;
      ft.vy *= Math.pow(0.4, dt);
      ft.life -= dt;
      if (ft.life <= 0) floatingTexts.splice(i, 1);
    }

    bgEmbers.forEach((emb) => {
      emb.x += emb.vx * dt;
      emb.y += emb.vy * dt;
      if (emb.y < 0) emb.y += height;
      if (emb.x < 0) emb.x += width;
    });
  }

  // =========================================================================
  // РЕНДЕРИНГ UI (ВКЛАДКИ, АЛТАРЬ, СЛУГИ, БЕСТИАРИЙ, МОДАЛКИ)
  // =========================================================================
  function renderAltarUpgrades() {
    const container = document.getElementById('altar-list');
    container.innerHTML = '';

    ALTAR_UPGRADES.forEach((upg) => {
      const lvl = state.altarLevels[upg.id] || 0;
      const isMax = lvl >= upg.maxLevel;
      const cost = getAltarUpgradeCost(upg);
      const canAfford = !isMax && state.souls >= cost;

      const card = document.createElement('div');
      card.className = 'upgrade-card';
      card.innerHTML = `
        <div class="upgrade-left">
          <div class="upgrade-icon">${upg.icon}</div>
          <div class="upgrade-info">
            <h3>${upg.name} <span class="lvl-badge">Ур. ${lvl}${isMax ? ' (МАКС)' : ''}</span></h3>
            <p>${upg.desc}</p>
            <div class="upgrade-effect">${upg.getEffectText(lvl)}</div>
          </div>
        </div>
        <button class="buy-btn" data-upg="${upg.id}" ${canAfford ? '' : 'disabled'}>
          ${isMax ? 'МАКС' : `🔥 ${formatNumber(cost)}`}
        </button>
      `;

      const btn = card.querySelector('button');
      btn.addEventListener('click', () => {
        const curLvl = state.altarLevels[upg.id] || 0;
        const curCost = getAltarUpgradeCost(upg);
        if (curLvl < upg.maxLevel && state.souls >= curCost) {
          state.souls -= curCost;
          state.altarLevels[upg.id] = curLvl + 1;
          audioEngine.playUpgrade();
          triggerHaptic([14, 24, 18]);
          saveGame();
          renderAltarUpgrades();
          updateHUD();
        }
      });

      container.appendChild(card);
    });
  }

  function renderWorkers() {
    const container = document.getElementById('workers-list');
    container.innerHTML = '';

    WORKERS_DATA.forEach((wData) => {
      const wState = state.workers[wData.id];
      const costs = getWorkerCosts(wData, wState);
      const unlocked = wState.rank > 0;
      const interval = getWorkerInterval(wData, wState);
      const multi = getWorkerMulti(wState);
      const rankMult = getWorkerRankMultiplier(wState);

      const card = document.createElement('div');
      card.className = `worker-card ${unlocked ? '' : 'locked'}`;
      card.innerHTML = `
        <div class="worker-header">
          <div class="worker-title-group">
            <div class="worker-avatar" style="border-color:${wData.color}">${wData.icon}</div>
            <div>
              <div class="worker-name">${wData.name} ${unlocked ? `<span class="lvl-badge">Ранг ${wState.rank}</span>` : ''}</div>
              <div class="worker-desc">${wData.desc}</div>
            </div>
          </div>
        </div>

        <div class="worker-stats-row">
          <span>Сила душ: <strong>${unlocked ? `x${rankMult.toFixed(2)}` : 'Не нанят'}</strong></span>
          <span>Интервал: <strong>${interval.toFixed(2)}с</strong></span>
          <span>За взмах: <strong>${multi} сф.</strong></span>
        </div>

        <div class="worker-branches">
          <button class="branch-btn" data-action="rank" ${state.souls >= costs.rankCost ? '' : 'disabled'}>
            <span class="branch-label">${unlocked ? 'Ранг +1' : 'Нанять'}</span>
            <span class="branch-val">${unlocked ? `Ур. ${wState.rank}` : 'Призыв'}</span>
            <span class="branch-cost">🔥 ${formatNumber(costs.rankCost)}</span>
          </button>

          <button class="branch-btn" data-action="speed" ${unlocked && state.souls >= costs.speedCost ? '' : 'disabled'}>
            <span class="branch-label">Скорость</span>
            <span class="branch-val">Ур. ${wState.speed}</span>
            <span class="branch-cost">🔥 ${formatNumber(costs.speedCost)}</span>
          </button>

          <button class="branch-btn" data-action="multi" ${unlocked && state.souls >= costs.multiCost ? '' : 'disabled'}>
            <span class="branch-label">Мульти-сбор</span>
            <span class="branch-val">${multi} сф.</span>
            <span class="branch-cost">🔥 ${formatNumber(costs.multiCost)}</span>
          </button>
        </div>
      `;

      card.querySelectorAll('.branch-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          const action = btn.dataset.action;
          const curCosts = getWorkerCosts(wData, wState);
          if (action === 'rank' && state.souls >= curCosts.rankCost) {
            state.souls -= curCosts.rankCost;
            wState.rank += 1;
          } else if (action === 'speed' && wState.rank > 0 && state.souls >= curCosts.speedCost) {
            state.souls -= curCosts.speedCost;
            wState.speed += 1;
          } else if (action === 'multi' && wState.rank > 0 && state.souls >= curCosts.multiCost) {
            state.souls -= curCosts.multiCost;
            wState.multi += 1;
          } else {
            return;
          }
          audioEngine.playUpgrade();
          triggerHaptic([14, 24, 18]);
          saveGame();
          renderWorkers();
          updateHUD();
        });
      });

      container.appendChild(card);
    });
  }

  function renderRarityLegend() {
    const legend = document.getElementById('rarity-legend');
    legend.innerHTML = RARITIES.map(
      (r) => `<span class="rarity-chip" style="color:${r.color}">${r.name} (x${r.multiplier})</span>`
    ).join('');
  }

  function renderBestiary() {
    const grid = document.getElementById('bestiary-grid');
    grid.innerHTML = '';

    CREATURES.forEach((creature) => {
      const entry = state.bestiary[creature.id];
      const discovered = Boolean(entry && entry.count > 0);
      const maxRar = discovered ? RARITIES[entry.maxRarity] : RARITIES[0];

      const card = document.createElement('div');
      card.className = `bestiary-card ${discovered ? 'discovered' : 'undiscovered'}`;
      if (discovered) {
        card.style.borderColor = maxRar.color;
      }

      const thumbCanvas = document.createElement('canvas');
      thumbCanvas.width = 64;
      thumbCanvas.height = 64;
      thumbCanvas.className = 'bestiary-thumb';
      const tCtx = thumbCanvas.getContext('2d');

      if (discovered) {
        drawCreatureOrb(tCtx, creature, maxRar, 32, 34, 17, 1.2, false);
      } else {
        tCtx.fillStyle = '#1e162e';
        tCtx.beginPath();
        tCtx.arc(32, 34, 17, 0, Math.PI * 2);
        tCtx.fill();
        tCtx.fillStyle = '#6b5f7d';
        tCtx.font = 'bold 18px sans-serif';
        tCtx.textAlign = 'center';
        tCtx.textBaseline = 'middle';
        tCtx.fillText('?', 32, 34);
      }

      const nameEl = document.createElement('div');
      nameEl.className = 'bestiary-name';
      nameEl.textContent = discovered ? creature.name : `??? #${creature.id}`;

      const metaEl = document.createElement('div');
      metaEl.className = 'bestiary-meta';
      if (discovered) {
        metaEl.style.color = maxRar.color;
        metaEl.textContent = `${maxRar.name} · ×${entry.count}`;
      } else {
        metaEl.textContent = 'Не открыто';
      }

      card.appendChild(thumbCanvas);
      card.appendChild(nameEl);
      card.appendChild(metaEl);

      if (discovered) {
        card.addEventListener('click', () => openCreatureDetailModal(creature, entry));
      }

      grid.appendChild(card);
    });
  }

  let inspectedCreature = null;
  function openCreatureDetailModal(creature, entry) {
    inspectedCreature = creature;
    document.getElementById('detail-creature-name').textContent = `#${creature.id} ${creature.name}`;
    document.getElementById('detail-creature-title').textContent = `«${creature.title}»`;

    const maxRar = RARITIES[entry.maxRarity];
    document.getElementById('detail-creature-meta').innerHTML = `
      <div class="stat-box">
        <div class="stat-box-label">Базовая цена</div>
        <div class="stat-box-val">🔥 ${formatNumber(creature.baseValue)}</div>
      </div>
      <div class="stat-box">
        <div class="stat-box-label">Собрано всего</div>
        <div class="stat-box-val">${entry.count} шт.</div>
      </div>
      <div class="stat-box">
        <div class="stat-box-label">Лучшая редкость</div>
        <div class="stat-box-val" style="color:${maxRar.color}">${maxRar.name}</div>
      </div>
      <div class="stat-box">
        <div class="stat-box-label">Вес призыва</div>
        <div class="stat-box-val">${creature.weight}</div>
      </div>
    `;

    const select = document.getElementById('detail-rarity-select');
    select.innerHTML = RARITIES.map(
      (r) => `<option value="${r.index}" ${r.index === entry.maxRarity ? 'selected' : ''}>${r.name} (x${r.multiplier})</option>`
    ).join('');

    drawCreatureDetailPreview();
    document.getElementById('modal-creature').classList.remove('hidden');
  }

  function drawCreatureDetailPreview() {
    if (!inspectedCreature) return;
    const prevCanvas = document.getElementById('creaturePreviewCanvas');
    const pCtx = prevCanvas.getContext('2d');
    const rarIdx = parseInt(document.getElementById('detail-rarity-select').value, 10) || 0;
    const rarity = RARITIES[rarIdx];

    pCtx.clearRect(0, 0, prevCanvas.width, prevCanvas.height);
    drawCreatureOrb(pCtx, inspectedCreature, rarity, 80, 84, 38, globalTime, false);
  }

  document.getElementById('detail-rarity-select').addEventListener('change', drawCreatureDetailPreview);

  function refreshAffordability() {
    document.querySelectorAll('#altar-list .buy-btn').forEach((btn) => {
      const upg = ALTAR_UPGRADES.find((u) => u.id === btn.dataset.upg);
      if (!upg) return;
      const lvl = state.altarLevels[upg.id] || 0;
      const isMax = lvl >= upg.maxLevel;
      const cost = getAltarUpgradeCost(upg);
      btn.disabled = isMax || state.souls < cost;
    });

    const workerCards = document.querySelectorAll('#workers-list .worker-card');
    WORKERS_DATA.forEach((wData, idx) => {
      const card = workerCards[idx];
      if (!card) return;
      const wState = state.workers[wData.id];
      const costs = getWorkerCosts(wData, wState);
      const unlocked = wState.rank > 0;
      const btns = card.querySelectorAll('.branch-btn');
      if (btns[0]) btns[0].disabled = state.souls < costs.rankCost;
      if (btns[1]) btns[1].disabled = !unlocked || state.souls < costs.speedCost;
      if (btns[2]) btns[2].disabled = !unlocked || state.souls < costs.multiCost;
    });
  }

  function updateHUD() {
    document.getElementById('souls-display').textContent = formatNumber(state.souls);
    document.getElementById('sps-display').textContent = formatNumber(calculateEstimatedSPS());

    const discoveredCount = Object.keys(state.bestiary).length;
    document.getElementById('bestiary-count-display').textContent = `${discoveredCount}/${CREATURES.length}`;

    document.getElementById('capacity-display').textContent = `${orbs.length} / ${getAltarCapacity()}`;
    const mult = getSoulMultiplier();
    document.getElementById('mult-display').textContent = `x${mult < 100 ? mult.toFixed(2) : formatNumber(mult)}`;
    document.getElementById('luck-display').textContent = `Ур. ${state.altarLevels.luck || 0}`;

    refreshAffordability();
  }

  // Переключение вкладок
  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      audioEngine.playTab();
      triggerHaptic(6);
      const targetTab = btn.dataset.tab;
      document.querySelectorAll('.tab-btn').forEach((b) => {
        b.classList.remove('active');
        b.setAttribute('aria-selected', 'false');
      });
      btn.classList.add('active');
      btn.setAttribute('aria-selected', 'true');

      document.querySelectorAll('.tab-panel').forEach((p) => p.classList.remove('active'));
      document.getElementById(`tab-${targetTab}`).classList.add('active');

      if (targetTab === 'bestiary') renderBestiary();
    });
  });

  // Мобильный переключатель высоты арены и меню
  function applyViewMode(mode) {
    const appEl = document.getElementById('app');
    appEl.dataset.viewMode = mode;
    document.querySelectorAll('.drawer-mode-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.mode === mode);
    });
    // Пересчитываем размеры Canvas после анимации перехода CSS
    setTimeout(resizeCanvas, 260);
    resizeCanvas();
  }

  document.querySelectorAll('.drawer-mode-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      audioEngine.playTab();
      triggerHaptic(8);
      state.viewMode = btn.dataset.mode;
      applyViewMode(state.viewMode);
      saveGame();
    });
  });

  // Кнопка звука
  const btnSound = document.getElementById('btn-sound');
  btnSound.addEventListener('click', () => {
    const muted = audioEngine.toggleMute();
    state.muted = muted;
    btnSound.textContent = muted ? '🔇' : '🔊';
    btnSound.classList.toggle('muted-state', muted);
    saveGame();
  });

  // Кнопка виброотклика
  const btnHaptics = document.getElementById('btn-haptics');
  btnHaptics.addEventListener('click', () => {
    state.haptics = !state.haptics;
    btnHaptics.textContent = state.haptics ? '📳' : '📴';
    btnHaptics.classList.toggle('muted-state', !state.haptics);
    if (state.haptics) triggerHaptic(18);
    saveGame();
  });

  // Кнопка статистики
  document.getElementById('btn-stats').addEventListener('click', () => {
    audioEngine.playTab();
    const discoveredCount = Object.keys(state.bestiary).length;
    document.getElementById('stats-content').innerHTML = `
      <div class="stat-box">
        <div class="stat-box-label">Текущие души</div>
        <div class="stat-box-val">🔥 ${formatNumber(state.souls)}</div>
      </div>
      <div class="stat-box">
        <div class="stat-box-label">Всего добыто душ</div>
        <div class="stat-box-val">🔥 ${formatNumber(state.totalSouls)}</div>
      </div>
      <div class="stat-box">
        <div class="stat-box-label">Собрано сфер</div>
        <div class="stat-box-val">${formatNumber(state.orbsCollected)}</div>
      </div>
      <div class="stat-box">
        <div class="stat-box-label">Ручных сборов</div>
        <div class="stat-box-val">${formatNumber(state.manualClicks)}</div>
      </div>
      <div class="stat-box">
        <div class="stat-box-label">Открыто видов</div>
        <div class="stat-box-val">${discoveredCount} / ${CREATURES.length}</div>
      </div>
      <div class="stat-box">
        <div class="stat-box-label">Пассивный доход</div>
        <div class="stat-box-val">${formatNumber(calculateEstimatedSPS())} / сек</div>
      </div>
    `;
    document.getElementById('modal-stats').classList.remove('hidden');
  });

  // Кнопка сброса прогресса
  document.getElementById('btn-reset').addEventListener('click', () => {
    audioEngine.playTab();
    document.getElementById('modal-reset').classList.remove('hidden');
  });

  document.getElementById('btn-confirm-reset').addEventListener('click', () => {
    localStorage.removeItem(SAVE_KEY);
    state = createDefaultState();
    orbs = [];
    particles = [];
    floatingTexts = [];
    applyViewMode(state.viewMode);
    saveGame();
    renderAltarUpgrades();
    renderWorkers();
    renderBestiary();
    updateHUD();
    document.getElementById('modal-reset').classList.add('hidden');
  });

  document.querySelectorAll('[data-close]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const targetId = btn.dataset.close;
      document.getElementById(targetId).classList.add('hidden');
    });
  });

  // =========================================================================
  // СОХРАНЕНИЕ, ЗАГРУЗКА И ОФЛАЙН-ДОХОД
  // =========================================================================
  function saveGame() {
    try {
      state.lastSaveTime = Date.now();
      localStorage.setItem(SAVE_KEY, JSON.stringify(state));
    } catch (err) {
      // Игнорируем ограничения квоты хранилища
    }
  }

  function loadGame() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      const def = createDefaultState();

      state = {
        ...def,
        ...parsed,
        altarLevels: { ...def.altarLevels, ...(parsed.altarLevels || {}) },
        workers: { ...def.workers, ...(parsed.workers || {}) },
        bestiary: parsed.bestiary || {}
      };

      audioEngine.setMuted(state.muted);
      btnSound.textContent = state.muted ? '🔇' : '🔊';
      btnSound.classList.toggle('muted-state', state.muted);

      btnHaptics.textContent = state.haptics ? '📳' : '📴';
      btnHaptics.classList.toggle('muted-state', !state.haptics);

      applyViewMode(state.viewMode || 'split');

      const now = Date.now();
      const elapsedSec = Math.min(12 * 3600, Math.max(0, (now - (state.lastSaveTime || now)) / 1000));
      const sps = calculateEstimatedSPS();

      if (elapsedSec >= 20 && sps > 0) {
        const offlineGain = Math.floor(sps * elapsedSec * 0.85);
        if (offlineGain > 0) {
          document.getElementById('offline-time-text').textContent =
            `Вы отсутствовали ${formatDuration(elapsedSec)}. Ваши инфернальные слуги продолжали жатву!`;
          document.getElementById('offline-souls-amount').textContent = `+${formatNumber(offlineGain)} душ`;

          const modalOffline = document.getElementById('modal-offline');
          modalOffline.classList.remove('hidden');

          document.getElementById('btn-claim-offline').onclick = () => {
            audioEngine.playUpgrade();
            triggerHaptic([16, 25, 25]);
            state.souls += offlineGain;
            state.totalSouls += offlineGain;
            modalOffline.classList.add('hidden');
            saveGame();
            updateHUD();
          };
        }
      }
    } catch (err) {
      state = createDefaultState();
    }
  }

  // =========================================================================
  // ГЛАВНЫЙ ЦИКЛ 60 FPS
  // =========================================================================
  let lastFrameTime = performance.now();
  let hudTimer = 0;

  function gameLoop(now) {
    const dt = Math.min((now - lastFrameTime) / 1000, 0.1);
    lastFrameTime = now;

    updateSimulation(dt);

    ctx.clearRect(0, 0, width, height);
    drawPentagramArena(globalTime);

    if (!document.getElementById('modal-creature').classList.contains('hidden')) {
      drawCreatureDetailPreview();
    }

    hudTimer += dt;
    if (hudTimer >= 0.12) {
      hudTimer = 0;
      updateHUD();
    }

    requestAnimationFrame(gameLoop);
  }

  loadGame();
  resizeCanvas();
  initBgEmbers();
  renderAltarUpgrades();
  renderWorkers();
  renderRarityLegend();
  renderBestiary();
  updateHUD();

  for (let i = 0; i < 4; i++) {
    spawnOrb();
  }

  setInterval(saveGame, 5000);
  window.addEventListener('beforeunload', saveGame);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      saveGame();
    }
  });
  requestAnimationFrame(gameLoop);
})();
