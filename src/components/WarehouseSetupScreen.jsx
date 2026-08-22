import React, { useState } from "react";
import AppHeader from "./AppHeader.jsx";

// Shown on first run, and again only if someone deliberately changes the setting.
// Changing an already-provisioned device needs a confirmation step: an operator
// poking around must not be able to silently reassign the device mid-shift and
// send the rest of the day's loads to the wrong warehouse.
export default function WarehouseSetupScreen({
  warehouses,
  currentWarehouseId,
  onConfirm,
  onCancel,
}) {
  const [selected, setSelected] = useState(currentWarehouseId ?? null);
  const isChange = Boolean(currentWarehouseId);
  const isDifferent = selected && selected !== currentWarehouseId;

  return (
    <div className="screen">
      <AppHeader
        subtitle={isChange ? "Change Warehouse" : "Device Setup"}
        warehouseId={currentWarehouseId}
      />

      <main className="main-content">
        <p className="instruction-text">
          {isChange
            ? "Select the warehouse this device is used at."
            : "Which warehouse is this device used at?"}
        </p>

        <div className="operation-buttons">
          {warehouses.map(({ id, label }) => (
            <button
              key={id}
              className={`operation-btn ${selected === id ? "operation-btn-selected" : ""}`}
              onClick={() => setSelected(id)}
              aria-pressed={selected === id}
            >
              <span className="operation-icon">🏢</span>
              <span className="operation-label">{label}</span>
            </button>
          ))}
        </div>

        {isChange && isDifferent && (
          <p className="warehouse-change-warning">
            All future loads from this device will be recorded against{" "}
            <strong>Warehouse {selected}</strong>.
          </p>
        )}

        <button
          className="btn btn-confirm"
          onClick={() => onConfirm(selected)}
          disabled={!selected || (isChange && !isDifferent)}
        >
          {isChange ? "✓ Confirm Change" : "✓ Confirm"}
        </button>

        {isChange && (
          <button className="btn btn-back" onClick={onCancel}>
            ← Cancel
          </button>
        )}
      </main>
    </div>
  );
}
