// Which warehouse this handheld is provisioned for.
//
// This is device configuration, not session data: it is set once when the device
// is handed out and must survive clearSession(), submits, discards and restarts.
// Clearing it by accident would silently drop an operator back to an
// unconfigured state mid-shift.
//
// It is also the field most likely to be wrong without anyone noticing, which is
// why the UI shows it in the header on every screen and requires a confirmation
// to change it.

const WAREHOUSE_ID_KEY = "ims.warehouseId.v1";

export function readWarehouseId() {
  try {
    return window.localStorage.getItem(WAREHOUSE_ID_KEY) || null;
  } catch {
    return null;
  }
}

export function writeWarehouseId(id) {
  try {
    window.localStorage.setItem(WAREHOUSE_ID_KEY, id);
  } catch {
    // Storage unavailable (private mode, quota). The id still lives in React
    // state for this run, so the operator is not blocked — it just will not
    // survive a restart.
  }
}
