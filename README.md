# Lumina

A local-first, Three.js lighting playground for portraits. It requires WebGL 2.

- **Portrait:** drag to rotate the subject, scroll or pinch to zoom, and choose a lens and crop. Export always saves a clean PNG from this camera.
- **Studio:** drag a rectangular light to move it. Drag the background to orbit. Scroll or pinch inside the preview to zoom the portrait and exported PNG. Outside the preview, zoom moves the Studio camera.
- **Lighting:** choose a preset, adjust individual lights, or open Color gels for two-tone combinations. Softness approximates shadow filtering. The simulator does not predict camera exposure.
- **Saved:** store a lighting setup independently of the subject and camera. Use Cmd/Ctrl+Z to undo, or add Shift to redo.
- **Subject → Import GLB:** select a self-contained, uncompressed GLB 2.0 file under 50 MB. Use a front-facing model with its face toward +Z. Imported files and saved settings stay in this browser's IndexedDB. Clearing site data removes them.

The neutral subject uses [Lee Perry-Smith's head scan](public/models/LICENSE.md) under CC BY 3.0. Open the subject picker and select **Rei Ayanami** for the rigged model or **Rei Ayanami — Longinus** for the spear pose. Both retain the model's textured face, hair and suit materials. Full body includes the entire spear at default zoom. Lumina remembers your last subject locally.

In **Portrait → Rei Ayanami → Pose**, pick a starting pose or choose **Edit Pose**. Drag hands and feet to move them, elbows and knees to steer the bend, hips to shift weight, and head or torso to turn. Drag the background to change the viewing angle. Shift-drag vertically for depth or horizontally for head and torso tilt. Focus a handle and use arrow keys for small adjustments.

**Relaxed** starts with both arms down and feet apart. The previous default is **Extended Arm**. [Compare the six reference poses](docs/rei-poses.jpg). If a saved session restores the old stance, choose **Reset Pose** to try the new default without changing the lights or camera.

Open **Pose controls** for mirroring, foot locking, rotation limits and grip. **Done** hides the handles; they never appear in PNG exports. **Save As…** keeps a copy in **My Poses** in this browser. Pilot is a seated pose without a seat or cockpit. Extreme adjustments can cause body parts to intersect.

For **Rei Ayanami — Longinus**, choose **Pose** for [six spear poses](docs/longinus-poses.jpg): Sentinel (default), Reverence, Guardian, Kneeling, Contemplation or Battle Ready. In **Edit Pose**, drag the red circle to move the spear and the diamond to rotate it. Shift-drag vertically for depth. **Ground lock** plants the lower tip while rotating. Switch the primary grip or enable **Two-handed** to adjust hand spacing. The spear may move closer when a new grip needs it. Edits beyond arm reach stop at the last reachable pose. Each Rei figure has its own saved poses.

Run `pnpm run model:rei` to regenerate both GLBs from `assets/models/Rei_White_Rigged.glb` and `assets/models/Rei_Longinus_Rigged.glb`. The generator shares duplicate PNGs within each model and keeps the original poses. Check the outputs with `pnpm run test:figure`. These are unofficial renditions. The character, costume and spear belong to their respective rights holders; the neutral scan's license does not cover them.

The [aperture mark](public/logo.svg) and [horizontal wordmark](public/wordmark.svg) are designed for dark backgrounds. The [social card](public/og-image.png) is a static 1200 × 630 PNG from [Yehez Image Studio](https://og-image-rev.yehezgun.com/) with the Lumina icon. When refreshing it, use the title and description from `rsbuild.config.ts` and the published `https://lumina.yehezgun.com/icon-512.png` as the logo.

## Setup

Install the dependencies:

```bash
pnpm install
```

## Get started

Start the dev server, and the app will be available at [http://localhost:3000](http://localhost:3000).

```bash
pnpm run dev
```

Build the app for production:

```bash
pnpm run build
```

Preview the production build locally:

```bash
pnpm run preview
```

## Offline use and verification

Serve `dist/` at the site root over HTTPS or localhost. The production build generates `sw.js` from the built assets. Visit once online and let the cache finish installing before disconnecting. Use the browser's install command or Add to Home Screen where supported.

```bash
pnpm run test
pnpm exec tsc --noEmit
pnpm run build
pnpm run test:offline
pnpm run preview --port 4028
```

With preview running, run this in a second terminal using a local Chromium executable:

```bash
BASE_URL=http://localhost:4028 OFFLINE=1 CHROME_PATH=/path/to/chromium pnpm run test:browser
```

Set `SHOTS` to an existing directory to capture the preset, Studio, and mobile screenshots.

## CI and production releases

[CI](.github/workflows/ci.yml) runs on pull requests targeting `main` and pushes to `main`. It installs locked dependencies, checks formatting and types, runs the tests, builds once, and validates the Worker configuration with a dry run. A separate Chromium job serves that build through local Wrangler and tests WebGL and offline navigation. Neither job receives Cloudflare credentials.

### One-time setup

1. In **GitHub → Settings → Environments**, create `production`. Under **Deployment branches and tags**, select **Selected branches and tags** and add only the **branch** `main`. Do not add a tag rule.
2. Create a dedicated Cloudflare API token using the **Edit Cloudflare Workers** template as a starting point. Limit it to the account hosting Lumina and the `yehezgun.com` zone. Allow Worker deployments and custom-domain management. Check that `lumina.yehezgun.com` has no conflicting DNS record or existing service.
3. Add these **environment secrets** to `production`. Replace the placeholders in GitHub only. There is no client-side `.env` file for deployment.

   | Secret | Placeholder |
   | --- | --- |
   | `CLOUDFLARE_ACCOUNT_ID` | `<YOUR_CLOUDFLARE_ACCOUNT_ID>` |
   | `CLOUDFLARE_API_TOKEN` | `<YOUR_SCOPED_WORKERS_API_TOKEN>` |

4. Keep Cloudflare Workers Builds automatic Git deployments disabled. GitHub Actions controls releases. Wrangler manages the `lumina` Worker and its custom domain, including DNS and TLS.

### Release

Open **Actions → Deploy Production → Run workflow**, select `main`, and run it. Pushes and merges only run CI. The manual workflow repeats CI, downloads the tested `dist/` from the same run, and rejects the release if `main` has moved. Start a fresh run if that happens.

After deployment, the workflow checks [lumina.yehezgun.com](https://lumina.yehezgun.com), the exact service worker from the build, the manifest, and all three models. First-time DNS or certificate provisioning can outlast the retries. A failed health check does **not** roll back the deployment. Inspect the Worker deployment history and verify the site before retrying.

### Local verification and rollback

After `pnpm run build`, run `pnpm exec wrangler deploy --dry-run` and `pnpm exec wrangler dev --local --ip 127.0.0.1 --port 8787`. In another terminal, run `node scripts/verify-site.mjs http://127.0.0.1:8787` and use the browser test above with `BASE_URL=http://127.0.0.1:8787`.

To roll back, open **Cloudflare → Workers & Pages → lumina → Deployments** and restore the last known good version. Alternatively, revert the change on `main` and start a new manual release. Installed PWAs may need an online reload to pick up the restored service worker.
