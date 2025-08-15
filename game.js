(() => {
  // ---------- Audio (WebAudio simple beeps) ----------
  let audioCtx = null;
  let muted = false;
  const ensureAudio = () => { if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)(); };
  function beep(type='sine', freq=880, dur=0.12, gain=0.06) {
    if (muted) return;
    ensureAudio();
    const t = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(audioCtx.destination);
    osc.start(t);
    osc.stop(t + dur);
  }
  const sfx = {
    good: () => { beep('sine', 880, 0.08, 0.08); beep('square', 1320, 0.06, 0.05); },
    bad:  () => { beep('sawtooth', 220, 0.12, 0.09); },
    tick: () => { beep('triangle', 660, 0.02, 0.03); },
    lvl:  () => { beep('sine', 660, 0.08, 0.07); setTimeout(()=>beep('sine', 990, 0.08, 0.07), 110); },
  };

  // ---------- DOM refs ----------
  const el = (id) => document.getElementById(id);
  const viewMenu = el('menu');
  const viewGame = el('game');
  const wordEl = el('promptWord');
  const boxEl = el('colorBox');
  const levelEl = el('level');
  const timeEl = el('time');
  const scoreEl = el('score');
  const bestEl = el('best');
  const dialogOver = el('gameover');
  const summaryEl = el('summary');

  const btnStart = el('btnStart');
  const btnYes = el('btnYes');
  const btnNo = el('btnNo');
  const btnPause = el('btnPause');
  const btnMenu = el('btnMenu');
  const btnRestart = el('btnRestart');
  const btnClose = el('btnClose');
  const btnInstall = el('btnInstall');
  const btnMute = el('btnMute');
  const comboEl = el('combo');
  const selDuration = el('duration');
  const selDiff = el('difficulty');

  // ---------- Game data ----------
  const COLORS = [
    {name:'RED', hex:'#ef4444'},
    {name:'GREEN', hex:'#22c55e'},
    {name:'BLUE', hex:'#3b82f6'},
    {name:'YELLOW', hex:'#eab308'},
    {name:'PURPLE', hex:'#a855f7'},
    {name:'ORANGE', hex:'#f97316'}
  ];
  let time = 0, baseDuration = 60, level = 1, score = 0, best = 0, combo = 0, paused = false, timerId;
  let currentPair = null, difficulty = 'normal';

  best = Number(localStorage.getItem('cm_best') || 0);
  bestEl.textContent = best;

  // ---------- Helpers ----------
  const rand = (n)=>Math.floor(Math.random()*n);
  const rcolor = ()=>COLORS[rand(COLORS.length)];

  function setMuted(m) {
    muted = m;
    btnMute.textContent = muted ? '🔇' : '🔊';
  }

  function nextRound() {
    const w = rcolor();
    const matchChance = { easy:0.65, normal:0.55, hard:0.45 }[difficulty];
    const c = (Math.random() < matchChance) ? w : rcolor();
    currentPair = { word: w, color: c };
    wordEl.textContent = w.name;
    wordEl.style.color = rcolor().hex; // Stroop effect
    boxEl.style.background = c.hex;
  }

  function levelSpeed() {
    // affect time decay and add small time bonus/penalty
    return 1 + (level-1) * ({easy:0.04, normal:0.07, hard:0.1}[difficulty]);
  }

  function startGame() {
    ensureAudio(); // for first gesture
    level = 1;
    combo = 0;
    score = 0;
    baseDuration = Number(selDuration.value || 60);
    difficulty = selDiff.value;
    time = baseDuration;
    paused = false;
    levelEl.textContent = level;
    scoreEl.textContent = score;
    timeEl.textContent = time;
    comboEl.classList.add('hidden');
    viewMenu.classList.add('hidden');
    viewGame.classList.remove('hidden');
    nextRound();
    if (timerId) clearInterval(timerId);
    timerId = setInterval(tick, 1000);
  }

  function tick() {
    if (paused) return;
    time -= levelSpeed();
    if (time < 0) time = 0;
    timeEl.textContent = Math.ceil(time);
    if (time <= 0) {
      gameOver();
    } else if (time <= 10) {
      sfx.tick();
    }
  }

  function addScore(points) {
    score += points;
    scoreEl.textContent = score;
    if (score > best) {
      best = score;
      bestEl.textContent = best;
      localStorage.setItem('cm_best', best);
    }
  }

  function showCombo() {
    if (combo > 1) {
      comboEl.textContent = `سلسلة ×${combo}! +${combo}`;
      comboEl.classList.remove('hidden');
      comboEl.animate([{opacity:0, transform:'translateY(6px)'},{opacity:1, transform:'translateY(0)'}], {duration:180});
    } else {
      comboEl.classList.add('hidden');
    }
  }

  function answer(isMatch) {
    if (time <= 0 || paused) return;
    const correct = (currentPair.word.name === currentPair.color.name);
    if (isMatch === correct) {
      combo += 1;
      const bonus = 1 + Math.floor(combo/3); // small combo bonus
      addScore(bonus);
      // Tiny time reward
      time += 0.6;
      // FX
      boxEl.animate([{transform:'scale(1)'},{transform:'scale(1.04)'},{transform:'scale(1)'}], {duration:180});
      sfx.good();
      showCombo();
      // Level up every 10 points
      const nextLevelAt = level * 10;
      if (score >= nextLevelAt) {
        level += 1;
        levelEl.textContent = level;
        sfx.lvl();
        // quick flash
        document.body.animate([{filter:'brightness(1.0)'},{filter:'brightness(1.2)'},{filter:'brightness(1.0)'}], {duration:280});
      }
    } else {
      combo = 0;
      showCombo();
      // penalty
      time = Math.max(0, time - 1.2);
      addScore(-1);
      boxEl.animate([{filter:'grayscale(0)'},{filter:'grayscale(1)'},{filter:'grayscale(0)'}], {duration:220});
      sfx.bad();
    }
    nextRound();
  }

  function gameOver() {
    clearInterval(timerId);
    summaryEl.textContent = `النقاط: ${score} — المستوى: ${level}`;
    dialogOver.showModal();
  }

  function pauseToggle() {
    paused = !paused;
    btnPause.textContent = paused ? 'متابعة' : 'إيقاف مؤقت';
  }

  // ---------- Inputs ----------
  btnStart.addEventListener('click', startGame);
  btnYes.addEventListener('click', () => answer(true));
  btnNo.addEventListener('click', () => answer(false));
  btnPause.addEventListener('click', pauseToggle);
  btnMenu.addEventListener('click', () => { viewGame.classList.add('hidden'); viewMenu.classList.remove('hidden'); clearInterval(timerId); });
  btnRestart.addEventListener('click', () => { dialogOver.close(); startGame(); });
  btnClose.addEventListener('click', () => dialogOver.close());
  window.addEventListener('keydown', (e) => {
    if (e.code === 'ArrowRight' || e.code === 'Enter') answer(true);
    if (e.code === 'ArrowLeft') answer(false);
    if (e.code === 'Space' && dialogOver.open) { dialogOver.close(); startGame(); }
    else if (e.code === 'Space') pauseToggle();
  });

  // Mute / Install
  setMuted(false);
  btnMute.addEventListener('click', () => setMuted(!muted));

  let deferred;
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault(); deferred = e; btnInstall.hidden = false;
  });
  btnInstall.addEventListener('click', async () => {
    btnInstall.hidden = true;
    if (deferred) { deferred.prompt(); await deferred.userChoice; deferred = null; }
  });

})();