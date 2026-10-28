// The session in progress, kept on the device so it survives what a handheld
// does to a web page: a reload, the browser being killed in the background, a
// battery-saver restart. Without this, any of those loses every scan of a load.
//
// Saved only while the operator is inside a session (the dock door, trailer and
// box screens) and removed as soon as they leave one: on submit, on discard, on
// Start Over. So anything saved is unfinished work, and the app reopens straight
// into it rather than asking. A "resume?" prompt is one more thing an operator
// can answer wrong, and the box screen already has a confirmed Discard.
//
// The sessionId is saved with the scans. A load resumed after the app died
// mid-submit is resubmitted under the same id, so a submit that had in fact
// landed is recognised by the server rather than recorded twice.

const ACTIVE_SESSION_KEY = "ims.activeSession.v1";

const SESSION_STAGES = ["scan-dock-door", "scan-trailer", "scan-boxes"];
const OPERATION_TYPES = ["load", "unload", "tipper"];

export function isSessionStage(stage) {
  return SESSION_STAGES.includes(stage);
}

// The saved session, or null. Anything that does not look like one this version
// wrote is ignored rather than half-restored.
export function readActiveSession() {
  try {
    const raw = window.localStorage.getItem(ACTIVE_SESSION_KEY);
    if (!raw) return null;
    const saved = JSON.parse(raw);
    return isValidSession(saved) ? saved : null;
  } catch {
    // Storage unavailable, or corrupt JSON.
    return null;
  }
}

export function writeActiveSession(session) {
  try {
    window.localStorage.setItem(ACTIVE_SESSION_KEY, JSON.stringify(session));
  } catch {
    // Storage unavailable (private mode, quota). The session still lives in
    // React state, so the operator is not blocked — it just will not survive
    // the app being closed.
  }
}

export function clearActiveSession() {
  try {
    window.localStorage.removeItem(ACTIVE_SESSION_KEY);
  } catch {
    // Storage unavailable; there is nothing saved to remove.
  }
}

function isValidSession(saved) {
  return (
    saved !== null &&
    typeof saved === "object" &&
    typeof saved.sessionId === "string" &&
    OPERATION_TYPES.includes(saved.operationType) &&
    isSessionStage(saved.stage) &&
    // A tipper has no dock door or trailer step to be on.
    (saved.operationType !== "tipper" || saved.stage === "scan-boxes") &&
    Array.isArray(saved.scannedBoxes) &&
    saved.scannedBoxes.every(
      (box) =>
        box !== null &&
        typeof box === "object" &&
        typeof box.id === "number" &&
        typeof box.barcode === "string" &&
        typeof box.scannedAt === "string",
    )
  );
}
