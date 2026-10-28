# IMS UI — Backend Integration Handoff

Front end for the forklift/dock scanning workflow. React 18 + Vite, no router and
no state library — all state lives in `App.jsx`.

**Current status: the full operator workflow is built against stubs.** An operator
can provision the device, run a load or unload, scan boxes, correct mis-scans and
submit. Every network call is faked in `src/services/imsApi.js`.

The remaining work is replacing three stub functions there with real requests.
The states around them — loading, error, retry, success, offline fallbacks — are
already implemented and should not need changing.

---

## Running it

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # outputs to dist/
```

To run the dev server against the ASP.NET API on the same machine (PowerShell):

```powershell
$env:IMS_API_URL = "https://localhost:7xxx"   # the API's https URL from launchSettings.json
npm run dev
```

The dev server then forwards `/api` to the API, so requests stay same-origin as
they are in production. Without `IMS_API_URL` there is no proxy.

## Deployment

Hosted the same way as the Mileage app (`Mileage_App_ASP.NET`, see its
`docs/DEPLOYMENT.md`): one ASP.NET Core application on IIS, against SQL Server,
serving both the JSON API under `/api` and this front end as static files from
its `wwwroot`. There is no Node.js on the server. `npm run build` runs on the
build machine, and `dist/` is copied into the API's `wwwroot` before
`dotnet publish`.

- **Host it at the root of its own IIS site**, such as `https://ims.example.org/`,
  not under a path of another site. Assets load from `/assets/…` and API calls
  go to `/api/…`, both root-relative.
- **`base` in `vite.config.js` is `/`.** Only the GitHub Pages demo build
  (`.github/workflows/static.yml`) overrides it, with `IMS_BASE_PATH=/IMS_UI/`.
  A base that does not match where the page is served makes every asset 404,
  and the page loads blank with no error.
- **`dist/` is build output** and is not committed.
- **HTTPS, with a certificate the handhelds trust**, as for Mileage.
- **Pick the final host name before rollout.** The warehouse a device is
  provisioned for lives in `localStorage`, which belongs to the origin, so
  changing the host name later sends every handheld back to Warehouse Setup.

### What the API has to do for the front end

Copy the static-file arrangement from the Mileage app's `Program.cs`:

- `UseDefaultFiles()` and `UseStaticFiles()`, sending `Cache-Control: no-cache`
  on `.html`. Script and stylesheet names are content-hashed, so they keep the
  default caching. As with Mileage, a handheld that is never reloaded keeps
  running the previous front end after a release.
- **A JSON 404 for unmatched `/api/{**path}`**, alongside
  `MapFallbackToFile("index.html")`. Without it, a request to an endpoint that
  does not exist gets the page back with a 200. The submit example in
  `imsApi.js` refuses any response that is not JSON echoing the `sessionId`.
- `Cache-Control: no-store` on `/api` responses.
- Errors as JSON `{ "error": "…" }`, one sentence written for the operator. The
  UI shows it followed by "Your N scans are still here — try again."

### Authentication — decide before building the API

The Mileage API requires a signed-in user on every endpoint by default (the
`FallbackPolicy` in its `Program.cs`). **This UI has no sign-in screen.** An API
started from that template answers 401 to everything: submits fail (safely,
since the scans are kept) and can never succeed, and reference data silently
never refreshes.

Either mark the IMS endpoints `[AllowAnonymous]` and rely on the network
(reachable from warehouse Wi-Fi only), or add a sign-in step to the UI first.
A sign-in step would also settle open decision 1, operator identity.

---

## Flow

```
[first run only] Warehouse Setup ─> Selection

Selection ─> Confirmation ─> Scan Dock Door ─> Scan Trailer ─> Scan Boxes ─> Submitted ─> Selection
  (load / unload)                                                  │
                                                                   └─> Discard (confirm) ─> Selection
Selection ─> Confirmation ───────────────────────────────────> Scan Boxes ─> Submitted ─> Selection
  (tipper)                                                (no dock door / trailer)
```

An unprovisioned device short-circuits to Warehouse Setup before any stage
renders — there is no point collecting scans that cannot be attributed to a site.

Stages are a single string in `App.jsx` (`stage`), not URL routes. The tipper path
skips the dock door and trailer steps entirely — **payloads for tipper have `null`
for both**.

## Files

