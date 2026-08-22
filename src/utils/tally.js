import { commodityLabel } from "../services/referenceData.js";

// Boxes of the same commodity share a barcode, so a flat list is dozens of
// indistinguishable rows an operator cannot check. Group into counts instead,
// keeping the most recently scanned commodity first. scannedBoxes is
// newest-first, so encounter order gives that for free.
//
// Used both while scanning (with the remove handles) and on the success screen
// (label and count only).
export function buildCommodityTally(scannedBoxes, commodities) {
  const groups = new Map();

  for (const box of scannedBoxes) {
    const existing = groups.get(box.barcode);
    if (existing) {
      existing.count += 1;
      continue;
    }
    groups.set(box.barcode, {
      barcode: box.barcode,
      label: commodityLabel(commodities, box.barcode),
      unrecognised: box.unrecognised,
      count: 1,
      // Most recent scan of this commodity — the one a [−] tap removes.
      newestBoxId: box.id,
      newestDisplayTime: box.displayTime,
    });
  }

  return [...groups.values()];
}
