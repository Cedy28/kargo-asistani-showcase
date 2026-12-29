# Security Policy

## Scope

This repository hosts only the static, zero-dependency browser demo for **Kargo Asistanı**:

- `index.html`, `styles.css`, `app.js`
- `assets/`
- `tests/showcaseLogic.test.mjs`
- Static hosting config (`_headers`, `.assetsignore`, `robots.txt`, `.nojekyll`)

The production application source code (`src/`, `android/`, `cloud-worker/`) is maintained privately.

## Reporting a Vulnerability

Please **do not** open a public GitHub issue for security reports.

Use GitHub **Private Vulnerability Reporting** (**Security** tab → **Report a vulnerability**) on this repository so details can be triaged privately before disclosure.

## Security Baseline (Public Demo)

- No runtime dependencies, build step, backend API, or analytics/tracking scripts.
- All user-typed values (address cleaner test input, custom delivery notes, preview form) are rendered via `textContent` rather than templated `innerHTML`.
- Sample data in the demo uses `*`-masked placeholders only.
- `_headers` enforces a strict Content Security Policy (`script-src 'self'`, `connect-src 'none'`, `object-src 'none'`, `frame-ancestors 'none'`), `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, and `Strict-Transport-Security` when served on Cloudflare Workers.