| Path                                      | Role                                                      |
| ----------------------------------------- | --------------------------------------------------------- |
| `src/App.jsx`                             | All state. Stage machine, every handler, payload builder. |
| `src/components/SelectionScreen.jsx`      | Pick operation type                                       |
| `src/components/ConfirmationScreen.jsx`   | Yes/no confirm                                            |
| `src/components/ScanDockDoorScreen.jsx`   | Dock door barcode                                         |
| `src/components/ScanTrailerScreen.jsx`    | Trailer barcode                                           |
| `src/components/AppHeader.jsx`            | Shared header, incl. the always-visible warehouse badge   |
| `src/components/WarehouseSetupScreen.jsx` | First-run device provisioning                             |
| `src/components/ScanBoxesScreen.jsx`      | Box scans, commodity tally, submit / discard              |
| `src/components/SubmittedScreen.jsx`      | Success confirmation after the server accepts             |
| `src/hooks/useScannerInput.js`            | All barcode-scanner input handling                        |
| `src/utils/ids.js`                        | Client-side session GUID                                  |
| `src/utils/warehouseStore.js`             | Which warehouse this device is provisioned for            |
| `src/utils/sessionStore.js`               | The session in progress, saved on the device and resumed  |
| `src/utils/tally.js`                      | Groups scans into per-commodity counts                    |
| `src/services/referenceData.js`           | Cached commodity / warehouse lists, fail-open lookups     |
| `src/services/imsApi.js`                  | **Backend boundary — replace the stubs here**             |

`App.jsx` is the only stateful component. Screens are presentational — they take
values and callbacks as props and own nothing but local UI state.

Backend work is confined to two places: **network calls go in
`src/services/imsApi.js`**, and the handlers that call them are in `App.jsx`. The
screen components should not need to change.

---

## The data

State lives in `App.jsx`. Timestamps are **ISO 8601 / UTC** (`toISOString()`).
Box rows carry a second `displayTime` field which is locale-formatted for the
on-screen list only — **do not store it server-side, do not parse it.** It is
not in the payload; the device saves it only to redraw a resumed session.

`buildSessionPayload()` in `App.jsx` assembles the whole session in the shape the
API should receive:

```json
{
  "sessionId": "9f1c7e2a-4b8d-4f3a-9c21-7e5d0b6a1c34",
  "warehouseId": "83",
  "operationType": "load",
  "startedAt": "2026-08-21T16:42:03.118Z",
  "completedAt": "2026-08-21T16:58:44.902Z",
  "dockDoor": { "barcode": "DD-12", "scannedAt": "2026-08-21T16:42:11.004Z" },
  "trailer": { "barcode": "TR-4482", "scannedAt": "2026-08-21T16:42:29.771Z" },
  "boxes": [
    { "barcode": "UT-100", "scannedAt": "…", "unrecognised": false },
    { "barcode": "UT-100", "scannedAt": "…", "unrecognised": false },
    { "barcode": "SW-200", "scannedAt": "…", "unrecognised": false }
  ]
}
```

`operationType` is one of `load` | `unload` | `tipper`. For `tipper`, `dockDoor`
and `trailer` are both `null`.

Boxes are stored **newest-first** (prepended) because the UI shows most-recent at
top. Reverse them if chronological order is wanted on the wire.

### Box barcodes are commodity types, not unique boxes

**Repeated barcodes are expected and correct.** A barcode identifies what a box
contains (Unprocessed Textiles, Salvage Wares, …), so twenty boxes of the same
commodity produce twenty identical barcodes. Do not dedupe them, and do not treat
repeats as an error.

The payload is deliberately **one row per scan** rather than counts per commodity.
Counts are a `GROUP BY` away, but per-scan timing cannot be recovered from
counts — and that timing is what yields throughput, how long a trailer took, and
the only remaining signal of a scanner double-trigger. The UI shows a tally; the
wire keeps the detail.

A consequence worth knowing: because barcodes repeat, **an accidental double-scan
is indistinguishable from two real boxes.** Nothing downstream can detect it. If
counts start looking inflated, check the scanners' re-read delay setting.

### warehouseId

Identifies the site the work happened at. Set once per device during
provisioning, and sent on every session. See "Warehouse assignment" below.

### unrecognised

`true` when the barcode was not present in the device's commodity list at the
moment it was scanned, and the operator chose to record it anyway. It means "this
device did not recognise the code", not "this code is invalid" — a device running
a stale list will flag legitimate new commodities. See the reference data section.

### sessionId

