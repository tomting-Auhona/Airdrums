import { FilesetResolver, HandLandmarker } from "@mediapipe/tasks-vision";
import "./style.css";

const MODEL_URL =
  "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task";
const WASM_URL =
  "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.0.1/wasm";

const $ = (selector) => document.querySelector(selector);

const video = $("#webcam");
const canvas = $("#overlay");
const ctx = canvas.getContext("2d");

const emptyState = $("#emptyState");
const loadingBadge = $("#loadingBadge");

const startBtn = $("#startBtn");
const stopBtn = $("#stopBtn");

const statusEl = $("#status");
const sensitivityEl = $("#sensitivity");
const showHandsEl = $("#showHands");
const kitSelect = $("#kitSelect");

const scoreValueEl = $("#scoreValue");
const scoreLabelEl = $("#scoreLabel");
const comboCountEl = $("#comboCount");

const timeStatEl = $("#timeStat");
const timeValueEl = $("#timeValue");

const freestyleBtn = $("#freestyleBtn");
const beatRushBtn = $("#beatRushBtn");

const modeDescriptionEl = $("#modeDescription");
const gameMessageEl = $("#gameMessage");


let handLandmarker = null;
let stream = null;
let animationId = null;

let isRunning = false;
let lastVideoTime = -1;


let audioContext = null;
let noiseBuffer = null;

let selectedKit =
  kitSelect?.value || "classic";


let gameMode = "freestyle";

let totalHits = 0;
let score = 0;
let combo = 0;
let lastHitAt = 0;
let misses = 0;


let countdownActive = false;
let countdownEndAt = 0;
let lastCountdownNumber = null;


let beatRushActive = false;
let gameEndsAt = 0;

let targetPad = null;
let targetStartedAt = 0;
let targetExpiresAt = 0;


let beatIntervalMs = 600;
let nextBeatAt = 0;

let beatStep = 0;
let chartStep = 0;


const GAME_TIME = 30_000;

const TARGET_EVERY_BEATS = 2;


const KIT_LABELS = {
  classic: "Classic",
  rock: "Rock",
  electronic: "Electronic",
  lofi: "Lo-Fi"
};


const KIT_BPM = {
  classic: 100,
  rock: 112,
  electronic: 124,
  lofi: 86
};


const TARGET_PATTERNS = {

  classic: [
    "kick",
    "hihat",
    "snare",
    "hihat",

    "kick",
    "tom",
    "snare",
    "hihat"
  ],


  rock: [
    "kick",
    "snare",
    "kick",
    "tom",

    "kick",
    "snare",
    "tom",
    "hihat"
  ],


  electronic: [
    "kick",
    "hihat",
    "snare",
    "hihat",

    "kick",
    "tom",
    "snare",
    "hihat"
  ],


  lofi: [
    "kick",
    "snare",
    "hihat",
    "tom",

    "kick",
    "hihat",
    "snare",
    "tom"
  ]
};


const pads = [

  {
    id: "kick",
    label: "KICK",
    key: "a",

    x1: 0.035,
    x2: 0.245,

    y1: 0.65,
    y2: 0.94,

    flashUntil: 0
  },


  {
    id: "snare",
    label: "SNARE",
    key: "s",

    x1: 0.275,
    x2: 0.485,

    y1: 0.65,
    y2: 0.94,

    flashUntil: 0
  },


  {
    id: "tom",
    label: "TOM",
    key: "d",

    x1: 0.515,
    x2: 0.725,

    y1: 0.65,
    y2: 0.94,

    flashUntil: 0
  },


  {
    id: "hihat",
    label: "HI-HAT",
    key: "f",

    x1: 0.755,
    x2: 0.965,

    y1: 0.65,
    y2: 0.94,

    flashUntil: 0
  }

];


const handState =
  new Map();


function setStatus(message) {
  statusEl.textContent =
    message;
}


function setMode(mode) {

  if (isRunning) return;


  gameMode =
    mode;


  const freestyle =
    mode === "freestyle";


  freestyleBtn.classList.toggle(
    "selected",
    freestyle
  );


  beatRushBtn.classList.toggle(
    "selected",
    !freestyle
  );


  freestyleBtn.setAttribute(
    "aria-pressed",
    String(freestyle)
  );


  beatRushBtn.setAttribute(
    "aria-pressed",
    String(!freestyle)
  );


  scoreValueEl.textContent =
    "0";


  comboCountEl.textContent =
    "0";


  clearGameMessage();


  if (freestyle) {

    modeDescriptionEl.textContent =
      "No rules. Just move, hit the pads, and build a combo.";


    scoreLabelEl.textContent =
      "HITS";


    timeStatEl.classList.add(
      "hidden"
    );


    startBtn.textContent =
      "Start camera";

  } else {

    modeDescriptionEl.textContent =
      "Hit the glowing drums in time with the backing groove for 30 seconds.";


    scoreLabelEl.textContent =
      "SCORE";


    timeValueEl.textContent =
      "30";


    timeStatEl.classList.remove(
      "hidden"
    );


    startBtn.textContent =
      "Start Beat Rush";
  }
}


