# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

VinSpin (https://www.vinsp.in) helps musicians make spinning-vinyl animations of their cover art for social media. The repo holds two independent parts:

- `client/`: a Create React App SPA (React 17, `react-scripts` 4.0.3).
- `terraform/`: AWS infrastructure for hosting it (S3, CloudFront, ACM, Route53, IAM).

## Client

Run commands from `client/`:

```sh
npm install
npm start                      # dev server
npm run build                  # production build into client/build
npm test                       # Jest in watch mode
CI=true npm test               # single run
npm test -- -t "test name"     # one test by name
```

Both `package-lock.json` and `yarn.lock` are committed. ESLint uses CRA's built-in `react-app` config; there is no separate lint script.

`react-scripts` 4 may fail on Node 17+ with an OpenSSL error; use `NODE_OPTIONS=--openssl-legacy-provider` or an older Node if so.

### Architecture

The whole app is `client/src/App.js`. It uses `react-images-uploading` to read the uploaded image into a data URL held in state, nothing is sent to a server. That data URL is set as a CSS `background-image` on three elements: a blurred full-page background, a static cover, and the vinyl disc (`.inner`). The spin is pure CSS (`@keyframes spin` in `App.css`, 7s linear loop). The footer holds inline SVG icons linking to social and donation pages.

`src/App.test.js` is the unchanged CRA boilerplate test (looks for "learn react") and fails against the current app.

## Infrastructure

- `terraform/main.tf` wraps the private module `git@github.com:TomBenjaminMorris/tf-modules.git//static-website` (pinned by tag `ref=static-website-v0.0.12`). Bumping that ref is how infra changes are usually made. `terraform init` needs SSH access to that repo.
- State lives in S3 bucket `tbm-tf-state-bucket`, key `vinsp.in`, region `eu-west-1`. The AWS provider is also `eu-west-1`, while CI workflows pass `eu-west-2` as their default region.
- `terraform/iam.tf` defines `github-actions-role-vinspin`, the OIDC role GitHub Actions assumes (restricted to `repo:TomBenjaminMorris/vin-spin:*`).

## CI/CD

All workflows in `.github/workflows/` are thin callers of reusable workflows in `TomBenjaminMorris/github-actions-lib` (on `@master`), authenticating via the `TF_AWS_ROLE` repo variable:

- `tf-validate-and-plan.yml`: on PRs touching `terraform/**`, runs init/validate/plan and comments on the PR.
- `tf-apply-on-merge.yml`: on push to `master` touching `terraform/**`, applies.
- `build-and-deploy.yml`: on push to `master` touching `client/**`, builds the React app and deploys it to the `vinsp.in` site.

Terraform runs in CI with version 0.14.7. The `npm run deploy` script (build then `aws s3 sync` to `s3://www.vinsp.in`) is a manual alternative to the workflow.
