import React from "react";
import logo from "../assets/smilingGCropped.jpg";

// Shared header. The warehouse id is shown on every screen on purpose: it is set
// once per device and is the field most likely to be wrong without anyone
// noticing, so it should be visible rather than buried in a settings page.
export default function AppHeader({ subtitle, warehouseId }) {
  return (
    <header className="header">
      <div className="header-inner">
        <img src={logo} alt="Company Logo" className="header-logo" />
        <div className="header-text">
          <h1 className="header-title">IMS</h1>
          {subtitle && <p className="header-subtitle">{subtitle}</p>}
        </div>
        {warehouseId && (
          <span className="header-warehouse" title={`Warehouse ${warehouseId}`}>
            WH {warehouseId}
          </span>
        )}
      </div>
    </header>
  );
}