function resetStats() {

  totalHits = 0;
  score = 0;
  combo = 0;

  lastHitAt = 0;
  misses = 0;


  scoreValueEl.textContent =
    "0";


  comboCountEl.textContent =
    "0";


  if (
    gameMode ===
    "beatRush"
  ) {

    timeValueEl.textContent =
      "30";
  }
}


function lockModes(locked) {

  freestyleBtn.disabled =
    locked;


  beatRushBtn.disabled =
    locked;
}


function showGameMessage(
  text,
  type = "ready"
) {

  gameMessageEl.textContent =
    text;


  gameMessageEl.className =
    `game-message ${type}`;


  void gameMessageEl.offsetWidth;


  gameMessageEl.classList.add(
    "show"
  );
}


function clearGameMessage() {

  gameMessageEl.textContent =
    "";


  gameMessageEl.className =
    "game-message";
}


function popCombo() {

  const stat =
    comboCountEl.closest(
      ".stat"
    );


  if (!stat) return;


  stat.classList.remove(
    "combo-pop"
  );


  void stat.offsetWidth;


  stat.classList.add(
    "combo-pop"
  );
}


function syncCanvas() {

  const width =
    video.videoWidth ||
    1280;


  const height =
    video.videoHeight ||
    720;


  if (
    canvas.width !== width ||
    canvas.height !== height
  ) {

    canvas.width =
      width;


    canvas.height =
      height;
  }
}



/* =========================
   MEDIAPIPE
========================= */

async function ensureTracker() {

  if (handLandmarker) return;


  loadingBadge.classList.remove(
    "hidden"
  );


  setStatus(
    "Loading the hand-tracking model…"
  );


  const vision =
    await FilesetResolver.forVisionTasks(
      WASM_URL
    );


  const options = {

    runningMode:
      "VIDEO",

    numHands:
      2,

    minHandDetectionConfidence:
      0.55,

    minHandPresenceConfidence:
      0.5,

    minTrackingConfidence:
      0.5

  };


  try {

    handLandmarker =
      await HandLandmarker.createFromOptions(
        vision,
        {

          ...options,

          baseOptions: {

            modelAssetPath:
              MODEL_URL,

            delegate:
              "GPU"

          }

        }
      );

  } catch (error) {

    console.warn(
      "GPU unavailable; using CPU.",
      error
    );


    handLandmarker =
      await HandLandmarker.createFromOptions(
        vision,
        {

          ...options,

          baseOptions: {

            modelAssetPath:
              MODEL_URL

          }

        }
      );
  }


  loadingBadge.classList.add(
    "hidden"
  );
}



/* =========================
   AUDIO
========================= */

function ensureAudio() {

  if (!audioContext) {

    const AudioContextClass =
      window.AudioContext ||
      window.webkitAudioContext;


    audioContext =
      new AudioContextClass();


    const frames =
      Math.floor(
        audioContext.sampleRate *
        0.45
      );


    noiseBuffer =
      audioContext.createBuffer(
        1,
        frames,
        audioContext.sampleRate
      );


    const data =
      noiseBuffer.getChannelData(
        0
      );


    for (
      let i = 0;
      i < frames;
      i += 1
    ) {

      data[i] =
        Math.random() * 2 - 1;
    }
  }


  if (
    audioContext.state ===
    "suspended"
  ) {

    audioContext.resume();
  }
}


function fade(
  gain,
  now,
  peak,
  duration
) {

  gain.gain.cancelScheduledValues(
    now
  );


  gain.gain.setValueAtTime(
    0.0001,
    now
  );


  gain.gain.exponentialRampToValueAtTime(
    Math.max(
      0.0002,
      peak
    ),

    now + 0.006
  );


  gain.gain.exponentialRampToValueAtTime(
    0.0001,

    now + duration
  );
}


