# Cutline

Cutline splits long videos into consecutive clips using FFmpeg. Run it locally, or deploy the static interface to Vercel and the authenticated processing API to Render. The hosted setup sends large video parts directly from the browser to S3-compatible object storage; video bytes do not pass through Vercel.

## Run locally

Requirements: Node.js 20 or newer and enough disk space for the source video and clips. FFmpeg and FFprobe are included as Node dependencies.

```powershell
npm install
npm start
```

Open [http://localhost:3000](http://localhost:3000). Uploads up to 5 GB are stored under `uploads/`; clips are saved under `output/<video-name>_<duration>min/`. The Windows folder picker can select a different output location.

## Deploy to Vercel and Render

You need a GitHub repository, a Vercel project, a paid Render web service with a persistent disk, and an S3-compatible bucket. Cloudflare R2 is one compatible option. Create the storage bucket and an access key before deploying the Render Blueprint.

### 1. Deploy the processing service on Render

1. Push this project to GitHub and create a Render Blueprint from the repository. The included [`render.yaml`](./render.yaml) creates a Node web service and mounts its persistent disk at `/var/data`.
2. Set the Blueprint's prompted values:
   - `S3_ENDPOINT`: the bucket's S3 API endpoint, for example `https://<account-id>.r2.cloudflarestorage.com`.
   - `S3_BUCKET`, `S3_ACCESS_KEY_ID`, and `S3_SECRET_ACCESS_KEY`: your bucket name and credentials. `S3_REGION` defaults to `auto` for R2; set your bucket's region for other providers.
   - `CORS_ORIGINS`: the exact Vercel origin, for example `https://cutline.vercel.app`. Add your custom domain and any preview origins you intend to use, comma-separated.
3. Keep the generated `CUTLINE_ACCESS_KEY` secret in Render. The deployed page will ask for it; do not put it in `config.js`, source control, or a public Vercel variable.
4. Configure bucket CORS to allow browser uploads from the same exact Vercel origins. Allow `PUT`, `GET`, and `HEAD`; allow the `*` request header; expose the `ETag` response header. For example:

   ```json
   [
     {
       "AllowedOrigins": ["https://cutline.vercel.app"],
       "AllowedMethods": ["PUT", "GET", "HEAD"],
       "AllowedHeaders": ["*"],
       "ExposeHeaders": ["ETag"],
       "MaxAgeSeconds": 3600
     }
   ]
   ```

The Render disk must have room for the source and generated clips. Accurate mode re-encodes the video and can require additional space and processing time. The Render Blueprint sets a 25 GB disk; adjust it to match your expected video sizes and account plan.

### 2. Deploy the interface on Vercel

1. Import the same GitHub repository into Vercel with the repository root as the project root. [`vercel.json`](./vercel.json) publishes the `public/` directory as a static site.
2. Set the Render service URL in [`public/config.js`](./public/config.js):

   ```js
   window.CUTLINE_API_URL = 'https://your-cutline-service.onrender.com';
   ```

3. Redeploy Vercel, open the Vercel URL, and enter the Render `CUTLINE_ACCESS_KEY` in the access prompt.

The API uses exact-origin CORS checks and the shared access key. The browser requests short-lived signed links for finished clips and ZIP files. Keep the service URL public, but keep the access key and object-storage credentials private.

### Storage and runtime notes

- Upload chunks go directly to object storage in 64 MiB parts. The Render service downloads the completed source to its persistent disk for probing and FFmpeg processing.
- Configure object-storage lifecycle cleanup to abort incomplete multipart uploads after one day, so abandoned browser uploads do not accumulate.
- The source is deleted from object storage after a successful split unless **Keep original** is selected. Clip output is stored on the Render persistent disk.
- The service tracks active jobs in memory. Avoid redeploying or restarting Render during an active split; a restart clears active job state and its download links.
- Vercel is static hosting only. It does not receive or process the large video upload.
- Render's persistent disk is required: the default ephemeral filesystem does not retain clips across restarts.
- Deploy from Git; no cloud resources or credentials are created by running the app locally.

## Splitting modes

- **Fast mode** is the default. It copies the original streams without re-encoding. Clip boundaries follow keyframes and may not land on the exact requested second.
- **Accurate cut** re-encodes video to H.264 and audio to AAC for boundaries closer to the requested time.
- The final clip is shorter when the source duration is not an exact multiple of the selected clip length.

## Tests

```powershell
npm test
```

The media test generates a sample video, checks metadata probing, verifies fast and accurate segmentation, and checks ZIP creation.
