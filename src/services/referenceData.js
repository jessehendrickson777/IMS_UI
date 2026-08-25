// Reference data (commodity types, warehouses) with a cache-first read and a
// background refresh.
//
// The rules that matter, in order:
//   1. Scanning must never block on the network. Warehouses have dead zones, so
//      a read always resolves immediately from cache (or a seed, or empty).
//   2. An empty or stale list must never reject a legitimate scan. If a new
//      commodity is added to the database and a handheld has not refreshed yet,
//      strict validation would stop work on the floor. Callers treat an
//      unrecognised barcode as a warning, not a rejection.
//   3. Cache keys are versioned so a future shape change is discarded rather
//      than deserialised into something the UI cannot read.

import { fetchCommodities, fetchWarehouses } from "./imsApi.js";

const COMMODITIES_KEY = "ims.commodities.v1";
const WAREHOUSES_KEY = "ims.warehouses.v1";

// Seed for the warehouse picker, needed at first run before any cache exists and
// possibly with no network. A refresh from the API overrides this. Commodities
// deliberately have no seed — see fetchCommodities in imsApi.js.
export const WAREHOUSE_SEED = [
  { id: "81", label: "Warehouse 81" },
  { id: "83", label: "Warehouse 83" },
  { id: "84", label: "Warehouse 84" },
  { id: "85", label: "Warehouse 85" },
  { id: "86", label: "Warehouse 86" },
  { id: "89", label: "Warehouse 89" },
];

function readCache(key) {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : null;
  } catch {
    // Private browsing, a full quota, or corrupt JSON. Callers fall back.
    return null;
  }
}

function writeCache(key, list) {
  try {
    window.localStorage.setItem(key, JSON.stringify(list));
  } catch {
    // Caching is an optimisation; failing to write is not an error worth
    // surfacing to an operator mid-load.
  }
}

// Immediate, synchronous. Empty list means "no validation available".
export function readCommodities() {
  return readCache(COMMODITIES_KEY) ?? [];
}

// Immediate, synchronous. Falls back to the seed so setup always has options.
export function readWarehouses() {
  const cached = readCache(WAREHOUSES_KEY);
  return cached && cached.length > 0 ? cached : WAREHOUSE_SEED;
}

// Fire-and-forget refresh. Resolves with the list actually in effect afterwards,
// and never rejects — a failed refresh just leaves the cache alone.
export async function refreshCommodities() {
  try {
    const list = await fetchCommodities();
    // An empty response is ignored rather than cached: it is far more likely to
    // be a misconfigured endpoint than a genuine instruction to forget the list.
    if (Array.isArray(list) && list.length > 0) {
      writeCache(COMMODITIES_KEY, list);
      return list;
    }
  } catch {
    // Offline, or the endpoint does not exist yet.
  }
  return readCommodities();
}

export async function refreshWarehouses() {
  try {
    const list = await fetchWarehouses();
    if (Array.isArray(list) && list.length > 0) {
      writeCache(WAREHOUSES_KEY, list);
      return list;
    }
  } catch {
    // Offline, or the endpoint does not exist yet.
  }
  return readWarehouses();
}

// ─── Commodity lookups ────────────────────────────────────────────────────────

// Human-readable name for a barcode, falling back to the barcode itself so the
// UI stays usable before the list is populated.
export function commodityLabel(commodities, barcode) {
  const match = commodities.find((item) => item.barcode === barcode);
  return match?.label ?? barcode;
}

// True only when a list is loaded AND the barcode is absent from it. With no
// list there is nothing to check against, so nothing is called unrecognised.
export function isUnrecognisedBarcode(commodities, barcode) {
  if (commodities.length === 0) return false;
  return !commodities.some((item) => item.barcode === barcode);
}