Generated client-side in `src/utils/ids.js` when the operation is confirmed, and
included in the payload deliberately: **treat it as an idempotency key.** A
handheld that loses wifi mid-submit will retry the same `sessionId`, and the
backend should recognise it rather than record the load twice — **and answer it
with the same success as the first time, not a 409.** The first attempt may
have landed with only its response lost; an error tells the operator a recorded
load failed, and every retry then fails the same way. `completedAt` differs
between attempts, so match on `sessionId` alone. It falls back to a
hand-rolled v4 UUID when `crypto.randomUUID()` is unavailable (non-HTTPS hosts).

---

## The four integration seams

Seams 1–3 are handlers in `App.jsx` that currently only update local state — they
are the hooks for validation or per-scan posting, if either is wanted. Seam 4 is
the submit itself, and is the one that has to be implemented.

**1. `handleDockDoorScanned(barcode)`** — dock door scanned. Validate the barcode
is a real dock door and reject early if not, rather than letting a bad value
propagate through the whole session.

**2. `handleTrailerScanned(barcode)`** — trailer scanned. Same. This is also the
natural place to fetch a manifest / expected box count if that exists.

**3. `handleBoxScanned(barcode)`** — one box. This is the hot path; an operator
may hit it hundreds of times per load. Posting per-scan here must be
fire-and-forget with a retry queue — it cannot block the UI, because the next
scan may arrive within a second.

**4. `submitSession(payload)` in `src/services/imsApi.js`** — the real work.
`handleSubmit()` in `App.jsx` already calls it and handles everything around it;
replace the stub body with the actual request (a commented `fetch` example is in
the file, with the timeout and response checks it needs). Throw or reject on a
non-OK response — the caller depends on that to show the error and keep the
scans. The example expects `POST /api/sessions` to answer 2xx with
`{ "sessionId": "…" }`.

**Do not move the state-clearing.** `handleSubmit` clears the session only after
`submitSession` resolves. If a submit fails, the operator's scans are still there
and the UI offers a retry. Clearing earlier means a failed submit silently
destroys a whole trailer's worth of work, which is the single worst bug this app
can have.

### Reference data — two more endpoints

`fetchCommodities()` and `fetchWarehouses()` in `imsApi.js`, consumed through
`src/services/referenceData.js`. Both are optional: the app works with neither
implemented.

Expected shapes:

```
GET /api/commodities  ->  [{ "barcode": "UT-100", "label": "Unprocessed Textiles" }]
GET /api/warehouses   ->  [{ "id": "83", "label": "Warehouse 83" }]
```

The rules the client follows, which the API should not fight:

- **Cache-first.** Lists are read synchronously from `localStorage` and refreshed
  in the background. Scanning never waits on a request, because warehouses have
  dead zones.
- **An empty response is ignored, not cached.** Far more likely a misconfigured
  endpoint than an instruction to forget the list.
- **Unknown codes warn, they do not block.** If a commodity is added server-side
  and a handheld has not refreshed, strict rejection would stop work on the
  floor. The operator gets a prompt and can add it anyway; the row is flagged
  `unrecognised: true`. The prompt comes once per code per load: further boxes
  of a code already added anyway go straight in, still flagged. **A report on
  those flags is the way to find devices running stale lists** — worth building.
- **Warehouses ship with a seed** (`WAREHOUSE_SEED`, currently 81/83/84/85/86/89)
  because the list is needed at first run with no cache and possibly no network.
  Commodities deliberately have no seed: a stale bundled list would look like
  real validation and give false confidence about which codes are valid.
- **Give the server's warehouses the seed's ids** (`"81"`, `"83"`, …, strings).
  A device provisioned from the seed sends exactly those as `warehouseId`.

### Warehouse assignment, and where it should end up

Currently chosen on the device at first run, stored under `ims.warehouseId.v1`,
shown in the header on every screen, and changeable only from the idle screen
behind a confirmation.

**This belongs on the server.** The intended long-term answer is device
registration: the handheld asks who it is and the server answers "warehouse 83",
authoritatively. The schema should allow for that — a device → warehouse
assignment — and should treat the client's `warehouseId` as a claim to validate
rather than a fact. The client-side picker then degrades into a fallback for
unregistered devices.

Until then the exposure is a mis-provisioned device silently mislabelling every
record it produces. Showing it in the header is the mitigation, not a fix.

### Testing the failure path

In the browser console:

```js
window.__imsForceSubmitFailure = true; // submits now fail
window.__imsForceSubmitFailure = false; // back to succeeding
```

Confirm that a failed submit keeps the scan list intact and that retrying works.

Reloading the page partway through a load should reopen it on the same screen
with the same scans; submitting or discarding it, then reloading, should open on
Selection.

