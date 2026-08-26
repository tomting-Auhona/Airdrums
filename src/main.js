import {
  FilesetResolver,
  HandLandmarker
} from "@mediapipe/tasks-vision";

import "./style.css";

const MODEL_URL =
  "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task";

const WASM_URL =
  "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.0.1/wasm";

const $ = (selector) =>
  document.querySelector(selector);


/* =========================
   ELEMENTS
========================= */

const video =
  $("#webcam");

const canvas =
  $("#overlay");

const ctx =
  canvas.getContext("2d");


const emptyState =
  $("#emptyState");

const loadingBadge =
  $("#loadingBadge");

const startBtn =
  $("#startBtn");

const stopBtn =
  $("#stopBtn");

const statusEl =
  $("#status");

const sensitivityEl =
  $("#sensitivity");

const showHandsEl =
  $("#showHands");

const kitSelect =
  $("#kitSelect");


const songSelect =
  $("#songSelect");

const youtubeWrap =
  $("#youtubeWrap");

const youtubePlayerHost =
  $("#youtubePlayer");

const localSongControls =
  $("#localSongControls");

const localSongInput =
  $("#localSongInput");

const localBpmInput =
  $("#localBpm");

const localAudio =
  $("#localAudio");

const songStatusEl =
  $("#songStatus");


const scoreValueEl =
  $("#scoreValue");

const scoreLabelEl =
  $("#scoreLabel");

const comboCountEl =
  $("#comboCount");

const timeStatEl =
  $("#timeStat");

const timeValueEl =
  $("#timeValue");


const freestyleBtn =
  $("#freestyleBtn");

const beatRushBtn =
  $("#beatRushBtn");

const modeDescriptionEl =
  $("#modeDescription");

const gameMessageEl =
  $("#gameMessage");


/* =========================
   SONG LIBRARY
========================= */

const SONGS = {

  none: {
    title: "No music",
    source: "none",
    bpm: 120,
    beatOffset: 0
  },


  apt: {
    title: "APT.",
    artist: "ROSÉ & Bruno Mars",

    source: "youtube",

    videoId:
      "ekr2nIex040",

    bpm: 149,

    beatOffset: 0
  },


  birds: {
    title:
      "BIRDS OF A FEATHER",

    artist:
      "Billie Eilish",

    source:
      "youtube",

    videoId:
      "d5gf9dXbPi0",

    bpm: 105,

    beatOffset: 0
  },


  blinding: {
    title:
      "Blinding Lights",

    artist:
      "The Weeknd",

    source:
      "youtube",

    videoId:
      "fHI8X4OXluQ",

    bpm: 171,

    beatOffset: 0
  },


  everybody: {
    title:
      "Everybody Wants To Rule The World",

    artist:
      "Tears For Fears",

    source:
      "youtube",

    videoId:
      "znDgBy2mHbc",

    bpm: 112,

    beatOffset: 0
  },


  local: {
    title:
      "My own song",

    source:
      "local",

    bpm: 120,

    beatOffset: 0
  }

};


/* =========================
   DRUM KITS
========================= */

const KIT_LABELS = {

  classic:
    "Classic",

  rock:
    "Rock",

  electronic:
    "Electronic",

  lofi:
    "Lo-Fi"

};


const KIT_BPM = {

  classic:
    100,

  rock:
    112,

  electronic:
    124,

  lofi:
    86

};


/* =========================
   STATE
========================= */

let handLandmarker =
  null;

let stream =
  null;

let animationId =
  null;

let isRunning =
  false;

let lastVideoTime =
  -1;


let audioContext =
  null;

let noiseBuffer =
  null;


let selectedKit =
  kitSelect?.value ||
  "classic";


let selectedSongKey =
  songSelect?.value ||
  "none";


let localObjectUrl =
  null;


let youtubeApiPromise =
  null;

let youtubePlayer =
  null;

let youtubeReady =
  false;


let gameMode =
  "freestyle";


let totalHits =
  0;

let score =
  0;

let combo =
  0;

let lastHitAt =
  0;

let misses =
  0;


/* Beat Rush */

let countdownActive =
  false;

let countdownEndAt =
  0;

let lastCountdownNumber =
  null;

let beatRushActive =
  false;

let gameEndsAt =
  0;


/* Target */

let targetPad =
  null;

let targetStartedAt =
  0;

let targetExpiresAt =
  0;


/* Beat Rush sync */

let lastMusicSlot =
  null;

let fallbackBeatStartAt =
  0;

