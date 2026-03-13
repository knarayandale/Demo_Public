/* ===============================================================
   Star Blaster 3D — Game Engine
   Pure HTML5 Canvas + Vanilla JS  |  No external libraries
   =============================================================== */

(function () {
  'use strict';

  // ── Canvas Setup ──────────────────────────────────────────────
  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d');

  let W, H, CX, CY;
  function resize() {
    canvas.width  = W = window.innerWidth;
    canvas.height = H = window.innerHeight;
    CX = W / 2;
    CY = H / 2;
  }
  resize();
  window.addEventListener('resize', resize);

  // ── Constants ────────────────────────────────────────────────
  const FOV           = 550;   // perspective distance
  const STAR_COUNT    = 280;
  const ENEMY_Z_SPAWN = 900;
  const PLAYER_Z      = 0;
  const SHOOT_CD      = 14;   // frames between shots
  const INVINCIBLE_DUR= 120;  // frames of invincibility after hit

  // ── State ────────────────────────────────────────────────────
  let state = 'menu';  // menu | playing | paused | gameover
  let score, lives, level, frameCount, spawnTimer, levelKills, killsNeeded;
  let scoreEl, livesEl, levelEl, finalScoreEl, finalLevelEl, levelBanner, levelBannerText;

  // ── Collections ──────────────────────────────────────────────
  let stars = [];
  let bullets = [];
  let enemies = [];
  let particles = [];
  let powerups = [];

  // ── Player ───────────────────────────────────────────────────
  const player = {
    x: 0, y: 60, z: PLAYER_Z,
    vx: 0, vy: 0,
    speed: 6,
    w: 48, h: 22,
    shootCd: 0,
    invincible: 0,
    thrusterFlicker: 0,
  };

  // ── Input ────────────────────────────────────────────────────
  const keys = {};
  document.addEventListener('keydown', e => {
    keys[e.code] = true;
    if (e.code === 'Escape') {
      if (state === 'playing') pauseGame();
      else if (state === 'paused') resumeGame();
    }
    if (e.code === 'Space') e.preventDefault();
  });

  document.addEventListener('keyup', e => { keys[e.code] = false; });

  // ── UI Elements ──────────────────────────────────────────────
  function initUI() {
    scoreEl       = document.getElementById('score-value');
    livesEl       = document.getElementById('lives-value');
    levelEl       = document.getElementById('level-value');
    finalScoreEl  = document.getElementById('final-score');
    finalLevelEl  = document.getElementById('final-level');
    levelBanner   = document.getElementById('level-banner');
    levelBannerText = document.getElementById('level-banner-text');

    document.getElementById('btn-start'  ).addEventListener('click', startGame);
    document.getElementById('btn-restart').addEventListener('click', startGame);
    document.getElementById('btn-resume' ).addEventListener('click', resumeGame);
    document.getElementById('btn-quit'   ).addEventListener('click', showMenu);
    document.getElementById('btn-menu'   ).addEventListener('click', showMenu);
  }

  function showScreen(id) {
    ['menu-screen','pause-screen','gameover-screen','hud'].forEach(s => {
      document.getElementById(s).classList.add('hidden');
    });
    if (id) document.getElementById(id).classList.remove('hidden');
  }

  function updateHUD() {
    scoreEl.textContent = score;
    levelEl.textContent = level;
    livesEl.textContent = '❤️'.repeat(Math.max(0, lives));
  }

  // ── 3-D Projection ───────────────────────────────────────────
  function project(x, y, z) {
    const scale = FOV / Math.max(FOV + z, 1);
    return { sx: CX + x * scale, sy: CY + y * scale, scale };
  }

  // ── Stars ────────────────────────────────────────────────────
  function initStars() {
    stars = [];
    for (let i = 0; i < STAR_COUNT; i++) {
      stars.push(makeStar());
    }
  }

  function makeStar(resetZ) {
    return {
      x: (Math.random() - 0.5) * 2400,
      y: (Math.random() - 0.5) * 1600,
      z: resetZ ? ENEMY_Z_SPAWN : Math.random() * ENEMY_Z_SPAWN,
      speed: 1.5 + Math.random() * 1.5,
      brightness: 0.4 + Math.random() * 0.6,
      size: 0.5 + Math.random() * 1.2,
    };
  }

  function updateStars() {
    const speedMul = 1 + (level - 1) * 0.15;
    stars.forEach(s => {
      s.z -= s.speed * speedMul;
      if (s.z <= 0) Object.assign(s, makeStar(true));
    });
  }

  function drawStars() {
    stars.forEach(s => {
      const p = project(s.x, s.y, s.z);
      const alpha = s.brightness * Math.min(1, (ENEMY_Z_SPAWN - s.z) / 80);
      const r = s.size * p.scale * 2.5;
      ctx.beginPath();
      ctx.arc(p.sx, p.sy, Math.max(0.3, r), 0, Math.PI * 2);
      ctx.fillStyle = `rgba(180,220,255,${alpha})`;
      ctx.fill();
    });
  }

  // ── Player Drawing ───────────────────────────────────────────
  function drawPlayer() {
    if (player.invincible > 0 && Math.floor(player.invincible / 6) % 2 === 0) return;

    const px = CX + player.x;
    const py = CY + player.y;

    // ── Thruster flame ──
    const flickLen = 18 + Math.random() * 14 + player.thrusterFlicker;
    const grad = ctx.createLinearGradient(px - 22, py, px - 22 - flickLen, py);
    grad.addColorStop(0, 'rgba(0,200,255,0.9)');
    grad.addColorStop(0.4, 'rgba(255,120,0,0.7)');
    grad.addColorStop(1, 'rgba(255,50,0,0)');
    ctx.beginPath();
    ctx.moveTo(px - 20, py - 5);
    ctx.lineTo(px - 20 - flickLen, py);
    ctx.lineTo(px - 20, py + 5);
    ctx.fillStyle = grad;
    ctx.fill();

    // ── Hull ──
    ctx.save();
    ctx.shadowColor = '#0af';
    ctx.shadowBlur  = 18;

    // Body
    ctx.beginPath();
    ctx.moveTo(px + 28,  py);
    ctx.lineTo(px - 10,  py - 12);
    ctx.lineTo(px - 22,  py - 7);
    ctx.lineTo(px - 18,  py);
    ctx.lineTo(px - 22,  py + 7);
    ctx.lineTo(px - 10,  py + 12);
    ctx.closePath();
    ctx.fillStyle = '#0af';
    ctx.fill();

    // Cockpit
    ctx.beginPath();
    ctx.ellipse(px + 8, py, 10, 7, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(100,240,255,0.6)';
    ctx.fill();

    // Wing stripes
    ctx.fillStyle = '#06f';
    ctx.fillRect(px - 16, py - 11, 12, 3);
    ctx.fillRect(px - 16, py +  8, 12, 3);

    ctx.restore();

    // Thruster particles emit
    if (frameCount % 2 === 0) {
      emitThruster(px - 20, py);
    }
  }

  function emitThruster(x, y) {
    for (let i = 0; i < 2; i++) {
      particles.push({
        x, y,
        vx: -2 - Math.random() * 2,
        vy: (Math.random() - 0.5) * 1.5,
        life: 18 + Math.random() * 10,
        maxLife: 28,
        r: 3 + Math.random() * 3,
        color: Math.random() > 0.5 ? '#0af' : '#f80',
      });
    }
  }

  // ── Enemy ────────────────────────────────────────────────────
  const ENEMY_TYPES = [
    {
      name: 'fighter',
      color: '#f44', glow: '#800',
      w: 30, h: 18,
      hp: 1, score: 100,
      draw(ctx, cx, cy, sc) {
        ctx.save();
        ctx.shadowColor = this.glow; ctx.shadowBlur = 14 * sc;
        ctx.fillStyle = this.color;
        ctx.beginPath();
        ctx.moveTo(cx - 16 * sc, cy);
        ctx.lineTo(cx + 6  * sc, cy - 10 * sc);
        ctx.lineTo(cx + 6  * sc, cy + 10 * sc);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#faa';
        ctx.beginPath();
        ctx.ellipse(cx - 4 * sc, cy, 5 * sc, 4 * sc, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      },
    },
    {
      name: 'gunship',
      color: '#fa0', glow: '#840',
      w: 40, h: 24,
      hp: 2, score: 200,
      draw(ctx, cx, cy, sc) {
        ctx.save();
        ctx.shadowColor = this.glow; ctx.shadowBlur = 18 * sc;
        ctx.fillStyle = this.color;
        ctx.beginPath();
        ctx.moveTo(cx - 20 * sc, cy -  6 * sc);
        ctx.lineTo(cx + 12 * sc, cy);
        ctx.lineTo(cx - 20 * sc, cy +  6 * sc);
        ctx.closePath();
        ctx.fill();
        // wings
        ctx.beginPath();
        ctx.moveTo(cx - 8  * sc, cy -  6 * sc);
        ctx.lineTo(cx - 16 * sc, cy - 20 * sc);
        ctx.lineTo(cx - 4  * sc, cy -  6 * sc);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(cx - 8  * sc, cy +  6 * sc);
        ctx.lineTo(cx - 16 * sc, cy + 20 * sc);
        ctx.lineTo(cx - 4  * sc, cy +  6 * sc);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      },
    },
    {
      name: 'dreadnought',
      color: '#c0f', glow: '#608',
      w: 60, h: 38,
      hp: 4, score: 500,
      draw(ctx, cx, cy, sc) {
        ctx.save();
        ctx.shadowColor = this.glow; ctx.shadowBlur = 24 * sc;
        // core
        ctx.fillStyle = '#808';
        ctx.beginPath();
        ctx.ellipse(cx, cy, 26 * sc, 18 * sc, 0, 0, Math.PI * 2);
        ctx.fill();
        // armor plating
        ctx.fillStyle = this.color;
        ctx.beginPath();
        ctx.moveTo(cx - 30 * sc, cy -  8 * sc);
        ctx.lineTo(cx + 20 * sc, cy - 16 * sc);
        ctx.lineTo(cx + 20 * sc, cy + 16 * sc);
        ctx.lineTo(cx - 30 * sc, cy +  8 * sc);
        ctx.closePath();
        ctx.fill();
        // eye glow
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(cx, cy, 6 * sc, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      },
    },
  ];

  function spawnEnemy() {
    const spread    = 320;
    const enemyType = ENEMY_TYPES[Math.floor(Math.random() * Math.min(level, ENEMY_TYPES.length))];
    enemies.push({
      x: (Math.random() - 0.5) * spread * 2,
      y: (Math.random() - 0.5) * spread,
      z: ENEMY_Z_SPAWN,
      vz: -(2.2 + level * 0.4 + Math.random() * 1.2),
      vx: (Math.random() - 0.5) * 0.5,
      vy: (Math.random() - 0.5) * 0.3,
      type: enemyType,
      hp: enemyType.hp,
      maxHp: enemyType.hp,
      hitFlash: 0,
    });
  }

  function updateEnemies() {
    enemies = enemies.filter(e => {
      e.z  += e.vz;
      e.x  += e.vx;
      e.y  += e.vy;
      e.hitFlash = Math.max(0, e.hitFlash - 1);

      // Passed the player — lose a life
      if (e.z <= -80) {
        hitPlayer();
        return false;
      }
      return true;
    });
  }

  function drawEnemies() {
    enemies.forEach(e => {
      const p = project(e.x, e.y, e.z);
      if (p.sx < -100 || p.sx > W + 100 || p.sy < -100 || p.sy > H + 100) return;

      if (e.hitFlash > 0) {
        ctx.save();
        ctx.globalAlpha = 0.7 + 0.3 * (e.hitFlash / 8);
      }

      e.type.draw(ctx, p.sx, p.sy, p.scale);

      // HP bar for tough enemies
      if (e.type.hp > 1) {
        const bw = 40 * p.scale;
        const bh = 4  * p.scale;
        const bx = p.sx - bw / 2;
        const by = p.sy - 28 * p.scale;
        ctx.fillStyle = '#400';
        ctx.fillRect(bx, by, bw, bh);
        ctx.fillStyle = '#f44';
        ctx.fillRect(bx, by, bw * (e.hp / e.maxHp), bh);
      }

      if (e.hitFlash > 0) ctx.restore();
    });
  }

  // ── Bullet ───────────────────────────────────────────────────
  function shoot() {
    if (player.shootCd > 0) return;
    player.shootCd = SHOOT_CD;
    const bx = CX + player.x + 30;
    const by = CY + player.y;
    bullets.push({ sx: bx, sy: by, vx: 24, vy: 0, life: 40 });
    bullets.push({ sx: bx, sy: by, vx: 22, vy: -1, life: 40 });
    bullets.push({ sx: bx, sy: by, vx: 22, vy:  1, life: 40 });
  }

  function updateBullets() {
    bullets = bullets.filter(b => {
      b.sx += b.vx;
      b.sy += b.vy;
      b.life--;
      return b.life > 0 && b.sx < W + 20;
    });
  }

  function drawBullets() {
    bullets.forEach(b => {
      const alpha = Math.min(1, b.life / 10);
      ctx.save();
      ctx.shadowColor = '#0ff';
      ctx.shadowBlur  = 10;
      ctx.fillStyle   = `rgba(0,255,255,${alpha})`;
      ctx.beginPath();
      ctx.ellipse(b.sx, b.sy, 9, 3, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
  }

  // ── Collision ────────────────────────────────────────────────
  function checkCollisions() {
    const toRemoveBullets = new Set();
    const toRemoveEnemies = new Set();

    bullets.forEach((b, bi) => {
      enemies.forEach((e, ei) => {
        const p    = project(e.x, e.y, e.z);
        const dist = Math.hypot(b.sx - p.sx, b.sy - p.sy);
        const hitR = Math.max(10, e.type.w * p.scale * 0.6);
        if (dist < hitR) {
          toRemoveBullets.add(bi);
          e.hp--;
          e.hitFlash = 8;
          if (e.hp <= 0) {
            toRemoveEnemies.add(ei);
            explode(p.sx, p.sy, e.type.color, p.scale);
            addScore(e.type.score);
          }
        }
      });
    });

    bullets = bullets.filter((_, i) => !toRemoveBullets.has(i));
    enemies = enemies.filter((_, i) => !toRemoveEnemies.has(i));
  }

  // ── Player collision with incoming enemies ─────────────────
  function checkPlayerEnemyCollision() {
    if (player.invincible > 0) return;
    const psx = CX + player.x;
    const psy = CY + player.y;

    enemies = enemies.filter(e => {
      const p    = project(e.x, e.y, e.z);
      const dist = Math.hypot(psx - p.sx, psy - p.sy);
      const hitR = Math.max(12, e.type.w * p.scale * 0.7) + 20;
      if (dist < hitR && e.z < 120) {
        hitPlayer();
        return false;
      }
      return true;
    });
  }

  // ── Score ────────────────────────────────────────────────────
  function addScore(pts) {
    score += pts;
    levelKills++;
    updateHUD();
    checkLevelUp();
  }

  function checkLevelUp() {
    if (levelKills >= killsNeeded) {
      level++;
      levelKills = 0;
      killsNeeded = Math.floor(10 + level * 3);
      showLevelBanner();
      updateHUD();
    }
  }

  function showLevelBanner() {
    levelBannerText.textContent = `LEVEL  ${level}`;
    levelBanner.classList.remove('hidden');
    // Re-trigger animation
    levelBanner.style.animation = 'none';
    void levelBanner.offsetWidth; // reflow
    levelBanner.style.animation = '';
    setTimeout(() => levelBanner.classList.add('hidden'), 1900);
  }

  // ── Hit Player ───────────────────────────────────────────────
  function hitPlayer() {
    if (player.invincible > 0) return;
    lives--;
    player.invincible = INVINCIBLE_DUR;
    updateHUD();
    screenFlash('#f00', 0.35);
    if (lives <= 0) {
      setTimeout(gameOver, 400);
    }
  }

  // ── Particles ────────────────────────────────────────────────
  function explode(x, y, color, scale) {
    const count = Math.floor(20 + scale * 30);
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = (1.5 + Math.random() * 5) * (scale + 0.3);
      particles.push({
        x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 25 + Math.random() * 25,
        maxLife: 50,
        r: (2 + Math.random() * 4) * (scale + 0.3),
        color,
      });
    }
  }

  function updateParticles() {
    particles = particles.filter(p => {
      p.x += p.vx;
      p.y += p.vy;
      p.vx *= 0.95;
      p.vy *= 0.95;
      p.life--;
      p.r  *= 0.97;
      return p.life > 0;
    });
  }

  function drawParticles() {
    particles.forEach(p => {
      const alpha = p.life / p.maxLife;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.shadowColor = p.color;
      ctx.shadowBlur  = 8;
      ctx.fillStyle   = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, Math.max(0.3, p.r), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
  }

  // ── Screen Flash ─────────────────────────────────────────────
  let flashColor = null, flashAlpha = 0;

  function screenFlash(color, alpha) {
    flashColor = color;
    flashAlpha = alpha;
  }

  function drawFlash() {
    if (flashAlpha <= 0) return;
    ctx.save();
    ctx.globalAlpha = flashAlpha;
    ctx.fillStyle   = flashColor;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
    flashAlpha = Math.max(0, flashAlpha - 0.04);
  }

  // ── Player Update ────────────────────────────────────────────
  function updatePlayer() {
    // Movement
    let dx = 0, dy = 0;
    if (keys['ArrowLeft']  || keys['KeyA']) dx = -1;
    if (keys['ArrowRight'] || keys['KeyD']) dx =  1;
    if (keys['ArrowUp']    || keys['KeyW']) dy = -1;
    if (keys['ArrowDown']  || keys['KeyS']) dy =  1;

    player.vx = dx * player.speed;
    player.vy = dy * player.speed;
    player.x  = Math.max(-CX + 60, Math.min(CX - 60, player.x + player.vx));
    player.y  = Math.max(-CY + 50, Math.min(CY - 50, player.y + player.vy));

    player.thrusterFlicker = dx !== 0 ? 8 : 0;

    // Shoot
    if (keys['Space']) shoot();
    if (player.shootCd > 0) player.shootCd--;
    if (player.invincible > 0) player.invincible--;
  }

  // ── Spawn Logic ──────────────────────────────────────────────
  function updateSpawn() {
    spawnTimer--;
    const rate = Math.max(20, 70 - level * 6);
    if (spawnTimer <= 0) {
      spawnTimer = rate + Math.floor(Math.random() * 20);
      const burst = Math.min(3, 1 + Math.floor(level / 3));
      for (let i = 0; i < burst; i++) spawnEnemy();
    }
  }

  // ── Nebula Background ────────────────────────────────────────
  function drawNebula() {
    const grad = ctx.createRadialGradient(CX * 0.6, CY * 0.4, 0, CX, CY, Math.max(W, H) * 0.85);
    grad.addColorStop(0,   'rgba(0,10,40,0.0)');
    grad.addColorStop(0.5, 'rgba(0,5,20,0.0)');
    grad.addColorStop(1,   'rgba(10,0,30,0.2)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);
  }

  // ── Grid Floor (3-D perspective tunnel ring) ─────────────────
  function drawGrid() {
    ctx.save();
    ctx.strokeStyle = 'rgba(0,80,160,0.18)';
    ctx.lineWidth   = 1;

    const cols = 10, rows = 6;
    const depth = 900;

    for (let i = 0; i <= cols; i++) {
      const xWorld = (i / cols - 0.5) * 2000;
      const near   = project(xWorld, 420, 0);
      const far    = project(xWorld, 420, depth);
      ctx.beginPath();
      ctx.moveTo(near.sx, near.sy);
      ctx.lineTo(far.sx, far.sy);
      ctx.stroke();
    }
    for (let j = 1; j <= rows; j++) {
      const zSlice = (j / rows) * depth;
      const sc     = FOV / (FOV + zSlice);
      const yw     = 420;
      ctx.beginPath();
      ctx.moveTo(project(-1000, yw, zSlice).sx, project(-1000, yw, zSlice).sy);
      ctx.lineTo(project( 1000, yw, zSlice).sx, project( 1000, yw, zSlice).sy);
      ctx.stroke();
    }
    ctx.restore();
  }

  // ── Main Loop ────────────────────────────────────────────────
  let animId;

  function loop() {
    if (state !== 'playing') return;

    frameCount++;

    // Clear
    ctx.fillStyle = '#000810';
    ctx.fillRect(0, 0, W, H);

    // Background
    drawNebula();
    updateStars();  drawStars();
    drawGrid();

    // Update
    updatePlayer();
    updateSpawn();
    updateEnemies();
    updateBullets();
    checkCollisions();
    checkPlayerEnemyCollision();
    updateParticles();

    // Draw
    drawEnemies();
    drawBullets();
    drawPlayer();
    drawParticles();
    drawFlash();

    animId = requestAnimationFrame(loop);
  }

  // ── Game Lifecycle ───────────────────────────────────────────
  function startGame() {
    score       = 0;
    lives       = 3;
    level       = 1;
    frameCount  = 0;
    spawnTimer  = 60;
    levelKills  = 0;
    killsNeeded = 13;

    player.x = 0; player.y = 60;
    player.vx = 0; player.vy = 0;
    player.shootCd = 0;
    player.invincible = 0;

    bullets   = [];
    enemies   = [];
    particles = [];
    flashAlpha = 0;

    initStars();
    updateHUD();
    showScreen('hud');
    state = 'playing';
    cancelAnimationFrame(animId);
    loop();
  }

  function pauseGame() {
    if (state !== 'playing') return;
    state = 'paused';
    cancelAnimationFrame(animId);
    showScreen('pause-screen');
  }

  function resumeGame() {
    if (state !== 'paused') return;
    state = 'playing';
    showScreen('hud');
    loop();
  }

  function gameOver() {
    state = 'gameover';
    cancelAnimationFrame(animId);
    finalScoreEl.textContent  = score;
    finalLevelEl.textContent  = `Reached Level ${level}`;
    showScreen('gameover-screen');
    screenFlash('#f00', 0.5);
  }

  function showMenu() {
    state = 'menu';
    cancelAnimationFrame(animId);
    showScreen('menu-screen');
  }

  // ── Boot ─────────────────────────────────────────────────────
  initUI();
  initStars();

  // Draw a starfield on the menu too
  (function menuBackground() {
    if (state !== 'menu' && state !== 'gameover') return;
    ctx.fillStyle = '#000810';
    ctx.fillRect(0, 0, W, H);
    updateStars(); drawStars();
    requestAnimationFrame(menuBackground);
  })();

}());
