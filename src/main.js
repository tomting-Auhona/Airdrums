import { FilesetResolver, HandLandmarker } from "@mediapipe/tasks-vision";
import "./style.css";

const MODEL_URL =
  "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task";
const WASM_URL =
  "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.0.1/wasm";

const video = document.querySelector("#webcam");
const canvas = document.querySelector("#overlay");
const ctx = canvas.getContext("2d");
const stage = document.querySelector("#stage");
const emptyState = document.querySelector("#emptyState");
const loadingBadge = document.querySelector("#loadingBadge");
const startBtn = document.querySelector("#startBtn");
const stopBtn = document.querySelector("#stopBtn");
const statusEl = document.querySelector("#status");
const sensitivityEl = document.querySelector("#sensitivity");
const showHandsEl = document.querySelector("#showHands");
const hitCountEl = document.querySelector("#hitCount");
const comboCountEl = document.querySelector("#comboCount");

let handLandmarker = null;
let stream = null;
let animationId = null;
let isRunning = false;
let lastVideoTime = -1;
let audioContext = null;
let noiseBuffer = null;

let totalHits = 0;
let combo = 0;
let lastHitAt = 0;

// Pad locations use normalized coordinates in the MIRRORED view.
const pads = [
  { id: "kick", label: "KICK", key: "a", x1: 0.035, x2: 0.245, y1: 0.65, y2: 0.94, flashUntil: 0 },
  { id: "snare", label: "SNARE", key: "s", x1: 0.275, x2: 0.485, y1: 0.65, y2: 0.94, flashUntil: 0 },
  { id: "tom", label: "TOM", key: "d", x1: 0.515, x2: 0.725, y1: 0.65, y2: 0.94, flashUntil: 0 },
  { id: "hihat", label: "HI-HAT", key: "f", x1: 0.755, x2: 0.965, y1: 0.65, y2: 0.94, flashUntil: 0 }
];

const handState = new Map();

function setStatus(message) {
  statusEl.textContent = message;
}

function syncCanvas() {
  const width = video.videoWidth || 1280;
  const height = video.videoHeight || 720;
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
}

async function ensureTracker() {
  if (handLandmarker) return;

  loadingBadge.classList.remove("hidden");
  setStatus("Loading the hand-tracking model…");

  const vision = await FilesetResolver.forVisionTasks(WASM_URL);

  const trackerOptions = {
    runningMode: "VIDEO",
    numHands: 2,
    minHandDetectionConfidence: 0.55,
    minHandPresenceConfidence: 0.5,
    minTrackingConfidence: 0.5
  };

  try {
    handLandmarker = await HandLandmarker.createFromOptions(vision, {
      ...trackerOptions,
      baseOptions: {
        modelAssetPath: MODEL_URL,
        delegate: "GPU"
      }
    });
  } catch (gpuError) {
    console.warn("GPU tracker initialization failed; falling back to CPU.", gpuError);
    handLandmarker = await HandLandmarker.createFromOptions(vision, {
      ...trackerOptions,
      baseOptions: { modelAssetPath: MODEL_URL }
    });
  }

  loadingBadge.classList.add("hidden");
}

function ensureAudio() {
  if (!audioContext) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    audioContext = new AudioContextClass();

    const frameCount = Math.floor(audioContext.sampleRate * 0.35);
    noiseBuffer = audioContext.createBuffer(1, frameCount, audioContext.sampleRate);
    const data = noiseBuffer.getChannelData(0);

    for (let i = 0; i < frameCount; i += 1) {
      data[i] = Math.random() * 2 - 1;
    }
  }

  if (audioContext.state === "suspended") {
    audioContext.resume();
  }
}

function envelope(gainNode, start, peak, duration) {
  gainNode.gain.cancelScheduledValues(start);
  gainNode.gain.setValueAtTime(0.0001, start);
  gainNode.gain.exponentialRampToValueAtTime(peak, start + 0.006);
  gainNode.gain.exponentialRampToValueAtTime(0.0001, start + duration);
}

function playKick() {
  ensureAudio();
  const now = audioContext.currentTime;
  const osc = audioContext.createOscillator();
  const gain = audioContext.createGain();

  osc.type = "sine";
  osc.frequency.setValueAtTime(145, now);
  osc.frequency.exponentialRampToValueAtTime(48, now + 0.18);
  envelope(gain, now, 0.95, 0.24);

  osc.connect(gain).connect(audioContext.destination);
  osc.start(now);
  osc.stop(now + 0.26);
}

