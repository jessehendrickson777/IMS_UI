import React from "react";
import AppHeader from "./AppHeader.jsx";

const OPERATION_LABELS = {
  load: "Load Trailer",
  unload: "Unload Trailer",
  tipper: "Tipper",
};

// Shown only after the server has confirmed the submit. The operator needs to
// see that the data landed before walking away from the dock.
export default function SubmittedScreen({
  operationType,
  warehouseId,
  boxCount,
  breakdown = [],
  dockDoorBarcode,
  trailerBarcode,
  onStartNext,
}) {
  return (
    <div className="screen">
      <AppHeader subtitle="Load Submitted" warehouseId={warehouseId} />

      <main className="main-content">
        <div className="confirm-card">
          <p className="submitted-check">✓</p>
          <p className="confirm-label">
            {OPERATION_LABELS[operationType] ?? "Load"} submitted
          </p>
          <p className="confirm-selection">
            {boxCount} box{boxCount !== 1 ? "es" : ""}
          </p>

          {/* Per-commodity counts read as a receipt the operator can check
              against what they physically moved. Shows raw barcodes until the
              commodity list is populated. */}
          {breakdown.length > 0 && (
            <ul className="submitted-breakdown">
              {breakdown.map((row) => (
                <li key={row.barcode} className="submitted-breakdown-row">
                  <span className="submitted-breakdown-label">{row.label}</span>
                  <span className="submitted-breakdown-count">{row.count}</span>
                </li>
              ))}
            </ul>
          )}

          {(dockDoorBarcode || trailerBarcode) && (
            <dl className="submitted-details">
              {dockDoorBarcode && (
                <div className="submitted-detail-row">
                  <dt>Dock Door</dt>
                  <dd>{dockDoorBarcode}</dd>
                </div>
              )}
              {trailerBarcode && (
                <div className="submitted-detail-row">
                  <dt>Trailer</dt>
                  <dd>{trailerBarcode}</dd>
                </div>
              )}
            </dl>
          )}
        </div>

        <button className="btn btn-confirm" onClick={onStartNext}>
          Start Next Operation
        </button>
      </main>
    </div>
  );
}
