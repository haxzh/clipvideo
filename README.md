# Cutline

A local video splitter with a plain HTML, CSS, and JavaScript interface. Uploaded videos are processed on your computer with the FFmpeg binary included in the Node.js dependencies.

## Requirements

- Node.js 20 or newer
- Enough free disk space for the uploaded video and its clips

You do not need to install FFmpeg separately.

## Run

```powershell
npm install
npm start
```

Open [http://localhost:3000](http://localhost:3000).

The server listens on `127.0.0.1` and accepts video files up to 5 GB. Supported formats are MP4, MOV, MKV, AVI, and WebM.

The splitter includes a local source preview with resolution, codec, frame rate, and audio-track details. Quick clip lengths include 15 seconds, 30 seconds, and 1, 2, 3, or 5 minutes, alongside a custom duration. The last selected output folder is remembered in this browser.

## Splitting modes

- **Fast mode** is the default. It copies the original streams without re-encoding. Clip boundaries follow keyframes, so they may not land on the exact requested second.
- **Accurate cut** re-encodes video to H.264 and audio to AAC for boundaries close to the requested time. This takes longer.
- The last clip is shorter when the source duration is not an exact multiple of the selected clip length.

Clips are written to `output/<video-name>_<duration>min/`. The uploaded original is removed after a successful split unless **Keep original** is selected. Temporary uploads that have not been split are stored in `uploads/`.

## Tests

```powershell
npm test
```

The test creates a short sample video locally and checks metadata probing, fast and accurate segmentation, and ZIP creation.

## Project structure

```text
.
|-- .gitignore
|-- package.json
|-- package-lock.json
|-- server.js
|-- README.md
|-- public/
|   |-- index.html
|   |-- app.css
|   |-- app.js
|   |-- preview.svg
|   |-- base.css
|   `-- tokens.css
`-- test/
    `-- media.test.js
```

The `uploads/` and `output/` folders are created automatically when the server starts.