function playSnare() {
  ensureAudio();
  const now = audioContext.currentTime;

  const noise = audioContext.createBufferSource();
  const noiseFilter = audioContext.createBiquadFilter();
  const noiseGain = audioContext.createGain();

  noise.buffer = noiseBuffer;
  noiseFilter.type = "highpass";
  noiseFilter.frequency.value = 1200;
  envelope(noiseGain, now, 0.55, 0.14);

  noise.connect(noiseFilter).connect(noiseGain).connect(audioContext.destination);
  noise.start(now);
  noise.stop(now + 0.16);

  const osc = audioContext.createOscillator();
  const oscGain = audioContext.createGain();
  osc.type = "triangle";
  osc.frequency.value = 185;
  envelope(oscGain, now, 0.28, 0.11);

  osc.connect(oscGain).connect(audioContext.destination);
  osc.start(now);
  osc.stop(now + 0.13);
}

function playTom() {
  ensureAudio();
  const now = audioContext.currentTime;
  const osc = audioContext.createOscillator();
  const gain = audioContext.createGain();

  osc.type = "sine";
  osc.frequency.setValueAtTime(210, now);
  osc.frequency.exponentialRampToValueAtTime(125, now + 0.16);
  envelope(gain, now, 0.62, 0.22);

  osc.connect(gain).connect(audioContext.destination);
  osc.start(now);
  osc.stop(now + 0.24);
}

function playHiHat() {
  ensureAudio();
  const now = audioContext.currentTime;
  const source = audioContext.createBufferSource();
  const highpass = audioContext.createBiquadFilter();
  const gain = audioContext.createGain();

  source.buffer = noiseBuffer;
  highpass.type = "highpass";
  highpass.frequency.value = 5500;
  envelope(gain, now, 0.28, 0.075);

  source.connect(highpass).connect(gain).connect(audioContext.destination);
  source.start(now);
  source.stop(now + 0.09);
}

const sounds = {
  kick: playKick,
  snare: playSnare,
  tom: playTom,
  hihat: playHiHat
};

function hitPad(pad, source = "camera") {
  sounds[pad.id]();
  const now = performance.now();
  pad.flashUntil = now + 130;

  totalHits += 1;
  combo = now - lastHitAt < 720 ? combo + 1 : 1;
  lastHitAt = now;

  hitCountEl.textContent = String(totalHits);
  comboCountEl.textContent = String(combo);

  if (source === "keyboard") {
    setStatus(`${pad.label} — keyboard test`);
  }
}

function findPad(x, y) {
  return pads.find(
    (pad) => x >= pad.x1 && x <= pad.x2 && y >= pad.y1 && y <= pad.y2
  );
}

function drawRoundedRect(x, y, width, height, radius) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + width, y, x + width, y + height, r);
  ctx.arcTo(x + width, y + height, x, y + height, r);
  ctx.arcTo(x, y + height, x, y, r);
  ctx.arcTo(x, y, x + width, y, r);
  ctx.closePath();
}

