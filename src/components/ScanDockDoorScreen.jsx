import React from "react";
import AppHeader from "./AppHeader.jsx";
import useScannerInput from "../hooks/useScannerInput.js";

const OPERATION_LABELS = {
  load: "Load Trailer",
  unload: "Unload Trailer",
};

export default function ScanDockDoorScreen({
  operationType,
  warehouseId,
  onDockDoorScanned,
  onBack,
}) {
  const { inputRef, error, softKeyboard, toggleSoftKeyboard, inputProps, handleSubmit } =
    useScannerInput({
      onScan: onDockDoorScanned,
      emptyMessage: "Please scan or enter a dock door barcode.",
    });

  return (
    <div className="screen">
      <AppHeader
        subtitle={OPERATION_LABELS[operationType]}
        warehouseId={warehouseId}
      />

      <main className="main-content">
        <div className="scan-card">
          <p className="scan-instruction">Scan Dock Door Barcode</p>
          <p className="scan-hint">
            Point the scanner at the barcode on the dock door you are using.
          </p>

          <form onSubmit={handleSubmit} className="scan-form">
            <input
              ref={inputRef}
              type="text"
              className="scan-input"
              placeholder="Scan barcode..."
              {...inputProps}
            />
            {error && <p className="input-error">{error}</p>}
            <button type="submit" className="btn btn-confirm btn-full">
              ✓ Confirm Dock Door
            </button>
            <button
              type="button"
              className="btn-keyboard-toggle"
              onClick={toggleSoftKeyboard}
              aria-pressed={softKeyboard}
            >
              ⌨ {softKeyboard ? "Hide keyboard" : "Enter manually"}
            </button>
          </form>
        </div>

        <button className="btn btn-back" onClick={onBack}>
          ← Start Over
        </button>
      </main>
    </div>
  );
}
