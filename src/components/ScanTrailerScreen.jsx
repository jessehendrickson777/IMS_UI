import React from "react";
import logo from "../assets/smilingGCropped.jpg";
import useScannerInput from "../hooks/useScannerInput.js";

const OPERATION_LABELS = {
  load: "Load Trailer",
  unload: "Unload Trailer",
};

export default function ScanTrailerScreen({
  operationType,
  dockDoorBarcode,
  onTrailerScanned,
  onBack,
}) {
  const { inputRef, error, softKeyboard, toggleSoftKeyboard, inputProps, handleSubmit } =
    useScannerInput({
      onScan: onTrailerScanned,
      emptyMessage: "Please scan or enter a trailer barcode.",
    });

  return (
    <div className="screen">
      <header className="header">
        <div className="header-inner">
          <img src={logo} alt="Company Logo" className="header-logo" />
          <div>
            <h1 className="header-title">IMS</h1>
            <p className="header-subtitle">{OPERATION_LABELS[operationType]}</p>
          </div>
        </div>
      </header>

      {dockDoorBarcode && (
        <div className="trailer-badge">
          <span className="badge-group">
            <span className="trailer-badge-label">Dock Door:</span>
            <span className="trailer-badge-value">{dockDoorBarcode}</span>
          </span>
        </div>
      )}

      <main className="main-content">
        <div className="scan-card">
          <p className="scan-instruction">Scan Trailer Barcode</p>
          <p className="scan-hint">
            Point the scanner at the trailer barcode label.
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
              ✓ Confirm Trailer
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
          ← Back
        </button>
      </main>
    </div>
  );
}
