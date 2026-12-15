// Content audited against expense-manager commit d42646e (branch main).
// Every module, stage, and workflow step below maps to frontend/src source files
// (and, where a flow crosses the network, to the backend routes, database models,
// and ML-service behaviors they call) -- see README.md.

const modules = [
  {
    id: "shell",
    short: "App shell",
    name: "Boot, providers & routing",
    owner: "Application shell",
    purpose:
      "index.js mounts React 19 in StrictMode under one TanStack QueryClientProvider, with Vercel Analytics, Speed Insights, and a scroll-to-top button beside it. App.js shows a splash screen until the session check ends, then renders either the state-gated Login and SignUp screens or the authenticated tree: BrowserRouter, ErrorBoundary, the two insight contexts, the SIA launcher, and LandingPage. LandingPage owns 15 routes inside one Suspense boundary.",
    detail:
      "Authentication is a render gate, not a route guard: a visitor without a session never mounts the router. The three chart pages, insights, and sia are lazy chunks that start loading when the link or button that opens them is hovered, focused, or touched; firebase-push loads only when a push token is requested. Desktop navigation features a collapsible sidebar with bounding-rect coordinate tracking for charts flyout submenus and active-route highlighting across all 15 routes. At 600 px and below, navigation shifts to a mobile bottom bar with a settings drawer. Full dark and light theme palette alignment with smooth CSS variable transitions across auth and internal pages.",
    stages: [
      ["Entry", "index.js", "StrictMode", "Query client"],
      ["Boot", "Splash screen", "Session restore"],
      ["Gate", "Login or SignUp", "Authenticated tree"],
      ["Providers", "ErrorBoundary", "Insight contexts", "SIA launcher"],
      ["Router", "LandingPage", "15 routes", "DataTransfer unified"],
      ["Chunks", "Lazy charts and insights", "Prefetch on intent"]
    ]
  },
  {
    id: "session",
    short: "Session",
    name: "Session & authentication",
    owner: "Identity",
    purpose:
      "Login, sign-up, OTP, forgot-password, and reset-password are plain fetch calls. A successful login keeps the access token in a module variable inside sessionClient.js, never in localStorage or sessionStorage. A reload restores the session by POSTing /auth/refresh: the HttpOnly balensia_refresh cookie rides along automatically and the script-readable balensia_csrf cookie is echoed in an X-CSRF-Token header.",
    detail:
      "The backend rotates both cookies on every refresh and revokes all of a user's sessions if an already-rotated token is presented again. refreshAccessToken is single-flight, so concurrent callers in one tab share one request. Access tokens last 15 minutes by default and nothing refreshes them proactively: restore happens at boot, and Axios refreshes after a 401. Logout POSTs /auth/logout with the CSRF header, clears the token, and empties the query cache.",
    stages: [
      ["Credentials", "Login form", "fetch + credentials"],
      ["Cookies", "balensia_refresh (HttpOnly)", "balensia_csrf (readable)"],
      ["Token", "Module memory only", "15 min by default"],
      ["Restore", "POST /auth/refresh", "X-CSRF-Token"],
      ["Retry", "Axios 401", "Refresh once"],
      ["Exit", "Logout or forceReauth", "Cache cleared"]
    ]
  },
  {
    id: "api",
    short: "API layer",
    name: "API clients & error handling",
    owner: "Transport",
    purpose:
      "Eighteen endpoint modules in src/api wrap the app’s data requests and share one Axios instance: baseURL from REACT_APP_BACKEND_URL, withCredentials, and a request interceptor that reads the Bearer token from memory on each call. The response interceptor refreshes once on a 401 and replays the request; everything else goes to handleApiError, where 401 forces re-authentication, 429 shows a wait toast, and 409 shows a conflict toast unless the caller passed suppressConflictToast.",
    detail:
      "Twelve raw fetch calls in eight files bypass all of that: the five auth components, the /ping keep-alive, session refresh and logout, and the ML prediction in AddExpense. They get no refresh-and-retry and no central toasts, and a 401 on the prediction call hard-redirects instead of retrying. The /ping keep-alive runs every 10 minutes and differentiates 'ML Server Down!' from 'Backend Server Down!'. Axios is imported in exactly one file, api/axios.js.",
    stages: [
      ["Hook", "Query or mutation"],
      ["Client", "One of 18 api modules"],
      ["Instance", "Bearer from memory", "withCredentials"],
      ["Interceptor", "401: refresh once", "_sessionRetry flag"],
      ["Handler", "429 toast", "409 toast or inline", "401: forceReauth"],
      ["Keep-Alive", "GET /ping", "10-min interval", "ML vs Backend alert"]
    ]
  },
  {
    id: "server-state",
    short: "Server state",
    name: "TanStack Query & cache keys",
    owner: "State",
    purpose:
      "QueryClient keeps results fresh for five minutes and retains unused data for 30. Queries retry once and mutations do not retry. Financial queries can override the default focus setting and refresh every five minutes. Calendar keys change when the relevant day, month or financial year changes.",
    detail:
      "Expense changes refresh expenses, budgets, reports, charts, income summaries and income insights. Deletes also remove cached rows. Category budget writes store the returned summary, recurring toggles can roll back and export deletion prunes the history.",
    stages: [
      ["Key", "queryKeys factory", "Filters live in the key"],
      ["Fresh", "5-minute stale time"],
      ["Retain", "30-minute gcTime"],
      ["Read", "Period-aware query keys", "QueryState"],
      ["Write", "38 mutation hooks", "Invalidate by family"],
      ["Special", "Paged delete", "setQueryData", "Optimistic toggle"]
    ]
  },
  {
    id: "expenses",
    short: "Expense list",
    name: "Expense list, filters & row actions",
    owner: "Expenses",
    purpose:
      "The home route lists expenses in three modes: the default last-week view, By Category for this month or this year, and a custom date range with name, category, amount, and recurring filters. The two plain modes load a whole response and reveal it in windows of 30 and then 25 rows; custom ranges use newest-first cursor paging at 50 rows per page. Mode, period, dates, and filters are mirrored into the URL.",
    detail:
      "URL parameters are read once, checked against allowlists, and afterwards kept in sync one-way with replace, so the back button is not flooded. ExpensesPage notifies the insights context only for the default and by-category modes, so custom ranges show no insight card. Edit and delete route through shared state in LandingPage, and one delete confirmation serves every row.",
    stages: [
      ["URL", "Mode · period · dates", "Allowlisted once"],
      ["Mode", "Last week", "By category", "Custom range"],
      ["Fetch", "last-week · by-category", "search with cursor"],
      ["Window", "30 + 25 rows client-side", "50 per cursor page"],
      ["Row", "formatMoney", "Edit · Recurring · Delete"],
      ["Insight", "ExpenseInsightsContext", "Skipped for custom"]
    ]
  },
  {
    id: "add-expense",
    short: "Add & edit",
    name: "Add & edit expense with ML suggestion",
    owner: "Expenses",
    purpose:
      "AddExpense combines an idempotency key, debounced ML category suggestions, saved-rule priority, and optional OCR bill prefill into one form, with a separate edit mode that receives an expense from the list.",
    detail:
      "After 500 ms without another keystroke, a merchant name of at least three characters can trigger prediction. A saved rule has its own label. Suggestions respect manual choices. After a category correction, the parent screen can offer to save a rule.",
    stages: [
      ["Key", "UUID per add attempt", "Replay or fresh create"],
      ["Input", "Merchant name debounce", "AbortController"],
      ["Predict", "POST /ml/predict-category", "Confident vs Abstained"],
      ["Suggestion", "Auto-fill empty", "Abstention banner"],
      ["Feedback", "Corrected category", "Optional merchant rule"],
      ["Submit", "POST /expense/add-expense", "Refresh financial queries"]
    ]
  },
  {
    id: "budgets",
    short: "Budgets",
    name: "Total & category budgets",
    owner: "Budgets",
    purpose:
      "BudgetsPage combines one total monthly budget and up to 25 category allocations per month, recomputing spend dynamically from expense aggregation and checking that allocations never exceed the total budget.",
    detail:
      "Total changes refresh budgets, reports and charts. Category saves and deletions apply the returned summary only if its month matches the request and the day has not changed. Otherwise the client requests a fresh summary.",
    stages: [
      ["Total", "POST /api/setbudget", "PUT /api/update-budget"],
      ["Category", "PUT /api/category-budgets", "Monthly allocation"],
      ["Caps", "Total cap check", "Max 25 categories / month"],
      ["Cache", "Check month and day", "Apply or refresh"],
      ["Alerts", "90% warning badge", "100% overspent badge"],
      ["Delete", "DELETE /api/category-budgets/:id", "Reconcile cache"]
    ]
  },
  {
    id: "income",
    short: "Income",
    name: "Income entry, list & summary",
    owner: "Income",
    purpose:
      "Tracks user earnings with client-idempotency, modal-based paginated management, and analytics covering current month and Indian financial year (April to March) metrics.",
    detail:
      "AddIncome ties its idempotency key to a JSON fingerprint of [source, amount, date], clearing it upon 409 conflict or success. IncomeModal opens from Income Insights, loads 50 records per page via useInfiniteIncomeQuery, and provides in-place amount edits and deletions. Deletions prune infinite pages directly from the cache before invalidating income and reports.",
    stages: [
      ["Form", "AddIncome toggle", "Source auto-complete"],
      ["Fingerprint", "JSON [source, amount, date]", "Fresh key on change"],
      ["Submit", "POST /income/add", "Invalidate income · reports"],
      ["Modal", "IncomeModal in portal", "50 rows / page"],
      ["Insights", "POST /income/insights-header", "POST /income/insights-card"],
      ["Delete", "DELETE /income/delete", "Prune paged cache"]
    ]
  },
  {
    id: "recurring",
    short: "Recurring",
    name: "Recurring expenses & schedules",
    owner: "Recurring",
    purpose:
      "Manages automated recurring schedules, optimistic expense-level recurring flags, upcoming occurrence projections, and concurrency-safe schedule edits using scheduleVersion tokens.",
    detail:
      "Toggling an expense as recurring uses useUpdateRecurringMutation with optimistic cache patching and rollback. RecurringManagement lists active, paused, and ended definitions, refetching fresh scheduleVersion values before any mutate. Skip, pause, resume, and edit carry scheduleVersion to prevent overwrite conflicts (409 SCHEDULE_VERSION_CONFLICT). UpcomingRecurring projects expected bills up to 3 months forward.",
    stages: [
      ["Toggle", "Optimistic PATCH /api/recurring", "Rollback on error"],
      ["List", "GET /api/recurring", "Refetch on mount"],
      ["Version", "scheduleVersion token", "Compare-and-set"],
      ["Projection", "GET /api/recurring/upcoming", "3-month projection"],
      ["Lifecycle", "Pause · Resume · Edit · Skip", "Invalidate recurring"],
      ["End", "Permanent cancel dialog", "Fenced mutation"]
    ]
  },
  {
    id: "receipts",
    short: "Receipts",
    name: "Bill upload, Receipt Inbox & smart matching",
    owner: "Receipts",
    purpose:
      "Tesseract.js OCR parses uploaded receipts into draft expenses, while ReceiptInbox and ReceiptDetail provide a comprehensive review and reconciliation center with field-level OCR confidence badges, duplicate triage, and smart expense linking.",
    detail:
      "ReceiptDetail renders OCR extracted fields with confidence badges (< 60% flagged as low confidence). An automated 60-day window search ([-45d, +14d]) scores past expenses against the receipt on amount, merchant, and date, letting users select and link existing expenses via useLinkReceiptMutation. Candidate duplicates detected by backend rules (EXACT_FILE_MATCH, PROBABLE_MERCHANT_DATE_AMOUNT) can be audited and resolved via useRecordDuplicateDecisionMutation. Receipts can be unlinked, deleted, or marked reviewed, and high-res receipt images can be viewed in an authenticated zoom modal.",
    stages: [
      ["Scan", "POST /bills/bill-upload", "Multer + Tesseract worker"],
      ["Inbox", "GET /api/receipts", "Review status & linked filters"],
      ["Confidence", "Field badges", "< 60% low confidence alert"],
      ["Duplicates", "GET /api/receipts/:id/duplicates", "Audit decision"],
      ["Smart Match", "[-45d, +14d] window", "Amount/Merchant score", "Link"],
      ["Actions", "Zoom modal", "Unlink", "Delete", "Mark reviewed"]
    ]
  },
  {
    id: "import",
    short: "Import",
    name: "Data transfer: CSV import wizard",
    owner: "Import",
    purpose:
      "Accessible via the unified /data-transfer route (or /import), providing a 4-step wizard to upload, map, preview, decide, and commit CSV transaction batches.",
    detail:
      "The preview maps CSV columns and displays invalid rows, likely duplicates and saved merchant rules for missing categories. Commit refreshes the session and list. If rows were written or the response was lost, refresh the financial queries too.",
    stages: [
      ["Segment", "DataTransfer toggle", "Import panel"],
      ["Upload", "POST /api/imports/headers", "File guards"],
      ["Mapping", "Date · Amount · Merchant · Category", "Required checks"],
      ["Session", "POST /api/imports/sessions", "Session ID"],
      ["Preview", "Decide accept/skip", "Duplicate warnings"],
      ["Commit", "POST /api/imports/sessions/:id/commit", "Refresh affected views"]
    ]
  },
  {
    id: "export",
    short: "Export",
    name: "Data transfer: Export & on-demand actions",
    owner: "Export",
    purpose:
      "Accessible via the unified /data-transfer route (or /export), supporting CSV and JSON exports with domain-specific date bounds, synchronous downloads, queued polling, and on-demand portal menus.",
    detail:
      "Exports require date ranges for expenses, income and all-data requests. Small exports (< 5,000 rows) download immediately via blob URL; large exports queue in the background with 3-second polling. Both sync and async exports persist to MongoDB ExportRequest records. Past exports render in a constrained 3-item scrollable card list with a portal-rendered floating menu for authenticated file downloads (downloadExportFile via Axios Bearer token) and on-demand deletion (DELETE /api/export/:id).",
    stages: [
      ["Segment", "DataTransfer toggle", "Export panel"],
      ["Form", "Domain · Format · Date range except budgets"],
      ["Dispatch", "POST /api/export", "Sync blob or 202 queued"],
      ["Persistence", "ExportRequest document", "Sync & async stored"],
      ["Poll", "useExportRequestsQuery", "3s active interval"],
      ["Actions", "Portal menu", "Authenticated download", "Delete"]
    ]
  },
  {
    id: "rules",
    short: "Rules",
    name: "Merchant rules",
    owner: "Personalization",
    purpose:
      "A saved merchant rule supplies the category before model inference. The form identifies the rule so users can distinguish their own selection from a model estimate.",
    detail:
      "Rules are managed on /rules with POST /ml/merchant-rules and DELETE /ml/merchant-rules/:id, invalidating merchantRules.all. At inference time, Express evaluates saved rules in MongoDB before dispatching to the Python ML service: a rule match returns confidence 1.0 from source 'rule', bypassing model inference entirely.",
    stages: [
      ["Create", "POST /ml/merchant-rules", "Normalized key upsert"],
      ["List", "GET /ml/merchant-rules", "Render cards"],
      ["Inference", "Pre-model rule lookup", "Express bypass"],
      ["Priority", "Saved rule label", "Model bypassed"],
      ["Edit", "Update category", "Existing rule updated"],
      ["Delete", "DELETE /ml/merchant-rules/:id", "Invalidate cache"]
    ]
  },
  {
    id: "analysis",
    short: "Analysis",
    name: "Charts, Budget Insights & Income Insights",
    owner: "Analytics",
    purpose:
      "Three lazy-loaded chart routes (line, bar, pie) plus Budget and Income Insights provide multi-dimensional spending visibility backed by reports and deterministic browser analytics.",
    detail:
      "Chart queries can keep a previous series during a filter change within a period. A calendar rollover clears stale placeholders. Analysis checks the report month before showing scores and forecasts. Income views track the current month or the April–March financial year.",
    stages: [
      ["Lazy Chunks", "Line · Bar · Pie charts", "Prefetch on intent"],
      ["Filter", "Month · Year · Category · Compare", "Check the calendar period"],
      ["Report", "GET /report", "Budget Insights panels"],
      ["Insights", "POST /income/insights-header", "POST /income/insights-card"],
      ["AI Summary", "POST /sia/monthly-summary/generate", "Opt-in summary"],
      ["Fallbacks", "notifyChartFilterApplied", "Browser engine"]
    ]
  },
  {
    id: "engine",
    short: "Engine",
    name: "Browser insights engine",
    owner: "Local rules",
    purpose:
      "A deterministic in-browser analysis engine located in src/insights-engine computes instant spending callouts for chart views and home screen summaries without server roundtrips.",
    detail:
      "Evaluates category distributions, week-over-week deltas, and budget variance against hardcoded thresholds. Outputs structured insight cards with sentence templates. Operates entirely client-side with no external LLM or AI dependency.",
    stages: [
      ["Data", "Current view transactions", "Totals aggregation"],
      ["Thresholds", "Week-over-week delta", "Category concentration"],
      ["Rules", "Top category rule", "Overspending variance"],
      ["Synthesis", "Deterministic sentence generator", "Card model"],
      ["Render", "InlineChartInsight component", "No server latency"]
    ]
  },
  {
    id: "sia",
    short: "SIA",
    name: "SIA assistant",
    owner: "Assistant",
    purpose:
      "A conversational AI assistant embedded in a slide-out drawer, supporting financial Q&A, voice input, listen-aloud speech, and natural-language expense prefill.",
    detail:
      "SiaPanel sends a question and renders the answer and grounding from one response. Voice input can insert a transcript for review. Quick Add turns a description into editable expense fields. The assistant setting and monthly summary opt-in are separate.",
    stages: [
      ["Launcher", "SiaLauncherContext", "Floating button"],
      ["Drawer", "SiaPanel", "Session history & suggestions"],
      ["Response", "Answer renderer", "Grounding disclosure"],
      ["Voice", "Web Audio recorder", "Waveform meter", "STT"],
      ["TTS", "SiaSpeakButton", "Listen-aloud playback"],
      ["Prefill", "Natural-language expense parsing", "AddExpense"]
    ]
  },
  {
    id: "notifications",
    short: "Notifications",
    name: "Push registration & preferences",
    owner: "Notifications",
    purpose:
      "Configures web push (FCM) and mobile push (Capacitor), manages notification privacy preferences, and configures quiet hours.",
    detail:
      "The Firebase SDK and pushNotification module load dynamically only when push permission is requested. Users choose privacy levels: lock-screen previews can suppress expense names and amounts. /notification-preferences saves quiet hours (default 22:00 to 07:00) during which notifications are skipped on the server.",
    stages: [
      ["Prompt", "Notification modal", "Privacy level choice"],
      ["Dynamic Load", "Firebase push chunk", "Service worker register"],
      ["Token", "FCM token exchange", "POST /api/device-token"],
      ["Native", "Capacitor push bridge", "Mobile token sync"],
      ["Preferences", "GET/PUT /api/notification-preferences", "Type toggles"],
      ["Quiet Hours", "Server-enforced suppression", "No night buzz"]
    ]
  },
  {
    id: "delivery",
    short: "Delivery",
    name: "Deployment, proxy & security headers",
    owner: "Platform",
    purpose:
      "Vercel rewrites proxy API traffic to the Render backend, while strict Content Security Policy, Permissions-Policy, and HSTS headers protect client execution.",
    detail:
      "vercel.json rewrites /backend/:path* to the Render host. Enforces strict CSP (script-src 'self' gstatic; style-src 'unsafe-inline' googleapis; connect-src 'self' googleapis firebase). Permissions-Policy blocks camera, geolocation, microphone (blocking SIA voice on Vercel), payment, and usb.",
    stages: [
      ["Proxy", "/backend/:path* rewrite", "Render backend destination"],
      ["CSP", "No wildcard · object-src none", "Frame ancestors none"],
      ["Headers", "nosniff · no-referrer · DENY", "HSTS preload 1 year"],
      ["Policy", "Permissions-Policy", "Microphone blocked"],
      ["Build", "CRA 5 + Webpack 5", "Async route chunks"]
    ]
  },
  {
    id: "quality",
    short: "Quality",
    name: "Quality gates & accessibility",
    owner: "Engineering",
    purpose:
      "Maintains software reliability with 100 Jest test suites, calibrated bundle performance budgets, and comprehensive accessibility primitives.",
    detail:
      "The 100 Jest suites cover routing, authentication, forms, cache updates and calendar transitions. Separate performance checks constrain bundle size. Accessibility checks cover keyboard navigation and feedback.",
    stages: [
      ["Unit Tests", "100 Jest suites", "Components & hooks"],
      ["Contracts", "API mock tests", "Error code coverage"],
      ["Budgets", "npm run perf:budgets", "Main < 250 KB ceiling"],
      ["A11y", "useModalA11y focus traps", "ARIA status live regions"],
      ["CI", "GitHub Actions pipeline", "Lint · Build · Test · Perf"]
    ]
  }
];