function tone(
  startHz,
  endHz,
  peak,
  duration,
  type = "sine"
) {

  ensureAudio();


  const now =
    audioContext.currentTime;


  const osc =
    audioContext.createOscillator();


  const gain =
    audioContext.createGain();


  osc.type =
    type;


  osc.frequency.setValueAtTime(
    startHz,
    now
  );


  osc.frequency.exponentialRampToValueAtTime(
    endHz,

    now +
    duration * 0.75
  );


  fade(
    gain,
    now,
    peak,
    duration
  );


  osc
    .connect(gain)
    .connect(
      audioContext.destination
    );


  osc.start(now);


  osc.stop(
    now +
    duration +
    0.03
  );
}


function noiseHit(
  cutoff,
  peak,
  duration,
  filterType = "highpass"
) {

  ensureAudio();


  const now =
    audioContext.currentTime;


  const source =
    audioContext.createBufferSource();


  const filter =
    audioContext.createBiquadFilter();


  const gain =
    audioContext.createGain();


  source.buffer =
    noiseBuffer;


  filter.type =
    filterType;


  filter.frequency.value =
    cutoff;


  fade(
    gain,
    now,
    peak,
    duration
  );


  source
    .connect(filter)
    .connect(gain)
    .connect(
      audioContext.destination
    );


  source.start(now);


  source.stop(
    now +
    duration +
    0.03
  );
}



/* =========================
   BACKING MUSIC
========================= */

function backingTone(
  frequency,
  duration,
  peak,
  type = "triangle",
  filterHz = 1200
) {

  ensureAudio();


  const now =
    audioContext.currentTime;


  const osc =
    audioContext.createOscillator();


  const filter =
    audioContext.createBiquadFilter();


  const gain =
    audioContext.createGain();


  osc.type =
    type;


  osc.frequency.value =
    frequency;


  filter.type =
    "lowpass";


  filter.frequency.value =
    filterHz;


  fade(
    gain,
    now,
    peak,
    duration
  );


  osc
    .connect(filter)
    .connect(gain)
    .connect(
      audioContext.destination
    );


  osc.start(now);


  osc.stop(
    now +
    duration +
    0.03
  );
}


function backingChord(
  frequencies,
  duration,
  peak,
  type = "triangle",
  filterHz = 1400
) {

  for (
    const frequency
    of frequencies
  ) {

    backingTone(
      frequency,
      duration,
      peak / frequencies.length,
      type,
      filterHz
    );
  }
}



/* =========================
   DRUM KITS
========================= */

const drumKits = {

  classic: {

    kick: () =>
      tone(
        145,
        48,
        0.9,
        0.24
      ),


    snare: () => {

      noiseHit(
        1200,
        0.5,
        0.14
      );


      tone(
        185,
        150,
        0.25,
        0.11,
        "triangle"
      );
    },


    tom: () =>
      tone(
        210,
        125,
        0.6,
        0.22
      ),


    hihat: () =>
      noiseHit(
        5500,
        0.26,
        0.075
      )
  },


  rock: {

    kick: () => {

      tone(
        125,
        42,
        0.95,
        0.3
      );


      tone(
        72,
        45,
        0.28,
        0.18
      );
    },


    snare: () => {

      noiseHit(
        900,
        0.68,
        0.18
      );


      tone(
        215,
        145,
        0.3,
        0.14,
        "triangle"
      );
    },


    tom: () =>
      tone(
        190,
        88,
        0.78,
        0.3
      ),


    hihat: () =>
      noiseHit(
        4200,
        0.38,
        0.1
      )
  },


  electronic: {

    kick: () =>
      tone(
        100,
        32,
        0.95,
        0.38
      ),


    snare: () => {

      noiseHit(
        2600,
        0.42,
        0.09
      );


      tone(
        430,
        175,
        0.2,
        0.09,
        "square"
      );
    },


    tom: () =>
      tone(
        340,
        105,
        0.6,
        0.28
      ),


    hihat: () =>
      noiseHit(
        7000,
        0.3,
        0.055
      )
  },


  lofi: {

    kick: () =>
      tone(
        105,
        48,
        0.62,
        0.3
      ),


    snare: () => {

      noiseHit(
        1800,
        0.32,
        0.18,
        "lowpass"
      );


      tone(
        155,
        120,
        0.15,
        0.14,
        "triangle"
      );
    },


    tom: () =>
      tone(
        165,
        95,
        0.42,
        0.28
      ),


    hihat: () =>
      noiseHit(
        2800,
        0.18,
        0.09
      )
  }

};


function playDrum(padId) {

  const kit =
    drumKits[selectedKit] ||
    drumKits.classic;


  kit[padId]?.();
}



/* =========================
   KIT BACKING GROOVES
========================= */

