import React, { useEffect, useRef, useState } from 'react';
import SelectionScreen from './components/SelectionScreen.jsx';
import ConfirmationScreen from './components/ConfirmationScreen.jsx';
import ScanDockDoorScreen from './components/ScanDockDoorScreen.jsx';
import ScanTrailerScreen from './components/ScanTrailerScreen.jsx';
import ScanBoxesScreen from './components/ScanBoxesScreen.jsx';
import SubmittedScreen from './components/SubmittedScreen.jsx';
import WarehouseSetupScreen from './components/WarehouseSetupScreen.jsx';
import { createSessionId } from './utils/ids.js';
import { submitSession } from './services/imsApi.js';
import {
  isUnrecognisedBarcode,
  readCommodities,
  readWarehouses,
  refreshCommodities,
  refreshWarehouses,
} from './services/referenceData.js';
import { readWarehouseId, writeWarehouseId } from './utils/warehouseStore.js';
import {
  clearActiveSession,
  isSessionStage,
  readActiveSession,
  writeActiveSession,
} from './utils/sessionStore.js';
import { buildCommodityTally } from './utils/tally.js';

// App stages
// 'warehouse-setup' -> pick which warehouse this device belongs to
// 'selection'       -> user picks an operation type
// 'confirmation'    -> user confirms their choice
// 'scan-dock-door'  -> (Load/Unload only) user scans the dock door barcode
// 'scan-trailer'    -> (Load/Unload only) user scans the trailer barcode
// 'scan-boxes'      -> user scans individual boxes, then submits
// 'submitted'       -> server confirmed the submit

// How long a removed box can be restored for. Long enough to notice a mis-tap,
// short enough that it is gone before the operator submits.
const UNDO_WINDOW_MS = 6000;

// Reference data is re-fetched at most this often, however many times the
// operator passes through Selection or wakes the device there.
const REFRESH_MIN_INTERVAL_MS = 5 * 60 * 1000;