const workflows = [
  {
    id: "boot",
    category: "Session & shell",
    name: "Page load & session restore",
    purpose: "How a reload restores an active session without storing credentials in browser storage.",
    steps: [
      ["Mount providers", "index.js renders App inside StrictMode under QueryClientProvider, Vercel Analytics, and Speed Insights."],
      ["Show the splash", "isLoading starts true, so App renders SplashScreen (role=status, labelled Loading Balensia) and mounts nothing else."],
      ["Try to restore", "refreshAccessToken() inspects the readable balensia_csrf cookie and backend URL; if present, it POSTs /auth/refresh with credentials: include and X-CSRF-Token."],
      ["Rotate the session", "The backend swaps both HttpOnly balensia_refresh and balensia_csrf cookies and returns a fresh 15-minute access JWT, stored only in sessionClient.js module memory."],
      ["Choose a screen", "A valid token sets isLoggedIn(true) and mounts BrowserRouter, ErrorBoundary, and LandingPage; absence of a token leaves the Login screen active."],
      ["Start keep-alive", "Once loading ends, App polls {backend}/ping every 10 minutes. A down response toasts 'ML Server Down!' when the payload specifies ML is down, or 'Backend Server Down!' otherwise."]
    ]
  },
  {
    id: "calendar",
    category: "Session & shell",
    name: "Refresh a page across midnight",
    purpose: "Update an open page without needing a new expense.",
    steps: [
      ["Track time", "Calendar hooks schedule the next relevant midnight and recheck on focus, visibility changes and page restoration."],
      ["Change keys", "Day, month and year keys separate rolling data. Historical filters keep their selected period."],
      ["Reload finance data", "Financial hooks also refresh on focus and at five-minute intervals. Deadline-based reads can refresh earlier."],
      ["Guard the screen", "Wait for matching report metadata and clear old chart placeholders when periods change."]
    ]
  },
  {
    id: "login",
    category: "Session & shell",
    name: "Login",
    purpose: "Credentials become an in-memory access token and a rotated pair of session cookies.",
    steps: [
      ["Submit credentials", "Login.js shows the global spinner and POSTs { email, password } to /auth/login using fetch with credentials: include."],
      ["Receive the session", "The backend sets HttpOnly balensia_refresh and readable balensia_csrf cookies (SameSite Lax, Secure in production) and returns an access token."],
      ["Store in memory", "setAccessToken(data.token) stores the JWT in a module-scoped variable in sessionClient.js; neither localStorage nor sessionStorage is touched."],
      ["Mount authenticated tree", "setIsLoggedIn(true) mounts BrowserRouter, providers, and LandingPage, followed by a login success toast."],
      ["Handle failure", "429 errors display a rate-limit retry toast; invalid credentials show server error messages; the spinner always clears in finally."]
    ]
  },
  {
    id: "signup",
    category: "Session & shell",
    name: "Sign up with OTP",
    purpose: "Account registration followed by email OTP verification.",
    steps: [
      ["Validate locally", "SignUp.js validates user name, email regex, and an 8 to 72 character password before sending the request."],
      ["Create account", "POST /auth/signup creates the unverified account and triggers an email verification code; success swaps the form for OTP entry."],
      ["Enter OTP code", "OTPForm provides six one-digit inputs with auto-advance and paste support, submitting to POST /auth/verify-otp."],
      ["Resend cooldown", "A 120-second countdown gates the resend button calling POST /auth/resend-otp."],
      ["Handle invalid code", "Errors shake the input boxes, clear values, refocus the first digit, and display the error toast."],
      ["Return to login", "Successful verification sets isSignUp(false) and transitions the user to the Login card to authenticate."]
    ]
  },
  {
    id: "password-reset",
    category: "Session & shell",
    name: "Forgot & reset password",
    purpose: "Three plain-fetch calls carry a one-time reset token from the OTP step to the new password.",
    steps: [
      ["Request code", "ForgotPassword POSTs the email to /auth/forgot-password, starting the resend timer using server cooldown or 120 seconds."],
      ["Resend code", "Resend re-invokes /auth/forgot-password to issue a fresh code."],
      ["Verify reset code", "POST /auth/verify-otp sends the email and code, expecting a resetToken in the response."],
      ["Set new password", "ResetPassword POSTs { email, password, resetToken } to /auth/reset-password, validating password rules up to 72 characters."],
      ["Handle expiry", "A 403 response signals that the reset window expired, advising the user to request a new code."],
      ["Complete", "Success toasts and redirects to the Login card without automatically creating a session."]
    ]
  },
  {
    id: "token-refresh",
    category: "Session & shell",
    name: "Expired token: refresh and retry",
    purpose: "How an Axios request survives an expired access token, and what happens when it cannot.",
    steps: [
      ["Attach token", "Every Axios request injects Authorization: Bearer <token> from sessionClient memory."],
      ["Receive 401", "An expired token is rejected by the backend verifyToken middleware with a 401 response."],
      ["Refresh once", "The response interceptor checks for _sessionRetry, then awaits single-flight refreshAccessToken(). Concurrent 401s share one promise."],
      ["Replay request", "Upon successful refresh, the original request is replayed with the new Bearer token and _sessionRetry = true."],
      ["Force re-auth", "If refresh fails or retry returns 401, handleApiError calls forceReauth(): clears token, queryClient.clear(), and navigates to '/'."],
      ["Other errors", "429 errors display a rate-limit toast; 409 errors display conflict toasts unless suppressConflictToast was passed."]
    ]
  },
  {
    id: "logout",
    category: "Session & shell",
    name: "Logout",
    purpose: "Terminates the session on the backend and clears all client cache and memory state.",
    steps: [
      ["Request logout", "LandingPage calls logoutSession(), which POSTs /auth/logout with credentials and X-CSRF-Token; token is cleared in finally."],
      ["Clear query cache", "queryClient.clear() purges all cached query entries so no user data remains in memory."],
      ["Flip auth flags", "setIsLogout(true) and setIsLoggedIn(false) unmount the router and prevent the boot effect from auto-refreshing."],
      ["Render login card", "The application shell returns to the Login card cleanly without requiring a full browser reload."]
    ]
  },
  {
    id: "browse-expenses",
    category: "Expenses & ML",
    name: "Browse & filter expenses",
    purpose: "The three list modes on the home route, from URL state to rendered rows.",
    steps: [
      ["Initialize URL state", "ExpensesPage reads mode, period, dates, and filters from search parameters, updating them one-way with history replace."],
      ["Select list mode", "Default mode fetches GET /expense/last-week. By Category fetches GET /expense/by-category. Custom range opens the date modal and searches."],
      ["Client-side windowing", "useExpensesQuery loads the complete dataset; IntersectionObserver progressively renders rows in 30 + 25 increments."],
      ["Infinite cursor paging", "Custom ranges use useInfiniteExpensesQuery calling GET /expense/search with (expenseDate, _id) cursor at 50 rows per page."],
      ["Apply filters", "ExpenseFilterBar combines merchant search, category selection, min/max amount, and recurring flags into query keys."],
      ["Render states", "QueryState renders loading skeletons, error states with retry buttons, or empty state illustrations."],
      ["Emit insights", "On new data, ExpenseInsightsContext updates summary cards for default and category modes (custom ranges are skipped)."]
    ]
  },
  {
    id: "expense-range",
    category: "Expenses & ML",
    name: "Search a custom date range",
    purpose: "Keep results in a consistent newest-first order across pages.",
    steps: [
      ["Choose dates", "Set the start and end and optionally filter by merchant, category, amount or recurring status."],
      ["Load", "GET /expense/search returns expenses sorted by date descending, then by record ID descending to break ties."],
      ["Continue", "Use the returned cursor for the next page. Keep the current filters in the query key."],
      ["Change filters", "A new search has its own pages. An explicit range stays selected at midnight."]
    ]
  },
  {
    id: "expense-period",
    category: "Expenses & ML",
    name: "Refresh week and category lists",
    purpose: "Match the default list and its insights to the selected time window.",
    steps: [
      ["Last week", "GET /expense/last-week returns the recent windows and refreshAfterMs for the next change."],
      ["By category", "GET /expense/by-category carries calendarPeriod for the selected month or year."],
      ["Roll over", "A new month changes the monthly key. A new year also changes the yearly key."],
      ["Update cards", "Rebuild the list and insights from the corresponding response."]
    ]
  },
  {
    id: "add-expense",
    category: "Expenses & ML",
    name: "Add an expense",
    purpose: "Client idempotency, ML suggestion, and multi-family cache invalidation upon expense creation.",
    steps: [
      ["Generate attempt ID", "Reuse the same ID for retries of one add attempt. A successful save clears it for the next expense."],
      ["Fill form fields", "User enters merchant name, amount, date, and category. Debounced input queries ML category prediction."],
      ["Track ML correction", "If the user modifies an auto-filled ML category, wasMlCorrected is flagged for learning feedback."],
      ["Submit mutation", "useAddExpenseMutation POSTs payload + id to /expense/add-expense with an Authorization Bearer header."],
      ["Check the result", "A saved expense may still have pending budget or report work. Keep its ID for the receipt link."],
      ["Link a receipt", "If linking fails after saving, retry the association with the saved ID so the expense is created only once."],
      ["Refresh views", "Invalidate expenses, budgets, reports, charts, income summary and income insights."]
    ]
  },
  {
    id: "ml-suggest",
    category: "Expenses & ML",
    name: "ML category suggestion",
    purpose: "Debounced merchant name prediction, confidence thresholding, and abstention banners.",
    steps: [
      ["Debounce input", "AddExpense debounces merchant input by 500 ms, creating an AbortController for cancellation."],
      ["Call prediction", "fetch POSTs /ml/predict-category with Bearer token (raw fetch without Axios retry)."],
      ["Evaluate confidence", "Backend checks saved merchant rules first; if none match, it queries Python ML service for prediction."],
      ["Respect manual choices", "Show a saved rule as a rule. An eligible prediction can fill an empty category without replacing a manually selected value."],
      ["Abstention banner", "If abstained, the category field stays empty and an explicit suggestion banner ('did you mean X?') appears."],
      ["Accept suggestion", "Clicking 'Use this' populates the category field and dismisses the abstention banner."],
      ["Offer a rule", "A corrected category can trigger a save-rule prompt after submission. The parent screen owns the prompt."]
    ]
  },
  {
    id: "prefill-bill",
    category: "Expenses & ML",
    name: "Prefill with a bill or Quick Add",
    purpose: "How scanned receipts or natural-language strings prefill AddExpense fields without creating records.",
    steps: [
      ["Scan bill image", "BillUpload uploads an image via POST /bills/bill-upload (Multer). Backend Tesseract worker extracts total, date, and merchant."],
      ["Persist receipt", "Backend saves a Receipt document in MongoDB GridFS, returning receiptId, extracted fields, and OCR confidence."],
      ["Prefill form", "AddExpense keeps a date-only receipt on its original calendar day and retains receiptId for linking after the save."],
      ["Natural-language Quick Add", "NaturalLanguageQuickAdd parses text like 'Dinner at 500 yesterday' via useParseExpenseMutation."],
      ["Prefill parsed values", "Extracted amount, date, and merchant prefill AddExpense fields, triggering ML category prediction."],
      ["User submission", "Prefilled data requires explicit user review and submit; neither OCR nor Quick Add writes expenses directly."],
      ["Smart link", "Submitting the expense links the persisted receiptId to the newly generated expense ID."]
    ]
  },
  {
    id: "edit-expense",
    category: "Expenses & ML",
    name: "Edit an expense",
    purpose: "Updating an existing expense through shared LandingPage state and cache invalidation.",
    steps: [
      ["Trigger edit", "Clicking Edit on an ExpenseItem sets isEdit in LandingPage and navigates to /add."],
      ["Populate the form", "Read GET /expense/expense-edit-data for the selected expense before editing the fields."],
      ["Save changes", "PUT /expense/update-expense sends the updated fields with the selected expense ID."],
      ["Recompute analytics", "Backend updates the record, flags pending sync, and recalculates affected budget months and reports."],
      ["Refresh views", "Invalidate expenses, budgets, reports, charts, income summary and income insights."],
      ["Return to list", "Form resets, isEdit clears, and the user is redirected to the home expenses list."]
    ]
  },
  {
    id: "delete-expense",
    category: "Expenses & ML",
    name: "Delete an expense",
    purpose: "Deletes an expense with immediate infinite-page cache pruning before server invalidation.",
    steps: [
      ["Click delete", "Clicking Delete on an expense row opens the accessible DeleteAlert confirmation dialog."],
      ["Confirm action", "User confirms deletion, triggering useDeleteExpenseMutation."],
      ["Execute request", "DELETE /expense/delete-expense identifies the expense to remove."],
      ["Wait for success", "Preserve the cached row if the request fails."],
      ["Recalculate totals", "Backend removes the expense and re-aggregates monthly spend across budgets and reports."],
      ["Reconcile the cache", "Remove the deleted record from paged results, then refresh receipt links and all dependent financial queries."]
    ]
  },
  {
    id: "total-budget",
    category: "Budgets & income",
    name: "Set or edit the total budget",
    purpose: "Saving a monthly overall budget that fences category allocations and feeds health scores.",
    steps: [
      ["Capture the month", "The draft records its month. At save time the form sends budgetMonth and utcOffsetMinutes so the server can check the device calendar."],
      ["Submit budget", "Use POST /api/setbudget to create or PUT /api/update-budget to change the total."],
      ["Calculate spend", "The server rebuilds the month’s spent amount from the expense records."],
      ["Enforce category cap", "Existing category allocations are validated to ensure sum(categoryBudgets) <= totalBudget."],
      ["Invalidate caches", "budgets.all, reports.all, and charts.all are invalidated to sync dashboard visualizations."],
      ["Display progress", "BudgetsPage renders updated total budget progress bar, remaining balance, and alert status."]
    ]
  },
  {
    id: "category-budget",
    category: "Budgets & income",
    name: "Save a category budget",
    purpose: "Upserting per-category monthly limits with inline conflict handling and direct cache injection.",
    steps: [
      ["Open category editor", "CategoryBudgets renders allocated categories for the selected month with an 'Add Category' input."],
      ["Validate allocation", "Frontend checks that the new category budget does not exceed unallocated total budget balance."],
      ["Send upsert", "useSaveCategoryBudgetMutation sends PUT /api/category-budgets with { month, category, amount }."],
      ["Handle 409 inline", "suppressConflictToast suppresses toasts for CATEGORY_BUDGET_EXCEEDS_TOTAL, displaying inline error text."],
      ["Check the response", "Write a matching summary to the cache only on the same calendar day. If midnight passed or the month differs, refresh that month."],
      ["Alert thresholds", "Alert cards render when spend exceeds 90% (warning) or 100% (overspent) of the category allocation."],
      ["Delete category", "useDeleteCategoryBudgetMutation sends DELETE /api/category-budgets/:id and reconciles the cache."]
    ]
  },
  {
    id: "budget-period",
    category: "Budgets & income",
    name: "Review a budget after rollover",
    purpose: "Avoid carrying December’s balance into January.",
    steps: [
      ["Select the period", "GET /api/getbudgets supplies monthly totals. Use the active month to choose the current record."],
      ["Read allocations", "GET /api/category-budgets loads the selected month. The current summary key also tracks the day."],
      ["Check an open draft", "Send the captured month and current UTC offset with a total change so an expired selection can be rejected."],
      ["Refresh prior edits", "Changing a past expense refreshes budget history and reports, including the within-budget streak."]
    ]
  },
  {
    id: "add-income",
    category: "Budgets & income",
    name: "Add, edit or delete income",
    purpose: "Income tracking with fingerprint idempotency, modal-based paginated management, and cache pruning.",
    steps: [
      ["Open income form", "The Income toggle on /add renders AddIncome with autocomplete suggestions from useSavedIncomeSources."],
      ["Bind fingerprint key", "Idempotency key binds to [source, amount, date]; changes generate a fresh key, and 409 clears it."],
      ["Submit income", "useAddIncomeMutation POSTs to /income/add, invalidating income.all and reports.all."],
      ["Manage in modal", "IncomeModal opens from Income Insights, displaying 50 rows per page with in-place amount edits."],
      ["Delete income", "useDeleteIncomeMutation prunes the record from cached infinite pages before invalidating income and reports."],
      ["Update analytics", "Income Insights reflects updated runway, monthly savings rate, and source dependency cards."]
    ]
  },
  {
    id: "income-period",
    category: "Budgets & income",
    name: "Page through income by period",
    purpose: "Keep the income list, totals and runway on the same calendar.",
    steps: [
      ["Choose a period", "Current month advances monthly. The financial year switches on 1 April."],
      ["Fetch a page", "GET /income/get accepts a period, limit and cursor. A changed period start selects new pages."],
      ["Edit or delete", "PUT /income/edit saves a new amount. DELETE /income/delete removes the selected income record."],
      ["Refresh cards", "Reload income summaries and reports. Expense changes also refresh income totals and day-sensitive insights."]
    ]
  },
  {
    id: "recurring-toggle",
    category: "Recurring & rules",
    name: "Mark an expense as recurring",
    purpose: "An optimistic toggle that updates the expense row immediately with automatic rollback on error.",
    steps: [
      ["Toggle recurring switch", "ExpenseItem invokes useUpdateRecurringMutation with { expenseId, isRecurring }."],
      ["Optimistic update", "onMutate snapshots expense caches and flips the row's isRecurring flag immediately."],
      ["Roll back on error", "onError restores the cache snapshot if the server request fails."],
      ["Send PATCH", "PATCH /api/recurring updates the schedule status in the database."],
      ["Reconcile cache", "onSuccess aligns the cache with the server response, removing definitions when untoggled."],
      ["Settle queries", "onSettled invalidates expenses.all and recurring.all without touching budgets or reports."]
    ]
  },
  {
    id: "recurring-schedule",
    category: "Recurring & rules",
    name: "Pause, resume, end, edit or skip",
    purpose: "Managing recurring definitions with compare-and-set scheduleVersion tokens.",
    steps: [
      ["View upcoming", "UpcomingRecurring lists projected payments and overdue occurrences. Empty, failed and stale results have separate states."],
      ["Skip occurrence", "Skipping sends useSkipRecurringMutation with the occurrence's scheduleVersion to avoid race conditions."],
      ["Watch for posted expenses", "When definitions reload, compare lastLoggedDate with cached financial data. A newer posting can refresh dependent views while the screen stays open."],
      ["Pause or resume", "usePauseRecurringMutation and useResumeRecurringMutation send status updates fenced by scheduleVersion."],
      ["Edit schedule", "useEditRecurringMutation updates name, amount, nextDueDate, and endDate using scheduleVersion."],
      ["Handle 409 conflict", "A stale version token receives 409 SCHEDULE_VERSION_CONFLICT, triggering a fresh refetch."],
      ["End recurring", "Permanent ending sits behind an EndConfirm dialog, executing useEndRecurringMutation."]
    ]
  },
  {
    id: "upcoming",
    category: "Recurring & rules",
    name: "Refresh upcoming payments",
    purpose: "Update a rolling projection even while its current list is empty.",
    steps: [
      ["Load the projection", "GET /api/recurring/upcoming returns a window, generation time and projected payments."],
      ["Choose the next change", "Compare server time with the next entry and due times. An empty window can still have a nextEntryAt."],
      ["Update", "Refresh at the deadline. A skip or schedule change also invalidates the projection."],
      ["Handle conflicts", "Refetch the schedule version after a conflicting edit before applying another change."]
    ]
  },
  {
    id: "merchant-rule",
    category: "Recurring & rules",
    name: "Merchant rules & suggestion priority",
    purpose: "Managing custom vendor rules that take absolute priority over ML models during inference.",
    steps: [
      ["Create rule", "MerchantRules on /rules POSTs { merchantName, category } to /ml/merchant-rules."],
      ["Save a correction", "After a corrected expense is saved, confirm the suggested merchant and category to create a rule."],
      ["Inference bypass", "During prediction, Express checks MongoDB merchant rules first, returning confidence 1.0 if matched."],
      ["List rules", "useMerchantRulesQuery displays all configured vendor rules on /rules."],
      ["Edit rule", "POST /ml/merchant-rules updates the category for a matching normalized merchant key."],
      ["Delete rule", "useDeleteMerchantRuleMutation sends DELETE /ml/merchant-rules/:id and refetches merchantRules.all."]
    ]
  },
  {
    id: "receipt-inbox",
    category: "Receipts, import & export",
    name: "Receipt Inbox review, smart matching & duplicate resolution",
    purpose: "Comprehensive receipt review, OCR confidence badges, candidate duplicate triage, and smart expense linking.",
    steps: [
      ["List receipts", "useReceiptsQuery fetches receipts with reviewStatus (all, needs_review, reviewed) and linked filters."],
      ["Select receipt", "Clicking a receipt opens ReceiptDetail, loading detail, image, and duplicate queries."],
      ["Render confidence badges", "OCR confidence is displayed on extracted fields; values under 60% are flagged as low confidence."],
      ["Triage duplicate candidates", "If duplicate candidates exist, a banner displays candidates; decisions are saved via useRecordDuplicateDecisionMutation."],
      ["Find a matching expense", "The inbox searches 45 days before through 14 days after the receipt date. Add Expense looks back 30 days. Only a missing or invalid date follows the UTC day."],
      ["Select candidate match", "User selects a suggested expense or searches manually, linking it via useLinkReceiptMutation."],
      ["Zoom & actions", "Users can view the receipt in an authenticated full-screen zoom modal, unlink expenses, mark reviewed, or delete the receipt."]
    ]
  },
  {
    id: "receipt-decision",
    category: "Receipts, import & export",
    name: "Resolve a possible duplicate",
    purpose: "Review a scan before adding a second expense.",
    steps: [
      ["Open", "Load the receipt detail and authenticated image, then compare duplicate candidates."],
      ["Decide", "Record a duplicate decision and select the correct existing expense, or confirm that this is a new purchase."],
      ["Link", "Associate the chosen record. If a new expense was saved first, retry a failed link with the same ID."],
      ["Review", "Correct the details or unlink a mistaken match before marking the receipt reviewed."]
    ]
  },
  {
    id: "csv-import",
    category: "Receipts, import & export",
    name: "CSV import via unified Data Transfer",
    purpose: "Upload, map columns, preview validation, decide rows, and commit transactions under /data-transfer.",
    steps: [
      ["Navigate to Import", "Access /data-transfer?tab=import (or /import); DataTransfer renders the segmented import view."],
      ["Inspect headers", "User selects a CSV file; useImportHeadersMutation sends file to POST /api/imports/headers."],
      ["Map columns", "User maps CSV columns to Date, Amount, Merchant (required) and Category (optional)."],
      ["Create import session", "useCreateImportSessionMutation sends mapping + file to POST /api/imports/sessions, returning a session ID."],
      ["Preview & decide rows", "Interactive table displays rows with validation errors, duplicate warnings, and merchant rule suggestions."],
      ["Record a decision", "PATCH /api/imports/sessions/:id/rows/:rowIndex saves the decision and any category correction. The returned preview replaces cached rows."],
      ["Commit the session", "POST /api/imports/sessions/:id/commit persists accepted rows and refreshes the session, list and affected financial views."]
    ]
  },
  {
    id: "import-refresh",
    category: "Receipts, import & export",
    name: "Recover an interrupted import",
    purpose: "Reconcile the preview with the expenses that reached the server.",
    steps: [
      ["Resume", "Read the saved session and its row decisions before making another change."],
      ["Handle interruptions", "A missing response or server error can follow partial writes. Refresh the session and list to check the result."],
      ["Refresh totals", "If the count is uncertain or positive, invalidate expenses, budgets, reports, charts, income summary and income insights."],
      ["Avoid extra requests", "A confirmed zero count skips the financial refresh. A client error below 500 returns before invalidation."]
    ]
  },
  {
    id: "export-data",
    category: "Receipts, import & export",
    name: "Data export & on-demand management",
    purpose: "CSV/JSON exports with mandatory date bounds, synchronous downloads, background polling, and portal menus.",
    steps: [
      ["Navigate to Export", "Access /data-transfer?tab=export (or /export); DataTransfer renders the segmented export panel."],
      ["Configure parameters", "Choose CSV or JSON for one domain. All requires JSON. Only a budgets-only export can omit the dates."],
      ["Submit export", "useCreateExportMutation sends POST /api/export with responseType blob."],
      ["Immediate sync download", "Small exports (< 5,000 rows) download immediately via blob URL and save a persistent record in MongoDB."],
      ["Background queued export", "Large exports (>= 5,000 rows) return 202 Queued; useExportRequestsQuery polls status every 3 seconds."],
      ["Portal action menu", "Past exports render in a 3-item scrollable card container with a portal menu preventing scrollbar clipping."],
      ["On-demand download & delete", "Users download ready exports via downloadExportFile (authenticated Axios) or delete them via useDeleteExportMutation."]
    ]
  },
  {
    id: "charts",
    category: "Analysis & insights",
    name: "View a chart & its insight",
    purpose: "Three lazy chart pages, keepPreviousData transitions, and dual backend/browser insight derivation.",
    steps: [
      ["Lazy load bundle", "Hovering or touching the Charts navigation item prefetches the charts chunk via prefetchCharts()."],
      ["Select the series", "Compare weeks, months or years, review category or monthly bars, or choose category distribution or spent versus remaining."],
      ["Check the period", "Only reuse compatible chart data while filters change. A new calendar period drops the old pie before the next result arrives."],
      ["QueryState rendering", "QueryState manages loading skeletons, retryable error blocks, and empty dataset views."],
      ["Evaluate backend findings", "Charts evaluate lineFindings, barFindings, or pieFindings from GET /report."],
      ["Browser engine fallback", "If backend findings are absent, notifyChartFilterApplied invokes local rules in src/insights-engine to generate insights."]
    ]
  },
  {
    id: "chart-period",
    category: "Analysis & insights",
    name: "Change the chart month or year",
    purpose: "Keep the chart and its explanation on the same period.",
    steps: [
      ["Load filters", "GET /chart/getloggedyears supplies year choices for trend and comparison views."],
      ["Select a series", "The chart query key incorporates the filters. The comparison pie sends month=YYYY-MM for the device calendar."],
      ["Switch periods", "Stop showing the previous pie while the new period loads. Preserve a deliberately selected historical filter."],
      ["Update insights", "Use the matching report’s chart findings or calculate local observations from the new series."]
    ]
  },
  {
    id: "budget-insights",
    category: "Analysis & insights",
    name: "Budget Insights: one report, four panels",
    purpose: "Derives financial health score, anomalies, category variances, and forecasts from one cached GET /report.",
    steps: [
      ["Check report month", "useReport keys GET /report by month. If metadata.reportPeriod differs, wait for the matching report before showing the cards."],
      ["Health score card", "Displays the 0 to 100 deterministic financial health score and status category."],
      ["Spending anomalies", "Analyzers detect abnormal category spending spikes relative to historical averages."],
      ["Category budget variances", "Displays budget allocations against actual spend, highlighting overdrawn categories."],
      ["Read the forecast", "The backend estimates the current month and uses a robust Theil–Sen trend for future spending."],
      ["Refresh analysis", "A calendar change or a financial write can trigger a fresh report without another manual expense edit."]
    ]
  },
  {
    id: "income-insights",
    category: "Analysis & insights",
    name: "Income Insights",
    purpose: "Visualizes earnings stability, runway duration, and Indian financial year savings metrics.",
    steps: [
      ["Check each period", "Income summary, insights and paged rows compare any returned periodStart with the requested start. A mismatched response stays hidden until the periods align."],
      ["Current month vs FY", "Users toggle between current calendar month and Indian financial year (April to March) views."],
      ["Read runway in days", "The insights response estimates how many days the remaining balance can cover at the average daily spending rate."],
      ["Savings rate", "Calculates net savings percentage: (Total Income - Total Expenses) / Total Income."],
      ["Source dependency", "Displays diversification breakdown across employer, freelance, investment, and other sources."]
    ]
  },
  {
    id: "ai-monthly-summary",
    category: "Analysis & insights",
    name: "AI monthly summary (opt-in)",
    purpose: "An opt-in monthly narrative built from report facts, with a template fallback.",
    steps: [
      ["Check opt-in", "GET /sia/monthly-summary/preferences reads consent. PUT on the same route changes optedIn."],
      ["Request a summary", "Generate sends POST /sia/monthly-summary/generate for the active month."],
      ["Check the facts", "The server builds a template first. If a provider is available, the generated text must pass the cited-fact checks."],
      ["Render the result", "Show the returned narrative, which may come from the model or the fallback template."],
      ["Change months", "After generation, refresh the opt-in and usage count. The summary card remounts for the new month after its report is ready."]
    ]
  },
  {
    id: "browser-insight",
    category: "Analysis & insights",
    name: "Browser insight from expense data",
    purpose: "Deterministic local rules engine evaluating spending anomalies instantly in the browser.",
    steps: [
      ["Receive expenses", "ExpensesPage or chart filters trigger notifyExpensesLoaded with active transaction records."],
      ["Compute statistics", "src/insights-engine calculates weekly velocity, top category shares, and day-over-day changes."],
      ["Evaluate rule catalog", "Engine runs data through rules: WeekendSpikeRule, CategoryDominanceRule, and BudgetCreepRule."],
      ["Pick top insight", "Rules are scored by priority; the highest-ranking finding is selected for display."],
      ["Render insight card", "InlineExpenseInsight renders an accessible callout card directly above the transaction list."]
    ]
  },
  {
    id: "sia-ask",
    category: "SIA assistant",
    name: "Ask SIA a question",
    purpose: "Natural-language financial Q&A with an answer renderer, grounding disclosure, and suggestion chips.",
    steps: [
      ["Open SIA drawer", "Clicking the floating SIA launcher opens the slide-out SiaPanel managed by SiaLauncherContext."],
      ["Display suggestions", "SiaSuggestions renders context-aware prompt chips ('How much did I spend this month?')."],
      ["Send message", "useSiaAskMutation POSTs the question and active session ID to /sia/ask with Bearer token."],
      ["Ground the answer", "The backend can resolve supported questions from financial facts before using a provider."],
      ["Render the response", "The panel receives an answer, grounding and session ID together and updates the conversation."],
      ["Show grounding disclosure", "SiaGroundingDisclosure indicates which dates and financial categories grounded the answer."]
    ]
  },
  {
    id: "sia-access",
    category: "SIA assistant",
    name: "Check SIA availability",
    purpose: "Separate runtime readiness, user preferences and summary consent.",
    steps: [
      ["Check", "GET /sia/status tells the panel which capabilities are configured."],
      ["Read preference", "GET /sia/preferences returns whether the user has enabled the assistant."],
      ["Update", "PUT /sia/preferences changes assistant access. Monthly summary consent has its own endpoint."],
      ["Handle unavailability", "A ready status can still be followed by a failed provider request. Keep the draft available for review."]
    ]
  },
  {
    id: "sia-history",
    category: "SIA assistant",
    name: "SIA history, new chats & settings",
    purpose: "Managing multi-turn conversation sessions, clearing chat history, and configuring SIA preferences.",
    steps: [
      ["Load sessions", "useSiaSessionsQuery fetches past conversations via GET /sia/sessions."],
      ["Select chat", "Selecting a session loads message history via useSiaSessionMessagesQuery."],
      ["Start new chat", "Clicking 'New Chat' clears active session state and resets the drawer to initial suggestion prompts."],
      ["Delete session", "useSiaDeleteSessionMutation sends DELETE /sia/sessions/:id and invalidates the session list."],
      ["Clear all history", "useDeleteSiaHistoryMutation wipes all stored SIA conversations across devices."],
      ["Manage access", "GET /sia/preferences reads the enabled setting. PUT /sia/preferences changes it."]
    ]
  },
  {
    id: "sia-voice",
    category: "SIA assistant",
    name: "SIA voice input & listen-aloud",
    purpose: "Web Audio recording with animated visualizer, backend transcription, and spoken audio playback.",
    steps: [
      ["Request microphone", "User clicks voice button; useSiaVoiceRecorder prompts for microphone access via getUserMedia."],
      ["Record with visualizer", "Audio is recorded via Web Audio API; live waveform meters visualize audio volume levels."],
      ["Transcribe audio", "POST /sia/transcriptions accepts the recorded audio and returns text for review."],
      ["Insert transcript", "Transcribed text inserts directly into SIA's chat input or prefill fields via siaTranscriptInsertion."],
      ["Listen-aloud playback", "SiaSpeakButton uses browser speech synthesis to read SIA's response aloud to the user."]
    ]
  },
  {
    id: "quick-add",
    category: "SIA assistant",
    name: "Turn text into an expense draft",
    purpose: "Check the parsed values before any financial write.",
    steps: [
      ["Describe", "Type a purchase or review a voice transcript."],
      ["Parse", "POST /sia/parse-expense returns suggested fields for the add form."],
      ["Review", "Confirm the merchant, amount, date and category. Correct any missing or mistaken values."],
      ["Save", "Submit the ordinary expense form to persist the reviewed transaction."]
    ]
  },
  {
    id: "web-push",
    category: "Notifications",
    name: "Enable web push",
    purpose: "Registering FCM push tokens with privacy preferences and service worker handling.",
    steps: [
      ["Show permission modal", "App checks useWebPush; if unprompted, it presents the Notification Privacy modal."],
      ["Select privacy level", "User chooses whether lock-screen notification previews should show expense names and amounts."],
      ["Dynamic SDK load", "Accepting dynamically imports Firebase FCM SDK (firebase-push chunk), avoiding initial bundle weight."],
      ["Register token", "FCM generates push token; POST /api/device-token registers token + platform: 'web'."],
      ["Save privacy flag", "Privacy preference is saved to localStorage and sent in device token registration payload."],
      ["Receive push", "Service worker receives push events, displaying privacy-safe notification cards on lock screens."]
    ]
  },
  {
    id: "native-push",
    category: "Notifications",
    name: "Native push (Capacitor)",
    purpose: "Registers mobile device tokens when the application runs inside Capacitor native shells.",
    steps: [
      ["Detect platform", "useNativePush checks if window.Capacitor is defined and platform is native (iOS/Android)."],
      ["Request permissions", "Invokes Capacitor PushNotifications.requestPermissions() to obtain device notification authorization."],
      ["Listen for token", "Listens for 'registration' event, receiving APNS (iOS) or FCM (Android) device token."],
      ["Register device", "POST /api/device-token sends token, platform: 'android' | 'ios', and user ID to backend."],
      ["Listen for clicks", "Attaches 'pushNotificationActionPerformed' listener to route user directly to recurring or budget screens."]
    ]
  },
  {
    id: "notification-prefs",
    category: "Notifications",
    name: "Notification preferences",
    purpose: "Per-type switches, preview levels, and quiet hours, saved as partial updates.",
    steps: [
      ["Load preferences", "/notification-preferences loads user preferences via GET /api/notification-preferences."],
      ["Configure types", "Toggles for recurring expenses, ended recurring schedules, and category budget overspend alerts."],
      ["Choose a preview", "Each type can follow the device setting, hide details or always show the detailed preview."],
      ["Configure quiet hours", "Configure quiet hours window (default 22:00 to 07:00) during which notifications are suppressed."],
      ["Save changes", "useSaveNotificationPreferencesMutation sends partial updates via PUT /api/notification-preferences."]
    ]
  }
];

