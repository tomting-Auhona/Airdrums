# AirDrums 🥁

A real-time computer-vision drum kit controlled by your hands.

Link to the app: https://tomting-auhona.github.io/Airdrums/
## What it does

- Uses the webcam in the browser.
- Tracks up to two hands with MediaPipe Hand Landmarker.
- Uses the index fingertip as the "drumstick".
- Detects a downward strike when the fingertip crosses into a virtual pad.
- Synthesizes kick, snare, tom and hi-hat sounds using the Web Audio API.
- Includes keyboard fallback: `A`, `S`, `D`, `F`.
- Processes camera frames locally in the browser.

## Tech stack

- JavaScript
- Vite
- MediaPipe Tasks Vision
- WebRTC / `getUserMedia`
- Canvas 2D
- Web Audio API
- GitHub Pages

## Run locally

Install Node.js 20 or newer, then:

```bash
npm install
npm run dev
```

Open the local Vite address, normally:

```text
http://localhost:5173
```

Camera access works on localhost.

## How the hit detection works

MediaPipe returns 21 landmarks for each detected hand.

AirDrums uses landmark `8`, the index fingertip.

For each frame:

1. Read the fingertip X/Y coordinates.
2. Compare the current Y position to the previous frame.
3. Calculate downward speed.
4. Check whether the fingertip crossed the top edge of a drum pad.
5. Trigger a sound only if the downward speed passes the sensitivity threshold.
6. Apply a tiny cooldown to prevent one strike from firing multiple times.

This makes the gesture feel closer to actually hitting a drum instead of simply
playing a sound whenever your hand sits inside a rectangle.

## Deploy to GitHub Pages

This repository already contains a GitHub Actions deployment workflow.

The visitor will need to grant camera permission.
