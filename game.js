const CARDS = {
  add2:     { title: "+2",     sub: "Tambah 2",         cost: 1, type: "op",    calc: x => x + 2 },
  add5:     { title: "+5",     sub: "Tambah 5",         cost: 1, type: "op",    calc: x => x + 5 },
  add10:    { title: "+10",    sub: "Tambah 10",        cost: 1, type: "op",    calc: x => x + 10 },
  sub1:     { title: "-1",     sub: "Kurang 1",         cost: 0, type: "op",    calc: x => x - 1 },
  sub3:     { title: "-3",     sub: "Kurang 3",         cost: 1, type: "op",    calc: x => x - 3 },
  mul2:     { title: "×2",     sub: "Kali 2",           cost: 1, type: "op",    calc: x => x * 2 },
  mul3:     { title: "×3",     sub: "Kali 3",           cost: 2, type: "op",    calc: x => x * 3 },
  hitBlock: { title: "+7 & B4",sub: "X+7 dan Blok +4",  cost: 1, type: "op",    calc: x => x + 7, block: 4 },
  div2:     { title: "÷2",     sub: "Jika X genap",     cost: 0, type: "logic", calc: x => x / 2, canPlay: x => x % 2 === 0, failHint: "Butuh genap" },
  mod10:    { title: "MOD 10", sub: "Digit terakhir",   cost: 0, type: "logic", calc: x => ((x % 10) + 10) % 10 },
  neg:      { title: "±X",     sub: "Balik tanda",      cost: 0, type: "logic", calc: x => -x },
  sq:       { title: "X²",     sub: "Kuadrat (|X|≤31)", cost: 2, type: "logic", calc: x => x * x, canPlay: x => Math.abs(x) <= 31, failHint: "|X| > 31" },
  set1:     { title: "SET 1",  sub: "Reset X ke 1",     cost: 0, type: "logic", calc: () => 1 },
  block6:   { title: "BLOK 6", sub: "Tahan 6 serangan", cost: 1, type: "def",   block: 6 },
  block10:  { title: "BLOK 10",sub: "Tahan 10 serangan",cost: 1, type: "def",   block: 10 },
  charge:   { title: "+1E +1K",sub: "+1 Energi, tarik 1",cost: 0, type: "util", energyGain: 1, draw: 1 },
};

const STARTER_DECK = ["add2", "add2", "add2", "add5", "add5", "sub1", "sub1", "sub3", "mul2", "block6"];
const REWARD_POOL = ["add10", "mul3", "div2", "mod10", "neg", "sq", "set1", "block10", "charge", "hitBlock"];

const el = {
  app: document.getElementById("app"),
  startScreen: document.getElementById("startScreen"),
  startSoundBtn: document.getElementById("startSoundBtn"),
  startBtn: document.getElementById("startBtn"),
  tipsBtn: document.getElementById("tipsBtn"),
  tipsPanel: document.getElementById("tipsPanel"),
  gameView: document.getElementById("gameView"),
  stageBadge: document.getElementById("stageBadge"),
  lockBadge: document.getElementById("lockBadge"),
  hpBadge: document.getElementById("hpBadge"),
  blockBadge: document.getElementById("blockBadge"),
  soundBtn: document.getElementById("soundBtn"),
  menuBtn: document.getElementById("menuBtn"),
  enemyPanel: document.getElementById("enemyPanel"),
  enemyTitle: document.getElementById("enemyTitle"),
  enemyAtk: document.getElementById("enemyAtk"),
  currentBox: document.getElementById("currentBox"),
  currentX: document.getElementById("currentX"),
  targetBox: document.getElementById("targetBox"),
  targetVal: document.getElementById("targetVal"),
  log: document.getElementById("log"),
  energyBadge: document.getElementById("energyBadge"),
  drawCount: document.getElementById("drawCount"),
  discardCount: document.getElementById("discardCount"),
  deckCount: document.getElementById("deckCount"),
  endTurnBtn: document.getElementById("endTurnBtn"),
  hand: document.getElementById("hand"),
  overlay: document.getElementById("overlay"),
  overlayTitle: document.getElementById("overlayTitle"),
  overlayDesc: document.getElementById("overlayDesc"),
  overlayCards: document.getElementById("overlayCards"),
  overlayAction: document.getElementById("overlayAction"),
  overlaySecondary: document.getElementById("overlaySecondary"),
};

// ===== SISTEM AUDIO (Web Audio API, tanpa file MP3) =====
let audioCtx = null;
let soundEnabled = true;