const stagePalette = [
  ["var(--cyan-soft)", "var(--cyan)"],
  ["var(--violet-soft)", "var(--violet)"],
  ["var(--orange-soft)", "var(--orange)"],
  ["var(--rose-soft)", "var(--rose)"],
  ["var(--green-soft)", "var(--green)"],
  ["var(--cyan-soft)", "var(--cyan)"]
];

const moduleList = document.getElementById("module-list");
const moduleTitle = document.getElementById("module-title");
const modulePurpose = document.getElementById("module-purpose");
const moduleDetail = document.getElementById("module-detail");
const moduleOwner = document.getElementById("module-owner");
const moduleFlow = document.getElementById("module-flow");
const workflowSelect = document.getElementById("workflow-select");
const workflowCategory = document.getElementById("workflow-category");
const workflowTitle = document.getElementById("workflow-title");
const workflowPurpose = document.getElementById("workflow-purpose");
const workflowSteps = document.getElementById("workflow-steps");
const stepCount = document.getElementById("step-count");
const themeToggle = document.getElementById("theme-toggle");

let selectedModule = modules[0].id;
let selectedWorkflow = workflows[0].id;

function renderModuleTabs() {
  if (!moduleList.children.length) {
    modules.forEach((module, index) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "module-tab";
      button.id = `module-tab-${module.id}`;
      button.dataset.module = module.id;
      button.setAttribute("role", "tab");
      button.setAttribute("aria-controls", "module-panel");

      const number = document.createElement("span");
      number.className = "tab-index";
      number.textContent = String(index + 1).padStart(2, "0");

      const copy = document.createElement("span");
      copy.className = "tab-copy";
      const label = document.createElement("strong");
      label.textContent = module.short;
      const owner = document.createElement("small");
      owner.textContent = module.owner;
      copy.append(label, owner);
      button.append(number, copy);

      button.addEventListener("click", () => {
        selectedModule = module.id;
        renderModuleTabs();
        renderModule();
      });

      button.addEventListener("keydown", (event) => {
        if (!["ArrowDown", "ArrowRight", "ArrowUp", "ArrowLeft"].includes(event.key)) return;
        event.preventDefault();
        const direction = ["ArrowDown", "ArrowRight"].includes(event.key) ? 1 : -1;
        const currentIndex = modules.findIndex((item) => item.id === selectedModule);
        const nextIndex = (currentIndex + direction + modules.length) % modules.length;
        selectedModule = modules[nextIndex].id;
        renderModuleTabs();
        renderModule();
        document.getElementById(`module-tab-${selectedModule}`)?.focus();
      });

      moduleList.appendChild(button);
    });
  }

  moduleList.querySelectorAll(".module-tab").forEach((button) => {
    button.setAttribute("aria-selected", String(button.dataset.module === selectedModule));
  });
}

