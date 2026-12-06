# PAYPILOT — Cloudflare Pages deployment

This repository is a Vite + React single-page application. Deploy it at the domain root through Cloudflare Pages' Git integration. Do not use GitHub Pages.

## Cloudflare Pages settings

When importing this GitHub repository into Cloudflare Pages, use:

| Setting | Value |
| --- | --- |
| Git repository | `caithrocky/Paypilot-` |
| Production branch | `main` |
| Framework preset | `Vite` |
| Root directory | `/` (repository root; leave blank if the UI treats blank as root) |
| Build command | `bun run build` |
| Build output directory | `dist` |

The repository includes `bun.lock`. Use Bun for dependency installation so the lockfile is respected. If the Cloudflare setup screen exposes an install command, use `bun install --frozen-lockfile`. Otherwise verify in the first build log that Cloudflare detected Bun and installed from `bun.lock`.

## Branch-safe rollout

- The current deployment-preparation work is on `deploy/cloudflare-pages`.
- Use that branch for a preview deployment if desired.
- Keep `main` as the production branch.
- Merge the preparation pull request only after the preview build and application smoke tests pass.
- Cloudflare Pages Git integration creates preview deployments for non-production branches and deploys production commits from `main`.

## Vite paths and SPA routing

- `vite.config.ts` does not override Vite's `base`, so the default `/` is used.
- The PWA manifest's `start_url` and `scope` are both `/`.
- These root paths are correct for a Cloudflare Pages site served from its hostname root.
- Do not change the base to `/Paypilot-/`; that path is only relevant to a GitHub Pages project served from a repository subpath.
- Cloudflare Pages automatically falls back to the root `index.html` for unmatched paths when there is no top-level `404.html`. This app currently has no top-level `404.html`, so no catch-all redirect is needed.
- `public/_headers` is copied into the production output and adds baseline browser security headers plus revalidation for the app shell and service worker.

## Firebase production checklist

The Firebase web configuration in `firebase-applet-config.json` is client configuration, not a server credential. Do not add service-account JSON, private keys, payment secret keys, or admin SDK credentials to the repository or frontend environment.

Before public launch:

1. Confirm the Firebase project and Firestore database are the intended production resources.
2. Add the exact Cloudflare Pages hostname (and later the custom domain) to Firebase Authentication's authorized domains.
3. Confirm the deployed Firestore rules match the reviewed `firestore.rules` file. Do not replace them with broad authenticated-user or public read/write rules.
4. Run Firestore Rules tests in the Firebase Emulator Suite, especially cross-user access, owner/admin privileges, public invoice sharing, and subscription changes.
5. Review Firebase App Check and enable it after registering the web app and testing the enforcement mode.
6. Set up backups/export and billing alerts appropriate to the Firebase project.

The repository does not currently include a verified Firebase CLI project alias. Do not run a rules deployment until the project ID and named database have been confirmed in the Firebase console.

## Payment status — not production-ready

The current billing screen uses a manual payment-reference request and owner review. There is no payment gateway checkout, server-side payment verification endpoint, signed webhook handler, or automatic renewal implementation in this repository.

Do not advertise card/M-Pesa subscription checkout as live. Do not activate a paid plan based on a browser callback or a user-submitted transaction reference alone.

A real gateway integration requires a trusted server-side endpoint (for example, a Cloudflare Pages Function/Worker), secret environment variables configured in Cloudflare, provider signature verification, idempotent webhook processing, and a server-authorized subscription update. The provider's live merchant account and settlement eligibility must also be confirmed.

## Smoke tests after first deployment

- Landing page loads at `/`.
- Refreshing the app at a nested client route returns the SPA rather than a 404.
- PWA manifest and service worker load from the site root.
- Firebase sign-in works on the exact deployed hostname.
- A verified user can create and read only their own business data.
- A public invoice share link displays only the intended public invoice fields.
- Manual payments update invoice totals consistently.
- A user cannot self-activate a paid subscription.
- No demo data is mistaken for live customer or revenue data.
- No secrets appear in built JavaScript or browser network responses.
