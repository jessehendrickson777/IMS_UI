// Client-generated identifier for one scanning session (one dock door + one
// trailer + the boxes scanned against them).
//
// The client owns this rather than the server so that submitting is idempotent:
// a handheld that loses wifi mid-load can retry the same payload and the backend
// can recognise it as a duplicate instead of recording the load twice.
//
// crypto.randomUUID() only exists in a secure context (https, or localhost). An
// intranet deployment served over plain http will not have it, so fall back to
// assembling a v4 UUID by hand.
export function createSessionId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }

  const bytes = new Uint8Array(16);
  if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }

  // Version (4) and variant bits required by RFC 4122.
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;

  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0"));
  return [
    hex.slice(0, 4).join(""),
    hex.slice(4, 6).join(""),
    hex.slice(6, 8).join(""),
    hex.slice(8, 10).join(""),
    hex.slice(10, 16).join(""),
  ].join("-");
}