function renderModule() {
  const module = modules.find((item) => item.id === selectedModule) ?? modules[0];
  moduleTitle.textContent = module.name;
  modulePurpose.textContent = module.purpose;
  moduleDetail.textContent = module.detail;
  moduleOwner.textContent = module.owner;
  document.getElementById("module-panel").setAttribute("aria-labelledby", `module-tab-${module.id}`);
  moduleFlow.replaceChildren();

  module.stages.forEach((stage, index) => {
    const stageElement = document.createElement("div");
    stageElement.className = "flow-stage";
    stageElement.style.setProperty("--stage-bg", stagePalette[index % stagePalette.length][0]);
    stageElement.style.setProperty("--stage-color", stagePalette[index % stagePalette.length][1]);

    const stageLabel = document.createElement("span");
    stageLabel.textContent = stage[0];
    stageElement.appendChild(stageLabel);

    stage.slice(1).forEach((node) => {
      const nodeElement = document.createElement("div");
      nodeElement.className = "stage-node";
      nodeElement.textContent = node;
      stageElement.appendChild(nodeElement);
    });

    moduleFlow.appendChild(stageElement);

    if (index < module.stages.length - 1) {
      const arrow = document.createElement("span");
      arrow.className = "stage-arrow";
      arrow.setAttribute("aria-hidden", "true");
      moduleFlow.appendChild(arrow);
    }
  });
}