let fallbackLastSlot =
  null;


/* Freestyle sync */

let freestyleGuideSlot =
  null;

let freestyleGuideStartAt =
  0;


const GAME_TIME =
  30_000;


/*
  Beat Rush prompts every
  two musical beats.
*/

const TARGET_EVERY_BEATS =
  2;


/*
  Freestyle also changes its
  suggestion every two beats.

  There is NO score penalty.
*/

const FREESTYLE_EVERY_BEATS =
  2;


/* =========================
   DRUM PADS
========================= */

const pads = [

  {
    id: "kick",

    label:
      "KICK",

    key:
      "a",

    x1:
      0.035,

    x2:
      0.245,

    y1:
      0.65,

    y2:
      0.94,

    flashUntil:
      0
  },


  {
    id:
      "snare",

    label:
      "SNARE",

    key:
      "s",

    x1:
      0.275,

    x2:
      0.485,

    y1:
      0.65,

    y2:
      0.94,

    flashUntil:
      0
  },


  {
    id:
      "tom",

    label:
      "TOM",

    key:
      "d",

    x1:
      0.515,

    x2:
      0.725,

    y1:
      0.65,

    y2:
      0.94,

    flashUntil:
      0
  },


  {
    id:
      "hihat",

    label:
      "HI-HAT",

    key:
      "f",

    x1:
      0.755,

    x2:
      0.965,

    y1:
      0.65,

    y2:
      0.94,

    flashUntil:
      0
  }

];


/*
  This is the suggested
  drum pattern.

  It loops continuously.
*/

const targetPattern = [

  "kick",
  "hihat",

  "snare",
  "hihat",

  "kick",
  "tom",

  "snare",
  "hihat"

];


const handState =
  new Map();


/* =========================
   BASIC UI
========================= */

function setStatus(
  message
) {

  statusEl.textContent =
    message;
}


function setSongStatus(
  message
) {

  songStatusEl.textContent =
    message;
}


function setMode(
  mode
) {

  if (
    isRunning
  ) {

    return;
  }


  gameMode =
    mode;


  const freestyle =
    mode ===
    "freestyle";


  freestyleBtn
    .classList
    .toggle(
      "selected",
      freestyle
    );


  beatRushBtn
    .classList
    .toggle(
      "selected",
      !freestyle
    );


  freestyleBtn
    .setAttribute(
      "aria-pressed",
      String(
        freestyle
      )
    );


  beatRushBtn
    .setAttribute(
      "aria-pressed",
      String(
        !freestyle
      )
    );


  scoreValueEl.textContent =
    "0";


  comboCountEl.textContent =
    "0";


  clearGameMessage();


  if (
    freestyle
  ) {

    modeDescriptionEl.textContent =
      "No timer. Follow the glowing rhythm guide or ignore it and improvise freely.";


    scoreLabelEl.textContent =
      "HITS";


    timeStatEl
      .classList
      .add(
        "hidden"
      );


    startBtn.textContent =
      "Start camera";


  } else {

    modeDescriptionEl.textContent =
      "Play for 30 seconds. Hit the glowing drums in time with the selected song.";


    scoreLabelEl.textContent =
      "SCORE";


    timeValueEl.textContent =
      "30";


    timeStatEl
      .classList
      .remove(
        "hidden"
      );


    startBtn.textContent =
      "Start Beat Rush";
  }
}


