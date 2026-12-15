# BALENSIA — Frontend Architecture

Source reference for these workflows is expense-manager main at `d42646e`.

<p align="center">
  <img src="https://img.shields.io/badge/BALENSIA-Frontend%20Architecture-DB2777?style=for-the-badge&logo=react&logoColor=white" />
  <br /><br />
  <strong>A Visual Journey Through the Engineering Behind BALENSIA</strong>
  <br />
  <sub>Interactive architecture visualization · System design · Engineering documentation</sub>
  <br /><br />
  <a href="https://github.com/nareshjo001/expense-manager">
    <img src="https://img.shields.io/badge/Repository-Explore%20BALENSIA-18181B?style=flat-square&logo=github&logoColor=white" />
  </a>
  <img src="https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=black" />
  <img src="https://img.shields.io/badge/Build-react--scripts-646CFF?style=flat-square&logo=react&logoColor=white" />
  <img src="https://img.shields.io/badge/Architecture-5%20Layers-8B5CF6?style=flat-square" />
  <img src="https://img.shields.io/badge/Responsive-320px%2B-16A34A?style=flat-square" />
</p>

---

## ◈ About This Project

BALENSIA uses React 19, TanStack Query, Axios and react-scripts. Financial data needs a network connection. The service worker handles push notifications.

This documentation provides an in-depth exploration of its frontend architecture — from the presentation layer and client-side caching to API communication, authentication, backend integration, and machine learning services.

Rather than presenting architecture as static documentation, the **BALENSIA Frontend Architecture Visualizer** transforms the system into an interactive, navigable engineering map.