function buildWorkflowControls() {
  workflowSelect.replaceChildren();
  workflowCategory.replaceChildren();

  let currentCategory = null;
  let currentGroup = null;

  workflows.forEach((workflow) => {
    if (workflow.category !== currentCategory) {
      currentCategory = workflow.category;
      currentGroup = document.createElement("optgroup");
      currentGroup.label = workflow.category;
      workflowSelect.appendChild(currentGroup);

      const groupLabel = document.createElement("span");
      groupLabel.className = "workflow-group-label";
      groupLabel.textContent = workflow.category;
      workflowCategory.appendChild(groupLabel);
    }

    const option = document.createElement("option");
    option.value = workflow.id;
    option.textContent = workflow.name;
    currentGroup.appendChild(option);

    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = "workflow-chip";
    chip.dataset.workflow = workflow.id;
    chip.setAttribute("aria-pressed", String(workflow.id === selectedWorkflow));
    chip.textContent = workflow.name;
    chip.addEventListener("click", () => {
      selectedWorkflow = workflow.id;
      workflowSelect.value = selectedWorkflow;
      renderWorkflowChips();
      renderWorkflow();
    });
    workflowCategory.appendChild(chip);
  });
}

function renderWorkflowChips() {
  document.querySelectorAll(".workflow-chip").forEach((chip) => {
    chip.setAttribute("aria-pressed", String(chip.dataset.workflow === selectedWorkflow));
  });
}