try {
  const saved = localStorage.getItem("numlock_sound");
  if (saved === "0") soundEnabled = false;
} catch (_) {}

function getAudioCtx() {
  if (!soundEnabled) return null;
  if (!audioCtx) {
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return null;
    audioCtx = new AudioCtor();
  }
  if (audioCtx.state === "suspended") {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone({ freq, endFreq, duration = 0.12, type = "sine", gain = 0.11, delay = 0 }) {
  const ctx = getAudioCtx();
  if (!ctx) return;

  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const vol = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(Math.max(20, freq), now);
  if (endFreq !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
  }

  vol.gain.setValueAtTime(0.0001, now);
  vol.gain.linearRampToValueAtTime(gain, now + 0.012);
  vol.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  osc.connect(vol);
  vol.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

const sfx = {
  start() {
    playTone({ freq: 392, endFreq: 440, duration: 0.11, type: "triangle", gain: 0.1 });
    playTone({ freq: 523.25, duration: 0.14, type: "triangle", gain: 0.1, delay: 0.065 });
    playTone({ freq: 659.25, duration: 0.2, type: "sine", gain: 0.09, delay: 0.13 });
  },
  op(isUp) {
    playTone({
      freq: isUp ? 360 : 300,
      endFreq: isUp ? 520 : 210,
      duration: 0.11,
      type: "triangle",
      gain: 0.11,
    });
  },
  logic() {
    playTone({ freq: 520, endFreq: 700, duration: 0.09, type: "sine", gain: 0.09 });
    playTone({ freq: 780, endFreq: 980, duration: 0.12, type: "triangle", gain: 0.08, delay: 0.055 });
  },
  block() {
    playTone({ freq: 280, endFreq: 420, duration: 0.14, type: "sine", gain: 0.12 });
    playTone({ freq: 560, duration: 0.12, type: "triangle", gain: 0.07, delay: 0.04 });
  },
  util() {
    playTone({ freq: 440, endFreq: 660, duration: 0.09, type: "sine", gain: 0.09 });
    playTone({ freq: 660, endFreq: 990, duration: 0.12, type: "sine", gain: 0.09, delay: 0.06 });
  },
  lockBreak() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, i) => {
      playTone({ freq: f, duration: 0.22, type: "triangle", gain: 0.11, delay: i * 0.065 });
    });
  },
  stageClear() {
    playTone({ freq: 523.25, duration: 0.28, type: "sine", gain: 0.09 });
    playTone({ freq: 659.25, duration: 0.28, type: "sine", gain: 0.09, delay: 0.04 });
    playTone({ freq: 783.99, duration: 0.34, type: "triangle", gain: 0.09, delay: 0.08 });
  },
  enemyHit() {
    playTone({ freq: 155, endFreq: 52, duration: 0.22, type: "sawtooth", gain: 0.12 });
    playTone({ freq: 110, endFreq: 44, duration: 0.18, type: "square", gain: 0.05 });
  },
  fullBlock() {
    playTone({ freq: 680, endFreq: 520, duration: 0.15, type: "triangle", gain: 0.1 });
    playTone({ freq: 1020, duration: 0.18, type: "sine", gain: 0.06, delay: 0.03 });
  },
  pick() {
    playTone({ freq: 440, endFreq: 660, duration: 0.11, type: "triangle", gain: 0.09 });
    playTone({ freq: 880, duration: 0.16, type: "sine", gain: 0.08, delay: 0.06 });
  },
  toggle() {
    playTone({ freq: 600, endFreq: 800, duration: 0.08, type: "sine", gain: 0.08 });
  },
  gameOver() {
    playTone({ freq: 330, endFreq: 290, duration: 0.22, type: "triangle", gain: 0.11 });
    playTone({ freq: 262, endFreq: 220, duration: 0.24, type: "triangle", gain: 0.11, delay: 0.18 });
    playTone({ freq: 196, endFreq: 130, duration: 0.42, type: "sawtooth", gain: 0.08, delay: 0.36 });
  },
};

function updateSoundButtons() {
  const label = soundEnabled ? "🔊 Suara" : "🔇 Bisu";
  [el.startSoundBtn, el.soundBtn].forEach(btn => {
    btn.textContent = label;
    btn.classList.toggle("muted", !soundEnabled);
    btn.setAttribute("aria-pressed", String(soundEnabled));
  });
}

function toggleSound() {
  soundEnabled = !soundEnabled;
  try {
    localStorage.setItem("numlock_sound", soundEnabled ? "1" : "0");
  } catch (_) {}
  updateSoundButtons();
  if (soundEnabled) sfx.toggle();
}