function playBackingBeat(step) {

  const phase =
    step % 4;


  /* CLASSIC */

  if (
    selectedKit ===
    "classic"
  ) {

    if (
      phase === 0
    ) {

      backingChord(
        [
          110,
          164.81,
          220
        ],

        0.28,
        0.07,
        "triangle",
        1100
      );
    }


    if (
      phase === 2
    ) {

      backingTone(
        98,
        0.2,
        0.05,
        "triangle",
        900
      );
    }


    return;
  }



  /* ROCK */

  if (
    selectedKit ===
    "rock"
  ) {

    const bassNotes = [
      82.41,
      82.41,
      98,
      73.42
    ];


    backingTone(
      bassNotes[phase],
      0.2,

      phase === 0
        ? 0.075
        : 0.055,

      "sawtooth",
      750
    );


    if (
      phase === 0 ||
      phase === 2
    ) {

      backingChord(
        [
          164.81,
          246.94
        ],

        0.14,
        0.035,
        "square",
        1000
      );
    }


    return;
  }



  /* ELECTRONIC */

  if (
    selectedKit ===
    "electronic"
  ) {

    const bassNotes = [
      110,
      110,
      146.83,
      98
    ];


    backingTone(
      bassNotes[phase],
      0.16,
      0.065,
      "sawtooth",
      1300
    );


    if (
      phase === 1 ||
      phase === 3
    ) {

      backingTone(
        440,
        0.06,
        0.02,
        "square",
        2200
      );
    }


    return;
  }



  /* LO-FI */

  const roots = [
    130.81,
    146.83,
    110,
    123.47
  ];


  backingChord(
    [
      roots[phase],

      roots[phase] *
      1.5,

      roots[phase] *
      2
    ],

    0.34,

    phase === 0
      ? 0.06
      : 0.04,

    "triangle",
    650
  );
}



/* =========================
   HIT DETECTION
========================= */

function findPad(
  x,
  y
) {

  return pads.find(
    (pad) =>

      x >= pad.x1 &&
      x <= pad.x2 &&

      y >= pad.y1 &&
      y <= pad.y2
  );
}


function registerBeatRushHit(
  pad,
  now
) {

  if (
    !targetPad ||
    pad.id !==
    targetPad.id
  ) {

    combo =
      0;


    comboCountEl.textContent =
      "0";


    showGameMessage(
      "MISS!",
      "miss"
    );


    return;
  }


  const reaction =
    now -
    targetStartedAt;


  const targetWindow =
    beatIntervalMs *
    TARGET_EVERY_BEATS;


  const perfectWindow =
    Math.min(
      550,

      targetWindow *
      0.55
    );


  combo += 1;


  const base =
    reaction <=
    perfectWindow

      ? 150

      : 100;


  const bonus =
    Math.min(
      (combo - 1) *
      10,

      100
    );


  const earned =
    base +
    bonus;


  score +=
    earned;


  scoreValueEl.textContent =
    String(score);


  comboCountEl.textContent =
    String(combo);


  popCombo();


  showGameMessage(

    `${
      base === 150

        ? "PERFECT!"

        : "GOOD!"
    } +${earned}`,

    base === 150

      ? "perfect"

      : "good"
  );


  targetPad =
    null;
}


function hitPad(
  pad,
  source = "camera"
) {

  playDrum(
    pad.id
  );


  const now =
    performance.now();


  pad.flashUntil =
    now + 150;


  if (
    gameMode ===
    "beatRush"
  ) {

    if (
      beatRushActive
    ) {

      registerBeatRushHit(
        pad,
        now
      );
    }


    return;
  }


  totalHits +=
    1;


  combo =
    now - lastHitAt < 720

      ? combo + 1

      : 1;


  lastHitAt =
    now;


  scoreValueEl.textContent =
    String(
      totalHits
    );


  comboCountEl.textContent =
    String(
      combo
    );


  popCombo();


  if (
    source ===
    "keyboard"
  ) {

    setStatus(
      `${pad.label} — ${KIT_LABELS[selectedKit]} kit keyboard test`
    );
  }
}



/* =========================
   RHYTHM TARGETS
========================= */

function chooseRhythmTarget(
  beatTime
) {

  const pattern =
    TARGET_PATTERNS[
      selectedKit
    ]

    ||

    TARGET_PATTERNS.classic;


  const padId =
    pattern[
      chartStep %
      pattern.length
    ];


  targetPad =
    pads.find(
      (pad) =>
        pad.id ===
        padId
    )

    ||

    pads[0];


  chartStep +=
    1;


  targetStartedAt =
    beatTime;


  targetExpiresAt =
    beatTime +

    beatIntervalMs *
    TARGET_EVERY_BEATS *
    0.9;
}


