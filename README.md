# Cutline

Cutline splits a video in the browser and saves the clips directly into a folder selected on the user's device. Video files are not uploaded to a server and Cutline does not keep a cloud copy.

## Run locally

Requirements: Node.js 20.19 or newer, a recent desktop Chrome or Edge browser, and enough memory and disk space for the video and clips.

```powershell
npm install
npm start
```

Open the local URL printed by Vite. Choose a video, choose a destination folder, set the clip length, and start splitting. The original source file is not changed.

Folder selection uses the browser File System Access API and requires a secure context: Vercel HTTPS or `localhost`. Other browsers may not support saving directly into a chosen folder.

## Deploy the entire app to Vercel

1. Import the GitHub repository into Vercel.
2. Set **Root Directory** to `./` (the repository root), not `client/`.
3. Use the **Other** framework preset.
4. Build command: `npm run build`.
5. Output directory: `dist`.
6. Deploy. No backend URL, storage bucket, or environment variables are required.

The root [`vercel.json`](./vercel.json) contains the build and output settings. `npm run build` bundles the plain HTML/CSS/JavaScript interface and the FFmpeg WebAssembly files into `dist/`.

## Browser limits

- The bundled FFmpeg WebAssembly build has a 2 GB input-file hard limit. Browsers and devices may fail with much smaller videos due to available memory.
- WebAssembly processing is slower than native FFmpeg. Accurate mode re-encodes and can take considerably longer.
- Fast mode copies streams without re-encoding; clip boundaries can follow keyframes instead of the exact requested second.
- The app works while the browser tab remains open. It does not send files to Vercel or any other processing service.

## Tests

```powershell
npm test
npm run build
```
