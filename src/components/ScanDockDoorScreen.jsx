import React, { useState, useRef, useEffect } from "react";
import logo from "../assets/smilingGCropped.jpg";

const OPERATION_LABELS = {
  load: "Load Trailer",
  unload: "Unload Trailer",
};

export default function ScanDockDoorScreen({
  operationType,
  onDockDoorScanned,
  onBack,
}) {
  const [inputValue, setInputValue] = useState("");
  const [error, setError] = useState("");
  const inputRef = useRef(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const handleSubmit = (e) => {
    e.preventDefault();
    const trimmed = inputValue.trim();
    if (!trimmed) {
      setError("Please scan or enter a dock door barcode.");
      inputRef.current?.focus();
      return;
    }
    onDockDoorScanned(trimmed);
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter") {
      handleSubmit(e);
    }
  };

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
              placeholder="Scan or type barcode..."
              value={inputValue}
              onChange={(e) => {
                setInputValue(e.target.value);
                setError("");
              }}
              onKeyDown={handleKeyDown}
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="off"
              spellCheck="false"
            />
            {error && <p className="input-error">{error}</p>}
            <button type="submit" className="btn btn-confirm btn-full">
              ✓ Confirm Dock Door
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