export default function App() {
  // Device configuration and reference data. Read synchronously from cache so
  // there is no loading state on the scanning path, then refreshed in the
  // background. An unset warehouse is what puts the app into setup.
  const [warehouseId, setWarehouseId] = useState(() => readWarehouseId());
  const [warehouses, setWarehouses] = useState(() => readWarehouses());
  const [commodities, setCommodities] = useState(() => readCommodities());

  // A session left unfinished when the app was last closed, if any. The session
  // state below starts from it, so the app reopens where the operator was; see
  // sessionStore.js.
  const [resumed] = useState(() => readActiveSession());

  const [stage, setStage] = useState(resumed?.stage ?? 'selection');
  // 'load' | 'unload' | 'tipper'
  const [operationType, setOperationType] = useState(resumed?.operationType ?? null);
  const [dockDoorBarcode, setDockDoorBarcode] = useState(resumed?.dockDoorBarcode ?? '');
  const [trailerBarcode, setTrailerBarcode] = useState(resumed?.trailerBarcode ?? '');
  const [scannedBoxes, setScannedBoxes] = useState(resumed?.scannedBoxes ?? []);

  // Identity and timing for the session being built. Not rendered — this is the
  // payload the backend will need, kept in one place alongside the scans.
  // Timestamps are ISO 8601 / UTC so they are sortable and unambiguous; any
  // human-readable formatting is derived separately for display only.
  const [sessionId, setSessionId] = useState(resumed?.sessionId ?? null);
  const [sessionStartedAt, setSessionStartedAt] = useState(resumed?.sessionStartedAt ?? null);
  const [dockDoorScannedAt, setDockDoorScannedAt] = useState(resumed?.dockDoorScannedAt ?? null);
  const [trailerScannedAt, setTrailerScannedAt] = useState(resumed?.trailerScannedAt ?? null);

  // 'idle' | 'submitting' | 'error'
  const [submitState, setSubmitState] = useState('idle');
  const [submitError, setSubmitError] = useState('');
  // Kept so the success screen can report the load after state has been cleared.
  const [submittedSummary, setSubmittedSummary] = useState(null);

  // A removed box is held briefly so it can be put back, since the remove
  // buttons sit in a list an operator is tapping at speed with gloves on.
  const [pendingUndo, setPendingUndo] = useState(null); // { box }
  // A scanned barcode that is not in the commodity list, awaiting confirmation.
  const [pendingUnknownScan, setPendingUnknownScan] = useState(null);
  const undoTimerRef = useRef(null);
  // Stable per-row identity, so removing a row cannot disturb the others. Starts
  // past any resumed rows, so a new one cannot reuse an id.
  const nextBoxIdRef = useRef(
    (resumed?.scannedBoxes ?? []).reduce((max, box) => Math.max(max, box.id), 1),
  );
  // When reference data was last requested; 0 means not yet.
  const lastRefreshRef = useRef(0);

  const clearUndoTimer = () => {
    if (undoTimerRef.current) {
      clearTimeout(undoTimerRef.current);
      undoTimerRef.current = null;
    }
  };

  useEffect(() => clearUndoTimer, []);

  // Background refresh of reference data. Deliberately not awaited anywhere and
  // never surfaces an error: the cached values are already in state, and a
  // failed refresh must not interrupt an operator.
  //
  // Runs at idle points only: app start (unless it reopens into a session), each
  // return to Selection, and the device waking while on Selection. A handheld left open all shift would
  // otherwise keep the list it started with, and prompt on every box of a
  // commodity added since. Never mid-session, so it cannot compete with scans.
  useEffect(() => {
    if (stage !== 'selection') return undefined;

    const refresh = () => {
      const now = Date.now();
      if (now - lastRefreshRef.current < REFRESH_MIN_INTERVAL_MS) return;
      lastRefreshRef.current = now;
      // Applied even if a session starts before these resolve: a newer list
      // changes labels and the check on later scans, never recorded rows.
      refreshWarehouses().then(setWarehouses);
      refreshCommodities().then(setCommodities);
    };
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') refresh();
    };

    refresh();
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () =>
      document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, [stage]);

  // Keep the session in progress on the device, so a reload or the browser
  // being killed does not lose it; see sessionStore.js. Leaving the session
  // screens, by submitting, discarding or starting over, removes it.
  useEffect(() => {
    if (!isSessionStage(stage)) {
      clearActiveSession();
      return;
    }
    writeActiveSession({
      stage,
      operationType,
      sessionId,
      sessionStartedAt,
      dockDoorBarcode,
      dockDoorScannedAt,
      trailerBarcode,
      trailerScannedAt,
      scannedBoxes,
    });
  }, [
    stage,
    operationType,
    sessionId,
    sessionStartedAt,
    dockDoorBarcode,
    dockDoorScannedAt,
    trailerBarcode,
    trailerScannedAt,
    scannedBoxes,
  ]);

  const handleWarehouseConfirm = (id) => {
    if (!id) return;
    writeWarehouseId(id);
    setWarehouseId(id);
    // A resumed session on a device whose warehouse setting has gone missing
    // carries on once one is chosen, rather than being dropped for Selection.
    setStage((current) => (isSessionStage(current) ? current : 'selection'));
  };

  const handleOperationSelect = (type) => {
    setOperationType(type);
    setStage('confirmation');
  };

  const handleConfirmYes = () => {
    // A confirmed operation is the start of a session, so mint its id here and
    // reset everything, for every operation type. "Start Over" on the dock door
    // screen returns to Selection without clearing, so a tipper started next
    // would otherwise inherit the abandoned load's dock door into its payload.
    setSessionId(createSessionId());
    setSessionStartedAt(new Date().toISOString());
    setDockDoorBarcode('');
    setTrailerBarcode('');
    setDockDoorScannedAt(null);
    setTrailerScannedAt(null);
    setScannedBoxes([]);
    setSubmitState('idle');
    setSubmitError('');

    setStage(operationType === 'tipper' ? 'scan-boxes' : 'scan-dock-door');
  };

  const handleConfirmNo = () => {
    setOperationType(null);
    setStage('selection');
  };

  const handleDockDoorScanned = (barcode) => {
    setDockDoorBarcode(barcode);
    setDockDoorScannedAt(new Date().toISOString());
    setStage('scan-trailer');
  };

  const handleTrailerScanned = (barcode) => {
    setTrailerBarcode(barcode);
    setTrailerScannedAt(new Date().toISOString());
    setStage('scan-boxes');
  };

  const addBox = (barcode, unrecognised) => {
    const now = new Date();
    nextBoxIdRef.current += 1;
    setScannedBoxes((prev) => [
      {
        // Local row identity only — not sent to the backend.
        id: nextBoxIdRef.current,
        barcode,
        // Recorded so the server can report on codes a device did not know.
        unrecognised,
        // Canonical value for the backend.
        scannedAt: now.toISOString(),
        // Locale-formatted copy, for the on-screen list only.
        displayTime: now.toLocaleTimeString(),
      },
      ...prev,
    ]);
  };

  const handleBoxScanned = (barcode) => {
    // A scan landing mid-submit would not be in the payload already sent, and
    // would then be cleared on success. Drop it; the input is disabled too.
    if (submitState === 'submitting') return;
    // Already asking about an unknown code — ignore until that is answered.
    if (pendingUnknownScan) return;

    // Unknown codes are confirmed, not rejected. A code missing from a stale
    // local list is more likely newly added than invalid, and blocking it would
    // stop work on the floor. But asking still catches the real mistake this
    // guards against: a trailer or dock door barcode scanned into the box field.
    if (isUnrecognisedBarcode(commodities, barcode)) {
      // Asked once per code per load. Once the operator has added it anyway,
      // later boxes of it are more of the same commodity, not that mistake, and
      // a prompt on each would be twenty taps for twenty boxes. Removing every
      // box of the code brings the prompt back.
      const alreadyAccepted = scannedBoxes.some(
        (box) => box.barcode === barcode && box.unrecognised,
      );
      if (!alreadyAccepted) {
        setPendingUnknownScan(barcode);
        return;
      }
      addBox(barcode, true);
      return;
    }

    addBox(barcode, false);
  };

  const handleConfirmUnknownScan = () => {
    if (!pendingUnknownScan) return;
    addBox(pendingUnknownScan, true);
    setPendingUnknownScan(null);
  };

  const handleRejectUnknownScan = () => setPendingUnknownScan(null);

  const handleRemoveBox = (id) => {
    // Mid-submit the payload has already been built, so the list must not move.
    if (submitState === 'submitting') return;

    const box = scannedBoxes.find((item) => item.id === id);
    if (!box) return;

    setScannedBoxes((prev) => prev.filter((item) => item.id !== id));

    // A second removal makes the first one final, which is the usual behaviour
    // for an undo affordance like this.
    clearUndoTimer();
    setPendingUndo({ box });
    undoTimerRef.current = setTimeout(() => {
      setPendingUndo(null);
      undoTimerRef.current = null;
    }, UNDO_WINDOW_MS);
  };

  const handleUndoRemove = () => {
    if (!pendingUndo) return;
    clearUndoTimer();

    const { box } = pendingUndo;
    setScannedBoxes((prev) =>
      // Sort rather than splice at the old index: boxes may have been scanned
      // during the undo window, which would make that index the wrong slot.
      // The list is newest-first.
      [...prev, box].sort((a, b) => b.scannedAt.localeCompare(a.scannedAt)),
    );
    setPendingUndo(null);
  };

  // The complete record of one session, in the shape the backend needs. This is
  // the single place to read the collected data from; see HANDOFF.md, seam 4.
  const buildSessionPayload = () => ({
    sessionId,
    warehouseId,
    operationType,
    startedAt: sessionStartedAt,
    completedAt: new Date().toISOString(),
    dockDoor: dockDoorBarcode
      ? { barcode: dockDoorBarcode, scannedAt: dockDoorScannedAt }
      : null,
    trailer: trailerBarcode
      ? { barcode: trailerBarcode, scannedAt: trailerScannedAt }
      : null,
    // One row per scan rather than counts per commodity: counts are trivially
    // derivable from rows, but per-scan timing cannot be recovered from counts.
    boxes: scannedBoxes.map(({ barcode, scannedAt, unrecognised }) => ({
      barcode,
      scannedAt,
      unrecognised,
    })),
  });

  const clearSession = () => {
    clearUndoTimer();
    setPendingUndo(null);
    setPendingUnknownScan(null);
    setOperationType(null);
    setDockDoorBarcode('');
    setTrailerBarcode('');
    setScannedBoxes([]);
    setSessionId(null);
    setSessionStartedAt(null);
    setDockDoorScannedAt(null);
    setTrailerScannedAt(null);
  };

  const handleSubmit = async () => {
    // Both also enforced in the UI; repeated here so the rules hold regardless
    // of how the handler is reached.
    if (scannedBoxes.length === 0) return;
    if (submitState === 'submitting') return;

    setSubmitState('submitting');
    setSubmitError('');

    try {
      await submitSession(buildSessionPayload());

      // Only now is it safe to discard the operator's work. The breakdown is
      // captured here because clearSession() is about to drop the scans.
      setSubmittedSummary({
        operationType,
        boxCount: scannedBoxes.length,
        dockDoorBarcode,
        trailerBarcode,
        breakdown: buildCommodityTally(scannedBoxes, commodities),
      });
      clearSession();
      setSubmitState('idle');
      setStage('submitted');
    } catch (error) {
      // Scans are deliberately left intact so the operator can retry.
      setSubmitState('error');
      setSubmitError(
        error?.message ?? 'Submit failed. Please try again.',
      );
    }
  };

  const handleDiscard = () => {
    clearSession();
    setSubmitState('idle');
    setSubmitError('');
    setStage('selection');
  };

  const handleStartNext = () => {
    setSubmittedSummary(null);
    setStage('selection');
  };

  // An unprovisioned device cannot record anything usefully, so setup comes
  // before the rest of the app rather than being one stage among others.
  if (!warehouseId) {
    return (
      <div className="app">
        <WarehouseSetupScreen
          warehouses={warehouses}
          currentWarehouseId={null}
          onConfirm={handleWarehouseConfirm}
        />
      </div>
    );
  }

  return (
    <div className="app">
      {stage === 'warehouse-setup' && (
        <WarehouseSetupScreen
          warehouses={warehouses}
          currentWarehouseId={warehouseId}
          onConfirm={handleWarehouseConfirm}
          onCancel={() => setStage('selection')}
        />
      )}
      {stage === 'selection' && (
        <SelectionScreen
          warehouseId={warehouseId}
          onSelect={handleOperationSelect}
          onChangeWarehouse={() => setStage('warehouse-setup')}
        />
      )}
      {stage === 'confirmation' && (
        <ConfirmationScreen
          operationType={operationType}
          warehouseId={warehouseId}
          onConfirm={handleConfirmYes}
          onBack={handleConfirmNo}
        />
      )}
      {stage === 'scan-dock-door' && (
        <ScanDockDoorScreen
          operationType={operationType}
          warehouseId={warehouseId}
          onDockDoorScanned={handleDockDoorScanned}
          onBack={() => setStage('selection')}
        />
      )}
      {stage === 'scan-trailer' && (
        <ScanTrailerScreen
          operationType={operationType}
          warehouseId={warehouseId}
          dockDoorBarcode={dockDoorBarcode}
          onTrailerScanned={handleTrailerScanned}
          onBack={() => setStage('scan-dock-door')}
        />
      )}
      {stage === 'scan-boxes' && (
        <ScanBoxesScreen
          operationType={operationType}
          warehouseId={warehouseId}
          commodities={commodities}
          dockDoorBarcode={dockDoorBarcode}
          trailerBarcode={trailerBarcode}
          scannedBoxes={scannedBoxes}
          onBoxScanned={handleBoxScanned}
          onRemoveBox={handleRemoveBox}
          pendingUndo={pendingUndo}
          onUndoRemove={handleUndoRemove}
          pendingUnknownScan={pendingUnknownScan}
          onConfirmUnknownScan={handleConfirmUnknownScan}
          onRejectUnknownScan={handleRejectUnknownScan}
          submitState={submitState}
          submitError={submitError}
          onSubmit={handleSubmit}
          onDiscard={handleDiscard}
        />
      )}
      {stage === 'submitted' && submittedSummary && (
        <SubmittedScreen
          operationType={submittedSummary.operationType}
          warehouseId={warehouseId}
          boxCount={submittedSummary.boxCount}
          breakdown={submittedSummary.breakdown}
          dockDoorBarcode={submittedSummary.dockDoorBarcode}
          trailerBarcode={submittedSummary.trailerBarcode}
          onStartNext={handleStartNext}
        />
      )}
    </div>
  );
}
