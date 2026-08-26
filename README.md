# AirDrums 🥁

**AirDrums is a real-time computer-vision drumming experience that turns your hands into virtual drumsticks.** Using a webcam, MediaPipe hand tracking, Web Audio, and browser-based rhythm logic, users can strike virtual drums, switch drum kits, play along with music, and try a timed rhythm challenge — all without installing an app.

🎮 **Live app:** https://tomting-auhona.github.io/Airdrums/

## ✨ Features

- Real-time hand tracking directly in the browser.
- Tracks up to two hands using MediaPipe Hand Landmarker.
- Uses the index fingertip as a virtual drumstick.
- Detects downward striking motion instead of triggering sounds simply when a hand enters a pad.
- Four virtual drums: **Kick, Snare, Tom, and Hi-Hat**.
- Four selectable sound styles: **Classic, Rock, Electronic, and Lo-Fi**.
- Keyboard fallback using `A`, `S`, `D`, and `F`.
- Adjustable motion sensitivity.
- Optional hand-landmark visualization.
- Camera frames are processed locally in the browser.

## 🎵 Music & Rhythm

AirDrums can be used with or without music.

### Freestyle

Freestyle has no time limit. Users can play however they want while AirDrums provides an optional glowing rhythm guide.

- With a selected song, the guide follows the song's BPM and playback position.
- Without music, AirDrums creates a practice rhythm using the selected drum kit's tempo.
- The suggested pad is optional — users can ignore it and improvise freely.

### Beat Rush ⚡

Beat Rush is a 30-second rhythm challenge.

- A drum pad lights up as a target.
- Targets follow the selected song's beat grid when music is playing.
- Hits are rated **PERFECT**, **GOOD**, or **MISS**.
- Successful hits build a combo and increase the score.

## 🎧 Song Options

AirDrums currently supports:

- Built-in song playback through a visible YouTube player.
- A **My own song** option that lets users choose an audio file from their device.
- Manual BPM entry for local songs so the rhythm guide can follow the track more closely.

Local audio files remain on the user's device and are not uploaded by AirDrums.

## 🧠 How the Computer Vision Works

MediaPipe returns 21 landmarks for every detected hand. AirDrums mainly uses landmark `8`, the index fingertip.

For each video frame, AirDrums:

1. Reads the fingertip's X and Y coordinates.
2. Mirrors the X coordinate so the virtual drums match the webcam view.
3. Compares the current fingertip position with the previous frame.
4. Calculates downward fingertip speed.
5. Checks whether the fingertip crossed the top boundary of a drum pad.
6. Confirms that the movement is fast enough to count as a strike.
7. Applies a short cooldown so one movement does not trigger multiple hits.
8. Plays the selected drum sound immediately using the Web Audio API.

This makes the interaction feel more like physically striking a drum rather than simply touching an on-screen region.

## 🛠️ Tech Stack

- **JavaScript**
- **Vite**
- **MediaPipe Tasks Vision**
- **Hand Landmarker**
- **WebRTC / `getUserMedia()`**
- **HTML Canvas 2D**
- **Web Audio API**
- **YouTube IFrame Player API**
- **GitHub Actions**
- **GitHub Pages**

## 🔒 Privacy

AirDrums performs hand tracking in the browser. The project does not intentionally upload or record webcam footage.

When a user selects their own audio file, the file is loaded locally in the browser rather than uploaded to the project.

## 💻 Run Locally

Install Node.js 20 or newer, then run:

```bash
npm install
npm run dev