function missTarget() {

  misses += 1;


  combo =
    0;


  comboCountEl.textContent =
    "0";


  showGameMessage(
    "MISS!",
    "miss"
  );


  targetPad =
    null;
}



/* =========================
   BEAT RUSH
========================= */

function beginCountdown() {

  resetStats();


  countdownActive =
    true;


  beatRushActive =
    false;


  targetPad =
    null;


  countdownEndAt =
    performance.now() +
    3000;


  lastCountdownNumber =
    null;


  startBtn.disabled =
    true;


  startBtn.textContent =
    "Get ready…";


  if (
    kitSelect
  ) {

    kitSelect.disabled =
      true;
  }


  setStatus(
    `Beat Rush starts in 3 seconds — ${KIT_LABELS[selectedKit]} groove at ${KIT_BPM[selectedKit]} BPM.`
  );
}


function startBeatRush(
  now
) {

  countdownActive =
    false;


  beatRushActive =
    true;


  gameEndsAt =
    now +
    GAME_TIME;


  beatIntervalMs =
    60_000 /

    (
      KIT_BPM[selectedKit]
      ||
      100
    );


  nextBeatAt =
    now;


  beatStep =
    0;


  chartStep =
    0;


  targetPad =
    null;


  startBtn.textContent =
    "Beat Rush running";


  timeValueEl.textContent =
    "30";


  showGameMessage(
    "GO!",
    "ready"
  );


  setStatus(
    `Beat Rush — follow the ${KIT_LABELS[selectedKit]} groove and hit each glowing drum on time.`
  );
}


function endBeatRush() {

  beatRushActive =
    false;


  countdownActive =
    false;


  targetPad =
    null;


  timeValueEl.textContent =
    "0";


  showGameMessage(
    `TIME! ${score} PTS`,
    "ready"
  );


  setStatus(
    `Beat Rush finished — ${score} points, ${misses} miss${
      misses === 1
        ? ""
        : "es"
    }.`
  );


  startBtn.disabled =
    false;


  startBtn.textContent =
    "Play again";


  if (
    kitSelect
  ) {

    kitSelect.disabled =
      false;
  }
}


function updateGame(
  now
) {

  if (
    gameMode !==
    "beatRush"
  ) {

    return;
  }


  if (
    countdownActive
  ) {

    const remaining =
      countdownEndAt -
      now;


    if (
      remaining > 0
    ) {

      const number =
        Math.ceil(
          remaining /
          1000
        );


      if (
        number !==
        lastCountdownNumber
      ) {

        lastCountdownNumber =
          number;


        showGameMessage(
          String(number),
          "ready"
        );
      }


      return;
    }


    startBeatRush(
      now
    );
  }


  if (
    !beatRushActive
  ) {

    return;
  }


  const remainingMs =
    gameEndsAt -
    now;


  timeValueEl.textContent =
    String(
      Math.max(
        0,

        Math.ceil(
          remainingMs /
          1000
        )
      )
    );


  if (
    remainingMs <= 0
  ) {

    endBeatRush();


    return;
  }


  if (
    targetPad &&

    now >=
    targetExpiresAt
  ) {

    missTarget();
  }


  while (
    beatRushActive &&

    now >=
    nextBeatAt
  ) {

    const beatTime =
      nextBeatAt;


    playBackingBeat(
      beatStep
    );


    if (
      beatStep %
      TARGET_EVERY_BEATS ===
      0
    ) {

      if (
        targetPad
      ) {

        missTarget();
      }


      chooseRhythmTarget(
        beatTime
      );
    }


    beatStep +=
      1;


    nextBeatAt +=
      beatIntervalMs;
  }
}



/* =========================
   DRAW DRUMS
========================= */

