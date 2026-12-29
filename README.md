# Kargo Asistanı

**English** | [Türkçe](README.tr.md)

[![CI](https://github.com/Cedy28/kargo-asistani-showcase/actions/workflows/ci.yml/badge.svg)](https://github.com/Cedy28/kargo-asistani-showcase/actions/workflows/ci.yml)
[![Status: Active Development](https://img.shields.io/badge/status-active%20development-0071e3)](https://github.com/Cedy28/kargo-asistani-showcase)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

**Live Demo:** https://kargo-asistani-showcase.cedy28.workers.dev

Multi-stop field delivery application for Android (Capacitor 8) and Web PWA. Replaces manual address entry from printed slips with Gemini Vision OCR, a 6-provider Turkish address verification gate, Nearest Neighbor + 2-Opt + OSRM routing, and offline-first Cloudflare D1 shift sync.

**This project is under active development.** The production codebase is private due to daily field usage; this public repository contains the standalone browser demo, its unit tests, and this technical summary.

## Contents

| Path | Description |
| --- | --- |
| `index.html`, `styles.css`, `app.js` | Zero-dependency static demo (2-Opt route solver, Turkish address cleaner, door-number matcher, simulated offline queue ↔ admin preview, ROI calculator). Uses `*`-masked sample data only. |
| `tests/showcaseLogic.test.mjs` | Node.js test suite covering the demo's core logic (including negative XSS input test). |
| `_headers`, `.assetsignore`, `robots.txt`, `.nojekyll` | Static hosting config (CSP, HSTS, `X-Frame-Options`, `nosniff`, asset caching, and `.git`/repo-meta exclusion for Cloudflare; Jekyll bypass for GitHub Pages). |
| `assets/` | App icon, OG preview (`og-preview.png`), and mobile/admin screenshots. |
| `.github/workflows/ci.yml` | Least-privilege, SHA-pinned CI running the demo unit tests on Node.js 22. |
| `SECURITY.md`, `.gitignore` | Vulnerability reporting policy and repo hygiene rules. |
| `LICENSE` | MIT License covering the public demo files above. |

Not included in this repository: production source (`src/core/`, `src/server/`, `src/ui/`), native Android project (`android/`), Cloudflare Worker/D1 backend (`cloud-worker/`), production CI/CD workflows (APK build & Cloudflare Worker deploy), and address benchmark datasets.

## Quick Start

**Requirements:** Any modern browser to open the demo. **Node.js 20+** only to run tests or `npx serve`. No API keys or build step required.

```bash
git clone https://github.com/Cedy28/kargo-asistani-showcase.git
cd kargo-asistani-showcase

# Run demo locally
npx serve .

# Run core logic tests (6/6 passing)
node --test tests/showcaseLogic.test.mjs
```

## Architecture (Production System)

```mermaid
flowchart LR
  subgraph Client["Android APK (Capacitor 8) / Web PWA"]
    UI["Modular UI + Leaflet Map\n(offline vector fallback)"]
    Core["Shared TS Core (esbuild)\nparser, cleaner, 2-Opt, keyVault"]
    Native["OcrForegroundService.java\n(dataSync + WebView keep-alive)"]
    Queue["localStorage + SW cache\n(30-shift offline queue)"]
  end

  subgraph External["OCR, Geocoding & Routing"]
    Gemini["Gemini Vision OCR\n(temp=0, 12-page cooldown)"]
    Geo["Yandex -> Google -> TomTom ->\nArcGIS -> Photon -> Nominatim"]
    OSRM["OSRM\n(first 25 stops)"]
  end

  subgraph Cloud["Sync & Admin"]
    Worker["Cloudflare Worker\n(PIN / ADMIN_PASSWORD)"]
    D1[("Cloudflare D1")]
  end

  UI --> Core
  UI --> Native
  UI --> Queue
  Core --> Gemini
  Core --> Geo
  Core --> OSRM
  Queue -- "6s debounced sync" --> Worker
  Worker --> D1
```

An optional local Node.js server (`src/server/`) provides OCR proxying, geocoding, and an SSRF-allowlisted short-link resolver for map URLs.

## Key Technical Decisions

| Decision | Alternative | Rationale |
| --- | --- | --- |
| Modular vanilla UI + `esbuild`-bundled TS core | React / Next.js | Lower startup/hydration overhead on entry-level Android phones; single shared TypeScript core between browser and Node.js. |
| 6-provider geocoding cascade (Yandex first) | Google Maps only | Better street/door coverage in Turkey at lower API cost, guarded by strict outer door-number equality and admin-level district checks. |
| Capacitor 8 + native Java `ForegroundService` | Pure PWA | Android throttles or kills background WebView uploads for 15–25 receipt photos when the courier locks the screen or switches to navigation. |
| Cloudflare Workers + D1 | Always-on VPS + Postgres | Fits intermittent end-of-shift syncs backed by a 30-shift client queue with minimal operational overhead. |
| `textContent`-only rendering in demo | Templated `innerHTML` | Eliminates DOM XSS surface for user-typed addresses and custom delivery notes. |

## Non-Goals

- **Multi-tenant SaaS / billing / RBAC:** Built for small courier workflows with simple PIN/admin auth, not enterprise fleet licensing.
- **Exact TSP / MILP optimization:** Uses Nearest Neighbor + 2-Opt heuristics rather than exact solvers or full vehicle-routing-problem (VRP) constraints (time windows, vehicle capacity).
- **Framework/build pipeline for the demo:** Deliberately zero-dependency static HTML/CSS/JS.
- **Analytics or tracking:** No third-party scripts or telemetry inside the public demo.

## Known Limitations

- **OSRM cutoff at 25 stops:** Road-network refinement runs on the first 25 matched pending stops; stops 26+ remain ordered by Haversine straight-line 2-Opt.
- **Geocoding latency vs. fallback:** Public Nominatim enforces a `1050 ms` concurrency-safe interval, and the full provider cascade has a `7.5 s` global deadline. Under slow cellular connections, late providers are skipped and addresses may fall back to `area_approximate`.
- **Browser storage bounds:** Offline queue is capped at 30 shifts and constrained by device `localStorage` quota (with backup/recovery logic).
- **OEM battery management:** Even with a `dataSync` ForegroundService, aggressive Android vendor battery savers can terminate background jobs unless whitelisted by the user.
- **Mock benchmark scope:** The 105-case Turkish address benchmark below runs against deterministic mocks, not live external geocoders.

## Testing & Verification

| Suite | Scope | Status |
| --- | --- | --- |
| `node --test tests/showcaseLogic.test.mjs` *(this repo)* | 2-Opt ordering, Turkish address cleanup, negative XSS test, `0850` vs. mobile phone parsing, ROI math, outer door-number equality | **6 / 6 passing** |
| `npm test` *(private repo)* | Unit, OCR parsing, geocoding gates, routing, offline quota/multi-tab recovery, SSRF/auth regressions, UI flows | **300 / 300 passing** (63 suites) |
| `npm run bench:address` *(private repo)* | 105 Turkish address cases across 10 categories (**mock mode**) | **105 / 105 passing** (`0%` wrong region/location) |

**Verification gaps:**
- No automated real-device Android E2E CI matrix; native foreground-service behavior is validated manually on physical hardware.
- Live multi-provider geocoding accuracy (`bench:compare:live`) is not run in CI due to API keys and rate limits.

<details>
<summary>Screenshots (masked sample data)</summary>

<br>

**Mobile App (Android APK / Web PWA — Light Mode, Dark Mode, Full Stop List):**

![Mobile app views](assets/app-showcase-strip.png)

**Cloud Admin Dashboard (Cloudflare Workers + D1 — illustrative 60-shift demo data):**

<img src="assets/admin-dashboard.png" alt="Cloud admin dashboard" width="640">

</details>

## License & Author

- Public demo files are licensed under the [MIT License](LICENSE).
- Maintained by [Cedy28](https://github.com/Cedy28). Background write-up: [LinkedIn post](https://lnkd.in/p/dASBYKnn).