function resetStats() {

  totalHits =
    0;

  score =
    0;

  combo =
    0;

  lastHitAt =
    0;

  misses =
    0;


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


function lockModes(
  locked
) {

  freestyleBtn.disabled =
    locked;


  beatRushBtn.disabled =
    locked;
}


function lockSetupControls(
  locked
) {

  kitSelect.disabled =
    locked;


  songSelect.disabled =
    locked;


  localBpmInput.disabled =
    locked;


  localSongInput.disabled =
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


  gameMessageEl
    .classList
    .add(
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
    comboCountEl
      .closest(
        ".stat"
      );


  if (
    !stat
  ) {

    return;
  }


  stat
    .classList
    .remove(
      "combo-pop"
    );


  void stat.offsetWidth;


  stat
    .classList
    .add(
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
    canvas.width !==
      width

    ||

    canvas.height !==
      height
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

  if (
    handLandmarker
  ) {

    return;
  }


  loadingBadge
    .classList
    .remove(
      "hidden"
    );


  setStatus(
    "Loading the hand-tracking model…"
  );


  const vision =
    await FilesetResolver
      .forVisionTasks(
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
      await HandLandmarker
        .createFromOptions(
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


  } catch (
    error
  ) {

    console.warn(
      "GPU unavailable; using CPU.",
      error
    );


    handLandmarker =
      await HandLandmarker
        .createFromOptions(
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


  loadingBadge
    .classList
    .add(
      "hidden"
    );
}


/* =========================
   AUDIO ENGINE
========================= */

function ensureAudio() {

  if (
    !audioContext
  ) {

    const AudioContextClass =

      window.AudioContext

      ||

      window.webkitAudioContext;


    audioContext =
      new AudioContextClass();


    const frames =
      Math.floor(

        audioContext
          .sampleRate

        *

        0.45

      );


    noiseBuffer =
      audioContext
        .createBuffer(

          1,

          frames,

          audioContext
            .sampleRate

        );


    const data =
      noiseBuffer
        .getChannelData(
          0
        );


    for (
      let i = 0;

      i < frames;

      i += 1
    ) {

      data[i] =
        Math.random() *
        2 -
        1;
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

  gain.gain
    .cancelScheduledValues(
      now
    );


  gain.gain
    .setValueAtTime(
      0.0001,
      now
    );


  gain.gain
    .exponentialRampToValueAtTime(

      Math.max(
        0.0002,
        peak
      ),

      now +
      0.006

    );


  gain.gain
    .exponentialRampToValueAtTime(

      0.0001,

      now +
      duration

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
    audioContext
      .currentTime;


  const osc =
    audioContext
      .createOscillator();


  const gain =
    audioContext
      .createGain();


  osc.type =
    type;


  osc.frequency
    .setValueAtTime(
      startHz,
      now
    );


  osc.frequency
    .exponentialRampToValueAtTime(

      endHz,

      now +
      duration *
      0.75

    );


  fade(
    gain,
    now,
    peak,
    duration
  );


  osc
    .connect(
      gain
    )
    .connect(
      audioContext
        .destination
    );


  osc.start(
    now
  );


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
    audioContext
      .currentTime;


  const source =
    audioContext
      .createBufferSource();


  const filter =
    audioContext
      .createBiquadFilter();


  const gain =
    audioContext
      .createGain();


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
    .connect(
      filter
    )
    .connect(
      gain
    )
    .connect(
      audioContext
        .destination
    );


  source.start(
    now
  );


  source.stop(

    now +
    duration +
    0.03

  );
}


/* =========================
   DRUM KIT SOUNDS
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


function playDrum(
  padId
) {

  const kit =

    drumKits[
      selectedKit
    ]

    ||

    drumKits.classic;


  kit[
    padId
  ]?.();
}


/* =========================
   YOUTUBE
========================= */

function loadYouTubeAPI() {

  if (
    window.YT?.Player
  ) {

    return Promise.resolve();
  }


  if (
    youtubeApiPromise
  ) {

    return youtubeApiPromise;
  }


  youtubeApiPromise =
    new Promise(
      (
        resolve
      ) => {

        const previousReady =
          window
            .onYouTubeIframeAPIReady;


        window
          .onYouTubeIframeAPIReady =
          () => {

            if (
              typeof previousReady ===
              "function"
            ) {

              previousReady();
            }


            resolve();
          };


        const existingScript =
          document
            .querySelector(

              'script[src="https://www.youtube.com/iframe_api"]'

            );


        if (
          !existingScript
        ) {

          const script =
            document
              .createElement(
                "script"
              );


          script.src =
            "https://www.youtube.com/iframe_api";


          script.async =
            true;


          document.head
            .appendChild(
              script
            );
        }

      }
    );


  return youtubeApiPromise;
}


async function loadYouTubeSong(
  song
) {

  youtubeWrap
    .classList
    .remove(
      "hidden"
    );


  localSongControls
    .classList
    .add(
      "hidden"
    );


  setSongStatus(
    `Loading ${song.title}…`
  );


  await loadYouTubeAPI();


  if (
    !youtubePlayer
  ) {

    youtubePlayer =
      new window.YT.Player(
        youtubePlayerHost,
        {

          width:
            "100%",

          height:
            "220",

          videoId:
            song.videoId,


          playerVars: {

            playsinline:
              1,

            rel:
              0

          },


          events: {

            onReady:
              () => {

                youtubeReady =
                  true;


                const currentSong =

                  SONGS[
                    selectedSongKey
                  ]

                  ||

                  song;


                setSongStatus(
                  `${currentSong.title} is ready. Start AirDrums when you are ready.`
                );

              },


            onError:
              () => {

                setSongStatus(
                  "This YouTube video could not be embedded. Try another song or use My own song."
                );

              }

          }

        }
      );


  } else {

    youtubePlayer
      .cueVideoById(
        song.videoId
      );


    setSongStatus(
      `${song.title} loaded.`
    );

  }
}


/* =========================
   MUSIC CONTROLS
========================= */

function pauseAllMusic() {

  if (
    youtubeReady

    &&

    youtubePlayer
      ?.pauseVideo
  ) {

    youtubePlayer
      .pauseVideo();
  }


  if (
    !localAudio.paused
  ) {

    localAudio.pause();
  }
}


function stopAllMusic() {

  if (
    youtubeReady

    &&

    youtubePlayer
      ?.stopVideo
  ) {

    youtubePlayer
      .stopVideo();
  }


  localAudio.pause();


  try {

    localAudio.currentTime =
      0;

  } catch {

    /*
      Audio may not have
      loaded yet.
    */

  }
}


function startSelectedMusic() {

  const song =

    SONGS[
      selectedSongKey
    ]

    ||

    SONGS.none;


  if (
    song.source ===
    "youtube"
  ) {

    if (
      youtubeReady

      &&

      youtubePlayer
        ?.playVideo
    ) {

      youtubePlayer
        .playVideo();


    } else {

      setSongStatus(
        "YouTube is still loading. Press play in the visible player if it does not start automatically."
      );

    }

  }


  if (
    song.source ===
    "local"
  ) {

    if (
      !localAudio.src
    ) {

      setSongStatus(
        "Choose an audio file first."
      );


      return;
    }


    localAudio
      .play()
      .catch(
        () => {

          setSongStatus(
            "Press play on the audio player once, then start AirDrums again."
          );

        }
      );

  }
}


function getSelectedBpm() {

  const song =

    SONGS[
      selectedSongKey
    ]

    ||

    SONGS.none;


  if (
    song.source ===
    "local"
  ) {

    const value =
      Number(
        localBpmInput.value
      );


    return Number.isFinite(
      value
    )

      ? Math.min(
          220,
          Math.max(
            60,
            value
          )
        )

      : 120;
  }


  if (
    song.source ===
    "youtube"
  ) {

    return song.bpm;
  }


  return (

    KIT_BPM[
      selectedKit
    ]

    ||

    100

  );
}


function getMusicTimeSeconds() {

  const song =

    SONGS[
      selectedSongKey
    ]

    ||

    SONGS.none;


  if (

    song.source ===
      "youtube"

    &&

    youtubeReady

    &&

    youtubePlayer
      ?.getCurrentTime

  ) {

    const value =
      youtubePlayer
        .getCurrentTime();


    return Number.isFinite(
      value
    )

      ? value

      : null;
  }


  if (

    song.source ===
      "local"

    &&

    localAudio.src

  ) {

    return Number.isFinite(
      localAudio.currentTime
    )

      ? localAudio.currentTime

      : null;
  }


  return null;
}


function getMusicBeatOffset() {

  return (

    SONGS[
      selectedSongKey
    ]

    ||

    SONGS.none

  ).beatOffset || 0;
}


async function handleSongChange() {

  selectedSongKey =

    songSelect.value
    in SONGS

      ? songSelect.value

      : "none";


  const song =
    SONGS[
      selectedSongKey
    ];


  pauseAllMusic();


  if (
    song.source ===
    "youtube"
  ) {

    await loadYouTubeSong(
      song
    );


    return;
  }


  youtubeWrap
    .classList
    .add(
      "hidden"
    );


  if (
    song.source ===
    "local"
  ) {

    localSongControls
      .classList
      .remove(
        "hidden"
      );


    setSongStatus(
      "Choose a local audio file and enter its BPM. The file stays on your device."
    );


    return;
  }


  localSongControls
    .classList
    .add(
      "hidden"
    );


  setSongStatus(
    "No backing song selected. Freestyle will still give you a practice rhythm."
  );
}


/* =========================
   PAD LOGIC
========================= */

function findPad(
  x,
  y
) {

  return pads.find(
    (
      pad
    ) =>

      x >=
        pad.x1

      &&

      x <=
        pad.x2

      &&

      y >=
        pad.y1

      &&

      y <=
        pad.y2

  );
}


/*
  Create a glowing target.

  intervalBeats decides how
  long the target should remain.
*/

function chooseTarget(
  slot,
  now,
  intervalBeats =
    TARGET_EVERY_BEATS
) {

  const padId =

    targetPattern[

      Math.abs(
        slot
      )

      %

      targetPattern.length

    ];


  targetPad =

    pads.find(
      (
        pad
      ) =>

        pad.id ===
        padId

    )

    ||

    pads[0];


  targetStartedAt =
    now;


  const beatMs =

    60_000

    /

    getSelectedBpm();


  targetExpiresAt =

    now

    +

    beatMs

    *

    intervalBeats

    *

    0.9;
}


function missTarget() {

  misses +=
    1;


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


function registerBeatRushHit(
  pad,
  now
) {

  if (

    !targetPad

    ||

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

    now

    -

    targetStartedAt;


  const beatMs =

    60_000

    /

    getSelectedBpm();


  const perfectWindow =

    Math.min(

      450,

      beatMs *
      0.7

    );


  combo +=
    1;


  const base =

    reaction <=
      perfectWindow

      ? 150

      : 100;


  const bonus =

    Math.min(

      (
        combo -
        1
      )

      *

      10,

      100

    );


  const earned =
    base +
    bonus;


  score +=
    earned;


  scoreValueEl.textContent =
    String(
      score
    );


  comboCountEl.textContent =
    String(
      combo
    );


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
    now +
    150;


  /*
    BEAT RUSH:
    judge the hit.
  */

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


  /*
    FREESTYLE:
    just count hits.

    The suggested glowing pad
    is optional.
  */

  totalHits +=
    1;


  combo =

    now -
    lastHitAt <
    720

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
   FREESTYLE RHYTHM GUIDE
========================= */

function updateFreestyleGuide(
  now
) {

  if (

    gameMode !==
      "freestyle"

    ||

    !isRunning

  ) {

    return;
  }


  const bpm =
    getSelectedBpm();


  const beatSeconds =

    60

    /

    bpm;


  const slotSeconds =

    beatSeconds

    *

    FREESTYLE_EVERY_BEATS;


  const musicTime =
    getMusicTimeSeconds();


  let slot;


  /*
    MUSIC SELECTED

    Follow the actual current
    playback position.
  */

  if (
    musicTime !==
    null
  ) {

    const adjusted =

      musicTime

      -

      getMusicBeatOffset();


    if (
      adjusted <
      0
    ) {

      return;
    }


    slot =
      Math.floor(

        adjusted

        /

        slotSeconds

      );


  } else {

    /*
      NO MUSIC

      Make a built-in practice
      rhythm using the selected
      drum kit's BPM.
    */

    const elapsed =

      (
        now

        -

        freestyleGuideStartAt
      )

      /

      1000;


    slot =
      Math.floor(

        elapsed

        /

        slotSeconds

      );

  }


  /*
    Only change target when
    the musical slot changes.
  */

  if (
    slot ===
    freestyleGuideSlot
  ) {

    return;
  }


  freestyleGuideSlot =
    slot;


  chooseTarget(

    slot,

    now,

    FREESTYLE_EVERY_BEATS

  );
}


/* =========================
   BEAT RUSH
========================= */

function beginCountdown() {

  resetStats();


  /*
    Beat Rush starts music
    from the beginning.
  */

  stopAllMusic();


  countdownActive =
    true;


  beatRushActive =
    false;


  targetPad =
    null;


  lastMusicSlot =
    null;


  fallbackLastSlot =
    null;


  countdownEndAt =

    performance.now()

    +

    3000;


  lastCountdownNumber =
    null;


  startBtn.disabled =
    true;


  startBtn.textContent =
    "Get ready…";


  lockSetupControls(
    true
  );


  setStatus(
    `Beat Rush starts in 3 seconds — ${getSelectedBpm()} BPM.`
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

    now

    +

    GAME_TIME;


  fallbackBeatStartAt =
    now;


  fallbackLastSlot =
    null;


  lastMusicSlot =
    null;


  targetPad =
    null;


  timeValueEl.textContent =
    "30";


  startBtn.textContent =
    "Beat Rush running";


  /*
    Song starts when GO appears.
  */

  startSelectedMusic();


  showGameMessage(
    "GO!",
    "ready"
  );


  setStatus(
    "Beat Rush — follow the song and hit the glowing drum."
  );
}


function endBeatRush() {

  beatRushActive =
    false;


  countdownActive =
    false;


  targetPad =
    null;


  pauseAllMusic();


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


  lockSetupControls(
    false
  );
}


function updateRhythmTarget(
  now
) {

  const bpm =
    getSelectedBpm();


  const beatSeconds =

    60

    /

    bpm;


  const slotSeconds =

    beatSeconds

    *

    TARGET_EVERY_BEATS;


  const musicTime =
    getMusicTimeSeconds();


  /*
    MUSIC MODE
  */

  if (
    musicTime !==
    null
  ) {

    const adjusted =

      musicTime

      -

      getMusicBeatOffset();


    if (
      adjusted <
      0
    ) {

      return;
    }


    const slot =
      Math.floor(

        adjusted

        /

        slotSeconds

      );


    if (
      slot !==
      lastMusicSlot
    ) {

      if (
        targetPad
      ) {

        missTarget();
      }


      lastMusicSlot =
        slot;


      chooseTarget(

        slot,

        now,

        TARGET_EVERY_BEATS

      );

    }


    return;
  }


  /*
    NO MUSIC

    Use internal BPM clock.
  */

  const elapsed =

    (
      now

      -

      fallbackBeatStartAt
    )

    /

    1000;


  const slot =
    Math.floor(

      elapsed

      /

      slotSeconds

    );


  if (
    slot !==
    fallbackLastSlot
  ) {

    if (
      targetPad
    ) {

      missTarget();
    }


    fallbackLastSlot =
      slot;


    chooseTarget(

      slot,

      now,

      TARGET_EVERY_BEATS

    );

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


  /*
    COUNTDOWN
  */

  if (
    countdownActive
  ) {

    const remaining =

      countdownEndAt

      -

      now;


    if (
      remaining >
      0
    ) {

      const number =
        Math.ceil(

          remaining

          /

          1000

        );


      if (
        number !==
        lastCountdownNumber
      ) {

        lastCountdownNumber =
          number;


        showGameMessage(
          String(
            number
          ),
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

    gameEndsAt

    -

    now;


  timeValueEl.textContent =

    String(

      Math.max(

        0,

        Math.ceil(

          remainingMs

          /

          1000

        )

      )

    );


  if (
    remainingMs <=
    0
  ) {

    endBeatRush();


    return;
  }


  if (

    targetPad

    &&

    now >=
      targetExpiresAt

  ) {

    missTarget();
  }


  updateRhythmTarget(
    now
  );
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
      pad.x1 *
      w;


    const y =
      pad.y1 *
      h;


    const width =

      (
        pad.x2 -
        pad.x1
      )

      *

      w;


    const height =

      (
        pad.y2 -
        pad.y1
      )

      *

      h;


    const cx =

      x

      +

      width /
      2;


    const cy =

      y

      +

      height /
      2;


    const rx =
      width *
      0.46;


    const ry =
      height *
      0.32;


    const active =

      now <
      pad.flashUntil;


    /*
      Target can now exist
      in BOTH modes.
    */

    const target =

      targetPad?.id ===
        pad.id

      &&

      (

        beatRushActive

        ||

        (

          gameMode ===
            "freestyle"

          &&

          isRunning

        )

      );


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


    /*
      Pulsing ring
    */

    if (
      target
    ) {

      const pulse =

        0.5

        +

        Math.sin(
          now /
          95
        )

        *

        0.5;


      ctx.beginPath();


      ctx.ellipse(

        cx,
        cy,


        rx *

        (
          1.07

          +

          pulse *
          0.03
        ),


        ry *

        (
          1.14

          +

          pulse *
          0.04
        ),


        0,

        0,

        Math.PI *
        2

      );


      ctx.strokeStyle =

        `rgba(255,255,255,${
          0.6 +
          pulse *
          0.35
        })`;


      ctx.lineWidth =
        Math.max(

          4,

          w *
          0.003

        );


      ctx.stroke();
    }


    /*
      Outer pad
    */

    ctx.beginPath();


    ctx.ellipse(

      cx,
      cy,

      rx,
      ry,

      0,

      0,

      Math.PI *
      2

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
            w *
            0.004
          )

        : Math.max(
            3,
            w *
            0.002
          );


    ctx.strokeStyle =

      target

        ? "#fff"

        : border;


    ctx.stroke();


    /*
      Inner drum surface
    */

    ctx.beginPath();


    ctx.ellipse(

      cx,

      cy -
      ry *
      0.05,


      rx *
      0.8,


      ry *
      0.7,


      0,

      0,

      Math.PI *
      2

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
          w *
          0.017
        )

      )}px system-ui`;


    ctx.fillText(

      pad.label,

      cx,

      cy

    );


    /*
      Prompt
    */

    if (
      target
    ) {

      ctx.font =

        `900 ${Math.max(

          12,

          Math.floor(
            w *
            0.011
          )

        )}px system-ui`;


      ctx.fillText(

        gameMode ===
          "beatRush"

          ? "ON BEAT!"

          : "TRY THIS!",


        cx,


        cy -
        ry *
        0.82

      );


    } else if (
      active
    ) {

      ctx.font =

        `900 ${Math.max(

          11,

          Math.floor(
            w *
            0.01
          )

        )}px system-ui`;


      ctx.fillText(

        "HIT!",

        cx,

        cy -
        ry *
        0.72

      );

    }


    ctx.restore();
  }
}


/* =========================
   DRAW HAND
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

      w *
      0.0025

    );


  ctx.strokeStyle =
    "rgba(165,180,252,.82)";


  for (
    const [
      a,
      b
    ]
    of lines
  ) {

    ctx.beginPath();


    ctx.moveTo(

      (
        1 -
        landmarks[a].x
      )

      *

      w,


      landmarks[a].y
      *
      h

    );


    ctx.lineTo(

      (
        1 -
        landmarks[b].x
      )

      *

      w,


      landmarks[b].y
      *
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
        )

        *

        w;


      const y =

        point.y

        *

        h;


      ctx.beginPath();


      ctx.arc(

        x,
        y,


        i === 8

          ? Math.max(
              7,
              w *
              0.007
            )

          : Math.max(
              3,
              w *
              0.0035
            ),


        0,

        Math.PI *
        2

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


  result.landmarks
    .forEach(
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

          handState
            .get(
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
            )

            /

            1000

          );


        const downwardSpeed =

          (
            y -
            previous.y
          )

          /

          dt;


        const pad =
          findPad(
            x,
            y
          );


        const crossed =

          pad

          &&

          previous.y <
          pad.y1

          &&

          y >=
          pad.y1

          &&

          y <=
          pad.y2

          &&

          downwardSpeed >=
          sensitivity;


        if (

          crossed

          &&

          now >=
          previous.cooldownUntil

        ) {

          hitPad(
            pad
          );


          previous.cooldownUntil =

            now

            +

            145;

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


  /*
    Beat Rush logic
  */

  updateGame(
    now
  );


  /*
    Freestyle guide logic
  */

  updateFreestyleGuide(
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

    video.readyState >=
      2

    &&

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
            !beatRushActive

            &&

            !countdownActive
          )

        ) {

          const song =

            SONGS[
              selectedSongKey
            ]

            ||

            SONGS.none;


          const guideText =

            song.source ===
            "none"

              ? "practice rhythm"

              : `${song.title} rhythm guide`;


          setStatus(

            `${result.landmarks.length} hand${
              result.landmarks.length === 1
                ? ""
                : "s"
            } detected — follow the ${guideText} or improvise.`

          );

        }


      } else if (

        gameMode ===
          "freestyle"

        ||

        (
          !beatRushActive

          &&

          !countdownActive
        )

      ) {

        setStatus(
          "Show your hands to the camera, then strike downward through a glowing pad."
        );

      }


    } catch (
      error
    ) {

      console.error(
        error
      );


      setStatus(
        "Tracking had a problem. Stop the camera and try again."
      );

    }
  }


  /*
    Reset freestyle combo
    after inactivity.
  */

  if (

    gameMode ===
      "freestyle"

    &&

    combo >
      0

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

  /*
    Play again while camera
    stays running.
  */

  if (

    isRunning

    &&

    gameMode ===
      "beatRush"

    &&

    !beatRushActive

    &&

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


  loadingBadge
    .classList
    .remove(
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
              ideal:
                1280
            },

            height: {
              ideal:
                720
            }

          },

          audio:
            false

        });


    video.srcObject =
      stream;


    await video.play();


    syncCanvas();


    emptyState
      .classList
      .add(
        "hidden"
      );


    loadingBadge
      .classList
      .add(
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


    lockSetupControls(
      true
    );


    resetStats();


    /*
      BEAT RUSH
    */

    if (
      gameMode ===
      "beatRush"
    ) {

      beginCountdown();


    } else {

      /*
        FREESTYLE
      */

      freestyleGuideStartAt =
        performance.now();


      freestyleGuideSlot =
        null;


      targetPad =
        null;


      startBtn.textContent =
        "Camera running";


      /*
        Freestyle starts the
        selected song immediately.
      */

      startSelectedMusic();


      const song =

        SONGS[
          selectedSongKey
        ]

        ||

        SONGS.none;


      if (
        song.source ===
        "none"
      ) {

        setStatus(

          `Freestyle practice — follow the glowing pads or improvise with the ${KIT_LABELS[selectedKit]} kit.`

        );


      } else {

        setStatus(

          `Freestyle — follow the glowing rhythm guide for ${song.title}, or improvise freely.`

        );

      }

    }


    renderFrame();


  } catch (
    error
  ) {

    console.error(
      error
    );


    loadingBadge
      .classList
      .add(
        "hidden"
      );


    startBtn.disabled =
      false;


    lockModes(
      false
    );


    lockSetupControls(
      false
    );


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


  freestyleGuideSlot =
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
        (
          track
        ) =>

          track.stop()

      );


    stream =
      null;

  }


  video.srcObject =
    null;


  handState.clear();


  stopAllMusic();


  ctx.clearRect(

    0,
    0,

    canvas.width,
    canvas.height

  );


  drawPads(
    performance.now()
  );


  emptyState
    .classList
    .remove(
      "hidden"
    );


  loadingBadge
    .classList
    .add(
      "hidden"
    );


  stopBtn.disabled =
    true;


  lockModes(
    false
  );


  lockSetupControls(
    false
  );


  resetStats();


  startBtn.disabled =
    false;


  if (
    gameMode ===
    "beatRush"
  ) {

    startBtn.textContent =
      "Start Beat Rush";


    setStatus(
      "Camera is off. Beat Rush selected."
    );


  } else {

    startBtn.textContent =
      "Start camera";


    setStatus(
      "Camera is off. Freestyle selected."
    );

  }


  clearGameMessage();

}


/* =========================
   EVENTS
========================= */

freestyleBtn
  .addEventListener(

    "click",

    () =>
      setMode(
        "freestyle"
      )

  );


beatRushBtn
  .addEventListener(

    "click",

    () =>
      setMode(
        "beatRush"
      )

  );


startBtn
  .addEventListener(

    "click",

    startCamera

  );


stopBtn
  .addEventListener(

    "click",

    stopCamera

  );


kitSelect
  .addEventListener(

    "change",

    () => {

      selectedKit =

        kitSelect.value
        in drumKits

          ? kitSelect.value

          : "classic";


      setStatus(
        `${KIT_LABELS[selectedKit]} drum kit selected.`
      );

    }

  );


songSelect
  .addEventListener(

    "change",

    handleSongChange

  );


/* =========================
   LOCAL SONG
========================= */

localSongInput
  .addEventListener(

    "change",

    () => {

      const file =
        localSongInput
          .files
          ?.[0];


      if (
        !file
      ) {

        return;
      }


      if (
        localObjectUrl
      ) {

        URL.revokeObjectURL(
          localObjectUrl
        );

      }


      localObjectUrl =
        URL.createObjectURL(
          file
        );


      localAudio.src =
        localObjectUrl;


      localAudio.load();


      setSongStatus(

        `${file.name} loaded locally. Enter the song BPM for better rhythm-guide timing.`

      );

    }

  );


localBpmInput
  .addEventListener(

    "change",

    () => {

      const bpm =
        getSelectedBpm();


      localBpmInput.value =
        String(
          bpm
        );


      setSongStatus(
        `Local song timing set to ${bpm} BPM.`
      );

    }

  );


/* =========================
   WINDOW EVENTS
========================= */

window
  .addEventListener(

    "resize",

    () => {

      if (
        video.videoWidth
      ) {

        syncCanvas();

      }

    }

  );


window
  .addEventListener(

    "beforeunload",

    () => {

      if (
        localObjectUrl
      ) {

        URL.revokeObjectURL(
          localObjectUrl
        );

      }

    }

  );


/* =========================
   KEYBOARD TESTING
========================= */

window
  .addEventListener(

    "keydown",

    (
      event
    ) => {

      if (
        event.repeat
      ) {

        return;
      }


      /*
        Don't trigger drums
        while typing/selecting.
      */

      if (

        [
          "INPUT",
          "SELECT",
          "TEXTAREA"
        ]
          .includes(

            document
              .activeElement
              ?.tagName

          )

      ) {

        return;
      }


      const pad =
        pads.find(
          (
            item
          ) =>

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


      /*
        Show pad flash even if
        camera isn't running.
      */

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
   INITIALIZE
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


handleSongChange();