function toggleTips() {
  const willOpen = el.tipsPanel.classList.contains("hidden");
  el.tipsPanel.classList.toggle("hidden", !willOpen);
  el.tipsBtn.setAttribute("aria-expanded", String(willOpen));
  el.tipsBtn.textContent = willOpen ? "Tutup Info" : "Jenis Kartu";
  sfx.toggle();
}

function closeTips() {
  el.tipsPanel.classList.add("hidden");
  el.tipsBtn.setAttribute("aria-expanded", "false");
  el.tipsBtn.textContent = "Jenis Kartu";
}

function showScreen(screen) {
  const isMenu = screen === "menu";
  el.startScreen.classList.toggle("hidden", !isMenu);
  el.gameView.classList.toggle("hidden", isMenu);
}

// ===== EFEK VISUAL =====
let pendingTimers = [];
let nextCardUid = 1;
let newlyDrawnUids = new Set();

function schedule(fn, ms) {
  const id = setTimeout(() => {
    pendingTimers = pendingTimers.filter(t => t !== id);
    fn();
  }, ms);
  pendingTimers.push(id);
  return id;
}

function clearPendingTimers() {
  pendingTimers.forEach(clearTimeout);
  pendingTimers = [];
}

function triggerAnim(node, className) {
  if (!node) return;
  node.classList.remove(className);
  void node.offsetWidth;
  node.classList.add(className);
}

function spawnFloatText(anchorEl, text, variant = "cyan", offsetX = 0) {
  if (!anchorEl) return;
  const tag = document.createElement("span");
  tag.className = `float-text ${variant}`;
  tag.textContent = text;
  if (offsetX) tag.style.marginLeft = `${offsetX}px`;
  anchorEl.appendChild(tag);
  const cleanup = () => {
    if (tag.isConnected) tag.remove();
  };
  tag.addEventListener("animationend", cleanup, { once: true });
  setTimeout(cleanup, 1000);
}

function spawnBurst(anchorEl, colors = ["#22c55e", "#86efac", "#38bdf8", "#fde68a"]) {
  if (!anchorEl) return;
  const count = 14;
  for (let i = 0; i < count; i++) {
    const p = document.createElement("span");
    p.className = "particle";
    const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.35;
    const dist = 54 + Math.random() * 58;
    p.style.setProperty("--dx", `${Math.cos(angle) * dist}px`);
    p.style.setProperty("--dy", `${Math.sin(angle) * dist}px`);
    p.style.setProperty("--rot", `${(Math.random() - 0.5) * 320}deg`);
    p.style.background = colors[i % colors.length];
    anchorEl.appendChild(p);
    const cleanup = () => {
      if (p.isConnected) p.remove();
    };
    p.addEventListener("animationend", cleanup, { once: true });
    setTimeout(cleanup, 800);
  }
}

// ===== LOGIKA UTAMA GAME =====
let state = {
  phase: "menu",
  returnPhase: "playing",
};