function drawPads(
  now
) {

  const w =
    canvas.width;


  const h =
    canvas.height;


  const colors = {

    kick: [
      "rgba(239,68,68,.30)",
      "rgba(248,113,113,.95)",
      "rgba(239,68,68,.65)"
    ],


    snare: [
      "rgba(168,85,247,.28)",
      "rgba(192,132,252,.95)",
      "rgba(168,85,247,.65)"
    ],


    tom: [
      "rgba(59,130,246,.28)",
      "rgba(96,165,250,.95)",
      "rgba(59,130,246,.65)"
    ],


    hihat: [
      "rgba(234,179,8,.28)",
      "rgba(250,204,21,.95)",
      "rgba(234,179,8,.65)"
    ]

  };


  for (
    const pad
    of pads
  ) {

    const x =
      pad.x1 * w;


    const y =
      pad.y1 * h;


    const width =
      (
        pad.x2 -
        pad.x1
      ) * w;


    const height =
      (
        pad.y2 -
        pad.y1
      ) * h;


    const cx =
      x +
      width / 2;


    const cy =
      y +
      height / 2;


    const rx =
      width *
      0.46;


    const ry =
      height *
      0.32;


    const active =
      now <
      pad.flashUntil;


    const target =
      beatRushActive &&

      targetPad?.id ===
      pad.id;


    const [
      main,
      border,
      glow
    ] =
      colors[
        pad.id
      ];


    ctx.save();


    ctx.shadowColor =
      glow;


    ctx.shadowBlur =
      target

        ? 55

        : active
          ? 45
          : 16;


    if (
      target
    ) {

      const pulse =
        0.5 +

        Math.sin(
          now / 95
        ) * 0.5;


      ctx.beginPath();


      ctx.ellipse(

        cx,
        cy,

        rx *
        (
          1.07 +
          pulse * 0.03
        ),

        ry *
        (
          1.14 +
          pulse * 0.04
        ),

        0,
        0,
        Math.PI * 2
      );


      ctx.strokeStyle =
        `rgba(255,255,255,${
          0.6 +
          pulse * 0.35
        })`;


      ctx.lineWidth =
        Math.max(
          4,
          w * 0.003
        );


      ctx.stroke();
    }


    ctx.beginPath();


    ctx.ellipse(
      cx,
      cy,
      rx,
      ry,
      0,
      0,
      Math.PI * 2
    );


    ctx.fillStyle =
      active ||
      target

        ? border

        : main;


    ctx.fill();


    ctx.lineWidth =
      active ||
      target

        ? Math.max(
            6,
            w * 0.004
          )

        : Math.max(
            3,
            w * 0.002
          );


    ctx.strokeStyle =
      target
        ? "#fff"
        : border;


    ctx.stroke();


    ctx.beginPath();


    ctx.ellipse(

      cx,

      cy -
      ry * 0.05,

      rx * 0.8,

      ry * 0.7,

      0,
      0,
      Math.PI * 2
    );


    ctx.fillStyle =
      active ||
      target

        ? "rgba(255,255,255,.24)"

        : "rgba(5,8,15,.42)";


    ctx.fill();


    ctx.shadowBlur =
      0;


    ctx.fillStyle =
      "#fff";


    ctx.textAlign =
      "center";


    ctx.textBaseline =
      "middle";


    ctx.font =
      `900 ${Math.max(
        16,

        Math.floor(
          w * 0.017
        )
      )}px system-ui`;


    ctx.fillText(
      pad.label,
      cx,
      cy
    );


    if (
      target
    ) {

      ctx.font =
        `900 ${Math.max(
          12,

          Math.floor(
            w * 0.011
          )
        )}px system-ui`;


      ctx.fillText(
        "ON BEAT!",
        cx,

        cy -
        ry * 0.82
      );

    } else if (
      active
    ) {

      ctx.font =
        `900 ${Math.max(
          11,

          Math.floor(
            w * 0.01
          )
        )}px system-ui`;


      ctx.fillText(
        "HIT!",
        cx,

        cy -
        ry * 0.72
      );
    }


    ctx.restore();
  }
}



/* =========================
   HAND TRACKING VISUAL
========================= */

function drawHand(
  landmarks
) {

  const w =
    canvas.width;


  const h =
    canvas.height;


  const lines = [

    [0, 1],
    [1, 2],
    [2, 3],
    [3, 4],

    [0, 5],
    [5, 6],
    [6, 7],
    [7, 8],

    [5, 9],
    [9, 10],
    [10, 11],
    [11, 12],

    [9, 13],
    [13, 14],
    [14, 15],
    [15, 16],

    [13, 17],
    [17, 18],
    [18, 19],
    [19, 20],

    [0, 17]

  ];


  ctx.lineWidth =
    Math.max(
      2,
      w * 0.0025
    );


  ctx.strokeStyle =
    "rgba(165,180,252,.82)";


  for (
    const [a, b]
    of lines
  ) {

    ctx.beginPath();


    ctx.moveTo(

      (
        1 -
        landmarks[a].x
      ) * w,

      landmarks[a].y *
      h
    );


    ctx.lineTo(

      (
        1 -
        landmarks[b].x
      ) * w,

      landmarks[b].y *
      h
    );


    ctx.stroke();
  }


  landmarks.forEach(
    (
      point,
      i
    ) => {

      const x =
        (
          1 -
          point.x
        ) * w;


      const y =
        point.y *
        h;


      ctx.beginPath();


      ctx.arc(

        x,
        y,

        i === 8

          ? Math.max(
              7,
              w * 0.007
            )

          : Math.max(
              3,
              w * 0.0035
            ),

        0,
        Math.PI * 2
      );


      if (
        i === 8
      ) {

        ctx.save();


        ctx.shadowColor =
          "#fff";


        ctx.shadowBlur =
          18;


        ctx.fillStyle =
          "#fff";


        ctx.fill();


        ctx.restore();

      } else {

        ctx.fillStyle =
          "rgba(244,247,255,.86)";


        ctx.fill();
      }
    }
  );
}



