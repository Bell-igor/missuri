(() => {
  'use strict';

  // ---------- dom ----------
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d', { alpha: true });
  const stage = document.getElementById('stage');
  const el = (id) => document.getElementById(id);

  const ui = {
    menu: el('menu'), over: el('over'), pause: el('pause'), help: el('help'),
    score: el('score'), combo: el('combo'), timer: el('timer'),
    vibeVal: el('vibeVal'), vibeBar: el('vibeBar'), vibeMeter: el('vibeMeter'),
    rageVal: el('rageVal'), rageBar: el('rageBar'), rageMeter: el('rageMeter'),
    demonBtn: el('demonBtn'), toast: el('toast'), chatTicker: el('chatTicker'),
    countdown: el('countdown'), bestNote: el('bestNote'),
    overKicker: el('overKicker'), overTitle: el('overTitle'), overQuote: el('overQuote'),
    overScore: el('overScore'), overBest: el('overBest'),
    overCaught: el('overCaught'), overDodged: el('overDodged'), overCombo: el('overCombo'),
    soundBtn: el('soundBtn'), soundIcon: el('soundIcon'), pauseBtn: el('pauseBtn'),
    leaderboard: el('leaderboard'), lbList: el('lbList'), lbEmpty: el('lbEmpty'), lbSub: el('lbSub'),
    playerName: el('playerName'), saveScoreBtn: el('saveScoreBtn'), saveScoreNote: el('saveScoreNote'),
    submitScoreLink: el('submitScoreLink'), leaderboardBtn: el('leaderboardBtn'), closeLbBtn: el('closeLbBtn'),
  };

  const DPR = Math.min(2, window.devicePixelRatio || 1);
  const REDUCED = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const CHAR_RATIO = 711 / 1065;

  // Supabase publishable key: safe to ship in a browser. RLS allows only
  // select of visible rows and insert of a bounded name/score.
  const REMOTE = {
    url: 'https://vymkfjrivefyziidmlem.supabase.co',
    key: 'sb_publishable_ektoWSXVv-CKyu4US99rRA_8IZ8aYV-',
    table: 'scores',
    enabled: true,
  };
  const FONT = "'Nunito', system-ui, sans-serif";
  const COMBO_STEP = 6;

  const TYPES = {
    heart: { emoji: '💙', label: 'малышарик', color: '#9cc5ff', score: 10, vibe: 4, rage: 8, good: true },
    star: { emoji: '⭐', label: 'саб', color: '#ffd37a', score: 25, vibe: 7, rage: 10, good: true },
    boba: { emoji: '🧋', label: 'боба', color: '#ffa6cb', score: 15, vibe: 12, rage: 6, good: true },
    gift: { emoji: '🎁', label: 'рейд', color: '#c6bfff', score: 60, vibe: 12, rage: 22, good: true },
    troll: { emoji: '💢', label: 'токсик', color: '#ff7f9e', score: 0, vibe: -15, rage: 0, good: false },
    spam: { emoji: '🌀', label: 'спам', color: '#b58cff', score: 0, vibe: -9, rage: 0, good: false },
  };

  const CHAT_GOOD = [
    ['малышарик', 'миссури лучшая ✧'],
    ['чат', 'приветик, малышарики!'],
    ['модератор', 'чат в восторге'],
    ['малышарик', 'ещё стрим!'],
    ['чат', 'боба боба боба'],
    ['малышарик', '✧･ﾟ: *✧･ﾟ'],
    ['модератор', 'красиво поймала'],
  ];
  const CHAT_BAD = [
    ['токсик', 'скучно у вас тут'],
    ['спам', 'залетай на мой канал'],
    ['токсик', 'миссури, ты вообще тут?'],
    ['чат', 'ой, кто-то шумит'],
  ];
  const RANKS = [
    [900, 'Демонесса одобряет'],
    [650, 'Со-стример'],
    [420, 'Главный модератор'],
    [220, 'Малышня в восторге'],
    [0, 'Зритель первого ряда'],
  ];
  const QUOTES_HIGH = [
    '«Это был опасный стрим… мне нравится.»',
    '«Малышня, вы пережили демонессу. Горжусь.»',
    '«Чат, вы сегодня особенно вкусные.»',
  ];
  const QUOTES_MID = [
    '«Чат, мы ещё повоюем. Наливай бобу.»',
    '«Не идеально, но мило. Как и я.»',
    '«Ещё один стрим — и я поверю в людей.»',
  ];
  const QUOTES_LOW = [
    '«Ладно, чат. Это была разминка.»',
    '«Токсики победили. Но не навсегда.»',
    '«Мне нужно больше бобы.»',
  ];

  const S = {
    state: 'menu',
    W: 0, H: 0, t: 0, last: 0, elapsed: 0, time: 60,
    score: 0, best: 0, vibe: 72, rage: 0, combo: 0, comboMult: 1, maxCombo: 0, maxMult: 1,
    caught: 0, dodged: 0, hits: 0,
    player: { x: 0.5, target: 0.5, tilt: 0 },
    items: [], particles: [], popups: [], stars: [], bubbles: [],
    spawnTimer: 0, demon: 0, shake: 0, hitFlash: 0,
    muted: false, bestAtStart: 0, chatTimer: 0, toastTimer: 0,
    scores: [], globalScores: [], scoreSaved: false,
  };

  const keys = new Set();
  let audio = null;
  let charImg = new Image();
  let charReady = false;
  let raf = 0;
  let lastHud = 0;

  charImg.decoding = 'async';
  charImg.src = 'assets/missouri.webp';
  charImg.onload = () => { charReady = true; };
  if (charImg.decode) charImg.decode().catch(() => {});

  // ---------- utils ----------
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const scoreFmt = new Intl.NumberFormat('ru-RU');

  function roundRect(x, y, w, h, r) {
    const rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }

  function charSize() {
    const h = clamp(S.H * 0.47, 200, 380);
    return { h, w: h * CHAR_RATIO };
  }

  function itemRadius() {
    return clamp(Math.min(S.W, S.H) * 0.044, 20, 32);
  }

  function multiplier() {
    return 1 + Math.min(4, Math.floor(S.combo / COMBO_STEP));
  }

  function readBest() {
    try { S.best = Number(localStorage.getItem('missouri-best') || 0) || 0; } catch { S.best = 0; }
    try { S.muted = localStorage.getItem('missouri-muted') === '1'; } catch { S.muted = false; }
    ui.soundIcon.textContent = S.muted ? '×' : '♪';
    ui.soundBtn.setAttribute('aria-label', S.muted ? 'Включить звук' : 'Выключить звук');
    ui.bestNote.innerHTML = `лучший результат: <b>${scoreFmt.format(S.best)}</b>`;
  }

  function saveBest() {
    try { localStorage.setItem('missouri-best', String(S.best)); } catch {}
    try { localStorage.setItem('missouri-muted', S.muted ? '1' : '0'); } catch {}
    ui.bestNote.innerHTML = `лучший результат: <b>${scoreFmt.format(S.best)}</b>`;
  }

  const SCORE_KEY = 'missouri-scores-v1';
  const NAME_KEY = 'missouri-name';

  function validScore(entry) {
    return entry && typeof entry === 'object'
      && typeof entry.name === 'string' && entry.name.trim().length > 0
      && Number.isFinite(Number(entry.score)) && Number(entry.score) >= 0;
  }

  function normalizeScore(entry) {
    return {
      name: String(entry.name).trim().slice(0, 16),
      score: Math.round(Number(entry.score)),
      date: typeof entry.date === 'string' ? entry.date.slice(0, 10) : '',
    };
  }

  function loadScores() {
    try {
      const stored = JSON.parse(localStorage.getItem(SCORE_KEY) || '[]');
      if (Array.isArray(stored)) S.scores = stored.filter(validScore).map(normalizeScore).slice(0, 20);
    } catch { S.scores = []; }
    try {
      const remembered = localStorage.getItem(NAME_KEY);
      if (remembered) ui.playerName.value = remembered.slice(0, 16);
    } catch {}
  }

  async function fetchRemoteScores() {
    if (!REMOTE.enabled) return [];
    const query = new URLSearchParams({
      select: 'name,score,created_at',
      hidden: 'eq.false',
      order: 'score.desc,created_at.asc',
      limit: '30',
    });
    const response = await fetch(`${REMOTE.url}/rest/v1/${REMOTE.table}?${query}`, {
      headers: { apikey: REMOTE.key },
      cache: 'no-store',
    });
    if (!response.ok) throw new Error(`Supabase read ${response.status}`);
    const rows = await response.json();
    return Array.isArray(rows)
      ? rows.filter(validScore).map(row => normalizeScore({
          name: row.name,
          score: row.score,
          date: typeof row.created_at === 'string' ? row.created_at.slice(0, 10) : '',
        })).slice(0, 30)
      : [];
  }

  async function submitRemoteScore(name, score) {
    if (!REMOTE.enabled) return;
    const response = await fetch(`${REMOTE.url}/rest/v1/${REMOTE.table}`, {
      method: 'POST',
      headers: {
        apikey: REMOTE.key,
        'Content-Type': 'application/json',
        Prefer: 'return=minimal',
      },
      body: JSON.stringify({ name, score }),
    });
    if (!response.ok) throw new Error(`Supabase insert ${response.status}`);
  }

  async function loadGlobalScores() {
    if (REMOTE.enabled) {
      try {
        const remote = await fetchRemoteScores();
        if (remote.length) {
          S.globalScores = remote;
          renderLeaderboard();
          return;
        }
      } catch {
        // fall back to the bundled JSON, then local scores
      }
    }
    if (window.__LEADERBOARD__ && Array.isArray(window.__LEADERBOARD__.scores)) {
      S.globalScores = window.__LEADERBOARD__.scores.filter(validScore).map(normalizeScore).slice(0, 30);
      renderLeaderboard();
      return;
    }
    try {
      const response = await fetch('leaderboard.json', { cache: 'no-store' });
      if (!response.ok) return;
      const data = await response.json();
      if (Array.isArray(data.scores)) {
        S.globalScores = data.scores.filter(validScore).map(normalizeScore).slice(0, 30);
      }
    } catch {
      // file:// and offline launches simply use local scores
    }
    renderLeaderboard();
  }

  function allScores() {
    const seen = new Set();
    return [...S.globalScores, ...S.scores]
      .filter(validScore)
      .map(normalizeScore)
      .filter(entry => {
        const key = `${entry.name}|${entry.score}|${entry.date}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .sort((a, b) => b.score - a.score || String(b.date).localeCompare(String(a.date)))
      .slice(0, 20);
  }

  function pluralRu(n, one, few, many) {
    const mod10 = n % 10;
    const mod100 = n % 100;
    if (mod10 === 1 && mod100 !== 11) return one;
    if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;
    return many;
  }

  function renderLeaderboard() {
    const list = allScores();
    ui.lbList.replaceChildren();
    ui.lbEmpty.hidden = list.length > 0;
    ui.lbSub.textContent = list.length
      ? `${list.length} ${pluralRu(list.length, 'результат', 'результата', 'результатов')} · общий зал`
      : 'самые высокие результаты';
    list.forEach((entry, index) => {
      const li = document.createElement('li');
      li.className = 'lb-row';
      const rank = document.createElement('span');
      rank.className = 'lb-rank';
      rank.textContent = String(index + 1).padStart(2, '0');
      const name = document.createElement('span');
      name.className = 'lb-name';
      name.textContent = entry.name;
      if (entry.date) {
        const date = document.createElement('small');
        date.textContent = entry.date;
        name.append(date);
      }
      const score = document.createElement('span');
      score.className = 'lb-score';
      score.textContent = scoreFmt.format(entry.score);
      const label = document.createElement('small');
      label.textContent = 'фолловеров';
      score.append(label);
      li.append(rank, name, score);
      ui.lbList.append(li);
    });
  }

  function openLeaderboard() {
    if (S.state === 'playing') pauseGame();
    renderLeaderboard();
    ui.leaderboard.hidden = false;
  }

  function closeLeaderboard() {
    ui.leaderboard.hidden = true;
    if (S.state === 'paused') resumeGame();
  }

  function updateSubmitLink(name, score) {
    const title = `[score] ${name}: ${score}`;
    const body = [
      'Игра: Миссури: стрим-смена',
      `Имя: ${name}`,
      `Фолловеры: ${score}`,
      `Дата: ${new Date().toISOString().slice(0, 10)}`,
      '',
      'Если общий зал недоступен, добавьте результат в leaderboard.json.',
    ].join('\n');
    ui.submitScoreLink.href = `https://github.com/Bell-igor/missuri/issues/new?title=${encodeURIComponent(title)}&body=${encodeURIComponent(body)}`;
  }

  async function saveScore(auto = false) {
    if (S.scoreSaved) return;
    const name = (ui.playerName.value.trim() || 'малышарик').slice(0, 16);
    ui.playerName.value = name;
    try { localStorage.setItem(NAME_KEY, name); } catch {}
    S.scores = [...S.scores, { name, score: S.score, date: new Date().toISOString().slice(0, 10) }]
      .sort((a, b) => b.score - a.score)
      .slice(0, 20);
    try { localStorage.setItem(SCORE_KEY, JSON.stringify(S.scores)); } catch {}
    S.scoreSaved = true;
    ui.playerName.disabled = true;
    ui.saveScoreBtn.disabled = true;
    updateSubmitLink(name, S.score);

    if (!REMOTE.enabled) {
      ui.saveScoreNote.textContent = 'сохранено в этом браузере';
      ui.submitScoreLink.hidden = false;
      renderLeaderboard();
      return;
    }

    ui.saveScoreNote.textContent = auto ? 'автоматически сохраняем в общий зал…' : 'сохраняем в общий зал…';
    try {
      await submitRemoteScore(name, S.score);
      try {
        const remote = await fetchRemoteScores();
        if (remote.length) S.globalScores = remote;
      } catch {}
      ui.saveScoreNote.textContent = 'сохранено в общем зале';
      ui.submitScoreLink.hidden = true;
    } catch {
      ui.saveScoreNote.textContent = 'сохранено локально · общий зал недоступен';
      ui.submitScoreLink.hidden = false;
    }
    renderLeaderboard();
  }

  // ---------- audio ----------
  function ensureAudio() {
    if (S.muted) return null;
    if (!audio) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      audio = new AC();
    }
    if (audio.state === 'suspended') audio.resume().catch(() => {});
    return audio;
  }

  function tone(freq, dur, type = 'sine', volume = 0.035, slide = 0, delay = 0) {
    const ac = ensureAudio();
    if (!ac) return;
    const t0 = ac.currentTime + delay;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(30, freq), t0);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slide), t0 + dur);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(volume, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(ac.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.03);
  }

  function soundCatch(type) {
    if (type === 'star' || type === 'gift') {
      tone(740, 0.1, 'sine', 0.03, 990);
      tone(1180, 0.14, 'sine', 0.025, 1480, 0.07);
    } else if (type === 'boba') {
      tone(520, 0.12, 'triangle', 0.035, 780);
    } else {
      tone(660, 0.07, 'sine', 0.028, 880);
    }
  }
  function soundHit() {
    tone(150, 0.18, 'sawtooth', 0.035, 90);
    tone(90, 0.12, 'square', 0.02, 60, 0.03);
  }
  function soundDemon() {
    tone(220, 0.45, 'sawtooth', 0.025, 880);
    tone(330, 0.4, 'triangle', 0.02, 1320, 0.06);
  }
  function soundStart() {
    [392, 523, 659, 784].forEach((f, i) => tone(f, 0.18, 'sine', 0.024, f, i * 0.09));
  }
  function soundOver() {
    [523, 440, 330, 262].forEach((f, i) => tone(f, 0.22, 'triangle', 0.025, f, i * 0.12));
  }

  // ---------- layout ----------
  function resize() {
    const rect = stage.getBoundingClientRect();
    S.W = Math.max(320, Math.round(rect.width));
    S.H = Math.max(380, Math.round(rect.height));
    canvas.width = Math.round(S.W * DPR);
    canvas.height = Math.round(S.H * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    if (!S.stars.length) initStars();
    if (!S.bubbles.length) initBubbles();
    S.player.x = clamp(S.player.x, 0.06, 0.94);
    S.player.target = clamp(S.player.target, 0.06, 0.94);
    draw();
  }

  function initStars() {
    S.stars = Array.from({ length: 64 }, () => ({
      x: Math.random(), y: mathRandomY(), r: rand(0.6, 1.9), a: rand(0.15, 0.7),
      phase: rand(0, Math.PI * 2), speed: rand(0.25, 0.8), big: Math.random() < 0.12,
    }));
  }
  function mathRandomY() { return Math.random() * 0.92; }

  function initBubbles() {
    const texts = ['приветик~', '✧･ﾟ: *✧', 'миссури!', 'малышарик', 'боба?', '✦', 'чат тут'];
    S.bubbles = Array.from({ length: 7 }, (_, i) => ({
      x: rand(0.06, 0.9), y: rand(0.15, 0.8), text: texts[i % texts.length],
      size: rand(9, 12), alpha: rand(0.06, 0.13), speed: rand(0.008, 0.02), phase: rand(0, 6.28),
    }));
  }

  // ---------- game flow ----------
  function resetGame() {
    S.time = 60;
    S.elapsed = 0;
    S.score = 0;
    S.vibe = 72;
    S.rage = 0;
    S.combo = 0;
    S.comboMult = 1;
    S.maxCombo = 0;
    S.maxMult = 1;
    S.caught = 0;
    S.dodged = 0;
    S.hits = 0;
    S.items = [];
    S.particles = [];
    S.popups = [];
    S.spawnTimer = 0.3;
    S.demon = 0;
    S.shake = 0;
    S.hitFlash = 0;
    S.player.x = 0.5;
    S.player.target = 0.5;
    S.player.tilt = 0;
    S.bestAtStart = S.best;
    stage.classList.remove('demon');
    ui.demonBtn.hidden = true;
    ui.chatTicker.classList.remove('show');
    S.scoreSaved = false;
    updateHud();
  }

  async function startGame() {
    if (S.state === 'countdown' || S.state === 'playing') return;
    ensureAudio();
    soundStart();
    resetGame();
    ui.menu.hidden = true;
    ui.over.hidden = true;
    ui.pause.hidden = true;
    ui.help.hidden = true;
    stage.dataset.state = 'countdown';
    S.state = 'countdown';
    ui.countdown.hidden = false;
    for (const text of ['3', '2', '1', 'в эфире']) {
      ui.countdown.textContent = text;
      ui.countdown.style.animation = 'none';
      void ui.countdown.offsetWidth;
      ui.countdown.style.animation = '';
      tone(text === 'в эфире' ? 880 : 440, 0.1, 'sine', 0.02, text === 'в эфире' ? 1320 : 660);
      await wait(text === 'в эфире' ? 620 : 430);
    }
    ui.countdown.hidden = true;
    stage.dataset.state = 'playing';
    S.state = 'playing';
    S.last = performance.now();
    chat('чат', 'приветик, миссури!');
  }

  function endGame(reason = 'time') {
    if (S.state !== 'playing') return;
    S.state = 'over';
    S.demon = 0;
    S.items = [];
    stage.classList.remove('demon');
    stage.dataset.state = 'over';
    ui.demonBtn.hidden = true;
    const isBest = S.score > S.best;
    if (isBest) { S.best = S.score; saveBest(); }
    ui.overKicker.textContent = reason === 'vibe' ? 'чат ушёл в минус' : 'смена окончена';
    ui.overTitle.textContent = rankFor(S.score);
    ui.overQuote.textContent = quoteFor(S.score);
    ui.overCaught.textContent = String(S.caught);
    ui.overDodged.textContent = String(S.dodged);
    ui.overCombo.textContent = `x${S.maxMult}`;
    ui.overBest.textContent = isBest ? 'новый рекорд!' : `лучший: ${scoreFmt.format(S.best)}`;
    S.scoreSaved = false;
    const rememberedName = ui.playerName.value.trim();
    ui.saveScoreBtn.disabled = false;
    ui.playerName.disabled = false;
    if (!rememberedName) ui.playerName.value = 'малышарик';
    ui.saveScoreNote.textContent = REMOTE.enabled ? 'сохранится в общем зале' : 'сохранится в этом браузере';
    ui.submitScoreLink.hidden = true;
    updateSubmitLink(ui.playerName.value.trim() || 'малышарик', S.score);
    animateNumber(ui.overScore, S.score, 700);
    ui.over.hidden = false;
    soundOver();
    if (REMOTE.enabled && rememberedName) {
      ui.saveScoreBtn.disabled = true;
      ui.playerName.disabled = true;
      ui.saveScoreNote.textContent = 'автоматически сохраняем в общий зал…';
      void saveScore(true);
    }
  }

  function rankFor(score) {
    for (const [min, name] of RANKS) if (score >= min) return name;
    return RANKS[RANKS.length - 1][1];
  }
  function quoteFor(score) {
    if (score >= 650) return pick(QUOTES_HIGH);
    if (score >= 280) return pick(QUOTES_MID);
    return pick(QUOTES_LOW);
  }

  function toMenu() {
    S.state = 'menu';
    stage.dataset.state = 'menu';
    stage.classList.remove('demon');
    S.items = [];
    S.particles = [];
    S.popups = [];
    S.demon = 0;
    ui.menu.hidden = false;
    ui.over.hidden = true;
    ui.pause.hidden = true;
    ui.help.hidden = true;
    ui.demonBtn.hidden = true;
    ui.chatTicker.classList.remove('show');
    ui.bestNote.innerHTML = `лучший результат: <b>${scoreFmt.format(S.best)}</b>`;
    draw();
  }

  function pauseGame() {
    if (S.state !== 'playing') return;
    S.state = 'paused';
    stage.dataset.state = 'paused';
    ui.pause.hidden = false;
  }
  function resumeGame() {
    if (S.state !== 'paused') return;
    S.state = 'playing';
    stage.dataset.state = 'playing';
    S.last = performance.now();
    ui.pause.hidden = true;
  }

  function activateDemon() {
    if (S.state !== 'playing' || S.rage < 100 || S.demon > 0) return;
    S.demon = 6;
    S.rage = 100;
    stage.classList.add('demon');
    ui.demonBtn.hidden = true;
    toast('демон-режим · чат в восторге');
    soundDemon();
    spawnBurst(S.player.x * S.W, S.H - charSize().h * 0.55, '#ff9ec7', 28, 'star');
    S.shake = 4;
  }

  // ---------- hud ----------
  function updateHud() {
    ui.score.textContent = scoreFmt.format(S.score);
    ui.combo.textContent = `x${S.comboMult}`;
    ui.combo.classList.toggle('active', S.combo > 0);
    ui.vibeVal.textContent = String(Math.round(S.vibe));
    ui.vibeBar.style.width = `${clamp(S.vibe, 0, 100)}%`;
    ui.vibeMeter.classList.toggle('low', S.vibe < 28);
    ui.rageVal.textContent = String(Math.round(S.rage));
    ui.rageBar.style.width = `${clamp(S.rage, 0, 100)}%`;
    ui.rageMeter.classList.toggle('low', S.rage >= 100 && S.demon <= 0);
    const total = Math.ceil(Math.max(0, S.time));
    const mm = Math.floor(total / 60);
    const ss = String(total % 60).padStart(2, '0');
    ui.timer.textContent = `${mm}:${ss}`;
    ui.timer.classList.toggle('hurry', total <= 10);
    const ready = S.rage >= 100 && S.demon <= 0 && S.state === 'playing';
    ui.demonBtn.hidden = !ready;
  }

  function animateNumber(node, value, duration) {
    const start = performance.now();
    const from = 0;
    const tick = (now) => {
      const k = clamp((now - start) / duration, 0, 1);
      const eased = 1 - Math.pow(1 - k, 3);
      node.textContent = scoreFmt.format(Math.round(from + (value - from) * eased));
      if (k < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  function chat(name, text) {
    ui.chatTicker.replaceChildren();
    const b = document.createElement('b');
    b.textContent = `${name}:`;
    const span = document.createElement('span');
    span.textContent = ` ${text}`;
    ui.chatTicker.append(b, span);
    ui.chatTicker.classList.add('show');
    clearTimeout(S.chatTimer);
    S.chatTimer = window.setTimeout(() => ui.chatTicker.classList.remove('show'), 2600);
  }

  function toast(text) {
    ui.toast.textContent = text;
    ui.toast.classList.add('show');
    clearTimeout(S.toastTimer);
    S.toastTimer = window.setTimeout(() => ui.toast.classList.remove('show'), 1500);
  }

  // ---------- items ----------
  function spawnItem() {
    const r = Math.random();
    let type = 'heart';
    if (r < 0.50) type = 'heart';
    else if (r < 0.64) type = 'star';
    else if (r < 0.72) type = 'boba';
    else if (r < 0.88) type = 'troll';
    else if (r < 0.96) type = 'spam';
    else type = 'gift';

    const base = itemRadius();
    const radius = type === 'gift' ? base * 1.18 : base;
    S.items.push({
      type,
      x: rand(0.09, 0.91),
      y: -0.07,
      vy: rand(0.155, 0.215) + Math.min(0.08, S.elapsed * 0.0014),
      r: radius,
      rot: rand(-0.2, 0.2),
      phase: rand(0, Math.PI * 2),
    });
  }

  function catchItem(item) {
    const t = TYPES[item.type];
    const good = t.good;
    const inDemon = S.demon > 0;

    if (!good && !inDemon) {
      S.vibe = clamp(S.vibe + t.vibe, 0, 100);
      S.combo = 0;
      S.comboMult = 1;
      S.hits++;
      S.score = Math.max(0, S.score - 8);
      S.shake = REDUCED ? 0 : 9;
      S.hitFlash = 0.35;
      soundHit();
      spawnBurst(item.x * S.W, item.y * S.H, '#ff7f9e', 14, 'spark');
      spawnText(item.x * S.W, item.y * S.H - 14, '−8', '#ff9eae');
      chat(...pick(CHAT_BAD));
      toast('токсик прорвался');
      if (S.vibe <= 0) endGame('vibe');
      updateHud();
      return;
    }

    if (!good && inDemon) {
      const gain = 15 * Math.max(1, S.comboMult);
      S.score += gain;
      S.combo++;
      S.maxCombo = Math.max(S.maxCombo, S.combo);
      S.comboMult = multiplier();
      S.maxMult = Math.max(S.maxMult, S.comboMult);
      spawnBurst(item.x * S.W, item.y * S.H, '#ffd37a', 12, 'star');
      spawnText(item.x * S.W, item.y * S.H - 14, `+${gain}`, '#ffd37a');
      soundCatch('star');
      updateHud();
      return;
    }

    S.caught++;
    S.combo++;
    S.maxCombo = Math.max(S.maxCombo, S.combo);
    S.comboMult = multiplier();
    S.maxMult = Math.max(S.maxMult, S.comboMult);
    const gain = Math.round(t.score * S.comboMult * (inDemon ? 2 : 1));
    S.score += gain;
    S.vibe = clamp(S.vibe + t.vibe, 0, 100);
    S.rage = clamp(S.rage + t.rage, 0, 100);
    soundCatch(item.type);
    spawnBurst(item.x * S.W, item.y * S.H, t.color, item.type === 'gift' ? 26 : 9, item.type === 'star' ? 'star' : 'heart');
    spawnText(item.x * S.W, item.y * S.H - 14, `+${gain}`, t.color);

    if (item.type === 'gift') {
      const badCount = S.items.filter((i) => !TYPES[i.type].good).length;
      S.items = S.items.filter((i) => TYPES[i.type].good);
      S.dodged += badCount;
      toast('рейд! чат очищен');
      chat('система', 'рейд! чат очищен от токсиков');
      spawnBurst(S.W * 0.5, S.H * 0.45, '#c6bfff', 34, 'star');
    } else if (S.combo > 0 && S.combo % 10 === 0) {
      toast(`комбо x${S.comboMult}`);
    }

    if (S.rage >= 100 && S.demon <= 0) toast('ярость готова · жми Space');
    updateHud();
  }

  function missItem(item) {
    if (!TYPES[item.type].good) {
      S.dodged++;
    } else {
      S.combo = 0;
      S.comboMult = 1;
      S.vibe = clamp(S.vibe - 0.8, 0, 100);
    }
  }

  // ---------- update ----------
  function update(dt) {
    S.elapsed += dt;
    S.time -= dt;
    if (S.time <= 0) { S.time = 0; endGame('time'); return; }

    const decay = S.demon > 0 ? 0.16 : 0.55;
    S.vibe = clamp(S.vibe - decay * dt, 0, 100);
    if (S.vibe <= 0) { endGame('vibe'); return; }

    if (S.demon > 0) {
      S.demon -= dt;
      S.rage = clamp(S.rage - dt * (100 / 6), 0, 100);
      if (S.demon <= 0) {
        S.demon = 0;
        stage.classList.remove('demon');
        toast('демон-режим закончился');
      }
    }

    // movement
    let dir = 0;
    if (keys.has('ArrowLeft') || keys.has('KeyA')) dir -= 1;
    if (keys.has('ArrowRight') || keys.has('KeyD')) dir += 1;
    if (dir) {
      S.player.target = clamp(S.player.target + dir * dt * 1.15, 0.06, 0.94);
    }
    S.player.target = clamp(S.player.target, 0.06, 0.94);
    S.player.x += (S.player.target - S.player.x) * Math.min(1, dt * 12);
    S.player.tilt += ((S.player.target - S.player.x) * 0.26 - S.player.tilt) * Math.min(1, dt * 10);

    // spawn
    S.spawnTimer -= dt;
    const interval = Math.max(0.42, 0.82 - S.elapsed * 0.0058);
    if (S.spawnTimer <= 0 && S.items.length < 16) {
      spawnItem();
      S.spawnTimer = interval * rand(0.8, 1.18);
    }

    // items
    const cs = charSize();
    const catchX = S.player.x * S.W;
    const catchY = S.H - cs.h * 0.63;
    const catchRX = cs.w * 0.58;
    const catchRY = cs.h * 0.29;

    for (let i = S.items.length - 1; i >= 0; i--) {
      const item = S.items[i];
      item.y += item.vy * dt;
      item.rot += Math.sin(S.t * 2 + item.phase) * 0.0015;

      if (item.y > 1.06) {
        missItem(item);
        const idx = S.items.indexOf(item);
        if (idx >= 0) S.items.splice(idx, 1);
        continue;
      }
      if (item.y < 0.02) continue;

      const dx = item.x * S.W - catchX;
      const dy = item.y * S.H - catchY;
      const hit = (dx * dx) / ((catchRX + item.r * 0.55) ** 2) + (dy * dy) / ((catchRY + item.r * 0.55) ** 2) < 1;
      if (hit) {
        const idx = S.items.indexOf(item);
        if (idx >= 0) S.items.splice(idx, 1);
        catchItem(item);
      }
    }

    S.shake = Math.max(0, S.shake - dt * 26);
    S.hitFlash = Math.max(0, S.hitFlash - dt * 1.6);
    updateParticles(dt);
    updateHud();
  }

  function updateParticles(dt) {
    for (let i = S.particles.length - 1; i >= 0; i--) {
      const p = S.particles[i];
      p.life -= dt * p.decay;
      if (p.life <= 0) { S.particles.splice(i, 1); continue; }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += (p.kind === 'spark' ? 120 : 45) * dt;
      p.vx *= 0.995;
    }
    for (let i = S.popups.length - 1; i >= 0; i--) {
      const p = S.popups[i];
      p.life -= dt * 1.2;
      if (p.life <= 0) { S.popups.splice(i, 1); continue; }
      p.y -= 42 * dt;
    }
    for (const b of S.bubbles) {
      b.y -= b.speed * dt;
      if (b.y < 0.06) { b.y = 0.9; b.x = rand(0.05, 0.92); }
    }
  }

  function spawnBurst(x, y, color, count, kind) {
    const n = REDUCED ? Math.ceil(count / 2) : count;
    for (let i = 0; i < n; i++) {
      const a = rand(0, Math.PI * 2);
      const sp = rand(30, 160);
      S.particles.push({
        x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - rand(10, 50),
        life: rand(0.5, 1), decay: rand(1.1, 2.1), color,
        size: rand(4, 10), kind: kind === 'star' ? 'star' : kind === 'spark' ? 'spark' : 'heart',
      });
    }
    if (S.particles.length > 260) S.particles.splice(0, S.particles.length - 260);
  }
  function spawnText(x, y, text, color) {
    S.popups.push({ x, y, text, color, life: 1 });
    if (S.popups.length > 20) S.popups.shift();
  }

  // ---------- draw ----------
  function draw() {
    const W = S.W, H = S.H;
    ctx.clearRect(0, 0, W, H);
    drawBackground();
    if (S.state === 'menu') {
      drawMenuGlow();
    } else {
      drawItems();
      drawPlayer();
      drawParticles();
      drawDemonOverlay();
      drawVignette();
    }
    drawPopups();
  }

  function drawBackground() {
    const W = S.W, H = S.H;
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#171b3d');
    g.addColorStop(0.5, '#10132b');
    g.addColorStop(1, '#090b18');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    // soft colored glows
    radial(W * 0.2, H * 0.32, Math.max(W, H) * 0.52, 'rgba(88, 105, 255, .12)');
    radial(W * 0.84, H * 0.2, Math.max(W, H) * 0.45, 'rgba(255, 120, 180, .09)');

    // moon
    const mx = W * 0.83, my = H * 0.18, mr = Math.min(W, H) * 0.07;
    ctx.save();
    ctx.shadowColor = 'rgba(190, 210, 255, .7)';
    ctx.shadowBlur = mr * 1.4;
    ctx.fillStyle = 'rgba(240, 243, 255, .92)';
    ctx.beginPath();
    ctx.arc(mx, my, mr, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.save();
    ctx.globalAlpha = 0.2;
    ctx.fillStyle = '#9fb4ff';
    for (const [dx, dy, rr] of [[-0.25, -0.1, 0.16], [0.18, 0.22, 0.12], [0.3, -0.28, 0.09]]) {
      ctx.beginPath();
      ctx.arc(mx + dx * mr * 2, my + dy * mr * 2, rr * mr * 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // stars
    ctx.save();
    for (const s of S.stars) {
      const tw = 0.55 + 0.45 * Math.sin(S.t * s.speed + s.phase);
      ctx.globalAlpha = s.a * tw;
      ctx.fillStyle = s.big ? '#ffd9ea' : '#dfe8ff';
      ctx.beginPath();
      ctx.arc(s.x * W, s.y * H, s.r, 0, Math.PI * 2);
      ctx.fill();
      if (s.big) {
        ctx.globalAlpha = s.a * tw * 0.35;
        ctx.fillRect(s.x * W - s.r * 4, s.y * H - 0.5, s.r * 8, 1);
        ctx.fillRect(s.x * W - 0.5, s.y * H - s.r * 4, 1, s.r * 8);
      }
    }
    ctx.restore();

    // floating chat bubbles
    for (const b of S.bubbles) {
      const x = b.x * W, y = b.y * H;
      ctx.save();
      ctx.globalAlpha = b.alpha;
      ctx.fillStyle = '#c6d5ff';
      ctx.font = `600 ${b.size}px ${FONT}`;
      const tw = ctx.measureText(b.text).width;
      roundRect(x - tw / 2 - 7, y - b.size - 3, tw + 14, b.size + 8, 7);
      ctx.fillStyle = 'rgba(150, 175, 255, .10)';
      ctx.fill();
      ctx.fillStyle = '#c6d5ff';
      ctx.fillText(b.text, x - tw / 2, y);
      ctx.restore();
    }

    // stage floor
    const cs = charSize();
    const px = S.player.x * W;
    const floor = ctx.createRadialGradient(px, H - 8, 4, px, H - 8, Math.max(cs.w * 2.4, W * 0.25));
    floor.addColorStop(0, 'rgba(150, 180, 255, .20)');
    floor.addColorStop(0.45, 'rgba(110, 130, 255, .06)');
    floor.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = floor;
    ctx.fillRect(0, H - cs.h * 0.25, W, cs.h * 0.3);

    const line = ctx.createLinearGradient(0, 0, W, 0);
    line.addColorStop(0, 'rgba(150, 180, 255, 0)');
    line.addColorStop(0.5, 'rgba(180, 200, 255, .18)');
    line.addColorStop(1, 'rgba(150, 180, 255, 0)');
    ctx.fillStyle = line;
    ctx.fillRect(0, H - 1, W, 1);
  }

  function drawMenuGlow() {
    const W = S.W, H = S.H;
    radial(W * 0.78, H * 0.55, Math.min(W, H) * 0.55, 'rgba(255, 150, 195, .10)');
    // a few floating hearts for life
    ctx.save();
    for (let i = 0; i < 9; i++) {
      const t = S.t * 0.35 + i * 1.7;
      const x = W * (0.64 + 0.28 * Math.sin(t * 0.7 + i));
      const y = H * (0.3 + 0.45 * ((t * 0.09 + i * 0.13) % 1));
      ctx.globalAlpha = 0.08 + 0.05 * Math.sin(t + i);
      ctx.fillStyle = i % 2 ? '#ffa6cb' : '#a8c9ff';
      ctx.font = `${14 + (i % 4) * 5}px ${FONT}`;
      ctx.fillText(i % 2 ? '♥' : '✦', x, y);
    }
    ctx.restore();
  }

  function drawItems() {
    const W = S.W, H = S.H;
    for (const item of S.items) {
      const t = TYPES[item.type];
      const x = item.x * W, y = item.y * H, r = item.r;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(item.rot + Math.sin(S.t * 2 + item.phase) * 0.05);

      // halo
      ctx.save();
      ctx.shadowColor = t.color;
      ctx.shadowBlur = t.good ? 18 : 14;
      ctx.fillStyle = 'rgba(13, 16, 36, .88)';
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      const grad = ctx.createRadialGradient(-r * 0.3, -r * 0.35, 1, 0, 0, r);
      grad.addColorStop(0, hexA(t.color, 0.34));
      grad.addColorStop(0.65, hexA(t.color, 0.10));
      grad.addColorStop(1, 'rgba(10, 13, 30, .9)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = hexA(t.color, t.good ? 0.8 : 0.72);
      ctx.lineWidth = t.good ? 1.5 : 1.7;
      if (!t.good) ctx.setLineDash([3, 4]);
      ctx.beginPath();
      ctx.arc(0, 0, r - 1, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      if (item.type === 'boba') {
        drawBoba(r);
      } else {
        ctx.font = `${Math.round(r * 1.06)}px "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif`;
        ctx.fillText(t.emoji, 0, r * 0.04);
      }

      if (S.W > 520) {
        ctx.font = `800 ${Math.max(8, Math.round(r * 0.31))}px ${FONT}`;
        ctx.fillStyle = t.color;
        ctx.globalAlpha = 0.9;
        ctx.fillText(t.label, 0, r + 12);
      }
      ctx.restore();
    }
  }

  function drawBoba(r) {
    const w = r * 0.72;
    const h = r * 0.98;
    ctx.save();
    ctx.translate(0, r * 0.04);

    // straw
    ctx.strokeStyle = '#ff9fc7';
    ctx.lineWidth = Math.max(2, r * 0.13);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(r * 0.14, -h * 0.64);
    ctx.lineTo(-r * 0.02, -h * 0.2);
    ctx.stroke();

    // cup
    ctx.beginPath();
    ctx.moveTo(-w * 0.5, -h * 0.18);
    ctx.lineTo(-w * 0.36, h * 0.4);
    ctx.quadraticCurveTo(0, h * 0.54, w * 0.36, h * 0.4);
    ctx.lineTo(w * 0.5, -h * 0.18);
    ctx.closePath();
    ctx.fillStyle = '#f7e6d6';
    ctx.fill();
    ctx.strokeStyle = '#ffc2d9';
    ctx.lineWidth = Math.max(1, r * 0.045);
    ctx.stroke();

    // tea
    ctx.save();
    ctx.clip();
    ctx.fillStyle = '#d9976f';
    ctx.fillRect(-w * 0.55, h * 0.04, w * 1.1, h * 0.5);
    ctx.fillStyle = '#f2b98e';
    ctx.fillRect(-w * 0.55, h * 0.04, w * 1.1, h * 0.08);
    // boba
    ctx.fillStyle = '#5b3345';
    for (const [dx, dy] of [[-0.22, 0.33], [0, 0.4], [0.22, 0.31], [-0.1, 0.24], [0.12, 0.22]]) {
      ctx.beginPath();
      ctx.arc(w * dx, h * dy, r * 0.075, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // lid
    roundRect(-w * 0.53, -h * 0.24, w * 1.06, h * 0.12, r * 0.05);
    ctx.fillStyle = '#ffd1e2';
    ctx.fill();
    ctx.restore();
  }

  function drawPlayer() {
    const cs = charSize();
    const x = S.player.x * S.W;
    const base = S.H + 2;
    const bob = Math.sin(S.t * 2.1) * 2.2;

    // shadow
    ctx.save();
    ctx.globalAlpha = 0.34;
    ctx.filter = 'blur(10px)';
    ctx.fillStyle = '#02040c';
    ctx.beginPath();
    ctx.ellipse(x, base - 2, cs.w * 0.42, Math.max(8, cs.h * 0.035), 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // magic circle / catch zone
    const cy = S.H - cs.h * 0.63;
    ctx.save();
    ctx.translate(x, cy);
    ctx.rotate(-0.08);
    ctx.globalAlpha = S.demon > 0 ? 0.42 : 0.18;
    ctx.strokeStyle = S.demon > 0 ? '#ffb07a' : '#b9c9ff';
    ctx.lineWidth = 1.1;
    ctx.setLineDash([4, 6]);
    ctx.beginPath();
    ctx.ellipse(0, 0, cs.w * 0.56, cs.h * 0.18, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 0.5;
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4 + S.t * 0.2;
      ctx.fillStyle = S.demon > 0 ? '#ffd37a' : '#dfe8ff';
      ctx.beginPath();
      ctx.arc(Math.cos(a) * cs.w * 0.56, Math.sin(a) * cs.h * 0.18, 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // demon aura
    if (S.demon > 0) {
      const aura = ctx.createRadialGradient(x, base - cs.h * 0.5, 10, x, base - cs.h * 0.5, cs.h * 0.55);
      aura.addColorStop(0, 'rgba(255, 150, 190, .24)');
      aura.addColorStop(0.55, 'rgba(255, 180, 120, .12)');
      aura.addColorStop(1, 'rgba(255, 150, 190, 0)');
      ctx.fillStyle = aura;
      ctx.fillRect(x - cs.w * 1.2, base - cs.h * 1.1, cs.w * 2.4, cs.h * 1.2);
    }

    if (!charReady) {
      ctx.save();
      ctx.globalAlpha = 0.4;
      ctx.fillStyle = '#b9c9ff';
      ctx.beginPath();
      ctx.ellipse(x, base - cs.h * 0.5, cs.w * 0.4, cs.h * 0.4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    ctx.save();
    ctx.translate(x, base + bob);
    ctx.rotate(S.player.tilt);
    if (S.demon > 0) {
      ctx.shadowColor = 'rgba(255, 140, 190, .65)';
      ctx.shadowBlur = 28;
    }
    ctx.drawImage(charImg, -cs.w / 2, -cs.h, cs.w, cs.h);
    ctx.restore();
  }

  function drawParticles() {
    for (const p of S.particles) {
      ctx.save();
      ctx.globalAlpha = clamp(p.life, 0, 1);
      ctx.fillStyle = p.color;
      ctx.strokeStyle = p.color;
      if (p.kind === 'heart') {
        ctx.font = `${p.size + 4}px ${FONT}`;
        ctx.textAlign = 'center';
        ctx.fillText('♥', p.x, p.y);
      } else if (p.kind === 'star') {
        ctx.font = `${p.size + 3}px ${FONT}`;
        ctx.textAlign = 'center';
        ctx.fillText('✦', p.x, p.y);
      } else {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * 0.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  function drawPopups() {
    for (const p of S.popups) {
      ctx.save();
      ctx.globalAlpha = clamp(p.life, 0, 1);
      ctx.fillStyle = p.color;
      ctx.font = `900 ${S.W < 520 ? 12 : 15}px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.shadowColor = 'rgba(0,0,0,.45)';
      ctx.shadowBlur = 6;
      ctx.fillText(p.text, p.x, p.y);
      ctx.restore();
    }
  }

  function drawVignette() {
    const W = S.W, H = S.H;
    const g = ctx.createRadialGradient(W / 2, H * 0.5, Math.min(W, H) * 0.25, W / 2, H * 0.5, Math.max(W, H) * 0.72);
    g.addColorStop(0, 'rgba(5, 7, 18, 0)');
    g.addColorStop(1, 'rgba(5, 7, 18, .55)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    // top readability strip
    const top = ctx.createLinearGradient(0, 0, 0, 180);
    top.addColorStop(0, 'rgba(6, 8, 20, .88)');
    top.addColorStop(0.45, 'rgba(6, 8, 20, .55)');
    top.addColorStop(1, 'rgba(6, 8, 20, 0)');
    ctx.fillStyle = top;
    ctx.fillRect(0, 0, W, 180);

    if (S.hitFlash > 0) {
      ctx.fillStyle = `rgba(255, 70, 110, ${S.hitFlash * 0.22})`;
      ctx.fillRect(0, 0, W, H);
    }
  }

  function drawDemonOverlay() {
    if (S.demon <= 0) return;
    const W = S.W, H = S.H;
    ctx.save();
    const g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, 'rgba(255, 150, 100, .07)');
    g.addColorStop(0.5, 'rgba(255, 100, 160, .05)');
    g.addColorStop(1, 'rgba(255, 190, 120, .08)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }

  function radial(x, y, r, color) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, S.W, S.H);
  }

  function hexA(hex, alpha) {
    const h = hex.replace('#', '');
    const n = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
    const r = parseInt(n.slice(0, 2), 16);
    const g = parseInt(n.slice(2, 4), 16);
    const b = parseInt(n.slice(4, 6), 16);
    return `rgba(${r},${g},${b},${alpha})`;
  }

  // ---------- loop ----------
  function frame(now) {
    const dt = Math.min(0.05, Math.max(0, (now - S.last) / 1000 || 0));
    S.last = now;
    S.t += dt;
    if (S.state === 'playing') update(dt);
    else {
      updateParticles(dt);
      if (S.state === 'menu') {
        for (const b of S.bubbles) {
          b.y -= b.speed * dt * 0.4;
          if (b.y < 0.06) { b.y = 0.9; b.x = rand(0.05, 0.92); }
        }
      }
    }
    if (S.shake > 0) {
      ctx.save();
      ctx.translate(rand(-S.shake, S.shake), rand(-S.shake, S.shake));
      draw();
      ctx.restore();
    } else {
      draw();
    }
    if (now - lastHud > 70) { updateHud(); lastHud = now; }
    raf = requestAnimationFrame(frame);
  }

  // ---------- input ----------
  function pointerTarget(event) {
    const r = canvas.getBoundingClientRect();
    const x = (event.clientX - r.left) / r.width;
    S.player.target = clamp(x, 0.06, 0.94);
  }

  canvas.addEventListener('pointerdown', (event) => {
    ensureAudio();
    if (S.state === 'playing') {
      event.preventDefault();
      pointerTarget(event);
      canvas.setPointerCapture?.(event.pointerId);
    }
  });
  canvas.addEventListener('pointermove', (event) => {
    if (S.state !== 'playing') return;
    pointerTarget(event);
  });

  window.addEventListener('keydown', (event) => {
    const tag = event.target && event.target.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

    if (!ui.help.hidden) {
      if (event.code === 'Escape') {
        event.preventDefault();
        closeHelp();
      }
      return;
    }

    if (event.code === 'Space') {
      event.preventDefault();
      if (S.state === 'playing') activateDemon();
      else if (S.state === 'menu') startGame();
      else if (S.state === 'over') startGame();
      return;
    }
    if (event.code === 'ArrowLeft' || event.code === 'ArrowRight' || event.code === 'KeyA' || event.code === 'KeyD') {
      event.preventDefault();
      keys.add(event.code);
      return;
    }
    if (event.code === 'KeyP' || event.code === 'Escape') {
      event.preventDefault();
      if (S.state === 'playing') pauseGame();
      else if (S.state === 'paused') resumeGame();
      return;
    }
    if (event.code === 'KeyM') {
      toggleSound();
      return;
    }
    if (event.code === 'Enter' && S.state === 'menu') {
      event.preventDefault();
      startGame();
    }
  });

  window.addEventListener('keyup', (event) => {
    keys.delete(event.code);
  });
  window.addEventListener('blur', () => keys.clear());

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && S.state === 'playing') pauseGame();
  });

  // ---------- ui events ----------
  el('startBtn').addEventListener('click', startGame);
  el('againBtn').addEventListener('click', startGame);
  el('overMenuBtn').addEventListener('click', toMenu);
  el('pauseMenuBtn').addEventListener('click', toMenu);
  el('resumeBtn').addEventListener('click', resumeGame);
  ui.pauseBtn.addEventListener('click', () => { S.state === 'paused' ? resumeGame() : pauseGame(); });
  function closeHelp() {
    ui.help.hidden = true;
    if (S.state === 'paused') resumeGame();
  }
  el('helpBtn').addEventListener('click', () => {
    if (S.state === 'playing') pauseGame();
    ui.help.hidden = false;
  });
  el('closeHelpBtn').addEventListener('click', closeHelp);
  ui.help.addEventListener('click', (event) => {
    if (event.target === ui.help) closeHelp();
  });
  ui.demonBtn.addEventListener('click', activateDemon);
  ui.leaderboardBtn.addEventListener('click', openLeaderboard);
  ui.closeLbBtn.addEventListener('click', closeLeaderboard);
  ui.leaderboard.addEventListener('click', (event) => {
    if (event.target === ui.leaderboard) closeLeaderboard();
  });
  ui.saveScoreBtn.addEventListener('click', () => { void saveScore(false); });
  ui.playerName.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      saveScore();
    }
  });

  function toggleSound() {
    S.muted = !S.muted;
    try { localStorage.setItem('missouri-muted', S.muted ? '1' : '0'); } catch {}
    ui.soundIcon.textContent = S.muted ? '×' : '♪';
    ui.soundBtn.setAttribute('aria-label', S.muted ? 'Включить звук' : 'Выключить звук');
    if (!S.muted) { ensureAudio(); tone(660, 0.08, 'sine', 0.03, 880); }
  }
  ui.soundBtn.addEventListener('click', toggleSound);

  // ---------- boot ----------
  readBest();
  loadScores();
  loadGlobalScores();
  resize();
  new ResizeObserver(resize).observe(stage);
  S.last = performance.now();
  raf = requestAnimationFrame(frame);
})();
