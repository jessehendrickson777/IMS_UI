// Backend boundary. This is the only file that should need to change to make the
// app talk to a real API — the calling code in App.jsx already handles the
// loading, error, retry and success states around it.

const SIMULATED_LATENCY_MS = 900;

// Set window.__imsForceSubmitFailure = true in the browser console to exercise
// the failure path (error message, retry, and scans surviving a failed submit).
function shouldSimulateFailure() {
  return typeof window !== "undefined" && window.__imsForceSubmitFailure === true;
}

// Commit one completed session. Resolves on success, throws on failure.
//
// Contract notes for the real implementation:
//   - payload.sessionId is a client-generated GUID; treat it as an idempotency
//     key so a retry after a network drop cannot record the load twice.
//   - Throw (or reject) on a non-OK response. The caller keeps the operator's
//     scans and offers a retry, and only clears them once this resolves.
export async function submitSession(payload) {
  await new Promise((resolve) => setTimeout(resolve, SIMULATED_LATENCY_MS));

  if (shouldSimulateFailure()) {
    throw new Error("Could not reach the server. Check the connection.");
  }

  // Replace everything above with the real call, e.g.:
  //
  // const response = await fetch("/api/sessions", {
  //   method: "POST",
  //   headers: { "Content-Type": "application/json" },
  //   body: JSON.stringify(payload),
  // });
  // if (!response.ok) {
  //   throw new Error(`Submit failed (${response.status})`);
  // }
  // return response.json();

  console.info("[IMS] submitSession (stub)", payload);
  return { ok: true, sessionId: payload.sessionId };
}

// ─── Reference data ────────────────────────────────────────────────────────────
//
// Both lists below are cached locally and refreshed in the background, so the app
// keeps working offline and never blocks scanning on a request. See
// src/services/referenceData.js for that logic. Returning an empty array is safe:
// the UI falls back to showing raw barcodes and accepting any scan.

// The commodity types a box can hold, e.g. Unprocessed Textiles. Boxes of the
// same commodity share a barcode, so this is a small, slow-changing lookup.
// Expected shape: [{ barcode: "…", label: "…" }]
export async function fetchCommodities() {
  await new Promise((resolve) => setTimeout(resolve, SIMULATED_LATENCY_MS));

  // const response = await fetch("/api/commodities");
  // if (!response.ok) throw new Error(`Commodity fetch failed (${response.status})`);
  // return response.json();

  // No stub data on purpose: a fake list would look like real validation and
  // give false confidence about which codes are valid.
  console.info("[IMS] fetchCommodities (stub) — returning empty list");
  return [];
}

// Warehouses this app may be provisioned for.
// Expected shape: [{ id: "83", label: "Warehouse 83" }]
//
// Unlike commodities this ships with a seed (see referenceData.js) because it is
// needed at first run, before any cache exists and possibly before the handheld
// has network. A stale warehouse list fails loudly and harmlessly — someone
// notices their site is missing — so seeding it carries no data risk.
export async function fetchWarehouses() {
  await new Promise((resolve) => setTimeout(resolve, SIMULATED_LATENCY_MS));

  // const response = await fetch("/api/warehouses");
  // if (!response.ok) throw new Error(`Warehouse fetch failed (${response.status})`);
  // return response.json();

  console.info("[IMS] fetchWarehouses (stub) — falling back to seed");
  return [];
}
