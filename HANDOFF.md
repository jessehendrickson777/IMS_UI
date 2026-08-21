# IMS UI — Backend Integration Handoff

Front end for the forklift/dock scanning workflow. React 18 + Vite, no router, no
state library, no API layer yet.

**Current status: the submit flow is built, against a stub.** The operator can
complete a load and submit it; `src/services/imsApi.js` fakes the network call.
Replacing that one function with a real request is the main remaining work — the
loading, error, retry and success states around it already exist.

---

## Running it

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # outputs to dist/
```

---

## Flow

```
Selection ─> Confirmation ─> Scan Dock Door ─> Scan Trailer ─> Scan Boxes ─> Submitted ─> Selection
  (load / unload)                                                  │
                                                                   └─> Discard (confirm) ─> Selection
Selection ─> Confirmation ───────────────────────────────────> Scan Boxes ─> Submitted ─> Selection
  (tipper)                                                (no dock door / trailer)
```

Stages are a single string in `App.jsx` (`stage`), not URL routes. The tipper path
skips the dock door and trailer steps entirely — **payloads for tipper have `null`
for both**.

## Files

| Path                                    | Role                                                      |
| --------------------------------------- | --------------------------------------------------------- |
| `src/App.jsx`                           | All state. Stage machine, every handler, payload builder. |
| `src/components/SelectionScreen.jsx`    | Pick operation type                                       |
| `src/components/ConfirmationScreen.jsx` | Yes/no confirm                                            |
| `src/components/ScanDockDoorScreen.jsx` | Dock door barcode                                         |
| `src/components/ScanTrailerScreen.jsx`  | Trailer barcode                                           |
| `src/components/ScanBoxesScreen.jsx`    | Repeating box scans, running list, submit / discard        |
| `src/components/SubmittedScreen.jsx`    | Success confirmation after the server accepts             |
| `src/hooks/useScannerInput.js`          | All barcode-scanner input handling                        |
| `src/utils/ids.js`                      | Client-side session GUID                                  |
| `src/services/imsApi.js`                | **Backend boundary — replace the stub here**              |

`App.jsx` is the only stateful component. Screens are presentational — they take
values and callbacks as props and own nothing but local UI state. **All backend
work belongs in `App.jsx`**; the screens should not need to change.

---

## The data

State lives in `App.jsx`. Timestamps are **ISO 8601 / UTC** (`toISOString()`).
Box rows carry a second `displayTime` field which is locale-formatted for the
on-screen list only — **do not persist it, do not parse it.**

`buildSessionPayload()` in `App.jsx` assembles the whole session in the shape the
API should receive:

```json
{
  "sessionId": "9f1c7e2a-4b8d-4f3a-9c21-7e5d0b6a1c34",
  "operationType": "load",
  "startedAt": "2026-08-21T16:42:03.118Z",
  "completedAt": "2026-08-21T16:58:44.902Z",
  "dockDoor": { "barcode": "DD-12", "scannedAt": "2026-08-21T16:42:11.004Z" },
  "trailer": { "barcode": "TR-4482", "scannedAt": "2026-08-21T16:42:29.771Z" },
  "boxes": [
    { "barcode": "BX-00019", "scannedAt": "2026-08-21T16:43:02.551Z" },
    { "barcode": "BX-00020", "scannedAt": "2026-08-21T16:43:07.883Z" }
  ]
}
```

`operationType` is one of `load` | `unload` | `tipper`. For `tipper`, `dockDoor`
and `trailer` are both `null`.

Boxes are stored **newest-first** (prepended) because the UI shows most-recent at
top. Reverse if you want chronological order on the wire.

### sessionId

Generated client-side in `src/utils/ids.js` when the operation is confirmed, and
included in the payload deliberately: **treat it as an idempotency key.** A
handheld that loses wifi mid-submit will retry the same `sessionId`, and the
backend should recognise it rather than record the load twice. It falls back to a
hand-rolled v4 UUID when `crypto.randomUUID()` is unavailable (non-HTTPS hosts).

---

## The four integration seams

All in `App.jsx`. Each is currently a local state update.

**1. `handleDockDoorScanned(barcode)`** — dock door scanned. Validate the barcode
is a real dock door and reject early if not, rather than letting a bad value
propagate through the whole session.

**2. `handleTrailerScanned(barcode)`** — trailer scanned. Same. This is also the
natural place to fetch a manifest / expected box count if that exists.

**3. `handleBoxScanned(barcode)`** — one box. This is the hot path; an operator
may hit it hundreds of times per load. If you post per-scan, it must be
fire-and-forget with a retry queue — it cannot block the UI, because the next
scan may arrive within a second.

**4. `submitSession(payload)` in `src/services/imsApi.js`** — the real work.
`handleSubmit()` in `App.jsx` already calls it and handles everything around it;
replace the stub body with the actual request (a commented `fetch` example is in
the file). Throw or reject on a non-OK response — the caller depends on that to
show the error and keep the scans.

**Do not move the state-clearing.** `handleSubmit` clears the session only after
`submitSession` resolves. If a submit fails, the operator's scans are still there
and the UI offers a retry. Clearing earlier means a failed submit silently
destroys a whole trailer's worth of work, which is the single worst bug this app
can have.

### Testing the failure path

In the browser console:

```js
window.__imsForceSubmitFailure = true;   // submits now fail
window.__imsForceSubmitFailure = false;  // back to succeeding
```

Confirm that a failed submit keeps the scan list intact and that retrying works.

---

## Open decisions

Not implemented, because they need a backend answer or a warehouse-process
decision. Roughly in priority order:

1. **No operator identity.** Nothing records _who_ scanned. Since the point of the
   dock door step is tracking warehouse usage, you likely want operator + shift on
   the payload. Needs a login or badge-scan step that does not exist yet.
2. **No persistence.** State is in-memory only. Backgrounding the app, a reload,
   or a battery-saver kill loses an in-progress load — a real risk on a handheld,
   and painful at fifty boxes in. Wants `sessionStorage` or IndexedDB, ideally
   with resume-on-reopen.
3. **No offline queue.** Submit is one request at the end of a session. In a dead
   zone it fails and the operator must wait and retry, holding a full session in
   memory. If dead zones are common, this wants a queue that drains later.
4. **Duplicate scans are accepted silently.** The same box scanned twice creates
   two rows. Reject at scan time, warn, or dedupe server-side?
5. **No barcode validation.** All three prompts accept any string, so scanning a
   box at the trailer prompt is silently recorded as a trailer. Fixable in the UI
   if dock doors / trailers / boxes have distinguishable formats — needs the
   barcode scheme.
6. **Removals are not recorded.** An operator can remove a mis-scanned row (see
   below), and the removed box simply never reaches the payload. That is correct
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
  `buildSessionPayload()` maps rows down to `barcode` + `scannedAt`.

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
