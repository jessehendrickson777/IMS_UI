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
