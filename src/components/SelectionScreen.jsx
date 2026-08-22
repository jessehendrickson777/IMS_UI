import React from "react";
import { PiTruckTrailerFill } from "react-icons/pi";
import { FaBoxes } from "react-icons/fa";
import { AiOutlineRotateRight } from "react-icons/ai";
import AppHeader from "./AppHeader.jsx";

const OPERATIONS = [
  { key: "load", label: "Load Trailer", icon: <PiTruckTrailerFill /> },
  { key: "unload", label: "Unload Trailer", icon: <FaBoxes /> },
  { key: "tipper", label: "Tipper", icon: <AiOutlineRotateRight /> },
];

export default function SelectionScreen({
  warehouseId,
  onSelect,
  onChangeWarehouse,
}) {
  return (
    <div className="screen">
      <AppHeader subtitle="Forklift Operations" warehouseId={warehouseId} />

      <main className="main-content">
        <p className="instruction-text">Select an operation to begin:</p>

        <div className="operation-buttons">
          {OPERATIONS.map(({ key, label, icon }) => (
            <button
              key={key}
              className="operation-btn"
              onClick={() => onSelect(key)}
            >
              <span className="operation-icon">{icon}</span>
              <span className="operation-label">{label}</span>
            </button>
          ))}
        </div>

        {/* Only reachable from the idle screen, never mid-session. */}
        <button className="btn-change-warehouse" onClick={onChangeWarehouse}>
          Change warehouse
        </button>
      </main>
    </div>
  );
}