function renderWorkflow() {
  const workflow = workflows.find((item) => item.id === selectedWorkflow) ?? workflows[0];
  workflowTitle.textContent = workflow.name;
  workflowPurpose.textContent = workflow.purpose;
  stepCount.textContent = workflow.steps.length;
  workflowSteps.replaceChildren();

  workflow.steps.forEach(([title, detail]) => {
    const item = document.createElement("li");
    item.className = "workflow-step";

    const copy = document.createElement("div");
    copy.className = "step-copy";
    const heading = document.createElement("strong");
    heading.textContent = title;
    const paragraph = document.createElement("p");
    paragraph.textContent = detail;
    copy.append(heading, paragraph);
    item.appendChild(copy);
    workflowSteps.appendChild(item);
  });
}

workflowSelect.addEventListener("change", (event) => {
  selectedWorkflow = event.target.value;
  renderWorkflowChips();
  renderWorkflow();
});

const storedTheme = localStorage.getItem("balensia-architecture-theme");
if (storedTheme === "light") {
  document.body.dataset.theme = "light";
}

themeToggle.addEventListener("click", () => {
  const nextTheme = document.body.dataset.theme === "light" ? "dark" : "light";
  document.body.dataset.theme = nextTheme;
  localStorage.setItem("balensia-architecture-theme", nextTheme);
  themeToggle.setAttribute("aria-label", `Switch to ${nextTheme === "light" ? "dark" : "light"} theme`);
});