/* =========================
   HAND HIT DETECTION
========================= */

function processHandHits(
  result,
  now
) {

  const sensitivity =
    Number(
      sensitivityEl.value
    );


  result.landmarks.forEach(
    (
      landmarks,
      i
    ) => {

      const tip =
        landmarks[8];


      const x =
        1 -
        tip.x;


      const y =
        tip.y;


      const handedness =

        result
          .handedness
          ?.[i]
          ?.[0]
          ?.categoryName

        ??

        result
          .handedness
          ?.[i]
          ?.[0]
          ?.displayName

        ??

        `hand-${i}`;


      const previous =

        handState.get(
          handedness
        )

        ??

        {

          y,

          time:
            now,

          cooldownUntil:
            0

        };


      const dt =
        Math.max(

          0.001,

          (
            now -
            previous.time
          ) /

          1000
        );


      const downwardSpeed =
        (
          y -
          previous.y
        ) /

        dt;


      const pad =
        findPad(
          x,
          y
        );


      const crossed =

        pad &&

        previous.y <
        pad.y1 &&

        y >=
        pad.y1 &&

        y <=
        pad.y2 &&

        downwardSpeed >=
        sensitivity;


      if (
        crossed &&

        now >=
        previous.cooldownUntil
      ) {

        hitPad(
          pad
        );


        previous.cooldownUntil =
          now + 145;
      }


      previous.y =
        y;


      previous.time =
        now;


      handState.set(
        handedness,
        previous
      );
    }
  );
}



/* =========================
   RENDER LOOP
========================= */

function renderFrame() {

  if (
    !isRunning
  ) {

    return;
  }


  syncCanvas();


  const now =
    performance.now();


  updateGame(
    now
  );


  ctx.clearRect(

    0,
    0,

    canvas.width,
    canvas.height
  );


  drawPads(
    now
  );


  if (

    video.readyState >= 2 &&

    video.currentTime !==
    lastVideoTime

  ) {

    try {

      const result =
        handLandmarker
          .detectForVideo(
            video,
            now
          );


      lastVideoTime =
        video.currentTime;


      if (
        result
          .landmarks
          ?.length
      ) {

        processHandHits(
          result,
          now
        );


        if (
          showHandsEl.checked
        ) {

          result
            .landmarks
            .forEach(
              drawHand
            );
        }


        if (

          gameMode ===
          "freestyle"

          ||

          (
            !beatRushActive &&
            !countdownActive
          )

        ) {

          setStatus(
            `${result.landmarks.length} hand${
              result.landmarks.length === 1
                ? ""
                : "s"
            } detected — ${KIT_LABELS[selectedKit]} kit.`
          );
        }


      } else if (

        gameMode ===
        "freestyle"

        ||

        (
          !beatRushActive &&
          !countdownActive
        )

      ) {

        setStatus(
          "Show your hands to the camera, then strike downward through a pad."
        );
      }


    } catch (error) {

      console.error(
        error
      );


      setStatus(
        "Tracking had a problem. Stop the camera and try again."
      );
    }
  }


  if (

    gameMode ===
    "freestyle"

    &&

    combo > 0

    &&

    now -
    lastHitAt >
    1300

  ) {

    combo =
      0;


    comboCountEl.textContent =
      "0";
  }


  animationId =
    requestAnimationFrame(
      renderFrame
    );
}



/* =========================
   CAMERA
========================= */

