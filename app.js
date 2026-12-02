(() => {
  const TOTAL_QUESTIONS = 10;
  const STORAGE_KEY = "keisan_drill_stats_v1";

  const state = {
    mode: "add",
    style: "blank",
    level: "easy",
    soundOn: true,
    questions: [],
    currentIndex: 0,
    input: "",
    correctCount: 0,
    combo: 0,
    maxCombo: 0,
    mistakes: [],
    startTime: 0,
    timerId: null,
    locked: false,
    stats: {
      stars: 0,
      solved: 0,
      bestStreak: 0,
    },
  };

  // DOM Elements
  const screens = {
    home: document.getElementById("home-screen"),
    quiz: document.getElementById("quiz-screen"),
    result: document.getElementById("result-screen"),
  };

  const statStarsEl = document.getElementById("stat-stars");
  const statSolvedEl = document.getElementById("stat-solved");
  const statStreakEl = document.getElementById("stat-streak");
  const soundToggleBtn = document.getElementById("sound-toggle");

  const questionCounterEl = document.getElementById("question-counter");
  const comboBadgeEl = document.getElementById("combo-badge");
  const progressFillEl = document.getElementById("progress-fill");
  const timerDisplayEl = document.getElementById("timer-display");
  const problemCardEl = document.getElementById("problem-card");
  const problemEquationEl = document.getElementById("problem-equation");
  const feedbackMsgEl = document.getElementById("feedback-msg");

  const resultMedalEl = document.getElementById("result-medal");
  const resultTitleEl = document.getElementById("result-title");
  const resultScoreEl = document.getElementById("result-score");
  const resultTimeEl = document.getElementById("result-time");
  const resultStarsEl = document.getElementById("result-stars");
  const resultComboEl = document.getElementById("result-combo");
  const reviewSectionEl = document.getElementById("review-section");
  const reviewListEl = document.getElementById("review-list");

  // Audio synthesizer (works offline with zero audio files)
  let audioCtx = null;
  function getAudioCtx() {
    if (!audioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (Ctx) audioCtx = new Ctx();
    }
    if (audioCtx && audioCtx.state === "suspended") {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function playTone(freq, duration, type = "sine", delay = 0, gainVal = 0.14) {
    if (!state.soundOn) return;
    const ctx = getAudioCtx();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(gainVal, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  function playCorrectSound() {
    playTone(523.25, 0.12, "triangle", 0);
    playTone(659.25, 0.12, "triangle", 0.08);
    playTone(783.99, 0.22, "triangle", 0.16);
  }

  function playWrongSound() {
    playTone(220, 0.18, "sawtooth", 0, 0.08);
    playTone(185, 0.24, "sawtooth", 0.14, 0.08);
  }

  function playFanfare() {
    playTone(523.25, 0.14, "triangle", 0);
    playTone(659.25, 0.14, "triangle", 0.12);
    playTone(783.99, 0.14, "triangle", 0.24);
    playTone(1046.5, 0.35, "triangle", 0.36);
  }

  function loadStats() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        state.stats.stars = Number(parsed.stars) || 0;
        state.stats.solved = Number(parsed.solved) || 0;
        state.stats.bestStreak = Number(parsed.bestStreak) || 0;
        if (typeof parsed.soundOn === "boolean") {
          state.soundOn = parsed.soundOn;
        }
      }
    } catch {
      // Ignore storage errors
    }
    renderHomeStats();
  }

  function saveStats() {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          ...state.stats,
          soundOn: state.soundOn,
        })
      );
    } catch {
      // Ignore storage errors
    }
  }

  function renderHomeStats() {
    statStarsEl.textContent = state.stats.stars;
    statSolvedEl.textContent = state.stats.solved;
    statStreakEl.textContent = state.stats.bestStreak;
    soundToggleBtn.textContent = state.soundOn ? "🔊" : "🔇";
  }

  function showScreen(name) {
    Object.values(screens).forEach((el) => el.classList.remove("active"));
    screens[name].classList.add("active");
  }

  function randInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  function generateOneQuestion(mode, level, style) {
    const ops = ["add", "sub", "mul", "div"];
    const op = mode === "mix" ? ops[randInt(0, ops.length - 1)] : mode;

    let a = 0;
    let b = 0;
    let result = 0;
    let symbol = "＋";

    if (op === "add") {
      symbol = "＋";
      if (level === "easy") {
        a = randInt(1, 9);
        b = randInt(1, 9);
      } else if (level === "normal") {
        a = randInt(10, 50);
        b = randInt(1, 39);
      } else {
        a = randInt(25, 99);
        b = randInt(15, 99);
      }
      result = a + b;
    } else if (op === "sub") {
      symbol = "－";
      if (level === "easy") {
        a = randInt(2, 10);
        b = randInt(1, a);
      } else if (level === "normal") {
        a = randInt(11, 50);
        b = randInt(2, a - 1);
      } else {
        a = randInt(30, 120);
        b = randInt(12, a - 1);
      }
      result = a - b;
    } else if (op === "mul") {
      symbol = "×";
      if (level === "easy") {
        a = randInt(1, 5);
        b = randInt(1, 9);
      } else if (level === "normal") {
        a = randInt(2, 9);
        b = randInt(2, 9);
      } else {
        a = randInt(11, 29);
        b = randInt(2, 9);
      }
      result = a * b;
    } else {
      symbol = "÷";
      if (level === "easy") {
        b = randInt(2, 5);
        result = randInt(1, 9);
      } else if (level === "normal") {
        b = randInt(2, 9);
        result = randInt(2, 9);
      } else {
        b = randInt(2, 9);
        result = randInt(11, 25);
      }
      a = b * result;
    }

    const blankPos =
      style === "blank" ? (randInt(0, 1) === 0 ? "left" : "middle") : "right";

    let answer = result;
    let text = `${a} ${symbol} ${b} ＝ ？`;
    if (blankPos === "left") {
      answer = a;
      text = `？ ${symbol} ${b} ＝ ${result}`;
    } else if (blankPos === "middle") {
      answer = b;
      text = `${a} ${symbol} ？ ＝ ${result}`;
    }

    return {
      a,
      b,
      result,
      symbol,
      blankPos,
      text,
      answer,
    };
  }

  function generateSet() {
    const list = [];
    let prevText = "";
    for (let i = 0; i < TOTAL_QUESTIONS; i++) {
      let q = generateOneQuestion(state.mode, state.level, state.style);
      let guard = 0;
      while (q.text === prevText && guard < 10) {
        q = generateOneQuestion(state.mode, state.level, state.style);
        guard++;
      }
      prevText = q.text;
      list.push(q);
    }
    return list;
  }

  function formatTime(ms) {
    const totalSec = Math.floor(ms / 1000);
    const min = String(Math.floor(totalSec / 60)).padStart(2, "0");
    const sec = String(totalSec % 60).padStart(2, "0");
    return `${min}:${sec}`;
  }

  function startTimer() {
    stopTimer();
    state.startTime = Date.now();
    timerDisplayEl.textContent = "00:00";
    state.timerId = setInterval(() => {
      timerDisplayEl.textContent = formatTime(Date.now() - state.startTime);
    }, 250);
  }

  function stopTimer() {
    if (state.timerId) {
      clearInterval(state.timerId);
      state.timerId = null;
    }
  }

  function renderQuestion() {
    const q = state.questions[state.currentIndex];
    questionCounterEl.textContent = `${state.currentIndex + 1} / ${TOTAL_QUESTIONS}`;
    progressFillEl.style.width = `${(state.currentIndex / TOTAL_QUESTIONS) * 100}%`;

    if (state.combo >= 2) {
      comboBadgeEl.textContent = `🔥 ${state.combo}れんぞく！`;
      comboBadgeEl.classList.remove("hidden");
    } else {
      comboBadgeEl.classList.add("hidden");
    }

    const blankSpan = `<span id="inline-blank" class="inline-blank placeholder">？</span>`;
    if (q.blankPos === "left") {
      problemEquationEl.innerHTML = `${blankSpan} <span>${q.symbol} ${q.b} ＝ ${q.result}</span>`;
    } else if (q.blankPos === "middle") {
      problemEquationEl.innerHTML = `<span>${q.a} ${q.symbol}</span> ${blankSpan} <span>＝ ${q.result}</span>`;
    } else {
      problemEquationEl.innerHTML = `<span>${q.a} ${q.symbol} ${q.b} ＝</span> ${blankSpan}`;
    }

    state.input = "";
    renderAnswerInput();
    problemCardEl.classList.remove("correct", "wrong");
    feedbackMsgEl.textContent = "";
    state.locked = false;
  }

  function renderAnswerInput() {
    const blankEl = document.getElementById("inline-blank");
    if (!blankEl) return;
    if (state.input === "") {
      blankEl.textContent = "？";
      blankEl.classList.add("placeholder");
    } else {
      blankEl.textContent = state.input;
      blankEl.classList.remove("placeholder");
    }
  }

  function startQuiz() {
    getAudioCtx();
    state.questions = generateSet();
    state.currentIndex = 0;
    state.correctCount = 0;
    state.combo = 0;
    state.maxCombo = 0;
    state.mistakes = [];
    showScreen("quiz");
    startTimer();
    renderQuestion();
  }

  function handleKey(key) {
    if (state.locked) return;
    if (key === "clear") {
      state.input = "";
      renderAnswerInput();
      return;
    }
    if (key === "back") {
      state.input = state.input.slice(0, -1);
      renderAnswerInput();
      return;
    }
    if (key === "submit") {
      submitAnswer();
      return;
    }
    if (/^\d$/.test(key)) {
      if (state.input.length >= 4) return;
      if (state.input === "0") {
        state.input = key;
      } else {
        state.input += key;
      }
      renderAnswerInput();
    }
  }

  function submitAnswer() {
    if (state.locked || state.input === "") return;
    state.locked = true;

    const q = state.questions[state.currentIndex];
    const userVal = Number(state.input);
    const isCorrect = userVal === q.answer;

    if (isCorrect) {
      state.correctCount++;
      state.combo++;
      if (state.combo > state.maxCombo) {
        state.maxCombo = state.combo;
      }
      if (state.combo > state.stats.bestStreak) {
        state.stats.bestStreak = state.combo;
      }
      state.stats.solved++;
      problemCardEl.classList.add("correct");
      feedbackMsgEl.textContent = "⭕ せいかい！すごい！";
      playCorrectSound();
    } else {
      state.combo = 0;
      state.mistakes.push({
        text: q.text,
        userVal,
        answer: q.answer,
      });
      problemCardEl.classList.add("wrong");
      feedbackMsgEl.textContent = `❌ おしい！ こたえは ${q.answer}`;
      playWrongSound();
    }

    setTimeout(() => {
      state.currentIndex++;
      if (state.currentIndex < TOTAL_QUESTIONS) {
        renderQuestion();
      } else {
        finishQuiz();
      }
    }, isCorrect ? 650 : 1250);
  }

  function finishQuiz() {
    stopTimer();
    progressFillEl.style.width = "100%";
    const elapsed = Date.now() - state.startTime;

    let earnedStars = 1;
    let medal = "👍";
    let title = "よくがんばったね！";

    if (state.correctCount === TOTAL_QUESTIONS) {
      earnedStars = 3;
      medal = "🏆";
      title = "すごい！パーフェクト！";
    } else if (state.correctCount >= 8) {
      earnedStars = 2;
      medal = "🥇";
      title = "とってもよくできました！";
    }

    state.stats.stars += earnedStars;
    saveStats();
    renderHomeStats();

    resultMedalEl.textContent = medal;
    resultTitleEl.textContent = title;
    resultScoreEl.textContent = `${TOTAL_QUESTIONS}もんちゅう ${state.correctCount}もん せいかい！`;
    resultTimeEl.textContent = formatTime(elapsed);
    resultStarsEl.textContent = `+${earnedStars} ⭐`;
    resultComboEl.textContent = `${state.maxCombo}`;

    if (state.mistakes.length > 0) {
      reviewListEl.innerHTML = "";
      state.mistakes.forEach((m) => {
        const li = document.createElement("li");
        li.textContent = `${m.text} → こたえ: ${m.answer}（きみのこたえ: ${m.userVal}）`;
        reviewListEl.appendChild(li);
      });
      reviewSectionEl.classList.remove("hidden");
    } else {
      reviewSectionEl.classList.add("hidden");
    }

    playFanfare();
    showScreen("result");
  }

  // Event Listeners
  document.querySelectorAll(".mode-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".mode-btn").forEach((b) => b.classList.remove("selected"));
      btn.classList.add("selected");
      state.mode = btn.dataset.mode;
    });
  });

  document.querySelectorAll(".style-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".style-btn").forEach((b) => b.classList.remove("selected"));
      btn.classList.add("selected");
      state.style = btn.dataset.style;
    });
  });

  document.querySelectorAll(".level-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".level-btn").forEach((b) => b.classList.remove("selected"));
      btn.classList.add("selected");
      state.level = btn.dataset.level;
    });
  });

  soundToggleBtn.addEventListener("click", () => {
    state.soundOn = !state.soundOn;
    saveStats();
    renderHomeStats();
    if (state.soundOn) playTone(660, 0.1, "triangle");
  });

  document.getElementById("start-btn").addEventListener("click", startQuiz);
  document.getElementById("retry-btn").addEventListener("click", startQuiz);

  document.getElementById("quit-btn").addEventListener("click", () => {
    stopTimer();
    showScreen("home");
  });

  document.getElementById("home-btn").addEventListener("click", () => {
    showScreen("home");
  });

  document.querySelectorAll(".key-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      handleKey(btn.dataset.key);
    });
  });

  // Physical keyboard support for PC testing
  window.addEventListener("keydown", (e) => {
    if (!screens.quiz.classList.contains("active")) return;
    if (/^\d$/.test(e.key)) {
      handleKey(e.key);
    } else if (e.key === "Backspace") {
      handleKey("back");
    } else if (e.key === "Escape") {
      handleKey("clear");
    } else if (e.key === "Enter") {
      handleKey("submit");
    }
  });

  // Register Service Worker for offline PWA support
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("sw.js").catch(() => {});
    });
  }

  loadStats();
})();