function shuffle(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function clampX(val) {
  const clean = Math.max(-99, Math.min(999, Math.round(val)));
  return clean === 0 ? 0 : clean;
}

function randInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function generateTarget(stage, currentX) {
  const min = Math.min(80, 10 + stage * 5);
  const max = Math.min(120, 20 + stage * 8);
  let t = currentX;
  while (t === currentX) {
    t = randInt(min, max);
  }
  return t;
}

function goToMenu() {
  clearPendingTimers();
  newlyDrawnUids.clear();
  state.phase = "menu";
  state.returnPhase = "playing";
  updateSoundButtons();
  showScreen("menu");
  el.overlay.classList.add("hidden");
  el.overlayCards.innerHTML = "";
}

function startNewRun() {
  getAudioCtx();
  sfx.start();
  closeTips();
  resetGame();
}

function requestMenu() {
  if (state.phase !== "playing" && state.phase !== "draft") return;
  const hasProgress =
    state.stage > 1 ||
    state.discardPile.length > 0 ||
    state.energy < state.maxEnergy ||
    state.hp < state.maxHp ||
    state.block > 0;

  if (!hasProgress) {
    sfx.op(false);
    goToMenu();
    return;
  }

  state.returnPhase = state.phase;
  state.phase = "confirmMenu";
  sfx.toggle();
  render();
}

function cancelMenu() {
  if (state.phase !== "confirmMenu") return;
  state.phase = state.returnPhase || "playing";
  sfx.toggle();
  render();
}

function resetGame() {
  clearPendingTimers();
  newlyDrawnUids.clear();
  state = {
    phase: "playing",
    returnPhase: "playing",
    stage: 1,
    hp: 30,
    maxHp: 30,
    maxEnergy: 3,
    energy: 3,
    block: 0,
    x: 1,
    target: 11,
    locksLeft: 1,
    enemyAtk: 5,
    masterDeck: [...STARTER_DECK],
    drawPile: [],
    hand: [],
    discardPile: [],
    draftOptions: [],
    log: "Pilih kartu untuk menyamakan X dengan TARGET.",
  };
  updateSoundButtons();
  startStage(1);
}

function startStage(stageNum) {
  clearPendingTimers();
  state.stage = stageNum;
  state.phase = "playing";
  state.block = 0;
  state.energy = state.maxEnergy;

  if (stageNum === 1) {
    state.x = 1;
    state.target = 11;
    state.locksLeft = 1;
    state.enemyAtk = 5;
  } else if (stageNum === 2) {
    state.x = 2;
    state.target = 17;
    state.locksLeft = 1;
    state.enemyAtk = 6;
  } else if (stageNum === 3) {
    state.x = 3;
    state.target = 26;
    state.locksLeft = 2;
    state.enemyAtk = 7;
  } else {
    state.x = randInt(1, 5);
    state.locksLeft = stageNum % 3 === 0 ? 2 : 1;
    state.enemyAtk = 5 + Math.floor(stageNum * 0.9);
    state.target = generateTarget(stageNum, state.x);
  }

  state.drawPile = shuffle(state.masterDeck);
  state.hand = [];
  state.discardPile = [];
  drawCards(5);
  state.log = `Gerbang ${stageNum} dimulai! Samakan X ke ${state.target}.`;
  render();
  triggerAnim(el.targetBox, "box-pop");
}

function drawCards(count) {
  for (let i = 0; i < count; i++) {
    if (state.hand.length >= 9) break;
    if (state.drawPile.length === 0) {
      if (state.discardPile.length === 0) break;
      state.drawPile = shuffle(state.discardPile);
      state.discardPile = [];
    }
    const cardId = state.drawPile.pop();
    const uid = nextCardUid++;
    state.hand.push({ uid, id: cardId });
    newlyDrawnUids.add(uid);
  }
}

function playCard(handIndex) {
  if (state.phase !== "playing") return;
  const entry = state.hand[handIndex];
  if (!entry) return;
  const cardId = entry.id;
  const card = CARDS[cardId];
  const valid = !card.canPlay || card.canPlay(state.x);
  if (state.energy < card.cost || !valid) return;

  state.hand.splice(handIndex, 1);
  state.energy -= card.cost;

  const notes = [];
  let delta = 0;

  if (card.calc) {
    const before = state.x;
    state.x = clampX(card.calc(state.x));
    delta = state.x - before;
    notes.push(`${before} → ${state.x}`);

    if (card.type === "logic") {
      sfx.logic();
      triggerAnim(el.currentBox, "box-pop-logic");
      spawnFloatText(el.currentBox, card.title, "logic");
    } else {
      sfx.op(delta >= 0);
      triggerAnim(el.currentBox, "box-pop");
      const label = card.title.startsWith("×") ? card.title : `${delta >= 0 ? "+" : ""}${delta}`;
      spawnFloatText(el.currentBox, label, delta >= 0 ? "cyan" : "bad");
    }
  }

  if (card.block) {
    state.block += card.block;
    notes.push(`Blok +${card.block}`);
    sfx.block();
    triggerAnim(el.blockBadge, "pill-block");
    spawnFloatText(el.enemyPanel, `BLOK +${card.block}`, "good");
  }

  if (card.energyGain) {
    state.energy += card.energyGain;
    notes.push(`+${card.energyGain} Energi`);
    sfx.util();
    spawnFloatText(el.enemyPanel, `+${card.energyGain}E`, "amber", -44);
  }

  if (card.draw) {
    drawCards(card.draw);
    notes.push(`Tarik ${card.draw}`);
    spawnFloatText(el.enemyPanel, `+${card.draw} KARTU`, "cyan", 48);
  }

  state.discardPile.push(cardId);
  state.log = `${card.title}: ${notes.join(", ")}`;

  if (card.calc && state.x === state.target) {
    handleLockBroken();
    return;
  }

  render();
}

function handleLockBroken() {
  state.phase = "celebrating";
  sfx.lockBreak();
  triggerAnim(el.currentBox, "box-exact");
  triggerAnim(el.targetBox, "box-exact");
  triggerAnim(el.enemyPanel, "panel-clear");
  spawnBurst(el.targetBox);

  if (state.locksLeft > 1) {
    state.log = `TEPAT! Kunci pecah! Menyiapkan target berikutnya...`;
    spawnFloatText(el.targetBox, "PECAH!", "good");
    render();

    schedule(() => {
      state.locksLeft -= 1;
      state.target = generateTarget(state.stage, state.x);
      state.energy += 1;
      drawCards(1);
      state.phase = "playing";
      state.log = `Kunci pecah! +1 Energi & tarik 1 kartu. Target baru: ${state.target}.`;
      render();
      triggerAnim(el.targetBox, "box-pop");
      spawnFloatText(el.enemyPanel, "+1E +1K", "amber");
    }, 650);
    return;
  }

  state.log = `Gerbang ${state.stage} terbuka! (+5 HP)`;
  spawnFloatText(el.targetBox, "TERBUKA!", "good");
  render();

  schedule(() => {
    state.hp = Math.min(state.maxHp, state.hp + 5);
    state.phase = "draft";
    state.draftOptions = shuffle(REWARD_POOL).slice(0, 3);
    sfx.stageClear();
    render();
  }, 700);
}

function pickReward(cardId) {
  if (cardId) {
    state.masterDeck.push(cardId);
    sfx.pick();
  } else {
    sfx.op(false);
  }
  startStage(state.stage + 1);
}

function endTurn() {
  if (state.phase !== "playing") return;
  state.phase = "attacking";

  state.discardPile.push(...state.hand.map(entry => entry.id));
  state.hand = [];

  const blocked = Math.min(state.block, state.enemyAtk);
  const dmg = Math.max(0, state.enemyAtk - state.block);
  state.hp = Math.max(0, state.hp - dmg);
  state.block = 0;

  if (dmg > 0) {
    sfx.enemyHit();
    triggerAnim(el.app, "shake-hit");
    triggerAnim(el.hpBadge, "pill-hit");
    triggerAnim(el.enemyPanel, "panel-hit");
    spawnFloatText(el.enemyPanel, `-${dmg} HP`, "bad");
  } else {
    sfx.fullBlock();
    triggerAnim(el.blockBadge, "pill-block");
    triggerAnim(el.enemyPanel, "panel-block");
    spawnFloatText(el.enemyPanel, "TERTAHAN!", "good");
  }

  if (state.hp <= 0) {
    state.log = `Tumbang di Gerbang ${state.stage}.`;
    render();
    schedule(() => {
      state.phase = "gameover";
      sfx.gameOver();
      render();
    }, 620);
    return;
  }

  state.log = `Musuh serang ${state.enemyAtk} (tertahan ${blocked}, -${dmg} HP). Giliran baru!`;
  render();

  schedule(() => {
    state.energy = state.maxEnergy;
    drawCards(5);
    state.phase = "playing";
    render();
  }, 380);
}

function buildCardElement(cardId, options = {}) {
  const card = CARDS[cardId];
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = `card ${card.type}`;

  const canPlayRule = !card.canPlay || card.canPlay(state.x);
  const canAfford = state.energy >= card.cost;
  const previewVal = card.calc ? clampX(card.calc(state.x)) : null;
  const isExact = !options.isDraft && previewVal !== null && previewVal === state.target && canPlayRule;

  if (isExact) btn.classList.add("exact");
  if (!options.isDraft && (!canAfford || !canPlayRule)) btn.disabled = true;

  if (options.isNew) {
    btn.classList.add("deal-in");
    btn.style.animationDelay = `${(options.stagger || 0) * 55}ms`;
  }

  const cost = document.createElement("span");
  cost.className = "card-cost";
  cost.textContent = `⚡ ${card.cost}`;

  const mid = document.createElement("div");
  const title = document.createElement("div");
  title.className = "card-title";
  title.textContent = card.title;
  const sub = document.createElement("div");
  sub.className = "card-sub";
  sub.textContent = card.sub;
  mid.append(title, sub);

  const foot = document.createElement("div");
  foot.className = "card-preview";
  if (options.isDraft) {
    foot.textContent = "Tambah ke dek";
  } else if (!canPlayRule) {
    foot.textContent = card.failHint;
  } else if (previewVal !== null) {
    foot.textContent = isExact ? `${state.x} → ${previewVal} (= TARGET!)` : `${state.x} → ${previewVal}`;
  } else {
    foot.textContent = card.block ? `Blok: ${state.block} → ${state.block + card.block}` : "Aksi cepat";
  }

  btn.append(cost, mid, foot);
  btn.addEventListener("click", options.onClick);
  return btn;
}

function render() {
  if (state.phase === "menu") {
    showScreen("menu");
    el.overlay.classList.add("hidden");
    return;
  }

  showScreen("game");
  el.stageBadge.textContent = `Gerbang ${state.stage}`;
  el.lockBadge.textContent = `Kunci: ${state.locksLeft}`;
  el.hpBadge.textContent = `HP ${state.hp}/${state.maxHp}`;
  el.blockBadge.textContent = `Blok ${state.block}`;
  el.enemyTitle.textContent = state.stage % 3 === 0 ? "MINI-BOSS" : "Gerbang Biasa";
  el.enemyAtk.textContent = `Serang ${state.enemyAtk}`;
  el.currentX.textContent = state.x;
  el.targetVal.textContent = state.target;
  el.log.textContent = state.log;
  el.energyBadge.textContent = `⚡ ${state.energy}/${state.maxEnergy}`;
  el.drawCount.textContent = `Tarik: ${state.drawPile.length}`;
  el.discardCount.textContent = `Buang: ${state.discardPile.length}`;
  el.deckCount.textContent = `Dek: ${state.masterDeck.length}`;
  el.endTurnBtn.disabled = state.phase !== "playing";
  el.menuBtn.disabled = state.phase === "celebrating" || state.phase === "attacking";
  el.hand.classList.toggle("locked", state.phase !== "playing");

  el.hand.innerHTML = "";
  let staggerIdx = 0;
  state.hand.forEach((entry, idx) => {
    const isNew = newlyDrawnUids.has(entry.uid);
    el.hand.appendChild(
      buildCardElement(entry.id, {
        isNew,
        stagger: isNew ? staggerIdx++ : 0,
        onClick: () => playCard(idx),
      })
    );
  });
  newlyDrawnUids.clear();

  el.overlayCards.innerHTML = "";
  el.overlaySecondary.classList.add("hidden");
  el.overlaySecondary.onclick = null;

  if (state.phase === "draft") {
    el.overlay.classList.remove("hidden");
    el.overlayTitle.textContent = `Gerbang ${state.stage} Terbuka!`;
    el.overlayDesc.textContent = "HP pulih +5. Pilih 1 kartu baru untuk masuk ke dek:";
    state.draftOptions.forEach((cardId, i) => {
      el.overlayCards.appendChild(
        buildCardElement(cardId, {
          isDraft: true,
          isNew: true,
          stagger: i,
          onClick: () => pickReward(cardId),
        })
      );
    });
    el.overlayAction.textContent = "Lewati & Lanjut";
    el.overlayAction.onclick = () => pickReward(null);
  } else if (state.phase === "gameover") {
    el.overlay.classList.remove("hidden");
    el.overlayTitle.textContent = "Permainan Berakhir";
    el.overlayDesc.textContent = `Kamu berhasil menembus hingga Gerbang ${state.stage}.`;
    el.overlayAction.textContent = "Main Lagi";
    el.overlayAction.onclick = startNewRun;
    el.overlaySecondary.textContent = "Layar Awal";
    el.overlaySecondary.classList.remove("hidden");
    el.overlaySecondary.onclick = goToMenu;
  } else if (state.phase === "confirmMenu") {
    el.overlay.classList.remove("hidden");
    el.overlayTitle.textContent = "Kembali ke Layar Awal?";
    el.overlayDesc.textContent = "Progres gerbang saat ini tidak disimpan.";
    el.overlayAction.textContent = "Lanjut Main";
    el.overlayAction.onclick = cancelMenu;
    el.overlaySecondary.textContent = "Ya, ke Menu";
    el.overlaySecondary.classList.remove("hidden");
    el.overlaySecondary.onclick = goToMenu;
  } else {
    el.overlay.classList.add("hidden");
  }
}

document.addEventListener("pointerdown", () => getAudioCtx(), { once: true, passive: true });
el.startSoundBtn.addEventListener("click", toggleSound);
el.soundBtn.addEventListener("click", toggleSound);
el.startBtn.addEventListener("click", startNewRun);
el.tipsBtn.addEventListener("click", toggleTips);
el.menuBtn.addEventListener("click", requestMenu);
el.endTurnBtn.addEventListener("click", endTurn);
goToMenu();