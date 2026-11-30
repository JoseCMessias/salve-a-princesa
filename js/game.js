(() => {
  const canvas = document.getElementById('game-canvas');
  const ctx = canvas.getContext('2d');
  const W = 320;
  const H = 180;

  // UI DOM
  const screenStart = document.getElementById('screen-start');
  const screenPause = document.getElementById('screen-pause');
  const screenGameover = document.getElementById('screen-gameover');
  const screenVictory = document.getElementById('screen-victory');
  const dialogueBox = document.getElementById('dialogue-box');
  const dialogueSpeaker = document.getElementById('dialogue-speaker');
  const dialogueText = document.getElementById('dialogue-text');
  const portraitCanvas = document.getElementById('portrait-canvas');
  const startForm = document.getElementById('start-form');
  const princessInput = document.getElementById('princess-name');
  const nameError = document.getElementById('name-error');
  const btnMute = document.getElementById('btn-mute');
  const btnPause = document.getElementById('btn-pause');
  const gameoverMsg = document.getElementById('gameover-msg');
  const victoryStats = document.getElementById('victory-stats');

  // Estado Global
  const game = {
    state: 'menu', // menu | dialogue | playing | paused | stage_clear | victory_cutscene | gameover | victory
    princessName: 'Aurora',
    princessPalette: 'rose',
    stageNum: 1,
    level: null,
    cameraX: 0,
    bossLocked: false,
    bossStarted: false,
    shakeTimer: 0,
    shakePower: 0,
    hitstop: 0,
    bannerTimer: 0,
    stageClearTimer: 0,
    cutsceneTimer: 0,
    kissDone: false,
    kissTimer: 0,
    defeatedBoss: null,
    cageBroken: false,
    timeSeconds: 0,
    stats: {
      kills: 0,
      parries: 0,
      gems: 0,
      deaths: 0
    },
    dialogueQueue: [],
    dialogueCallback: null,
    particles: [],
    popups: [],
    projectiles: [],
    drops: [],
    crates: [],
    enemies: [],
    fireflies: Array.from({ length: 24 }, (_, i) => ({
      x: (i * 63) % 1400,
      y: 35 + ((i * 37) % 105),
      phase: i * 0.7
    }))
  };

  // Input
  const keys = {
    left: false,
    right: false,
    jump: false,
    attack: false,
    shield: false,
    dash: false
  };
  const justPressed = {
    jump: false,
    attack: false,
    shield: false,
    dash: false
  };

  function setInput(action, isDown) {
    if (isDown && !keys[action]) {
      justPressed[action] = true;
    }
    keys[action] = isDown;
  }

  function clearJustPressed() {
    justPressed.jump = false;
    justPressed.attack = false;
    justPressed.shield = false;
    justPressed.dash = false;
  }

  // Jogador
  function createPlayer(x, y, keepHp = null) {
    return {
      x,
      y,
      w: 12,
      h: 15,
      vx: 0,
      vy: 0,
      facing: 1, // 1 dir, -1 esq
      onGround: false,
      coyoteTimer: 0,
      jumpBuffer: 0,
      airJumps: 1,
      hp: keepHp !== null ? Math.max(3, keepHp) : 5,
      maxHp: 5,
      invuln: 0,
      // Combate
      atkTimer: 0,
      atkCooldown: 0,
      combo: 0,
      comboWindow: 0,
      hitIdsThisSwing: new Set(),
      // Escudo & Aparar
      shielding: false,
      parryWindow: 0,
      // Dash
      dashTimer: 0,
      dashCooldown: 0,
      afterimages: [],
      animTime: 0,
      lastSafeX: x,
      lastSafeY: y
    };
  }

  let player = createPlayer(28, 130);

  // ========= EVENTOS UI =========
  document.querySelectorAll('.chip').forEach((btn) => {
    btn.addEventListener('click', () => {
      princessInput.value = btn.dataset.name;
      nameError.textContent = '';
      princessInput.focus();
      RetroAudio.sfx.blip();
    });
  });

  document.querySelectorAll('.swatch').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.swatch').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      game.princessPalette = btn.dataset.palette;
      PixelSprites.setPrincessPalette(game.princessPalette);
      RetroAudio.sfx.blip();
    });
  });

  startForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const raw = princessInput.value.trim();
    if (!raw) {
      nameError.textContent = 'Por favor, escolha o nome da princesa antes de partir!';
      princessInput.classList.remove('shake');
      void princessInput.offsetWidth;
      princessInput.classList.add('shake');
      princessInput.focus();
      return;
    }
    RetroAudio.unlock();
    RetroAudio.sfx.pickup();
    startNewAdventure(raw);
  });

  btnMute.addEventListener('click', () => {
    const m = RetroAudio.toggleMute();
    btnMute.textContent = m ? '🔇 MUDO' : '🔊 SOM';
    btnMute.blur();
  });

  btnPause.addEventListener('click', () => {
    togglePause();
    btnPause.blur();
  });

  document.getElementById('btn-resume').addEventListener('click', togglePause);
  document.getElementById('btn-restart-stage').addEventListener('click', () => {
    screenPause.classList.add('hidden');
    loadStage(game.stageNum, false);
  });
  document.getElementById('btn-back-menu').addEventListener('click', returnToMenu);
  document.getElementById('btn-retry-stage').addEventListener('click', () => {
    screenGameover.classList.add('hidden');
    loadStage(game.stageNum, false);
  });
  document.getElementById('btn-gameover-menu').addEventListener('click', returnToMenu);
  document.getElementById('btn-play-again').addEventListener('click', returnToMenu);

  dialogueBox.addEventListener('click', advanceDialogue);

  // Teclado
  window.addEventListener('keydown', (e) => {
    const code = e.code;

    if (code === 'KeyM' && document.activeElement !== princessInput) {
      const m = RetroAudio.toggleMute();
      btnMute.textContent = m ? '🔇 MUDO' : '🔊 SOM';
      return;
    }

    if (game.state === 'dialogue') {
      if (['Space', 'Enter', 'KeyJ', 'KeyZ'].includes(code)) {
        e.preventDefault();
        advanceDialogue();
      }
      return;
    }

    if (code === 'Escape' || code === 'KeyP') {
      if (game.state === 'playing' || game.state === 'paused') {
        e.preventDefault();
        togglePause();
      }
      return;
    }

    if (game.state !== 'playing') return;

    if (['ArrowLeft', 'KeyA'].includes(code)) setInput('left', true);
    if (['ArrowRight', 'KeyD'].includes(code)) setInput('right', true);
    if (['ArrowUp', 'KeyW', 'Space'].includes(code)) {
      e.preventDefault();
      setInput('jump', true);
    }
    if (['KeyJ', 'KeyZ', 'KeyF'].includes(code)) {
      e.preventDefault();
      setInput('attack', true);
    }
    if (['KeyK', 'KeyX'].includes(code)) {
      e.preventDefault();
      setInput('shield', true);
    }
    if (['KeyL', 'KeyC', 'ShiftLeft', 'ShiftRight'].includes(code)) {
      e.preventDefault();
      setInput('dash', true);
    }
  });

  window.addEventListener('keyup', (e) => {
    const code = e.code;
    if (['ArrowLeft', 'KeyA'].includes(code)) setInput('left', false);
    if (['ArrowRight', 'KeyD'].includes(code)) setInput('right', false);
    if (['ArrowUp', 'KeyW', 'Space'].includes(code)) setInput('jump', false);
    if (['KeyJ', 'KeyZ', 'KeyF'].includes(code)) setInput('attack', false);
    if (['KeyK', 'KeyX'].includes(code)) setInput('shield', false);
    if (['KeyL', 'KeyC', 'ShiftLeft', 'ShiftRight'].includes(code)) setInput('dash', false);
  });

  // Mouse no canvas (Botão esq = espada, dir = escudo)
  canvas.addEventListener('mousedown', (e) => {
    if (game.state !== 'playing') return;
    RetroAudio.unlock();
    if (e.button === 0) setInput('attack', true);
    if (e.button === 2) setInput('shield', true);
  });
  window.addEventListener('mouseup', (e) => {
    if (e.button === 0) setInput('attack', false);
    if (e.button === 2) setInput('shield', false);
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  // Touch controls
  document.querySelectorAll('.touch-btn').forEach((btn) => {
    const act = btn.dataset.key;
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      RetroAudio.unlock();
      if (game.state === 'dialogue') {
        advanceDialogue();
        return;
      }
      setInput(act, true);
    });
    const release = (e) => {
      e.preventDefault();
      setInput(act, false);
    };
    btn.addEventListener('pointerup', release);
    btn.addEventListener('pointercancel', release);
    btn.addEventListener('pointerleave', release);
  });

  // ========= FLUXO DE JOGO =========
  function syncPrincessLabels() {
    document.querySelectorAll('.js-princess-name').forEach((el) => {
      el.textContent = game.princessName;
    });
  }

  function startNewAdventure(name) {
    game.princessName = name;
    syncPrincessLabels();
    game.timeSeconds = 0;
    game.stats = { kills: 0, parries: 0, gems: 0, deaths: 0 };
    screenStart.classList.add('hidden');
    btnPause.classList.remove('hidden');
    loadStage(1, false);
  }

  function returnToMenu() {
    RetroAudio.stopMusic();
    screenPause.classList.add('hidden');
    screenGameover.classList.add('hidden');
    screenVictory.classList.add('hidden');
    dialogueBox.classList.add('hidden');
    btnPause.classList.add('hidden');
    screenStart.classList.remove('hidden');
    game.state = 'menu';
  }

  function togglePause() {
    if (game.state === 'playing') {
      game.state = 'paused';
      screenPause.classList.remove('hidden');
      RetroAudio.stopMusic();
    } else if (game.state === 'paused') {
      game.state = 'playing';
      screenPause.classList.add('hidden');
      RetroAudio.startMusic(game.stageNum);
    }
  }

  function loadStage(stageNum, keepHp) {
    game.stageNum = stageNum;
    const lvl = GameLevels.buildStage(stageNum, game.princessName);
    game.level = lvl;
    game.cameraX = 0;
    game.bossLocked = false;
    game.bossStarted = false;
    game.defeatedBoss = null;
    game.kissDone = false;
    game.kissTimer = 0;
    game.cageBroken = false;
    game.bannerTimer = 2.6;
    game.particles = [];
    game.popups = [];
    game.projectiles = [];
    game.drops = lvl.items.map((it) => ({
      x: it.x,
      y: it.y,
      type: it.type,
      vy: 0,
      bob: Math.random() * 6
    }));
    game.crates = lvl.crates.map((c, idx) => ({
      id: idx,
      x: c.x,
      y: c.y,
      w: 14,
      h: 14,
      drop: c.drop,
      hp: 1
    }));
    game.enemies = lvl.enemies.map((e, idx) => spawnEnemy(e, idx));

    const prevHp = keepHp ? player.hp : null;
    player = createPlayer(lvl.spawn.x, lvl.spawn.y, prevHp);

    RetroAudio.startMusic(stageNum);
    if (lvl.introDialogue && lvl.introDialogue.length > 0) {
      startDialogue(lvl.introDialogue, () => {
        game.state = 'playing';
      });
    } else {
      game.state = 'playing';
    }
  }

  function spawnEnemy(def, id) {
    const specs = {
      slime:           { w: 14, h: 10, hp: 2, speed: 32, dmg: 1 },
      goblin:          { w: 12, h: 14, hp: 3, speed: 48, dmg: 1 },
      goblin_elite:    { w: 14, h: 15, hp: 5, speed: 56, dmg: 1 },
      archer:          { w: 12, h: 14, hp: 2, speed: 24, dmg: 1 },
      skeleton:        { w: 14, h: 16, hp: 4, speed: 36, dmg: 1, shielded: true },
      skeleton_warden: { w: 16, h: 17, hp: 7, speed: 42, dmg: 1, shielded: true },
      bat:             { w: 14, h: 10, hp: 2, speed: 46, dmg: 1, flying: true },
      boss:            { w: 22, h: 24, hp: 16, speed: 54, dmg: 1, isBoss: true }
    };
    const s = specs[def.type];
    return {
      id,
      type: def.type,
      x: def.x,
      y: def.y,
      baseY: def.y,
      w: s.w,
      h: s.h,
      vx: s.speed * 0.5,
      vy: 0,
      hp: s.hp,
      maxHp: s.hp,
      speed: s.speed,
      dmg: s.dmg,
      shielded: !!s.shielded,
      flying: !!s.flying,
      isBoss: !!s.isBoss,
      patrol: def.patrol,
      facing: -1,
      state: 'patrol', // patrol | windup | attack | stunned | dash
      timer: 0.4 + Math.random() * 0.6,
      cooldown: 0,
      hitFlash: 0,
      animTime: Math.random() * 5,
      didSwingHit: false,
      bossMoveIdx: 0
    };
  }

  function startDialogue(lines, onDone) {
    game.state = 'dialogue';
    game.dialogueQueue = lines.slice();
    game.dialogueCallback = onDone;
    showNextDialogueLine();
  }

  function showNextDialogueLine() {
    if (game.dialogueQueue.length === 0) {
      dialogueBox.classList.add('hidden');
      if (game.dialogueCallback) {
        const cb = game.dialogueCallback;
        game.dialogueCallback = null;
        cb();
      }
      return;
    }
    const line = game.dialogueQueue.shift();
    dialogueSpeaker.textContent = line.speaker;
    dialogueText.textContent = line.text;
    PixelSprites.drawPortrait(portraitCanvas, line.portrait);
    dialogueBox.classList.remove('hidden');
    RetroAudio.sfx.blip();
  }

  function advanceDialogue() {
    if (game.state !== 'dialogue') return;
    showNextDialogueLine();
  }

  // ========= PARTICULAS & POPUPS =========
  function addParticles(x, y, color, count = 8, speed = 65) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = (0.3 + Math.random() * 0.7) * speed;
      game.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 20,
        life: 0.25 + Math.random() * 0.3,
        maxLife: 0.55,
        size: Math.random() < 0.4 ? 2 : 1,
        color
      });
    }
  }

  function addPopup(x, y, text, color = '#fff') {
    game.popups.push({ x, y, text, color, life: 0.85, vy: -22 });
  }

  function triggerShake(power, duration) {
    game.shakePower = Math.max(game.shakePower, power);
    game.shakeTimer = Math.max(game.shakeTimer, duration);
  }

  // ========= FÍSICA & COLISÃO =========
  function rectsOverlap(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }

  function moveAndCollide(ent, dt) {
    const plats = game.level.platforms;

    // Eixo X
    ent.x += ent.vx * dt;
    if (game.bossLocked && ent === player) {
      const arena = game.level.bossArena;
      ent.x = Math.max(arena.lockLeft + 2, Math.min(arena.lockRight - ent.w - 2, ent.x));
    } else if (game.bossLocked && ent.isBoss) {
      const arena = game.level.bossArena;
      ent.x = Math.max(arena.lockLeft + 4, Math.min(arena.lockRight - ent.w - 28, ent.x));
    } else {
      ent.x = Math.max(0, Math.min(game.level.width - ent.w, ent.x));
    }

    for (const p of plats) {
      if (p.kind.endsWith('_plat') || p.kind === 'wood') continue; // Plataformas finas atravessáveis por baixo/lados
      if (rectsOverlap(ent, p)) {
        if (ent.vx > 0) ent.x = p.x - ent.w;
        else if (ent.vx < 0) ent.x = p.x + p.w;
        ent.vx = 0;
      }
    }

    // Eixo Y
    const prevBottom = ent.y + ent.h;
    ent.y += ent.vy * dt;
    ent.onGround = false;

    for (const p of plats) {
      const isOneWay = p.kind.endsWith('_plat') || p.kind === 'wood';
      if (isOneWay) {
        if (ent.vy >= 0 && prevBottom <= p.y + 4 && rectsOverlap(ent, p)) {
          ent.y = p.y - ent.h;
          ent.vy = 0;
          ent.onGround = true;
        }
      } else if (rectsOverlap(ent, p)) {
        if (ent.vy > 0) {
          ent.y = p.y - ent.h;
          ent.vy = 0;
          ent.onGround = true;
        } else if (ent.vy < 0) {
          ent.y = p.y + p.h;
          ent.vy = 0;
        }
      }
    }
  }

  // ========= UPDATE PRINCIPAL =========
  function update(dt) {
    if (game.hitstop > 0) {
      game.hitstop -= dt;
      updateEffects(dt);
      clearJustPressed();
      return;
    }

    if (game.bannerTimer > 0) game.bannerTimer -= dt;
    if (game.shakeTimer > 0) {
      game.shakeTimer -= dt;
      if (game.shakeTimer <= 0) game.shakePower = 0;
    }

    if (game.state === 'stage_clear') {
      game.stageClearTimer -= dt;
      updateEffects(dt);
      if (game.stageClearTimer <= 0) {
        loadStage(game.stageNum + 1, true);
      }
      clearJustPressed();
      return;
    }

    if (game.state === 'victory_cutscene') {
      game.cutsceneTimer += dt;
      player.animTime += dt;
      updateEffects(dt);

      const arena = game.level.bossArena;
      const pPos = arena.princessPos;
      const groundHeroY = GameLevels.GROUND_Y - player.h;

      // 0) Atualiza o chefão caído no chão e depois o faz desaparecer
      if (game.defeatedBoss) {
        const db = game.defeatedBoss;
        db.timer += dt;
        if (db.y < GameLevels.GROUND_Y - db.h) {
          db.vy = Math.min(280, db.vy + 620 * dt);
          db.y = Math.min(GameLevels.GROUND_Y - db.h, db.y + db.vy * dt);
        }
        // Começa a sumir depois que o herói tocou o chão e já está indo até a princesa
        if (player.onGround && db.timer > 0.9) {
          db.alpha = Math.max(0, db.alpha - dt * 1.15);
          if (Math.random() < 0.45) {
            addParticles(db.x + db.w * 0.5, GameLevels.GROUND_Y - 5, '#a348e0', 1, 35);
          }
          if (db.alpha <= 0) {
            addParticles(db.x + db.w * 0.5, GameLevels.GROUND_Y - 6, '#d86bff', 12, 55);
            game.defeatedBoss = null;
          }
        }
      }

      // 1) Se o herói estiver no ar (ou em plataforma), completa a descida até o chão
      if (player.y < groundHeroY) {
        player.onGround = false;
        player.vx *= 0.9;
        player.vy = Math.min(280, Math.max(40, player.vy + 620 * dt));
        player.x = Math.max(arena.lockLeft + 6, Math.min(arena.lockRight - 36, player.x + player.vx * dt));
        player.y = Math.min(groundHeroY, player.y + player.vy * dt);
        if (player.y >= groundHeroY) {
          player.y = groundHeroY;
          player.vy = 0;
          player.onGround = true;
          addParticles(player.x + 6, player.y + player.h, '#cfd8dc', 5, 30);
        }
      } else {
        player.y = groundHeroY;
        player.vy = 0;
        player.onGround = true;

        // 2) Herói caminha na direção da princesa até encontrá-la
        const meetDist = 11;
        const princessTargetX = Math.min(arena.lockRight - 24, Math.max(arena.lockLeft + 40, pPos.x));
        const desiredHeroX = princessTargetX - meetDist;
        const heroDiff = desiredHeroX - player.x;

        if (Math.abs(heroDiff) > 1.2) {
          const dir = Math.sign(heroDiff);
          player.facing = dir;
          player.vx = dir * 58;
          player.x += player.vx * dt;
        } else {
          player.x = desiredHeroX;
          player.vx = 0;
          player.facing = 1;

          // 3) Beijo ao chegar na princesa
          if (!game.kissDone) {
            game.kissDone = true;
            game.kissTimer = 0;
            RetroAudio.sfx.pickup();
            const midX = (player.x + pPos.x) * 0.5 + 6;
            addParticles(midX, pPos.y + 2, '#ff5e8a', 12, 42);
            addParticles(midX, pPos.y + 2, '#ffd447', 6, 36);
            addPopup(midX, pPos.y - 8, '♥', '#ff5e8a');
          }
          game.kissTimer += dt;
          if (Math.random() < 0.35) {
            addParticles(
              (player.x + pPos.x) * 0.5 + 6,
              pPos.y - 2,
              Math.random() < 0.6 ? '#ff5e8a' : '#ffd447',
              1,
              24
            );
          }

          // Só abre o diálogo final depois do beijo e após o boss sumir do cenário
          if (!game.defeatedBoss && game.kissTimer >= 1.45) {
            game.state = 'victory';
            startDialogue(
              [
                {
                  speaker: `Princesa ${game.princessName}`,
                  portrait: 'princess',
                  text: `Você conseguiu! Obrigada por arriscar sua vida para me salvar, nobre herói!`
                },
                {
                  speaker: 'Herói',
                  portrait: 'knight',
                  text: `Minha espada sempre protegerá você, Princesa ${game.princessName}. Vamos voltar para casa!`
                }
              ],
              showVictoryScreen
            );
          }
        }
      }

      clearJustPressed();
      return;
    }

    if (game.state !== 'playing') {
      clearJustPressed();
      return;
    }

    game.timeSeconds += dt;

    updatePlayer(dt);
    updateEnemies(dt);
    updateProjectiles(dt);
    updateDrops(dt);
    updateEffects(dt);
    checkBossTrigger();
    checkStagePortal();
    updateCamera(dt);

    clearJustPressed();
  }

  function updatePlayer(dt) {
    player.animTime += dt;
    if (player.invuln > 0) player.invuln -= dt;
    if (player.atkCooldown > 0) player.atkCooldown -= dt;
    if (player.comboWindow > 0) {
      player.comboWindow -= dt;
      if (player.comboWindow <= 0) player.combo = 0;
    }
    if (player.dashCooldown > 0) player.dashCooldown -= dt;
    if (player.parryWindow > 0) player.parryWindow -= dt;

    // Salva última posição segura em chão firme (para respawns de espinhos)
    if (player.onGround) {
      const onSolid = game.level.platforms.some(
        (p) => !p.kind.endsWith('_plat') && p.kind !== 'wood' &&
          player.x + 2 >= p.x && player.x + player.w - 2 <= p.x + p.w &&
          Math.abs(player.y + player.h - p.y) < 3
      );
      if (onSolid) {
        player.lastSafeX = player.x;
        player.lastSafeY = player.y;
      }
    }

    // Dash
    if (justPressed.dash && player.dashCooldown <= 0 && player.dashTimer <= 0) {
      player.dashTimer = 0.16;
      player.dashCooldown = 0.72;
      player.invuln = Math.max(player.invuln, 0.2);
      player.atkTimer = 0;
      RetroAudio.sfx.dash();
      addParticles(player.x + 6, player.y + 10, '#66c2ff', 6, 45);
    }

    if (player.dashTimer > 0) {
      player.dashTimer -= dt;
      player.vx = player.facing * 215;
      player.vy = 0;
      if (Math.random() < 0.65) {
        player.afterimages.push({ x: player.x, y: player.y, facing: player.facing, life: 0.14 });
      }
      moveAndCollide(player, dt);
      checkPitHazards();
      return;
    }

    // Escudo / Aparar
    const wantsShield = keys.shield && player.atkTimer <= 0;
    if (wantsShield && !player.shielding) {
      player.parryWindow = 0.22; // Janela generosa e gostosa de aparar!
    }
    player.shielding = wantsShield;

    // Ataque de Espada (3 hits combo)
    if (justPressed.attack && player.atkCooldown <= 0) {
      player.shielding = false;
      player.combo = player.comboWindow > 0 ? (player.combo % 3) + 1 : 1;
      player.atkTimer = player.combo === 3 ? 0.24 : 0.19;
      player.atkCooldown = player.combo === 3 ? 0.30 : 0.18;
      player.comboWindow = 0.45;
      player.hitIdsThisSwing.clear();
      // Pequeno avanço no golpe
      player.vx = player.facing * (player.combo === 3 ? 85 : 42);
      RetroAudio.sfx.sword(player.combo);
    }

    if (player.atkTimer > 0) {
      player.atkTimer -= dt;
      checkPlayerSwordHits();
    }

    // Movimento horizontal
    const moveDir = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    if (player.atkTimer <= 0) {
      const maxSpd = player.shielding ? 46 : 96;
      if (moveDir !== 0) {
        player.facing = moveDir;
        player.vx = moveDir * maxSpd;
      } else {
        player.vx *= 0.65;
        if (Math.abs(player.vx) < 4) player.vx = 0;
      }
    } else {
      player.vx *= 0.88;
    }

    // Pulo com Coyote Time + Jump Buffer + Pulo Duplo
    if (player.onGround) {
      player.coyoteTimer = 0.09;
      player.airJumps = 1;
    } else {
      player.coyoteTimer = Math.max(0, player.coyoteTimer - dt);
    }

    if (justPressed.jump) player.jumpBuffer = 0.1;
    else player.jumpBuffer = Math.max(0, player.jumpBuffer - dt);

    if (player.jumpBuffer > 0 && player.coyoteTimer > 0) {
      player.vy = -215;
      player.onGround = false;
      player.coyoteTimer = 0;
      player.jumpBuffer = 0;
      RetroAudio.sfx.jump();
      addParticles(player.x + 6, player.y + 15, '#cfd8dc', 4, 25);
    } else if (justPressed.jump && player.airJumps > 0) {
      player.vy = -205;
      player.airJumps--;
      player.jumpBuffer = 0;
      RetroAudio.sfx.jump();
      addParticles(player.x + 6, player.y + 15, '#9be7ff', 7, 40);
    }

    // Corte de pulo variável
    if (!keys.jump && player.vy < -90) {
      player.vy *= 0.72;
    }

    // Gravidade
    player.vy = Math.min(340, player.vy + 620 * dt);
    moveAndCollide(player, dt);

    checkPitHazards();
  }

  function checkPitHazards() {
    if (game.state !== 'playing') return;

    // Queda fora da tela (abismo)
    if (player.y >= H) {
      triggerGameOver('pit');
      return;
    }

    // Queda nos espinhos do buraco (morte imediata, ignora invulnerabilidade)
    for (const sp of game.level.spikes) {
      if (rectsOverlap(player, sp)) {
        triggerGameOver('pit');
        return;
      }
    }
  }

  function getSwordHitbox() {
    const reach = player.combo === 3 ? 34 : 28;
    return {
      x: player.facing === 1 ? player.x + player.w - 3 : player.x - reach + 3,
      y: player.y - 4,
      w: reach,
      h: 22
    };
  }

  function checkPlayerSwordHits() {
    const box = getSwordHitbox();
    const baseDmg = player.combo === 3 ? 2 : 1;

    // Quebrar caixotes
    for (let i = game.crates.length - 1; i >= 0; i--) {
      const c = game.crates[i];
      if (rectsOverlap(box, c)) {
        RetroAudio.sfx.breakCrate();
        addParticles(c.x + 7, c.y + 7, '#a86b3a', 10, 75);
        game.drops.push({ x: c.x + 2, y: c.y + 2, type: c.drop, vy: -95, bob: 0 });
        game.crates.splice(i, 1);
      }
    }

    // Defletir flechas com a espada!
    for (const p of game.projectiles) {
      if (p.fromEnemy && p.kind === 'arrow' && rectsOverlap(box, p)) {
        p.fromEnemy = false;
        p.vx = -p.vx * 1.35;
        RetroAudio.sfx.parry();
        addParticles(p.x, p.y, '#ffd447', 6, 60);
        addPopup(p.x, p.y - 6, 'REBATIDA!', '#ffd447');
      }
    }

    // Atingir inimigos
    for (const e of game.enemies) {
      if (e.hp <= 0 || player.hitIdsThisSwing.has(e.id)) continue;
      if (!rectsOverlap(box, e)) continue;

      player.hitIdsThisSwing.add(e.id);

      // Esqueleto com escudo bloqueia golpes frontais fora de ataque/atordoamento
      const hitFromFront = Math.sign(player.x - e.x) === e.facing;
      if (e.shielded && e.state === 'patrol' && hitFromFront && player.combo !== 3) {
        RetroAudio.sfx.shield();
        addParticles(e.x + e.w * 0.5, e.y + 6, '#b0bec5', 6, 55);
        addPopup(e.x, e.y - 6, 'BLOQUEADO', '#b0bec5');
        e.vx = -e.facing * 25;
        continue;
      }

      const dmg = e.state === 'stunned' ? baseDmg * 2 : baseDmg;
      damageEnemy(e, dmg, player.facing);
    }
  }

  function damageEnemy(e, dmg, dir, fromStomp = false) {
    e.hp -= dmg;
    e.hitFlash = 0.14;
    e.vx = dir * (e.isBoss ? 35 : fromStomp ? 45 : 80);
    if (!fromStomp && !e.flying && e.onGround) e.vy = -65;

    RetroAudio.sfx.hit();
    game.hitstop = dmg >= 2 ? 0.055 : 0.035;
    triggerShake(dmg >= 2 ? 2.5 : 1.5, 0.12);

    const sparkColor = e.state === 'stunned' ? '#ffd447' : '#ff6b6b';
    addParticles(e.x + e.w * 0.5, e.y + e.h * 0.4, sparkColor, 9, 85);
    addPopup(e.x + 4, e.y - 4, e.state === 'stunned' ? `-${dmg} CRÍTICO!` : `-${dmg}`, sparkColor);

    if (e.hp <= 0) {
      game.stats.kills++;
      addParticles(e.x + e.w * 0.5, e.y + e.h * 0.5, e.isBoss ? '#c76bff' : '#ffd447', 16, 100);
      if (e.isBoss) {
        onBossDefeated(e);
      } else if (Math.random() < 0.35) {
        game.drops.push({ x: e.x + 2, y: e.y, type: 'gem', vy: -85, bob: 0 });
      }
    }
  }

  function triggerGameOver(reason = 'battle') {
    if (game.state === 'gameover') return;
    player.hp = 0;
    player.atkTimer = 0;
    game.stats.deaths++;
    game.state = 'gameover';
    RetroAudio.stopMusic();
    RetroAudio.sfx.hurt();
    RetroAudio.sfx.gameOver();
    triggerShake(3.5, 0.25);
    addParticles(player.x + 6, Math.min(H - 6, player.y + 7), '#ff4d6d', 16, 95);

    if (reason === 'pit') {
      gameoverMsg.innerHTML = `Você caiu no abismo! A Princesa <span class="js-princess-name"></span> ainda aguarda seu resgate!`;
    } else {
      gameoverMsg.innerHTML = `A Princesa <span class="js-princess-name"></span> ainda aguarda seu resgate!`;
    }
    syncPrincessLabels();
    screenGameover.classList.remove('hidden');
  }

  function hurtPlayer(dmg, sourceX, allowPassiveShield = true) {
    if (player.invuln > 0) return;

    const attackFromFront = Math.sign(sourceX - (player.x + 6)) === player.facing;

    // Escudo / Aparar
    if (player.shielding && attackFromFront) {
      if (player.parryWindow > 0) {
        // APARADA PERFEITA!
        game.stats.parries++;
        RetroAudio.sfx.parry();
        game.hitstop = 0.08;
        triggerShake(2.5, 0.14);
        addParticles(player.x + 6 + player.facing * 6, player.y + 7, '#ffd447', 14, 95);
        addPopup(player.x, player.y - 10, 'APAROU!', '#ffd447');
        return 'parried';
      }
      if (allowPassiveShield) {
        // Bloqueio normal
        RetroAudio.sfx.shield();
        player.vx = -player.facing * 65;
        addParticles(player.x + 6 + player.facing * 6, player.y + 7, '#90caf9', 6, 55);
        addPopup(player.x, player.y - 8, 'DEFENDIDO', '#90caf9');
        return 'blocked';
      }
    }

    player.hp = Math.max(0, player.hp - dmg);
    player.invuln = 1.05;
    player.atkTimer = 0;
    RetroAudio.sfx.hurt();
    triggerShake(3.2, 0.2);
    addParticles(player.x + 6, player.y + 7, '#ff4d6d', 12, 85);
    addPopup(player.x + 2, player.y - 8, `-${dmg}`, '#ff4d6d');

    const kbDir = sourceX > player.x ? -1 : 1;
    player.vx = kbDir * 115;
    player.vy = -125;

    if (player.hp <= 0) {
      triggerGameOver('battle');
    }
    return 'hit';
  }

  function updateEnemies(dt) {
    for (let i = game.enemies.length - 1; i >= 0; i--) {
      const e = game.enemies[i];
      if (e.hp <= 0) {
        game.enemies.splice(i, 1);
        continue;
      }

      e.animTime += dt;
      if (e.hitFlash > 0) e.hitFlash -= dt;
      if (e.cooldown > 0) e.cooldown -= dt;

      const dx = player.x + 6 - (e.x + e.w * 0.5);
      const dy = player.y + 7 - (e.y + e.h * 0.5);
      const dist = Math.hypot(dx, dy);

      if (e.state === 'stunned') {
        e.timer -= dt;
        e.vx *= 0.8;
        if (e.timer <= 0) e.state = 'patrol';
      } else if (e.isBoss) {
        updateBossAI(e, dt, dx, dist);
      } else if (e.flying) {
        // Morcego
        e.facing = dx >= 0 ? 1 : -1;
        if (dist < 130) {
          const ang = Math.atan2(dy, dx);
          e.vx = Math.cos(ang) * e.speed;
          e.vy = Math.sin(ang) * e.speed;
        } else {
          e.x += (e.vx >= 0 ? 1 : -1) * e.speed * 0.6 * dt;
          if (e.x <= e.patrol[0]) e.vx = Math.abs(e.speed);
          if (e.x >= e.patrol[1]) e.vx = -Math.abs(e.speed);
          e.y = e.baseY + Math.sin(e.animTime * 4) * 10;
        }
      } else if (e.type === 'slime') {
        e.timer -= dt;
        if (e.onGround && e.timer <= 0) {
          const dir = dist < 110 ? Math.sign(dx) || 1 : (e.x < e.patrol[0] ? 1 : e.x > e.patrol[1] ? -1 : e.facing);
          e.facing = dir;
          e.vx = dir * e.speed;
          e.vy = -135;
          e.timer = 0.9 + Math.random() * 0.5;
        }
        if (e.onGround) e.vx *= 0.8;
      } else if (e.type === 'archer') {
        e.facing = dx >= 0 ? 1 : -1;
        if (e.state === 'windup') {
          e.vx = 0;
          e.timer -= dt;
          if (e.timer <= 0) {
            game.projectiles.push({
              x: e.x + (e.facing === 1 ? e.w : -6),
              y: e.y + 6,
              w: 8,
              h: 3,
              vx: e.facing * 135,
              vy: 0,
              fromEnemy: true,
              kind: 'arrow',
              life: 2.2
            });
            e.state = 'patrol';
            e.cooldown = 1.6;
          }
        } else if (dist < 155 && Math.abs(dy) < 35 && e.cooldown <= 0) {
          e.state = 'windup';
          e.timer = 0.45;
        } else {
          if (e.x <= e.patrol[0]) e.vx = e.speed;
          else if (e.x >= e.patrol[1]) e.vx = -e.speed;
          else if (Math.abs(e.vx) < 5) e.vx = e.speed;
        }
      } else {
        // Goblin / Esqueleto espadachim
        if (e.state === 'windup') {
          e.vx *= 0.7;
          e.timer -= dt;
          if (e.timer <= 0) {
            e.state = 'attack';
            e.timer = 0.22;
            e.didSwingHit = false;
            e.vx = e.facing * (e.type.includes('goblin') ? 120 : 85);
          }
        } else if (e.state === 'attack') {
          e.timer -= dt;
          e.vx *= 0.9;
          const swingBox = {
            x: e.facing === 1 ? e.x + e.w - 2 : e.x - 14,
            y: e.y,
            w: 16,
            h: e.h
          };
          if (!e.didSwingHit && rectsOverlap(swingBox, player)) {
            e.didSwingHit = true;
            const res = hurtPlayer(e.dmg, e.x + e.w * 0.5);
            if (res === 'parried') {
              e.state = 'stunned';
              e.timer = 1.65;
            }
          }
          if (e.timer <= 0 && e.state === 'attack') {
            e.state = 'patrol';
            e.cooldown = 0.85;
          }
        } else {
          // Patrulha / Perseguição
          if (dist < 95 && Math.abs(dy) < 28) {
            e.facing = dx >= 0 ? 1 : -1;
            if (dist < 25 && e.cooldown <= 0) {
              e.state = 'windup';
              e.timer = e.shielded ? 0.42 : 0.32;
            } else {
              e.vx = e.facing * e.speed;
            }
          } else {
            if (e.x <= e.patrol[0]) e.facing = 1;
            if (e.x >= e.patrol[1]) e.facing = -1;
            e.vx = e.facing * e.speed * 0.6;
          }
        }
      }

      if (!e.flying) {
        e.vy = Math.min(340, e.vy + 620 * dt);
        moveAndCollide(e, dt);
        if (e.y > H + 10) {
          e.hp = 0;
          continue;
        }
      } else {
        e.x += e.vx * dt;
        e.y += e.vy * dt;
      }

      // Pisão na cabeça (estilo plataforma) ou dano por contato corporal
      if (rectsOverlap(e, player)) {
        const isStomp = !player.onGround && player.vy > 10 &&
          player.y + player.h <= e.y + Math.max(10, e.h * 0.55);

        if (isStomp) {
          const stompDmg = e.state === 'stunned' ? 2 : 1;
          damageEnemy(e, stompDmg, player.facing, true);
          player.y = e.y - player.h - 1;
          player.vy = keys.jump ? -205 : -155;
          player.airJumps = 1;
          player.invuln = Math.max(player.invuln, 0.18);
          addParticles(player.x + 6, e.y, '#ffd447', 6, 55);
        } else if (e.state !== 'stunned') {
          const res = hurtPlayer(e.dmg, e.x + e.w * 0.5);
          if (res === 'parried') {
            e.state = 'stunned';
            e.timer = 1.4;
          }
        }
      }
    }
  }

  function updateBossAI(boss, dt, dx, dist) {
    if (!game.bossStarted) {
      boss.vx = 0;
      return;
    }

    const enraged = boss.hp <= Math.ceil(boss.maxHp * 0.5);
    const spdMult = enraged ? 1.25 : 1.0;

    if (boss.state === 'windup') {
      boss.vx = 0;
      boss.timer -= dt;
      if (boss.timer <= 0) {
        if (boss.nextMove === 'slash') {
          boss.state = 'attack';
          boss.timer = 0.24;
          boss.didSwingHit = false;
          boss.vx = boss.facing * 120;
          RetroAudio.sfx.sword(3);
        } else if (boss.nextMove === 'dash') {
          boss.state = 'dash';
          boss.timer = 0.34;
          boss.vx = boss.facing * 195 * spdMult;
          RetroAudio.sfx.dash();
        } else {
          // Onda sombria no chão
          boss.state = 'patrol';
          boss.cooldown = enraged ? 0.65 : 0.95;
          RetroAudio.sfx.bossRoar();
          triggerShake(2.2, 0.15);
          game.projectiles.push({
            x: boss.x + (boss.facing === 1 ? boss.w : -10),
            y: GameLevels.GROUND_Y - 12,
            w: 10,
            h: 12,
            vx: boss.facing * (enraged ? 155 : 125),
            vy: 0,
            fromEnemy: true,
            kind: 'wave',
            life: 2.0
          });
        }
      }
      return;
    }

    if (boss.state === 'attack') {
      boss.timer -= dt;
      boss.vx *= 0.88;
      const swingBox = {
        x: boss.facing === 1 ? boss.x + boss.w - 4 : boss.x - 24,
        y: boss.y,
        w: 28,
        h: boss.h
      };
      if (!boss.didSwingHit && rectsOverlap(swingBox, player)) {
        boss.didSwingHit = true;
        const res = hurtPlayer(1, boss.x + boss.w * 0.5);
        if (res === 'parried') {
          boss.state = 'stunned';
          boss.timer = 1.6;
        }
      }
      if (boss.timer <= 0 && boss.state === 'attack') {
        boss.state = 'patrol';
        boss.cooldown = enraged ? 0.55 : 0.8;
      }
      return;
    }

    if (boss.state === 'dash') {
      boss.timer -= dt;
      if (Math.random() < 0.7) {
        addParticles(boss.x + 11, boss.y + 12, '#a348e0', 2, 30);
      }
      if (boss.timer <= 0) {
        boss.state = 'patrol';
        boss.cooldown = enraged ? 0.6 : 0.85;
      }
      return;
    }

    // Movimento e escolha de golpe
    boss.facing = dx >= 0 ? 1 : -1;
    boss.vx = boss.facing * boss.speed * spdMult;

    if (boss.cooldown <= 0) {
      if (dist < 42) {
        boss.nextMove = 'slash';
        boss.state = 'windup';
        boss.timer = enraged ? 0.38 : 0.48;
      } else if (dist > 65) {
        boss.bossMoveIdx = (boss.bossMoveIdx + 1) % 2;
        boss.nextMove = enraged && boss.bossMoveIdx === 1 ? 'wave' : 'dash';
        boss.state = 'windup';
        boss.timer = 0.45;
      }
    }
  }

  function updateProjectiles(dt) {
    for (let i = game.projectiles.length - 1; i >= 0; i--) {
      const p = game.projectiles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;

      if (p.life <= 0 || p.x < 0 || p.x > game.level.width) {
        game.projectiles.splice(i, 1);
        continue;
      }

      if (p.fromEnemy && rectsOverlap(p, player)) {
        const res = hurtPlayer(1, p.x);
        if (res === 'parried' && p.kind === 'arrow') {
          p.fromEnemy = false;
          p.vx = -p.vx * 1.4;
          p.life = 1.5;
        } else {
          game.projectiles.splice(i, 1);
        }
        continue;
      }

      if (!p.fromEnemy) {
        for (const e of game.enemies) {
          if (rectsOverlap(p, e)) {
            damageEnemy(e, 2, Math.sign(p.vx) || 1);
            game.projectiles.splice(i, 1);
            break;
          }
        }
      }
    }
  }

  function updateDrops(dt) {
    for (let i = game.drops.length - 1; i >= 0; i--) {
      const d = game.drops[i];
      d.bob += dt * 4;
      if (d.vy !== 0) {
        d.vy = Math.min(260, d.vy + 520 * dt);
        d.y += d.vy * dt;
        for (const p of game.level.platforms) {
          if (d.x + 8 > p.x && d.x < p.x + p.w && d.y + 10 >= p.y && d.y <= p.y + 6) {
            d.y = p.y - 10;
            d.vy = 0;
          }
        }
      }
      const box = { x: d.x, y: d.y, w: 10, h: 10 };
      if (rectsOverlap(player, box)) {
        RetroAudio.sfx.pickup();
        if (d.type === 'potion') {
          const heal = Math.min(2, player.maxHp - player.hp);
          player.hp = Math.min(player.maxHp, player.hp + 2);
          addPopup(d.x, d.y - 6, heal > 0 ? `+${heal} VIDA` : 'VIDA CHEIA!', '#ff6b7d');
          addParticles(d.x + 5, d.y + 5, '#ff4d6d', 8, 50);
        } else {
          game.stats.gems++;
          addPopup(d.x, d.y - 6, '+1 GEMA', '#4fe3e8');
          addParticles(d.x + 5, d.y + 5, '#4fe3e8', 8, 50);
        }
        game.drops.splice(i, 1);
      }
    }
  }

  function updateEffects(dt) {
    for (let i = game.particles.length - 1; i >= 0; i--) {
      const pt = game.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += 120 * dt;
      pt.life -= dt;
      if (pt.life <= 0) game.particles.splice(i, 1);
    }
    for (let i = game.popups.length - 1; i >= 0; i--) {
      const pp = game.popups[i];
      pp.y += pp.vy * dt;
      pp.life -= dt;
      if (pp.life <= 0) game.popups.splice(i, 1);
    }
    for (let i = player.afterimages.length - 1; i >= 0; i--) {
      player.afterimages[i].life -= dt;
      if (player.afterimages[i].life <= 0) player.afterimages.splice(i, 1);
    }
  }

  function checkBossTrigger() {
    const arena = game.level.bossArena;
    if (!arena || game.bossStarted) return;
    if (player.x >= arena.triggerX) {
      game.bossLocked = true;
      game.bossStarted = true;
      RetroAudio.sfx.bossRoar();
      startDialogue(game.level.bossDialogue, () => {
        game.state = 'playing';
      });
    }
  }

  function onBossDefeated(boss) {
    game.cageBroken = true;
    game.kissDone = false;
    game.kissTimer = 0;
    game.defeatedBoss = {
      x: boss.x,
      y: boss.y,
      w: boss.w,
      h: boss.h,
      facing: boss.facing,
      vy: 0,
      alpha: 1,
      timer: 0
    };
    game.enemies = game.enemies.filter((e) => !e.isBoss);
    game.projectiles = [];
    game.hitstop = 0.12;
    player.atkTimer = 0;
    player.shielding = false;
    player.dashTimer = 0;
    player.invuln = 0;
    if (player.vy < 0) player.vy = 0;
    triggerShake(4.5, 0.45);
    RetroAudio.stopMusic();
    RetroAudio.sfx.victory();
    const pPos = game.level.bossArena.princessPos;
    addParticles(pPos.x + 8, pPos.y + 8, '#ffd447', 18, 95);
    addParticles(boss.x + 12, boss.y + 12, '#ff4d6d', 22, 110);
    game.state = 'victory_cutscene';
    game.cutsceneTimer = 0;
  }

  function checkStagePortal() {
    const px = game.level.portalX;
    if (!px) return;
    if (Math.abs(player.x + 6 - px) < 18 && Math.abs(player.y - (GameLevels.GROUND_Y - 16)) < 36) {
      game.state = 'stage_clear';
      game.stageClearTimer = 1.9;
      RetroAudio.stopMusic();
      RetroAudio.sfx.stageClear();
      addParticles(px, GameLevels.GROUND_Y - 18, '#ffd447', 20, 90);
    }
  }

  function showVictoryScreen() {
    const mins = Math.floor(game.timeSeconds / 60);
    const secs = Math.floor(game.timeSeconds % 60);
    const timeStr = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
    victoryStats.innerHTML = `
      <div class="stat-card"><div class="stat-label">TEMPO TOTAL</div><div class="stat-val">${timeStr}</div></div>
      <div class="stat-card"><div class="stat-label">INIMIGOS</div><div class="stat-val">${game.stats.kills}</div></div>
      <div class="stat-card"><div class="stat-label">APARADAS</div><div class="stat-val">${game.stats.parries}</div></div>
      <div class="stat-card"><div class="stat-label">GEMAS</div><div class="stat-val">${game.stats.gems}</div></div>
    `;
    screenVictory.classList.remove('hidden');
  }

  function updateCamera(dt) {
    let targetX = player.x - W * 0.38;
    if (game.bossLocked) {
      targetX = game.level.bossArena.lockLeft;
    } else {
      targetX = Math.max(0, Math.min(game.level.width - W, targetX));
    }
    game.cameraX += (targetX - game.cameraX) * Math.min(1, dt * 8);
  }

  // ========= RENDERIZAÇÃO PIXEL ART 2X REALISTA =========
  function drawGroundShadow(cx, y, radiusX) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
    ctx.beginPath();
    ctx.ellipse(cx, y, radiusX, 2, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawCharacterSprite(spr, centerX, bottomY, alpha = 1) {
    if (!spr) return;
    const scale = 0.5;
    const dw = spr.width * scale;
    const dh = spr.height * scale;
    const feetOffset = (spr.feetH || spr.height) * scale;
    const drawX = Math.round((centerX - dw * 0.5) * 2) * 0.5;
    const drawY = Math.round((bottomY - feetOffset) * 2) * 0.5;
    if (alpha < 1) ctx.globalAlpha = alpha;
    ctx.drawImage(spr, drawX, drawY, dw, dh);
    if (alpha < 1) ctx.globalAlpha = 1;
  }

  function render(nowMs) {
    ctx.setTransform(2, 0, 0, 2, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, W, H);

    if (!game.level) {
      drawMenuBackdrop(nowMs * 0.001);
      return;
    }

    const t = nowMs * 0.001;
    const shakeX = game.shakeTimer > 0 ? Math.round((Math.random() * 2 - 1) * game.shakePower * 2) * 0.5 : 0;
    const shakeY = game.shakeTimer > 0 ? Math.round((Math.random() * 2 - 1) * game.shakePower * 2) * 0.5 : 0;
    const camX = Math.round(game.cameraX * 2) * 0.5 + shakeX;

    drawBackground(camX, t);

    ctx.save();
    ctx.translate(-camX, shakeY);

    drawPlatforms();
    drawSpikes();
    drawDefeatedBoss();
    drawPortalAndPrincess(t);
    drawCrates();
    drawDrops(t);
    drawEnemies(t);
    drawPlayer(t);
    drawProjectiles(t);
    drawParticles();
    drawPopups();

    ctx.restore();

    drawHUD(t);
  }

  function drawMenuBackdrop(t) {
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, '#090d1f');
    grad.addColorStop(0.55, '#171430');
    grad.addColorStop(1, '#261736');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // Estrelas cintilantes
    for (let i = 0; i < 48; i++) {
      const sx = (i * 53 + 11) % W;
      const sy = (i * 29 + 7) % 112;
      const tw = 0.4 + 0.6 * Math.sin(t * 2.2 + i);
      ctx.fillStyle = `rgba(255, 248, 220, ${tw.toFixed(2)})`;
      ctx.fillRect(sx, sy, i % 5 === 0 ? 1 : 0.5, i % 5 === 0 ? 1 : 0.5);
    }

    // Lua cheia com halo suave
    const moonGrad = ctx.createRadialGradient(262, 34, 4, 262, 34, 34);
    moonGrad.addColorStop(0, 'rgba(255, 241, 190, 0.38)');
    moonGrad.addColorStop(1, 'rgba(255, 241, 190, 0)');
    ctx.fillStyle = moonGrad;
    ctx.fillRect(226, 0, 72, 70);
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath();
    ctx.arc(262, 34, 11, 0, Math.PI * 2);
    ctx.fill();

    // Montanhas distantes
    ctx.fillStyle = '#141328';
    ctx.beginPath();
    ctx.moveTo(0, 154);
    ctx.lineTo(55, 96);
    ctx.lineTo(120, 134);
    ctx.lineTo(185, 88);
    ctx.lineTo(260, 130);
    ctx.lineTo(320, 95);
    ctx.lineTo(320, 154);
    ctx.fill();

    // Castelo distante detalhado
    ctx.fillStyle = '#0f0d1e';
    ctx.fillRect(204, 72, 76, 82);
    ctx.fillRect(198, 56, 18, 98);
    ctx.fillRect(268, 56, 18, 98);
    ctx.fillRect(228, 36, 28, 118);
    // Telhados pontiagudos
    ctx.fillStyle = '#241436';
    ctx.beginPath();
    ctx.moveTo(196, 56); ctx.lineTo(207, 38); ctx.lineTo(218, 56);
    ctx.moveTo(266, 56); ctx.lineTo(277, 38); ctx.lineTo(288, 56);
    ctx.moveTo(225, 36); ctx.lineTo(242, 14); ctx.lineTo(259, 36);
    ctx.fill();
    // Janela iluminada na torre onde está a princesa
    ctx.fillStyle = '#ffd447';
    ctx.fillRect(240, 44, 4, 7);

    // Colina e névoa
    ctx.fillStyle = '#1b2b27';
    ctx.fillRect(0, 152, W, 28);
    ctx.fillStyle = '#2e4f3b';
    ctx.fillRect(0, 152, W, 3);
  }

  function drawBackground(camX, t) {
    const theme = game.level.theme;

    if (theme === 'forest') {
      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#091324');
      g.addColorStop(0.55, '#13283d');
      g.addColorStop(1, '#1d3e47');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);

      // Estrelas
      for (let i = 0; i < 36; i++) {
        const sx = ((i * 67) - Math.floor(camX * 0.05)) % W;
        const drawX = sx < 0 ? sx + W : sx;
        const sy = (i * 23 + 12) % 85;
        ctx.fillStyle = `rgba(255, 250, 225, ${(0.35 + 0.5 * Math.sin(t * 2 + i)).toFixed(2)})`;
        ctx.fillRect(drawX, sy, 0.5, 0.5);
      }

      // Lua com halo atmosférico
      const halo = ctx.createRadialGradient(264, 34, 4, 264, 34, 36);
      halo.addColorStop(0, 'rgba(255, 240, 184, 0.35)');
      halo.addColorStop(1, 'rgba(255, 240, 184, 0)');
      ctx.fillStyle = halo;
      ctx.fillRect(228, 0, 72, 72);
      ctx.fillStyle = '#fff1b8';
      ctx.beginPath();
      ctx.arc(264, 34, 10, 0, Math.PI * 2);
      ctx.fill();

      // Montanhas distantes (parallax 0.15x)
      ctx.fillStyle = '#122233';
      for (let i = -1; i < 7; i++) {
        const mx = i * 80 - ((camX * 0.15) % 80);
        ctx.beginPath();
        ctx.moveTo(mx, 148);
        ctx.lineTo(mx + 40, 76);
        ctx.lineTo(mx + 80, 148);
        ctx.fill();
      }

      // Floresta distante (parallax 0.3x)
      ctx.fillStyle = '#10292b';
      for (let i = -1; i < 16; i++) {
        const tx = i * 26 - ((camX * 0.3) % 26);
        ctx.beginPath();
        ctx.moveTo(tx, 148);
        ctx.lineTo(tx + 13, 92 + (i % 3) * 6);
        ctx.lineTo(tx + 26, 148);
        ctx.fill();
      }

      // Pinheiros médios detalhados (parallax 0.55x)
      for (let i = -1; i < 12; i++) {
        const tx = i * 38 - ((camX * 0.55) % 38);
        ctx.fillStyle = '#241a14';
        ctx.fillRect(tx + 15, 118, 4, 32);
        ctx.fillStyle = '#163b32';
        ctx.beginPath();
        ctx.moveTo(tx + 2, 126); ctx.lineTo(tx + 17, 104); ctx.lineTo(tx + 32, 126);
        ctx.moveTo(tx + 5, 112); ctx.lineTo(tx + 17, 90); ctx.lineTo(tx + 29, 112);
        ctx.moveTo(tx + 8, 98);  ctx.lineTo(tx + 17, 78); ctx.lineTo(tx + 26, 98);
        ctx.fill();
        // Contorno de luar nas copas
        ctx.fillStyle = '#245947';
        ctx.fillRect(tx + 16, 80, 2, 12);
      }

      // Feixes sutis de luar
      ctx.fillStyle = 'rgba(200, 235, 255, 0.045)';
      for (let i = 0; i < 3; i++) {
        const rx = 50 + i * 110 - ((camX * 0.25) % 110);
        ctx.beginPath();
        ctx.moveTo(rx, 20);
        ctx.lineTo(rx + 26, 20);
        ctx.lineTo(rx + 64, 148);
        ctx.lineTo(rx + 22, 148);
        ctx.fill();
      }

      // Névoa rasteira
      const mist = ctx.createLinearGradient(0, 126, 0, 150);
      mist.addColorStop(0, 'rgba(130, 195, 190, 0)');
      mist.addColorStop(1, 'rgba(130, 195, 190, 0.14)');
      ctx.fillStyle = mist;
      ctx.fillRect(0, 126, W, 24);

      // Vaga-lumes com brilho suave
      for (const f of game.fireflies) {
        const fx = f.x - camX * 0.8;
        const fy = f.y + Math.sin(t * 2.5 + f.phase) * 4;
        const glow = Math.sin(t * 4 + f.phase);
        if (fx >= -4 && fx < W + 4 && glow > -0.2) {
          ctx.fillStyle = 'rgba(200, 255, 102, 0.25)';
          ctx.fillRect(fx - 1.5, fy - 1.5, 4, 4);
          ctx.fillStyle = '#dcff80';
          ctx.fillRect(fx, fy, 1, 1);
        }
      }
    } else if (theme === 'dungeon') {
      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#0a0a12');
      g.addColorStop(1, '#181626');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);

      // Alvenaria de pedra realista (parallax 0.45x)
      for (let row = 0; row < 12; row++) {
        const off = (row % 2) * 14;
        for (let col = -1; col < 14; col++) {
          const bx = col * 28 + off - ((camX * 0.45) % 28);
          const shade = ((row * 7 + col * 13) % 3);
          ctx.fillStyle = shade === 0 ? '#181729' : shade === 1 ? '#1d1c30' : '#141322';
          ctx.fillRect(bx, row * 13, 26.5, 11.5);
          ctx.fillStyle = 'rgba(255,255,255,0.03)';
          ctx.fillRect(bx, row * 13, 26.5, 1);
        }
      }

      // Arcos góticos e correntes (parallax 0.65x)
      for (let i = -1; i < 7; i++) {
        const ax = i * 74 - ((camX * 0.65) % 74);
        ctx.fillStyle = '#0e0d18';
        ctx.fillRect(ax + 18, 44, 34, 104);
        ctx.fillStyle = '#25233a';
        ctx.fillRect(ax + 15, 40, 4, 108);
        ctx.fillRect(ax + 51, 40, 4, 108);
        // Corrente pendurada
        ctx.fillStyle = '#404561';
        for (let cy = 18; cy < 48; cy += 4) {
          ctx.fillRect(ax + 34, cy, 1.5, 2.5);
        }
      }

      // Tochas na parede com iluminação radial quente
      const torchFrame = Math.floor(t * 8) % 2 === 0 ? 'torch_1' : 'torch_2';
      const spr = PixelSprites.get(torchFrame);
      for (const tx of game.level.torches) {
        const sx = Math.round(tx - camX);
        if (sx < -40 || sx > W + 40) continue;
        const flicker = 28 + Math.sin(t * 14 + tx) * 3;
        const rg = ctx.createRadialGradient(sx + 4, 98, 2, sx + 4, 98, flicker);
        rg.addColorStop(0, 'rgba(255, 165, 65, 0.34)');
        rg.addColorStop(0.5, 'rgba(255, 100, 30, 0.12)');
        rg.addColorStop(1, 'rgba(255, 90, 20, 0)');
        ctx.fillStyle = rg;
        ctx.fillRect(sx - 34, 60, 76, 76);
        if (spr) ctx.drawImage(spr, sx, 94);
      }
    } else {
      // Torre do Lorde Sombrio
      const lightning = Math.sin(t * 3.1) > 0.992 ? 0.18 : 0;
      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#140819');
      g.addColorStop(0.6, '#2a0d23');
      g.addColorStop(1, '#471529');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
      if (lightning > 0) {
        ctx.fillStyle = `rgba(220, 190, 255, ${lightning})`;
        ctx.fillRect(0, 0, W, H);
      }

      // Torres ao fundo (parallax 0.25x)
      ctx.fillStyle = '#1a0a1d';
      for (let i = -1; i < 8; i++) {
        const sx = i * 72 - ((camX * 0.25) % 72);
        ctx.fillRect(sx + 10, 56, 18, 92);
        ctx.beginPath();
        ctx.moveTo(sx + 8, 56); ctx.lineTo(sx + 19, 32); ctx.lineTo(sx + 30, 56);
        ctx.fill();
      }

      // Vitrais góticos (parallax 0.5x) com raios de luz coloridos
      for (let i = -1; i < 8; i++) {
        const wx = i * 68 - ((camX * 0.5) % 68);
        ctx.fillStyle = '#1b0b21';
        ctx.fillRect(wx + 16, 36, 26, 66);
        ctx.fillStyle = '#7a1c4b';
        ctx.fillRect(wx + 19, 40, 20, 58);
        ctx.fillStyle = '#d14378';
        ctx.fillRect(wx + 24, 45, 10, 48);
        // Feixe de vitral no piso
        ctx.fillStyle = 'rgba(220, 70, 130, 0.08)';
        ctx.beginPath();
        ctx.moveTo(wx + 19, 98);
        ctx.lineTo(wx + 39, 98);
        ctx.lineTo(wx + 54, 148);
        ctx.lineTo(wx + 12, 148);
        ctx.fill();
      }

      // Tapete vermelho real com borda dourada na Sala do Trono
      const carpetX = Math.round(1100 - camX);
      if (carpetX < W) {
        const cx = Math.max(0, carpetX);
        ctx.fillStyle = '#8c152e';
        ctx.fillRect(cx, GameLevels.GROUND_Y - 2.5, 340, 3);
        ctx.fillStyle = '#f2c144';
        ctx.fillRect(cx, GameLevels.GROUND_Y - 2.5, 340, 0.6);
      }

      // Tochas com luz carmesim
      const torchFrame = Math.floor(t * 9) % 2 === 0 ? 'torch_1' : 'torch_2';
      const spr = PixelSprites.get(torchFrame);
      for (const tx of game.level.torches) {
        const sx = Math.round(tx - camX);
        if (sx < -40 || sx > W + 40) continue;
        const rg = ctx.createRadialGradient(sx + 4, 98, 2, sx + 4, 98, 28);
        rg.addColorStop(0, 'rgba(255, 105, 85, 0.32)');
        rg.addColorStop(1, 'rgba(255, 60, 80, 0)');
        ctx.fillStyle = rg;
        ctx.fillRect(sx - 30, 66, 68, 68);
        if (spr) ctx.drawImage(spr, sx, 94);
      }

      // Brasas flutuantes
      for (let i = 0; i < 18; i++) {
        const ex = ((i * 73 + t * 14) % W);
        const ey = H - ((t * 24 + i * 31) % 140);
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 160, 60, 0.65)' : 'rgba(255, 80, 110, 0.65)';
        ctx.fillRect(ex, ey, 1, 1);
      }
    }
  }

  function drawPlatforms() {
    for (const p of game.level.platforms) {
      if (p.kind === 'grass') {
        const g = ctx.createLinearGradient(0, p.y, 0, p.y + p.h);
        g.addColorStop(0, '#593a24');
        g.addColorStop(1, '#2b1a0f');
        ctx.fillStyle = g;
        ctx.fillRect(p.x, p.y, p.w, p.h);
        // Pedrinhas e raízes na terra
        for (let bx = p.x; bx < p.x + p.w; bx += 14) {
          ctx.fillStyle = '#3b2416';
          ctx.fillRect(bx + 2, p.y + 8, 7, 4);
          ctx.fillStyle = '#6e5846';
          ctx.fillRect(bx + 9, p.y + 15, 3, 2);
        }
        // Relva em 3 tons + tufos
        ctx.fillStyle = '#256b2e';
        ctx.fillRect(p.x, p.y, p.w, 5);
        ctx.fillStyle = '#40a848';
        ctx.fillRect(p.x, p.y, p.w, 3);
        ctx.fillStyle = '#7ae063';
        ctx.fillRect(p.x, p.y, p.w, 1.2);
        for (let gx = p.x + 3; gx < p.x + p.w - 3; gx += 9) {
          ctx.fillStyle = '#40a848';
          ctx.fillRect(gx, p.y + 4, 2, 2);
          if (gx % 27 === 0) {
            ctx.fillStyle = '#ffd447';
            ctx.fillRect(gx + 1, p.y - 1.5, 1.5, 1.5);
          }
        }
      } else if (p.kind === 'wood') {
        ctx.fillStyle = '#5e361b';
        ctx.fillRect(p.x, p.y, p.w, p.h);
        ctx.fillStyle = '#9c6234';
        ctx.fillRect(p.x, p.y, p.w, 3);
        ctx.fillStyle = '#c4834b';
        ctx.fillRect(p.x, p.y, p.w, 1);
        ctx.fillStyle = '#261409';
        ctx.fillRect(p.x, p.y + p.h - 1, p.w, 1);
        for (let nx = p.x + 6; nx < p.x + p.w - 4; nx += 16) {
          ctx.fillStyle = '#8b9bb4';
          ctx.fillRect(nx, p.y + 4, 1.5, 1.5);
        }
      } else if (p.kind.startsWith('stone')) {
        const g = ctx.createLinearGradient(0, p.y, 0, p.y + p.h);
        g.addColorStop(0, '#444961');
        g.addColorStop(1, '#262938');
        ctx.fillStyle = g;
        ctx.fillRect(p.x, p.y, p.w, p.h);
        ctx.fillStyle = '#6c7499';
        ctx.fillRect(p.x, p.y, p.w, 2.5);
        ctx.fillStyle = '#8a94bf';
        ctx.fillRect(p.x, p.y, p.w, 0.8);
        ctx.fillStyle = '#1b1e2b';
        for (let bx = p.x; bx < p.x + p.w; bx += 16) {
          ctx.fillRect(bx, p.y + 3, 1, p.h - 3);
          ctx.fillRect(bx, p.y + 12, 16, 1);
        }
        // Musgo sutil
        ctx.fillStyle = '#336647';
        for (let mx = p.x + 4; mx < p.x + p.w - 8; mx += 32) {
          ctx.fillRect(mx, p.y, 6, 1.5);
        }
      } else {
        // Obsidiana sombria
        const g = ctx.createLinearGradient(0, p.y, 0, p.y + p.h);
        g.addColorStop(0, '#2c1e3d');
        g.addColorStop(1, '#140c1f');
        ctx.fillStyle = g;
        ctx.fillRect(p.x, p.y, p.w, p.h);
        ctx.fillStyle = '#663c80';
        ctx.fillRect(p.x, p.y, p.w, 2.5);
        ctx.fillStyle = '#995ec2';
        ctx.fillRect(p.x, p.y, p.w, 0.8);
        ctx.fillStyle = '#11091a';
        for (let bx = p.x; bx < p.x + p.w; bx += 18) {
          ctx.fillRect(bx, p.y + 3, 1, p.h - 3);
        }
      }
    }
  }

  function drawSpikes() {
    for (const sp of game.level.spikes) {
      // Sombra profunda do fosso
      ctx.fillStyle = 'rgba(0, 0, 0, 0.75)';
      ctx.fillRect(sp.x, sp.y - 2, sp.w, 22);
      for (let x = sp.x; x < sp.x + sp.w - 4; x += 6) {
        ctx.fillStyle = '#5c667a';
        ctx.fillRect(x + 1, sp.y - 3, 4, 3);
        ctx.fillStyle = '#b4c2d6';
        ctx.fillRect(x + 2, sp.y - 6, 2, 6);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(x + 2, sp.y - 6, 0.8, 3);
      }
    }
  }

  function drawDefeatedBoss() {
    const db = game.defeatedBoss;
    if (!db || db.alpha <= 0) return;
    const spr = PixelSprites.get('boss_idle', db.facing === -1);
    if (!spr) return;

    const scale = 0.5;
    const dw = spr.width * scale;
    const dh = spr.height * scale;
    const cx = db.x + db.w * 0.5;
    const floorY = db.y + db.h;

    ctx.save();
    ctx.globalAlpha = db.alpha;
    drawGroundShadow(cx, floorY, 11);
    // Rotaciona 90 graus para mostrar o chefão caído no chão
    ctx.translate(cx, floorY - 5);
    ctx.rotate(db.facing === 1 ? -Math.PI * 0.5 : Math.PI * 0.5);
    ctx.drawImage(spr, -dw * 0.5, -dh * 0.5, dw, dh);
    ctx.restore();
  }

  function drawPortalAndPrincess(t) {
    if (game.level.portalX) {
      const px = game.level.portalX;
      const py = GameLevels.GROUND_Y - 30;
      // Arco de pedra do portal
      ctx.fillStyle = '#33364f';
      ctx.fillRect(px - 12, py, 24, 30);
      ctx.fillStyle = '#575d85';
      ctx.fillRect(px - 12, py, 24, 2);
      const rg = ctx.createRadialGradient(px, py + 15, 2, px, py + 15, 18);
      rg.addColorStop(0, 'rgba(130, 255, 255, 0.9)');
      rg.addColorStop(0.6, 'rgba(50, 200, 230, 0.55)');
      rg.addColorStop(1, 'rgba(50, 200, 230, 0)');
      ctx.fillStyle = '#18304a';
      ctx.fillRect(px - 8, py + 4, 16, 26);
      ctx.fillStyle = rg;
      ctx.fillRect(px - 16, py, 32, 32);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(px - 1.5, py + 9 + Math.round(Math.sin(t * 5) * 3), 3, 7);
    }

    if (game.level.bossArena) {
      const pos = game.level.bossArena.princessPos;
      const frame = Math.floor(t * 3) % 2 === 0 ? 'princess_1' : 'princess_2';
      const flipPrincess = (player.x + player.w * 0.5) < (pos.x + 6);
      const spr = PixelSprites.get(frame, flipPrincess);
      drawGroundShadow(pos.x + 6, pos.y + 16, 6);
      drawCharacterSprite(spr, pos.x + 6, pos.y + 16);

      // Coração pulsante durante o beijo final
      if (game.state === 'victory_cutscene' && game.kissDone) {
        const heart = PixelSprites.get('heart_full');
        if (heart) {
          const hx = (player.x + pos.x) * 0.5 + 1.5;
          const hy = pos.y - 10 - Math.abs(Math.sin(t * 5)) * 3;
          ctx.drawImage(heart, Math.round(hx), Math.round(hy));
        }
      }

      // Jaula mágica até derrotar o chefão
      if (!game.cageBroken) {
        const cx = Math.round(pos.x - 4);
        const cy = Math.round(pos.y - 6);
        const glow = Math.floor(t * 4) % 2 === 0;
        ctx.fillStyle = 'rgba(170, 75, 255, 0.14)';
        ctx.fillRect(cx, cy, 22, 22);
        ctx.strokeStyle = glow ? '#e58aff' : '#9c42e0';
        ctx.lineWidth = 0.8;
        ctx.strokeRect(cx + 0.5, cy + 0.5, 21, 21);
        ctx.fillStyle = '#8b61bd';
        for (let bx = cx + 4; bx < cx + 21; bx += 5) {
          ctx.fillRect(bx, cy, 0.8, 22);
        }
      }
    }
  }

  function drawCrates() {
    const spr = PixelSprites.get('crate');
    if (!spr) return;
    for (const c of game.crates) {
      drawGroundShadow(c.x + 7, c.y + c.h, 6.5);
      ctx.drawImage(spr, Math.round(c.x), Math.round(c.y));
    }
  }

  function drawDrops(t) {
    for (const d of game.drops) {
      const spr = PixelSprites.get(d.type === 'potion' ? 'potion' : 'gem');
      if (!spr) continue;
      const bobY = Math.round(Math.sin(t * 5 + d.bob) * 2 * 2) * 0.5;
      ctx.drawImage(spr, Math.round(d.x), Math.round(d.y) + bobY);
    }
  }

  function drawEnemies(t) {
    for (const e of game.enemies) {
      const flip = e.facing === -1;
      let sprName = 'goblin_1';

      if (e.type === 'slime') {
        sprName = Math.floor(e.animTime * 5) % 2 === 0 ? 'slime_1' : 'slime_2';
      } else if (e.type === 'bat') {
        sprName = Math.floor(e.animTime * 9) % 2 === 0 ? 'bat_1' : 'bat_2';
      } else if (e.type === 'archer') {
        sprName = e.state === 'windup' ? 'archer_atk' : 'archer_1';
      } else if (e.type.includes('skeleton')) {
        if (e.state === 'attack') sprName = 'skeleton_atk';
        else sprName = Math.floor(e.animTime * 6) % 2 === 0 ? 'skeleton_1' : 'skeleton_2';
      } else if (e.isBoss) {
        if (e.state === 'windup') sprName = 'boss_windup';
        else if (e.state === 'attack') sprName = 'boss_slash';
        else sprName = 'boss_idle';
      } else {
        if (e.state === 'attack') sprName = 'goblin_atk';
        else sprName = Math.floor(e.animTime * 7) % 2 === 0 ? 'goblin_1' : 'goblin_2';
      }

      if (!e.flying && e.onGround) {
        drawGroundShadow(e.x + e.w * 0.5, e.y + e.h, e.isBoss ? 10 : 6);
      }

      const spr = PixelSprites.get(sprName, flip);
      drawCharacterSprite(spr, e.x + e.w * 0.5, e.y + e.h, e.hitFlash > 0 ? 0.5 : 1);

      // Telegrafo "!" antes de golpe
      if (e.state === 'windup') {
        ctx.fillStyle = '#000';
        ctx.fillRect(Math.round(e.x + e.w * 0.5 - 1.5), Math.round(e.y - 10), 3, 8);
        ctx.fillStyle = '#ffd447';
        ctx.fillRect(Math.round(e.x + e.w * 0.5 - 1), Math.round(e.y - 9.5), 2, 4.5);
        ctx.fillRect(Math.round(e.x + e.w * 0.5 - 1), Math.round(e.y - 3.5), 2, 1.5);
      }

      // Estrelas de atordoamento após Aparar
      if (e.state === 'stunned') {
        const sx = Math.round(e.x + e.w * 0.5 + Math.cos(t * 10) * 6);
        const sx2 = Math.round(e.x + e.w * 0.5 - Math.cos(t * 10) * 6);
        ctx.fillStyle = '#ffd447';
        ctx.fillRect(sx, Math.round(e.y - 5), 2, 2);
        ctx.fillRect(sx2, Math.round(e.y - 5), 2, 2);
      }

      // Mini barra de vida para inimigos feridos (exceto chefão que tem barra própria)
      if (!e.isBoss && e.hp < e.maxHp) {
        ctx.fillStyle = '#111';
        ctx.fillRect(Math.round(e.x), Math.round(e.y - 4.5), e.w, 2.5);
        ctx.fillStyle = '#e83b4b';
        ctx.fillRect(Math.round(e.x + 0.5), Math.round(e.y - 4), Math.round(((e.hp / e.maxHp) * (e.w - 1)) * 2) * 0.5, 1.5);
      }
    }
  }

  function drawPlayer(t) {
    const flip = player.facing === -1;

    if (player.onGround) {
      drawGroundShadow(player.x + player.w * 0.5, player.y + player.h, 6);
    }

    // Rastros de dash
    for (const img of player.afterimages) {
      const spr = PixelSprites.get('hero_run1', img.facing === -1);
      drawCharacterSprite(spr, img.x + player.w * 0.5, img.y + player.h, img.life * 2.5);
    }

    let alpha = 1;
    if (player.invuln > 0 && Math.floor(t * 20) % 2 === 0 && player.dashTimer <= 0) {
      alpha = 0.45;
    }

    let sprName = 'hero_idle1';
    if (player.atkTimer > 0) sprName = 'hero_slash';
    else if (player.shielding) sprName = 'hero_shield';
    else if (!player.onGround) sprName = 'hero_jump';
    else if (Math.abs(player.vx) > 12) sprName = Math.floor(player.animTime * 10) % 2 === 0 ? 'hero_run1' : 'hero_run2';
    else sprName = Math.floor(player.animTime * 3) % 2 === 0 ? 'hero_idle1' : 'hero_idle2';

    const spr = PixelSprites.get(sprName, flip);
    drawCharacterSprite(spr, player.x + player.w * 0.5, player.y + player.h, alpha);

    // Brilho dourado da janela de aparar
    if (player.shielding && player.parryWindow > 0) {
      ctx.strokeStyle = '#ffd447';
      ctx.lineWidth = 1;
      const sx = player.facing === 1 ? Math.round(player.x + 11) : Math.round(player.x - 3);
      ctx.strokeRect(sx + 0.5, Math.round(player.y + 3.5), 4, 9);
    }

    // Arco luminoso realista do golpe de espada (alinhado ao alcance ampliado)
    if (player.atkTimer > 0) {
      const box = getSwordHitbox();
      const colors = ['#e6f4ff', '#8ae0ff', '#ffd447'];
      const mainCol = colors[(player.combo - 1 + 3) % 3];
      const cx = player.facing === 1 ? box.x + 2 : box.x + box.w - 2;
      const cy = box.y + box.h * 0.5;
      const rx = box.w - 3;
      const ry = box.h * 0.48;

      ctx.save();
      ctx.strokeStyle = mainCol;
      ctx.lineWidth = player.combo === 3 ? 3 : 2;
      ctx.beginPath();
      if (player.facing === 1) {
        ctx.ellipse(cx, cy, rx, ry, 0, -Math.PI * 0.42, Math.PI * 0.42);
      } else {
        ctx.ellipse(cx, cy, rx, ry, 0, Math.PI * 0.58, Math.PI * 1.42);
      }
      ctx.stroke();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 0.8;
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawProjectiles(t) {
    for (const p of game.projectiles) {
      if (p.kind === 'arrow') {
        const spr = PixelSprites.get('arrow', p.vx < 0);
        if (spr) ctx.drawImage(spr, Math.round(p.x), Math.round(p.y));
      } else {
        // Onda sombria do chefão
        ctx.fillStyle = Math.floor(t * 16) % 2 === 0 ? '#e048ff' : '#ff4d6d';
        ctx.fillRect(Math.round(p.x), Math.round(p.y), p.w, p.h);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(Math.round(p.x + 2), Math.round(p.y + 2), p.w - 4, p.h - 4);
      }
    }
  }

  function drawParticles() {
    for (const pt of game.particles) {
      ctx.fillStyle = pt.color;
      ctx.fillRect(Math.round(pt.x), Math.round(pt.y), pt.size, pt.size);
    }
  }

  function drawPopups() {
    ctx.font = 'bold 7px monospace';
    ctx.textAlign = 'center';
    for (const pp of game.popups) {
      ctx.fillStyle = '#000';
      ctx.fillText(pp.text, Math.round(pp.x) + 1, Math.round(pp.y) + 1);
      ctx.fillStyle = pp.color;
      ctx.fillText(pp.text, Math.round(pp.x), Math.round(pp.y));
    }
    ctx.textAlign = 'left';
  }

  function drawHUD(t) {
    // Barra superior sutil
    ctx.fillStyle = 'rgba(8, 10, 22, 0.72)';
    ctx.fillRect(0, 0, W, 20);
    ctx.fillStyle = '#363c66';
    ctx.fillRect(0, 20, W, 1);

    // Corações
    const full = PixelSprites.get('heart_full');
    const empty = PixelSprites.get('heart_empty');
    for (let i = 0; i < player.maxHp; i++) {
      const spr = i < player.hp ? full : empty;
      if (spr) ctx.drawImage(spr, 6 + i * 11, 5);
    }

    // Barra de Dash
    const dashReady = Math.max(0, Math.min(1, 1 - player.dashCooldown / 0.72));
    ctx.fillStyle = '#111';
    ctx.fillRect(6, 15, 53, 3);
    ctx.fillStyle = dashReady >= 1 ? '#4fe3e8' : '#356c85';
    ctx.fillRect(6, 15, Math.round(53 * dashReady), 3);

    // Gemas
    const gemSpr = PixelSprites.get('gem');
    if (gemSpr) ctx.drawImage(gemSpr, 66, 5);
    ctx.font = 'bold 7px monospace';
    ctx.fillStyle = '#fff';
    ctx.fillText(`x${game.stats.gems}`, 78, 13);

    // Objetivo & Fase no lado direito
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffd447';
    ctx.fillText(`FASE ${game.stageNum}/3`, W - 6, 9);
    ctx.fillStyle = '#cfd6ff';
    ctx.fillText(`SALVAR: ${game.princessName.toUpperCase()}`, W - 6, 17);
    ctx.textAlign = 'left';

    // Barra do Chefão
    if (game.bossStarted) {
      const boss = game.enemies.find((e) => e.isBoss);
      if (boss && boss.hp > 0) {
        const bw = 180;
        const bx = (W - bw) * 0.5;
        ctx.fillStyle = 'rgba(10, 8, 18, 0.85)';
        ctx.fillRect(bx - 4, 24, bw + 8, 15);
        ctx.fillStyle = '#e048ff';
        ctx.textAlign = 'center';
        ctx.fillText('LORDE MALAKOR', W * 0.5, 31);
        ctx.textAlign = 'left';
        ctx.fillStyle = '#22132e';
        ctx.fillRect(bx, 33, bw, 4);
        ctx.fillStyle = '#e83b4b';
        ctx.fillRect(bx, 33, Math.round((boss.hp / boss.maxHp) * bw), 4);
      }
    }

    // Banner de entrada de fase ou Fase Concluída
    if (game.bannerTimer > 0 && game.state === 'playing') {
      ctx.fillStyle = 'rgba(10, 12, 26, 0.82)';
      ctx.fillRect(40, 44, W - 80, 22);
      ctx.strokeStyle = '#ffd447';
      ctx.strokeRect(40.5, 44.5, W - 81, 21);
      ctx.fillStyle = '#ffd447';
      ctx.textAlign = 'center';
      ctx.fillText(game.level.name, W * 0.5, 58);
      ctx.textAlign = 'left';
    }

    if (game.state === 'stage_clear') {
      ctx.fillStyle = 'rgba(10, 12, 26, 0.88)';
      ctx.fillRect(46, 68, W - 92, 34);
      ctx.strokeStyle = '#3cd070';
      ctx.strokeRect(46.5, 68.5, W - 93, 33);
      ctx.fillStyle = '#3cd070';
      ctx.textAlign = 'center';
      ctx.fillText(`FASE ${game.stageNum} CONCLUÍDA!`, W * 0.5, 83);
      ctx.fillStyle = '#fff';
      ctx.fillText(`Avançando para a Fase ${game.stageNum + 1}...`, W * 0.5, 95);
      ctx.textAlign = 'left';
    }

    // Seta discreta indicando para seguir à direita se nenhum inimigo perto
    if (game.state === 'playing' && game.level.portalX && Math.floor(t * 2) % 2 === 0 && player.x < game.level.portalX - 180) {
      ctx.fillStyle = 'rgba(255, 212, 71, 0.8)';
      ctx.fillText('SIGA ▶', W - 36, 32);
    }
  }

  // ========= LOOP PRINCIPAL =========
  let lastTime = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    update(dt);
    render(now);
    requestAnimationFrame(loop);
  }

  requestAnimationFrame(loop);
})();
