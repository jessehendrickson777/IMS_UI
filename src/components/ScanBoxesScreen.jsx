import React, { useState } from "react";
import logo from "../assets/smilingGCropped.jpg";
import useScannerInput from "../hooks/useScannerInput.js";

const OPERATION_LABELS = {
  load: "Load Trailer",
  unload: "Unload Trailer",
  tipper: "Tipper",
};

export default function ScanBoxesScreen({
  operationType,
  dockDoorBarcode,
  trailerBarcode,
  scannedBoxes,
  onBoxScanned,
  onDone,
}) {
  const [lastScanned, setLastScanned] = useState("");

  const handleScan = (barcode) => {
    onBoxScanned(barcode);
    setLastScanned(barcode);
  };

  const { inputRef, softKeyboard, toggleSoftKeyboard, inputProps, handleSubmit } =
    useScannerInput({ onScan: handleScan });

  return (
    <div className="screen screen-boxes">
      <header className="header">
        <div className="header-inner">
          <img src={logo} alt="Company Logo" className="header-logo" />
          <div>
            <h1 className="header-title">IMS</h1>
            <p className="header-subtitle">{OPERATION_LABELS[operationType]}</p>
          </div>
        </div>
      </header>

      {(dockDoorBarcode || trailerBarcode) && (
        <div className="trailer-badge">
          {dockDoorBarcode && (
            <span className="badge-group">
              <span className="trailer-badge-label">Dock Door:</span>
              <span className="trailer-badge-value">{dockDoorBarcode}</span>
            </span>
          )}
          {trailerBarcode && (
            <span className="badge-group">
              <span className="trailer-badge-label">Trailer:</span>
              <span className="trailer-badge-value">{trailerBarcode}</span>
            </span>
          )}
        </div>
      )}

      <div className="scan-bar">
        <form onSubmit={handleSubmit} className="scan-bar-form">
          <input
            ref={inputRef}
            type="text"
            className="scan-input scan-input-inline"
            placeholder="Scan box barcode..."
            {...inputProps}
          />
          <button type="submit" className="btn btn-scan-add">
            Add
          </button>
        </form>

        <div className="scan-bar-meta">
          {lastScanned && (
            <p className="last-scanned">
              Last: <strong>{lastScanned}</strong>
            </p>
          )}
          <button
            type="button"
            className="btn-keyboard-toggle"
            onClick={toggleSoftKeyboard}
            aria-pressed={softKeyboard}
          >
            ⌨ {softKeyboard ? "Hide keyboard" : "Enter manually"}
          </button>
        </div>
      </div>

      <div className="scanned-summary">
        <span className="scanned-count">{scannedBoxes.length}</span>
        <span className="scanned-count-label">
          {" "}
          box{scannedBoxes.length !== 1 ? "es" : ""} scanned
        </span>
      </div>

      <div className="scanned-list-container">
        {scannedBoxes.length === 0 ? (
          <p className="empty-list-msg">No boxes scanned yet.</p>
        ) : (
          <ul className="scanned-list">
            {scannedBoxes.map((item, index) => (
              <li
                key={index}
                className={`scanned-item ${index === 0 ? "scanned-item-new" : ""}`}
              >
                <span className="scanned-barcode">{item.barcode}</span>
                <span className="scanned-time">{item.timestamp}</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="done-bar">
        <button className="btn btn-done" onClick={onDone}>
          ✓ Done — Start Over
        </button>
      </div>
    </div>
  );
}