function drawPads(now) {
  const w = canvas.width;
  const h = canvas.height;

  const padColors = {
    kick: {
      main: "rgba(239, 68, 68, 0.30)",
      border: "rgba(248, 113, 113, 0.95)",
      glow: "rgba(239, 68, 68, 0.65)"
    },

    snare: {
      main: "rgba(168, 85, 247, 0.28)",
      border: "rgba(192, 132, 252, 0.95)",
      glow: "rgba(168, 85, 247, 0.65)"
    },

    tom: {
      main: "rgba(59, 130, 246, 0.28)",
      border: "rgba(96, 165, 250, 0.95)",
      glow: "rgba(59, 130, 246, 0.65)"
    },

    hihat: {
      main: "rgba(234, 179, 8, 0.28)",
      border: "rgba(250, 204, 21, 0.95)",
      glow: "rgba(234, 179, 8, 0.65)"
    }
  };

  for (const pad of pads) {
    const x = pad.x1 * w;
    const y = pad.y1 * h;

    const width = (pad.x2 - pad.x1) * w;
    const height = (pad.y2 - pad.y1) * h;

    const centerX = x + width / 2;
    const centerY = y + height / 2;

    const active = now < pad.flashUntil;

    const colors = padColors[pad.id];

    const radiusX = width * 0.46;
    const radiusY = height * 0.32;

    /*
      OUTER GLOW
    */

    ctx.save();

    if (active) {
      ctx.shadowColor = colors.glow;
      ctx.shadowBlur = 45;
    } else {
      ctx.shadowColor = colors.glow;
      ctx.shadowBlur = 16;
    }

    /*
      DRUM BODY
    */

    ctx.beginPath();

    ctx.ellipse(
      centerX,
      centerY,
      radiusX,
      radiusY,
      0,
      0,
      Math.PI * 2
    );

    ctx.fillStyle = active
      ? colors.border
      : colors.main;

    ctx.fill();

    /*
      DRUM BORDER
    */

    ctx.lineWidth = active
      ? Math.max(6, w * 0.004)
      : Math.max(3, w * 0.002);

    ctx.strokeStyle = colors.border;

    ctx.stroke();

    /*
      INNER DRUM HEAD
    */

    ctx.beginPath();

    ctx.ellipse(
      centerX,
      centerY - radiusY * 0.05,
      radiusX * 0.80,
      radiusY * 0.70,
      0,
      0,
      Math.PI * 2
    );

    ctx.fillStyle = active
      ? "rgba(255,255,255,0.30)"
      : "rgba(5,8,15,0.42)";

    ctx.fill();

    ctx.strokeStyle = active
      ? "rgba(255,255,255,0.95)"
      : "rgba(255,255,255,0.20)";

    ctx.lineWidth = Math.max(2, w * 0.0015);

    ctx.stroke();

    /*
      LABEL
    */

    ctx.shadowBlur = 0;

    ctx.fillStyle = "#ffffff";

    ctx.font =
      `900 ${Math.max(
        16,
        Math.floor(w * 0.017)
      )}px system-ui, sans-serif`;

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    ctx.fillText(
      pad.label,
      centerX,
      centerY
    );

    /*
      SMALL "HIT" LABEL
    */

    if (active) {
      ctx.font =
        `900 ${Math.max(
          11,
          Math.floor(w * 0.010)
        )}px system-ui, sans-serif`;

      ctx.fillStyle =
        "rgba(255,255,255,0.95)";

      ctx.fillText(
        "HIT!",
        centerX,
        centerY - radiusY * 0.72
      );
    }

    ctx.restore();
  }
}

function drawHand(landmarks) {
  const w = canvas.width;
  const h = canvas.height;

  const connections = [
    [0, 1], [1, 2], [2, 3], [3, 4],
    [0, 5], [5, 6], [6, 7], [7, 8],
    [5, 9], [9, 10], [10, 11], [11, 12],
    [9, 13], [13, 14], [14, 15], [15, 16],
    [13, 17], [17, 18], [18, 19], [19, 20],
    [0, 17]
  ];

  ctx.lineWidth = Math.max(2, w * 0.0025);
  ctx.strokeStyle = "rgba(165, 180, 252, 0.82)";

  for (const [a, b] of connections) {
    const pa = landmarks[a];
    const pb = landmarks[b];
    ctx.beginPath();
    ctx.moveTo((1 - pa.x) * w, pa.y * h);
    ctx.lineTo((1 - pb.x) * w, pb.y * h);
    ctx.stroke();
  }

  for (let i = 0; i < landmarks.length; i += 1) {
    const point = landmarks[i];
    const x = (1 - point.x) * w;
    const y = point.y * h;
    ctx.beginPath();
    ctx.arc(x, y, i === 8 ? Math.max(7, w * 0.007) : Math.max(3, w * 0.0035), 0, Math.PI * 2);
    ctx.fillStyle = i === 8 ? "#ffffff" : "rgba(244, 247, 255, 0.86)";
    ctx.fill();
  }
}

