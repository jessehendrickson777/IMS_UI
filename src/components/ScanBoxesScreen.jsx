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
  onRemoveBox,
  pendingUndo,
  onUndoRemove,
  submitState,
  submitError,
  onSubmit,
  onDiscard,
}) {
  const [lastScanned, setLastScanned] = useState("");
  const [confirmingDiscard, setConfirmingDiscard] = useState(false);

  const handleScan = (barcode) => {
    onBoxScanned(barcode);
    setLastScanned(barcode);
  };

  const { inputRef, softKeyboard, toggleSoftKeyboard, inputProps, handleSubmit } =
    useScannerInput({ onScan: handleScan });

  const isSubmitting = submitState === "submitting";
  const boxCount = scannedBoxes.length;
  // A load with nothing in it is always a mistake, so submitting is blocked.
  const canSubmit = boxCount > 0 && !isSubmitting;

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
            disabled={isSubmitting}
          />
          <button type="submit" className="btn btn-scan-add" disabled={isSubmitting}>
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
        <span className="scanned-count">{boxCount}</span>
        <span className="scanned-count-label">
          {" "}
          box{boxCount !== 1 ? "es" : ""} scanned
        </span>
      </div>

      <div className="scanned-list-container">
        {boxCount === 0 ? (
          <p className="empty-list-msg">No boxes scanned yet.</p>
        ) : (
          <ul className="scanned-list">
            {scannedBoxes.map((item, index) => (
              <li
                key={item.id}
                className={`scanned-item ${index === 0 ? "scanned-item-new" : ""}`}
              >
                <span className="scanned-barcode">{item.barcode}</span>
                <span className="scanned-time">{item.displayTime}</span>
                <button
                  type="button"
                  className="btn-remove-box"
                  onClick={() => onRemoveBox(item.id)}
                  disabled={isSubmitting}
                  aria-label={`Remove ${item.barcode}`}
                >
                  ✕
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {pendingUndo && (
        <div className="undo-bar" role="status">
          <span className="undo-bar-msg">
            Removed <strong>{pendingUndo.box.barcode}</strong>
          </span>
          <button type="button" className="undo-bar-btn" onClick={onUndoRemove}>
            Undo
          </button>
        </div>
      )}

      <div className="done-bar">
        {submitState === "error" && (
          <p className="submit-error" role="alert">
            {submitError} Your {boxCount} scan{boxCount !== 1 ? "s" : ""}{" "}
            {boxCount !== 1 ? "are" : "is"} still here — try again.
          </p>
        )}

        {confirmingDiscard ? (
          <div className="discard-confirm">
            <p className="discard-confirm-msg">
              Discard {boxCount} scan{boxCount !== 1 ? "s" : ""} without
              submitting?
            </p>
            <div className="discard-confirm-actions">
              <button className="btn btn-cancel" onClick={onDiscard}>
                Yes, Discard
              </button>
              <button
                className="btn btn-back"
                onClick={() => setConfirmingDiscard(false)}
              >
                Keep Scanning
              </button>
            </div>
          </div>
        ) : (
          <>
            <button
              className="btn btn-done"
              onClick={onSubmit}
              disabled={!canSubmit}
            >
              {isSubmitting
                ? "Submitting…"
                : `✓ Submit ${OPERATION_LABELS[operationType] ?? "Load"}`}
            </button>
            {boxCount === 0 && (
              <p className="submit-hint">Scan at least one box to submit.</p>
            )}
            <button
              className="btn-discard"
              onClick={() => setConfirmingDiscard(true)}
              disabled={isSubmitting}
            >
              Discard and start over
            </button>
          </>
        )}
      </div>
    </div>
  );
}