async function startCamera() {

  if (

    isRunning &&

    gameMode ===
    "beatRush" &&

    !beatRushActive &&

    !countdownActive

  ) {

    beginCountdown();


    return;
  }


  if (
    isRunning
  ) {

    return;
  }


  startBtn.disabled =
    true;


  loadingBadge.classList.remove(
    "hidden"
  );


  try {

    ensureAudio();


    await ensureTracker();


    stream =
      await navigator
        .mediaDevices
        .getUserMedia({

          video: {

            facingMode:
              "user",

            width: {
              ideal: 1280
            },

            height: {
              ideal: 720
            }

          },

          audio:
            false

        });


    video.srcObject =
      stream;


    await video.play();


    syncCanvas();


    emptyState.classList.add(
      "hidden"
    );


    loadingBadge.classList.add(
      "hidden"
    );


    stopBtn.disabled =
      false;


    isRunning =
      true;


    handState.clear();


    lastVideoTime =
      -1;


    lockModes(
      true
    );


    resetStats();


    if (
      gameMode ===
      "beatRush"
    ) {

      beginCountdown();

    } else {

      startBtn.textContent =
        "Camera running";


      setStatus(
        `Freestyle — ${KIT_LABELS[selectedKit]} kit. Strike downward through a pad.`
      );
    }


    renderFrame();


  } catch (error) {

    console.error(
      error
    );


    loadingBadge.classList.add(
      "hidden"
    );


    startBtn.disabled =
      false;


    if (
      error?.name ===
      "NotAllowedError"
    ) {

      setStatus(
        "Camera permission was blocked. Allow camera access and try again."
      );

    } else if (
      error?.name ===
      "NotFoundError"
    ) {

      setStatus(
        "No camera was found on this device."
      );

    } else {

      setStatus(
        "Could not start AirDrums. Try again."
      );
    }
  }
}


function stopCamera() {

  isRunning =
    false;


  countdownActive =
    false;


  beatRushActive =
    false;


  targetPad =
    null;


  if (
    animationId
  ) {

    cancelAnimationFrame(
      animationId
    );
  }


  animationId =
    null;


  if (
    stream
  ) {

    stream
      .getTracks()
      .forEach(
        (track) =>
          track.stop()
      );


    stream =
      null;
  }


  video.srcObject =
    null;


  handState.clear();


  ctx.clearRect(

    0,
    0,

    canvas.width,
    canvas.height

  );


  drawPads(
    performance.now()
  );


  emptyState.classList.remove(
    "hidden"
  );


  loadingBadge.classList.add(
    "hidden"
  );


  stopBtn.disabled =
    true;


  lockModes(
    false
  );


  resetStats();


  startBtn.disabled =
    false;


  if (
    kitSelect
  ) {

    kitSelect.disabled =
      false;
  }


  if (
    gameMode ===
    "beatRush"
  ) {

    startBtn.textContent =
      "Start Beat Rush";


    setStatus(
      `Camera is off. Beat Rush selected — ${KIT_LABELS[selectedKit]} kit.`
    );


  } else {

    startBtn.textContent =
      "Start camera";


    setStatus(
      `Camera is off. Freestyle selected — ${KIT_LABELS[selectedKit]} kit.`
    );
  }


  clearGameMessage();
}



/* =========================
   EVENTS
========================= */

freestyleBtn.addEventListener(
  "click",

  () =>
    setMode(
      "freestyle"
    )
);


beatRushBtn.addEventListener(
  "click",

  () =>
    setMode(
      "beatRush"
    )
);


startBtn.addEventListener(
  "click",
  startCamera
);


stopBtn.addEventListener(
  "click",
  stopCamera
);


kitSelect?.addEventListener(
  "change",

  () => {

    selectedKit =
      kitSelect.value
      in drumKits

        ? kitSelect.value

        : "classic";


    setStatus(
      `${KIT_LABELS[selectedKit]} drum kit selected. Beat Rush will use a ${KIT_BPM[selectedKit]} BPM backing groove.`
    );
  }
);


window.addEventListener(
  "resize",

  () => {

    if (
      video.videoWidth
    ) {

      syncCanvas();
    }
  }
);



/* =========================
   KEYBOARD TESTING
========================= */

window.addEventListener(
  "keydown",

  (event) => {

    if (
      event.repeat
    ) {

      return;
    }


    const pad =
      pads.find(
        (item) =>

          item.key ===
          event.key
            .toLowerCase()
      );


    if (
      !pad
    ) {

      return;
    }


    event.preventDefault();


    hitPad(
      pad,
      "keyboard"
    );


    if (
      !isRunning
    ) {

      ctx.clearRect(

        0,
        0,

        canvas.width,
        canvas.height
      );


      drawPads(
        performance.now()
      );


      setTimeout(
        () => {

          if (
            !isRunning
          ) {

            ctx.clearRect(

              0,
              0,

              canvas.width,
              canvas.height
            );


            drawPads(
              performance.now()
            );
          }

        },

        160
      );
    }
  }
);



/* =========================
   INITIAL SCREEN
========================= */

canvas.width =
  1280;


canvas.height =
  720;


setMode(
  "freestyle"
);


drawPads(
  performance.now()
);