> **Architecture audit:** Maintained against the latest available state of the [BALENSIA repository](https://github.com/nareshjo001/expense-manager) on the `main` branch.

---

## ◈ At a Glance

<table>
<tr>
<td align="center" width="33%">
<h2>15</h2>
<strong>Client Routes</strong>
<br /><sub>Lazy-loaded navigation</sub>
</td>
<td align="center" width="33%">
<h2>18</h2>
<strong>API Modules</strong>
<br /><sub>Centralized communication</sub>
</td>
<td align="center" width="33%">
<h2>30</h2>
<strong>Query hook files</strong>
<br /><sub>Structured server state</sub>
</td>
</tr>
<tr>
<td align="center">
<h2>38</h2>
<strong>Mutation Hooks</strong>
<br /><sub>Optimistic updates</sub>
</td>
<td align="center">
<h2>100</h2>
<strong>Jest Test Suites</strong>
<br /><sub>1,024 tests</sub>
</td>
<td align="center">
<h2>97</h2>
<strong>Backend Endpoints</strong>
<br /><sub>Across 10 route groups</sub>
</td>
</tr>
</table>

<sub>Metrics reflect the audited implementation. Query hook count includes the additional `useReport` hook.</sub>

---

## ◈ Explore the Architecture

| Section | What You'll Discover |
|:---|:---|
| [01 — System Architecture](#01--system-architecture) | Five-layer architecture and component responsibilities |
| [02 — Technology Stack](#02--technology-stack) | Technologies powering BALENSIA |
| [03 — Core Workflows](#03--core-end-to-end-workflows) | Authentication, receipts, data transfer, and analytics |
| [04 — Security & Boundaries](#04--security--architectural-boundaries) | Security guarantees and architectural decisions |
| [05 — Limitations & Improvements](#05--active-limitations--resolved-improvements) | Current limitations and engineering improvements |
| [06 — Design System](#06--design-system) | BALENSIA visual language and responsive standards |
| [07 — Run Locally](#07--run-the-visualizer-locally) | Launching the architecture visualizer |
| [08 — Deployment](#08--github-pages-deployment) | Static hosting and GitHub Actions |

---

# 01 — System Architecture

## The Five-Layer Architecture

BALENSIA follows a five-layer architecture in which each layer has a clearly defined responsibility.

```mermaid
flowchart TB
    U(["👤 User"])

    subgraph L1["01 · PRESENTATION LAYER"]
        P["React Pages & Views"]
        R["React Router · Lazy Loading"]
        UI["Responsive UI · Navigation"]
    end

    subgraph L2["02 · CLIENT STATE LAYER"]
        Q["TanStack Query"]
        C["Query Cache · Invalidation"]
        M["38 Mutation Hooks"]
    end

    subgraph L3["03 · TRANSPORT LAYER"]
        A["Axios API Client"]
        I["Auth Interceptors"]
        F["Authenticated Fetch"]
    end

    subgraph L4["04 · GATEWAY LAYER"]
        V["Vercel Rewrite Proxy"]
        S["CSP · CORS · Security Headers"]
    end

    subgraph L5["05 · SERVICE LAYER"]
        B["Node.js · Express Backend"]
        DB[("Database")]
        ML["FastAPI · ML Service"]
    end

    U --> P
    P --> R
    R --> UI
    UI --> Q
    Q --> C
    C --> M
    M --> A
    A --> I
    A --> F
    I --> V
    F --> V
    V --> S
    S --> B
    B --> DB
    B --> ML

    style L1 fill:#172554,stroke:#3B82F6,color:#fff
    style L2 fill:#312E81,stroke:#818CF8,color:#fff
    style L3 fill:#3B1D5E,stroke:#A78BFA,color:#fff
    style L4 fill:#164E63,stroke:#06B6D4,color:#fff
    style L5 fill:#14532D,stroke:#22C55E,color:#fff
```

### Layer 01 — Presentation

<sub>React Pages · Routing · Navigation</sub>

The presentation layer manages the application's user-facing experience.

- 15 client routes.
- Route-based code splitting using `React.lazy()`.
- Hover/intent-based route prefetching.
- Protected navigation with session restoration.
- Desktop sticky sidebar with flyout submenus.
- Mobile bottom navigation.

**Primary routes**

`/` · `/dashboard` · `/expenses` · `/income` · `/budget` · `/recurring` · `/receipts` · `/data-transfer` · `/reports` · `/sia` · `/charts` · `/settings`

### Layer 02 — Client State

<sub>TanStack Query v4 · Cache Management</sub>

Responsible for managing server state and keeping the interface synchronized with backend data.

- 30 `use*.js` files in `hooks/queries`, including query timing helpers, plus `useReport` for month-specific analysis.
- Structured query keys.
- Stale-while-revalidate caching.
- Explicit cache invalidation.
- 38 mutation hooks.
- Optimistic UI updates.
- Automatic rollback on mutation failure.

```javascript
// Example query key structure

['expenses', 'list', filters]
['report', period]
```

### Layer 03 — Transport

<sub>Axios · Authentication · API Communication</sub>

The centralized communication boundary between the frontend and backend.

- Shared Axios client through `apiClient.js`.
- In-memory access-token injection.
- Automatic 401 response interception.
- Refresh-token rotation.
- Queued request replay.
- Authenticated native `fetch` for export downloads.
- Blob conversion for downloadable files.

### Layer 04 — Gateway

<sub>Vercel · Reverse Proxy · Security</sub>

Provides the production gateway between the frontend and backend.

- `/backend/:path*` production rewrites.
- Content Security Policy (CSP).
- CORS configuration.
- HTTP security headers.
- Reverse-proxy request routing.

### Layer 05 — Services

<sub>Node.js · Express · FastAPI</sub>

The service layer handles business logic, persistence, and machine learning integration.

- Node.js and Express backend.
- 97 endpoints across 10 route groups.
- Backend-mediated database persistence.
- Background FastAPI ML service.
- Category prediction.
- Text description generation.

---

# 02 — Technology Stack

The technologies behind the BALENSIA ecosystem.

| Category | Technologies |
|:---|:---|
| Frontend Framework | React 19 |
| Build Tool | react-scripts |
| Server State | TanStack Query v4 |
| HTTP Communication | Axios, Fetch API |
| Routing | React Router |
| Backend | Node.js, Express |
| Database | MongoDB |
| Machine Learning | Python, FastAPI |
| Testing | Jest |
| Deployment | Vercel, GitHub Pages |
| Architecture Visualizer | HTML5, CSS3, Vanilla JavaScript |

---

# 03 — Core End-to-End Workflows

Four major workflows demonstrate how BALENSIA coordinates frontend components, API services, and backend processing.

## 3.1 Authentication & Session Restoration

```mermaid
flowchart TD
    A["User Login / Registration"] --> B["Email OTP / Password Verification"]
    B --> C["Access JWT · 15 Minutes"]
    C --> D["In-Memory Token Storage"]
    D --> E["Authenticated API Requests"]
    E --> F{"Access Token Valid?"}
    F -->|Yes| G["Continue Request"]
    F -->|No · 401| H["Refresh Token Cookie"]
    H --> I["CSRF Validation"]
    I --> J["Token Rotation"]
    J --> K["Replay Queued Requests"]
    K --> G

    style D fill:#312E81,color:#fff
    style J fill:#14532D,color:#fff
```

**Key capabilities**

- Email OTP registration.
- bcrypt password verification.
- 15-minute access JWTs stored exclusively in memory.
- Automatic session restoration on page load.
- `HttpOnly` refresh-token cookie.
- Double-submit CSRF protection through `balensia_csrf`.
- Multi-tab authentication synchronization.
- Device token unregistration during logout.

## 3.2 Unified Data Transfer

<sub>Route: `/data-transfer`</sub>

A consolidated interface replacing separate import and export pages.

```mermaid
flowchart LR
    A["CSV Upload"] --> B["File Validation"]
    B --> C["Column Mapping"]
    C --> D["Preview"]
    D --> E["Conflict Triage"]
    E --> F["Atomic Batch Commit"]

    style F fill:#14532D,color:#fff
```

**Import capabilities**

- CSV validation.
- Column mapping preview.
- Row-by-row conflict resolution.
- Atomic batch commitment.

**Export capabilities**

- Synchronous and asynchronous generation.
- Mandatory date boundaries.
- Authenticated Blob downloads.
- On-demand export deletion.

```http
DELETE /api/export/:id
```

## 3.3 Smart Receipt Processing

A receipt intelligence pipeline connecting uploaded documents with existing financial records.

```mermaid
flowchart TD
    A["Receipt Upload"] --> B["MIME & Magic-Byte Validation"]
    B --> C["Backend Image Processing"]
    C --> D["Tesseract OCR"]
    D --> E["Extract Merchant · Amount · Date"]
    E --> F["Candidate Matching · ±7 Days"]
    F --> G["Duplicate Detection"]
    G --> H["User Review & Triage"]
    H --> I["Audit Logging"]

    style G fill:#713F12,color:#fff
    style I fill:#14532D,color:#fff
```

**Processing capabilities**

- In-memory receipt uploads.
- MIME and magic-byte validation.
- Backend image preprocessing using Sharp.
- Tesseract OCR extraction.
- ±7-day candidate matching window.
- Exact SHA-256 hash comparison.
- Probable merchant and amount duplicate detection.
- Interactive duplicate triage with audit logging.

## 3.4 Financial Intelligence & Analytics

BALENSIA combines deterministic financial analysis, conversational AI, and interactive visualizations.

**Financial Reports**

- Deterministic report generation.
- Six weighted risk-analysis modules.
- Structured financial insights.

**SIA — Financial Assistant**

- Conversational financial assistance.
- Streaming responses.
- Audio voice transcription.
- Grounding snapshots.

**Analytics & Charts**

- Monthly trends.
- Weekly financial summaries.
- Category breakdowns.
- Client-side windowing.
- Cursor-based pagination.

---

# 04 — Security & Architectural Boundaries

The system follows clearly defined boundaries to separate browser responsibilities from backend responsibilities.

## Security Guarantees

| Area | Implementation |
|:---|:---|
| Credential storage | No credentials persisted in localStorage or sessionStorage |
| Access tokens | Memory-only |
| Authentication | JWT and refresh-token rotation |
| CSRF protection | Double-submit CSRF header |
| Mutation safety | Client-generated UUID idempotency keys |
| Responsive support | 320px and above |
| Theme support | Dark and light modes |

## Architectural Non-Goals

These responsibilities are intentionally delegated to backend services.

| Non-Goal | Architectural Decision |
|:---|:---|
| Direct database access | All persistence goes through backend APIs |
| Browser-side ML inference | Delegated to Python ML service |
| Raw receipt image processing | Backend Sharp and Tesseract processing |

---

# 05 — Active Limitations & Resolved Improvements

## Active Limitations

| Component | Current Limitation |
|:---|:---|
| ML fallback | Raw `fetch` does not queue behind the Axios 401 interceptor |
| Expired ML session | May trigger a hard redirect |
| Microphone access | Permissions-Policy restrictions on select Vercel deployment domains |
| Export preview | Fewer than 5,000 rows download immediately. Larger exports enter the queue. |

## Recently Resolved

<details>
<summary><strong>01 · Authenticated Export Downloads</strong></summary>

Replaced unprotected anchor-based downloads with authenticated Axios Blob downloads using `downloadExportFile`.

</details>

<details>
<summary><strong>02 · Smart Expense Linking</strong></summary>

Replaced manual expense ID copy-pasting with automated candidate searching within the receipt date window.

</details>

<details>
<summary><strong>03 · Theme-Adaptive Scrollbars</strong></summary>

Introduced custom 6px rounded scrollbars that adapt to the application's dark and light color tokens.

</details>

---

# 06 — Design System

## BALENSIA UI

The architecture visualizer follows the BALENSIA design language, emphasizing clarity, consistency, and responsive presentation.

**Visual standards**

- Consistent 4px vertical accent-line heading pattern.
- Accent dimensions: `4px × 24px`.
- Clean typography and structured spacing.
- Theme-conscious styling.
- Responsive layouts.
- Accessible interactions.
- Reduced-motion support.

## Responsive Standards

The visualizer is designed to adapt across desktop, tablet, and mobile viewports, supporting screens down to 320px.

## Accessibility

- Semantic HTML structure.
- Keyboard-conscious interactions.
- `prefers-reduced-motion` support.
- Readable contrast and typography.
- Responsive content presentation.

---

# 07 — Run the Visualizer Locally

The architecture visualizer is a standalone static application.

**No npm installation. No build process. No third-party dependencies.**

### Option 1 — Open Directly

Open `index.html` in any modern browser.

### Option 2 — Python HTTP Server

Navigate to the visualizer directory and execute:

```bash
python -m http.server 8080
```

Open the following address:

```text
http://localhost:8080
```

---

# 08 — GitHub Pages Deployment

The visualizer supports static hosting through GitHub Pages.

**Deployment features**

- Relative asset paths.
- Zero external CDN dependencies.
- Zero third-party runtime dependencies.
- GitHub Actions workflow.
- Automatic deployment through `.github/workflows/pages.yml`.

Configure GitHub Pages to use the repository's GitHub Actions workflow to enable publishing.

---

## ◈ Architecture Summary

| Layer | Responsibility | Core Technology |
|:---|:---|:---|
| 01 · Presentation | Pages, routing, navigation | React |
| 02 · Client State | Caching, synchronization | TanStack Query |
| 03 · Transport | API requests, authentication | Axios |
| 04 · Gateway | Reverse proxy, HTTP security | Vercel |
| 05 · Services | Business logic, persistence, ML | Express, MongoDB, FastAPI |

---

<p align="center">
  <br />
  <strong>BUILT WITH ENGINEERING PRECISION.</strong>
  <br />
  <sub>Designed to document. Built to explore. Engineered for clarity.</sub>
  <br /><br />
  <a href="https://github.com/nareshjo001/expense-manager">
    <strong>Explore the BALENSIA Repository →</strong>
  </a>
  <br /><br />
  <sub>© BALENSIA · Frontend Architecture Documentation</sub>
</p>