---

## Open decisions

Not implemented, because they need a backend answer or a warehouse-process
decision. Roughly in priority order:

1. **No operator identity.** Nothing records _who_ scanned. Since the point of the
   dock door step is tracking warehouse usage, operator + shift are likely wanted
   on the payload. Needs a login or badge-scan step that does not exist yet.
2. **No offline queue.** Submit is one request at the end of a session. In a dead
   zone it fails and the operator must wait and retry; the session is kept on the
   device meanwhile, but the operator cannot start the next one until it lands.
   If dead zones are common, this wants a queue that drains later.
3. **Dock door and trailer barcodes are still unvalidated.** Box scans are now
   checked against the commodity list, but the dock door and trailer prompts
   accept any string. Needs those barcode schemes to fix.
4. **Removals are not recorded.** An operator can remove a mis-scanned row, and
   the removed box simply never reaches the payload. That is correct
   for a single submit at the end, but if this moves to per-scan posting it
   becomes a delete/void call — and warehouse accountability may want the removal
   itself recorded ("scanned BX-19, removed it 4 seconds later") rather than
   silently erased. Worth deciding before the data model is fixed.

### Decided, for the record

- **Zero-box submits are blocked.** An empty load is always a mistake; enforced in
  both `ScanBoxesScreen` (disabled button) and `handleSubmit` (guard).
- **Submitting returns to Selection** via the success screen, rather than
  offering another trailer on the same dock door.
- **Discard requires confirmation** and is visually de-emphasised next to Submit.
- **Scans during an in-flight submit are dropped** (`handleBoxScanned` guards on
  `submitState`), because they would not be in the payload already sent and would
  then be cleared on success. The scan input is disabled at the same time.
- **Mis-scans are removed per-row**, with a 6-second undo bar rather than a
  confirmation dialog — a dialog on every removal is too slow for the scanning
  hot path, and the remove buttons are large enough to be mis-tapped with gloves.
  Removal is blocked during submit for the same reason scans are.
- **Box rows carry a local `id`** (`nextBoxIdRef` in `App.jsx`) used as the React
  list key and removal handle. It is deliberately not sent to the backend;
  `buildSessionPayload()` maps rows down to `barcode`, `scannedAt`,
  `unrecognised`.
- **No duplicate detection**, by design — repeated barcodes are the normal case
  for commodity codes.
- **The box list is a tally, not individual rows.** Twenty identical
  "Unprocessed Textiles" rows are unverifiable; grouped counts are what an
  operator can check against the trailer. `[−]` removes the most recent scan of
  that commodity, which is the only meaningful reading of "remove one of 20".
- **Warehouse is device config, not session data**, so `clearSession()` leaves it
  alone and it survives submits, discards and restarts.
- **The session in progress is saved on the device** (`sessionStore.js`,
  `localStorage`) while the operator is on the dock door, trailer or box
  screen, so a reload, a browser killed in the background or a battery-saver
  restart does not lose a load. It is removed on submit, discard and Start Over,
  so anything saved is unfinished work, and the app reopens straight into it
  with no resume prompt. It keeps its `sessionId`: a load resumed after the app
  died mid-submit is resubmitted under the same id, which is the case the
  idempotency rule under `sessionId` exists for. The undo bar and an unanswered
  unknown-code prompt are not saved.

---

## Scanner behaviour (read before changing input code)

`src/hooks/useScannerInput.js` handles all barcode input for all three scan
screens. It exists because keyboard-wedge scanners on handhelds break naive
inputs. Deliberate choices, each with a reason:

- **Auto-advance depends on the scanner sending an Enter (CR) suffix.** Most do by
  default; it is configurable on the device. A Tab suffix or no suffix means no
  auto-advance — that is a scanner setting, not a code bug.
- **A `document`-level keydown listener** means scans register even when the input
  has lost focus (operators tap the screen constantly). Events originating from
  the input itself are skipped so a focused scan is not counted twice.
- **`inputMode="none"`** keeps the mobile soft keyboard from covering the UI. The
  "Enter manually" button toggles it on for keying a damaged barcode by hand.
- **The barcode is read from the DOM node, not React state**, so a scanner typing
  faster than a re-render cannot submit a truncated value. Keep it that way.
- **A 300ms idle timer** clears the character buffer so stray keypresses cannot
  prefix the next scan.

Untested on production hardware. The scanner's suffix config and iOS soft-keyboard
suppression (`inputMode="none"` is unreliable on Safari) are the two things to
verify on a real device first.
