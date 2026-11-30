// Sintetizador 8-bit em Web Audio API (sem arquivos externos)
window.RetroAudio = (() => {
  let ctx = null;
  let muted = false;
  let musicTimer = null;
  let musicStep = 0;
  let currentTheme = null;

  function ensureCtx() {
    if (muted) return null;
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function tone(freq, duration, type = 'square', gainVal = 0.12, slideTo = null, delay = 0) {
    const c = ensureCtx();
    if (!c) return;
    const t = c.currentTime + delay;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + duration);
    }
    gain.gain.setValueAtTime(gainVal, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(t);
    osc.stop(t + duration + 0.01);
  }

  function noise(duration, gainVal = 0.12, filterFreq = 1200) {
    const c = ensureCtx();
    if (!c) return;
    const sampleCount = Math.floor(c.sampleRate * duration);
    const buf = c.createBuffer(1, sampleCount, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const src = c.createBufferSource();
    src.buffer = buf;

    const filter = c.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;

    const gain = c.createGain();
    const t = c.currentTime;
    gain.gain.setValueAtTime(gainVal, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(c.destination);
    src.start(t);
  }

  const sfx = {
    sword(combo = 1) {
      const base = combo === 3 ? 520 : combo === 2 ? 440 : 380;
      noise(0.09, 0.14, 2200);
      tone(base, 0.09, 'sawtooth', 0.08, 120);
    },
    hit() {
      noise(0.11, 0.18, 900);
      tone(190, 0.09, 'square', 0.14, 70);
    },
    parry() {
      // Som metálico dourado de aparada perfeita
      tone(988, 0.08, 'square', 0.16, 1318);
      tone(1568, 0.18, 'triangle', 0.14, 1976, 0.03);
    },
    shield() {
      tone(280, 0.08, 'square', 0.12, 160);
      noise(0.06, 0.09, 1400);
    },
    jump() {
      tone(240, 0.13, 'square', 0.09, 520);
    },
    dash() {
      noise(0.1, 0.1, 1800);
      tone(320, 0.08, 'triangle', 0.08, 160);
    },
    hurt() {
      tone(180, 0.18, 'sawtooth', 0.15, 65);
      noise(0.14, 0.12, 600);
    },
    pickup() {
      tone(523, 0.07, 'square', 0.1);
      tone(659, 0.07, 'square', 0.1, null, 0.06);
      tone(784, 0.12, 'square', 0.11, null, 0.12);
    },
    breakCrate() {
      noise(0.14, 0.16, 750);
      tone(140, 0.1, 'square', 0.1, 55);
    },
    blip() {
      tone(620, 0.035, 'square', 0.05);
    },
    bossRoar() {
      tone(110, 0.35, 'sawtooth', 0.16, 52);
      tone(146, 0.35, 'square', 0.1, 68, 0.05);
    },
    stageClear() {
      const notes = [523, 659, 784, 1046];
      notes.forEach((n, idx) => tone(n, 0.14, 'square', 0.11, null, idx * 0.11));
    },
    victory() {
      const fanfare = [523, 523, 523, 659, 784, 659, 784, 1046];
      const times = [0, 0.12, 0.24, 0.38, 0.56, 0.72, 0.86, 1.04];
      fanfare.forEach((n, i) => tone(n, i === 7 ? 0.45 : 0.12, 'square', 0.11, null, times[i]));
    },
    gameOver() {
      const notes = [392, 349, 311, 261];
      notes.forEach((n, i) => tone(n, 0.24, 'sawtooth', 0.1, null, i * 0.2));
    }
  };

  // Temas musicais leves em chiptune (por fase)
  const THEMES = {
    1: { // Floresta heroica (Lá menor / Dó)
      tempoMs: 210,
      lead: [440, 0, 523, 587, 659, 0, 587, 523, 440, 0, 392, 440, 523, 440, 392, 0],
      bass: [110, 110, 165, 110, 130, 130, 196, 130, 110, 110, 146, 146, 130, 130, 98, 98]
    },
    2: { // Masmorra sombria (Mi menor)
      tempoMs: 225,
      lead: [329, 0, 392, 329, 494, 0, 440, 392, 329, 0, 293, 329, 392, 349, 329, 0],
      bass: [82, 0, 82, 123, 98, 0, 98, 146, 82, 0, 73, 82, 98, 87, 82, 0]
    },
    3: { // Torre do Chefão (Ré menor épico)
      tempoMs: 175,
      lead: [587, 587, 659, 698, 587, 0, 523, 587, 698, 784, 880, 784, 698, 659, 587, 0],
      bass: [146, 146, 146, 146, 116, 116, 130, 130, 146, 146, 174, 174, 130, 130, 146, 110]
    }
  };

  function startMusic(stageNum) {
    stopMusic();
    currentTheme = THEMES[stageNum] || THEMES[1];
    musicStep = 0;
    musicTimer = setInterval(() => {
      if (muted || !currentTheme) return;
      const idx = musicStep % currentTheme.lead.length;
      const l = currentTheme.lead[idx];
      const b = currentTheme.bass[idx];
      if (l > 0) tone(l, 0.13, 'square', 0.032);
      if (b > 0) tone(b, 0.16, 'triangle', 0.045);
      musicStep++;
    }, currentTheme.tempoMs);
  }

  function stopMusic() {
    if (musicTimer) {
      clearInterval(musicTimer);
      musicTimer = null;
    }
  }

  function toggleMute() {
    muted = !muted;
    if (muted) {
      stopMusic();
    } else if (currentTheme) {
      const themeEntry = Object.entries(THEMES).find(([, v]) => v === currentTheme);
      if (themeEntry) startMusic(Number(themeEntry[0]));
    }
    return muted;
  }

  return {
    sfx,
    startMusic,
    stopMusic,
    toggleMute,
    isMuted: () => muted,
    unlock: () => ensureCtx()
  };
})();
