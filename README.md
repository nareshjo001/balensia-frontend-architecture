# BALENSIA Frontend Architecture

An interactive, responsive architecture visualizer and comprehensive system map for the BALENSIA React frontend.

Audited against the active codebase at commit [`9a43723`](https://github.com/naresh-jothi/expense-manager/commit/9a43723) on branch `main`.

---

## 1. System Overview & Core Metrics

The BALENSIA frontend is an offline-capable, highly responsive Single Page Application (SPA) built with React 18, TanStack Query (v4), Axios, and Vite. It connects to the Node.js backend via an authenticated reverse-proxy boundary.

| Dimension | Audited Metric | Implementation Details |
| :--- | :---: | :--- |
| **Client Routes** | **15** | Code-split with `React.lazy()`, prefetching on hover/intent, protected by session restoration |
| **API Modules** | **18** | Centralized in `frontend/src/api/` wrapping configured Axios instances |
| **Query Hooks** | **28 + `useReport`** | Structured query keys, stale-while-revalidate caching, explicit invalidation |
| **Mutation Hooks** | **38** | Optimistic UI updates, UUID idempotency tokens, atomic rollback on failure |
| **Jest Test Suites** | **85** | 850+ unit and integration tests passing (`npm test -- --watchAll=false`) |
| **Design System** | **BALENISA UI** | Dark & light themes, 4px vertical accent lines, custom theme-adaptive scrollbars |

---

## 2. Five-Layer Architecture Model

1. **Pages & Views (Presentation Layer)**:
   - Route components lazy-loaded via `LandingPage.js` (`/`, `/dashboard`, `/expenses`, `/income`, `/budget`, `/recurring`, `/receipts`, `/data-transfer`, `/reports`, `/sia`, `/charts`, `/settings`).
   - Accessible navigation supporting desktop sticky side panel with flyout submenus and mobile bottom bar.
2. **TanStack Query Cache (Client State Layer)**:
   - 28 query hooks managing server state with scoped cache keys (`['expenses', 'list', filters]`, `['report', period]`, etc.).
   - Explicit cache invalidation matrices triggered by 38 mutation hooks.
3. **API Boundary & Interceptors (Transport Layer)**:
   - Centralized Axios client (`apiClient.js`) injecting in-memory access tokens.
   - Transparent 401 response interceptor with refresh-token rotation and queue replay.
   - Dual-protocol client: Axios for standard JSON API; authenticated native `fetch` with Blob conversion for export downloads.
4. **Vercel Rewrite & Security Proxy (Gateway Layer)**:
   - Production `/backend/:path*` rewrites route to the Node.js backend.
   - Strict Content Security Policy (CSP), CORS, and HTTP security headers.
5. **Express Backend & ML Integration (Service Layer)**:
   - Node.js backend serving 97 endpoints across 10 route groups.
   - Background FastAPI ML service powering category prediction and text description generation.

---

## 3. Key End-to-End Workflows Traced

- **Authentication & Silent Session Restore**:
  - Email OTP sign-up, bcrypt login, and 15-minute access JWTs held purely in memory.
  - Automatic session restoration on page load via `HttpOnly` refresh cookie and double-submit CSRF header (`balensia_csrf`).
  - Multi-tab synchronization and clean device token unregistration on logout.
- **Unified Data Transfer (`/data-transfer`)**:
  - Consolidated container replacing separate import/export pages.
  - CSV file validation, column mapping preview, row-by-row conflict triage, and atomic batch commitment.
  - Asynchronous and synchronous export generation with mandatory date boundaries and on-demand file deletion (`DELETE /api/export/:id`).
- **Smart Receipt Processing & Duplicate Triage**:
  - Receipt upload in memory with MIME/magic-byte sniffing and Tesseract OCR preprocessing.
  - Automated candidate matching searching a +/- 7-day window around receipt date.
  - Interactive duplicate triage comparing exact SHA-256 hashes and probable merchant/amount duplicates with audit logging.
- **Financial Intelligence & Analytics**:
  - Deterministic report generation scoring 6 weighted risk modules.
  - SIA conversational financial assistant with streaming responses, audio voice transcription, and grounding snapshots.
  - Interactive charts (monthly, weekly, category breakdowns) with client-side windowing and cursor pagination.

---

## 4. Architectural Boundaries & Guarantees

The architecture visualizer categorizes all system boundaries into four distinct, audited sections:

1. **Guaranteed Capabilities**:
   - Zero credential persistence in `localStorage` or `sessionStorage` (memory-only tokens).
   - Strict client-generated UUID idempotency keys on all financial mutations.
   - Complete multi-device responsive layout down to 320px viewports.
   - Seamless dark/light theme switching with custom theme-adaptive scrollbars.
2. **Architectural Non-Goals**:
   - No direct client-side database access (all persistence mediated by backend APIs).
   - No browser-side ML model inference (delegated to backend Python service).
   - No raw receipt image processing in the browser (performed on backend via Sharp & Tesseract).
3. **Active Limits & Maintenance**:
   - Raw `fetch` ML fallback does not queue behind 401 interceptor (triggers hard redirect on expired token).
   - Microphone Permissions-Policy restrictions on select Vercel deployment domains.
   - Export preview rows capped at 5,000 for immediate browser download.
4. **Recently Resolved Improvements**:
   - **Authenticated Export Downloads**: Replaced unprotected anchor links with authenticated Axios blob downloads (`downloadExportFile`).
   - **Smart Expense Linking**: Replaced manual ID copy-pasting with automated candidate window search.
   - **Theme-Adaptive Scrollbars**: Custom 6px rounded scrollbar matching dark and light color tokens.

---

## 5. View Locally & Deployment

No build steps or npm installations are required to view the visualizer:

1. Open `index.html` directly in any modern browser, or serve it with Python:
   ```bash
   python -m http.server 8080
   ```
2. Navigate to `http://localhost:8080`.

### GitHub Pages Publishing
The static site uses exclusively relative paths and includes a GitHub Actions workflow (`.github/workflows/pages.yml`) ready for automatic GitHub Pages deployment.

---

## 6. Technical Standards

- Pure vanilla HTML5, CSS3, and JavaScript (ES2022).
- Zero external build tools, zero CDNs, and zero third-party dependencies.
- Standardized BALENISA vertical accent line heading pattern (`4px` width, `24px` height).
- Respects `prefers-reduced-motion` and passes accessibility standards.
