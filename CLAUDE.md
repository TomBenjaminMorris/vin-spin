# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

VinSpin (https://www.vinsp.in) helps musicians make spinning-vinyl animations of their cover art for social media. The repo holds two independent parts:

- `client/`: a Vite + React 18 SPA.
- `terraform/`: AWS infrastructure for hosting it (S3, CloudFront, ACM, Route53, IAM).

## Client

Run commands from `client/` (npm only; `package-lock.json` is the one lockfile):

```sh
npm install
npm run dev                         # dev server on http://localhost:3000
npm run build                       # production build into client/build, then pre-render (see below)
npx vite preview --port 4173        # serve the production build locally
npm test                            # Vitest, single run
npm run test:watch                  # Vitest, watch mode
npx vitest run -t "test name"       # one test by name
sh scripts/render-brand.sh          # regenerate favicon, app icons and og-image.png (macOS + Chrome)
```

There is no lint script.

### Search and AI discoverability

- **Pre-rendering:** `npm run build` also builds `src/entry-server.jsx` for Node and runs `scripts/prerender.js`, which renders the landing page into `build/index.html` (replacing `<!--app-html-->`) and adds JSON-LD (`WebApplication` + `FAQPage`) at `<!--app-head-->`. Most AI crawlers don't run JavaScript, so without this they'd see an empty page. `main.jsx` hydrates when the root already has content and renders from scratch otherwise (the dev server serves the bare template). Anything rendered on the landing page must give the same output on the server and in the browser: no `window`/`document` during render.
- **Copy:** the landing page shows only the hero and upload area; "How it works" and the FAQ sit in a closed `<details>` under it (`About.jsx`), so they stay in the pre-rendered HTML without cluttering the page. Their text lives in `src/content.js`; the JSON-LD FAQ is generated from it, so edit it there only. Keep claims in sync with what the app really does (shapes, lengths, formats, privacy).
- **Static files** in `public/`: `robots.txt` (allows all crawlers, points at the sitemap), `sitemap.xml` (update `lastmod` when the page changes meaningfully), `llms.txt` (plain summary for AI tools; keep it in step with `content.js`), icons and `og-image.png`. The canonical URL is `https://www.vinsp.in/`; the apex domain 301-redirects there.
- Brand image sources are in `scripts/brand/` (`icon.svg`, `og-image.html`).

**Node 16 constraint:** the shared deploy workflow builds on Node 16, so Vite is held at 4.x, Vitest at 0.34 and jsdom at 22. Do not upgrade these until that workflow moves to a newer Node. The build output folder is set to `build/` in `vite.config.js` because the workflow syncs `client/build/` to S3. `npm audit` findings in Vite, esbuild and Vitest come from this pin; they affect the dev server and test runner, not the shipped static files.

### Architecture

Everything happens in the browser; nothing is uploaded.

- `App.jsx` holds the chosen file as an object URL (revoked when replaced or removed) and handles the file picker, page-wide drag and drop, and the upload/preview switch. It also draws a CSS-blurred page backdrop from the image.
- `Player.jsx` loads the image and runs a `requestAnimationFrame` loop that draws onto a `<canvas>` sized to the chosen shape. It holds the shape and length choices (`Choices.jsx`: shape tiles and a length bar, built on real radio inputs) and runs the export. On screens 1100px and wider the preview and settings panel sit side by side and are centred on the page together; below that the panel stacks underneath. Every shape fits the same square, sized by the page height and shrunk only when the window is too narrow; the stage is exactly the frame's size, so the panel always sits a fixed gap from it (it shifts when the shape changes).
- `render.js` `drawFrame()` is the single source of the visual: blurred background, record with grooves and sheen, rotating label, sleeve. `layout()` derives every size from the canvas dimensions, so one function serves all `ASPECTS` (1:1, 4:5, 9:16, 16:9). `zoom` (`ZOOM`, 50–350%) scales the sleeve and record about the centre, and `x`/`y` (`POSITION`, ±50% of the frame) move them; each has a slider in the panel (`RangeSlider` in `Choices.jsx`, with a reset button once moved), and all apply to the export too. Artwork is centre-cropped to a square. The same canvas is both the on-screen preview and what gets recorded, so the export always matches the preview.
- A clip must hold whole turns to loop without a jump, so `rotationPeriod()` nudges the speed to fit the chosen length (target `ROTATION_MS`, 7s per turn). The preview spins at that same speed; its angle is accumulated per frame so changing speed doesn't jump.
- `video.js` records the canvas in real time with `captureStream` + `MediaRecorder`. It prefers MP4 (Chrome 126+, Safari) and falls back to WebM (Firefox), which Instagram rejects; the UI warns in that case. Recording is cancellable via an `AbortSignal`, and `Player` aborts it if the tab is hidden, because browsers stop drawing hidden tabs.
- Known limitation: `MediaRecorder` drops the first few hundred milliseconds while its encoder starts, so clips come out slightly short of whole turns and the loop point has a small jump. Fixing that needs frame-by-frame encoding (WebCodecs `VideoEncoder` plus an MP4 muxer).
- `Footer.jsx` lists the social and donation links; the SVGs live in `icons.jsx`.
- During development, Fast Refresh re-runs `App`'s cleanup and revokes the image's object URL, which can show "That image could not be read" after an edit. Reload the page; it does not happen in normal use.

jsdom has no canvas, so `src/setupTests.js` stubs `getContext` (returns `null`) and `URL.createObjectURL`. Components must tolerate a null context. `@testing-library/dom` is pinned to v9 in devDependencies so `user-event` shares React Testing Library's copy; two copies cause `act(...)` warnings.

## Infrastructure

- `terraform/main.tf` wraps the private module `git@github.com:TomBenjaminMorris/tf-modules.git//static-website` (pinned by tag `ref=static-website-v0.0.12`). Bumping that ref is how infra changes are usually made. `terraform init` needs SSH access to that repo.
- State lives in S3 bucket `tbm-tf-state-bucket`, key `vinsp.in`, region `eu-west-1`. The AWS provider is also `eu-west-1`, while CI workflows pass `eu-west-2` as their default region.
- `terraform/iam.tf` defines `github-actions-role-vinspin`, the OIDC role GitHub Actions assumes (restricted to `repo:TomBenjaminMorris/vin-spin:*`). Any new AWS service Terraform manages needs its policy added here first, or the CI apply fails.
- Providers are locked for `linux_amd64` (CI) and `darwin_amd64` only: the module's old `hashicorp/template` provider has no `darwin_arm64` build, so `terraform providers lock` must not include that platform.

### Daily summary email

`terraform/notifications.tf`: the site's `client/src/notify.js` sends a beacon (`{shape, length, format}` only) to an HTTP API route `POST /videos`. The Lambda in `terraform/lambda/video-created/index.mjs` validates it and stores it in the DynamoDB table `vinspin-videos` (keyed by UK day, expires after 30 days). Every day at 07:00 UTC an EventBridge rule runs `terraform/lambda/daily-summary/`, which reads the previous UK day plus the six before it and sends an HTML email through SES from `summary@vinsp.in` (DKIM records for vinsp.in are in Terraform). Days with no videos send nothing. The endpoint URL is hardcoded in `notify.js` (Terraform output `video_created_endpoint`); if the API is ever recreated, update it there.

- The email template is `daily-summary/email.mjs` (tables and inline styles, for email clients). Preview it with `node terraform/lambda/daily-summary/preview.mjs > preview.html`. To resend a day, invoke `vinspin-daily-summary` with `{"day": "YYYY-MM-DD"}`.
- The recipient is **not** in Terraform, because this repo is public. It lives in the SSM parameter `/vinspin/summary-recipient` (`eu-west-1`), set by hand. SES is in sandbox mode, so the recipient must also be a verified SES identity.
- The CI role's permissions for DynamoDB, SES and EventBridge are an inline policy in `iam.tf`, because the role already has 9 of the 10 managed policies allowed by default.
- Flood guard: API Gateway throttling (1 request/s, burst 5). Do not add `reserved_concurrent_executions`: the account's Lambda concurrency limit is 10 and AWS keeps 10 unreserved, so the apply fails.
- The site's privacy FAQ (`client/src/content.js`) and `llms.txt` say exactly what is recorded; keep them accurate if the payload changes.

## CI/CD

All workflows in `.github/workflows/` are thin callers of reusable workflows in `TomBenjaminMorris/github-actions-lib` (on `@master`), authenticating via the `TF_AWS_ROLE` repo variable:

- `tf-validate-and-plan.yml`: on PRs touching `terraform/**`, runs init/validate/plan and comments on the PR.
- `tf-apply-on-merge.yml`: on push to `master` touching `terraform/**`, applies.
- `build-and-deploy.yml`: on push to `master` touching `client/**`, builds the React app and deploys it to the `vinsp.in` site.

Terraform runs in CI with version 0.14.7. The `npm run deploy` script (build then `aws s3 sync` to `s3://www.vinsp.in`) is a manual alternative to the workflow.