function processHandHits(result, now) {
  const sensitivity = Number(sensitivityEl.value);

  for (let i = 0; i < result.landmarks.length; i += 1) {
    const landmarks = result.landmarks[i];
    const tip = landmarks[8];

    // Mirror X to match the mirrored webcam preview.
    const x = 1 - tip.x;
    const y = tip.y;

    const handedness =
      result.handedness?.[i]?.[0]?.categoryName ??
      result.handedness?.[i]?.[0]?.displayName ??
      `hand-${i}`;

    const previous = handState.get(handedness) ?? {
      y,
      time: now,
      cooldownUntil: 0
    };

    const dtSeconds = Math.max(0.001, (now - previous.time) / 1000);
    const downwardSpeed = (y - previous.y) / dtSeconds;

    const pad = findPad(x, y);
    const crossedPadTop =
      pad &&
      previous.y < pad.y1 &&
      y >= pad.y1 &&
      y <= pad.y2 &&
      downwardSpeed >= sensitivity;

    if (crossedPadTop && now >= previous.cooldownUntil) {
      hitPad(pad);
      previous.cooldownUntil = now + 145;
    }

    previous.y = y;
    previous.time = now;
    handState.set(handedness, previous);
  }
}

function renderFrame() {
  if (!isRunning) return;

  syncCanvas();
  const now = performance.now();

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  drawPads(now);

  if (video.readyState >= 2 && video.currentTime !== lastVideoTime) {
    try {
      const result = handLandmarker.detectForVideo(video, now);
      lastVideoTime = video.currentTime;

      if (result.landmarks?.length) {
        processHandHits(result, now);

        if (showHandsEl.checked) {
          for (const landmarks of result.landmarks) {
            drawHand(landmarks);
          }
        }

        setStatus(
          `${result.landmarks.length} hand${result.landmarks.length === 1 ? "" : "s"} detected — strike downward through a pad.`
        );
      } else {
        setStatus("Show your hands to the camera, then strike downward through a pad.");
      }
    } catch (error) {
      console.error(error);
      setStatus("Tracking had a problem. Try stopping and starting the camera again.");
    }
  }

  if (combo > 0 && now - lastHitAt > 1300) {
    combo = 0;
    comboCountEl.textContent = "0";
  }

  animationId = requestAnimationFrame(renderFrame);
}

async function startCamera() {
  startBtn.disabled = true;
  loadingBadge.classList.remove("hidden");

  try {
    ensureAudio();
    await ensureTracker();

    stream = await navigator.mediaDevices.getUserMedia({
      video: {
        facingMode: "user",
        width: { ideal: 1280 },
        height: { ideal: 720 }
      },
      audio: false
    });

    video.srcObject = stream;
    await video.play();

    syncCanvas();
    emptyState.classList.add("hidden");
    loadingBadge.classList.add("hidden");
    stopBtn.disabled = false;
    isRunning = true;
    handState.clear();
    lastVideoTime = -1;

    setStatus("Camera on — lift your fingertips above a pad and strike down.");
    renderFrame();
  } catch (error) {
    console.error(error);
    loadingBadge.classList.add("hidden");
    startBtn.disabled = false;

    if (error?.name === "NotAllowedError") {
      setStatus("Camera permission was blocked. Allow camera access for this site and try again.");
    } else if (error?.name === "NotFoundError") {
      setStatus("No camera was found on this device.");
    } else {
      setStatus("Could not start AirDrums. Check the console for details and try again.");
    }
  }
}

function stopCamera() {
  isRunning = false;

  if (animationId) {
    cancelAnimationFrame(animationId);
    animationId = null;
  }

  if (stream) {
    for (const track of stream.getTracks()) {
      track.stop();
    }
    stream = null;
  }

  video.srcObject = null;
  handState.clear();
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  drawPads(performance.now());

  emptyState.classList.remove("hidden");
  startBtn.disabled = false;
  stopBtn.disabled = true;
  setStatus("Camera is off. You can test sounds with A, S, D and F.");
}

startBtn.addEventListener("click", startCamera);
stopBtn.addEventListener("click", stopCamera);

window.addEventListener("resize", () => {
  if (video.videoWidth) syncCanvas();
});

window.addEventListener("keydown", (event) => {
  if (event.repeat) return;
  const key = event.key.toLowerCase();
  const pad = pads.find((item) => item.key === key);

  if (pad) {
    event.preventDefault();
    hitPad(pad, "keyboard");

    // Draw a visible flash even when the camera is off.
    if (!isRunning) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      drawPads(performance.now());
      requestAnimationFrame(() => {
        setTimeout(() => {
          if (!isRunning) {
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            drawPads(performance.now());
          }
        }, 145);
      });
    }
  }
});

// Show the virtual pads before the camera starts.
canvas.width = 1280;
canvas.height = 720;
drawPads(performance.now());