renderModuleTabs();
renderModule();
buildWorkflowControls();
renderWorkflow();

// Smooth scrolling: clicking header navigation or in-page anchors scrolls smoothly
// directly to the section heading, leaving a clean, comfortable 20px gap below the sticky header.
function initSmoothScroll() {
  const header = document.querySelector(".site-header");

  document.querySelectorAll('a[href^="#"]').forEach((anchor) => {
    anchor.addEventListener("click", (event) => {
      const targetId = anchor.getAttribute("href");
      if (!targetId || targetId === "#") return;

      if (targetId === "#top") {
        event.preventDefault();
        window.scrollTo({ top: 0, behavior: "smooth" });
        history.pushState(null, "", "#top");
        return;
      }

      const targetElement = document.querySelector(targetId);
      if (!targetElement) return;

      event.preventDefault();

      const headerHeight = header ? header.offsetHeight : 76;
      const heading = targetElement.querySelector(".section-heading") || targetElement;
      const headingTop = heading.getBoundingClientRect().top + window.scrollY;
      const scrollTarget = headingTop - headerHeight - 20;

      window.scrollTo({
        top: Math.max(0, scrollTarget),
        behavior: "smooth"
      });

      history.pushState(null, "", targetId);
    });
  });
}

// Active navigation highlight based on current scroll position
function initActiveNavSpy() {
  const navLinks = document.querySelectorAll(".desktop-nav a");
  const sections = Array.from(navLinks)
    .map((link) => {
      const id = link.getAttribute("href");
      return id && id.startsWith("#") ? document.querySelector(id) : null;
    })
    .filter(Boolean);

  if (!sections.length) return;

  const onScroll = () => {
    const header = document.querySelector(".site-header");
    const headerHeight = header ? header.offsetHeight : 76;
    const scrollY = window.scrollY + headerHeight + 50;

    let currentSection = null;
    sections.forEach((section) => {
      const heading = section.querySelector(".section-heading") || section;
      const top = heading.getBoundingClientRect().top + window.scrollY;
      if (scrollY >= top) {
        currentSection = section;
      }
    });

    navLinks.forEach((link) => {
      const targetId = link.getAttribute("href");
      const isCurrent = currentSection && targetId === `#${currentSection.id}`;
      link.classList.toggle("active", Boolean(isCurrent));
    });
  };

  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();
}

initSmoothScroll();
initActiveNavSpy();
