import React from "react";
import logo from "../assets/smilingGCropped.jpg";

const OPERATION_LABELS = {
  load: "Load Trailer",
  unload: "Unload Trailer",
  tipper: "Tipper",
};

// Shown only after the server has confirmed the submit. The operator needs to
// see that the data landed before walking away from the dock.
export default function SubmittedScreen({
  operationType,
  boxCount,
  dockDoorBarcode,
  trailerBarcode,
  onStartNext,
}) {
  return (
    <div className="screen">
      <header className="header">
        <div className="header-inner">
          <img src={logo} alt="Company Logo" className="header-logo" />
          <div>
            <h1 className="header-title">IMS</h1>
            <p className="header-subtitle">Load Submitted</p>
          </div>
        </div>
      </header>

      <main className="main-content">
        <div className="confirm-card">
          <p className="submitted-check">✓</p>
          <p className="confirm-label">
            {OPERATION_LABELS[operationType] ?? "Load"} submitted
          </p>
          <p className="confirm-selection">
            {boxCount} box{boxCount !== 1 ? "es" : ""}
          </p>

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
