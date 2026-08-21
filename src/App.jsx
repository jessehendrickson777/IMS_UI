import React, { useEffect, useRef, useState } from 'react';
import SelectionScreen from './components/SelectionScreen.jsx';
import ConfirmationScreen from './components/ConfirmationScreen.jsx';
import ScanDockDoorScreen from './components/ScanDockDoorScreen.jsx';
import ScanTrailerScreen from './components/ScanTrailerScreen.jsx';
import ScanBoxesScreen from './components/ScanBoxesScreen.jsx';
import SubmittedScreen from './components/SubmittedScreen.jsx';
import { createSessionId } from './utils/ids.js';
import { submitSession } from './services/imsApi.js';

// App stages
// 'selection'       -> user picks an operation type
// 'confirmation'    -> user confirms their choice
// 'scan-dock-door'  -> (Load/Unload only) user scans the dock door barcode
// 'scan-trailer'    -> (Load/Unload only) user scans the trailer barcode
// 'scan-boxes'      -> user scans individual boxes, then submits
// 'submitted'       -> server confirmed the submit

// How long a removed box can be restored for. Long enough to notice a mis-tap,
// short enough that it is gone before the operator submits.
const UNDO_WINDOW_MS = 6000;

export default function App() {
  const [stage, setStage] = useState('selection');
  const [operationType, setOperationType] = useState(null); // 'load' | 'unload' | 'tipper'
  const [dockDoorBarcode, setDockDoorBarcode] = useState('');
  const [trailerBarcode, setTrailerBarcode] = useState('');
  const [scannedBoxes, setScannedBoxes] = useState([]);

  // Identity and timing for the session being built. Not rendered — this is the
  // payload the backend will need, kept in one place alongside the scans.
  // Timestamps are ISO 8601 / UTC so they are sortable and unambiguous; any
  // human-readable formatting is derived separately for display only.
  const [sessionId, setSessionId] = useState(null);
  const [sessionStartedAt, setSessionStartedAt] = useState(null);
  const [dockDoorScannedAt, setDockDoorScannedAt] = useState(null);
  const [trailerScannedAt, setTrailerScannedAt] = useState(null);

  // 'idle' | 'submitting' | 'error'
  const [submitState, setSubmitState] = useState('idle');
  const [submitError, setSubmitError] = useState('');
  // Kept so the success screen can report the load after state has been cleared.
  const [submittedSummary, setSubmittedSummary] = useState(null);

  // A removed box is held briefly so it can be put back, since the remove
  // buttons sit in a list an operator is tapping at speed with gloves on.
  const [pendingUndo, setPendingUndo] = useState(null); // { box }
  const undoTimerRef = useRef(null);
  // Stable per-row identity, so removing a row cannot disturb the others.
  const nextBoxIdRef = useRef(1);

  const clearUndoTimer = () => {
    if (undoTimerRef.current) {
      clearTimeout(undoTimerRef.current);
      undoTimerRef.current = null;
    }
  };

  useEffect(() => clearUndoTimer, []);

  const handleOperationSelect = (type) => {
    setOperationType(type);
    setStage('confirmation');
  };

  const handleConfirmYes = () => {
    // A confirmed operation is the start of a session, so mint its id here.
    setSessionId(createSessionId());
    setSessionStartedAt(new Date().toISOString());
    setDockDoorScannedAt(null);
    setTrailerScannedAt(null);
    setSubmitState('idle');
    setSubmitError('');

    if (operationType === 'tipper') {
      setScannedBoxes([]);
      setStage('scan-boxes');
    } else {
      setDockDoorBarcode('');
      setTrailerBarcode('');
      setScannedBoxes([]);
      setStage('scan-dock-door');
    }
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

  const handleBoxScanned = (barcode) => {
    // A scan landing mid-submit would not be in the payload already sent, and
    // would then be cleared on success. Drop it; the input is disabled too.
    if (submitState === 'submitting') return;

    const now = new Date();
    nextBoxIdRef.current += 1;
    setScannedBoxes((prev) => [
      {
        // Local row identity only — not sent to the backend.
        id: nextBoxIdRef.current,
        barcode,
        // Canonical value for the backend.
        scannedAt: now.toISOString(),
        // Locale-formatted copy, for the on-screen list only.
        displayTime: now.toLocaleTimeString(),
      },
      ...prev,
    ]);
  };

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
    operationType,
    startedAt: sessionStartedAt,
    completedAt: new Date().toISOString(),
    dockDoor: dockDoorBarcode
      ? { barcode: dockDoorBarcode, scannedAt: dockDoorScannedAt }
      : null,
    trailer: trailerBarcode
      ? { barcode: trailerBarcode, scannedAt: trailerScannedAt }
      : null,
    boxes: scannedBoxes.map(({ barcode, scannedAt }) => ({ barcode, scannedAt })),
  });

  const clearSession = () => {
    clearUndoTimer();
    setPendingUndo(null);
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

      // Only now is it safe to discard the operator's work.
      setSubmittedSummary({
        operationType,
        boxCount: scannedBoxes.length,
        dockDoorBarcode,
        trailerBarcode,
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

  return (
    <div className="app">
      {stage === 'selection' && (
        <SelectionScreen onSelect={handleOperationSelect} />
      )}
      {stage === 'confirmation' && (
        <ConfirmationScreen
          operationType={operationType}
          onConfirm={handleConfirmYes}
          onBack={handleConfirmNo}
        />
      )}
      {stage === 'scan-dock-door' && (
        <ScanDockDoorScreen
          operationType={operationType}
          onDockDoorScanned={handleDockDoorScanned}
          onBack={() => setStage('selection')}
        />
      )}
      {stage === 'scan-trailer' && (
        <ScanTrailerScreen
          operationType={operationType}
          dockDoorBarcode={dockDoorBarcode}
          onTrailerScanned={handleTrailerScanned}
          onBack={() => setStage('scan-dock-door')}
        />
      )}
      {stage === 'scan-boxes' && (
        <ScanBoxesScreen
          operationType={operationType}
          dockDoorBarcode={dockDoorBarcode}
          trailerBarcode={trailerBarcode}
          scannedBoxes={scannedBoxes}
          onBoxScanned={handleBoxScanned}
          onRemoveBox={handleRemoveBox}
          pendingUndo={pendingUndo}
          onUndoRemove={handleUndoRemove}
          submitState={submitState}
          submitError={submitError}
          onSubmit={handleSubmit}
          onDiscard={handleDiscard}
        />
      )}
      {stage === 'submitted' && submittedSummary && (
        <SubmittedScreen
          operationType={submittedSummary.operationType}
          boxCount={submittedSummary.boxCount}
          dockDoorBarcode={submittedSummary.dockDoorBarcode}
          trailerBarcode={submittedSummary.trailerBarcode}
          onStartNext={handleStartNext}
        />
      )}
    </div>
  );
}
